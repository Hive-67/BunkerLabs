// La porte des étoiles du jeu : un anneau à neuf chevrons. Design original, fabriqué par le jeu.
// L'anneau est dans le plan XY, il regarde vers +Z. Son centre est à la hauteur `rayon + pied`.
import * as THREE from 'three';
import { alea, attendre } from '../noyau/outils.js';
import { brancher, lueur, reglerLueur } from './materiaux.js';
import { dessinerGlyphe } from '../ui/glyphes.js';

const HORIZON_FRAG = /* glsl */`
  precision highp float; varying vec2 vUv; uniform float uTemps, uForce, uOuverture;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){
    vec2 q = vUv * 2.0 - 1.0; float r = length(q); if (r > uOuverture) discard;
    float onde = sin(r * 22.0 - uTemps * 3.2) * 0.5 + sin(q.x * 9.0 + uTemps * 1.7) * 0.25 + sin(q.y * 11.0 - uTemps * 2.1) * 0.25;
    float eau = n(q * 5.0 + vec2(uTemps * 0.4, -uTemps * 0.3)) * 0.6 + n(q * 11.0 - uTemps * 0.6) * 0.4;
    float v = 0.5 + 0.25 * onde + 0.5 * (eau - 0.5);
    vec3 c = mix(vec3(0.01, 0.07, 0.32), vec3(0.16, 0.5, 0.95), smoothstep(0.2, 0.9, v));
    c += vec3(0.7, 0.9, 1.0) * pow(smoothstep(0.72, 1.0, v), 3.0) * 0.8;
    c += vec3(0.5, 0.8, 1.0) * smoothstep(uOuverture - 0.16, uOuverture, r) * 1.2;
    gl_FragColor = vec4(c * uForce, 1.0);
  }`;

export class PorteEtoiles {
  /** @param mat matières { metal, sombre, laiton } (branchées ou non) */
  constructor(mat, { rayon = 2.5, pied = 0.3, coupe = true } = {}) {
    this.rayon = rayon; this.groupe = new THREE.Group(); this.groupe.name = 'porte_etoiles';
    this.centreY = rayon + pied; const R = alea(9), g = this.groupe;
    const pivot = this.pivot = new THREE.Group(); pivot.position.y = this.centreY; g.add(pivot);
    const tour = (pts) => { const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 72); geo.rotateX(Math.PI / 2); return geo; };
    // Anneau extérieur, massif.
    const ext = new THREE.Mesh(tour([[rayon + 0.02, -0.26], [rayon + 0.62, -0.26], [rayon + 0.7, -0.14], [rayon + 0.7, 0.14], [rayon + 0.62, 0.26], [rayon + 0.02, 0.26], [rayon + 0.02, -0.26]]), mat.metal); ext.castShadow = true; pivot.add(ext);
    // Anneau intérieur gravé de glyphes : c'est lui qui tourne.
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 64; const c = cv.getContext('2d');
    c.fillStyle = '#2b2620'; c.fillRect(0, 0, 2048, 64); c.strokeStyle = c.fillStyle = '#c9a56a'; for (let i = 0; i < 36; i++) { dessinerGlyphe(c, (i * 7 + 3) % 40, 12 + i * (2048 / 36), 9, 46, 1.8); c.globalAlpha = 0.4; c.fillRect(i * (2048 / 36), 0, 2, 64); c.globalAlpha = 1; }
    const tGl = new THREE.CanvasTexture(cv); tGl.colorSpace = THREE.SRGBColorSpace; tGl.wrapS = THREE.RepeatWrapping; tGl.anisotropy = 8;
    const matGl = brancher(new THREE.MeshStandardMaterial({ map: tGl, metalness: 0.85, roughness: 0.4, emissive: 0xffb060, emissiveMap: tGl, emissiveIntensity: 0.0 }), { coupe, bouchon: false });
    this.matGlyphes = matGl;
    const gInt = tour([[rayon - 0.02, -0.2], [rayon + 0.34, -0.3], [rayon + 0.34, 0.3], [rayon - 0.02, 0.2], [rayon - 0.02, -0.2]]);
    // Le tour de l'anneau porte la texture dans u ; on plaque les glyphes sur la face avant.
    const uv = gInt.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 2.0 - 0.5);
    this.anneau = new THREE.Mesh(gInt, matGl); this.anneau.castShadow = true; pivot.add(this.anneau);
    // Les neuf chevrons.
    this.chevrons = [];
    const gCh = new THREE.BoxGeometry(0.56, 0.5, 0.74), gCh2 = new THREE.BoxGeometry(0.3, 0.2, 0.78), gFeu = new THREE.BoxGeometry(0.2, 0.26, 0.8);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 - (i / 9) * Math.PI * 2, bras = new THREE.Group(); bras.rotation.z = a - Math.PI / 2; pivot.add(bras);
      const corps = new THREE.Mesh(gCh, mat.laiton); corps.position.y = rayon + 0.52; corps.castShadow = true; bras.add(corps);
      const dent = new THREE.Mesh(gCh2, mat.sombre); dent.position.y = rayon + 0.2; bras.add(dent);
      const m = lueur('#ff8a3a', 0.05, { coupe }); const feu = new THREE.Mesh(gFeu, m); feu.position.y = rayon + 0.5; bras.add(feu);
      this.chevrons.push({ mat: m, allume: false });
    }
    // Berceau : deux blocs qui tiennent l'anneau.
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 1.1), mat.metal); b.position.set(s * (rayon + 0.2), 0.75, 0); b.castShadow = true; g.add(b); const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.2), mat.laiton); b2.position.set(s * (rayon + 0.1), 1.6, 0); g.add(b2); }
    void R;
    // Horizon : la surface bleue qui ondule.
    this.matHorizon = new THREE.ShaderMaterial({ uniforms: { uTemps: { value: 0 }, uForce: { value: 1.05 }, uOuverture: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: HORIZON_FRAG, side: THREE.DoubleSide });
    this.horizon = new THREE.Mesh(new THREE.CircleGeometry(rayon + 0.01, 64), this.matHorizon); this.horizon.visible = false; pivot.add(this.horizon);
    // Le jaillissement à l'ouverture : une langue de lumière qui sort puis se retire.
    this.vortex = new THREE.Mesh(new THREE.SphereGeometry(rayon * 0.8, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.85, 1.0).multiplyScalar(2.6), transparent: true, opacity: 0.9, depthWrite: false })); this.vortex.visible = false; pivot.add(this.vortex);
    this.lumiere = new THREE.PointLight(0x6fb8ff, 0, 22, 1.4); this.lumiere.position.set(0, this.centreY, 1.2); g.add(this.lumiere);
    this.active = false; this.vitesseAnneau = 0; this._ouv = 0; this._ouvCible = 0; this._tVortex = -1;
  }
  allumerChevron(i, allume = true) { const ch = this.chevrons[i]; if (!ch) return; ch.allume = allume; reglerLueur(ch.mat, allume ? 3.2 : 0.05); }
  eteindre() { for (let i = 0; i < 9; i++) this.allumerChevron(i, false); this.matGlyphes.emissiveIntensity = 0; }
  /** Met la porte directement dans l'état ouvert (reprise de partie). */
  ouvrirTout() { for (let i = 0; i < 9; i++) this.allumerChevron(i, true); this.active = true; this._ouv = this._ouvCible = 1; this.horizon.visible = true; this.matGlyphes.emissiveIntensity = 0.5; }
  /** La séquence complète : les chevrons s'allument un à un, l'anneau tourne, le vortex jaillit. */
  async sequenceActivation(audio, { pas = 1050 } = {}) {
    this.matGlyphes.emissiveIntensity = 0.5;
    const roule = audio?.boucle('anneau', { volume: 0.5, bus: 'effets' });
    for (let i = 0; i < 9; i++) {
      this.vitesseAnneau = (i % 2 ? -1 : 1) * 1.1;
      await attendre(pas * 0.72);
      this.vitesseAnneau = 0; this.allumerChevron(i, true); audio?.jouer('chevron', { volume: 0.8, hauteur: 0.9 + i * 0.025 });
      await attendre(pas * 0.28);
    }
    roule?.arreter(0.4);
    await attendre(350);
    await this.ouvrir(audio);
  }
  async ouvrir(audio) {
    audio?.jouer('vortex', { volume: 1 });
    this.active = true; this.horizon.visible = true; this._ouvCible = 1; this._tVortex = 0;
    this._boucle = audio?.boucle('horizon', { volume: 0.45, bus: 'effets', fondu: 2 });
    await attendre(2300);
  }
  fermer(audio) {
    if (!this.active) return; this.active = false; this._ouvCible = 0; audio?.jouer('porte_etoiles_ferme', { volume: 0.9 }); this._boucle?.arreter(0.5); this._boucle = null;
    setTimeout(() => this.eteindre(), 900);
  }
  maj(dt, t) {
    this.anneau.rotation.z += this.vitesseAnneau * dt;
    this._ouv += (this._ouvCible - this._ouv) * Math.min(1, dt * (this._ouvCible ? 2.2 : 3.5));
    const u = this.matHorizon.uniforms; u.uTemps.value = t; u.uOuverture.value = this._ouv * 1.02;
    if (this._ouv < 0.01 && !this._ouvCible) this.horizon.visible = false;
    this.lumiere.intensity = this._ouv * (26 + Math.sin(t * 5.3) * 3 + Math.sin(t * 13.1) * 2);
    if (this._tVortex >= 0) {
      this._tVortex += dt; const k = this._tVortex / 1.7;
      if (k >= 1) { this._tVortex = -1; this.vortex.visible = false; }
      else { const e = Math.sin(Math.min(1, k * 1.25) * Math.PI); this.vortex.visible = true; this.vortex.scale.set(0.75 + 0.2 * Math.sin(t * 30), 0.75 + 0.2 * Math.cos(t * 27), 0.05 + e * 2.3); this.vortex.position.z = e * 2.6; this.vortex.material.opacity = 0.85 * (1 - k * k); this.lumiere.intensity += e * 60; }
    }
  }
  liberer() { this._boucle?.arreter(0.2); }
}
