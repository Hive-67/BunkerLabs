// L'eau de la porte des étoiles : la surface debout, le jaillissement à l'ouverture, les gouttes, la vapeur.
// Tout est calculé par la carte graphique. Rien n'est tiré d'une image ni d'un film.
import * as THREE from 'three';
import { alea } from '../noyau/outils.js';

// Des vagues à crêtes pointues : on additionne des ondes qui se poussent les unes les autres.
const VAGUES = /* glsl */`
  float vagues(vec2 p, float t){
    float h = 0.0, poids = 0.0, a = 1.0, f = 1.0; vec2 q = p;
    for (int i = 0; i < 7; i++) {
      float an = float(i) * 2.39996 + 0.7; vec2 k = vec2(cos(an), sin(an)); float ph = dot(q, k) * f + t * (0.9 + 0.35 * float(i)) + float(i) * 1.7;
      float w = exp(sin(ph) - 1.0); q -= k * w * cos(ph) * a * 0.34; h += w * a; poids += a; a *= 0.72; f *= 1.42;
    }
    return h / poids;
  }`;

const HORIZON_VERT = 'varying vec2 vUv; varying vec3 vVue; void main(){ vUv = uv; vVue = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const HORIZON_FRAG = /* glsl */`
  precision highp float; varying vec2 vUv; varying vec3 vVue; uniform float uTemps, uForce, uOuverture, uAgite;
  ${VAGUES}
  // Le relief : la houle, plus les ronds qui partent du centre après le jaillissement.
  float eau(vec2 q){ float r = length(q); return vagues(q * 3.4, uTemps * 0.8) * 0.86 + vagues(q * 8.5 + 7.0, uTemps * 1.2) * 0.10 + sin(r * 26.0 - uTemps * 9.0) * 0.16 * uAgite * exp(-r * 1.2); }
  // La lumière qui danse au fond d'un bassin.
  float bassin(vec2 p, float t){ float a = vagues(p, t), b = vagues(p * 1.31 + 3.1, -t * 0.8); return pow(max(1.0 - abs(a - b) * 2.0, 0.0), 4.0); }
  void main(){
    vec2 q = vUv * 2.0 - 1.0; float r = length(q); if (r > uOuverture) discard;
    const float e = 0.014; float a = eau(q), dx = (a - eau(q + vec2(e, 0.0))) / e, dy = (a - eau(q + vec2(0.0, e))) / e;
    float relief = 0.26 + 0.22 * uAgite; vec3 no = normalize(vec3(dx * relief, dy * relief, 1.0)), v = normalize(vVue); v.z = abs(v.z);
    vec3 rf = reflect(-v, no); vec2 fond = q * 1.9 - no.xy * 0.55 - v.xy * 0.25;                     // on voit la lumière du fond à travers la surface
    float large = smoothstep(0.25, 0.75, vagues(fond * 1.35 + 11.0, uTemps * 0.32)), fin = bassin(fond * 2.3, uTemps * 0.55);
    vec3 c = mix(vec3(0.008, 0.075, 0.26), vec3(0.06, 0.34, 0.78), large);
    c += vec3(0.20, 0.55, 0.95) * fin * fin * (0.2 + 0.8 * large) * 0.5;
    float fr = pow(1.0 - max(dot(no, v), 0.0), 3.0); c = mix(c, vec3(0.42, 0.74, 1.0), fr * 0.6);
    float s1 = pow(max(dot(rf, normalize(vec3(-0.42, 0.62, 0.66))), 0.0), 42.0), s2 = pow(max(dot(rf, normalize(vec3(0.55, 0.25, 0.8))), 0.0), 70.0), s3 = pow(max(dot(rf, normalize(vec3(0.05, -0.65, 0.76))), 0.0), 24.0);
    c += vec3(0.80, 0.94, 1.0) * (s1 * 0.55 + s2 * 0.5) + vec3(0.30, 0.62, 1.0) * s3 * 0.30;
    c *= 0.72 + 0.55 * smoothstep(0.95, 0.0, r);                                                      // plus claire au centre
    float bord = smoothstep(uOuverture - 0.10, uOuverture, r + (a - 0.45) * 0.05); c += vec3(0.45, 0.78, 1.0) * bord * bord * 1.7;
    c += vec3(0.7, 0.9, 1.0) * uAgite * uAgite * 0.35;
    gl_FragColor = vec4(c * uForce, 1.0);
  }`;

const BRUIT3 = /* glsl */`
  float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ return n3(p) * 0.55 + n3(p * 2.1 + 5.0) * 0.28 + n3(p * 4.3 + 9.0) * 0.17; }`;

// Le jaillissement : une colonne d'eau poussée par l'air. position.x = angle (0 à 1), position.y = longueur (0 à 1).
const JET_VERT = /* glsl */`
  uniform float uTemps, uLong, uLarge, uRayon; varying vec3 vP, vNo, vVu; varying float vK, vH;
  ${BRUIT3}
  varying float vR;
  // Le relief d'un point : de grosses bulles, puis des bouillons plus petits, qui filent vers l'avant. On le lit dans l'espace : la pointe reste lisse.
  const mat3 TORD = mat3(0.62, 0.55, -0.56, -0.70, 0.71, -0.07, 0.36, 0.43, 0.83);
  vec2 bosses(vec3 s){ vec3 b = TORD * (s * 0.55) - vec3(0.4, 0.3, 1.0) * uTemps * 2.4; float g = n3(b) * 0.62 + n3(b * 1.9 + 5.0) * 0.38; return vec2(g - 0.5, n3(b * 4.6 + g * 1.4) * 0.65 + n3(b * 9.5) * 0.35 - 0.5); }
  vec3 lisse(float u, float k){
    float a = u * 6.2831853, tete = smoothstep(0.30, 0.70, k), r = 0.50 + 0.48 * exp(-k * 6.5) + 0.15 * tete;   // évasée au pied, serrée au milieu, gonflée en tête
    float bout = clamp((k - 0.60) / 0.40, 0.0, 1.0); r *= sqrt(max(1.0 - bout * bout, 0.0)); return vec3(vec2(cos(a), sin(a)) * r * uRayon * uLarge, uLong * (k < 0.60 ? k : 0.60 + 0.40 * sin(bout * 1.5708) * 0.92));
  }
  vec3 forme(float u, float k, out vec2 h){
    vec3 s = lisse(u, k); h = bosses(s); float bout = clamp((k - 0.60) / 0.40, 0.0, 1.0), fort = (0.12 + 0.88 * smoothstep(0.0, 0.4, k)) * min(uLong * 0.5, 1.0);
    vec3 d = normalize(vec3(s.xy * (1.0 - bout * 0.6) + vec2(1e-4, 0.0), 0.12 + bout * 1.6)); return s + d * (h.x * 2.0 + h.y * 0.42) * fort * uRayon * 0.4;
  }
  void main(){
    vec2 h, x; float k = position.y, kn = min(k, 0.985), dk = k > 0.9 ? -0.006 : 0.006; vec3 p = forme(position.x, k, h), q = forme(position.x, kn, x), pa = forme(position.x + 0.008, kn, x), pb = forme(position.x, kn + dk, x);
    vec3 n = cross(pa - q, pb - q) * sign(dk); n = length(n) > 1e-7 ? normalize(n) : vec3(0.0, 0.0, 1.0);
    vec4 m = modelViewMatrix * vec4(p, 1.0); vP = p; vNo = normalMatrix * n; vVu = -m.xyz; vK = position.y; vH = h.x + h.y * 0.35; vR = length(p.xy) / uRayon; gl_Position = projectionMatrix * m;
  }`;
const JET_FRAG = /* glsl */`
  precision highp float; uniform float uTemps, uOpacite; varying vec3 vP, vNo, vVu; varying float vK, vH, vR;
  ${BRUIT3}
  void main(){
    vec3 v = normalize(vVu), b = vec3(vP.xy * 2.2, vP.z * 0.9 - uTemps * 6.0);                             // des filets étirés dans le sens du jet
    float m = n3(b), fin = n3(b * 3.7 + m * 1.5), tres = n3(b * 9.0 + fin * 2.0);
    vec3 n = normalize(normalize(vNo) + (vec3(m, fin, tres) - 0.5) * vec3(0.55, 0.55, 0.3)); float face = abs(dot(n, v)), bord = pow(1.0 - face, 2.6);
    float haut = smoothstep(-0.34, 0.40, vH + (fin - 0.5) * 0.30 + (tres - 0.5) * 0.10);                                             // 0 au creux, 1 sur la crête
    vec3 c = mix(vec3(0.008, 0.075, 0.27), vec3(0.09, 0.40, 0.86), haut);                                      // l'eau : profonde au creux, claire sur la crête
    float ecume = smoothstep(0.50, 0.95, haut * 0.55 + fin * 0.32 + tres * 0.30) * smoothstep(0.05, 0.5, vK + 0.12); c = mix(c, vec3(0.66, 0.86, 1.0), ecume * 0.78);
    c += vec3(0.30, 0.66, 1.0) * bord * 0.75;                                                                    // la lumière prise dans l'épaisseur du bord
    vec3 rf = reflect(-v, n); c += vec3(0.85, 0.96, 1.0) * (pow(max(dot(rf, normalize(vec3(-0.35, 0.75, 0.55))), 0.0), 48.0) * 1.3 + pow(max(dot(rf, normalize(vec3(0.6, 0.1, 0.8))), 0.0), 90.0) * 0.9);
    gl_FragColor = vec4(c, uOpacite * mix(0.90, 1.0, max(ecume, bord)));
  }`;

const GOUTTES_VERT = /* glsl */`
  attribute vec3 aVit; attribute vec2 aPar; uniform float uT, uEchelle, uRayon; varying float vA;
  void main(){
    float t = uT - aPar.x * 0.7; vec3 p = position * vec3(uRayon, uRayon, 1.0) + aVit * max(t, 0.0) * (1.0 - 0.18 * max(t, 0.0)); p.y -= 2.6 * max(t, 0.0) * max(t, 0.0);
    vA = step(0.0, t) * (1.0 - smoothstep(0.5, 1.3, t)); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = vA > 0.0 ? aPar.y * uEchelle / max(-m.z, 0.4) : 0.0;
  }`;
const GOUTTES_FRAG = 'precision mediump float; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float k = smoothstep(1.0, 0.1, d); gl_FragColor = vec4(vec3(0.55, 0.82, 1.0) * 1.5 * k * vA, k * vA); }';

// La vapeur : des bouffées qui gonflent et s'effacent. uT avance de 0 à 1 à chaque jet.
const VAPEUR_VERT = /* glsl */`
  attribute vec3 aVit; attribute vec2 aPar; uniform float uT, uEchelle; varying float vA; varying vec2 vT;
  void main(){
    float t = clamp((uT - aPar.x * 0.45) / 0.55, 0.0, 1.0); vec3 p = position + aVit * (1.0 - pow(1.0 - t, 2.4)); p.y += t * t * 0.35;
    vA = t > 0.0 && t < 1.0 ? smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.6) : 0.0; vT = aPar; vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
    vA *= smoothstep(0.6, 2.0, -m.z); gl_PointSize = vA > 0.0 ? min((0.22 + 1.35 * sqrt(t)) * aPar.y * uEchelle / max(-m.z, 0.5), 420.0) : 0.0;
  }`;
const VAPEUR_FRAG = /* glsl */`
  precision mediump float; uniform vec3 uCouleur; uniform float uForce; varying float vA; varying vec2 vT;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0, b = n(q * 4.0 + vT * 37.0) * 0.6 + n(q * 9.0 + vT * 19.0) * 0.4; float k = smoothstep(1.0, 0.15, d + (b - 0.5) * 0.9); gl_FragColor = vec4(uCouleur, k * vA * uForce); }`;

export class EauDePorte {
  constructor(rayon, { pied = 0 } = {}) {
    this.rayon = rayon; this.groupe = new THREE.Group(); this.agite = 0; this._t = -1; this._ouv = 0; this._cible = 0; this.eclat = 0;
    this.matHorizon = new THREE.ShaderMaterial({ uniforms: { uTemps: { value: 0 }, uForce: { value: 1 }, uOuverture: { value: 0 }, uAgite: { value: 0 } }, vertexShader: HORIZON_VERT, fragmentShader: HORIZON_FRAG, side: THREE.DoubleSide });
    this.horizon = new THREE.Mesh(new THREE.CircleGeometry(rayon + 0.01, 72), this.matHorizon); this.horizon.visible = false; this.groupe.add(this.horizon);
    // La colonne.
    const U = 112, V = 72, pos = [], ix = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) pos.push(i / U, j / V, 0);
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    this.matJet = new THREE.ShaderMaterial({ uniforms: { uTemps: { value: 0 }, uLong: { value: 0 }, uLarge: { value: 1 }, uRayon: { value: rayon }, uOpacite: { value: 1 } }, vertexShader: JET_VERT, fragmentShader: JET_FRAG, transparent: true, side: THREE.DoubleSide });
    this.jet = new THREE.Mesh(g, this.matJet); this.jet.frustumCulled = false; this.jet.visible = false; this.groupe.add(this.jet);
    // Les gouttes.
    const R = alea(77), n = 700, p = new Float32Array(n * 3), vit = new Float32Array(n * 3), par = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 0.62, z = R(); p.set([Math.cos(a) * r, Math.sin(a) * r, 0.2 + z * 3.2], i * 3); const f = 0.8 + R() * 2.6; vit.set([Math.cos(a) * f, Math.sin(a) * f + 0.8, 1.5 + R() * 4.2 * z], i * 3); par.set([z * 0.8 + R() * 0.2, 0.010 + R() * R() * 0.035], i * 2); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(p, 3)); gg.setAttribute('aVit', new THREE.BufferAttribute(vit, 3)); gg.setAttribute('aPar', new THREE.BufferAttribute(par, 2));
    this.matGouttes = new THREE.ShaderMaterial({ uniforms: { uT: { value: -1 }, uEchelle: { value: 600 }, uRayon: { value: rayon } }, vertexShader: GOUTTES_VERT, fragmentShader: GOUTTES_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.gouttes = new THREE.Points(gg, this.matGouttes); this.gouttes.frustumCulled = false; this.gouttes.visible = false; this.gouttes.renderOrder = 4; this.groupe.add(this.gouttes);
    // La vapeur, au pied du berceau : deux bouches de chaque côté.
    const bouches = [[-3.75, 1, -1], [3.75, 1, 1], [-3.2, 1, -0.45], [3.2, 1, 0.45]], parBouche = 26, m = bouches.length * parBouche, vp = new Float32Array(m * 3), vv = new Float32Array(m * 3), va = new Float32Array(m * 2);
    bouches.forEach(([x, z, dx], b) => { for (let i = 0; i < parBouche; i++) { const k = (b * parBouche + i); vp.set([x, pied + 0.35, z * 0.55], k * 3); vv.set([dx * (0.9 + R() * 1.3), 0.5 + R() * 1.5, 0.8 + R() * 1.9], k * 3); va.set([i / parBouche, 0.7 + R() * 0.7], k * 2); } });
    const gv = new THREE.BufferGeometry(); gv.setAttribute('position', new THREE.BufferAttribute(vp, 3)); gv.setAttribute('aVit', new THREE.BufferAttribute(vv, 3)); gv.setAttribute('aPar', new THREE.BufferAttribute(va, 2));
    this.matVapeur = new THREE.ShaderMaterial({ uniforms: { uT: { value: 1 }, uEchelle: { value: 600 }, uCouleur: { value: new THREE.Color(0x8fa3b4) }, uForce: { value: 0.3 } }, vertexShader: VAPEUR_VERT, fragmentShader: VAPEUR_FRAG, transparent: true, depthWrite: false });
    this.vapeur = new THREE.Points(gv, this.matVapeur); this.vapeur.frustumCulled = false; this.vapeur.visible = false; this.vapeur.renderOrder = 6; this._tv = -1; // posée dans le repère du sol, pas dans celui de l'anneau
  }
  /** Le jaillissement complet : l'éclair, la colonne qui sort, qui se retire, puis les ronds dans l'eau. */
  jaillir() { this._t = 0; this._cible = 1; this.horizon.visible = true; }
  /** L'eau est déjà là (reprise de partie). */
  poser() { this._t = -1; this._ouv = this._cible = 1; this.agite = 0; this.horizon.visible = true; this.jet.visible = this.gouttes.visible = false; }
  retirer() { this._cible = 0; this._t = -1; this.jet.visible = this.gouttes.visible = false; }
  souffler(duree = 2.4, force = 0.3) { this._tv = 0; this._dv = duree; this.matVapeur.uniforms.uForce.value = force; this.vapeur.visible = true; }
  maj(dt, t, hauteurEcran = 720) {
    const lisse = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    this._ouv += (this._cible - this._ouv) * Math.min(1, dt * (this._cible ? 9 : 4.5)); if (this._cible && this._ouv > 0.995) this._ouv = 1; if (!this._cible && this._ouv < 0.02) { this._ouv = 0; this.horizon.visible = false; }
    this.agite *= Math.exp(-dt * 0.9); this.eclat = 0;
    if (this._t >= 0) {
      const T = this._t += dt, sort = 1 - Math.pow(1 - Math.min(1, T / 0.5), 3), rentre = lisse(0.78, 1.55, T), L = 5.4 * (sort * 0.88 + 0.12 * lisse(0.3, 0.9, T)) * (1 - rentre);
      this.jet.visible = T < 1.55; const j = this.matJet.uniforms; j.uLong.value = L; j.uLarge.value = (0.72 + 0.28 * sort) * (1 - 0.35 * rentre); j.uTemps.value = t; j.uOpacite.value = 0.97 * (1 - lisse(1.38, 1.55, T));
      this.gouttes.visible = T < 2.2; this.matGouttes.uniforms.uT.value = T - 0.18; this.agite = Math.max(this.agite, T < 1.55 ? 0.55 : 1); this.eclat = Math.exp(-T * 6) * 0.9 + sort * (1 - rentre) * 0.7;
      if (T > 2.2) { this._t = -1; this.agite = 1; }
    }
    if (this._tv >= 0) { this._tv += dt / this._dv; this.matVapeur.uniforms.uT.value = this._tv; if (this._tv >= 1) { this._tv = -1; this.vapeur.visible = false; } }
    this.matGouttes.uniforms.uEchelle.value = this.matVapeur.uniforms.uEchelle.value = hauteurEcran * 0.9;
    const u = this.matHorizon.uniforms; u.uTemps.value = t; u.uOuverture.value = this._ouv * 1.02; u.uAgite.value = this.agite; u.uForce.value = 1 + this.eclat * 0.7;
  }
  get ouverture() { return this._ouv; }
}
