// Les matières du vaisseau, et deux astuces de rendu branchées dedans :
//  - la coupe des murs façon Sims : devant le personnage, les murs sont tranchés à mi-hauteur ;
//  - l'éclairage précalculé : le sol a sa carte, vue de dessus ; le reste lit la lumière dans l'espace, une mesure tous les 50 cm, avec la direction d'où elle vient.
import * as THREE from 'three';
import { gestionnaire, adresse } from '../noyau/adresses.js';
import grille from '../donnees/grille-lumiere.json';

/** Uniformes partagés par toutes les matières du vaisseau. */
export const U = {
  uCoupeCentre: { value: new THREE.Vector2() }, uCoupeDir: { value: new THREE.Vector2(0, -1) },
  uCoupeBas: { value: 1.05 }, uCoupeHaut: { value: 3.4 }, uCoupeActif: { value: 1 },
  uCarteLum: { value: null }, uCarteRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uCarteForce: { value: 1 },
  uVolC: { value: null }, uVolD: { value: null }, uVolMin: { value: new THREE.Vector3() }, uVolInv: { value: new THREE.Vector3(1, 1, 1) }, uSalle: { value: 1 }, // uSalle : la lumière moyenne de la salle où l'on est
  uPortePos: { value: new THREE.Vector3() }, uPorteDir: { value: new THREE.Vector3(0, 0, 1) }, uPorteForce: { value: 0 }, uPorteTemps: { value: 0 }, uPorteBoite: { value: new THREE.Vector4(-1e4, -1e4, 1e4, 1e4) }, // l'eau de la porte des étoiles, qui danse sur les murs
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
      uniform sampler2D uCarteLum; uniform sampler3D uVolC, uVolD; uniform vec3 uVolMin, uVolInv; uniform float uSalle; uniform vec4 uCarteRect; uniform vec3 uPortePos, uPorteDir; uniform vec4 uPorteBoite; uniform float uPorteForce, uPorteTemps;
      float ondeP(vec2 p, float t){ float h = 0.0, a = 1.0; for (int i = 0; i < 4; i++) { float an = float(i) * 2.4; h += a * sin(dot(p, vec2(cos(an), sin(an))) * (1.0 + float(i) * 0.55) + t * (0.8 + 0.3 * float(i)) + h * 1.4); a *= 0.7; } return h; }`);
    if (coupe) f = f.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float dC = dot(vPosM.xz - uCoupeCentre, uCoupeDir);
        float sC = smoothstep(-1.6, 0.9, dC); float hC = mix(uCoupeBas, uCoupeHaut, sC) + step(0.999, sC) * 100.0;
        if (uCoupeActif > 0.5 && vPosM.y > hC) discard; }`);
    if (kit) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vMat.y + (roughnessFactor - 0.5) * 0.9, 0.08, 1.0);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vMat.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vMat.z;');
    if (carte) f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      if (uCarteForce > 0.0) {
        vec3 nG = vNorM * (gl_FrontFacing ? 1.0 : -1.0), nW = inverseTransformDirection(normal, viewMatrix), pV = (vPosM + nG * 0.3 - uVolMin) * uVolInv;
        vec3 cV = texture(uVolC, pV).rgb, dV = (texture(uVolD, pV).rgb - 0.5) * 6.0; cV *= cV * ${grille.max.toFixed(1)}; float lV = dot(cV, vec3(0.3, 0.59, 0.11));
        vec3 eV = cV * max(0.0, 1.0 + dot(dV, nW));
        if (nG.y > 0.9 && vPosM.y < 0.04) eV = texture2D(uCarteLum, clamp((vPosM.xz - uCarteRect.xy) * uCarteRect.zw, 0.002, 0.998)).rgb * 4.17 * max(0.0, 1.0 + dot(dV, nW)) / max(0.35, 1.0 + dot(dV, nG)); // le sol : sa carte garde l'ombre nette des meubles
        reflectedLight.indirectDiffuse += eV * uCarteForce * material.diffuseColor;
        // L'éclat : la lampe la plus forte du coin brille sur le métal, là où il lui fait face.
        float fV = length(dV); vec3 lD = dV / max(fV, 0.001), vD = inverseTransformDirection(geometryViewDir, viewMatrix), hD = normalize(lD + vD); float rV = max(material.roughness * material.roughness, 0.045), nh = max(dot(nW, hD), 0.0), dG = nh * nh * (rV * rV - 1.0) + 1.0;
        reflectedLight.indirectSpecular += cV * uCarteForce * min(fV, 3.0) * min(rV * rV / (3.1416 * dG * dG), 5.0) * 0.33 * max(dot(nW, lD), 0.0) * material.specularColor;
        // Les reflets de la salle : dans un coin sombre, le métal ne brille pas.
        radiance *= clamp(lV / max(uSalle, 0.001), 0.05, 1.7); iblIrradiance *= 0.0;
      }`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (uPorteForce > 0.001 && all(greaterThan(vPosM.xz, uPorteBoite.xy)) && all(lessThan(vPosM.xz, uPorteBoite.zw))) { vec3 dP = vPosM - uPortePos; float zP = dot(dP, uPorteDir), lP = length(dP);
        float kP = smoothstep(0.15, 1.2, zP) / (1.0 + lP * lP * 0.045) * max(0.0, dot(vNorM * (gl_FrontFacing ? 1.0 : -1.0), -dP / lP) * 0.85 + 0.15);
        if (kP > 0.002) { vec2 qP = (dP.xz + dP.yy * vec2(0.7, 0.4)) * 1.9; float rP = pow(1.0 - min(1.0, abs(ondeP(qP, uPorteTemps * 1.5) - ondeP(qP * 1.23 + 4.0, -uPorteTemps * 1.2)) * 0.55), 5.0);
          reflectedLight.indirectDiffuse += vec3(0.16, 0.46, 1.0) * uPorteForce * kP * (0.12 + 1.5 * rP) * (material.diffuseColor + material.specularColor * 0.7); } }`);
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
    sol: brancher(std(sol, { normalScale: new THREE.Vector2(1.1, 1.1), color: 0x8f989f, roughness: 0.8, envMapIntensity: 1.25 })),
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
 * L'éclairage calculé dans Blender (scripts/lumiere.mjs), une série d'images par ambiance.
 *   lumiere-<mode> : le sol vu de dessus. volume-<mode> : l'espace, tranche par tranche ; la couleur à gauche, la direction à droite.
 */
export class CarteLumiere {
  constructor(limites) {
    const [x0, z0, x1, z1] = limites, [nx, ny, nz] = grille.n; this.textures = new Map(); U.uCarteRect.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
    U.uVolMin.value.fromArray(grille.min); U.uVolInv.value.set(1 / (nx * grille.pas), 1 / (ny * grille.pas), 1 / (nz * grille.pas));
  }
  async _volume(mode) {
    const [nx, ny, nz] = grille.n, col = Math.ceil(Math.sqrt(ny)), r = await fetch(adresse(`textures/volume-${mode}.webp`)); if (!r.ok) throw new Error(`volume-${mode} : ${r.status}`);
    const b = await r.blob(), im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(b)), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0); im.close(); const px = c.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, demi = nx * col;
    const faire = (dec) => {
      const t = new Uint8Array(nx * ny * nz * 4); for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { const de = ((Math.floor(y / col) * nz + z) * W + dec + (y % col) * nx) * 4; t.set(px.subarray(de, de + nx * 4), nx * (z + nz * y) * 4); }
      // rangé en x, z, y : on le remet en x, y, z pour la carte graphique
      const u = new Uint8Array(t.length); for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { const de = nx * (z + nz * y) * 4; u.set(t.subarray(de, de + nx * 4), nx * (y + ny * z) * 4); }
      const v = new THREE.Data3DTexture(u, nx, ny, nz); v.format = THREE.RGBAFormat; v.minFilter = v.magFilter = THREE.LinearFilter; v.unpackAlignment = 1; v.needsUpdate = true; return v;
    };
    return [faire(0), faire(demi)];
  }
  /** Une lumière unie, si le calcul manque (la première fois, avant scripts/lumiere.mjs). */
  _plat() { return [[90, 90, 90, 255], [128, 150, 128, 255]].map((c) => { const v = new THREE.Data3DTexture(new Uint8Array(c), 1, 1, 1); v.needsUpdate = true; return v; }); }
  async charger(modes) {
    const ch = new THREE.TextureLoader(gestionnaire);
    await Promise.all(modes.map(async (m) => {
      const [t, [c, d]] = await Promise.all([ch.loadAsync(`textures/lumiere-${m}.webp`), this._volume(m).catch((e) => { console.warn('Lumière plate :', m, e.message); return this._plat(); })]);
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.textures.set(m, { sol: t, c, d });
    }));
  }
  choisir(mode) { const t = this.textures.get(mode); this.mode = mode; U.uCarteLum.value = t.sol; U.uVolC.value = t.c; U.uVolD.value = t.d; }
  /** La lumière moyenne d'une salle, à hauteur de regard : elle sert à doser les reflets. */
  moyenne([x0, z0, x1, z1]) {
    const im = this.textures.get(this.mode).c.image, u = im.data, [nx, ny, nz] = grille.n; if (im.width < 2) return 0.7; const i = (v, o) => Math.round((v - grille.min[o]) / grille.pas); let s = 0, n = 0;
    for (let z = i(z0, 2) + 1; z < i(z1, 2) - 1; z++) for (let y = 1; y < 5; y++) for (let x = i(x0, 0) + 1; x < i(x1, 0) - 1; x++) { const k = (x + nx * (y + ny * z)) * 4, l = (u[k] * 0.3 + u[k + 1] * 0.59 + u[k + 2] * 0.11) / 255; s += l * l; n++; }
    return n && nz ? (s / n) * grille.max : 1;
  }
  liberer() { for (const t of this.textures.values()) { t.sol.dispose(); t.c.dispose(); t.d.dispose(); } U.uVolC.value = U.uVolD.value = U.uCarteLum.value = null; }
}
