// La porte des étoiles du jeu : un grand anneau d'acier à neuf verrous. Modélisé dans Blender (scripts/blender/porte.py).
// L'anneau est dans le plan XY, il regarde vers +Z. Son centre est à la hauteur `rayon + pied`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attendre } from '../noyau/outils.js';
import { U, brancher } from './materiaux.js';
import { EauDePorte } from './porte-eau.js';
import { dessinerGlyphe } from '../ui/glyphes.js';

/**
 * Les verrous qui ouvrent la porte, dans l'ordre où ils se ferment. Ils sont numérotés dans le sens des aiguilles, 0 est en haut.
 * Six suffisent : trois à droite, trois à gauche. Les trois autres (en haut, et les deux du bas) restent éteints. Pour un septième, ajouter 0 à la fin.
 */
export const VERROUS = [1, 2, 3, 8, 7, 6];
/** L'adresse que compose le vaisseau : un glyphe (0 à 35) par verrou. La télécommande du kino donne la sienne. */
const ADRESSE = [5, 23, 11, 30, 2, 17];
/** Le dessin du glyphe n de l'anneau, dans src/ui/glyphes.js. */
export const dessinDuGlyphe = (n) => (n * 7 + 3) % 40;
const FROID = new THREE.Color('#cfe5ff'), TOUR = Math.PI * 2, PAS = TOUR / 36;

/** Les 36 glyphes : une image de couleur, et une image de relief qui sert aussi à les allumer. */
function texturesGlyphes() {
  const L = 4096, H = 128, pas = L / 36, creer = (fond, trait, ep) => {
    const cv = document.createElement('canvas'); cv.width = L; cv.height = H; const c = cv.getContext('2d'); c.fillStyle = fond; c.fillRect(0, 0, L, H); c.strokeStyle = c.fillStyle = trait;
    for (let i = 0; i < 36; i++) dessinerGlyphe(c, dessinDuGlyphe(i), (i + 0.5) * pas - 27, 26, 76, ep);
    const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  };
  const image = creer('#15181b', '#7d8994', 1.9); image.colorSpace = THREE.SRGBColorSpace; return { image, relief: creer('#000', '#fff', 1.7) };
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

/** La lumière des glyphes : une couche posée sur la couronne, un interrupteur par glyphe. */
const LUEUR_GLYPHES = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D uTrait; uniform vec3 uCouleur; uniform float uVeille, uAllume[36]; varying vec2 vUv; void main(){ float u = fract(vUv.x); int n = int(min(u * 36.0, 35.0)); float k = uVeille; for (int i = 0; i < 36; i++) if (i == n) k += uAllume[i]; float t = texture2D(uTrait, vUv).r; gl_FragColor = vec4(uCouleur * t * k, 1.0); }',
};

export class PorteEtoiles {
  /** @param kit objets modélisés ; @param mat matière du kit (matiereKit) */
  constructor(kit, mat, { rayon = 2.5, pied = 0.3 } = {}) {
    U.uPorteBoite.value.set(-1e4, -1e4, 1e4, 1e4); this.rayon = rayon; this.groupe = new THREE.Group(); this.groupe.name = 'porte_etoiles';
    this.centreY = rayon + pied; const g = this.groupe;
    const pivot = this.pivot = new THREE.Group(); pivot.position.y = this.centreY; g.add(pivot);
    // Le grand anneau et ses verrous : ils tournent ensemble au réveil de la porte. Les verrous ont chacun leur coin qui avance.
    const tournant = this.tournant = new THREE.Group(); pivot.add(tournant);
    const ext = this.corps = new THREE.Mesh(kit.get('porte_anneau').geo, mat); ext.castShadow = ext.receiveShadow = true; tournant.add(ext);
    const verrous = this.verrous = new THREE.InstancedMesh(kit.get('chevron').geo, mat, 9); verrous.castShadow = verrous.receiveShadow = true; tournant.add(verrous);
    this.feux = new THREE.InstancedMesh(kit.get('chevron').parts.feu, new THREE.MeshBasicMaterial({ color: 0xffffff }), 9); tournant.add(this.feux);
    this.chevrons = []; for (let i = 0; i < 9; i++) this.chevrons.push({ allume: false, lum: 0, cible: 0, choc: 0 });
    this._poserVerrous(); verrous.computeBoundingSphere(); this.feux.computeBoundingSphere();
    const miroir = kit.get('berceau').geo.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI));
    const berceau = new THREE.Mesh(mergeGeometries([kit.get('berceau').geo.clone(), miroir]), mat); berceau.castShadow = berceau.receiveShadow = true; berceau.position.y = this.centreY - 3.0; g.add(berceau);
    // La couronne de glyphes : elle tourne seule pour composer l'adresse.
    const { image, relief } = texturesGlyphes(), geoGl = couronneGlyphes(rayon);
    const matGl = brancher(new THREE.MeshStandardMaterial({ map: image, bumpMap: relief, bumpScale: 5, metalness: 0.85, roughness: 0.4 }));
    this.anneau = new THREE.Mesh(geoGl, matGl); this.anneau.receiveShadow = true; tournant.add(this.anneau);
    const rotor = new THREE.Mesh(kit.get('porte_rotor').geo, mat); rotor.castShadow = rotor.receiveShadow = true; this.anneau.add(rotor);
    this.matLueur = new THREE.ShaderMaterial({ ...LUEUR_GLYPHES, uniforms: { uTrait: { value: relief }, uCouleur: { value: FROID }, uVeille: { value: 0 }, uAllume: { value: new Array(36).fill(0) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.anneau.add(new THREE.Mesh(geoGl, this.matLueur)); this._veille = 0; this._glyphes = new Array(36).fill(0);
    // L'eau, le jaillissement, la vapeur, et la lumière qu'ils jettent dans la salle.
    this.eau = new EauDePorte(rayon, { pied }); pivot.add(this.eau.groupe); g.add(this.eau.vapeur); this.horizon = this.eau.horizon;
    this.lumiere = new THREE.PointLight(0x6fb8ff, 0, 24, 1.35); this.lumiere.position.set(0, this.centreY, 1.4); g.add(this.lumiere);
    this.active = false; this.vitesseAnneau = 0; this._tour = 0; this._rang = 0;
  }
  /** Place les neuf verrous. Un verrou qui se ferme rentre d'un coup vers le centre, puis revient. */
  _poserVerrous() {
    const m = new THREE.Matrix4(), d = new THREE.Matrix4(), c = new THREE.Color();
    this.chevrons.forEach((v, i) => { const a = -(i / 9) * TOUR; m.makeRotationZ(a).multiply(d.makeTranslation(0, -0.07 * v.choc, 0)); this.verrous.setMatrixAt(i, m); this.feux.setMatrixAt(i, m); this.feux.setColorAt(i, c.copy(FROID).multiplyScalar(0.03 + v.lum)); });
    this.verrous.instanceMatrix.needsUpdate = this.feux.instanceMatrix.needsUpdate = this.feux.instanceColor.needsUpdate = true; this._sale = false;
  }
  allumerChevron(i, allume = true) { const v = this.chevrons[i]; if (!v || v.allume === allume) return; v.allume = allume; v.cible = allume ? 3.4 : 0; if (allume) v.lum = 7; this._sale = true; }
  /** La lumière de tous les glyphes à la fois, de 0 à 1. */
  veiller(k) { this._veille = k; }
  _glyphe(n, k = 1) { this._glyphes[n] = k; }
  eteindre() { for (let i = 0; i < 9; i++) this.allumerChevron(i, false); this._veille = 0; this._glyphes.fill(0); }
  /** Met la porte directement dans l'état ouvert (reprise de partie). */
  ouvrirTout() { for (const [k, i] of VERROUS.entries()) { this.allumerChevron(i); this.chevrons[i].lum = 3.4; this._glyphe(ADRESSE[k]); } this._veille = 0.16; this.active = true; this.eau.poser(); }

  /** Fait tourner la couronne (ou tout l'anneau) jusqu'à un angle, avec l'élan et le freinage d'une masse de plusieurs tonnes. */
  _tournerVers(objet, vers, duree) { return new Promise((fini) => { this._rotation?.fini(); this._rotation = { objet, de: objet.rotation.z, vers, duree, t: 0, fini }; }); }
  /** La séquence complète : l'anneau se réveille et fait un tour, six verrous se ferment, l'eau jaillit. */
  async sequenceActivation(audio, { pas = 1000, jaillit = null, adresse = ADRESSE, verrou = null } = {}) {
    const s = pas / 1000, roule = this._roule = audio?.boucle('anneau', { volume: 0.6, bus: 'effets', fondu: 0.35 });
    this._veille = 0.16; audio?.jouer('porte_reveil', { volume: 0.9 }); this.eau.souffler(2.6, 0.26);
    await this._tournerVers(this.tournant, this.tournant.rotation.z + TOUR, s * 2.7); this.tournant.rotation.z %= TOUR;
    let sens = -1;
    for (const [k, i] of VERROUS.entries()) {
      const but = (adresse[k] + 0.5) * PAS, ici = this.anneau.rotation.z; let d = (((but - ici) % TOUR) + TOUR) % TOUR; if (sens < 0) d -= TOUR; if (Math.abs(d) < 1.2) d += sens * TOUR; // jamais moins d'un cinquième de tour
      await this._tournerVers(this.anneau, ici + d, s * 0.8); this.anneau.rotation.z = but; sens = -sens;
      this.fermerVerrou(i, audio, k); this._glyphe(adresse[k]); verrou?.(k);
      await attendre(pas * 0.3);
    }
    roule?.arreter(0.5);
    await attendre(420); setTimeout(() => jaillit?.(), 180);
    await this.ouvrir(audio);
  }
  /** Un verrou se ferme : un coup sec, la lumière monte d'un trait. */
  fermerVerrou(i, audio, rang = 0) { this.allumerChevron(i); this.chevrons[i].choc = 1; this.secousse = 0.16; audio?.jouer('chevron', { volume: 0.9, hauteur: 0.97 + rang * 0.015 }); }
  async ouvrir(audio) {
    audio?.jouer('vortex', { volume: 1 });
    this.active = true; this.secousse = 1; this.eau.jaillir(); this.eau.souffler(3.2, 0.34);
    this._boucle = audio?.boucle('horizon', { volume: 0.45, bus: 'effets', fondu: 2 });
    await attendre(2300);
  }
  fermer(audio) {
    if (!this.active) return; this.active = false; this.eau.retirer(); audio?.jouer('porte_etoiles_ferme', { volume: 0.9 }); this._boucle?.arreter(0.5); this._boucle = null;
    setTimeout(() => { this.eteindre(); this.eau.souffler(3, 0.3); }, 900);
  }
  /** Ferme sans rien montrer (reprise de partie). */
  couper() { this.active = false; this.eau.retirer(); this.eteindre(); }
  maj(dt, t, hauteurEcran) {
    const r = this._rotation;
    if (r) { r.t += dt; const k = Math.min(1, r.t / r.duree), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; r.objet.rotation.z = r.de + (r.vers - r.de) * e; if (k >= 1) { this._rotation = null; r.fini(); } }
    this.anneau.rotation.z += this.vitesseAnneau * dt;
    for (const v of this.chevrons) { if (Math.abs(v.lum - v.cible) > 0.01 || v.choc > 0.002) { v.lum += (v.cible - v.lum) * Math.min(1, dt * (v.allume ? 5 : 3)); v.choc *= Math.exp(-dt * 9); this._sale = true; } }
    if (this._sale) this._poserVerrous();
    const l = this.matLueur.uniforms, a = l.uAllume.value; l.uVeille.value += (this._veille - l.uVeille.value) * Math.min(1, dt * 3); for (let i = 0; i < 36; i++) a[i] += (this._glyphes[i] * 2.6 - a[i]) * Math.min(1, dt * 7);
    this.eau.maj(dt, t, hauteurEcran);
    const o = this.eau.ouverture, n = this.chevrons.reduce((s, v) => s + v.lum, 0);
    this.lumiere.intensity = o * (30 + Math.sin(t * 5.3) * 2 + Math.sin(t * 13.1) * 1.5) + this.eau.eclat * 55 + n * 0.22; this.lumiere.position.z = 1.4 + this.eau.eclat * 2.2;
    // Le reflet mouvant de l'eau sur le sol, les murs et le plafond (materiaux.js).
    this.pivot.getWorldPosition(U.uPortePos.value); this.pivot.getWorldDirection(U.uPorteDir.value); U.uPorteForce.value = o * (1 + this.eau.eclat * 0.8); U.uPorteTemps.value = t;
  }
  liberer() { this._boucle?.arreter(0.2); this._roule?.arreter(0.2); U.uPorteForce.value = 0; }
}
