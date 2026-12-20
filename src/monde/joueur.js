// Eli : le personnage du joueur. Marche et course le long d'un chemin, animations fondues, lampe frontale.
// Modèle : « Animated Men Pack » de Quaternius (CC0), recoloré. Aucun visage d'acteur.
import * as THREE from 'three';
import { clone as clonerSquelette } from 'three/addons/utils/SkeletonUtils.js';
import { amortir, borner } from '../noyau/outils.js';

const TAILLE = 1.76;
const COULEURS = { Skin: 0xc79c7e, Hair: 0x2a1f1a, Shirt: 0x47575a, Pants: 0x3a4648, Eyes: 0x1a1512 };

export class Joueur {
  constructor(gltf, { audio, sol = 'metal' } = {}) {
    this.audio = audio; this.sol = sol;
    this.objet = new THREE.Group(); this.objet.name = 'eli';
    // Une copie du modèle à chaque scène : l'original, gardé en cache, n'est jamais modifié.
    const modele = clonerSquelette(gltf.scene); this.modele = modele;
    modele.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      o.material = mats.map((m) => { const c = m.clone(); if (COULEURS[m.name] !== undefined) c.color.setHex(COULEURS[m.name]); c.roughness = m.name === 'Skin' ? 0.65 : 0.9; c.metalness = 0; c.envMapIntensity = 0.5; return c; });
      if (o.material.length === 1) o.material = o.material[0];
    });
    const b = new THREE.Box3().setFromObject(modele); this.echelle = TAILLE / (b.max.y - b.min.y);
    modele.scale.setScalar(this.echelle); modele.position.y = -b.min.y * this.echelle;
    this.objet.add(modele);
    // Animations.
    this.mixeur = new THREE.AnimationMixer(modele); this.actions = {};
    for (const clip of gltf.animations) { const a = this.mixeur.clipAction(clip); this.actions[clip.name] = a; }
    this.courante = null; this.jouer('repos');
    // Une petite lumière chaude qui suit Eli : il reste lisible dans le noir.
    this.halo = new THREE.PointLight(0xffd2a0, 5, 8, 1.6); this.halo.position.set(0, 2.1, 0); this.objet.add(this.halo);
    // Lampe frontale : un cône de lumière avec ombres, allumé dans les zones sombres.
    this.lampe = new THREE.SpotLight(0xe9e2cf, 0, 13, 0.62, 0.8, 1.4); this.lampe.position.set(0, 1.62, 0.18);
    this.cibleLampe = new THREE.Object3D(); this.cibleLampe.position.set(0, -0.6, 4.2); this.objet.add(this.lampe, this.cibleLampe); this.lampe.target = this.cibleLampe;
    this.lampe.castShadow = true; this.lampe.shadow.mapSize.set(1024, 1024); this.lampe.shadow.bias = -0.0015; this.lampe.shadow.normalBias = 0.03; this.lampe.shadow.camera.near = 0.3; this.lampe.shadow.camera.far = 15;
    this.forceLampe = 0;
    // État du déplacement.
    this.chemin = null; this.indice = 0; this.course = false; this.vitesse = 0; this.cap = 0; this.capVoulu = 0; this.surArrivee = null;
    this.freine = 1; this.distPas = 0; this.fige = false; this.hauteurSol = null;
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
  aller(points, { courir = false, surArrivee = null } = {}) {
    if (!points || points.length < 1) { surArrivee?.(); return; }
    this.chemin = points; this.indice = 0; this.course = courir; this.surArrivee = surArrivee;
    while (this.indice < points.length - 1 && Math.hypot(points[this.indice].x - this.x, points[this.indice].z - this.z) < 0.15) this.indice++;
  }
  arreter() { this.chemin = null; this.surArrivee = null; }

  maj(dt, t) {
    this.mixeur.update(dt);
    const o = this.objet;
    let voulue = 0;
    if (this.chemin && !this.fige) {
      const c = this.chemin[this.indice], dx = c.x - o.position.x, dz = c.z - o.position.z, d = Math.hypot(dx, dz), dernier = this.indice === this.chemin.length - 1;
      if (d < (dernier ? 0.06 : 0.22)) {
        if (dernier) { const f = this.surArrivee; this.chemin = null; this.surArrivee = null; f?.(); }
        else this.indice++;
      } else {
        this.capVoulu = Math.atan2(dx, dz);
        voulue = (this.course ? 4.6 : 2.0) * this.freine;
        if (dernier) voulue = Math.min(voulue, Math.max(0.7, d * 3.5));
        const pas = Math.min(d, this.vitesse * dt);
        o.position.x += (dx / d) * pas; o.position.z += (dz / d) * pas;
        if (this.hauteurSol) o.position.y = this.hauteurSol(o.position.x, o.position.z);
        this.distPas += pas;
        const foulee = this.course ? 1.25 : 0.78;
        if (this.distPas > foulee) { this.distPas = 0; this.audio?.jouer(this.sol === 'sable' ? 'pas_sable' : 'pas_metal', { volume: this.course ? 0.42 : 0.3, hasard: 0.12 }); }
      }
    }
    this.vitesse = amortir(this.vitesse, voulue, voulue > this.vitesse ? 7 : 10, dt);
    // Rotation douce vers le cap voulu.
    let da = this.capVoulu - this.cap; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.cap += da * borner(dt * 9, 0, 1); o.rotation.y = this.cap;
    if (!this.animForcee) {
      if (this.vitesse > 3.0) this.jouer('course', { vitesse: this.vitesse / 4.4 });
      else if (this.vitesse > 0.25) this.jouer('marche', { vitesse: borner(this.vitesse / 1.75, 0.5, 1.4) });
      else this.jouer('repos');
    }
    this.lampe.intensity = amortir(this.lampe.intensity, this.forceLampe, 4, dt);
    this.lampe.visible = this.lampe.intensity > 0.05;
  }
  /** Bloque le personnage pendant une cinématique, avec une animation imposée (ou null pour le libérer). */
  forcer(nom, options) { this.animForcee = !!nom; if (nom) return this.jouer(nom, options); return null; }
}
