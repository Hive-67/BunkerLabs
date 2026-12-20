// La scène du vaisseau : huit zones jouables du Destinée, lues dans donnees/vaisseau.json.
import * as THREE from 'three';
import plan from '../donnees/vaisseau.json';
import { Exploration } from './exploration.js';
import { Ressources } from '../noyau/ressources.js';
import { attendre, alea, amortir, borner, formatDuree, vibrer } from '../noyau/outils.js';
import { creerMatieres, CarteLumiere, U, brancher, lueur, reglerLueur } from '../monde/materiaux.js';
import { construireArchitecture } from '../monde/architecture.js';
import { Fabrique, creerCaissons } from '../monde/accessoires.js';
import { PorteEtoiles } from '../monde/porte-etoiles.js';
import { Joueur } from '../monde/joueur.js';
import { Navigation, croise } from '../monde/navigation.js';
import { creerPoussiere, creerVapeur, creerMarqueur } from '../monde/particules.js';
import { fabriquerCiel } from '../monde/espace.js';

const RAD = Math.PI / 180;
const MODES = { // éclairage selon l'histoire : secours (au réveil), normal (courant revenu), stable (air réparé)
  secours: { ambiance: 1.55, exposition: 1.22 }, normal: { ambiance: 1.5, exposition: 1.2 }, stable: { ambiance: 2.0, exposition: 1.25 },
};

export async function creer(app, options = {}) {
  if (!app.partie) { const { Partie } = await import('../histoire/partie.js'); app.partie = new Partie(app, null); }
  const s = new Vaisseau(app); await s.charger(options); return s;
}

class Vaisseau extends Exploration {
  constructor(app) {
    super(app, 'vaisseau');
    this.bloom = { force: 0.42, rayon: 0.5, seuil: 1.0 }; this.exposition = 1.0; this.vignette = 0.95;
    this.objets = new Map(); this.animes = []; this.mode = null; this.declencheurs = plan.declencheurs;
    this.scene3d.background = new THREE.Color(0x020304); this.scene3d.fog = new THREE.FogExp2(0x040609, 0.02);
  }

  async charger(options) {
    const { app, moteur } = this, res = Ressources.pour(moteur.rendu), p = moteur.profil;
    app.chargement(0.05, 'Chargement du vaisseau');
    const [sol, mur, kit, gEli] = await Ressources.suivre([res.matiere('sol', p.aniso), res.matiere('mur', p.aniso), res.accessoires(), res.gltf('modeles/eli.glb')], (k) => app.chargement(0.05 + k * 0.45, 'Chargement du vaisseau'));
    this.mat = creerMatieres({ sol, mur }); const mat = this.mat;
    const archi = this.archi = construireArchitecture(plan, mat); this.scene3d.add(archi.racine);
    app.chargement(0.55, 'Assemblage des salles'); await attendre(0);
    const fab = this.fab = new Fabrique(kit, mat), obstacles = [], aInscrire = [];
    const vapeurs = [];

    // ----- Objets du plan, plus le mobilier des chambres -----
    const defs = [...plan.objets];
    for (const piece of plan.pieces) if (piece.gabarit === 'chambre') defs.push(...this._chambre(piece));
    for (const def of defs) {
      if (def.type === 'caissons') { this._caissons(def, obstacles, aInscrire); continue; }
      if (def.type === 'porte_etoiles') { this._porteEtoiles(def, obstacles); continue; }
      const r = fab.creer(def), zone = archi.zones.get(archi.pieces.get(def.piece).zone);
      if (def.mur) { r.objet.position.set(def.mur[0], def.mur[1], def.mur[2]); r.objet.rotation.set(0, (def.rot || 0) * RAD, 0); }
      zone.groupe.add(r.objet); r.def = def; r.zone = zone.id;
      if (def.id) this.objets.set(def.id, r);
      if (r.maj) this.animes.push(r);
      if (r.objet.userData.vapeur) vapeurs.push({ x: def.pos[0], y: 0.6 + Math.random() * 1.4, z: def.pos[1], dir: r.objet.userData.vapeur.dir });
      if (r.obstacle) { const [dx, dz, h] = r.obstacle, c = Math.abs(Math.cos((def.rot || 0) * RAD)), s = Math.abs(Math.sin((def.rot || 0) * RAD)), ex = dx * c + dz * s, ez = dx * s + dz * c; obstacles.push({ x0: def.pos[0] - ex, z0: def.pos[1] - ez, x1: def.pos[0] + ex, z1: def.pos[1] + ez, h }); }
      if (def.interaction) aInscrire.push({ def, r });
    }
    this._plateforme(obstacles); this._baie();

    // ----- Lumières -----
    this.carte = new CarteLumiere(archi.limites, 7);
    this.hemi = new THREE.HemisphereLight(0x33485c, 0x0c0906, 0.5); this.scene3d.add(this.hemi);
    this.pool = []; for (let i = 0; i < p.lumieres; i++) { const l = new THREE.PointLight(0xffffff, 0, 11, 1.5); l.position.set(0, 2.3, 0); this.scene3d.add(l); this.pool.push({ l, lampe: null }); }
    this.alarme = new THREE.PointLight(0xff2a1a, 0, 22, 1.3); this.alarme.position.set(0, 2.7, 23); this.scene3d.add(this.alarme);
    this._environnement();

    // ----- Particules -----
    this.poussiere = creerPoussiere({ nb: Math.round(380 * p.particules), boite: [20, 3.2, 20], taille: 0.045, opacite: 0.45 }); this.scene3d.add(this.poussiere);
    this.vapeur = creerVapeur(vapeurs); this.scene3d.add(this.vapeur); this._vapeurs = vapeurs;
    this.indice = creerMarqueur(0x6fe3e1); this.indice.visible = false; this.scene3d.add(this.indice);

    // ----- Navigation -----
    app.chargement(0.72, 'Calcul des chemins'); await attendre(0);
    this.nav = await Navigation.creer(archi.geometrieNav(obstacles));

    // ----- Eli -----
    app.chargement(0.9, 'Réveil d\'Eli'); await attendre(0);
    this.joueur = new Joueur(gEli, { audio: this.audio }); this.joueur.hauteurSol = (x, z) => this.solEn(x, z); this.scene3d.add(this.joueur.objet);
    const dep = this.partie.etape.depart || [...plan.depart.pos, plan.depart.cap]; this.joueur.placer(dep[0], dep[1], dep[2]);

    // ----- Objets à toucher -----
    for (const { def, r } of aInscrire) {
      const pos = new THREE.Vector3(def.pos[0], (def.y || 0) + 0.5, def.pos[1]); r.objet.updateWorldMatrix(true, true);
      const dir = this._versPiece(def); const dist = r.obstacle ? Math.max(r.obstacle[1], 0.5) + 0.75 : 0.9;
      const a = this.nav.pointProche(def.pos[0] + dir.x * dist, def.pos[1] + dir.z * dist, 2.5) || { x: def.pos[0] + dir.x * dist, z: def.pos[1] + dir.z * dist };
      this.ajouterInteractif({ id: def.id || `${def.interaction}@${def.pos.join(',')}`, objetId: def.interaction, objet3D: r.cible || r.objet, position: pos, approche: a, zone: r.zone });
    }
    for (const porte of archi.portes.values()) {
      if (!porte.interaction) continue; const cote = this._cotePorte(porte);
      const boite = new THREE.Box3(new THREE.Vector3(porte.x - (porte.sens === 'x' ? porte.largeur / 2 : 0.35), 0, porte.z - (porte.sens === 'z' ? porte.largeur / 2 : 0.35)), new THREE.Vector3(porte.x + (porte.sens === 'x' ? porte.largeur / 2 : 0.35), 2.5, porte.z + (porte.sens === 'z' ? porte.largeur / 2 : 0.35)));
      const a = this.nav.pointProche(porte.x + cote.x * 1.1, porte.z + cote.z * 1.1, 2) || { x: porte.x + cote.x * 1.1, z: porte.z + cote.z * 1.1 };
      this.ajouterInteractif({ id: porte.id, objetId: porte.interaction, objet3D: porte.groupe, boite, position: new THREE.Vector3(porte.x, 1.3, porte.z), approche: a, contour: porte.battants, zone: porte.zones[0], porte });
    }

    this.appliquerEtat(true);
    this._zoneInitiale();
    this.calerCamera();
    moteur.rendu.compile(this.scene3d, this.camera);
    app.chargement(1, 'Prêt');
  }

  // ---------- Construction ----------
  _versPiece(def) {
    if (def.rot !== undefined && !def.type.startsWith('k:') && def.y === undefined) return { x: Math.sin(def.rot * RAD), z: Math.cos(def.rot * RAD) };
    const p = this.archi.pieces.get(def.piece), dx = p.cx - def.pos[0], dz = p.cz - def.pos[1], l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l };
  }
  _cotePorte(porte) { const p = this.archi.pieces.get(porte.def.pieces[0]); return porte.sens === 'x' ? { x: 0, z: Math.sign(p.cz - porte.z) } : { x: Math.sign(p.cx - porte.x), z: 0 }; }

  /** Mobilier d'une chambre : lit, table, casier, et l'objet de son occupant. */
  _chambre(piece) {
    const [x0, z0, x1, z1] = piece.rect, c = plan.chambres[piece.occupant], id = piece.id, d = [];
    d.push({ type: 'k:space-station-kit/bed-single', piece: id, pos: [x0 + 1.35, z1 - 0.8], rot: 90 });
    d.push({ type: 'k:space-station-kit/table', piece: id, pos: [x0 + 1.25, z0 + 0.75], rot: 0 });
    d.push({ type: 'k:space-station-kit/container-tall', piece: id, pos: [x1 - 0.85, z0 + 0.85], rot: 0 });
    const surTable = { piece: id, pos: [x0 + 1.25, z0 + 0.8], y: 0.82 };
    const o = { tablette: { type: 'tablette', ...surTable, rot: 20 }, carnet: { type: 'carnet', ...surTable, rot: -15 }, carnet_dessins: { type: 'carnet_dessins', ...surTable, rot: 25 }, trousse: { type: 'trousse', ...surTable, rot: 8 },
      plaque: { type: 'plaque', piece: id, pos: [x0 + 0.75, z1 - 0.8], y: 0.62, rot: 30 }, halteres: { type: 'halteres', piece: id, pos: [x0 + 3.6, z1 - 1.3], rot: 20 } }[c.objet];
    d.push({ ...o, id: c.interaction, interaction: c.interaction });
    for (const e of c.extras) {
      if (e === 'photo') d.push({ type: 'photo', piece: id, pos: [x0 + 1.7, z0 + 0.62], y: 0.82, rot: -20, ...(piece.occupant === 'eli' ? { id: 'photo_eli', interaction: 'photo_eli' } : {}) });
      if (e === 'calculs') d.push({ type: 'griffonnages', motif: 'calculs', piece: id, pos: [x0, z0], mur: [x0 + 0.18, 1.75, (z0 + z1) / 2], rot: 90 });
      if (e === 'dessins') d.push({ type: 'griffonnages', motif: 'dessins', piece: id, pos: [x0, z0], mur: [(x0 + x1) / 2 - 0.6, 1.75, z0 + 0.18], rot: 0 });
      if (e === 'vetements') d.push({ type: 'k:survival-kit/bedroll', piece: id, pos: [x0 + 3.8, z1 - 1.0], rot: 35 });
      if (e === 'bottes') d.push({ type: 'bottes', piece: id, pos: [x0 + 2.9, z1 - 0.55], rot: 180 });
    }
    return d;
  }
  _caissons(def, obstacles, aInscrire) {
    const c = this.caissons = creerCaissons(def.rangees, this.fab, this.mat), zone = this.archi.zones.get('stases'); zone.groupe.add(c.groupe);
    for (const k of c.liste) {
      obstacles.push({ x0: k.x - 0.8, z0: k.z - 0.75, x1: k.x + 0.8, z1: k.z + 0.75, h: 2.6 });
      const dir = { x: Math.sin(k.rot * RAD), z: Math.cos(k.rot * RAD) };
      this._aCaissons = this._aCaissons || [];
      this._aCaissons.push({ k, dir });
    }
    void aInscrire;
  }
  _inscrireCaissons() {
    for (const { k, dir } of this._aCaissons || []) {
      const proxy = new THREE.Mesh(this.caissons.geoContour); proxy.position.set(k.x, 0, k.z); proxy.rotation.y = k.rot * RAD; proxy.updateMatrixWorld(true);
      const a = this.nav.pointProche(k.x + dir.x * 1.5, k.z + dir.z * 1.5, 2) || { x: k.x + dir.x * 1.5, z: k.z + dir.z * 1.5 };
      this.ajouterInteractif({ id: 'caisson_' + k.indice, objetId: k.ouvert ? 'caisson_ouvert' : 'caisson', objet3D: proxy, contour: [proxy], position: new THREE.Vector3(k.x, 1.3, k.z), approche: a, zone: 'stases',
        boite: new THREE.Box3(new THREE.Vector3(k.x - 0.7, 0, k.z - 0.7), new THREE.Vector3(k.x + 0.7, 2.6, k.z + 0.7)) });
    }
  }
  _porteEtoiles(def, obstacles) {
    const m = this.mat, porte = this.porte = new PorteEtoiles({ metal: m.metalCoupe, sombre: m.sombreCoupe, laiton: m.laitonCoupe }, { rayon: 2.5, pied: 0.3 });
    porte.groupe.position.set(def.pos[0], 0.3, def.pos[1]); porte.groupe.rotation.y = (def.rot || 0) * RAD;
    this.archi.zones.get('embarquement').groupe.add(porte.groupe);
    obstacles.push({ x0: def.pos[0] - 4.4, z0: def.pos[1] - 0.4, x1: def.pos[0] + 4.4, z1: def.pos[1] + 0.4, h: 3 });
    this._defPorte = def;
  }
  /** Plateforme et rampe devant la porte. La porte regarde le sud : la rampe monte vers le nord. */
  _plateforme() {
    const m = this.mat, g = this.archi.zones.get('embarquement').groupe, X = this._defPorte.pos[0], Z = this._defPorte.pos[1];
    const zNord = this.archi.pieces.get('embarquement').rect[1], prof = Z + 2.4 - zNord;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.3, prof), m.sol); plat.position.set(X, 0.15, zNord + prof / 2); plat.receiveShadow = true;
    const uv = plat.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4.7, uv.getY(i) * (prof / 2)); g.add(plat);
    const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(3, 0); f.lineTo(0, 0.3); f.closePath();
    const rampe = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 4.2, bevelEnabled: false }), m.sol); rampe.rotation.y = -Math.PI / 2; rampe.position.set(X + 2.1, 0, Z + 2.4); rampe.receiveShadow = true; g.add(rampe);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 3.0), lueur('#ffb060', 0.9)); b.position.set(X + s * 1.95, 0.17, Z + 3.9); b.rotation.x = Math.atan2(0.3, 3); g.add(b); }
    this.rampe = { x0: X - 4.7, x1: X + 4.7, xr0: X - 2.1, xr1: X + 2.1, zPlat: Z + 2.4, zBas: Z + 5.4 };
  }
  solEn(x, z) {
    const r = this.rampe; if (!r || x < r.x0 || x > r.x1 || z > r.zBas) return 0;
    if (z <= r.zPlat) return 0.3; if (x < r.xr0 || x > r.xr1) return 0; return 0.3 * (r.zBas - z) / (r.zBas - r.zPlat);
  }
  /** La grande baie vitrée de la salle de contrôle, et la galaxie derrière. */
  _baie() {
    const p = this.archi.pieces.get('controle'), [x0, z0, x1] = p.rect, g = this.archi.zones.get('controle').groupe, m = this.mat, HB = 5.4;
    this.ciel = fabriquerCiel(this.moteur.rendu, { taille: this.moteur.mobile ? 512 : 1024, centre: new THREE.Vector3(-0.12, 0.3, -1), etendue: 1.0 });
    // La vitre montre le ciel dans la direction du regard : une vraie fenêtre sur l'espace.
    const verre = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, HB - 0.85), new THREE.ShaderMaterial({
      uniforms: { uCiel: { value: this.ciel }, uForce: { value: 1.5 } }, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform samplerCube uCiel; uniform float uForce; varying vec3 vP; void main(){ vec3 d = normalize(vP - cameraPosition); d.y = abs(d.y) * 0.6 + 0.12; gl_FragColor = vec4(textureCube(uCiel, normalize(d)).rgb * uForce + vec3(0.004, 0.012, 0.016), 1.0); }',
    }));
    verre.position.set((x0 + x1) / 2, 0.85 + (HB - 0.85) / 2, z0 - 0.05); g.add(verre); this.verreBaie = verre;
    const poutre = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.4, 0.26, 0.5), m.metal); poutre.position.set((x0 + x1) / 2, HB, z0); g.add(poutre);
    const lis = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.05, 0.5), m.laiton); lis.position.set((x0 + x1) / 2, 0.87, z0); g.add(lis);
    for (let x = x0; x <= x1 + 0.01; x += 3) { const men = new THREE.Mesh(new THREE.BoxGeometry(0.16, HB - 0.85, 0.3), m.metal); men.position.set(x, 0.85 + (HB - 0.85) / 2, z0); g.add(men); }
    const trav = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, 0.24), m.metal); trav.position.set((x0 + x1) / 2, 3.2, z0); g.add(trav);
  }
  _environnement() {
    // Une petite « pièce » fabriquée pour les reflets du métal : deux bandes ambrées, un panneau sarcelle.
    const s = new THREE.Scene(); s.background = new THREE.Color(0x05070a);
    const b = (c, i, x, y, z, l, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    b(0xffb060, 5, 6, 3, 0, 5, 1.2); b(0xffb060, 4, -6, 2, 2, 4, 1); b(0x6fe3e1, 3, 0, 5, -6, 6, 2); b(0x8090a0, 1.2, 0, 8, 0, 9, 9); b(0x201810, 1, 0, -6, 0, 12, 12);
    const pm = new THREE.PMREMGenerator(this.moteur.rendu); this.env = pm.fromScene(s, 0.05).texture; pm.dispose();
    this.scene3d.environment = this.env; this.scene3d.environmentIntensity = 1.0;
    s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  }

  // ---------- État du monde selon l'histoire ----------
  appliquerEtat(premier = false) {
    const d = this.partie.etat.drapeaux, portes = this.archi.portes;
    if (premier && this._aCaissons && !this._caissonsInscrits) { this._caissonsInscrits = true; this._inscrireCaissons(); this._inscrirePorteEtoiles(); }
    const mode = d.air_repare ? 'stable' : d.courant ? 'normal' : 'secours';
    if (mode !== this.mode && !this._modeBloque) this.definirMode(mode);
    const pm = portes.get('p_morte'), pl = portes.get('p_liaison');
    if (d.courant) { if (pm.etat !== 'ouverte') { pm.definirEtat('ouverte'); if (premier) { pm.ouverture = 0.999; } } if (pl.etat !== 'auto') pl.definirEtat('auto'); }
    else { if (pm.etat !== 'morte') pm.definirEtat('morte'); if (pl.etat !== 'morte') pl.definirEtat('morte'); }
    if (d.porte_active && !this.porte.active && !this._sequencePorte) { this.porte.ouvrirTout(); this._boucleHorizon = this._boucleHorizon || this.audio.boucle('horizon', { volume: 0.4, bus: 'effets' }); }
    if (!d.porte_active && this.porte.active && !this._sequencePorte) { this.porte.active = false; this.porte._ouvCible = 0; this.porte.eteindre(); this._boucleHorizon?.arreter(); this._boucleHorizon = null; }
    for (const id of this.partie.etat.caches) this.cacher(id);
    const res = this.objets.get('module_filtres'); if (res) reglerLueur(res.four, d.air_repare ? 2.2 : 0.15);
    for (const o of this.objets.values()) if (o.niveau) reglerLueur(o.niveau, 1.6, d.air_repare ? '#8fe39a' : '#ff5a3a');
    this.archi.zones.get('filtres').groupe.traverse((o) => { if (o.userData.niveau) reglerLueur(o.userData.niveau, 1.6, d.air_repare ? '#8fe39a' : '#ff5a3a'); });
    this.audio.ambiance('vaisseau', { airRepare: !!d.air_repare });
    this._majContours();
  }
  cacher(id) {
    const o = this.objets.get(id); if (!o) return;
    if (id === 'kino') { o.kino.visible = false; } else o.objet.visible = false;
    const it = this.interactifs.get(id); if (it && id !== 'kino') it.visible = false;
  }
  _inscrirePorteEtoiles() {
    const def = this._defPorte, X = def.pos[0], Z = def.pos[1];
    this.ajouterInteractif({ id: 'porte_etoiles', objetId: 'porte_etoiles', objet3D: this.porte.groupe, contour: [this.porte.anneau], position: new THREE.Vector3(X, 2.8, Z), approche: { x: X, z: Z + 1.5 }, zone: 'embarquement',
      boite: new THREE.Box3(new THREE.Vector3(X - 3.2, 0.3, Z - 0.6), new THREE.Vector3(X + 3.2, 6, Z + 0.6)) });
  }

  /** Change l'éclairage du vaisseau : appliques, bandes au sol, carte de lumière. */
  definirMode(mode) {
    this.mode = mode; const a = this.archi, R = alea(5);
    for (const l of a.lampes) {
      if (l.base === 'morte') l.force = 0;
      else if (mode === 'secours') l.force = l.secours ? 0.42 : 0;
      else if (mode === 'normal') l.force = l.base === 'gresille' ? 0.5 : 0.78;
      else l.force = 0.9;
      l.gresille = mode !== 'stable' && l.base === 'gresille' && l.force > 0; void R;
    }
    const pieces = [...a.pieces.values()].map((p) => ({ rect: p.rect, fond: mode === 'secours' ? (p.zone === 'stases' ? '#160505' : a.zones.get(p.zone).fond) : mode === 'normal' ? '#0b0a09' : '#12100e' }));
    const lampes = a.lampes.map((l) => ({ x: l.x, z: l.z, rayon: l.rayon, couleur: mode === 'secours' && l.zone === 'stases' ? '#4a7fd0' : l.couleur, force: l.force * 0.55, piece: l.piece.rect }));
    // Quelques sources en plus : la baie vitrée, l'horizon de la porte, les écrans.
    lampes.push({ x: 0, z: -30, rayon: 10, couleur: '#3f8f9a', force: 0.32, piece: a.pieces.get('controle').rect });
    this.carte.dessiner(pieces, lampes);
    const c = new THREE.Color();
    a.lampes.forEach((l) => { c.set(l.couleur).multiplyScalar(l.force * 3.4); a.imAppliques.setColorAt(l.indice, c); }); a.imAppliques.instanceColor.needsUpdate = true;
    for (const [zid, m] of a.matBandes) reglerLueur(m, mode === 'secours' ? 0.55 : mode === 'normal' ? 1.2 : 1.5, a.zones.get(zid).lampe);
    const M = MODES[mode]; this.hemi.intensity = 1.1 * M.ambiance; this.exposition = M.exposition; this.moteur.rendu.toneMappingExposure = M.exposition; U.uCarteForce.value = mode === 'secours' ? 6.2 : mode === 'normal' ? 4.6 : 5.4;
    for (const r of this.animes) if (r.ecran) r.ecran.userData.force = mode === 'secours' ? 0.75 : 1;
  }

  // ---------- Zones ----------
  _zoneInitiale() { const p = this.pieceEn(this.joueur.x, this.joueur.z); if (p) { this._pieceId = p.id; this._zoneId = p.zone; this._visibilite(p.zone); } }
  pieceEn(x, z) { return this.archi.pieceEn(x, z); }
  zoneVisible(id) { return this._visibles ? this._visibles.has(id) : true; }
  _visibilite(zoneId) {
    const z = this.archi.zones.get(zoneId), vis = new Set([zoneId, ...z.voisines]); this._visibles = vis;
    for (const zz of this.archi.zones.values()) zz.groupe.visible = vis.has(zz.id);
    for (const g of this.archi.groupesMurs) g.groupe.visible = g.zones.some((id) => vis.has(id));
    for (const p of this.archi.portes.values()) p.groupe.visible = p.zones.some((id) => vis.has(id));
    this.moteur.rendu.shadowMap.needsUpdate = true;
  }
  surZone(zoneId) {
    this._visibilite(zoneId); const z = this.archi.zones.get(zoneId);
    if (this._zonesVues?.has(zoneId) !== true) { (this._zonesVues = this._zonesVues || new Set()).add(zoneId); this.hud.notif(z.nom, 'Zone'); }
    if (zoneId === 'quartiers' && this.indice.visible) { this.indice.visible = false; }
  }
  infosJournal() { return { plan, position: { x: this.joueur.x, z: this.joueur.z }, piece: this._pieceId }; }

  // ---------- Chemins ----------
  cheminVers(a, b) {
    const c = this.nav.chemin(a, b); if (!c) return null;
    const pts = [{ x: a.x, z: a.z }, ...c.points];
    for (let i = 0; i < pts.length - 1; i++) {
      for (const porte of this.archi.portes.values()) {
        if (porte.facade || porte.etat === 'auto' || porte.etat === 'arche' || !porte.bloque) continue;
        const s = porte.segment, t = croise(pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z, s[0], s[1], s[2], s[3]);
        if (t === null) continue;
        const dx = pts[i + 1].x - pts[i].x, dz = pts[i + 1].z - pts[i].z, l = Math.hypot(dx, dz) || 1, av = Math.max(0, t * l - 1.0);
        return { points: [...pts.slice(1, i + 1), { x: pts[i].x + (dx / l) * av, z: pts[i].z + (dz / l) * av }], bloque: porte };
      }
    }
    return { points: c.points };
  }
  surPorteBloquee(porte) { this.joueur.regarder(porte.x, porte.z); if (porte.interaction) this.partie.interagir(porte.interaction, 'ouvrir', porte.id); }

  // ---------- Mini-jeux ----------
  async minijeu(nom) {
    this.verrouiller(true);
    try { const m = await import('../minijeux/piratage.js'); if (nom === 'piratage') return await m.jouerPiratage(this.app); return false; }
    finally { this.verrouiller(false); }
  }

  // ---------- Cinématiques ----------
  /** La pose actuelle de la caméra de cinématique (ou la pose de jeu s'il n'y en a pas). */
  _poseCine(fov) { const c = this.camCine; return c ? { pos: c.pos.clone(), cible: c.cible.clone(), fov } : this.poseJeu(); }
  async cinematique(nom) { const f = this['_cine_' + nom]; if (!f) { console.warn('Cinématique inconnue :', nom); return; } return f.call(this); }
  async _cine_reveil_ouverture() {
    const c = this.caissons.ouvert, j = this.joueur, couv = this.caissons.groupe.userData.couvercle, V = THREE.Vector3;
    this.verrouiller(true); this.hud.cinema(true); this._effetForce = true;
    j.objet.visible = false; couv.rotation.x = 0;
    this.camCine = { pos: new V(c.x + 1.1, 1.75, c.z - 2.7), cible: new V(c.x, 1.45, c.z), fov: 30 };
    this.moteur.effet('trouble', 0.5);
    await attendre(1700);
    this.audio.jouer('caisson', { volume: 0.9 });
    const fin = this.travelling({ pos: new V(c.x + 1.1, 1.75, c.z - 2.7), cible: new V(c.x, 1.45, c.z), fov: 30 }, { pos: new V(c.x + 1.9, 1.25, c.z - 3.4), cible: new V(c.x, 0.9, c.z - 1.3), fov: 34 }, 4.2);
    for (let t = 0; t < 1; t += 0.02) { couv.rotation.x = -1.95 * (t * t * (3 - 2 * t)); await attendre(36); }
    j.placer(c.x, c.z - 1.35, 180); j.objet.visible = true;
    const a = j.forcer('chute', { une_fois: true, fondu: 0.05 }); a.timeScale = 1.0;
    await attendre(640); a.paused = true; this.audio.jouer('pas_metal', { volume: 0.6, hauteur: 0.7 }); this.secousse = 0.25;
    await attendre(300); this.audio.jouer('toux', { volume: 0.8 });
    await fin;
    this.moteur.effet('trouble', 0.85); this.moteur.effet('pouls', 1);
    this._coeur = this.audio.boucle('coeur', { volume: 0.55, bus: 'effets' }); this._souffle = this.audio.boucle('respiration', { volume: 0.4, bus: 'effets' });
    await attendre(500);
  }
  async _cine_reveil_lever() {
    const j = this.joueur, a = j.actions.chute;
    this.moteur.effet('trouble', 0.15); this.moteur.effet('pouls', 0.3);
    this._coeur?.arreter(2.5); this._souffle?.arreter(1.5);
    a.paused = false; a.timeScale = -0.7; await attendre(950);
    j.forcer(null); j.jouer('repos', { fondu: 0.5 });
    await this.travelling(this._poseCine(34), this.poseJeu(), 2.6);
    this.camCine = null; this.moteur.effet('trouble', 0); this.moteur.effet('pouls', 0); this._effetForce = false;
    this.hud.cinema(false); this.verrouiller(false);
  }
  async _cine_courant_revient() {
    const V = THREE.Vector3, pm = this.archi.portes.get('p_morte');
    this.verrouiller(true); this.hud.cinema(true); this._modeBloque = true;
    this.audio.jouer('courant_revient', { volume: 0.9 }); vibrer([40, 80, 200], this.app.reglages);
    await attendre(2300);
    this._modeBloque = false; this.definirMode('normal'); this.moteur.rendu.toneMappingExposure = 2.2;
    this.archi.portes.get('p_liaison').definirEtat('auto');
    await attendre(500);
    // On montre la porte de la salle de contrôle qui s'ouvre, de loin.
    this._visibilite('couloir'); this.camCine = { pos: new V(1.9, 2.5, -11.5), cible: new V(0, 1.5, -20), fov: 34 };
    pm.lente = true; pm.definirEtat('ouverte'); this.audio.jouer('porte_lourde', { volume: 1 }); this.secousse = 0.5;
    await this.travelling({ pos: new V(1.9, 2.5, -11.5), cible: new V(0, 1.5, -20) }, { pos: new V(1.2, 2.0, -14.5), cible: new V(0, 1.5, -22) }, 3.4);
    this._visibilite(this._zoneId); this.camCine = null;
    this.hud.cinema(false); this.verrouiller(false);
  }
  async _cine_baie_vitree() {
    const V = THREE.Vector3;
    this.verrouiller(true); this.hud.cinema(true);
    this.audio.musique('merveille', { fondu: 1.5 });
    const de = this.poseJeu(), vers = { pos: new V(0.8, 1.75, -27.6), cible: new V(-2.6, 8.6, -60), fov: 50 };
    await this.travelling(de, vers, 4.5);
    await this.travelling(vers, { pos: new V(0.3, 1.9, -29.2), cible: new V(-3.2, 9.4, -60), fov: 46 }, 4.2, { lisse: false });
    this._retourCine = async () => { await this.travelling(this._poseCine(46), this.poseJeu(), 2.4); this.camCine = null; this.hud.cinema(false); this.verrouiller(false); this.audio.musique('vaisseau', { fondu: 4 }); };
    setTimeout(() => this._retourCine?.(), 2600);
  }
  async _cine_secousse() {
    this.verrouiller(true);
    this.audio.jouer('grondement', { volume: 1 }); this.secousse = 1.6; vibrer([200, 100, 300, 100, 400], this.app.reglages);
    // La vaisselle glisse des tables et tombe.
    const chutes = ['bol_table', 'gobelet_table', 'assiette_table'].map((id) => this.objets.get(id)?.objet).filter(Boolean).map((o, i) => ({ o, y0: o.position.y, x0: o.position.x, z0: o.position.z, dx: 0.5 + i * 0.25, dz: (i - 1) * 0.5, delai: 0.4 + i * 0.5 }));
    const t0 = performance.now() / 1000, tomber = () => { const t = performance.now() / 1000 - t0; for (const c of chutes) { const k = Math.min(1, Math.max(0, (t - c.delai) / 0.7)); if (k <= 0 || c.fini) continue; c.o.position.set(c.x0 + c.dx * k, c.y0 + (0.04 - c.y0) * k * k, c.z0 + c.dz * k); c.o.rotation.z = k * 1.9; c.o.rotation.x = k * 0.8; if (k >= 1) { c.fini = true; this.audio.jouer('pas_metal', { volume: 0.5, hauteur: 1.6 + Math.random() * 0.6 }); } } };
    while (performance.now() / 1000 - t0 < 3.4 && this.vivante) { tomber(); this.secousse = Math.max(this.secousse, 0.9); this.moteur.rendu.toneMappingExposure = this.exposition * (0.6 + Math.random() * 0.7); await attendre(50); }
    this.moteur.rendu.toneMappingExposure = this.exposition;
    this._alerte = this.audio.boucle('alarme', { volume: 0.22, bus: 'effets' }); setTimeout(() => this._alerte?.arreter(3), 9000);
    this.verrouiller(false);
  }
  async _cine_activation_porte() {
    const V = THREE.Vector3, X = this._defPorte.pos[0], Z = this._defPorte.pos[1], cpt = this.objets.get('compteur_mural');
    this.verrouiller(true); this.hud.cinema(true); this._sequencePorte = true;
    this.joueur.regarder(X, Z);
    const duree = { detente: 1500, normal: 900, tendu: 600 }[this.app.reglages.lire('jeu.compteARebours')] || 900;
    // Le compteur mural s'allume avant la porte.
    const pc = cpt.def.pos; await this.travelling(this.poseJeu(), { pos: new V(pc[0] - 1.5, 2.3, pc[1] + 6.5), cible: new V(pc[0], 2.2, pc[1]), fov: 36 }, 1.8);
    cpt.dessiner(formatDuree(duree), true); this.audio.jouer('alerte_temps', { volume: 0.7 });
    await attendre(1500);
    const vue = { pos: new V(X - 4.6, 2.0, Z + 10.5), cible: new V(X, 2.9, Z), fov: 40 };
    await this.travelling(this._poseCine(36), vue, 1.6);
    const seq = this.porte.sequenceActivation(this.audio, { pas: 880 });
    this.travelling(vue, { pos: new V(X - 1.6, 1.7, Z + 8.2), cible: new V(X, 2.8, Z), fov: 38 }, 9.5, { lisse: false });
    await seq; this.secousse = 0.8; vibrer([300], this.app.reglages);
    await attendre(600);
    await this.travelling(this._poseCine(38), this.poseJeu(), 1.8);
    this.camCine = null; this._sequencePorte = false; this._boucleHorizon = this.porte._boucle;
    this.hud.cinema(false); this.verrouiller(false);
  }
  async _cine_envoi_kino() {
    const X = this._defPorte.pos[0], Z = this._defPorte.pos[1], k = this.fab.kino(), j = this.joueur;
    this.verrouiller(true); this.scene3d.add(k); this.audio.jouer('kino', { volume: 0.8 });
    const de = new THREE.Vector3(j.x, 1.4, j.z), vers = new THREE.Vector3(X, 2.8, Z), t0 = this.moteur.temps;
    j.regarder(X, Z);
    while (this.vivante) { const t = Math.min(1, (this.moteur.temps - t0) / 2.4), e = t * t * (3 - 2 * t); k.position.lerpVectors(de, vers, e); k.position.y += Math.sin(t * Math.PI) * 0.8 + Math.sin(t * 30) * 0.02; k.rotation.y = Math.PI + Math.sin(t * 9) * 0.2; if (t >= 1) break; await attendre(16); }
    this.scene3d.remove(k); this.audio.jouer('goutte', { volume: 0.7, hauteur: 0.5 }); await attendre(500);
    this.verrouiller(false);
  }
  async _cine_manger() {
    const d = this.objets.get('distributeur'); this.verrouiller(true);
    d.bol.visible = true; d.pate.visible = true; this.joueur.forcer('geste', { une_fois: true }); this.audio.jouer('manger', { volume: 0.8 });
    await attendre(1500); this.audio.jouer('toux', { volume: 0.5, hauteur: 1.1 }); this.joueur.forcer(null);
    await attendre(900); d.pate.visible = false; this.verrouiller(false);
  }
  async _cine_retour_vaisseau() {
    const cpt = this.objets.get('compteur_mural');
    this.verrouiller(true); this.joueur.regarder(this.joueur.x, 20);
    await attendre(900);
    this._sequencePorte = true; this.porte._boucle = this._boucleHorizon || this.porte._boucle; this.porte.fermer(this.audio); this._boucleHorizon = null;
    cpt.dessiner('-- : --', false);
    await attendre(1500);
    this.audio.jouer('grondement', { volume: 0.9 }); this.secousse = 1.2; vibrer([300, 100, 300], this.app.reglages);
    await attendre(2600); this._sequencePorte = false;
    this.verrouiller(false);
  }
  async _cine_verser() {
    this.verrouiller(true); this.joueur.forcer('geste', { une_fois: true });
    const b = this.audio.boucle('sable_verse', { volume: 0.6, bus: 'effets', fondu: 0.2 }); await attendre(2600); b.arreter(0.4); this.joueur.forcer(null);
    const m = this.objets.get('module_filtres'); reglerLueur(m.four, 2.4); this.audio.jouer('courant', { volume: 0.5 });
    await attendre(500); this.verrouiller(false);
  }
  async _cine_air_revient() {
    this.verrouiller(true); this.hud.cinema(true);
    this.audio.jouer('ventilation_repart', { volume: 0.9 });
    await this.travelling(this.poseJeu(), { pos: new THREE.Vector3(12.4, 4.6, 26.6), cible: new THREE.Vector3(17.5, 1.4, 22.5), fov: 38 }, 2.6);
    this.definirMode('stable'); this.appliquerEtat(); this.moteur.rendu.toneMappingExposure = 1.7;
    await attendre(2200);
    await this.travelling(this._poseCine(38), this.poseJeu(), 2.0);
    this.camCine = null; this.hud.cinema(false); this.verrouiller(false);
  }
  surEchec() { this.verrouiller(true); this.porte.fermer(this.audio); this.secousse = 1; }

  // ---------- Boucle ----------
  entrer() {
    U.uCoupeActif.value = 1;
    this.audio.ambiance('vaisseau', { airRepare: this.partie.drapeau('air_repare') }); this.audio.musique('vaisseau', { fondu: 4 });
    this.audio.preparer(['pas_metal', 'porte_ouvre', 'porte_ferme', 'texte', 'ui_ouvrir', 'grincement', 'alarme']);
    this._alarmeSon = this.audio.boucle('alarme', { volume: 0, bus: 'ambiance' });
    this.partie.attacher(this, this.hud);
  }
  maj(dt, t) {
    const j = this.joueur, a = this.archi;
    this.majBase(dt, t);
    for (const p of a.portes.values()) if (p.groupe.visible) p.maj(dt, j, this.audio);
    for (const r of this.animes) if (r.maj) r.maj(dt, t);
    this.porte.maj(dt, t);
    // Exposition : revient doucement à sa valeur après un éclair.
    const r = this.moteur.rendu; if (Math.abs(r.toneMappingExposure - this.exposition) > 0.005 && !this.verrous) r.toneMappingExposure = amortir(r.toneMappingExposure, this.exposition, 2.5, dt);
    else if (this.verrous && r.toneMappingExposure > this.exposition) r.toneMappingExposure = amortir(r.toneMappingExposure, this.exposition, 1.6, dt);
    // Alarme rouge de la salle des stases, tant que le courant n'est pas revenu.
    const secours = this.mode === 'secours', dStases = Math.hypot(j.x - 0, j.z - 23);
    this.alarme.intensity = secours && this.zoneVisible('stases') ? 26 * (0.5 + 0.5 * Math.sin(t * 5.2)) ** 2 : 0;
    this._alarmeSon?.volume(secours ? borner(1 - dStases / 26, 0, 1) * 0.3 : 0, 0.4);
    // Lampe frontale dans les zones sombres.
    const z = a.zones.get(this._zoneId); j.forceLampe = z && (secours ? z.sombre > 0.3 : z.sombre > 0.7) && this.moteur.rendu.shadowMap.enabled ? 30 : z && (secours ? z.sombre > 0.3 : z.sombre > 0.7) ? 22 : 0;
    j.lampe.castShadow = this.moteur.rendu.shadowMap.enabled;
    this._lumieres(dt, t);
    this.poussiere.userData.maj(t, this.cam.cible, this.moteur.hauteur * this.moteur.densite);
    this.vapeur.userData.maj(t, this.moteur.hauteur * this.moteur.densite);
    if (this.indice.visible || (this.partie.drapeau('indice_quartiers') && !this.partie.drapeau('courant') && this._zoneId !== 'quartiers' && !this.partie.etat.competences.includes('piratage'))) {
      this.indice.visible = true; const k = (t * 0.9) % 1; this.indice.position.set(-9.2, 0.04, 21.5); this.indice.scale.setScalar(1.2 + k * 3); this.indice.material.opacity = (1 - k) * 0.9;
    }
    // Compteur mural.
    const c = this.partie.etat.compte; if (c !== null) { const s = Math.ceil(c); if (s !== this._compteAff) { this._compteAff = s; this.objets.get('compteur_mural').dessiner(formatDuree(c), true); } }
    // Sons de vapeur quand on passe près d'un jet.
    this._tVapeur = (this._tVapeur || 0) - dt;
    if (this._tVapeur <= 0) { this._tVapeur = 2.5 + Math.random() * 3; for (const v of this._vapeurs) { const d = Math.hypot(v.x - j.x, v.z - j.z); if (d < 7) { this.audio.jouer('vapeur', { volume: 0.35 * (1 - d / 7), bus: 'ambiance', hasard: 0.2 }); break; } } }
  }
  /** Quelques lumières en temps réel, déplacées vers les lampes allumées les plus proches d'Eli. */
  _lumieres(dt, t) {
    this._tPool = (this._tPool || 0) - dt; const j = this.joueur, c = new THREE.Color();
    if (this._tPool <= 0) {
      this._tPool = 0.35;
      const proches = this.archi.lampes.filter((l) => l.force > 0 && this.zoneVisible(l.zone)).map((l) => ({ l, d: (l.x - j.x) ** 2 + (l.z - j.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, this.pool.length).map((x) => x.l);
      const libres = this.pool.filter((p) => !proches.includes(p.lampe));
      for (const l of proches) if (!this.pool.some((p) => p.lampe === l)) { const p = libres.pop(); if (p) { p.lampe = l; p.l.position.set(l.x, 2.3, l.z); p.l.color.set(l.couleur); p.fondu = 0; } }
      for (const p of libres) p.lampe = null;
    }
    let touche = false;
    for (const p of this.pool) {
      const l = p.lampe; p.fondu = amortir(p.fondu ?? 0, l ? 1 : 0, 4, dt);
      let k = l ? l.force : 0;
      if (l?.gresille) { const n = Math.sin(t * 23 + l.phase) * Math.sin(t * 7.3 + l.phase * 2); k *= n > 0.55 ? 0.15 : n < -0.8 ? 0 : 1; c.set(l.couleur).multiplyScalar(k * 3.4); this.archi.imAppliques.setColorAt(l.indice, c); touche = true; }
      p.l.intensity = k * 42 * p.fondu;
    }
    if (touche) this.archi.imAppliques.instanceColor.needsUpdate = true;
  }
  sortir() { super.sortir(); this._alarmeSon?.arreter(0.3); this._boucleHorizon?.arreter(0.3); this._coeur?.arreter(0.2); this._souffle?.arreter(0.2); this._alerte?.arreter(0.2); this.porte?.liberer(); }
  liberer() {
    this.libererBase(); this.nav?.liberer(); this.carte?.liberer(); this.ciel?.dispose(); this.env?.dispose();
    U.uCarteLum.value = null;
  }
}
