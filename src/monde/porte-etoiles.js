// La porte des étoiles du jeu : un anneau à neuf chevrons. Design original, modélisé dans Blender (kit.py).
// L'anneau est dans le plan XY, il regarde vers +Z. Son centre est à la hauteur `rayon + pied`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attendre } from '../noyau/outils.js';
import { brancher, lueur, reglerLueur } from './materiaux.js';
import { dessinerGlyphe } from '../ui/glyphes.js';

const HORIZON_FRAG = /* glsl */`
  precision highp float; varying vec2 vUv; uniform float uTemps, uForce, uOuverture;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float f3(vec2 p){ float s = 0.0, a = 0.55; for (int i = 0; i < 3; i++) { s += a * n(p); p = p * 2.07 + vec2(3.1, 1.7); a *= 0.5; } return s; }
  void main(){
    vec2 q = vUv * 2.0 - 1.0; float r = length(q); if (r > uOuverture) discard;
    // Des volutes claires dans une eau profonde : un bruit replié sur lui-même, qui ondule depuis le centre.
    float onde = sin(r * 15.0 - uTemps * 2.4) * 0.03; q += normalize(q + 1e-4) * onde;
    vec2 w = vec2(f3(q * 2.6 + vec2(uTemps * 0.16, 0.0)), f3(q * 2.6 + vec2(5.2, -uTemps * 0.14)));
    float v = f3(q * 3.2 + w * 2.8 + uTemps * 0.05), filet = pow(1.0 - abs(2.0 * f3(q * 4.6 + w * 3.4 - uTemps * 0.08) - 1.0), 6.0);
    vec3 c = mix(vec3(0.015, 0.08, 0.34), vec3(0.15, 0.45, 0.95), smoothstep(0.3, 0.75, v));
    c += vec3(0.55, 0.8, 1.0) * filet * smoothstep(0.35, 0.8, v) * 0.95;
    c += vec3(0.4, 0.7, 1.0) * smoothstep(uOuverture - 0.22, uOuverture, r) * 0.9;
    gl_FragColor = vec4(c * uForce, 1.0);
  }`;

// Le jaillissement : une gerbe d'eau en trois dimensions, bosselée par un bruit qui file vers l'avant.
const VORTEX_VERT = /* glsl */`
  uniform float uTemps; varying float vB; varying vec3 vN, vV;
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){ vec3 d = normalize(position); vB = n(d * 3.4 - vec3(0.0, 0.0, uTemps * 5.0)) * 0.65 + n(d * 8.0 - vec3(0.0, 0.0, uTemps * 8.0)) * 0.35;
    vec4 p = modelViewMatrix * vec4(position * (0.72 + 0.55 * vB), 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`;
const VORTEX_FRAG = /* glsl */`
  precision highp float; uniform float uOpacite; varying float vB; varying vec3 vN, vV;
  void main(){ float bord = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6); vec3 c = mix(vec3(0.12, 0.4, 0.95), vec3(0.85, 0.96, 1.0), smoothstep(0.35, 0.75, vB) * 0.8 + bord * 0.5); gl_FragColor = vec4(c * 1.7, uOpacite * (0.55 + 0.45 * bord)); }`;

export class PorteEtoiles {
  /** @param kit objets modélisés ; @param mat matière du kit (matiereKit) */
  constructor(kit, mat, { rayon = 2.5, pied = 0.3, coupe = true } = {}) {
    this.rayon = rayon; this.groupe = new THREE.Group(); this.groupe.name = 'porte_etoiles';
    this.centreY = rayon + pied; const g = this.groupe;
    const pivot = this.pivot = new THREE.Group(); pivot.position.y = this.centreY; g.add(pivot);
    const tour = (pts) => { const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 72); geo.rotateX(Math.PI / 2); return geo; };
    // Anneau extérieur, chevrons et berceau : une seule géométrie, un seul appel de dessin.
    const place = (nom, mx) => kit.get(nom).geo.clone().applyMatrix4(mx), tz = (a) => new THREE.Matrix4().makeRotationZ(a), miroir = place('berceau', new THREE.Matrix4().makeRotationY(Math.PI));
    const morceaux = [kit.get('porte_anneau').geo.clone()]; for (let i = 0; i < 9; i++) morceaux.push(place('chevron', tz(-(i / 9) * Math.PI * 2)));
    const ext = this.corps = new THREE.Mesh(mergeGeometries(morceaux), mat); ext.castShadow = ext.receiveShadow = true; pivot.add(ext);
    const berceau = new THREE.Mesh(mergeGeometries([kit.get('berceau').geo.clone(), miroir]), mat); berceau.castShadow = berceau.receiveShadow = true; berceau.position.y = this.centreY - 3.0; g.add(berceau);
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
    // Les feux des neuf chevrons.
    this.chevrons = [];
    for (let i = 0; i < 9; i++) { const m = lueur('#ff8a3a', 0.05, { coupe }), feu = new THREE.Mesh(kit.get('chevron').parts.feu, m); feu.rotation.z = -(i / 9) * Math.PI * 2; pivot.add(feu); this.chevrons.push({ mat: m, allume: false }); }
    // Horizon : la surface bleue qui ondule.
    this.matHorizon = new THREE.ShaderMaterial({ uniforms: { uTemps: { value: 0 }, uForce: { value: 1.05 }, uOuverture: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: HORIZON_FRAG, side: THREE.DoubleSide });
    this.horizon = new THREE.Mesh(new THREE.CircleGeometry(rayon + 0.01, 64), this.matHorizon); this.horizon.visible = false; pivot.add(this.horizon);
    // Le jaillissement à l'ouverture : une langue de lumière qui sort puis se retire.
    this.vortex = new THREE.Mesh(new THREE.SphereGeometry(rayon * 0.8, 72, 48), new THREE.ShaderMaterial({ uniforms: { uTemps: { value: 0 }, uOpacite: { value: 0.9 } }, vertexShader: VORTEX_VERT, fragmentShader: VORTEX_FRAG, transparent: true, depthWrite: false })); this.vortex.visible = false; pivot.add(this.vortex);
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
      else { const e = Math.sin(Math.min(1, k * 1.25) * Math.PI); this.vortex.visible = true; this.vortex.scale.set(0.95 - 0.1 * e, 0.95 - 0.1 * e, 0.05 + e * 2.1); this.vortex.material.uniforms.uTemps.value = t; this.vortex.position.z = e * 2.6; this.vortex.material.uniforms.uOpacite.value = 0.95 * (1 - k * k); this.lumiere.intensity += e * 60; }
    }
  }
  liberer() { this._boucle?.arreter(0.2); }
}
