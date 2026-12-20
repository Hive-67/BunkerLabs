// Les matières du vaisseau, et deux astuces de rendu branchées dedans :
//  - la coupe des murs façon Sims : devant le personnage, les murs sont tranchés à mi-hauteur ;
//  - l'éclairage précalculé : une carte de lumière dessinée une fois, lue par le sol, les murs et les objets.
import * as THREE from 'three';

/** Uniformes partagés par toutes les matières du vaisseau. */
export const U = {
  uCoupeCentre: { value: new THREE.Vector2() }, uCoupeDir: { value: new THREE.Vector2(0, -1) },
  uCoupeBas: { value: 1.05 }, uCoupeHaut: { value: 3.4 }, uCoupeActif: { value: 1 },
  uCarteLum: { value: null }, uCarteRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uCarteForce: { value: 1 },
};

/**
 * Branche la coupe des murs et/ou la carte de lumière dans une matière standard.
 * @param {THREE.Material} mat
 * @param {{coupe?: boolean, carte?: boolean, bouchon?: boolean}} options
 */
export function brancher(mat, { coupe = false, carte = true, bouchon = false } = {}) {
  if (bouchon) mat.side = THREE.DoubleSide;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPosM;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 pm = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          pm = instanceMatrix * pm;
        #endif
          vPosM = (modelMatrix * pm).xyz; }`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPosM;
      uniform vec2 uCoupeCentre, uCoupeDir; uniform float uCoupeBas, uCoupeHaut, uCoupeActif, uCarteForce;
      uniform sampler2D uCarteLum; uniform vec4 uCarteRect;`);
    if (coupe) f = f.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float dC = dot(vPosM.xz - uCoupeCentre, uCoupeDir);
        float sC = smoothstep(-1.6, 0.9, dC); float hC = mix(uCoupeBas, uCoupeHaut, sC) + step(0.999, sC) * 100.0;
        if (uCoupeActif > 0.5 && vPosM.y > hC) discard; }`);
    if (carte) f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 cL = texture2D(uCarteLum, (vPosM.xz - uCarteRect.xy) * uCarteRect.zw).rgb;
        float hL = 1.0 - 0.5 * smoothstep(0.3, 3.4, vPosM.y);
        reflectedLight.indirectDiffuse += cL * uCarteForce * hL * (material.diffuseColor + material.specularColor * 0.6); }`);
    if (bouchon) f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if (!gl_FrontFacing) gl_FragColor = vec4(0.010, 0.009, 0.008, 1.0);`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `vaisseau-${coupe ? 1 : 0}${carte ? 1 : 0}${bouchon ? 1 : 0}`;
  return mat;
}

/** Les matières principales, à partir des textures chargées. */
export function creerMatieres({ sol, mur }) {
  const std = (t, extra = {}) => new THREE.MeshStandardMaterial({ map: t.couleur, normalMap: t.normale, roughnessMap: t.orm, metalnessMap: t.orm, aoMap: t.orm, metalness: 1, roughness: 1, envMapIntensity: 0.8, ...extra });
  const m = {
    sol: brancher(std(sol, { normalScale: new THREE.Vector2(1.1, 1.1) })),
    mur: brancher(std(mur, { normalScale: new THREE.Vector2(1.2, 1.2) }), { coupe: true, bouchon: true }),
    // Métal uni du vaisseau, pour tout ce qui est fabriqué par le jeu (cadres, pilastres, socles).
    metal: brancher(new THREE.MeshStandardMaterial({ color: 0x6a5c4c, metalness: 0.72, roughness: 0.5, envMapIntensity: 0.9 })),
    metalCoupe: brancher(new THREE.MeshStandardMaterial({ color: 0x6a5c4c, metalness: 0.72, roughness: 0.5, envMapIntensity: 0.9 }), { coupe: true, bouchon: true }),
    sombre: brancher(new THREE.MeshStandardMaterial({ color: 0x151412, metalness: 0.7, roughness: 0.6 })),
    sombreCoupe: brancher(new THREE.MeshStandardMaterial({ color: 0x151412, metalness: 0.7, roughness: 0.6 }), { coupe: true, bouchon: true }),
    laiton: brancher(new THREE.MeshStandardMaterial({ color: 0x8a6430, metalness: 0.9, roughness: 0.36, envMapIntensity: 1.1 })),
    laitonCoupe: brancher(new THREE.MeshStandardMaterial({ color: 0x8a6430, metalness: 0.9, roughness: 0.36, envMapIntensity: 1.1 }), { coupe: true, bouchon: true }),
    porte: brancher(std(mur, { color: 0xb8a890 }), { coupe: true, bouchon: true }),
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
 * La carte de lumière : un dessin vu de dessus de tout le vaisseau, où chaque lampe laisse une tache de couleur.
 * Dessinée une fois (et redessinée quand le courant revient), elle remplace des dizaines de lumières en temps réel.
 */
export class CarteLumiere {
  constructor(limites, pxParMetre = 7) {
    const [x0, z0, x1, z1] = limites; this.x0 = x0; this.z0 = z0; this.l = x1 - x0; this.h = z1 - z0; this.k = pxParMetre;
    this.cv = document.createElement('canvas'); this.cv.width = Math.ceil(this.l * pxParMetre); this.cv.height = Math.ceil(this.h * pxParMetre);
    this.ctx = this.cv.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.cv); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.flipY = false;
    this.texture.minFilter = THREE.LinearFilter; this.texture.generateMipmaps = false;
    U.uCarteLum.value = this.texture; U.uCarteRect.value.set(x0, z0, 1 / this.l, 1 / this.h);
  }
  /**
   * @param pieces [{rect:[x0,z0,x1,z1], fond:'#rrggbb'}]
   * @param lampes [{x, z, rayon, couleur:'#rrggbb', force:0..1, piece: rect}]
   */
  dessiner(pieces, lampes) {
    const c = this.ctx, k = this.k, X = (x) => (x - this.x0) * k, Z = (z) => (z - this.z0) * k;
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, this.cv.width, this.cv.height);
    for (const p of pieces) {
      const [a, b, d, e] = p.rect; c.save(); c.beginPath(); c.rect(X(a), Z(b), (d - a) * k, (e - b) * k); c.clip();
      c.globalCompositeOperation = 'source-over'; c.fillStyle = p.fond || '#05070a'; c.fillRect(X(a), Z(b), (d - a) * k, (e - b) * k);
      c.globalCompositeOperation = 'lighter';
      for (const l of lampes) {
        if (l.piece !== p.rect || l.force <= 0) continue;
        const g = c.createRadialGradient(X(l.x), Z(l.z), 0, X(l.x), Z(l.z), l.rayon * k);
        const col = new THREE.Color(l.couleur), f = l.force, rgb = (m) => `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},${m})`;
        g.addColorStop(0, rgb(f)); g.addColorStop(0.35, rgb(f * 0.5)); g.addColorStop(1, rgb(0));
        c.fillStyle = g; c.fillRect(X(a), Z(b), (d - a) * k, (e - b) * k);
      }
      // Occlusion le long des murs : le pied des murs est plus sombre.
      c.globalCompositeOperation = 'multiply';
      const om = 1.3 * k;
      for (const [gx0, gz0, gx1, gz1, rx, rz, rw, rh] of [
        [X(a), 0, X(a) + om, 0, X(a), Z(b), om, (e - b) * k], [X(d), 0, X(d) - om, 0, X(d) - om, Z(b), om, (e - b) * k],
        [0, Z(b), 0, Z(b) + om, X(a), Z(b), (d - a) * k, om], [0, Z(e), 0, Z(e) - om, X(a), Z(e) - om, (d - a) * k, om]]) {
        const g = c.createLinearGradient(gx0, gz0, gx1, gz1); g.addColorStop(0, '#555'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.fillRect(rx, rz, rw, rh);
      }
      c.restore();
    }
    this.texture.needsUpdate = true;
  }
  liberer() { this.texture.dispose(); }
}
