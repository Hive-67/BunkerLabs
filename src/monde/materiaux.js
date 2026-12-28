// Les matières du vaisseau, et deux astuces de rendu branchées dedans :
//  - la coupe des murs façon Sims : devant le personnage, les murs sont tranchés à mi-hauteur ;
//  - l'éclairage précalculé : une carte de lumière dessinée une fois, lue par le sol, les murs et les objets.
import * as THREE from 'three';
import { gestionnaire } from '../noyau/adresses.js';

/** Uniformes partagés par toutes les matières du vaisseau. */
export const U = {
  uCoupeCentre: { value: new THREE.Vector2() }, uCoupeDir: { value: new THREE.Vector2(0, -1) },
  uCoupeBas: { value: 1.05 }, uCoupeHaut: { value: 3.4 }, uCoupeActif: { value: 1 },
  uCarteLum: { value: null }, uCarteRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uCarteForce: { value: 1 },
};

// Vu presque de profil, un relief (normalMap) peut donner un point invalide. Un seul suffit à noircir toute l'image, par les reflets et le halo.
// On garde alors la surface lisse, et aucune couleur invalide ne sort d'une matière. Vaut pour toutes les matières du jeu.
THREE.ShaderChunk.normal_fragment_maps += '\n{ float lN = dot(normal, normal); if (isnan(lN) || isinf(lN) || lN < 0.25) normal = nonPerturbedNormal; }';
THREE.ShaderChunk.opaque_fragment += '\n{ float sC = gl_FragColor.r + gl_FragColor.g + gl_FragColor.b; gl_FragColor.rgb = isnan(sC) || isinf(sC) ? vec3(0.0) : min(gl_FragColor.rgb, vec3(500.0)); }';

/**
 * Branche la coupe des murs et/ou la carte de lumière dans une matière standard.
 * @param {THREE.Material} mat
 * @param {{coupe?: boolean, carte?: boolean, bouchon?: boolean}} options
 */
export function brancher(mat, { coupe = false, carte = true, bouchon = false, kit = false, mur = false } = {}) {
  if (bouchon) mat.side = THREE.DoubleSide;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPosM, vNorM; ${kit ? 'attribute vec3 aMat; varying vec3 vMat;' : ''} ${mur ? 'attribute float aDecal;' : ''}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        ${kit ? 'vMat = aMat;' : ''}
        ${mur ? 'vMapUv.x += aDecal; vNormalMapUv.x += aDecal; vRoughnessMapUv.x += aDecal; vMetalnessMapUv.x += aDecal; vAoMapUv.x += aDecal;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 pm = vec4(transformed, 1.0); vec3 nm = objectNormal;
        #ifdef USE_INSTANCING
          pm = instanceMatrix * pm; nm = mat3(instanceMatrix) * nm;
        #endif
          vPosM = (modelMatrix * pm).xyz; vNorM = normalize(mat3(modelMatrix) * nm); }`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPosM, vNorM; ${kit ? 'varying vec3 vMat;' : ''}
      uniform vec2 uCoupeCentre, uCoupeDir; uniform float uCoupeBas, uCoupeHaut, uCoupeActif, uCarteForce;
      uniform sampler2D uCarteLum; uniform vec4 uCarteRect;`);
    if (coupe) f = f.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float dC = dot(vPosM.xz - uCoupeCentre, uCoupeDir);
        float sC = smoothstep(-1.6, 0.9, dC); float hC = mix(uCoupeBas, uCoupeHaut, sC) + step(0.999, sC) * 100.0;
        if (uCoupeActif > 0.5 && vPosM.y > hC) discard; }`);
    if (kit) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vMat.y + (roughnessFactor - 0.5) * 0.9, 0.08, 1.0);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vMat.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vMat.z;');
    if (carte) f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec2 pL = vPosM.xz + (gl_FrontFacing ? vNorM.xz : -vNorM.xz) * 0.45; // un mur prend la lumière de la pièce qu'il regarde
        vec2 uL = clamp((pL - uCarteRect.xy) * uCarteRect.zw, 0.002, 0.998) * vec2(1.0, 0.5); if (vNorM.y < 0.9 || vPosM.y > 0.04) uL.y += 0.5;
        vec3 cL = texture2D(uCarteLum, uL).rgb;
        cL = mix(vec3(dot(cL, vec3(0.3, 0.59, 0.11))), cL, 0.42); cL *= mix(vec3(0.82, 0.95, 1.2), vec3(1.0), smoothstep(0.0, 0.12, cL.g)); // ombres froides, lumières chaudes
        float hL = 1.0 - 0.5 * smoothstep(0.3, 3.4, vPosM.y);
        reflectedLight.indirectDiffuse += cL * uCarteForce * hL * (material.diffuseColor + material.specularColor * 0.6); }`);
    if (bouchon) f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if (!gl_FrontFacing) gl_FragColor = vec4(0.010, 0.009, 0.008, 1.0);`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `vaisseau-${coupe ? 1 : 0}${carte ? 1 : 0}${bouchon ? 1 : 0}${kit ? 1 : 0}${mur ? 1 : 0}`;
  return mat;
}

/** La matière de tous les objets modélisés : couleur, métal et rugosité viennent des sommets, la patine d'une texture. */
export function matiereKit(usure, { coupe = false } = {}) {
  return brancher(new THREE.MeshStandardMaterial({ vertexColors: true, map: usure.couleur, normalMap: usure.normale, roughnessMap: usure.orm, metalnessMap: usure.orm, metalness: 1, roughness: 1, envMapIntensity: 1, normalScale: new THREE.Vector2(0.7, 0.7) }), { coupe, bouchon: coupe, kit: true });
}

/** Les matières principales, à partir des textures chargées. */
export function creerMatieres({ sol, mur, usure }) {
  const std = (t, extra = {}) => new THREE.MeshStandardMaterial({ map: t.couleur, normalMap: t.normale, roughnessMap: t.orm, metalnessMap: t.orm, aoMap: t.orm, metalness: 1, roughness: 1, envMapIntensity: 0.8, ...extra });
  const m = {
    sol: brancher(std(sol, { normalScale: new THREE.Vector2(1.1, 1.1) })),
    mur: brancher(std(mur, { normalScale: new THREE.Vector2(1.2, 1.2) }), { coupe: true, bouchon: true, mur: true }),
    kit: matiereKit(usure), kitCoupe: matiereKit(usure, { coupe: true }),
    // Métal uni du vaisseau, pour tout ce qui est fabriqué par le jeu (cadres, pilastres, socles).
    metal: brancher(new THREE.MeshStandardMaterial({ color: 0x625c54, metalness: 0.72, roughness: 0.5, envMapIntensity: 0.9 })),
    metalCoupe: brancher(new THREE.MeshStandardMaterial({ color: 0x625c54, metalness: 0.72, roughness: 0.5, envMapIntensity: 0.9 }), { coupe: true, bouchon: true }),
    sombre: brancher(new THREE.MeshStandardMaterial({ color: 0x151412, metalness: 0.7, roughness: 0.6 })),
    sombreCoupe: brancher(new THREE.MeshStandardMaterial({ color: 0x151412, metalness: 0.7, roughness: 0.6 }), { coupe: true, bouchon: true }),
    laiton: brancher(new THREE.MeshStandardMaterial({ color: 0x8a6430, metalness: 0.9, roughness: 0.36, envMapIntensity: 1.1 })),
    laitonCoupe: brancher(new THREE.MeshStandardMaterial({ color: 0x8a6430, metalness: 0.9, roughness: 0.36, envMapIntensity: 1.1 }), { coupe: true, bouchon: true }),
    tissu: brancher(new THREE.MeshStandardMaterial({ color: 0x4a4038, metalness: 0, roughness: 0.95 })),
    papier: brancher(new THREE.MeshStandardMaterial({ color: 0xb8ab90, metalness: 0, roughness: 0.9 })),
  };
  return m;
}

/** Une matière lumineuse (bandes, voyants, écrans) : couleur × intensité, visible par le bloom. */
export function lueur(couleur, intensite = 2, { coupe = false } = {}) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(intensite), toneMapped: true });
  m.userData.couleur = new THREE.Color(couleur); m.userData.intensite = intensite;
  if (coupe) {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPosM;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 pm = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          pm = instanceMatrix * pm;
        #endif
          vPosM = (modelMatrix * pm).xyz; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vPosM; uniform vec2 uCoupeCentre, uCoupeDir; uniform float uCoupeBas, uCoupeHaut, uCoupeActif;`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { float dC = dot(vPosM.xz - uCoupeCentre, uCoupeDir); float sC = smoothstep(-1.6, 0.9, dC); float hC = mix(uCoupeBas, uCoupeHaut, sC) + step(0.999, sC) * 100.0; if (uCoupeActif > 0.5 && vPosM.y > hC) discard; }`);
    };
    m.customProgramCacheKey = () => 'lueur-coupe';
  }
  return m;
}
export function reglerLueur(mat, intensite, couleur = null) {
  if (couleur) mat.userData.couleur.set(couleur);
  mat.userData.intensite = intensite; mat.color.copy(mat.userData.couleur).multiplyScalar(intensite);
}

/**
 * La carte de lumière : la lumière de tout le vaisseau, calculée dans Blender et vue de dessus (scripts/lumiere.mjs).
 * Une image par ambiance. Moitié haute : le sol, avec l'ombre des meubles. Moitié basse : la lumière que reçoivent murs et objets.
 */
export class CarteLumiere {
  constructor(limites) { const [x0, z0, x1, z1] = limites; this.textures = new Map(); U.uCarteRect.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)); }
  async charger(modes) {
    const ch = new THREE.TextureLoader(gestionnaire);
    await Promise.all(modes.map(async (m) => { const t = await ch.loadAsync(`textures/lumiere-${m}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.textures.set(m, t); }));
  }
  choisir(mode) { U.uCarteLum.value = this.textures.get(mode); }
  liberer() { for (const t of this.textures.values()) t.dispose(); }
}
