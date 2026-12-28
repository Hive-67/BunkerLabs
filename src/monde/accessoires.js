// Fabrique les objets du vaisseau à partir du kit modélisé dans Blender (monde/kit.js), et leur ajoute ce qui vit : écrans, voyants, étiquettes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { alea } from '../noyau/outils.js';
import { brancher, lueur, reglerLueur } from './materiaux.js';
import { dessinerGlyphe } from '../ui/glyphes.js';

const RAD = Math.PI / 180;

/** Fait une petite texture de texte (étiquettes, écrans). */
export function textureTexte(lignes, { l = 256, h = 128, fond = null, couleur = '#ffb454', taille = 30, gras = 600, glyphes = false } = {}) {
  const cv = document.createElement('canvas'); cv.width = l; cv.height = h; const c = cv.getContext('2d');
  if (fond) { c.fillStyle = fond; c.fillRect(0, 0, l, h); }
  c.fillStyle = couleur; c.strokeStyle = couleur; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${gras} ${taille}px "Exo 2 Variable", system-ui, sans-serif`;
  lignes.forEach((t, i) => {
    const y = h / 2 + (i - (lignes.length - 1) / 2) * taille * 1.25;
    if (glyphes) { const n = t.length, pas = taille * 0.8, x0 = l / 2 - (n * pas) / 2; for (let k = 0; k < n; k++) if (t[k] !== ' ') dessinerGlyphe(c, t.charCodeAt(k) % 40, x0 + k * pas, y - taille / 2, taille, 1.6); } else c.fillText(t, l / 2, y);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const ecrans = new Map();
/** Texture d'écran de pupitre : lignes de glyphes, barres, alertes. Une par type, partagée. */
export function textureEcran(type) {
  if (ecrans.has(type)) return ecrans.get(type);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const c = cv.getContext('2d'), R = alea(type.length * 53 + type.charCodeAt(0));
  const teintes = { erreurs: ['#1a0604', '#ff6a4a', '#ffb454'], donnees: ['#031114', '#6fe3e1', '#bff7f5'], alerte: ['#1a0d03', '#ffb454', '#ff5a3a'], piratage: ['#06120c', '#8fe39a', '#d8ffd8'], porte: ['#030d16', '#7fc4ff', '#d5ecff'], filtres: ['#0a1206', '#b7e36f', '#ffb454'] }[type] || ['#031114', '#6fe3e1', '#bff7f5'];
  c.fillStyle = teintes[0]; c.fillRect(0, 0, 256, 160);
  c.strokeStyle = teintes[1]; c.fillStyle = teintes[1]; c.globalAlpha = 0.9; c.lineWidth = 1.5; c.strokeRect(6, 6, 244, 148);
  for (let ligne = 0; ligne < 6; ligne++) {
    const y = 16 + ligne * 21, n = 4 + Math.floor(R() * 12);
    c.strokeStyle = c.fillStyle = (type === 'erreurs' || type === 'alerte') && R() < 0.35 ? teintes[2] : teintes[1];
    for (let k = 0; k < n; k++) dessinerGlyphe(c, Math.floor(R() * 40), 14 + k * 13, y, 15, 1.4);
    if (R() < 0.5) { c.globalAlpha = 0.5; c.fillRect(14 + n * 13 + 8, y + 5, 30 + R() * 50, 5); c.globalAlpha = 0.9; }
  }
  if (type === 'piratage') { c.strokeStyle = teintes[2]; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) c.strokeRect(150 + i * 19, 86 + j * 19, 15, 15); }
  if (type === 'porte') { c.strokeStyle = teintes[2]; c.lineWidth = 4; c.beginPath(); c.arc(200, 108, 30, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1.5; }
  if (type === 'alerte' || type === 'erreurs') { c.fillStyle = teintes[2]; c.beginPath(); c.moveTo(214, 96); c.lineTo(240, 142); c.lineTo(188, 142); c.closePath(); c.fill(); c.fillStyle = teintes[0]; c.fillRect(211, 110, 6, 18); c.fillRect(211, 132, 6, 5); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ecrans.set(type, t); return t;
}

// Petits objets posés sur les meubles ou collés aux murs : pas d'obstacle pour la navigation.
const PETITS = {
  tablette: (f) => f.tablette(), carnet: (f) => f.carnet(0x3a2c22), carnet_dessins: (f) => f.carnet(0x26323a), plaque: (f) => f.plaque(), trousse: (f) => f.trousse(),
  halteres: (f) => f.halteres(), photo: (f) => f.photo(), bottes: (f) => f.bottes(), griffonnages: (f, def) => f.griffonnages(def.motif),
};

/** Un signe extraterrestre : courbes et griffes, sans rapport avec l'écriture du vaisseau. */
export function dessinerSigne(c, graine, t = 256) {
  const R = alea(graine * 131 + 7), m = t / 2; c.lineCap = 'round'; c.strokeStyle = '#7dffe9'; c.shadowColor = '#2fd8c0'; c.shadowBlur = t * 0.06;
  for (let i = 0; i < 3; i++) { const r = m * (0.3 + i * 0.2), a = R() * 6.3; c.lineWidth = t * (0.028 - i * 0.006); c.beginPath(); c.arc(m, m, r, a, a + 2.2 + R() * 2.6); c.stroke(); }
  for (let i = 0; i < 6; i++) { const a = R() * 6.3, r0 = m * (0.1 + R() * 0.25), r1 = m * (0.5 + R() * 0.4), b = a + (R() - 0.5) * 1.3; c.lineWidth = t * (0.01 + R() * 0.016); c.beginPath(); c.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); c.quadraticCurveTo(m + Math.cos(b) * r1 * 0.8, m + Math.sin(b) * r1 * 0.8, m + Math.cos(b) * r1, m + Math.sin(a) * r1); c.stroke(); }
  c.fillStyle = '#d8fff8'; for (let i = 0; i < 4; i++) { const a = R() * 6.3, r = m * (0.4 + R() * 0.45); c.beginPath(); c.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, t * 0.014, 0, 7); c.fill(); }
}
function textureSigne(graine) { const cv = document.createElement('canvas'); cv.width = cv.height = 256; dessinerSigne(cv.getContext('2d'), graine); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }

/** Un tube organique : pointu au sol, renflé au milieu, annelé. */
function tentacule(courbe, ep, graine) {
  const N = 36, C = 9, g = new THREE.TubeGeometry(courbe, N, 1, C), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const u = i / N, k = ep * (0.12 + 1.15 * Math.sin(Math.PI * Math.min(1, u * 1.25 + 0.02) * 0.62)) * (1 + 0.13 * Math.sin(u * 46 + graine)); courbe.getPointAt(u, c);
    for (let j = 0; j <= C; j++) { const n = i * (C + 1) + j; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c); p.setXYZ(n, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); return g;
}

/** Un plant : une tige et huit feuilles arquées, dans une seule géométrie. */
function geometriePlant() {
  const pos = [], idx = [], R = alea(77);
  const ruban = (a, y0, long, larg, monte) => {
    const dx = Math.cos(a), dz = Math.sin(a), b = pos.length / 3;
    for (let k = 0; k <= 4; k++) { const u = k / 4, r = long * u, y = y0 + monte * u - 1.5 * monte * u * u, l = larg * Math.sin(Math.PI * (0.12 + 0.88 * u)) + 0.002; pos.push(dx * r - dz * l, y, dz * r + dx * l, dx * r + dz * l, y, dz * r - dx * l); }
    for (let k = 0; k < 4; k++) { const q = b + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  };
  for (const a of [0, Math.PI / 2]) { const b = pos.length / 3, dx = Math.cos(a) * 0.012, dz = Math.sin(a) * 0.012; pos.push(-dx, 0, -dz, dx, 0, dz, -dx * 0.4, 0.8, -dz * 0.4, dx * 0.4, 0.8, dz * 0.4); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  for (let i = 0; i < 8; i++) ruban(i * 2.4, 0.16 + i * 0.085, 0.42 - i * 0.03, 0.06, 0.16 + R() * 0.16);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Un écran vivant : les lignes de données s'écrivent, se remplacent, et une barre de balayage passe. */
const T_ECRAN = { value: 0 };
export function animerEcran(m) {
  const phase = { value: Math.random() * 50 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTE = T_ECRAN; sh.uniforms.uPE = phase;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTE, uPE; float hE(float n){ return fract(sin(n * 12.9898) * 43758.5453); }').replace('#include <map_fragment>', `#include <map_fragment>
      { float t = uTE + uPE, rang = floor(vMapUv.y * 16.0), tour = floor(t * 0.22 + hE(rang) * 3.0), ici = fract(t * 0.22 + hE(rang) * 3.0);
        float vif = step(0.72, hE(rang * 3.7 + tour)); // une ligne sur quatre se réécrit
        float bord = ici * 3.0, ecrit = vMapUv.x < bord ? 1.0 : 0.12; diffuseColor.rgb *= mix(1.0, ecrit, vif); diffuseColor.rgb += vif * step(abs(vMapUv.x - bord), 0.012) * vec3(0.5, 0.9, 0.9) * step(bord, 1.0) * 0.6;
        float b = fract(vMapUv.y + t * 0.16); diffuseColor.rgb *= 0.92 + 0.5 * smoothstep(0.9, 1.0, b); float fin = clamp(1.0 - fwidth(vMapUv.y) * 160.0, 0.0, 1.0); diffuseColor.rgb *= 1.0 - 0.22 * fin * (0.5 + 0.5 * sin(vMapUv.y * 620.0)); }`);
  };
  m.customProgramCacheKey = () => 'ecran-vivant'; return m;
}
export const majEcrans = (t) => { T_ECRAN.value = t; };

export class Fabrique {
  /**
   * @param kit Map des objets modélisés (Ressources.kit)
   * @param mat matières du vaisseau (creerMatieres)
   */
  constructor(kit, mat) {
    this.kit = kit; this.mat = mat; this.R = alea(77); this.animes = [];
    this.verre = brancher(new THREE.MeshStandardMaterial({ color: 0x9fd8ee, emissive: 0x2a6f8a, emissiveIntensity: 0.55, metalness: 0.1, roughness: 0.18, transparent: true, opacity: 0.5, depthWrite: false, alphaMap: this._givre() }), { coupe: true, carte: false });
    this.fiole = new THREE.MeshStandardMaterial({ color: 0xbfe8f0, transparent: true, opacity: 0.55, roughness: 0.1 });
    this.ombreStase = new THREE.MeshBasicMaterial({ color: 0x0a1820 });
    this.caoutchouc = brancher(new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.8, metalness: 0.1 }));
  }
  _givre() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), R = alea(5);
    c.fillStyle = '#777'; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { const v = 120 + R() * 135; c.fillStyle = `rgba(${v},${v},${v},${0.15 + R() * 0.35})`; const s = 1 + R() * 9; c.fillRect(R() * 128, R() * 128, s, s * (0.3 + R())); }
    const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.5, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(255,255,255,.6)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }

  /** Un objet du kit : { objet, taille, m } ; m = les matières de ses morceaux vivants (ecran, niveau, four...). */
  piece(nom, { coupe = false, ecran = 'donnees', forceEcran = 1.6 } = {}) {
    const src = this.kit.get(nom), g = new THREE.Group(), m = {}; if (!src) { console.warn('Objet absent du kit :', nom); return { objet: g, taille: new THREE.Vector3(0.5, 0.5, 0.5), m }; }
    if (src.geo) { const o = new THREE.Mesh(src.geo, coupe ? this.mat.kitCoupe : this.mat.kit); o.castShadow = o.receiveShadow = true; g.add(o); }
    for (const [k, geo] of Object.entries(src.parts)) {
      m[k] = k === 'ecran' ? (nom === 'compteur' ? (x) => x : animerEcran)(new THREE.MeshBasicMaterial({ map: textureEcran(ecran), color: new THREE.Color(forceEcran, forceEcran, forceEcran) })) : k === 'verre' ? this.fiole : lueur({ sarcelle: '#6fe3e1', niveau: '#ff5a3a', four: '#ff7a2a', feu: '#ff8a3a' }[k] || '#ffffff', 1.6, { coupe });
      g.add(new THREE.Mesh(geo, m[k]));
    }
    return { objet: g, taille: src.taille, m };
  }

  /** Fabrique un objet du plan. Retourne { objet, obstacle, maj } ; obstacle = [demiX, demiZ, hauteur] ou null. */
  creer(def) {
    const t = def.type; let r;
    if (t.startsWith('k:')) { const { objet: o, taille: s } = this.piece(t.slice(2)); if (def.echelle) o.children.forEach((c) => c.scale.setScalar(def.echelle)); r = { objet: o, obstacle: s.y > 0.5 && def.y === undefined ? [s.x / 2, s.z / 2, s.y] : null }; }
    else if (PETITS[t]) r = { objet: PETITS[t](this, def), obstacle: null };
    else if (typeof this[t] === 'function') r = this[t](def);
    else { console.warn('Type d\'objet inconnu :', t); r = { objet: new THREE.Group() }; }
    const o = r.objet; o.position.set(def.pos[0], def.y || 0, def.pos[1]); o.rotation.y = (def.rot || 0) * RAD;
    o.name = def.id || t;
    return r;
  }
  /** Pose un objet penché ou renversé : son point le plus bas touche le sol. */
  _auSol(o) { o.updateMatrixWorld(true); o.position.y -= new THREE.Box3().setFromObject(o, true).min.y; return o; }
  _boite(l, h, p, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; return m; }

  // ---------- Chapitre 2 : les traces extraterrestres et les nouvelles salles ----------
  /** Un signe que seule Chloé voit. */
  signe(def) {
    const m = new THREE.MeshBasicMaterial({ map: textureSigne(def.motif || 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1, 1, 1), side: THREE.DoubleSide });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), m), phase = this.R() * 9;
    return { objet: p, obstacle: null, signe: m, maj: (dt, t) => { m.color.setScalar((m.userData.lu ? 0.35 : 1.7) + (m.userData.lu ? 0.05 : 0.5) * Math.sin(t * 2.1 + phase)); } };
  }
  /** La carte des étoiles : un socle et une galaxie en lumière qui tourne. */
  carte_etoiles() {
    const g = new THREE.Group(), R = this.R, N = 5200, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color();
    const { objet: table } = this.piece('table_carte'), socle = table;
    for (let i = 0; i < N; i++) {
      const r = Math.pow(R(), 0.7) * 1.7, bras = Math.floor(R() * 3) * (Math.PI * 2 / 3), a = bras + r * 2.3 + (R() - 0.5) * (0.9 - r * 0.2), e = (R() - 0.5) * 0.34 * Math.exp(-r * 1.4) + (R() - 0.5) * 0.05;
      pos.set([Math.cos(a) * r, e, Math.sin(a) * r], i * 3); c.set(r < 0.45 ? '#ffd9a0' : R() < 0.5 ? '#7fa8ff' : '#b8e8ff').multiplyScalar(0.7 + R()); col.set([c.r, c.g, c.b], i * 3);
    }
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gp.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const nuage = new THREE.Points(gp, new THREE.PointsMaterial({ size: 0.026, opacity: 0.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); nuage.position.y = 1.75; nuage.rotation.x = 0.28;
    g.add(table, nuage);
    return { objet: g, cible: socle, obstacle: [1.3, 1.3, 0.8], maj: (dt, t) => { nuage.rotation.y = t * 0.12; nuage.material.opacity = 0.5 + 0.12 * Math.sin(t * 1.7); } };
  }
  /** La balise : une chose organique, noire, parcourue de veines qui battent. */
  balise() {
    const g = new THREE.Group(), R = alea(41), noir = brancher(new THREE.MeshStandardMaterial({ color: 0x070c0e, metalness: 0.1, roughness: 0.42, envMapIntensity: 0.45 })), veine = lueur('#35f0d0', 2.4);
    const tige = (n, mat, ep, h, ecart) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R(), pts = []; for (let k = 0; k <= 6; k++) { const u = k / 6, r = ecart * (1 - u) ** 1.6 + 0.12 + Math.sin(u * 7 + i) * 0.05; pts.push(new THREE.Vector3(Math.cos(a + u * 1.6) * r, u * h * (0.75 + R() * 0.12), Math.sin(a + u * 1.6) * r)); } const m = new THREE.Mesh(tentacule(new THREE.CatmullRomCurve3(pts), ep, i), mat); m.castShadow = mat === noir; g.add(m); } };
    tige(9, noir, 0.085, 2.3, 0.85); tige(5, veine, 0.022, 2.4, 0.72);
    const bulbe = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 12), noir); bulbe.scale.y = 1.5; bulbe.position.y = 1.98; g.add(bulbe);
    const oeil = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 2), veine); oeil.position.y = 1.55; g.add(oeil);
    return { objet: g, obstacle: [0.8, 0.8, 2], balise: veine, maj: (dt, t) => { const k = veine.userData.mort ? 0 : 1; const b = Math.pow(Math.max(0, Math.sin(t * 2.4)), 6); veine.color.copy(veine.userData.couleur).multiplyScalar(k ? 1 + 2.6 * b : 0.02); oeil.scale.setScalar(k ? 1 + 0.12 * b : 0.8); } };
  }
  /** Un bac de culture : des plants fanés qui retombent, et quelques-uns qui ont tenu. */
  bac_serre() {
    const { objet: g } = this.piece('bac_serre'), R = this.R, o = new THREE.Object3D(), geo = geometriePlant();
    const semer = (n, couleur, haut, penche) => {
      const im = new THREE.InstancedMesh(geo, brancher(new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.85, side: THREE.DoubleSide })), n);
      for (let i = 0; i < n; i++) { const e = haut * (0.6 + R() * 0.7); o.position.set((R() - 0.5) * 2.9, 0.56, (R() - 0.5) * 0.5); o.rotation.set((R() - 0.5) * penche, R() * 6.3, (R() - 0.5) * penche); o.scale.set(e, e, e); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setScalar(0.65 + R() * 0.6)); }
      im.castShadow = true; g.add(im);
    };
    semer(17, 0x6a4e28, 0.75, 1.1); semer(6, 0x3f7a35, 0.95, 0.25);
    return { objet: g, obstacle: [1.75, 0.52, 0.9] };
  }

  // ---------- Pupitre : console ancienne, plateau incliné, écran de glyphes ----------
  pupitre(def) {
    const L = def.large ? 2.2 : 1.3, { objet: g, m } = this.piece(def.large ? 'pupitre_large' : 'pupitre', { ecran: def.ecran || 'donnees', forceEcran: 1.9 }), matEcran = m.ecran;
    const phase = this.R() * 10;
    return { objet: g, obstacle: [L / 2 + 0.05, 0.45, 1.1], ecran: matEcran, maj: (dt, t) => { const s = 1.55 + 0.25 * Math.sin(t * 2.3 + phase) + (Math.sin(t * 31 + phase) > 0.985 ? -0.9 : 0); matEcran.color.setScalar(s * (matEcran.userData.force ?? 1)); } };
  }

  fauteuil() { return { objet: this.piece('fauteuil').objet, obstacle: [0.5, 0.5, 1.3] }; }
  tablee(def) {
    const g = new THREE.Group(), { objet: t, taille: s } = this.piece('table_longue');
    if (def.renversee) { t.rotation.x = 1.476; t.position.z = 0.3; this._auSol(t); } g.add(t); // couchée sur le côté
    for (const [x, z, r] of [[-0.55, 0.85, 180], [0.5, 0.9, 170], [-0.5, -0.85, 0], [0.55, -0.9, 20]]) {
      if (def.renversee && this.R() < 0.5) continue;
      const c = this.piece('chaise').objet; c.position.set(x, 0, z); c.rotation.y = r * RAD + (this.R() - 0.5) * 0.5;
      if (def.renversee) { c.rotation.x = -1.5; this._auSol(c); } g.add(c);
    }
    return { objet: g, obstacle: [s.x / 2 + 0.1, s.z / 2 + 0.75, 0.9] };
  }
  ratelier() {
    const { objet: g, taille: s } = this.piece('ratelier');
    // Le dessus des deux tablettes : 1,17 et 1,87 m.
    for (const [x, y] of [[-1.5, 1.17], [0.5, 1.17], [1.5, 1.87], [-0.5, 1.87], [0.5, 1.87]]) { const a = this.piece('arme_longue').objet; a.position.set(x, y, -0.02); g.add(a); }
    return { objet: g, obstacle: [s.x / 2, 0.35, 2.2] };
  }
  sac() { return { objet: this.piece('sac').objet, obstacle: null }; }
  kit_analyse() { return { objet: this.piece('kit_analyse').objet, obstacle: null }; }
  conteneurs() {
    const g = new THREE.Group();
    // Trois en triangle, et un quatrième posé au milieu, sur leurs couvercles.
    for (const [x, z, y] of [[0, 0, 0], [0.33, 0, 0], [0.165, 0.286, 0], [0.165, 0.095, 0.336]]) { const c = this.piece('conteneur_calcaire').objet; c.position.set(x, y, z); c.rotation.y = this.R() - 0.5; g.add(c); }
    return { objet: g, obstacle: [0.35, 0.35, 0.5] };
  }

  // ---------- Kino : petite sphère volante avec une caméra, posée sur une caisse ----------
  kino() { const { objet: g, m } = this.piece('kino'); reglerLueur(m.sarcelle, 2.2); g.userData.lentille = m.sarcelle; return g; }
  kino_caisse() {
    const { objet: g, taille } = this.piece('caisse_large');
    const h = taille.y, kino = this.kino(); kino.position.set(0, h + 0.144, -0.1); kino.rotation.y = 0.6; // posé sur le couvercle, derrière l'étiquette
    g.add(kino);
    const et = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2), new THREE.MeshBasicMaterial({ map: textureTexte(['POUR MOI'], { l: 256, h: 84, taille: 44, couleur: '#f3e6cf', fond: '#2a2118' }), color: new THREE.Color(1.3, 1.3, 1.3) }));
    et.rotation.x = -Math.PI / 2; et.position.set(0.02, h + 0.004, 0.12); et.rotation.z = 0.05; g.add(et);
    return { objet: g, obstacle: [0.7, 0.45, h], kino };
  }

  // ---------- Distributeur de pâte nutritive ----------
  distributeur() {
    const { objet: g } = this.piece('distributeur', { ecran: 'filtres' }), bol = this.piece('bol').objet; bol.position.set(0, 0.975, 0.3); bol.visible = false; g.add(bol);
    const pate = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.06, 0.03, 16), new THREE.MeshStandardMaterial({ color: 0x8c8468, roughness: 0.9 })); pate.position.set(0, 1.04, 0.3); pate.visible = false; g.add(pate);
    return { objet: g, obstacle: [0.8, 0.45, 2.1], bol, pate };
  }

  // ---------- Salle des filtres ----------
  reservoir() {
    const { objet: g, m } = this.piece('reservoir', { coupe: true }); g.userData.niveau = m.niveau;
    return { objet: g, obstacle: [0.95, 0.95, 2.6], niveau: m.niveau };
  }
  module_filtres() {
    const { objet: g, m } = this.piece('module_filtres', { ecran: 'filtres', forceEcran: 1.5, coupe: true }); reglerLueur(m.four, 0.15);
    return { objet: g, obstacle: [1.5, 0.65, 1.9], ecran: m.ecran, four: m.four };
  }

  // ---------- Compteur mural de la salle d'embarquement ----------
  compteur_mural() {
    const { objet: g, m } = this.piece('compteur', { coupe: true }), cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    m.ecran.map = tex; m.ecran.color.setScalar(1.8);
    const dessiner = (texte, actif) => {
      const c = cv.getContext('2d'); c.fillStyle = '#04080a'; c.fillRect(0, 0, 512, 192);
      c.strokeStyle = actif ? '#7fc4ff' : '#253038'; c.lineWidth = 3; c.strokeRect(8, 8, 496, 176);
      c.fillStyle = actif ? '#bfe4ff' : '#1c262c'; c.font = '300 118px "Exo 2 Variable", ui-monospace, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texte, 256, 104);
      c.strokeStyle = c.fillStyle; for (let i = 0; i < 9; i++) dessinerGlyphe(c, i * 3 + 1, 30 + i * 52, 16, 20, 1.6);
      tex.needsUpdate = true;
    };
    dessiner('-- : --', false);
    return { objet: g, obstacle: null, dessiner };
  }

  // ---------- Désordre : câbles, panneaux tombés, débris ----------
  /** Des câbles arrachés, qui traînent par terre. Un seul appel de dessin. */
  cables(def) {
    const g = new THREE.Group(), R = this.R, L = def.longueur || 2.5, morceaux = [];
    for (let k = 0; k < 3; k++) {
      const r = 0.022 + R() * 0.014, pts = []; let x = -L / 2 + (R() - 0.5) * 0.5, z = (k - 1) * 0.16;
      // Posé au sol ; un câble qui en croise un autre passe un peu au-dessus.
      for (let i = 0; i <= 7; i++) { pts.push(new THREE.Vector3(x, r + (i > 0 && i < 7 ? k * 0.02 * R() : 0), z)); x += L / 7; z += (R() - 0.5) * 0.5; }
      const courbe = new THREE.CatmullRomCurve3(pts); morceaux.push(new THREE.TubeGeometry(courbe, 28, r, 6));
      for (const u of [0, 1]) { const bout = new THREE.SphereGeometry(r, 6, 4); bout.translate(...courbe.getPoint(u).toArray()); morceaux.push(bout); }
    }
    const m = new THREE.Mesh(mergeGeometries(morceaux), this.caoutchouc); m.castShadow = m.receiveShadow = true; g.add(m);
    return { objet: g, obstacle: null };
  }
  /** Un panneau tombé d'un mur : à plat, un côté calé sur un morceau de métal. */
  panneau_tombe() { const { objet: g } = this.piece('panneau'), cale = new THREE.Mesh(this.kit.get('debris').geo, this.mat.kit); g.children[0].rotation.set(0.03, 0, 0.075); this._auSol(g.children[0]); cale.scale.set(1.2, 4.6, 1.2); cale.position.set(0.55, 0, 0.1); this._auSol(cale); cale.castShadow = cale.receiveShadow = true; g.add(cale); return { objet: g, obstacle: [0.8, 0.55, 0.4] }; }
  debris(def) {
    const n = def.nb || 10, R = this.R, im = new THREE.InstancedMesh(this.kit.get('debris').geo, this.mat.kit, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, d = Math.sqrt(R()) * (def.rayon || 1.5); o.position.set(Math.cos(a) * d, 0.03 + R() * 0.03, Math.sin(a) * d); o.rotation.set(R() * 6, R() * 6, R() * 6); o.scale.set(0.5 + R() * 1.8, 0.3 + R() * 0.6, 0.5 + R() * 2.2); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.castShadow = true; im.frustumCulled = false; const g = new THREE.Group(); g.add(im);
    return { objet: g, obstacle: null };
  }
  vapeur(def) { const g = new THREE.Group(); g.userData.vapeur = { dir: (def.dir || 0) * RAD }; return { objet: g, obstacle: null }; }

  // ---------- Petits objets des chambres ----------
  tablette() { return this.piece('tablette').objet; }
  carnet(couleur = 0x3a2c22) { const g = new THREE.Group(); const m = brancher(new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.85 })); g.add(this._boite(0.22, 0.035, 0.3, m), this._boite(0.2, 0.03, 0.28, this.mat.papier, 0.005, 0.004, 0)); return g; }
  plaque() { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.006, 16), this.mat.laiton); p.scale.x = 1.6; p.position.y = 0.01; g.add(p); const ch = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.004, 4, 20), this.mat.metal); ch.rotation.x = Math.PI / 2; ch.position.set(0.1, 0.008, 0); g.add(ch); return g; }
  trousse() { return this.piece('trousse').objet; }
  halteres() { return this.piece('halteres').objet; }
  photo() { const g = new THREE.Group(); g.add(this._boite(0.16, 0.2, 0.015, this.mat.sombre)); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.17), new THREE.MeshBasicMaterial({ color: 0x8a7a66 })); p.position.set(0, 0.1, 0.009); g.add(p); const t = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({ color: 0x2a2420 })); t.position.set(0, 0.125, 0.0095); g.add(t); g.rotation.x = -0.25; return g; }
  bottes() { return this.piece('bottes').objet; }
  /** Dessin collé au mur : calculs griffonnés ou croquis. */
  griffonnages(type = 'calculs', l = 2.4, h = 1.3) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 280; const c = cv.getContext('2d'), R = alea(type.length * 7);
    c.strokeStyle = c.fillStyle = type === 'dessins' ? '#d8cdb8' : '#e8e2d2'; c.lineWidth = 1.6; c.globalAlpha = 0.85;
    if (type === 'dessins') {
      c.beginPath(); c.ellipse(140, 140, 110, 34, -0.2, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(40, 150); c.lineTo(250, 120); c.stroke();
      for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(300 + R() * 190, 30 + R() * 220, 1 + R() * 3, 0, Math.PI * 2); c.fill(); }
      c.beginPath(); c.arc(400, 150, 54, 0, Math.PI * 2); c.stroke(); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; c.fillRect(400 + Math.cos(a) * 54 - 3, 150 + Math.sin(a) * 54 - 3, 6, 6); }
    } else {
      c.font = '22px ui-monospace, monospace';
      for (let i = 0; i < 9; i++) { const y = 30 + i * 28 + R() * 6; let x = 14 + R() * 30; for (let k = 0; k < 8; k++) { const s = R.choix(['Σ', '∫', 'x²', '9', '√', 'Δt', '=', '≈', 'π', 'c', '1/r²', '→', '7', '(', ')', 'λ']); c.fillText(s, x, y); x += c.measureText(s).width + 6 + R() * 10; if (x > 480) break; } }
      for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(R() * 500, R() * 270); c.lineTo(R() * 500, R() * 270); c.stroke(); }
      c.beginPath(); c.arc(380, 80, 30, 0, Math.PI * 2); c.stroke();
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = 2;
    return m;
  }
}

/**
 * Les caissons de stase, dessinés en instancing (coque, socle, verre givré, silhouette, voyant).
 * @returns { groupe, liste: [{ x, z, rot, ouvert, indice }], voyants: InstancedMesh }
 */
export function creerCaissons(rangees, fab, mat) {
  const liste = [];
  for (const r of rangees) r.x.forEach((x, i) => liste.push({ x, z: r.z, rot: r.rot, ouvert: r.ouvert === i }));
  const groupe = new THREE.Group(); groupe.name = 'caissons';
  const K = fab.kit.get('caisson'), V = fab.kit.get('caisson_verre'), gCoque = K.geo;
  const o = new THREE.Object3D(), fermes = liste.filter((c) => !c.ouvert);
  const inst = (geo, m, l, ombre = true) => { const im = new THREE.InstancedMesh(geo, m, l.length); l.forEach((c, i) => { o.position.set(c.x, 0, c.z); o.rotation.set(0, c.rot * RAD, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = ombre; im.receiveShadow = true; im.frustumCulled = false; groupe.add(im); return im; };
  inst(gCoque, mat.kitCoupe, liste);
  inst(fab.kit.get('dormeur').parts.corps, fab.ombreStase, fermes, false);
  // Couvercles : une seule matière et un seul appel de dessin ; chacun peut s'ouvrir.
  const verre = inst(V.parts.verre, fab.verre, liste, false), cadres = inst(V.geo, mat.kit, liste, false); cadres.instanceMatrix.setUsage(THREE.DynamicDrawUsage); verre.renderOrder = 3; verre.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const voyants = inst(K.parts.stase, lueur('#ffffff', 1, { coupe: true }), liste, false);
  const base = new THREE.Matrix4(), tour = new THREE.Matrix4(), nul = new THREE.Matrix4().makeScale(0, 0, 0);
  const corps = groupe.children.filter((c) => c.material === fab.ombreStase);
  liste.forEach((c, i) => { c.indice = i; });
  /** Ouvre le couvercle du caisson i. k : 0 fermé, 1 ouvert. */
  const ouvrir = (i, k) => {
    const c = liste[i]; c.k = k; base.makeRotationY(c.rot * RAD).setPosition(c.x, 0, c.z);
    base.multiply(tour.makeRotationY(2.15 * k)); // le verre coulisse autour de l'axe et disparaît dans la coque for (const im of [verre, cadres]) { im.setMatrixAt(i, base); im.instanceMatrix.needsUpdate = true; }
    voyants.setColorAt(i, new THREE.Color(k > 0 ? 0xffa23a : 0x5fb8ff).multiplyScalar(k > 0 ? 2.2 : 1.6)); voyants.instanceColor.needsUpdate = true;
  };
  /** Retire la silhouette qui dort dans le caisson i. */
  const vider = (i) => { const n = fermes.indexOf(liste[i]); liste[i].vide = true; if (n >= 0) for (const im of corps) { im.setMatrixAt(n, nul); im.instanceMatrix.needsUpdate = true; } };
  const ouvert = liste.find((c) => c.ouvert);
  liste.forEach((c, i) => ouvrir(i, c.ouvert ? 1 : 0));
  return { groupe, liste, voyants, ouvert, ouvrir, vider, geoContour: gCoque };
}
