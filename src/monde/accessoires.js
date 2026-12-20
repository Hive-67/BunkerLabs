// Fabrique les objets du vaisseau : accessoires des kits (Kenney, repeints) et objets dessinés par le jeu
// (caissons de stase, pupitres, kino, distributeur, réservoirs...). Design original pour tout ce qui est fabriqué ici.
import * as THREE from 'three';
import { alea } from '../noyau/outils.js';
import { brancher, lueur } from './materiaux.js';
import { dessinerGlyphe } from '../ui/glyphes.js';

const RAD = Math.PI / 180;

// Taille visée des modèles des kits, en mètres : ['h', hauteur] ou ['max', plus grande dimension].
const TAILLES = {
  'bed-single': ['max', 2.05], 'bed-single-cover': ['max', 1.2], chair: ['h', 1.1], 'chair-cushion': ['h', 1.1], 'chair-armrest-headrest': ['h', 1.35],
  computer: ['h', 1.3], 'computer-screen': ['h', 1.3], 'computer-system': ['h', 1.2], 'computer-wide': ['h', 1.0], container: ['h', 1.0], 'container-flat': ['h', 0.9], 'container-flat-open': ['h', 0.9],
  'container-tall': ['h', 1.5], 'container-wide': ['h', 1.15], table: ['h', 0.8], 'table-large': ['h', 0.8], 'table-inset': ['h', 0.8], 'table-display': ['h', 0.9], 'table-display-small': ['h', 0.9],
  'table-display-planet': ['h', 0.7], 'pipe-ring': ['h', 1.4], pipe: ['h', 1.4], 'structure-panel': ['max', 1.6], barrel: ['h', 1.0], 'barrel-open': ['h', 1.0], box: ['h', 0.6], 'box-open': ['h', 0.7],
  'box-large': ['h', 0.6], 'box-large-open': ['h', 0.7], bottle: ['h', 0.3], 'bottle-large': ['h', 0.3], bucket: ['h', 0.36], bedroll: ['max', 1.7], 'bedroll-packed': ['max', 0.7], 'metal-panel': ['max', 1.5],
  'metal-panel-screws': ['max', 1.5], 'metal-panel-narrow': ['max', 1.5], chest: ['h', 0.5], workbench: ['h', 0.85], 'blaster-a': ['max', 0.34], 'blaster-b': ['max', 0.3], 'blaster-d': ['max', 0.8],
  'blaster-g': ['max', 0.75], 'blaster-h': ['max', 0.7], 'blaster-n': ['max', 0.62], 'crate-medium': ['h', 0.42], 'crate-small': ['h', 0.42], 'crate-wide': ['h', 0.42], 'clip-large': ['h', 0.16],
  bowl: ['max', 0.22], 'bowl-soup': ['max', 0.22], cup: ['h', 0.1], can: ['h', 0.14], 'can-small': ['h', 0.07], plate: ['max', 0.26], 'tool-hammer': ['max', 0.32], skip: ['max', 2.0],
};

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

export class Fabrique {
  /**
   * @param kit Map des modèles des kits (Ressources.accessoires)
   * @param mat matières du vaisseau (creerMatieres)
   */
  constructor(kit, mat) {
    this.kit = kit; this.mat = mat; this.R = alea(77); this.animes = [];
    this._prepares = new WeakSet();
    this.verre = brancher(new THREE.MeshStandardMaterial({ color: 0x9fd8ee, emissive: 0x2a6f8a, emissiveIntensity: 0.55, metalness: 0.1, roughness: 0.18, transparent: true, opacity: 0.5, depthWrite: false, alphaMap: this._givre() }), { coupe: true, carte: false });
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

  /** Un modèle des kits, cloné et mis à l'échelle. nom : « kit/nom ». */
  modele(nom, { echelle = null, taille = null } = {}) {
    const src = this.kit.get(nom); if (!src) { console.warn('Modèle absent :', nom); const vide = new THREE.Group(); vide.userData.taille = new THREE.Vector3(0.5, 0.5, 0.5); return vide; }
    const o = src.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
    o.traverse((n) => { if (n.isMesh && !this._prepares.has(n.material)) { this._prepares.add(n.material); brancher(n.material); n.material.needsUpdate = true; } });
    const b = new THREE.Box3().setFromObject(o), t = b.getSize(new THREE.Vector3()), court = nom.split('/')[1];
    const regle = taille ? ['max', taille] : TAILLES[court];
    let k = regle ? regle[1] / (regle[0] === 'h' ? t.y : Math.max(t.x, t.y, t.z)) : 2;
    if (echelle) k *= echelle; // multiplicateur par rapport à la taille habituelle
    const g = new THREE.Group(); o.scale.setScalar(k); o.position.y = -b.min.y * k; g.add(o);
    g.userData.taille = t.multiplyScalar(k);
    return g;
  }

  /** Fabrique un objet du plan. Retourne { objet, obstacle, maj } ; obstacle = [demiX, demiZ, hauteur] ou null. */
  creer(def) {
    const t = def.type; let r;
    if (t.startsWith('k:')) { const o = this.modele(t.slice(2), { echelle: def.echelle }); const s = o.userData.taille; r = { objet: o, obstacle: s.y > 0.5 && def.y === undefined ? [s.x / 2, s.z / 2, s.y] : null }; if (def.couche) o.children[0].rotation.z = Math.PI / 2; }
    else if (PETITS[t]) r = { objet: PETITS[t](this, def), obstacle: null };
    else if (typeof this[t] === 'function') r = this[t](def);
    else { console.warn('Type d\'objet inconnu :', t); r = { objet: new THREE.Group() }; }
    const o = r.objet; o.position.set(def.pos[0], def.y || 0, def.pos[1]); o.rotation.y = (def.rot || 0) * RAD;
    if (def.incline) o.rotation.x = def.incline * RAD;
    o.name = def.id || t;
    return r;
  }
  _boite(l, h, p, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; return m; }

  // ---------- Pupitre : console ancienne, plateau incliné, écran de glyphes ----------
  pupitre(def) {
    const g = new THREE.Group(), L = def.large ? 2.2 : 1.3, m = this.mat;
    g.add(this._boite(L * 0.72, 0.86, 0.5, m.metal, 0, 0, -0.04), this._boite(L * 0.8, 0.1, 0.62, m.sombre, 0, 0, -0.04));
    const plateau = new THREE.Mesh(new THREE.BoxGeometry(L, 0.07, 0.74), m.sombre); plateau.position.set(0, 0.98, 0); plateau.rotation.x = 0.42; plateau.castShadow = true; g.add(plateau);
    const lis = new THREE.Mesh(new THREE.BoxGeometry(L + 0.06, 0.05, 0.05), m.laiton); lis.position.set(0, 0.84, 0.35); g.add(lis);
    const matEcran = new THREE.MeshBasicMaterial({ map: textureEcran(def.ecran || 'donnees'), color: new THREE.Color(1.9, 1.9, 1.9) });
    const ecran = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.84, 0.5), matEcran); ecran.rotation.x = -(Math.PI / 2 - 0.42); ecran.position.set(0, 1.035, -0.02); g.add(ecran);
    // Rangée de touches lumineuses.
    const touches = new THREE.Mesh(new THREE.BoxGeometry(L * 0.7, 0.02, 0.07), lueur('#ffb454', 1.2)); touches.position.set(0, 0.885, 0.3); touches.rotation.x = 0.42; g.add(touches);
    const phase = this.R() * 10;
    return { objet: g, obstacle: [L / 2 + 0.05, 0.45, 1.1], ecran: matEcran, maj: (dt, t) => { const s = 1.55 + 0.25 * Math.sin(t * 2.3 + phase) + (Math.sin(t * 31 + phase) > 0.985 ? -0.9 : 0); matEcran.color.setScalar(s * (matEcran.userData.force ?? 1)); } };
  }

  fauteuil() {
    const g = new THREE.Group(); g.add(this._boite(0.9, 0.12, 0.9, this.mat.metal));
    const s = this.modele('space-station-kit/chair-armrest-headrest'); s.position.y = 0.1; g.add(s);
    return { objet: g, obstacle: [0.5, 0.5, 1.3] };
  }
  tablee(def) {
    const g = new THREE.Group(), t = this.modele('space-station-kit/table-large');
    if (def.renversee) { t.rotation.z = 1.35; t.position.set(0.3, 0.5, 0); } g.add(t);
    const s = t.userData.taille;
    for (const [x, z, r] of [[-0.6, 1.1, 180], [0.6, 1.1, 170], [-0.6, -1.1, 0], [0.6, -1.15, 20]]) {
      if (def.renversee && this.R() < 0.5) continue;
      const c = this.modele('space-station-kit/chair'); c.position.set(x * (s.x / 2.2), 0, z * (s.z / 1.6)); c.rotation.y = r * RAD + (this.R() - 0.5) * 0.5;
      if (def.renversee) { c.rotation.x = 1.5; c.position.y = 0.3; } g.add(c);
    }
    return { objet: g, obstacle: [s.x / 2 + 0.1, s.z / 2 + 0.75, 0.9] };
  }
  ratelier(def) {
    const g = new THREE.Group(), L = def.largeur || 4, m = this.mat;
    g.add(this._boite(L, 0.1, 0.5, m.metal, 0, 0, 0), this._boite(L, 0.08, 0.3, m.metal, 0, 1.15, -0.05), this._boite(L, 0.08, 0.3, m.metal, 0, 1.85, -0.05), this._boite(L, 2.2, 0.06, m.sombre, 0, 0, -0.2));
    const noms = ['blaster-h', 'blaster-g', 'blaster-n', 'blaster-d', 'blaster-h', 'blaster-g'];
    noms.forEach((n, i) => { if (i === 0) return; const a = this.modele('blaster-kit/' + n); a.position.set(-L / 2 + 0.7 + i * ((L - 1.2) / (noms.length - 1)), 1.25 + (i % 2) * 0.7, 0.02); a.children[0].rotation.x = -Math.PI / 2; a.rotation.z = Math.PI / 2; a.rotation.set(0, Math.PI / 2, 0); a.children[0].rotation.set(0, 0, -1.2); g.add(a); });
    for (let i = 0; i <= 4; i++) g.add(this._boite(0.06, 2.2, 0.34, m.laiton, -L / 2 + i * (L / 4), 0, -0.05));
    return { objet: g, obstacle: [L / 2, 0.35, 2.2] };
  }
  sac() {
    const g = new THREE.Group(), tissu = this.mat.tissu;
    const corps = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.2, 4, 10), tissu); corps.scale.set(1, 1, 0.7); corps.position.y = 0.26; corps.castShadow = true; g.add(corps);
    g.add(this._boite(0.26, 0.14, 0.08, this.mat.sombre, 0, 0.12, 0.13), this._boite(0.3, 0.03, 0.26, this.mat.laiton, 0, 0.4, 0));
    return { objet: g, obstacle: null };
  }
  kit_analyse() {
    const g = new THREE.Group(); g.add(this._boite(0.42, 0.14, 0.3, this.mat.sombre), this._boite(0.42, 0.02, 0.3, this.mat.laiton, 0, 0.14, 0), this._boite(0.16, 0.05, 0.03, this.mat.metal, 0, 0.16, 0.13));
    const tube = new THREE.MeshStandardMaterial({ color: 0xbfe8f0, transparent: true, opacity: 0.55, roughness: 0.1 });
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 8), tube); t.position.set(-0.12 + i * 0.08, 0.22, -0.05); g.add(t); }
    return { objet: g, obstacle: null };
  }
  conteneurs() {
    const g = new THREE.Group();
    for (const [x, z, y] of [[0, 0, 0], [0.34, 0.05, 0], [0.15, 0.32, 0], [0.18, 0.08, 0.36]]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 14), this.mat.metal); c.position.set(x, y + 0.17, z); c.castShadow = true; g.add(c);
      const couv = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14), this.mat.laiton); couv.position.set(x, y + 0.345, z); g.add(couv);
    }
    return { objet: g, obstacle: [0.35, 0.35, 0.5] };
  }

  // ---------- Kino : petite sphère volante avec une caméra, posée sur une caisse ----------
  kino() {
    const g = new THREE.Group();
    const corps = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), brancher(new THREE.MeshStandardMaterial({ color: 0x8a7f70, metalness: 0.9, roughness: 0.3 }))); corps.castShadow = true; g.add(corps);
    const bague = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.012, 6, 24), this.mat.laiton); bague.rotation.x = Math.PI / 2; g.add(bague);
    const oeil = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 16), this.mat.sombre); oeil.rotation.x = Math.PI / 2; oeil.position.z = 0.135; g.add(oeil);
    const matLentille = lueur('#6fe3e1', 2.2); const lentille = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), matLentille); lentille.position.z = 0.162; g.add(lentille);
    g.userData.lentille = matLentille;
    return g;
  }
  kino_caisse() {
    const g = new THREE.Group(), caisse = this.modele('survival-kit/box-large', { taille: 1.25 }); g.add(caisse);
    const h = caisse.userData.taille.y, kino = this.kino(); kino.position.set(0, h + 0.15, 0); kino.rotation.y = 0.6; g.add(kino);
    const et = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2), new THREE.MeshBasicMaterial({ map: textureTexte(['POUR MOI'], { l: 256, h: 84, taille: 44, couleur: '#f3e6cf', fond: '#2a2118' }), color: new THREE.Color(1.3, 1.3, 1.3) }));
    et.rotation.x = -Math.PI / 2; et.position.set(0.02, h + 0.006, 0.38); et.rotation.z = 0.08; g.add(et);
    return { objet: g, obstacle: [0.7, 0.45, h], kino };
  }

  // ---------- Distributeur de pâte nutritive ----------
  distributeur() {
    const g = new THREE.Group(), m = this.mat;
    g.add(this._boite(1.5, 2.1, 0.6, m.metal, 0, 0, -0.05), this._boite(1.3, 0.06, 0.5, m.laiton, 0, 0.95, 0.3), this._boite(0.9, 0.5, 0.2, m.sombre, 0, 1.05, 0.22));
    const bec = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 10), m.laiton); bec.position.set(0, 1.45, 0.34); g.add(bec);
    const matEcran = new THREE.MeshBasicMaterial({ map: textureEcran('filtres'), color: new THREE.Color(1.4, 1.4, 1.4) });
    const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), matEcran); ecran.position.set(0.4, 1.75, 0.26); g.add(ecran);
    const bol = this.modele('food-kit/bowl'); bol.position.set(0, 1.01, 0.34); bol.visible = false; g.add(bol);
    const pate = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.03, 10), new THREE.MeshStandardMaterial({ color: 0x8c8468, roughness: 0.9 })); pate.position.set(0, 1.06, 0.34); pate.visible = false; g.add(pate);
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12), m.sombre); t.position.set(-0.45 + i * 0.45, 2.3, -0.1); g.add(t); }
    return { objet: g, obstacle: [0.8, 0.45, 2.1], bol, pate };
  }

  // ---------- Salle des filtres ----------
  reservoir() {
    const g = new THREE.Group(), m = this.mat;
    const cuve = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.5, 20), m.metalCoupe); cuve.position.y = 1.45; cuve.castShadow = true; g.add(cuve);
    for (const y of [0.35, 1.45, 2.55]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.05, 6, 24), m.laitonCoupe); a.rotation.x = Math.PI / 2; a.position.y = y; g.add(a); }
    g.add(this._boite(1.9, 0.2, 1.9, m.sombre));
    const matNiveau = lueur('#ff5a3a', 1.6, { coupe: true }); const niv = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.03), matNiveau); niv.position.set(-0.86, 1.4, 0); niv.rotation.y = Math.PI / 2; g.add(niv);
    g.userData.niveau = matNiveau;
    return { objet: g, obstacle: [0.95, 0.95, 2.6], niveau: matNiveau };
  }
  module_filtres() {
    const g = new THREE.Group(), m = this.mat;
    g.add(this._boite(2.8, 1.9, 0.9, m.metal, 0, 0, -0.1), this._boite(3.0, 0.12, 1.1, m.sombre), this._boite(1.0, 0.08, 0.5, m.laiton, -0.7, 0.92, 0.42));
    const tremie = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.2, 0.34, 4, 1, true), m.laiton); tremie.rotation.y = Math.PI / 4; tremie.position.set(-0.7, 1.18, 0.45); tremie.material.side = THREE.DoubleSide; g.add(tremie);
    const matEcran = new THREE.MeshBasicMaterial({ map: textureEcran('filtres'), color: new THREE.Color(1.5, 1.5, 1.5) });
    const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56), matEcran); ecran.position.set(0.65, 1.3, 0.36); g.add(ecran);
    const matFour = lueur('#ff7a2a', 0.15); const four = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.14), matFour); four.position.set(0.65, 0.6, 0.36); g.add(four);
    for (const x of [-1.1, 1.1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 10), m.sombre); t.position.set(x, 2.5, -0.2); g.add(t); }
    return { objet: g, obstacle: [1.5, 0.65, 1.9], ecran: matEcran, four: matFour };
  }

  // ---------- Compteur mural de la salle d'embarquement ----------
  compteur_mural() {
    const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const matAff = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.8, 1.8, 1.8) });
    g.add(this._boite(3.4, 1.4, 0.12, this.mat.sombreCoupe, 0, 1.5, 0.06));
    const aff = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.16), matAff); aff.position.set(0, 2.2, 0.13); g.add(aff);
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
  cables(def) {
    const g = new THREE.Group(), R = this.R, L = def.longueur || 2.5;
    for (let k = 0; k < 3; k++) {
      const pts = []; let x = -L / 2, z = (k - 1) * 0.16;
      for (let i = 0; i <= 7; i++) { pts.push(new THREE.Vector3(x, 0.03 + (i % 2) * 0.015 + (i === 0 ? 0.6 * (k === 1 ? 1 : 0.5) : 0), z)); x += L / 7; z += (R() - 0.5) * 0.5; }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.022 + R() * 0.014, 5), this.caoutchouc); tube.castShadow = true; g.add(tube);
    }
    return { objet: g, obstacle: null };
  }
  panneau_tombe() {
    const g = new THREE.Group(), p = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 1.1), this.mat.sol);
    const uv = p.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
    p.position.y = 0.2; p.rotation.set(0.12, 0, 0.26); p.castShadow = true; g.add(p);
    g.add(this._boite(0.5, 0.1, 0.3, this.mat.sombre, 0.5, 0, 0.3));
    return { objet: g, obstacle: [0.8, 0.55, 0.4] };
  }
  debris(def) {
    const n = def.nb || 10, R = this.R, geo = new THREE.TetrahedronGeometry(0.09), im = new THREE.InstancedMesh(geo, this.mat.metal, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, d = Math.sqrt(R()) * (def.rayon || 1.5); o.position.set(Math.cos(a) * d, 0.03 + R() * 0.03, Math.sin(a) * d); o.rotation.set(R() * 6, R() * 6, R() * 6); o.scale.set(0.5 + R() * 1.8, 0.3 + R() * 0.6, 0.5 + R() * 2.2); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.castShadow = true; im.frustumCulled = false; const g = new THREE.Group(); g.add(im);
    return { objet: g, obstacle: null };
  }
  vapeur(def) { const g = new THREE.Group(); g.userData.vapeur = { dir: (def.dir || 0) * RAD }; return { objet: g, obstacle: null }; }

  // ---------- Petits objets des chambres ----------
  tablette() {
    const g = new THREE.Group(); g.add(this._boite(0.3, 0.02, 0.22, this.mat.sombre));
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.18), new THREE.MeshBasicMaterial({ map: textureEcran('donnees'), color: new THREE.Color(1.6, 1.6, 1.6) })); e.rotation.x = -Math.PI / 2; e.position.y = 0.022; g.add(e);
    return g;
  }
  carnet(couleur = 0x3a2c22) { const g = new THREE.Group(); const m = brancher(new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.85 })); g.add(this._boite(0.22, 0.035, 0.3, m), this._boite(0.2, 0.03, 0.28, this.mat.papier, 0.005, 0.004, 0)); return g; }
  plaque() { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.006, 16), this.mat.laiton); p.scale.x = 1.6; p.position.y = 0.01; g.add(p); const ch = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.004, 4, 20), this.mat.metal); ch.rotation.x = Math.PI / 2; ch.position.set(0.1, 0.008, 0); g.add(ch); return g; }
  trousse() { const g = new THREE.Group(); const m = brancher(new THREE.MeshStandardMaterial({ color: 0x5a2a22, roughness: 0.8 })); g.add(this._boite(0.36, 0.16, 0.24, m), this._boite(0.1, 0.03, 0.1, this.mat.papier, 0, 0.16, 0), this._boite(0.03, 0.031, 0.1, m, 0, 0.16, 0)); return g; }
  halteres() {
    const g = new THREE.Group();
    for (const z of [-0.2, 0.2]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 8), this.mat.metal); b.rotation.z = Math.PI / 2; b.position.set(0, 0.09, z); g.add(b); for (const x of [-0.16, 0.16]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), this.mat.sombre); d.rotation.z = Math.PI / 2; d.position.set(x, 0.09, z); d.castShadow = true; g.add(d); } }
    return g;
  }
  photo() { const g = new THREE.Group(); g.add(this._boite(0.16, 0.2, 0.015, this.mat.sombre)); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.17), new THREE.MeshBasicMaterial({ color: 0x8a7a66 })); p.position.set(0, 0.1, 0.009); g.add(p); const t = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({ color: 0x2a2420 })); t.position.set(0, 0.125, 0.0095); g.add(t); g.rotation.x = -0.25; return g; }
  bottes() { const g = new THREE.Group(); for (const x of [-0.08, 0.08]) { g.add(this._boite(0.1, 0.24, 0.12, this.mat.sombre, x, 0, 0), this._boite(0.1, 0.07, 0.26, this.mat.sombre, x, 0, 0.07)); } return g; }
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
  const gCoque = new THREE.CylinderGeometry(0.66, 0.6, 2.35, 16, 1, false, Math.PI * 0.22, Math.PI * 1.56); // ouverte vers l'avant (+z) gCoque.translate(0, 1.37, 0);
  const gSocle = new THREE.BoxGeometry(1.5, 0.22, 1.3); gSocle.translate(0, 0.11, 0.05);
  const gVerre = new THREE.CylinderGeometry(0.63, 0.57, 2.1, 14, 1, true, -Math.PI * 0.3, Math.PI * 0.6); gVerre.translate(0, 1.37, 0.04);
  const gCorps = new THREE.CapsuleGeometry(0.2, 1.0, 4, 8); gCorps.translate(0, 1.15, -0.1);
  const gTete = new THREE.SphereGeometry(0.13, 10, 8); gTete.translate(0, 2.0, -0.1);
  const gVoyant = new THREE.BoxGeometry(0.34, 0.05, 0.03); gVoyant.translate(0, 0.16, 0.71);
  const gCouronne = new THREE.TorusGeometry(0.64, 0.05, 6, 20, Math.PI * 1.5); gCouronne.rotateX(Math.PI / 2); gCouronne.rotateY(Math.PI * 0.25); gCouronne.translate(0, 2.55, 0);
  const o = new THREE.Object3D(), fermes = liste.filter((c) => !c.ouvert);
  const inst = (geo, m, l, ombre = true) => { const im = new THREE.InstancedMesh(geo, m, l.length); l.forEach((c, i) => { o.position.set(c.x, 0, c.z); o.rotation.set(0, c.rot * RAD, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = ombre; im.receiveShadow = true; im.frustumCulled = false; groupe.add(im); return im; };
  inst(gCoque, mat.metalCoupe, liste); inst(gSocle, mat.sombre, liste); inst(gCouronne, mat.laitonCoupe, liste);
  inst(gCorps, fab.ombreStase, fermes, false); inst(gTete, fab.ombreStase, fermes, false);
  const verre = inst(gVerre, fab.verre, fermes, false); verre.renderOrder = 3;
  const voyants = inst(gVoyant, lueur('#ffffff', 1), liste, false);
  liste.forEach((c, i) => { c.indice = i; voyants.setColorAt(i, new THREE.Color(c.ouvert ? 0xff3a2a : 0x5fb8ff).multiplyScalar(c.ouvert ? 2.4 : 1.6)); });
  // Le caisson d'Eli : couvercle relevé, lumière intérieure faible.
  const ouvert = liste.find((c) => c.ouvert);
  if (ouvert) {
    const couv = new THREE.Mesh(gVerre.clone(), fab.verre); couv.geometry.translate(0, -2.42, -0.6); const pivot = new THREE.Group(); pivot.position.set(ouvert.x, 2.42, ouvert.z); pivot.rotation.y = ouvert.rot * RAD;
    const bras = new THREE.Group(); bras.position.set(0, 0, 0.6); bras.add(couv); pivot.add(bras); groupe.add(pivot); groupe.userData.couvercle = bras; bras.rotation.x = 0;
    const fond = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.9), lueur('#2a6f8a', 0.6, { coupe: true })); fond.position.set(ouvert.x, 1.35, ouvert.z); fond.rotation.y = ouvert.rot * RAD; fond.translateZ(-0.45); groupe.add(fond);
  }
  return { groupe, liste, voyants, ouvert, geoContour: gCoque };
}
