// La porte des étoiles du jeu : un anneau à neuf chevrons. Design original, modélisé dans Blender (kit.py).
// L'anneau est dans le plan XY, il regarde vers +Z. Son centre est à la hauteur `rayon + pied`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attendre } from '../noyau/outils.js';
import { brancher, lueur, reglerLueur } from './materiaux.js';
import { dessinerGlyphe } from '../ui/glyphes.js';

// L'horizon : une eau debout. On calcule la hauteur des vagues, sa pente donne les reflets.
const HORIZON_FRAG = /* glsl */`
  precision highp float; varying vec2 vUv; varying vec3 vVue; uniform float uTemps, uForce, uOuverture;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float eau(vec2 q){ float r = length(q), t = uTemps; vec2 w = vec2(n(q * 2.2 + t * 0.22), n(q * 2.2 + vec2(5.2, -t * 0.19)));
    return n(q * 3.0 + w * 2.4 - t * 0.12) * 0.62 + n(q * 7.5 + w * 3.0 + t * 0.2) * 0.26 + sin(r * 17.0 - t * 2.6 + w.x * 5.0) * 0.07 * smoothstep(0.0, 0.3, r); }
  void main(){
    vec2 q = vUv * 2.0 - 1.0; float r = length(q); if (r > uOuverture) discard;
    float e = 0.012, a = eau(q), ax = eau(q + vec2(e, 0.0)), ay = eau(q + vec2(0.0, e));
    vec3 no = normalize(vec3((a - ax) / e * 0.55, (a - ay) / e * 0.55, 1.0)), v = normalize(vVue); v.z = abs(v.z);
    float fr = pow(1.0 - max(dot(no, v), 0.0), 3.0), sp = pow(max(dot(reflect(-normalize(vec3(-0.35, 0.75, 0.6)), no), v), 0.0), 26.0), sp2 = pow(max(dot(reflect(-normalize(vec3(0.6, -0.2, 0.7)), no), v), 0.0), 14.0);
    float caus = pow(1.0 - abs(2.0 * a - 0.98), 7.0);
    vec3 c = mix(vec3(0.004, 0.035, 0.16), vec3(0.03, 0.2, 0.52), smoothstep(0.3, 0.85, a));
    c += vec3(0.25, 0.62, 1.0) * caus * 0.36 + vec3(0.12, 0.42, 0.85) * fr * 0.9 + vec3(0.8, 0.95, 1.0) * sp * 1.1 + vec3(0.25, 0.55, 0.9) * sp2 * 0.35;
    c *= 0.75 + 0.45 * smoothstep(1.0, 0.0, r);
    float b = smoothstep(uOuverture - 0.16, uOuverture, r); c += vec3(0.35, 0.72, 1.0) * b * b * (1.1 + 0.5 * sin(uTemps * 3.0 + a * 12.0));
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

/** Les 36 glyphes : une image de couleur, et une image de relief qui sert aussi à les allumer. */
function texturesGlyphes() {
  const L = 4096, H = 128, pas = L / 36, creer = (fond, trait, ep) => {
    const cv = document.createElement('canvas'); cv.width = L; cv.height = H; const c = cv.getContext('2d'); c.fillStyle = fond; c.fillRect(0, 0, L, H); c.strokeStyle = c.fillStyle = trait;
    for (let i = 0; i < 36; i++) dessinerGlyphe(c, (i * 7 + 3) % 40, (i + 0.5) * pas - 27, 26, 76, ep);
    const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  };
  const image = creer('#4a4036', '#d9b377', 2.3); image.colorSpace = THREE.SRGBColorSpace; return { image, relief: creer('#000', '#fff', 2.0) };
}
/** Deux bandes coniques, devant et derrière, où sont gravés les glyphes. */
function couronneGlyphes(rayon) {
  const N = 144, pos = [], uv = [], ix = [];
  for (const s of [1, -1]) {
    const b = pos.length / 3;
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; for (const [r, z, v] of [[rayon + 0.015, 0.214, 0], [rayon + 0.315, 0.285, 1]]) { pos.push(Math.sin(a) * r, Math.cos(a) * r, s * z); uv.push((s * i) / N, v); } }
    for (let i = 0; i < N; i++) { const q = b + i * 2; if (s > 0) ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export class PorteEtoiles {
  /** @param kit objets modélisés ; @param mat matière du kit (matiereKit) */
  constructor(kit, mat, { rayon = 2.5, pied = 0.3, coupe = true } = {}) {
    this.rayon = rayon; this.groupe = new THREE.Group(); this.groupe.name = 'porte_etoiles';
    this.centreY = rayon + pied; const g = this.groupe;
    const pivot = this.pivot = new THREE.Group(); pivot.position.y = this.centreY; g.add(pivot);
    // Anneau extérieur, chevrons et berceau : une seule géométrie, un seul appel de dessin.
    const place = (nom, mx) => kit.get(nom).geo.clone().applyMatrix4(mx), tz = (a) => new THREE.Matrix4().makeRotationZ(a), miroir = place('berceau', new THREE.Matrix4().makeRotationY(Math.PI));
    const morceaux = [kit.get('porte_anneau').geo.clone()]; for (let i = 0; i < 9; i++) morceaux.push(place('chevron', tz(-(i / 9) * Math.PI * 2)));
    const ext = this.corps = new THREE.Mesh(mergeGeometries(morceaux), mat); ext.castShadow = ext.receiveShadow = true; pivot.add(ext);
    const berceau = new THREE.Mesh(mergeGeometries([kit.get('berceau').geo.clone(), miroir]), mat); berceau.castShadow = berceau.receiveShadow = true; berceau.position.y = this.centreY - 3.0; g.add(berceau);
    // Anneau intérieur gravé de glyphes : c'est lui qui tourne.
    const { image, relief } = texturesGlyphes();
    const matGl = brancher(new THREE.MeshStandardMaterial({ map: image, bumpMap: relief, bumpScale: 5, metalness: 0.8, roughness: 0.42, emissive: 0xffa040, emissiveMap: relief, emissiveIntensity: 0.0 }), { coupe, bouchon: false });
    this.matGlyphes = matGl;
    this.anneau = new THREE.Mesh(couronneGlyphes(rayon), matGl); this.anneau.receiveShadow = true; pivot.add(this.anneau);
    const rotor = new THREE.Mesh(kit.get('porte_rotor').geo, mat); rotor.castShadow = rotor.receiveShadow = true; this.anneau.add(rotor);
    // Les feux des neuf chevrons.
    this.chevrons = [];
    for (let i = 0; i < 9; i++) { const m = lueur('#ff8a3a', 0.05, { coupe }), feu = new THREE.Mesh(kit.get('chevron').parts.feu, m); feu.rotation.z = -(i / 9) * Math.PI * 2; pivot.add(feu); this.chevrons.push({ mat: m, allume: false }); }
    // Horizon : la surface bleue qui ondule.
    this.matHorizon = new THREE.ShaderMaterial({ uniforms: { uTemps: { value: 0 }, uForce: { value: 1.05 }, uOuverture: { value: 0 } }, vertexShader: 'varying vec2 vUv; varying vec3 vVue; void main(){ vUv = uv; vVue = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: HORIZON_FRAG, side: THREE.DoubleSide });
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
