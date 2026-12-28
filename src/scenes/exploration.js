// Base commune au vaisseau et à la planète : vue à la première personne, déplacement au clavier ou au joystick,
// objets utiles entourés de lumière, action sur celui qu'on regarde.
import * as THREE from 'three';
import { amortir, borner, attendre } from '../noyau/outils.js';
import { Entrees } from '../noyau/entrees.js';
import { Hud } from '../ui/hud.js';
import { Regard, VUE } from '../monde/regard.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _boite = new THREE.Box3();

/** Matière du contour lumineux : une coque légèrement gonflée, dessinée de l'intérieur. */
function matiereContour() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uEp: { value: 0.03 }, uForce: { value: 1 }, uCouleur: { value: new THREE.Color(1.0, 0.72, 0.36) } },
    vertexShader: /* glsl */`uniform float uEp;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uEp * (0.6 + 0.05 * -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform float uForce; uniform vec3 uCouleur; void main(){ gl_FragColor = vec4(uCouleur * uForce, uForce); }',
  });
}

export class Exploration {
  constructor(app, nom) {
    this.app = app; this.nom = nom; this.moteur = app.moteur; this.audio = app.audio; this.partie = app.partie;
    this.scene3d = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(VUE.fov, 1, 0.05, 400);
    this.cam = { cible: new THREE.Vector3(), lacet: 0, tangage: 0.05, lacetVoulu: 0, tangageVoulu: 0.05 };
    this.vue = new Regard();
    this.camCine = null; // { pos: Vector3, cible: Vector3, fov } pendant une cinématique
    this.secousse = 0;
    this.interactifs = new Map(); this.verrous = 0; this.rayon = new THREE.Raycaster(); this.vivante = true;
    this.matContour = matiereContour(); this.contours = new THREE.Group(); this.contours.name = 'contours'; this.scene3d.add(this.contours);
    this.hud = new Hud(app);
    this.entrees = new Entrees(app.moteur.canvas);
    const s = () => app.reglages.lire('controles.sensibilite');
    this.entrees.sur('toucher', (e) => this._toucher(e));
    this.entrees.sur('orbite', (dx, dy) => { if (!this.libre) return; const k = s() * (1 - 0.45 * this.vue.vise); this.cam.lacetVoulu -= dx * k; this.cam.tangageVoulu = borner(this.cam.tangageVoulu + dy * k * 0.85, VUE.tangMin, VUE.tangMax); });
    this.entrees.sur('souris_lachee', () => { if (this.libre) this.pause(); });
    this.entrees.sur('stick', (e) => this.hud.stick(e)); this.entrees.traverser(this.hud.racine, '.hud > *:not(.radial)'); // un glissé qui part d'un bouton tourne aussi la tête
    this.entrees.sur('touche', (code) => {
      if (this.hud.occupe) return;
      if (code === 'KeyE' || code === 'KeyF' || code === 'Enter') { this._agirProche(); return; } if (code === 'KeyC') { this.changerPerso?.(); return; }
      if (code === 'Space') this.sauter(); else if (code === 'KeyJ') this.ouvrirJournal(); else if (code === 'Escape') { if (!this.hud.fermerRadial()) this.pause(); }
    });
    this.hud.sur('saut', () => this.sauter()); this.hud.sur('perso', () => this.changerPerso?.()); this.hud.sur('journal', () => this.ouvrirJournal()); this.hud.sur('pause', () => this.pause());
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
  /** L'objet utile à portée de main que le joueur regarde : près du personnage, et vers le milieu de l'écran. */
  _objetProche() {
    const dir = this.vue.direction(this.cam, _v2); let mieux = null, note = Infinity; const L = Math.hypot(dir.x, dir.z) || 1;
    // Seulement ce qui est à l'écran : la moitié de l'angle de vue en largeur, plus une petite marge.
    const bord = Math.min(0.6, Math.cos(Math.atan(Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect)) - 0.04);
    for (const it of this.interactifs.values()) {
      if (!it.visible || !it.utile) continue; const d = this._distanceObjet(it); if (d > (it.portee || 2.1)) continue;
      const vx = it.position.x - this.camera.position.x, vz = it.position.z - this.camera.position.z, l = Math.hypot(vx, vz) || 1, face = (vx * dir.x + vz * dir.z) / (l * L);
      if (face < bord && !(it.portee && face > 0) && l > 0.5) continue; const n = d * 0.5 + (1 - face) * 3; if (n < note) { note = n; mieux = it; }
    }
    return mieux;
  }
  _distanceObjet(it) { const j = this.joueur, a = it.approche || it.position; return Math.min(Math.hypot(a.x - j.x, a.z - j.z), Math.hypot(it.position.x - j.x, it.position.z - j.z)); }
  /** Touche E, ou bouton d'action : une seule action part tout de suite, plusieurs ouvrent le menu. */
  _agirProche() {
    if (this.hud.accelerer()) return; if (!this.libre || this._enAction) return; const it = this._objetProche(); if (!it) return;
    const actions = this.actionsDe(it); if (actions.length === 1) this.agir(it, actions[0].id); else this._ouvrirMenu(it);
  }
  /** On entre dans l'horizon à pied : même effet que l'action « Traverser », si elle est possible à ce moment. */
  _passerPorte(id, X, Z) {
    const it = this.interactifs.get(id), a = it && this.actionsDe(it).find((x) => x.id === 'traverser'); if (a) { if (!this._enAction) this.agir(it, 'traverser'); return; }
    if (!this._enAction && performance.now() - (this._tRefus || 0) > 6000) { this._tRefus = performance.now(); const b = it && this.actionsDe(it)[0]; if (b) this.agir(it, b.id); }
    // Pas encore le moment : l'horizon retient, on reste du côté d'où l'on vient.
    const j = this.joueur; j.placer(j.x, Z + (j.z >= Z ? 1 : -1), j.cap * 180 / Math.PI);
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
    if (e.prise) return; // ce clic sert à prendre la souris
    // Souris capturée : le clic agit sur l'objet regardé. Au doigt : on touche l'objet.
    if (e.capture) { this._agirProche(); return; }
    this.rayon.setFromCamera({ x: e.nx, y: e.ny }, this.camera);
    const r = this.rayon.ray; let meilleur = null, dMin = Infinity;
    for (const it of this.interactifs.values()) {
      if (!it.visible || !it.utile || this._distanceObjet(it) > (it.portee || 2.6)) continue;
      _boite.copy(it.boite).expandByScalar(0.12);
      const p = r.intersectBox(_boite, _v); if (!p) continue;
      const d = p.distanceTo(r.origin); if (d < dMin) { dMin = d; meilleur = it; }
    }
    if (!meilleur) return; const actions = this.actionsDe(meilleur); if (actions.length === 1) this.agir(meilleur, actions[0].id); else this._ouvrirMenu(meilleur);
  }
  async _ouvrirMenu(it) {
    const actions = this.actionsDe(it); if (!actions.length || this.hud.radialOuvert) return;
    this.entrees.relacher(); // le menu se choisit à la souris
    const ecr = this._versEcran(_v.copy(it.position).setY(it.boite.max.y * 0.6 + it.boite.min.y * 0.4));
    const id = await this.hud.radial({ x: ecr.x, y: ecr.y, nom: it.nom || this.partie.nomObjet(it.objetId), actions });
    if (!this.vivante) return; if (!id) { this._reprendreSouris(); return; }
    await this.agir(it, id); this._reprendreSouris();
  }
  /** Après un menu, la souris dirige à nouveau la vue, si c'était le cas avant. */
  _reprendreSouris() { if (this.libre && this.entrees.voulaitCapture) this.entrees.capturer(); }
  sauter() { if (this.libre && this.joueur.sauter()) this.partie.evenement('evt:deplacement'); }
  /** Eli va jusqu'à l'objet, puis fait l'action. */
  async agir(it, idAction) {
    if (this._enAction) return; this._enAction = true;
    try {
      const a = it.approche || { x: it.position.x, z: it.position.z };
      if (this._distanceObjet(it) > (it.portee || 2.6)) {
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
  /** Remet la caméra dans le dos du personnage. */
  recentrer() { this.cam.lacetVoulu = this.joueur.capVoulu + Math.PI; this.cam.tangageVoulu = 0.05; }
  _versEcran(p) { const v = p.clone().project(this.camera); return { x: (v.x * 0.5 + 0.5) * this.moteur.largeur, y: (-v.y * 0.5 + 0.5) * this.moteur.hauteur, devant: v.z < 1 }; }
  /** Le regard part tout de suite dans la direction du personnage (sans glissement). */
  calerCamera() { const c = this.cam; c.lacet = c.lacetVoulu = this.joueur.cap + Math.PI; c.tangage = c.tangageVoulu = 0.05; this._majCamera(0); }
  _majCamera(dt) {
    const c = this.cam, cam = this.camera, j = this.joueur, v = this.vue, cine = this.camCine;
    // Presque pas d'amorti sur la rotation : le regard doit répondre tout de suite.
    c.tangage = amortir(c.tangage, c.tangageVoulu, 45, dt || 1); c.lacet = amortir(c.lacet, c.lacetVoulu, 45, dt || 1);
    v.course = amortir(v.course, j.vitesse > 4 ? 1 : 0, 5, dt || 1); v.vise = amortir(v.vise, this.libre && this.entrees.vise ? 1 : 0, 12, dt || 1);
    c.cible.set(j.x, j.objet.position.y + 1, j.z); j.modele.visible = !!cine?.corps; j.ombre.visible = !!cine?.corps;
    if (cine) {
      cam.rotation.order = 'YXZ'; cam.position.copy(cine.pos); cam.lookAt(cine.cible); if (cine.roulis) cam.rotation.z += cine.roulis;
      if (cine.fov && Math.abs(cam.fov - cine.fov) > 0.01) { cam.fov = cine.fov; cam.updateProjectionMatrix(); }
    } else v.maj(cam, c, j, dt, { cote: this._cote || 0, balance: this.app.reglages.lire('jeu.balancement') === false ? 0 : 1 });
    if (this.secousse > 0.001) {
      const k = this.secousse, t = this.moteur.temps;
      cam.position.x += (Math.sin(t * 47) + Math.sin(t * 71)) * 0.06 * k; cam.position.y += Math.sin(t * 59) * 0.05 * k; cam.rotation.z += Math.sin(t * 37) * 0.006 * k;
    }
  }
  /** Déplace la caméra de cinématique en douceur entre deux poses. */
  async travelling(de, vers, duree, { fov = 44, lisse = true } = {}) {
    // Un seul mouvement de caméra à la fois : un nouveau remplace le précédent. Le temps est le temps réel,
    // pour rester calé sur le son même si l'appareil est lent.
    const moi = (this._idTravelling = (this._idTravelling || 0) + 1), t0 = performance.now(), cine = { pos: de.pos.clone(), cible: de.cible.clone(), fov: de.fov || fov, roulis: de.roulis || 0 };
    this.camCine = cine;
    while (this.vivante && this._idTravelling === moi && this.camCine === cine) {
      let k = (performance.now() - t0) / (duree * 1000); if (k >= 1) k = 1; const e = lisse ? k * k * (3 - 2 * k) : k;
      cine.pos.lerpVectors(de.pos, vers.pos, e); cine.cible.lerpVectors(de.cible, vers.cible, e); cine.fov = (de.fov || fov) + ((vers.fov || fov) - (de.fov || fov)) * e; cine.roulis = (de.roulis || 0) + ((vers.roulis || 0) - (de.roulis || 0)) * e;
      if (k >= 1) break; await attendre(16);
    }
  }
  /** La pose des yeux. Pendant une cinématique, c'est celle où elle finira : le personnage regarde devant lui. */
  poseJeu() {
    if (!this.camCine) return { pos: this.camera.position.clone(), cible: this.camera.position.clone().addScaledVector(this.camera.getWorldDirection(new THREE.Vector3()), 4), fov: this.camera.fov };
    const c = this.cam; c.lacet = c.lacetVoulu = this.joueur.capVoulu + Math.PI; c.tangage = c.tangageVoulu = 0.05; return this.vue.pose(c, this.joueur);
  }
  /** La pose actuelle de la caméra de cinématique (ou la pose de jeu s'il n'y en a pas). */
  _poseCine(fov) { const c = this.camCine; return c ? { pos: c.pos.clone(), cible: c.cible.clone(), fov } : this.poseJeu(); }
  /** Tourne la tête vers un point, sans bouger les pieds. */
  _tourner(vers, fov, duree) { const p = this._poseCine(this.camera.fov); return this.travelling(p, { pos: p.pos.clone(), cible: vers, fov }, duree); }
  /** Joue la cinématique _cine_nom de la scène. */
  async cinematique(nom) { const f = this['_cine_' + nom]; if (!f) { console.warn('Cinématique inconnue :', nom); return; } return f.call(this); }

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
  _piloter(dt) {
    const main = this.libre && !this.hud.radialOuvert, a = this._virer(dt, main ? this.entrees.axe({ fleches: false }) : { x: 0, y: 0 }, main), n = Math.hypot(a.x, a.y);
    this.joueur.regard = main && !this._enAction ? { cap: this.cam.lacet + Math.PI, tangage: this.cam.tangage } : null;
    this._cote = a.x; if (n < 0.12) { this.joueur.piloter(null); return; }
    const s = Math.sin(this.cam.lacet), co = Math.cos(this.cam.lacet);
    this.joueur.piloter({ x: a.x * co - a.y * s, z: -a.x * s - a.y * co }, this.entrees.court && a.y > 0.3 && !this.entrees.vise, (p, q) => this.contraindre(p, q));
    if (!this._aBouge) { this._aBouge = true; this.partie.evenement('evt:deplacement'); }
  }
  /**
   * Tourner sans deuxième doigt. Au joystick, pousser de côté fait virer la vue, d'autant plus vite qu'on avance ; dès que l'autre pouce
   * regarde, c'est lui qui commande. Au clavier, les flèches gauche et droite font pareil. Retourne la direction de marche.
   */
  _virer(dt, a, main) {
    const e = this.entrees, pouce = main && !!e.stick && !e.regarde && a.y > -0.3 && this.app.reglages.lire('controles.virage'), cote = borner((Math.abs(a.x) - 0.16) / 0.7, 0, 1);
    const voulu = pouce ? Math.sign(a.x) * cote ** 1.3 * (0.8 + 0.8 * borner(a.y * 1.7, 0, 1)) : main ? e.tourne * 2.3 : 0;
    this._virage = amortir(this._virage || 0, voulu, 10, dt); if (Math.abs(this._virage) > 0.003) this.cam.lacetVoulu -= this._virage * dt * this.app.reglages.lire('controles.sensibilite');
    return pouce ? { x: a.x * (1 - 0.6 * cote), y: a.y } : a;
  }
  contraindre(p, q) { return q; }
  majBase(dt, t) {
    this._piloter(dt);
    this.joueur.maj(dt, t);
    this.secousse = amortir(this.secousse, 0, 1.2, dt);
    this._majCamera(dt);
    const reperes = this.reperes?.map((p) => ({ nom: p.nom, but: p.but, angle: Math.atan2(-(p.x - this.joueur.x), -(p.z - this.joueur.z)), d: p.d ?? Math.hypot(p.x - this.joueur.x, p.z - this.joueur.z) }));
    this.hud.boussole(this.libre ? this.cam.lacet : null, reperes); this.hud.cap(this.cam.lacet, this.libre && reperes?.find((p) => p.but)); // « but » : ce repère est l'objectif du moment
    this.contours.visible = this.libre; // pas de contour pendant une cinématique ou un écran
    this.hud.reticule(this.libre && !this.camCine && !this.hud.radialOuvert);
    if ((this.verrous || this.hud.occupe) && this.entrees.capture) this.entrees.relacher();
    else if (!this._etaitLibre && this.libre) this._reprendreSouris(); this._etaitLibre = this.libre;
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
