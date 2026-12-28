// Eli : le personnage du joueur. Marche et course le long d'un chemin, animations fondues, lampe frontale.
// Modèle : « Animated Men Pack » de Quaternius (CC0), recoloré. Aucun visage d'acteur.
import * as THREE from 'three';
import { clone as clonerSquelette } from 'three/addons/utils/SkeletonUtils.js';
import { amortir, borner } from '../noyau/outils.js';
import { brancher } from './materiaux.js';

const TAILLE = 1.76;
const _qp = new THREE.Quaternion(), _qt = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _haut = new THREE.Vector3(0, 1, 0), _axe = new THREE.Vector3();
const _gOmbre = new THREE.PlaneGeometry(1.15, 1.15), _mOmbre = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; void main(){ float d = length(vU); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.62 * pow(max(0.0, 1.0 - d), 1.4)); }' }); _gOmbre.userData.partage = true;
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const COULEURS = {
  // Veste, Cuir (bottes, pochettes) et Barbe (couleur de peau quand il n'y en a pas) viennent de scripts/blender/personnages.py.
  eli: { Skin: 0xc79c7e, Hair: 0x2a1c14, Shirt: 0x8c2f2a, Pants: 0x3a4454, Veste: 0x5a6068, Cuir: 0x3a2a20, Eyes: 0x1a1512 },
  chloe: { Skin: 0xd8ad92, Hair: 0x3a2216, Shirt: 0xc8bfae, Pants: 0x2b3340, Veste: 0x7a3a34, Cuir: 0x38261c, Eyes: 0x1a1512, taille: 1.66 },
  young: { Skin: 0xb98a6c, Hair: 0x14100e, Shirt: 0x15181a, Pants: 0x23282b, Veste: 0x2f3a3c, Cuir: 0x1a1512, Eyes: 0x1a1512, taille: 1.8 },
  rush: { Skin: 0xc49a80, Hair: 0x3a302a, Shirt: 0xb0a690, Pants: 0x2c2a28, Veste: 0x4a3c30, Cuir: 0x2a2018, Barbe: 0x4a3c34, Eyes: 0x1a1512, taille: 1.72 },
  tj: { Skin: 0xd9b096, Hair: 0xb08a4e, Shirt: 0x15181a, Pants: 0x2a2f33, Veste: 0x3c4a52, Cuir: 0x1e1814, Eyes: 0x1a1512, taille: 1.7 },
  greer: { Skin: 0x8a5a3e, Hair: 0x1a1614, Shirt: 0x4a5240, Pants: 0x414740, Veste: 0x67735a, Cuir: 0x17120e, Eyes: 0x1a1512, taille: 1.83 },
};

export class Joueur {
  constructor(gltf, { audio, sol = 'metal', qui = 'eli', lumieres = true } = {}) {
    const teintes = COULEURS[qui], taille = teintes.taille || TAILLE; this.qui = qui;
    this.audio = audio; this.sol = sol;
    this.objet = new THREE.Group(); this.objet.name = qui;
    // Une copie du modèle à chaque scène : l'original, gardé en cache, n'est jamais modifié.
    const modele = clonerSquelette(gltf.scene); this.modele = modele;
    modele.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      o.material = mats.map((m) => { const c = m.clone(); const t = teintes[m.name] ?? (m.name === 'Barbe' ? teintes.Skin : undefined); if (t !== undefined) c.color.setHex(t); if (m.name === 'Barbe') c.visible = teintes.Barbe !== undefined; c.side = m.name === 'Hair' || m.name === 'Veste' ? THREE.DoubleSide : THREE.FrontSide; c.roughness = { Skin: 0.6, Barbe: 0.6, Hair: 0.55, Cuir: 0.5, Eyes: 0.25 }[m.name] ?? 0.88; c.metalness = 0; c.envMapIntensity = 0.5; return brancher(c); }); // la peau et les habits reçoivent la même lumière que les murs
      if (o.material.length === 1) o.material = o.material[0];
    });
    const b = new THREE.Box3().setFromObject(modele); this.echelle = taille / (b.max.y - b.min.y);
    modele.scale.setScalar(this.echelle); modele.position.y = -b.min.y * this.echelle;
    this.objet.add(modele);
    // Animations.
    this.mixeur = new THREE.AnimationMixer(modele); this.actions = {};
    for (const clip of gltf.animations) { const a = this.mixeur.clipAction(clip); this.actions[clip.name] = a; }
    this.courante = null; this.jouer('repos');
    if (lumieres) this._creerLumieres();
    // Une ombre douce sous les pieds : le personnage ne flotte pas.
    this.ombre = new THREE.Mesh(_gOmbre, _mOmbre); this.ombre.rotation.x = -Math.PI / 2; this.ombre.position.y = 0.018; this.ombre.renderOrder = 1; this.objet.add(this.ombre);
    this.forceLampe = 0;
    // État du déplacement.
    this.chemin = null; this.indice = 0; this.course = false; this.vitesse = 0; this.cap = 0; this.capVoulu = 0; this.surArrivee = null;
    this.regard = null; this.vrille = 0; this.incline = 0; this.phasePas = 0; this.saut = null; this.taille = taille;
    this.os = {}; modele.traverse((o) => { if (o.isBone) this.os[o.name] = o; });
    this._propres = ['Abdomen', 'Torso', 'Neck', 'Head'].filter((n) => this.os[n]).map((n) => [this.os[n], this.os[n].quaternion.clone()]);
    this.freine = 1; this.distPas = 0; this.fige = false; this.hauteurSol = null;
  }
  _creerLumieres() {
    // Une petite lumière chaude qui suit le personnage : il reste lisible dans le noir.
    this.halo = new THREE.PointLight(0xffd2a0, 1.2, 6, 1.6); this.halo.position.set(0, 2.1, 0); this.objet.add(this.halo);
    // Lampe frontale : un cône de lumière avec ombres, allumé dans les zones sombres.
    this.lampe = new THREE.SpotLight(0xe9e2cf, 0, 13, 0.62, 0.8, 1.4); this.lampe.position.set(0, 1.62, 0.18);
    this.cibleLampe = new THREE.Object3D(); this.cibleLampe.position.set(0, -0.6, 4.2); this.objet.add(this.lampe, this.cibleLampe); this.lampe.target = this.cibleLampe;
    this.lampe.castShadow = true; this.lampe.penumbra = 0.6; this.lampe.shadow.mapSize.set(1024, 1024); this.lampe.shadow.bias = -0.0015; this.lampe.shadow.normalBias = 0.03; this.lampe.shadow.camera.near = 0.3; this.lampe.shadow.camera.far = 15;
  }
  /** Passe la lampe frontale à un autre personnage : une seule lumière avec ombres par scène. */
  donnerLumieres(autre) {
    if (!this.lampe) return; for (const k of ['halo', 'lampe', 'cibleLampe']) { autre[k] = this[k]; autre.objet.add(this[k]); this[k] = null; } autre.forceLampe = this.forceLampe;
  }
  get x() { return this.objet.position.x; } get z() { return this.objet.position.z; }
  placer(x, z, capDeg = null) { this.objet.position.set(x, this.hauteurSol ? this.hauteurSol(x, z) : 0, z); if (capDeg !== null) { this.cap = this.capVoulu = capDeg * Math.PI / 180; this.objet.rotation.y = this.cap; } this.arreter(); }
  regarder(x, z) { this.capVoulu = Math.atan2(x - this.x, z - this.z); }
  get enMarche() { return !!this.chemin; }

  /** Lance une animation (fondu enchaîné). options : { une_fois, fige, vitesse, depuis, jusque }. */
  jouer(nom, { une_fois = false, fondu = 0.25, vitesse = 1, depuis = null } = {}) {
    const a = this.actions[nom]; if (!a) return null;
    if (this.courante === a && !une_fois) { a.timeScale = vitesse; return a; }
    a.reset(); a.timeScale = vitesse; a.setLoop(une_fois ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = une_fois;
    if (depuis !== null) a.time = depuis;
    a.fadeIn(fondu).play(); this.courante?.fadeOut(fondu); this.courante = a; this.nomAnim = nom;
    return a;
  }
  /** Suit un chemin [{x, z}]. */
  aller(points, { courir = false, surArrivee = null, surAnnule = null } = {}) {
    this._annuler(); this.surAnnule = surAnnule;
    if (!points || points.length < 1) { surArrivee?.(); return; }
    this.chemin = points; this.indice = 0; this.course = courir; this.surArrivee = surArrivee;
    while (this.indice < points.length - 1 && Math.hypot(points[this.indice].x - this.x, points[this.indice].z - this.z) < 0.15) this.indice++;
  }
  /** Saute sur place ou en avançant. Renvoie faux si c'est impossible. */
  sauter() { if (this.saut || this.fige || this.animForcee || this.chemin) return false; this.saut = { y: 0, v: 3.5 }; this.audio?.jouer(this.sol === 'sable' ? 'pas_sable' : 'pas_metal', { volume: 0.35, hauteur: 1.2 }); return true; }
  arreter() { this.chemin = null; this.surArrivee = null; this.pilote = null; this._annuler(); }
  /** Prévient celui qui attendait l'arrivée que la marche est interrompue : sans ça, il attendrait pour toujours. */
  _annuler() { const f = this.surAnnule; this.surAnnule = null; f?.(); }
  /** Déplacement direct (clavier, joystick). dir : { x, z } dans le monde, longueur 0 à 1. null pour lâcher. */
  piloter(dir, courir = false, contraindre = null) {
    if (!dir) { this.pilote = null; return; }
    if (this.chemin) this.arreter();
    this.pilote = { x: dir.x, z: dir.z, courir, contraindre };
  }

  maj(dt, t) {
    // Le mélangeur n'écrit un os que s'il a changé : on lui rend d'abord sa pose sans la visée.
    for (const [os, q] of this._propres) os.quaternion.copy(q); this.mixeur.update(dt); for (const [os, q] of this._propres) q.copy(os.quaternion);
    const o = this.objet;
    let voulue = 0; this.recule = false;
    if (this.pilote && !this.fige) {
      const p = this.pilote, n = Math.min(1, Math.hypot(p.x, p.z));
      if (n > 0.08) {
        this.course = p.courir; let cap = Math.atan2(p.x, p.z), force = 1;
        // On recule face au regard, et de côté le bassin tourne pendant que le buste vise devant.
        if (this.regard) { const e = angle(cap - this.regard.cap); if (Math.abs(e) > 1.95) { this.recule = true; cap += Math.PI; force = 0.72; } }
        this.capVoulu = cap; voulue = (p.courir ? 5.4 : 3.0) * Math.max(0.35, n) * force * this.freine;
        const pas = this.vitesse * dt, l = Math.hypot(p.x, p.z), a = { x: o.position.x, z: o.position.z }, b = { x: a.x + (p.x / l) * pas, z: a.z + (p.z / l) * pas };
        const c = p.contraindre ? p.contraindre(a, b) : b; o.position.x = c.x; o.position.z = c.z;
        const fait = Math.hypot(c.x - a.x, c.z - a.z); if (fait < pas * 0.25) voulue *= 0.35; // contre un mur : on ne court pas sur place
        this.distPas += fait; this._bruitPas();
      }
    } else if (this.chemin && !this.fige) {
      const c = this.chemin[this.indice], dx = c.x - o.position.x, dz = c.z - o.position.z, d = Math.hypot(dx, dz), dernier = this.indice === this.chemin.length - 1;
      if (d < (dernier ? 0.06 : 0.22)) {
        if (dernier) { const f = this.surArrivee; this.chemin = null; this.surArrivee = null; this.surAnnule = null; f?.(); }
        else this.indice++;
      } else {
        this.capVoulu = Math.atan2(dx, dz);
        voulue = (this.course ? 4.6 : 2.0) * this.freine;
        if (dernier) voulue = Math.min(voulue, Math.max(0.7, d * 3.5));
        const pas = Math.min(d, this.vitesse * dt);
        o.position.x += (dx / d) * pas; o.position.z += (dz / d) * pas;
        this.distPas += pas;
        this._bruitPas();
      }
    }
    this.vitesse = amortir(this.vitesse, voulue, voulue > this.vitesse ? 9 : 14, dt);
    // À l'arrêt, le corps se retourne quand la caméra a trop tourné.
    let pivote = false;
    if (this.regard && !this.pilote && !this.chemin && !this.animForcee) { const e = angle(this.regard.cap - this.cap); if (Math.abs(e) > 1.0) this._pivote = true; if (Math.abs(e) < 0.08) this._pivote = false; if (this._pivote) { this.capVoulu = this.regard.cap; pivote = Math.abs(e) > 0.2; } }
    // Hauteur : le sol, plus le saut.
    if (this.saut) { const s = this.saut; s.v -= 11 * dt; s.y += s.v * dt; if (s.y <= 0) { this.saut = null; this.distPas = 9; this._bruitPas(); } }
    const ySol = this.hauteurSol ? this.hauteurSol(o.position.x, o.position.z) : null; if (ySol !== null) o.position.y = ySol + (this.saut?.y || 0);
    this.ombre.position.y = 0.018 - (this.saut?.y || 0);
    // Rotation douce vers le cap voulu.
    let da = this.capVoulu - this.cap; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.cap += da * borner(dt * 11, 0, 1); o.rotation.y = this.cap;
    if (!this.animForcee) {
      const sens = this.recule ? -1 : 1;
      if (this.saut) { const a = this.jouer('course', { fondu: 0.12, vitesse: 0.12 }); if (a) a.timeScale = 0.12; }
      else if (this.vitesse > 3.4) this.jouer('course', { vitesse: this.vitesse / 4.6 });
      else if (this.vitesse > 0.25) this.jouer('marche', { vitesse: sens * borner(this.vitesse / 1.75, 0.5, 1.75) });
      else if (pivote) this.jouer('marche', { vitesse: 0.9 });
      else this.jouer('repos');
    }
    this.phasePas += this.vitesse * dt * 3.6;
    this._viser(dt);
    if (!this.lampe) return;
    this.lampe.intensity = amortir(this.lampe.intensity, this.forceLampe, 4, dt);
    this.lampe.visible = this.lampe.intensity > 0.05;
  }
  /** Le buste et la tête suivent le regard du joueur, par-dessus l'animation. */
  _viser(dt) {
    const r = this.animForcee || this.chemin ? null : this.regard, e = r ? angle(r.cap - this.cap) : 0;
    this.vrille = amortir(this.vrille, r ? borner(e, -1.35, 1.35) : 0, 14, dt); this.incline = amortir(this.incline, r ? borner(r.tangage, -0.6, 0.6) : 0, 10, dt);
    if (!r) return;
    // Vrille autour de la verticale, inclinaison autour de l'axe gauche-droite, réparties le long du dos.
    const cap = this.cap + this.vrille; _axe.set(Math.cos(cap), 0, -Math.sin(cap));
    for (const [nom, v, i] of [['Abdomen', 0.35, 0.15], ['Torso', 0.35, 0.25], ['Neck', 0.15, 0.2], ['Head', 0.15, 0.25]]) {
      const os = this.os[nom]; if (!os) continue; os.parent.getWorldQuaternion(_qp);
      _qt.setFromAxisAngle(_haut, this.vrille * v).premultiply(_qi.setFromAxisAngle(_axe, this.incline * i));
      os.quaternion.premultiply(_qp).premultiply(_qt).premultiply(_qp.invert());
    }
    if (this.cibleLampe) { const c = Math.cos(this.vrille), s = Math.sin(this.vrille); this.cibleLampe.position.set(s * 4.2, 1.45 - Math.tan(borner(r?.tangage || 0, -1.2, 1.2)) * 4.2, c * 4.2); this.lampe.position.set(s * 0.1 - c * 0.22, 1.42, c * 0.1 + s * 0.22); }
  }
  _bruitPas() {
    if (this.saut || this.distPas <= (this.course ? 1.25 : 0.78)) return; this.distPas = 0;
    this.audio?.jouer(this.sol === 'sable' ? 'pas_sable' : 'pas_metal', { volume: this.course ? 0.55 : 0.42, hasard: 0.12 });
  }
  /** Bloque le personnage pendant une cinématique, avec une animation imposée (ou null pour le libérer). */
  forcer(nom, options) { this.animForcee = !!nom; if (nom) return this.jouer(nom, options); return null; }
}
