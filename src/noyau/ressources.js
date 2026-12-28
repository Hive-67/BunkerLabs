// Chargement des modèles (GLB compressés Meshopt) et des textures (KTX2), avec cache et progression.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

import { gestionnaire } from './adresses.js';
import { preparerKit } from '../monde/kit.js';

let instance = null;

export class Ressources {
  static pour(rendu) { return instance || (instance = new Ressources(rendu)); }
  constructor(rendu) {
    this.rendu = rendu; this.cache = new Map();
    this.ktx2 = new KTX2Loader(gestionnaire).setTranscoderPath('basis/').detectSupport(rendu);
    this.gltfLoader = new GLTFLoader(gestionnaire).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(this.ktx2);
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
  /** Tous les objets modélisés (un seul fichier). Map nom → { geo, parts, taille }. */
  kit() { return this._une('kit', async () => preparerKit(await this.gltf('modeles/kit.glb'))); }
  /** Charge une liste de promesses en rapportant la progression (0 à 1). */
  static async suivre(promesses, surProgres) {
    let faits = 0; surProgres?.(0);
    return Promise.all(promesses.map((p) => Promise.resolve(p).then((v) => { faits++; surProgres?.(faits / promesses.length); return v; })));
  }
}
