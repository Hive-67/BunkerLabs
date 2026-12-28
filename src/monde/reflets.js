// Les reflets du métal : chaque salle est photographiée une fois autour du personnage, et cette image éclaire ses surfaces.
// La photo se prend une face par image du jeu : aucun à-coup.
import * as THREE from 'three';

export class Reflets {
  constructor(rendu, scene, defaut, taille = 128) { this.rendu = rendu; this.scene = scene; this.defaut = defaut; this.taille = taille; this.images = new Map(); this.pm = new THREE.PMREMGenerator(rendu); this.cible = null; this.cle = null; }
  /** À appeler à chaque image. cle : la salle et son éclairage ; (x, y, z) : d'où l'on photographie. */
  maj(cle, x, y, z) {
    if (cle === this.cle && !this.enCours) return;
    if (cle !== this.cle) { this.cle = cle; const t = this.images.get(cle); if (t) { this.scene.environment = t.texture; this.enCours = null; return; } this.enCours = { cle, face: 0, x, y, z }; }
    const e = this.enCours, r = this.rendu; if (!e) return;
    if (!this.cible) { this.cible = new THREE.WebGLCubeRenderTarget(this.taille, { type: THREE.HalfFloatType }); this.cam = new THREE.CubeCamera(0.15, 60, this.cible); this.cam.coordinateSystem = r.coordinateSystem; this.cam.updateCoordinateSystem(); }
    if (e.face < 6) {
      const fog = this.scene.fog, ombres = r.shadowMap.autoUpdate, besoin = r.shadowMap.needsUpdate, ton = r.toneMapping, env = this.scene.environment, avant = r.getRenderTarget();
      const caches = []; this.scene.traverse((o) => { if (o.visible && (o.isPoints || o.material?.blending === THREE.AdditiveBlending)) { o.visible = false; caches.push(o); } }); // ni poussière ni halos sur la photo
      this.cam.position.set(e.x, e.y, e.z); this.cam.updateMatrixWorld(true);
      this.scene.environment = this.defaut; this.scene.fog = null; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.toneMapping = THREE.NoToneMapping;
      r.setRenderTarget(this.cible, e.face); r.render(this.scene, this.cam.children[e.face]);
      for (const o of caches) o.visible = true; r.setRenderTarget(avant); this.scene.environment = env; this.scene.fog = fog; r.shadowMap.autoUpdate = ombres; r.shadowMap.needsUpdate = besoin; r.toneMapping = ton; e.face++; return;
    }
    const t = this.pm.fromCubemap(this.cible.texture); this.images.set(e.cle, t); this.scene.environment = t.texture; this.enCours = null;
    if (this.images.size > 12) { const [k, v] = this.images.entries().next().value; v.dispose(); this.images.delete(k); } // la mémoire d'un téléphone est comptée
  }
  liberer() { for (const t of this.images.values()) t.dispose(); this.cible?.dispose(); this.pm.dispose(); }
}
