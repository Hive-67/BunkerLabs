// Chargement des modèles (GLB compressés Meshopt) et des textures (KTX2), avec cache et progression.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let instance = null;

export class Ressources {
  static pour(rendu) { return instance || (instance = new Ressources(rendu)); }
  constructor(rendu) {
    this.rendu = rendu; this.cache = new Map();
    this.ktx2 = new KTX2Loader().setTranscoderPath('basis/').detectSupport(rendu);
    this.gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(this.ktx2);
  }
  _une(cle, f) { if (!this.cache.has(cle)) this.cache.set(cle, f()); return this.cache.get(cle); }
  /** Charge un fichier GLB. */
  gltf(url) { return this._une('g:' + url, () => this.gltfLoader.loadAsync(url)); }
  /** Charge une texture KTX2. srgb : vrai pour les couleurs, faux pour les normales et l'ORM. */
  texture(url, { srgb = false, aniso = 4 } = {}) {
    return this._une('t:' + url, async () => {
      const t = await this.ktx2.loadAsync(url);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
      return t;
    });
  }
  /** Un jeu complet couleur + normale + ORM. */
  async matiere(nom, aniso = 4) {
    const [couleur, normale, orm] = await Promise.all([
      this.texture(`textures/${nom}-couleur.ktx2`, { srgb: true, aniso }), this.texture(`textures/${nom}-normale.ktx2`, { aniso }), this.texture(`textures/${nom}-orm.ktx2`, { aniso }),
    ]);
    return { couleur, normale, orm };
  }
  /** Tous les accessoires (un seul fichier). Retourne une Map nom → objet modèle à cloner. */
  accessoires() {
    return this._une('accessoires', async () => {
      const g = await this.gltf('modeles/accessoires.glb');
      const map = new Map();
      g.scene.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          const m = o.material;
          if (!m.userData.pret) {
            m.userData.pret = true;
            // Palette de couleurs : pas de mipmaps, sinon les cases voisines bavent à distance.
            for (const k of ['map', 'emissiveMap', 'metalnessMap', 'roughnessMap']) if (m[k]) { m[k].generateMipmaps = false; m[k].minFilter = THREE.LinearFilter; m[k].needsUpdate = true; }
            m.emissiveIntensity = 1.4; m.envMapIntensity = 0.9;
          }
        }
      });
      for (const n of g.scene.children) map.set(n.userData.name || n.name, n); // le chargeur retire le « / » des noms : on reprend le nom d'origine
      return map;
    });
  }
  /** Charge une liste de promesses en rapportant la progression (0 à 1). */
  static async suivre(promesses, surProgres) {
    let faits = 0; surProgres?.(0);
    return Promise.all(promesses.map((p) => Promise.resolve(p).then((v) => { faits++; surProgres?.(faits / promesses.length); return v; })));
  }
}
