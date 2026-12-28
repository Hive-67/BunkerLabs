// La scène du vaisseau : huit zones jouables du Destinée, lues dans donnees/vaisseau.json.
import * as THREE from 'three';
import plan from '../donnees/vaisseau.json';
import { Exploration } from './exploration.js';
import { Reflets } from '../monde/reflets.js';
import { VUE } from '../monde/regard.js';
import { Ressources } from '../noyau/ressources.js';
import { attendre, amortir, borner, formatDuree, vibrer } from '../noyau/outils.js';
import { creerMatieres, CarteLumiere, U, reglerLueur } from '../monde/materiaux.js';
import { construireArchitecture } from '../monde/architecture.js';
import { Fabrique, creerCaissons, majEcrans } from '../monde/accessoires.js';
import { PorteEtoiles } from '../monde/porte-etoiles.js';
import { Joueur } from '../monde/joueur.js';
import { Navigation, croise } from '../monde/navigation.js';
import { creerPoussiere, creerVapeur, creerMarqueur, creerSouffle } from '../monde/particules.js';
import { fabriquerCiel } from '../monde/espace.js';

const RAD = Math.PI / 180;
const MODES = { // éclairage selon l'histoire : secours (au réveil), normal (courant revenu), stable (air réparé)
  secours: { ambiance: 4, exposition: 1.45, carte: 5, contraste: 1.14, reflet: 0.5 }, normal: { ambiance: 0.12, exposition: 1.1, carte: 2.4 }, stable: { ambiance: 0.12, exposition: 1.1, carte: 2.4 }, plein: { ambiance: 0.12, exposition: 1.1, carte: 2.4 },
};

export async function creer(app, options = {}) {
  if (!app.partie) { const { Partie } = await import('../histoire/partie.js'); app.partie = new Partie(app, null); }
  const s = new Vaisseau(app); await s.charger(options); return s;
}

class Vaisseau extends Exploration {
  constructor(app) {
    super(app, 'vaisseau');
    this.bloom = { force: 0.42, rayon: 0.5, seuil: 1.0 }; this.exposition = 1.0; this.vignette = 0.95; this.contraste = 1.2; this.sature = 1.1;
    this.objets = new Map(); this.animes = []; this.mode = null; this.declencheurs = plan.declencheurs;
    this.scene3d.background = new THREE.Color(0x020304); this.scene3d.fog = new THREE.FogExp2(0x040609, 0.02);
  }

  async charger(options) {
    const { app, moteur } = this, res = Ressources.pour(moteur.rendu), p = moteur.profil;
    app.chargement(0.05, 'Chargement du vaisseau');
    const [sol, mur, usure, kit, gEli, gChloe] = await Ressources.suivre([res.matiere('sol', p.aniso), res.matiere('mur', p.aniso), res.matiere('usure', 2), res.kit(), res.gltf('modeles/eli.glb'), res.gltf('modeles/chloe.glb')], (k) => app.chargement(0.05 + k * 0.45, 'Chargement du vaisseau'));
    this.mat = creerMatieres({ sol, mur, usure }); const mat = this.mat;
    const archi = this.archi = construireArchitecture(plan, mat, kit); this.scene3d.add(archi.racine);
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
    this.carte = new CarteLumiere(archi.limites); await this.carte.charger(Object.keys(MODES));
    this.hemi = new THREE.HemisphereLight(0x33485c, 0x0c0906, 0.5); this.scene3d.add(this.hemi);
    this.pool = []; for (let i = 0; i < p.lumieres; i++) { const l = new THREE.PointLight(0xffffff, 0, 11, 1.5); l.position.set(0, 2.3, 0); this.scene3d.add(l); this.pool.push({ l, lampe: null }); }
    this.alarme = new THREE.PointLight(0xff2a1a, 0, 22, 1.3); this.alarme.position.set(0, 2.7, 23); this.scene3d.add(this.alarme);
    this._environnement();

    // ----- Particules -----
    this.poussiere = creerPoussiere({ nb: Math.round(380 * p.particules), boite: [20, 3.2, 20], taille: 0.045, opacite: 0.45 }); this.scene3d.add(this.poussiere);
    this.vapeur = creerVapeur(vapeurs); this.scene3d.add(this.vapeur); this._vapeurs = vapeurs;
    this.souffle = creerSouffle(); this.scene3d.add(this.souffle); for (const p of archi.portes.values()) if (!p.facade) p.surDepart = (q) => { if (this.libre || this.verrous) this.souffle.userData.souffler(q.x, q.z, q.largeur, q.sens); };
    this.indice = creerMarqueur(0x6fe3e1); this.indice.visible = false; this.scene3d.add(this.indice);

    // ----- Navigation -----
    app.chargement(0.72, 'Calcul des chemins'); await attendre(0);
    this.nav = await Navigation.creer(archi.geometrieNav(obstacles));

    // ----- Eli -----
    app.chargement(0.9, 'Réveil d\'Eli'); await attendre(0);
    this.persos = {}; this.equipage = []; this._modeles = { eli: gEli, chloe: gChloe, tj: gChloe };
    for (const qui of ['eli', 'chloe']) { const j = this.persos[qui] = new Joueur(this._modeles[qui], { audio: this.audio, qui, lumieres: qui === 'eli' }); j.hauteurSol = (x, z) => this.solEn(x, z); this.scene3d.add(j.objet); }
    this.joueur = this.persos.eli; this.persos.chloe.objet.visible = false; this._quiJoue(true);
    const dep = this.partie.etape.depart || [...plan.depart.pos, plan.depart.cap]; this.joueur.placer(dep[0], dep[1], dep[2]); this._poserCompagnon();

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
    if (def.mur) return { x: Math.sin(def.rot * RAD), z: Math.cos(def.rot * RAD) };
    if (def.rot !== undefined && !def.type.startsWith('k:') && def.y === undefined) return { x: Math.sin(def.rot * RAD), z: Math.cos(def.rot * RAD) };
    const p = this.archi.pieces.get(def.piece), dx = p.cx - def.pos[0], dz = p.cz - def.pos[1], l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l };
  }
  _cotePorte(porte) { const p = this.archi.pieces.get(porte.def.pieces[0]); return porte.sens === 'x' ? { x: 0, z: Math.sign(p.cz - porte.z) } : { x: Math.sign(p.cx - porte.x), z: 0 }; }

  /** Mobilier d'une chambre : lit, table, casier, et l'objet de son occupant. */
  _chambre(piece) {
    const [x0, z0, x1, z1] = piece.rect, c = plan.chambres[piece.occupant], id = piece.id, d = [];
    d.push({ type: 'k:lit', piece: id, pos: [x0 + 1.35, z1 - 0.8], rot: 0 });
    d.push({ type: 'k:table', piece: id, pos: [x0 + 1.25, z0 + 0.75], rot: 0 });
    d.push({ type: 'k:armoire', piece: id, pos: [x1 - 0.85, z0 + 0.85], rot: 0 });
    const surTable = { piece: id, pos: [x0 + 1.25, z0 + 0.8], y: 0.813 };
    const o = { tablette: { type: 'tablette', ...surTable, rot: 20 }, carnet: { type: 'carnet', ...surTable, rot: -15 }, carnet_dessins: { type: 'carnet_dessins', ...surTable, rot: 25 }, trousse: { type: 'trousse', ...surTable, rot: 8 },
      plaque: { type: 'plaque', piece: id, pos: [x0 + 1.4, z1 - 0.8], y: 0.48, rot: 30 }, halteres: { type: 'halteres', piece: id, pos: [x0 + 3.6, z1 - 1.3], rot: 20 } }[c.objet];
    d.push({ ...o, id: c.interaction, interaction: c.interaction });
    for (const e of c.extras) {
      if (e === 'photo') d.push({ type: 'photo', piece: id, pos: [x0 + 1.7, z0 + 0.62], y: 0.815, rot: -20, ...(piece.occupant === 'eli' ? { id: 'photo_eli', interaction: 'photo_eli' } : {}) });
      if (e === 'calculs') d.push({ type: 'griffonnages', motif: 'calculs', piece: id, pos: [x0, z0], mur: [x0 + 0.18, 1.75, (z0 + z1) / 2], rot: 90 });
      if (e === 'dessins') d.push({ type: 'griffonnages', motif: 'dessins', piece: id, pos: [x0, z0], mur: [(x0 + x1) / 2 - 0.6, 1.75, z0 + 0.18], rot: 0 });
      if (e === 'vetements') d.push({ type: 'k:duvet', piece: id, pos: [x0 + 3.8, z1 - 1.0], rot: 35 });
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
    const m = this.mat, porte = this.porte = new PorteEtoiles(this.fab.kit, m.kit, { rayon: 2.5, pied: 0.3 });
    porte.groupe.position.set(def.pos[0], 0.3, def.pos[1]); porte.groupe.rotation.y = (def.rot || 0) * RAD;
    this.archi.zones.get('embarquement').groupe.add(porte.groupe);
    obstacles.push({ x0: def.pos[0] - 4.4, z0: def.pos[1] - 0.4, x1: def.pos[0] + 4.4, z1: def.pos[1] + 0.4, h: 3 });
    this._defPorte = def;
  }
  /** L'estrade, sa rampe et ses marches, modélisées dans Blender (porte.py). La porte regarde le sud : la rampe monte vers le nord. */
  _plateforme() {
    const [X, Z] = this._defPorte.pos, e = new THREE.Mesh(this.fab.kit.get('estrade').geo, this.mat.kit); e.position.set(X, 0, Z); e.castShadow = e.receiveShadow = true; this.archi.zones.get('embarquement').groupe.add(e);
    this.rampe = { x0: X - 4.7, x1: X + 4.7, xr0: X - 2.1, xr1: X + 2.1, zPlat: Z + 2.4, zBas: Z + 5.4 };
    const [x0, z0, x1, z1] = this.archi.pieces.get('embarquement').rect; U.uPorteBoite.value.set(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1); // la lumière de l'eau reste dans la salle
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
      uniforms: { uCiel: { value: this.ciel }, uForce: { value: 1.5 }, uEtoile: { value: 0 } }, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform samplerCube uCiel; uniform float uForce, uEtoile; varying vec3 vP; void main(){ vec3 d = normalize(vP - cameraPosition); d.y = abs(d.y) * 0.6 + 0.12; gl_FragColor = vec4(textureCube(uCiel, normalize(d)).rgb * uForce + vec3(0.004, 0.012, 0.016), 1.0); float f = 0.5 + 0.5 * sin(d.x * 19.0 + sin(d.y * 31.0) * 2.0) * sin(d.y * 23.0 + d.x * 7.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(3.4, 1.5, 0.45) * (0.7 + 0.9 * f * f), uEtoile); }',
    }));
    verre.position.set((x0 + x1) / 2, 0.85 + (HB - 0.85) / 2, z0 - 0.05); g.add(verre); this.verreBaie = verre;
    // La verrière de la salle d'embarquement montre le même ciel, juste au-dessus de ses poutres.
    const zenith = new THREE.ShaderMaterial({ uniforms: verre.material.uniforms, fog: false, vertexShader: verre.material.vertexShader, fragmentShader: verre.material.fragmentShader.replace('d.y = abs(d.y) * 0.6 + 0.12;', 'd = vec3(d.x * 0.42 - 0.12 * d.y, 0.3 * d.y - (d.z + 1.1 * d.y) * 0.42, -d.y);').replace('* uForce', '* uForce * 0.7') }); // la galaxie est au-dessus de la porte
    for (const q of this.archi.pieces.values()) if (q.verriere) { const [a, b, c, d] = q.verriere, v = new THREE.Mesh(new THREE.PlaneGeometry(c - a, d - b), zenith); v.rotation.x = Math.PI / 2; v.position.set((a + c) / 2, q.hauteur + 1.08, (b + d) / 2); this.archi.zones.get(q.zone).groupe.add(v); }
    const poutre = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.4, 0.26, 0.5), m.metal); poutre.position.set((x0 + x1) / 2, HB, z0); g.add(poutre);
    const lis = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.05, 0.5), m.laiton); lis.position.set((x0 + x1) / 2, 0.87, z0); g.add(lis);
    for (let x = x0; x <= x1 + 0.01; x += 3) { const men = new THREE.Mesh(new THREE.BoxGeometry(0.16, HB - 0.85, 0.3), m.metal); men.position.set(x, 0.85 + (HB - 0.85) / 2, z0); g.add(men); }
    const trav = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, 0.24), m.metal); trav.position.set((x0 + x1) / 2, 3.2, z0); g.add(trav);
  }
  _environnement() {
    // Une petite « pièce » fabriquée pour les reflets du métal : deux bandes ambrées, un panneau sarcelle.
    const s = new THREE.Scene(); s.background = new THREE.Color(0x05070a);
    const b = (c, i, x, y, z, l, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    b(0xffb060, 5, 6, 3, 0, 5, 1.2); b(0xffb060, 4, -6, 2, 2, 4, 1); b(0x9fb8c0, 1.6, 0, 5, -7, 6, 1.4); b(0xa89880, 0.7, 0, 8, 0, 9, 9); b(0x201810, 1, 0, -6, 0, 12, 12);
    const pm = new THREE.PMREMGenerator(this.moteur.rendu); this.env = pm.fromScene(s, 0.05).texture; pm.dispose();
    this.scene3d.environment = this.env; this.scene3d.environmentIntensity = 0.85; this.reflets = new Reflets(this.moteur.rendu, this.scene3d, this.env, this.moteur.mobile ? 64 : 128);
    s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  }

  // ---------- État du monde selon l'histoire ----------
  appliquerEtat(premier = false) {
    const d = this.partie.etat.drapeaux, portes = this.archi.portes;
    if (premier && this._aCaissons && !this._caissonsInscrits) { this._caissonsInscrits = true; this._inscrireCaissons(); this._inscrirePorteEtoiles(); }
    this._quiJoue(); this._etatChapitre2(d, portes);
    const mode = d.energie ? 'plein' : d.air_repare ? 'stable' : d.courant ? 'normal' : 'secours';
    if (mode !== this.mode && !this._modeBloque) this.definirMode(mode);
    const pm = portes.get('p_morte'), pl = portes.get('p_liaison');
    if (d.courant) { if (pm.etat !== 'ouverte') { pm.definirEtat('ouverte'); if (premier) { pm.ouverture = 0.999; } } if (pl.etat !== 'auto') pl.definirEtat('auto'); }
    else { if (pm.etat !== 'morte') pm.definirEtat('morte'); if (pl.etat !== 'morte') pl.definirEtat('morte'); }
    if (d.porte_active && !this.porte.active && !this._sequencePorte) { this.porte.ouvrirTout(); this._boucleHorizon = this._boucleHorizon || this.audio.boucle('horizon', { volume: 0.4, bus: 'effets' }); }
    if (!d.porte_active && this.porte.active && !this._sequencePorte) { this.porte.couper(); this._boucleHorizon?.arreter(); this._boucleHorizon = null; }
    for (const id of this.partie.etat.caches) this.cacher(id);
    if (premier && (this.partie.numero > 11 || (this.partie.numero === 11 && this.partie.etat.debutFait))) for (const r of this.objets.values()) if (r.def?.tombe) this._glisser(r, 1); // après la secousse
    const res = this.objets.get('module_filtres'); if (res) reglerLueur(res.four, d.air_repare ? 2.2 : 0.15);
    for (const o of this.objets.values()) if (o.niveau) reglerLueur(o.niveau, 1.6, d.air_repare ? '#8fe39a' : '#ff5a3a');
    this.archi.zones.get('filtres').groupe.traverse((o) => { if (o.userData.niveau) reglerLueur(o.userData.niveau, 1.6, d.air_repare ? '#8fe39a' : '#ff5a3a'); });
    this.audio.ambiance('vaisseau', { airRepare: !!d.air_repare, courant: !!d.courant });
    this._majContours();
  }
  cacher(id) {
    const o = this.objets.get(id); if (!o) return;
    if (id === 'kino') { o.kino.visible = false; } else o.objet.visible = false;
    const it = this.interactifs.get(id); if (it && id !== 'kino') it.visible = false;
  }
  _inscrirePorteEtoiles() {
    const def = this._defPorte, X = def.pos[0], Z = def.pos[1];
    this.ajouterInteractif({ id: 'porte_etoiles', objetId: 'porte_etoiles', objet3D: this.porte.groupe, contour: [this.porte.corps], position: new THREE.Vector3(X, 2.8, Z), approche: { x: X, z: Z + 1.5 }, zone: 'embarquement',
      boite: new THREE.Box3(new THREE.Vector3(X - 3.2, 0.3, Z - 0.6), new THREE.Vector3(X + 3.2, 6, Z + 0.6)) });
  }

  /** Change l'éclairage du vaisseau : appliques, bandes au sol, carte de lumière. */
  definirMode(mode) {
    this.mode = mode; const a = this.archi;
    for (const l of a.lampes) {
      if (l.base === 'morte' && mode !== 'plein') l.force = 0;
      else if (mode === 'secours') l.force = l.secours ? 0.42 : 0;
      else if (mode === 'normal') l.force = l.base === 'gresille' ? 0.5 : 0.78;
      else l.force = mode === 'plein' ? 1 : 0.9;
      l.gresille = (mode === 'secours' || mode === 'normal') && l.base === 'gresille' && l.force > 0;
    }
    this.carte.choisir(mode);
    const c = new THREE.Color();
    a.lampes.forEach((l) => { c.set(l.couleur).multiplyScalar(l.force * 3.4); a.imAppliques.setColorAt(l.indice, c); }); a.imAppliques.instanceColor.needsUpdate = true;
    for (const [zid, m] of a.matBandes) reglerLueur(m, mode === 'secours' ? 0.55 : mode === 'normal' ? 1.2 : 1.5, a.zones.get(zid).lampe);
    const allume = { mort: [0, 0, 0.35, 1], faible: [0, 0.45, 0.8, 1], bon: [0.02, 1, 1.15, 1.3] }, rang = ['secours', 'normal', 'stable', 'plein'].indexOf(mode);
    for (const l of a.plafonniers) { l.im.setColorAt(l.i, c.set(a.zones.get(l.zone).clair).multiplyScalar(allume[l.etat][rang] * 2.4)); l.im.instanceColor.needsUpdate = true; }
    for (const l of a.matLueurs.values()) reglerLueur(l.mat, l.force[rang], l.couleur);
    for (const [zid, m] of a.matFaisceaux) { m.uniforms.uC.value.set(a.zones.get(zid).clair); m.uniforms.uF.value = mode === 'secours' ? 0 : mode === 'normal' ? 0.07 : 0.11; }
    const M = MODES[mode]; this.hemi.intensity = M.ambiance; this.exposition = M.exposition; this.moteur.rendu.toneMappingExposure = M.exposition; U.uCarteForce.value = M.carte; U.uRefletMin.value = M.reflet ?? 0.05;
    this.contraste = M.contraste ?? 1.2; if (this.moteur.sceneJeu === this) this.moteur.image.contraste = this.contraste;
    for (const r of this.animes) if (r.ecran) r.ecran.userData.force = mode === 'secours' ? 0.75 : 1;
  }

  // ---------- Zones ----------
  _zoneInitiale() { const p = this.pieceEn(this.joueur.x, this.joueur.z); if (p) { this._pieceId = p.id; this._zoneId = p.zone; this._visibilite(p.zone); } }
  pieceEn(x, z) { return this.archi.pieceEn(x, z); }
  zoneVisible(id) { return this._visibles ? this._visibles.has(id) : true; }
  /** On ne dessine que la salle où l'on est et celles qu'on peut voir par une porte entrouverte. */
  _zonesVisibles(zoneId) {
    const vis = new Set([zoneId]); let front = [zoneId];
    for (let n = 0; n < 3 && front.length; n++) { const suite = []; for (const p of this.archi.portes.values()) { if (p.facade || p.ouverture < 0.01 && p.cible < 0.01) continue; for (const [a, b] of [p.zones, [...p.zones].reverse()]) if (b && front.includes(a) && !vis.has(b)) { vis.add(b); suite.push(b); } } front = suite; }
    return vis;
  }
  _visibilite(zoneId, vis = this._zonesVisibles(zoneId)) {
    this._visibles = vis; this._zoneVue = zoneId;
    for (const zz of this.archi.zones.values()) zz.groupe.visible = vis.has(zz.id);
    for (const g of this.archi.groupesMurs) g.groupe.visible = g.zones.some((id) => vis.has(id));
    for (const p of this.archi.portes.values()) p.groupe.visible = p.zones.some((id) => vis.has(id));
    this.moteur.rendu.shadowMap.needsUpdate = true;
  }
  surZone(zoneId) {
    this._visibilite(zoneId); const z = this.archi.zones.get(zoneId); this.audio.ambiance('vaisseau', { lieu: zoneId });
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
  /** Déplacement direct : on glisse le long des murs et des meubles, et une porte fermée arrête. */
  contraindre(p, q) {
    for (const porte of this.archi.portes.values()) {
      if (porte.facade || !porte.bloque || porte.etat === 'auto' || porte.etat === 'arche') continue;
      const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, s = porte.segment;
      if (croise(p.x, p.z, q.x + (dx / l) * 0.55, q.z + (dz / l) * 0.55, s[0], s[1], s[2], s[3]) !== null) { if (performance.now() - (this._tPorte || 0) > 5000) { this._tPorte = performance.now(); this.surPorteBloquee(porte); } return p; }
    }
    return this.nav.glisser(p, q);
  }
  surPorteBloquee(porte) { this.joueur.regarder(porte.x, porte.z); if (porte.interaction) this.partie.interagir(porte.interaction, 'ouvrir', porte.id); }

  // ---------- Mini-jeux ----------
  async minijeu(nom) {
    this.verrouiller(true);
    try {
      if (nom === 'piratage') return await (await import('../minijeux/piratage.js')).jouerPiratage(this.app);
      if (nom === 'dechiffrage') return await (await import('../minijeux/dechiffrage.js')).jouerDechiffrage(this.app);
      if (nom === 'pilotage') { await this.app.fondu(true, { blanc: true, duree: 500 }); return await (await import('../minijeux/pilotage.js')).jouerPilotage(this.app); }
      return false;
    }
    finally { this.verrouiller(false); }
  }

  // ---------- Cinématiques ----------
  /** La pose actuelle de la caméra de cinématique (ou la pose de jeu s'il n'y en a pas). */
  _poseCine(fov) { const c = this.camCine; return c ? { pos: c.pos.clone(), cible: c.cible.clone(), fov } : this.poseJeu(); }
  /** Une pose de caméra à la place des yeux : cap en degrés comme les personnages, bas > 0 regarde le sol. */
  _yeux(x, z, cap, { h = 1.62, bas = 0, roulis = 0, fov = VUE.fov } = {}) { const a = cap * RAD, c = Math.cos(bas); return { pos: new THREE.Vector3(x, h, z), cible: new THREE.Vector3(x + Math.sin(a) * c * 4, h - Math.sin(bas) * 4, z + Math.cos(a) * c * 4), fov, roulis }; }
  /** Tourne la tête vers un point, sans bouger les pieds. */
  _tourner(vers, fov, duree) { const p = this._poseCine(this.camera.fov); return this.travelling(p, { pos: p.pos.clone(), cible: vers, fov }, duree); }
  async cinematique(nom) { const f = this['_cine_' + nom]; if (!f) { console.warn('Cinématique inconnue :', nom); return; } return f.call(this); }
  async _cine_reveil_ouverture() {
    const c = this.caissons.ouvert, j = this.joueur, V = THREE.Vector3;
    this.verrouiller(true); this.hud.cinema(true); this._effetForce = true;
    j.placer(c.x, c.z - 1.35, 180); this.caissons.ouvrir(c.indice, 0);
    // Dans le caisson : les paupières s'ouvrent, se referment, et la vitre monte.
    const dedans = this._yeux(c.x, c.z + 0.05, 180, { h: 1.58, bas: 0.18, roulis: 0.08 }), leve = this._yeux(c.x, c.z - 0.02, 178, { h: 1.6, bas: 0.02 });
    this.camCine = dedans; this.hud.paupieres(1, 0); this.moteur.effet('trouble', 0.9);
    await attendre(700); this.hud.paupieres(0.72, 900); await attendre(1000); this.hud.paupieres(1, 350); await attendre(600); this.hud.paupieres(0.35, 900);
    const fin = this.travelling(dedans, leve, 3.4); await attendre(700); this.audio.jouer('caisson', { volume: 0.9 }); this.moteur.effet('trouble', 0.45);
    for (let t = 0; t < 1; t += 0.02) { this.caissons.ouvrir(c.indice, t * t * (3 - 2 * t)); await attendre(36); }
    await fin; this.hud.paupieres(0, 700);
    // Les jambes lâchent : on tombe en avant, la joue sur le métal.
    const bord = this._yeux(c.x + 0.05, c.z - 0.75, 184, { h: 1.45, bas: 0.5, roulis: 0.12 }), sol = this._yeux(c.x + 0.15, c.z - 1.75, 200, { h: 0.24, bas: 0.02, roulis: 1.05 });
    await this.travelling(leve, bord, 0.9); await this.travelling(bord, sol, 0.55, { lisse: false });
    this.audio.jouer('pas_metal', { volume: 0.9, hauteur: 0.6 }); this.secousse = 0.6; this.hud.paupieres(0.8, 120);
    await attendre(500); this.hud.paupieres(0.3, 900); this.audio.jouer('toux', { volume: 0.8 });
    this.moteur.effet('trouble', 0.85); this.moteur.effet('pouls', 1);
    this._coeur = this.audio.boucle('coeur', { volume: 0.55, bus: 'effets' }); this._souffle = this.audio.boucle('respiration', { volume: 0.4, bus: 'effets' });
    await attendre(500);
  }
  async _cine_reveil_lever() {
    const c = this.caissons.ouvert;
    this.moteur.effet('trouble', 0.15); this.moteur.effet('pouls', 0.3);
    this._coeur?.arreter(2.5); this._souffle?.arreter(1.5);
    this.hud.paupieres(0, 800);
    const genoux = this._yeux(c.x + 0.1, c.z - 1.5, 186, { h: 0.85, bas: 0.55, roulis: 0.1 });
    await this.travelling(this._poseCine(VUE.fov), genoux, 1.5); await attendre(350);
    await this.travelling(genoux, this.poseJeu(), 1.7);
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
  /** Un objet qui quitte sa table : il glisse (k de 0 à 0.6), puis tombe à l'endroit donné par « tombe » dans le plan. À k = 1, il est par terre. */
  _glisser({ objet: o, def }, k) {
    const [x, z] = def.tombe, bord = 0.6, chute = borner((k - bord) / (1 - bord), 0, 1), b = new THREE.Box3(); o.rotation.set(chute * 1.35, def.pos[0], chute * 0.5);
    o.position.set(def.pos[0] + (x - def.pos[0]) * k, 0, def.pos[1] + (z - def.pos[1]) * k); o.updateWorldMatrix(true, true); o.position.y = -b.setFromObject(o, true).min.y * chute + def.y * (1 - chute * chute);
  }
  async _cine_secousse() {
    this.verrouiller(true);
    this.audio.jouer('grondement', { volume: 1 }); this.secousse = 1.6; vibrer([200, 100, 300, 100, 400], this.app.reglages);
    // La vaisselle glisse jusqu'au bord des tables, et tombe à côté.
    const chutes = ['bol_table', 'gobelet_table', 'assiette_table'].map((id) => this.objets.get(id)).filter(Boolean).map((r, i) => ({ r, delai: 0.4 + i * 0.5 }));
    const t0 = performance.now() / 1000, tomber = () => { const t = performance.now() / 1000 - t0; for (const c of chutes) { const k = borner((t - c.delai) / 0.95, 0, 1); if (k <= 0 || c.fini) continue; this._glisser(c.r, k); if (k >= 1) { c.fini = true; this.audio.jouer('pas_metal', { volume: 0.5, hauteur: 1.6 + Math.random() * 0.6 }); } } };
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
    const pc = cpt.def.pos; const j = this.joueur; await this._tourner(new V(pc[0], 2.2, pc[1]), 34, 1.4);
    // Trop près de l'anneau, on recule : le jaillissement avance de plusieurs mètres.
    if (j.z < Z + 7.6 || Math.abs(j.x - X) > 4) { const p = this.nav.pointProche(X + 1.2, Z + 8, 1.5) || { x: j.x, z: j.z }; j.placer(p.x, p.z, 180); }
    cpt.dessiner(formatDuree(duree), true); this.audio.jouer('alerte_temps', { volume: 0.7 });
    await attendre(1500);
    j.regarder(X, Z); await this.travelling(this._poseCine(34), { pos: this.vue.pose(this.cam, j).pos, cible: new V(X, 2.3, Z), fov: 66 }, 2);
    // L'anneau fait son tour, on le voit en entier ; puis le regard se serre sur les verrous. À l'ouverture, on recule d'un pas, ébloui.
    const seq = this.porte.sequenceActivation(this.audio, { pas: 1000, jaillit: () => {
      const p = this._poseCine(this.camera.fov), recul = p.pos.clone(); recul.z += 0.7; recul.y -= 0.12;
      this.moteur.rendu.toneMappingExposure = this.exposition * 1.7; this.travelling(p, { pos: recul, cible: new V(X, 2.7, Z), fov: 70 }, 0.45);
    } });
    attendre(2600).then(() => this._tourner(new V(X, 3.0, Z), 50, 7));
    await seq; this.secousse = 0.8; vibrer([300], this.app.reglages);
    await attendre(600);
    await this.travelling(this._poseCine(56), this.poseJeu(), 1.2);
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
    const m = this.objets.get('module_filtres').objet.position; await this._tourner(new THREE.Vector3(m.x, 3.4, m.z), 62, 2.2);
    this.definirMode('stable'); this.appliquerEtat(); this.moteur.rendu.toneMappingExposure = 1.7;
    await attendre(2200);
    await this.travelling(this._poseCine(62), this.poseJeu(), 1.6);
    this.camCine = null; this.hud.cinema(false); this.verrouiller(false);
  }
  // ---------- Chapitre 2 ----------
  /** Le personnage dirigé, d'après la partie. La lampe et la caméra passent de l'un à l'autre. */
  _quiJoue(premier = false) {
    const e = this.partie.etat, duo = !!e.drapeaux.duo, qui = duo ? e.perso || 'eli' : 'eli', j = this.persos?.[qui]; if (!j) return;
    if (this.joueur !== j) { const avant = this.joueur; avant.arreter(); avant.donnerLumieres(j); this.joueur = j; j.objet.visible = true; this._suivi = 0; if (!premier) { this.calerCamera(); this._tContours = 0; } }
    const nom = (q) => this.partie.donnees.personnages[q].nom; this.hud.perso(duo ? { actif: nom(qui), autre: nom(qui === 'eli' ? 'chloe' : 'eli') } : null);
  }
  changerPerso() {
    if (!this.libre || this._enAction || !this.partie.drapeau('duo')) return;
    this.partie.choisirPerso(this.joueur.qui === 'eli' ? 'chloe' : 'eli'); this.audio.jouer('ui_valide', { volume: 0.4 });
  }
  get compagnon() { return this.partie.drapeau('duo') ? this.persos[this.joueur.qui === 'eli' ? 'chloe' : 'eli'] : null; }
  _poserCompagnon() {
    const c = this.compagnon, j = this.joueur; if (!c) return; c.objet.visible = true;
    for (const a of [2.4, -2.4, 1.3, -1.3, 3.1, 0]) { const x = j.x + Math.sin(j.cap + a) * 1.3, z = j.z + Math.cos(j.cap + a) * 1.3, p = this.nav.pointProche(x, z, 0.8); if (p && this.pieceEn(p.x, p.z)?.id === this.pieceEn(j.x, j.z)?.id) { c.placer(p.x, p.z, j.cap / RAD); return; } }
    c.placer(j.x, j.z, j.cap / RAD);
  }
  /** Le compagnon suit : il marche, court s'il est loin, et s'arrête à côté. */
  _majCompagnon(dt, t) {
    const c = this.compagnon, j = this.joueur; if (!c) return; c.maj(dt, t);
    if (c.animForcee || this.verrous) return; const d = Math.hypot(c.x - j.x, c.z - j.z); this._attention(c, d, t);
    this._suivi = (this._suivi || 0) - dt; if (d < 1.5) { if (c.enMarche) c.arreter(); return; }
    if (d < 2.5 || this._suivi > 0) return; this._suivi = 0.45;
    if (d > 16) { this._poserCompagnon(); return; }
    const ch = this.cheminVers({ x: c.x, z: c.z }, { x: j.x, z: j.z }); if (ch && ch.points.length && !ch.bloque) c.aller(ch.points, { courir: d > 4.5 }); else if (d > 8) this._poserCompagnon();
  }
  /** À l'arrêt, un personnage regarde celui qu'on dirige, et jette parfois un œil autour de lui. */
  _attention(c, d, t) {
    const j = this.joueur, k = t * 0.16 + (c.qui.length * 0.37 + c.qui.charCodeAt(0) * 0.11), tour = Math.floor(k), ailleurs = k - tour > 0.7, a = Math.sin(tour * 12.9898) * 43758.5453 % 1;
    if (d > 6) { c.regard = null; return; } const vers = Math.atan2(j.x - c.x, j.z - c.z), but = c._but ||= { cap: c.cap, tangage: 0 };
    but.cap = ailleurs ? c.cap + a * 0.9 : vers; but.tangage = ailleurs ? a * 0.25 : Math.atan2((c.taille - j.taille) * 0.9, Math.max(d, 0.6)); c.regard = but;
  }
  _etatChapitre2(d, portes) {
    for (const [f, id] of [['infirmerie', 'p_infirmerie'], ['observatoire', 'p_observatoire'], ['serres', 'p_serres']]) { const p = portes.get(id), v = d[f] ? 'auto' : 'verrouillee'; if (p.etat !== v) p.definirEtat(v); }
    const c = this.caissons, C = 3; // caisson 04
    if (d.chloe_reveillee && !c.liste[C].vide) { c.vider(C); if (!this._cineCaisson) c.ouvrir(C, 1); }
    if (d.duo && !this.persos.chloe.objet.visible) { this._poserCompagnon(); }
    for (const id of ['signe_1', 'signe_2', 'signe_3']) { const o = this.objets.get(id); o.objet.visible = !!d.chloe_reveillee && this.joueur.qui === 'chloe'; o.signe.userData.lu = !!d[id.replace('_', '')]; }
    this.objets.get('balise').balise.userData.mort = !!d.balise_eteinte;
    if (d.equipage_reveille && !this._cineEquipage && !this.equipage.length) { c.liste.forEach((k, i) => { c.vider(i); c.ouvrir(i, 1); }); this._creerEquipage(true); }
  }
  _creerEquipage(visible) {
    for (const [qui, i, dz] of [['young', 5, 2.5], ['rush', 6, 2.0], ['tj', 4, 1.7], ['greer', 7, 2.3]]) {
      const k = this.caissons.liste[i], j = new Joueur(this._modeles[qui] || this._modeles.eli, { audio: null, qui, lumieres: false }); j.placer(k.x, k.z - dz, 200 + i * 9); j.objet.visible = visible; j.caisson = i;
      this.scene3d.add(j.objet); this.equipage.push(j);
    }
  }
  async _ouvrirCaisson(i, duree = 2) { this.audio.jouer('caisson', { volume: 0.7, hasard: 0.1 }); const t0 = performance.now(); for (;;) { const k = Math.min(1, (performance.now() - t0) / duree / 1000); this.caissons.ouvrir(i, k * k * (3 - 2 * k)); if (k >= 1 || !this.vivante) return; await attendre(16); } }
  /** Un personnage marche jusqu'à un point pendant une cinématique. */
  _marcher(j, x, z, courir = false) { return new Promise((res) => j.aller([{ x: j.x, z: j.z }, { x, z }], { courir, surArrivee: res, surAnnule: res })); }
  async _cine_chloe_sort() {
    const V = THREE.Vector3, k = this.caissons.liste[3], c = this.persos.chloe, e = this.persos.eli;
    this.verrouiller(true); this.hud.cinema(true); this._cineCaisson = true;
    e.placer(k.x + 0.35, k.z - 3.3, 354); this._visibilite('stases'); this._zoneId = 'stases';
    const a = this._yeux(k.x + 0.75, k.z - 4.0, 350), b = this._yeux(k.x + 0.35, k.z - 3.3, 354, { fov: 56 });
    const mouv = this.travelling(a, b, 4.5); this.audio.jouer('alerte_temps', { volume: 0.4 }); await attendre(1400);
    this.moteur.effet('pouls', 0.6); this.caissons.vider(3); c.placer(k.x, k.z - 0.15, 180); c.objet.visible = true;
    await this._ouvrirCaisson(3, 2.6); this.audio.jouer('vapeur', { volume: 0.7 }); await attendre(500);
    c.sortie = true; await this._marcher(c, k.x, k.z - 1.6); this.audio.jouer('toux', { volume: 0.6, hauteur: 1.35 });
    c.forcer('chute', { une_fois: true, vitesse: 0.9 }); await attendre(560); c.actions.chute.paused = true; this.secousse = 0.15; await mouv;
    // Eli s'accroupit près d'elle, puis ils se relèvent ensemble.
    e.placer(k.x + 0.35, k.z - 3.5, 350); const d = this._yeux(k.x + 0.3, k.z - 3.1, 350, { h: 1.0, bas: 0.08, fov: 58 }); await this.travelling(b, d, 1.8);
    c.actions.chute.paused = false; c.actions.chute.timeScale = -0.8; await attendre(330); c.forcer('repos', { fondu: 0.45 }); await attendre(420); c.forcer(null); c.regarder(e.x, e.z); await this.travelling(d, this._yeux(e.x, e.z, 350, { fov: 60 }), 1.0); await attendre(500);
    this.moteur.effet('pouls', 0); this._cineCaisson = false;
    await this.travelling(this._poseCine(60), this.poseJeu(), 1); this.camCine = null; this.hud.cinema(false); this.verrouiller(false);
  }
  /** Un spasme : la vue bat, des signes passent, Chloé plie. */
  async _cine_spasme() {
    const c = this.persos.chloe; this.verrouiller(true); this._effetForce = true;
    const { signesSvg } = await import('../ui/signes.js'); this.hud.signes(signesSvg());
    this.audio.jouer('souvenir', { volume: 0.9, hauteur: 0.6 }); const b = this.audio.boucle('coeur', { volume: 0.6, bus: 'effets' });
    vibrer([60, 40, 120, 40, 60], this.app.reglages); this.moteur.effet('trouble', 0.6); this.moteur.effet('pouls', 1); this.secousse = 0.4;
    const debout = this.vue.pose(this.cam, c), plie = { pos: debout.pos.clone().setY(debout.pos.y - 0.75), cible: debout.cible.clone().setY(debout.pos.y - 2.6), fov: 74, roulis: 0.32 };
    await this.travelling(debout, plie, 0.5); await attendre(1000);
    this.moteur.effet('trouble', 0); this.moteur.effet('pouls', 0); b.arreter(1.2);
    await this.travelling(plie, debout, 0.9); this.camCine = null; this._effetForce = false; this.verrouiller(false);
  }
  async _cine_traversee_etoile() {
    const V = THREE.Vector3, u = this.verreBaie.material.uniforms; this.verrouiller(true); this.hud.cinema(true); this._visibilite('controle');
    this.joueur.placer(0.7, -26.8, 180); this.compagnon?.placer(-1.0, -28.6, 172);
    this.audio.musique('merveille', { fondu: 1 }); this.audio.jouer('grondement', { volume: 0.7 });
    u.uEtoile.value = 1; this.moteur.rendu.toneMappingExposure = 2.4;
    const fin = this.travelling(this._yeux(0.7, -26.8, 188, { bas: -0.05 }), this._yeux(0.55, -27.6, 176, { bas: -0.22, fov: 60 }), 7.5, { lisse: false });
    await this.app.fondu(false, { blanc: true, duree: 900 }); await attendre(2600);
    this.audio.jouer('courant_revient', { volume: 0.9 }); this.definirMode('plein');
    const t0 = performance.now(); for (;;) { const k = Math.min(1, (performance.now() - t0) / 3200); u.uEtoile.value = 1 - k; if (k >= 1 || !this.vivante) break; await attendre(16); }
    await fin; await this.travelling(this._poseCine(60), this.poseJeu(), 1.5); this.camCine = null; this._visibilite(this._zoneId); this.hud.cinema(false); this.verrouiller(false); this.audio.musique('vaisseau', { fondu: 4 });
  }
  async _cine_equipage_sort() {
    const V = THREE.Vector3, c = this.caissons, e = this.persos.eli, ch = this.persos.chloe; this.verrouiller(true); this.hud.cinema(true); this._cineEquipage = true; this._visibilite('stases');
    this.joueur.placer(1.2, 23.4, 10); (this.joueur === e ? ch : e).placer(-2.2, 23.9, 20); this.audio.musique('merveille', { fondu: 1 });
    this._creerEquipage(false); for (const j of this.equipage) { const k = c.liste[j.caisson]; j.fin = { x: j.x, z: j.z }; j.placer(k.x, k.z - 0.15, 180); }
    const mouv = this.travelling(this._yeux(-0.3, 22.2, 328), this._yeux(1.2, 23.4, 28), 9.5, { lisse: false });
    const lever = async (i, delai) => { await attendre(delai); const j = this.equipage.find((x) => x.caisson === i); c.vider(i); if (j) j.objet.visible = true; await this._ouvrirCaisson(i, 1.8); if (j) { await this._marcher(j, j.fin.x, j.fin.z); j.regarder(this.joueur.x, this.joueur.z); } };
    await Promise.all(c.liste.map((k, i) => (k.k >= 1 ? null : lever(i, 900 + ((i * 5) % 14) * 380)))); await mouv;
    await this.travelling(this._poseCine(VUE.fov), this.poseJeu(), 1.6); this.camCine = null; this.hud.cinema(false); this.verrouiller(false); this.audio.musique('vaisseau', { fondu: 5 });
  }

  surEchec() { this.verrouiller(true); this.porte.fermer(this.audio); this.secousse = 1; }

  // ---------- Boucle ----------
  entrer() {
    this.audio.ambiance('vaisseau', { lieu: this._zoneId, airRepare: this.partie.drapeau('air_repare'), courant: this.partie.drapeau('courant') }); this.audio.musique('vaisseau', { fondu: 4 });
    this.audio.preparer(['pas_metal', 'porte_ouvre', 'porte_ferme', 'texte', 'ui_ouvrir', 'grincement', 'alarme']);
    this._alarmeSon = this.audio.boucle('alarme', { volume: 0, bus: 'ambiance' });
    this.partie.attacher(this, this.hud);
  }
  maj(dt, t) {
    const j = this.joueur, a = this.archi;
    this.majBase(dt, t); this._majCompagnon(dt, t); for (const p of this.equipage) { p.maj(dt, t); if (!p.animForcee && !p.enMarche && !this.verrous) this._attention(p, Math.hypot(p.x - j.x, p.z - j.z), t); }
    if (!this.compagnon && this.persos.chloe.objet.visible) this.persos.chloe.maj(dt, t);
    for (const p of a.portes.values()) if (p.groupe.visible) p.maj(dt, j, this.audio);
    if (this._zoneVue) { const v = this._zonesVisibles(this._zoneVue); if (v.size !== this._visibles.size || [...v].some((z) => !this._visibles.has(z))) this._visibilite(this._zoneVue, v); }
    majEcrans(t); this.souffle.userData.maj(dt, this.moteur.hauteur * this.moteur.densite);
    for (const r of this.animes) if (r.maj) r.maj(dt, t);
    this.porte.maj(dt, t, this.moteur.hauteur * this.moteur.densite); if (this.porte.secousse) { this.secousse = Math.max(this.secousse, this.porte.secousse); this.porte.secousse = 0; }
    if (this.zoneVisible('embarquement')) this._pulserPorte(t);
    // Marcher dans l'horizon, c'est traverser.
    if (this.porte.active && this.libre) { const [X, Z] = this._defPorte.pos; if (Math.abs(j.x - X) < 2.2 && Math.abs(j.z - Z) < 0.95) this._passerPorte('porte_etoiles', X, Z); }
    this._tRepere = (this._tRepere || 0) - dt; if (this._tRepere <= 0) { this._tRepere = 0.35; this._majRepere(); }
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
    if (this._pieceId) { const p = this.archi.pieces.get(this._pieceId), [x0, z0, x1, z1] = p.rect, long = z1 - z0 > 14 ? Math.floor((j.z - z0) / 12) : 0; // un long couloir se photographie par tronçons
      if (this._salleLum !== p.id + this.mode) { this._salleLum = p.id + this.mode; U.uSalle.value = this.carte.moyenne(p.rect); }
      this.reflets.maj(`${p.id}/${this.mode}/${long}${p.id === 'embarquement' && this.porte.active && !this.porte.eau.eclat ? '/ouverte' : ''}`, (x0 + x1) / 2, 1.7, z1 - z0 > 14 ? Math.min(z1 - 2, z0 + 6 + long * 12) : (z0 + z1) / 2); }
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
  /** Les piliers de lumière suivent la porte : ils baissent quand elle se réveille, montent d'un cran à chaque verrou, puis respirent avec l'eau. */
  _pulserPorte(t) {
    const l = this.archi.matLueurs.get('froide'), rang = Object.keys(MODES).indexOf(this.mode), ch = this.porte.chevrons, n = ch.filter((c) => c.allume).length, choc = Math.max(0, ...ch.map((c) => c.choc || 0));
    const k = this.porte.active ? 1.25 + 0.2 * Math.sin(t * 1.7) : this._sequencePorte ? 0.18 + n * 0.14 + choc * 0.9 : 1; if (Math.abs(k - (this._kPorte ?? 1)) < 0.004) return;
    this._kPorte = k; reglerLueur(l.mat, l.force[rang] * k, l.couleur);
  }
  /** Le lieu de l'objectif : par où passer (le prochain virage du chemin) et combien de mètres il reste. */
  _majRepere() {
    this.reperes = null; const vers = this.app.reglages.lire('jeu.repere') ? this.partie.repere() : null; if (!vers || !this.libre) return;
    const it = this.interactifs.get(vers) || [...this.interactifs.values()].find((i) => i.objetId === vers), p = this.archi.pieces.get(vers), j = this.joueur;
    if ((!it && !p) || (!it && this.dansZone(vers))) return;
    const but = it ? it.approche || it.position : { x: p.cx, z: p.cz }, points = this.nav.chemin({ x: j.x, z: j.z }, but)?.points || [but]; let l = 0, q = { x: j.x, z: j.z }, cap = null;
    for (const s of points) { l += Math.hypot(s.x - q.x, s.z - q.z); q = s; if (!cap && l > 1.5) cap = s; }
    if (cap) this.reperes = [{ but: true, x: cap.x, z: cap.z, d: l, nom: it ? it.nom || this.partie.nomObjet(it.objetId) : this.archi.zones.get(p.zone).nom }];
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
      p.l.intensity = k * 7 * p.fondu; // la lumière des lampes est déjà dans le calcul de Blender : ici, un éclat et le grésillement
    }
    if (touche) this.archi.imAppliques.instanceColor.needsUpdate = true;
  }
  sortir() { super.sortir(); this._alarmeSon?.arreter(0.3); this._boucleHorizon?.arreter(0.3); this._coeur?.arreter(0.2); this._souffle?.arreter(0.2); this._alerte?.arreter(0.2); this.porte?.liberer(); }
  liberer() {
    this.libererBase(); this.nav?.liberer(); this.carte?.liberer(); this.ciel?.dispose(); this.reflets?.liberer(); this.env?.dispose();
  }
}
