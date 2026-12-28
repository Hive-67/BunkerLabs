// La vue à la première personne : on voit par les yeux du personnage. On ne voit jamais son propre corps.
import * as THREE from 'three';
import { amortir } from '../noyau/outils.js';

export const VUE = { fov: 68, fovCourse: 76, fovVise: 38, yeux: 1.62, tangMin: -1.35, tangMax: 1.35 };

export class Regard {
  constructor() { this.y = null; this.course = 0; this.vise = 0; this.marche = 0; this.penche = 0; this.atterri = 0; this._enAir = false; }
  /** Direction du regard. lacet = 0 regarde vers -z ; un tangage positif regarde vers le bas. */
  direction(cam, v = new THREE.Vector3()) { const c = Math.cos(cam.tangage); return v.set(-Math.sin(cam.lacet) * c, -Math.sin(cam.tangage), -Math.cos(cam.lacet) * c); }
  /** Pose des yeux, sans balancement. */
  pose(cam, j) {
    const pos = new THREE.Vector3(j.x, j.objet.position.y + VUE.yeux * (j.taille / 1.76), j.z);
    return { pos, cible: pos.clone().addScaledVector(this.direction(cam), 4), fov: VUE.fov };
  }
  /** Place la caméra à chaque image : hauteur lissée, balancement des pas, petit choc à la réception d'un saut. */
  maj(camera, cam, j, dt, { cote = 0, balance = 1 } = {}) {
    const p = this.pose(cam, j), v = Math.min(1, j.vitesse / 5);
    this.y = this.y === null || !dt || Math.abs(this.y - p.pos.y) > 1.2 ? p.pos.y : amortir(this.y, p.pos.y, j.saut ? 60 : 14, dt);
    if (this._enAir && !j.saut) this.atterri = 1; this._enAir = !!j.saut; this.atterri = amortir(this.atterri, 0, 7, dt || 1);
    this.marche = amortir(this.marche, j.saut ? 0 : v, 8, dt || 1); this.penche = amortir(this.penche, cote * v, 6, dt || 1);
    const f = j.phasePas, b = this.marche * (1 - this.vise * 0.8) * balance, droite = { x: Math.cos(cam.lacet), z: -Math.sin(cam.lacet) }, lat = Math.sin(f) * 0.026 * b;
    p.pos.y = this.y; camera.position.set(p.pos.x + droite.x * lat, p.pos.y - Math.abs(Math.cos(f)) * 0.038 * b + 0.019 * b - this.atterri * 0.09, p.pos.z + droite.z * lat);
    // Respiration, à l'arrêt.
    const souffle = performance.now() / 1000; camera.position.y += Math.sin(souffle * 1.5) * 0.004 * (1 - this.marche) * balance;
    camera.rotation.order = 'YXZ'; camera.rotation.set(-cam.tangage + this.atterri * -0.03, cam.lacet, -this.penche * 0.016 + Math.sin(f) * 0.0035 * b);
    const fov = VUE.fov + (VUE.fovCourse - VUE.fov) * this.course * (1 - this.vise) + (VUE.fovVise - VUE.fov) * this.vise;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
}
