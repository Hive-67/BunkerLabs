// Base commune au vaisseau et à la planète : caméra au-dessus du personnage, déplacement au toucher,
// objets à toucher avec menu d'actions en cercle, contour lumineux des objets utiles.
import * as THREE from 'three';
import { amortir, borner, attendre } from '../noyau/outils.js';
import { Entrees } from '../noyau/entrees.js';
import { Hud } from '../ui/hud.js';
import { U } from '../monde/materiaux.js';
import { creerMarqueur } from '../monde/particules.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _boite = new THREE.Box3();

/** Matière du contour lumineux : une coque légèrement gonflée, dessinée de l'intérieur. */
function matiereContour() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uEp: { value: 0.03 }, uForce: { value: 1 }, uCouleur: { value: new THREE.Color(1.0, 0.72, 0.36) }, uCoupeCentre: U.uCoupeCentre, uCoupeDir: U.uCoupeDir, uCoupeBas: U.uCoupeBas, uCoupeHaut: U.uCoupeHaut, uCoupeActif: U.uCoupeActif },
    vertexShader: /* glsl */`uniform float uEp; varying vec3 vPosM;
      void main(){ vec4 pm = modelMatrix * vec4(position, 1.0); vPosM = pm.xyz;
        vec4 mv = viewMatrix * pm; vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uEp * (0.6 + 0.05 * -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`uniform float uForce, uCoupeBas, uCoupeHaut, uCoupeActif; uniform vec3 uCouleur; uniform vec2 uCoupeCentre, uCoupeDir; varying vec3 vPosM;
      void main(){ float dC = dot(vPosM.xz - uCoupeCentre, uCoupeDir); float sC = smoothstep(-1.6, 0.9, dC); float hC = mix(uCoupeBas, uCoupeHaut, sC) + step(0.999, sC) * 100.0;
        if (uCoupeActif > 0.5 && vPosM.y > hC - 0.05) discard; gl_FragColor = vec4(uCouleur * uForce, uForce); }`,
  });
}

export class Exploration {
  constructor(app, nom) {
    this.app = app; this.nom = nom; this.moteur = app.moteur; this.audio = app.audio; this.partie = app.partie;
    this.scene3d = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.3, 400);
    this.cam = { cible: new THREE.Vector3(), decal: new THREE.Vector3(), lacet: 0.32, tangage: 0.72, distance: 10.5, distMin: 4.5, distMax: 20, lacetVoulu: 0.32, tangageVoulu: 0.72, distVoulue: 10.5, suit: true };
    this.camCine = null; // { pos: Vector3, cible: Vector3, fov } pendant une cinématique
    this.secousse = 0;
    this.interactifs = new Map(); this.verrous = 0; this.rayon = new THREE.Raycaster(); this.vivante = true;
    this.matContour = matiereContour(); this.contours = new THREE.Group(); this.contours.name = 'contours'; this.scene3d.add(this.contours);
    this.marqueur = creerMarqueur(); this.scene3d.add(this.marqueur);
    this.hud = new Hud(app);
    this.entrees = new Entrees(app.moteur.canvas);
    const s = () => app.reglages.lire('controles.sensibilite');
    this.entrees.sur('toucher', (e) => this._toucher(e));
    this.entrees.sur('zoom', (k) => { if (this.libre) this._vueMain = true, this.cam.distVoulue = borner(this.cam.distVoulue * (1 + (k - 1) * s()), this.cam.distMin, this.cam.distMax); });
    this.entrees.sur('tourner', (a) => { if (this.libre) this.cam.lacetVoulu += a * s(); });
    this.entrees.sur('orbite', (dx, dy) => { if (!this.libre) return; this._vueMain = true; this.cam.lacetVoulu -= dx * 0.0055 * s(); this.cam.tangageVoulu = borner(this.cam.tangageVoulu + dy * 0.004 * s(), 0.34, 1.25); });
    this.entrees.sur('stick', (e) => this.hud.stick(e));
    this.entrees.sur('glisser', (dx, dy) => { if (this.libre) this._deplacerVue(-dx * 0.0016 * this.cam.distance * s(), -dy * 0.0024 * this.cam.distance * s()); });
    this.entrees.sur('touche', (code) => {
      if (this.hud.occupe) return;
      if (code === 'KeyE' || code === 'Enter') { this._agirProche(); return; } if (code === 'KeyC') { this.changerPerso?.(); return; }
      if (code === 'Space') this.recentrer(); else if (code === 'KeyJ') this.ouvrirJournal(); else if (code === 'Escape') { if (!this.hud.fermerRadial()) this.pause(); }
    });
    this.hud.sur('centrer', () => this.recentrer()); this.hud.sur('perso', () => this.changerPerso?.()); this.hud.sur('journal', () => this.ouvrirJournal()); this.hud.sur('pause', () => this.pause());
    this._tContours = 0; this._zoneId = null; this._pieceId = null; this._declActifs = new Set();
  }
  /** Vrai quand le joueur a la main (pas de cinématique, pas d'écran ouvert). */
  get libre() { return this.verrous === 0 && !this.hud.occupe && !this.camCine; }
  verrouiller(v) { this.verrous = Math.max(0, this.verrous + (v ? 1 : -1)); if (v) { this.joueur?.arreter(); this.hud.fermerRadial(); } }

  // ---------- À fournir par la scène ----------
  solEn() { return 0; }
  /** @returns {{points: Array, bloque?: object}|null} */
  cheminVers(/* depuis, vers */) { return null; }
  pieceEn() { return null; }
  pointSol(rayon) { const t = -rayon.origin.y / rayon.direction.y; return t > 0 ? rayon.origin.clone().addScaledVector(rayon.direction, t) : null; }

  // ---------- Objets à toucher ----------
  /**
   * Déclare un objet interactif.
   * @param def { id, objetId (clé dans chapitre1.json), objet3D, position: Vector3, approche: {x, z}, boite?: Box3, contour?: [Mesh], actions?: () => [...], surAction?: (id) => Promise }
   */
  ajouterInteractif(def) {
    const it = { visible: true, ...def };
    if (!it.boite) { it.boite = new THREE.Box3().setFromObject(it.objet3D); }
    const t = it.boite.getSize(_v); const min = 0.55;
    if (t.x < min) it.boite.expandByVector(_v2.set((min - t.x) / 2, 0, 0)); if (t.z < min) it.boite.expandByVector(_v2.set(0, 0, (min - t.z) / 2)); if (t.y < 0.4) it.boite.expandByVector(_v2.set(0, (0.4 - t.y) / 2, 0));
    if (!it.position) it.position = it.boite.getCenter(new THREE.Vector3());
    // Contour : une copie des maillages, avec la matière « coque gonflée ».
    it.groupeContour = new THREE.Group(); it.groupeContour.visible = false;
    const sources = it.contour || []; if (!it.contour && it.objet3D) it.objet3D.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material?.type !== 'MeshBasicMaterial') sources.push(o); });
    for (const m of sources) { const c = new THREE.Mesh(m.geometry, this.matContour); c.matrixAutoUpdate = false; m.updateWorldMatrix(true, false); c.matrix.copy(m.matrixWorld); it.groupeContour.add(c); }
    this.contours.add(it.groupeContour);
    this.interactifs.set(it.id, it); return it;
  }
  /** L'objet utile le plus proche, plutôt devant le personnage. */
  _objetProche() {
    const j = this.joueur; let mieux = null, note = Infinity;
    for (const it of this.interactifs.values()) {
      if (!it.visible || !it.utile) continue; const a = it.approche || it.position;
      const d = Math.min(Math.hypot(a.x - j.x, a.z - j.z), Math.hypot(it.position.x - j.x, it.position.z - j.z)); if (d > (it.portee || 1.9)) continue;
      const cap = Math.atan2(it.position.x - j.x, it.position.z - j.z) - j.cap, n = d + (1 - Math.cos(cap)) * 0.6; if (n < note) { note = n; mieux = it; }
    }
    return mieux;
  }
  /** Touche E, ou bouton d'action : une seule action part tout de suite, plusieurs ouvrent le menu. */
  _agirProche() {
    if (this.hud.accelerer()) return; if (!this.libre || this._enAction) return; const it = this._objetProche(); if (!it) return;
    const actions = this.actionsDe(it); if (actions.length === 1) this.agir(it, actions[0].id); else this._ouvrirMenu(it);
  }
  retirerInteractif(id) { const it = this.interactifs.get(id); if (!it) return; this.contours.remove(it.groupeContour); this.interactifs.delete(id); }
  actionsDe(it) { return it.actions ? it.actions() : this.partie.actions(it.objetId); }
  _majContours() {
    for (const it of this.interactifs.values()) {
      const utile = it.visible && (!it.zone || this.zoneVisible?.(it.zone) !== false) && this.actionsDe(it).length > 0;
      it.utile = utile; it.groupeContour.visible = utile && Math.hypot(it.position.x - this.joueur.x, it.position.z - this.joueur.z) < (this.porteeContour || 9); // de près seulement : léger pour un téléphone
    }
  }

  // ---------- Toucher ----------
  _toucher(e) {
    if (this.hud.fermerRadial()) return;
    this.hud.accelerer();
    if (!this.libre) return;
    this.rayon.setFromCamera({ x: e.nx, y: e.ny }, this.camera);
    const r = this.rayon.ray; let meilleur = null, dMin = Infinity;
    for (const it of this.interactifs.values()) {
      if (!it.visible || !it.utile) continue;
      _boite.copy(it.boite).expandByScalar(0.12);
      const p = r.intersectBox(_boite, _v); if (!p) continue;
      const d = p.distanceTo(r.origin); if (d < dMin) { dMin = d; meilleur = it; }
    }
    if (meilleur) return void this._ouvrirMenu(meilleur);
    const p = this.pointSol(r); if (p) this._allerVers(p, e.double);
  }
  _allerVers(p, courir) {
    const c = this.cheminVers({ x: this.joueur.x, z: this.joueur.z }, { x: p.x, z: p.z });
    if (!c || !c.points.length) { this.audio.jouer('ui_erreur', { volume: 0.15 }); return false; }
    const fin = c.points[c.points.length - 1];
    this.marqueur.userData.poser(fin.x, this.solEn(fin.x, fin.z), fin.z);
    this.joueur.aller(c.points, { courir, surArrivee: c.bloque ? () => this.surPorteBloquee?.(c.bloque) : null });
    this.partie.evenement('evt:deplacement');
    return true;
  }
  async _ouvrirMenu(it) {
    const actions = this.actionsDe(it); if (!actions.length) return;
    const ecr = this._versEcran(_v.copy(it.position).setY(it.boite.max.y * 0.6 + it.boite.min.y * 0.4));
    const id = await this.hud.radial({ x: ecr.x, y: ecr.y, nom: it.nom || this.partie.nomObjet(it.objetId), actions });
    if (!id || !this.vivante) return;
    await this.agir(it, id);
  }
  /** Eli va jusqu'à l'objet, puis fait l'action. */
  async agir(it, idAction) {
    if (this._enAction) return; this._enAction = true;
    try {
      const a = it.approche || { x: it.position.x, z: it.position.z };
      if (Math.hypot(a.x - this.joueur.x, a.z - this.joueur.z) > 0.5) {
        const c = this.cheminVers({ x: this.joueur.x, z: this.joueur.z }, a);
        if (!c || !c.points.length || c.bloque) { if (c?.bloque) this.joueur.aller(c.points, { surArrivee: () => this.surPorteBloquee?.(c.bloque) }); else this.hud.pensee('Je peux pas y aller d\'ici.'); return; }
        const arrive = await new Promise((res) => { this.joueur.aller(c.points, { courir: c.points.length > 6, surArrivee: () => res(true), surAnnule: () => res(false) }); });
        if (!arrive || !this.vivante) return;
      }
      this.joueur.regarder(it.position.x, it.position.z);
      await attendre(220);
      if (it.surAction) await it.surAction(idAction); else await this.partie.interagir(it.objetId, idAction, it.id);
      this._majContours();
    } finally { this._enAction = false; }
  }

  // ---------- Caméra ----------
  _deplacerVue(dx, dz) {
    const c = this.cam, s = Math.sin(c.lacet), co = Math.cos(c.lacet);
    c.decal.x += dx * co + dz * s; c.decal.z += -dx * s + dz * co; c.decal.clampLength(0, 14);
  }
  recentrer() { this.cam.decal.set(0, 0, 0); this._vueMain = false; this.appliquerVue?.(); this.audio.jouer('ui_clic', { volume: 0.3 }); }
  _versEcran(p) { const v = p.clone().project(this.camera); return { x: (v.x * 0.5 + 0.5) * this.moteur.largeur, y: (-v.y * 0.5 + 0.5) * this.moteur.hauteur, devant: v.z < 1 }; }
  /** Place tout de suite la caméra à sa position de jeu (sans glissement). */
  calerCamera() { const c = this.cam; c.cible.set(this.joueur.x, this.solEn(this.joueur.x, this.joueur.z) + 1.0, this.joueur.z); c.lacet = c.lacetVoulu; c.distance = c.distVoulue; c.tangage = c.tangageVoulu; this._majCamera(0); }
  positionCameraJeu(cible = null) {
    const c = this.cam, t = cible || c.cible, ch = Math.cos(c.tangage);
    return new THREE.Vector3(t.x + Math.sin(c.lacet) * ch * c.distance, t.y + Math.sin(c.tangage) * c.distance, t.z + Math.cos(c.lacet) * ch * c.distance);
  }
  _majCamera(dt) {
    const c = this.cam, cam = this.camera, j = this.joueur;
    c.tangage = amortir(c.tangage, c.tangageVoulu, 9, dt || 1);
    c.lacet = amortir(c.lacet, c.lacetVoulu, 10, dt || 1); c.distance = amortir(c.distance, c.distVoulue, 9, dt || 1);
    _v.set(j.x + c.decal.x, this.solEn(j.x, j.z) + 1.0, j.z + c.decal.z);
    if (dt) c.cible.x = amortir(c.cible.x, _v.x, 5.5, dt), c.cible.y = amortir(c.cible.y, _v.y, 4, dt), c.cible.z = amortir(c.cible.z, _v.z, 5.5, dt); else c.cible.copy(_v);
    if (this.camCine) {
      cam.position.copy(this.camCine.pos); cam.lookAt(this.camCine.cible);
      if (this.camCine.fov && Math.abs(cam.fov - this.camCine.fov) > 0.01) { cam.fov = this.camCine.fov; cam.updateProjectionMatrix(); }
    } else {
      cam.position.copy(this.positionCameraJeu()); cam.lookAt(c.cible);
      if (cam.fov !== 34) { cam.fov = 34; cam.updateProjectionMatrix(); }
    }
    if (this.secousse > 0.001) {
      const k = this.secousse, t = this.moteur.temps;
      cam.position.x += (Math.sin(t * 47) + Math.sin(t * 71)) * 0.06 * k; cam.position.y += Math.sin(t * 59) * 0.05 * k; cam.rotation.z += Math.sin(t * 37) * 0.006 * k;
    }
    // La coupe des murs suit Eli, dans l'axe caméra → Eli.
    const dx = j.x - cam.position.x, dz = j.z - cam.position.z, l = Math.hypot(dx, dz) || 1;
    U.uCoupeCentre.value.set(j.x, j.z); U.uCoupeDir.value.set(dx / l, dz / l);
  }
  /** Déplace la caméra de cinématique en douceur entre deux poses. */
  async travelling(de, vers, duree, { fov = 34, lisse = true } = {}) {
    // Un seul mouvement de caméra à la fois : un nouveau remplace le précédent. Le temps est le temps réel,
    // pour rester calé sur le son même si l'appareil est lent.
    const moi = (this._idTravelling = (this._idTravelling || 0) + 1), t0 = performance.now(), cine = { pos: de.pos.clone(), cible: de.cible.clone(), fov: de.fov || fov };
    this.camCine = cine;
    while (this.vivante && this._idTravelling === moi && this.camCine === cine) {
      let k = (performance.now() - t0) / (duree * 1000); if (k >= 1) k = 1; const e = lisse ? k * k * (3 - 2 * k) : k;
      cine.pos.lerpVectors(de.pos, vers.pos, e); cine.cible.lerpVectors(de.cible, vers.cible, e); cine.fov = (de.fov || fov) + ((vers.fov || fov) - (de.fov || fov)) * e;
      if (k >= 1) break; await attendre(16);
    }
  }
  poseJeu() { const cible = new THREE.Vector3(this.joueur.x, this.solEn(this.joueur.x, this.joueur.z) + 1.0, this.joueur.z); return { pos: this.positionCameraJeu(cible), cible, fov: 34 }; }

  // ---------- Journal et pause ----------
  async ouvrirJournal(onglet = null) {
    if (this.hud.occupe || this.verrous) return;
    this.partie.pause = true; await this.hud.journal(this.partie, { ...this.infosJournal?.(), onglet }); this.partie.pause = false;
  }
  async pause() {
    if (this.hud.occupe) return;
    this.partie.pause = true; const r = await this.hud.pause(); this.partie.pause = false;
    if (r === 'quitter') { this.partie.sauver(); this.app.retourLanceur(); }
  }

  // ---------- Boucle ----------
  /** Clavier et joystick : on marche dans la direction de l'écran. */
  _piloter() {
    const a = this.libre && !this.hud.radialOuvert ? this.entrees.axe() : { x: 0, y: 0 }, n = Math.hypot(a.x, a.y);
    if (n < 0.12) { this.joueur.piloter(null); return; }
    this.cam.decal.multiplyScalar(0.9); const s = Math.sin(this.cam.lacet), co = Math.cos(this.cam.lacet);
    this.joueur.piloter({ x: a.x * co - a.y * s, z: -a.x * s - a.y * co }, this.entrees.court, (p, q) => this.contraindre(p, q));
    if (!this._aBouge) { this._aBouge = true; this.partie.evenement('evt:deplacement'); }
  }
  contraindre(p, q) { return q; }
  majBase(dt, t) {
    this._piloter();
    this.joueur.maj(dt, t);
    this.secousse = amortir(this.secousse, 0, 1.2, dt);
    this._majCamera(dt);
    this.marqueur.userData.maj(dt);
    this.matContour.uniforms.uForce.value = 0.3 + 0.22 * Math.sin(t * 3.2);
    this._tContours -= dt; if (this._tContours <= 0) { this._tContours = 0.5; this._majContours(); this._majZone(); }
    const pr = this.libre && !this._enAction ? this._objetProche() : null; this.hud.invite(pr ? { ...this._versEcran(_v.copy(pr.position).setY(pr.boite.max.y + 0.15)), nom: pr.nom || this.partie.nomObjet(pr.objetId), action: this.actionsDe(pr)[0]?.texte, agir: () => this._agirProche() } : null);
    this.partie.maj(dt);
    // La faim trouble la vue et ralentit Eli.
    const faim = this.partie.etat.faim, affame = this.partie.drapeau('jauges') && faim < 0.15;
    if (!this._effetForce) this.moteur.effet('trouble', affame ? 0.22 : 0);
    this.joueur.freine = affame ? 0.78 : 1;
  }
  _majZone() {
    const p = this.pieceEn(this.joueur.x, this.joueur.z);
    if (p && p.id !== this._pieceId) {
      this._pieceId = p.id;
      const zone = p.zone;
      if (zone !== this._zoneId) { this._zoneId = zone; this.surZone?.(zone); if (zone !== p.id) this.partie.entreeZone(zone); }
      this.partie.entreeZone(p.id);
    }
    for (const d of this.declencheurs || []) {
      const dedans = Math.hypot(this.joueur.x - d.pos[0], this.joueur.z - d.pos[1]) < d.rayon;
      if (dedans && !this._declActifs.has(d.id)) { this._declActifs.add(d.id); this.partie.evenement('zone:' + d.id); } else if (!dedans) this._declActifs.delete(d.id);
    }
  }
  dansZone(id) { return this._zoneId === id || this._pieceId === id || this._declActifs.has(id); }

  sortir() { this.vivante = false; }
  libererBase() {
    this.vivante = false; this.entrees.liberer(); this.hud.liberer(); this.matContour.dispose();
    this.scene3d.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
}
