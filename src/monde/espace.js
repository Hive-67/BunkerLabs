// L'espace : la galaxie inconnue (ciel calculé une fois dans un cube) et le Destinée vu de l'extérieur.
// Tout est généré par le jeu : design original, aucun modèle externe.
import * as THREE from 'three';
import { alea } from '../noyau/outils.js';

const CIEL_FRAG = /* glsl */`
  precision highp float;
  varying vec3 vDir;
  uniform vec3 uCentre, uAxeX, uAxeY; uniform float uIncl, uTaille, uForce;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float h31(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ s += a * n2(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm3(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n3(p); p = p * 2.02 + 31.7; a *= 0.5; } return s; }
  vec3 etoiles(vec3 d, float ech, float seuil, float taille){
    vec3 p = d * ech; vec3 id = floor(p); vec3 f = fract(p) - 0.5;
    float h = h31(id); if (h < seuil) return vec3(0.0);
    vec3 dec = (vec3(h31(id + 1.7), h31(id + 5.3), h31(id + 9.1)) - 0.5) * 0.6;
    float r = length(f - dec);
    float e = smoothstep(taille, 0.0, r) * (0.4 + 0.6 * h31(id + 3.3));
    float t = h31(id + 7.7);
    vec3 col = mix(vec3(1.0, 0.82, 0.62), vec3(0.7, 0.86, 1.0), t);
    return col * e * e * 2.2;
  }
  void main(){
    vec3 d = normalize(vDir);
    vec3 c = vec3(0.0);
    // Fond : voile de gaz très sombre, sarcelle et ambre.
    float g1 = fbm3(d * 3.1 + 3.0), g2 = fbm3(d * 5.3 - 7.0 + g1 * 1.5);
    c += vec3(0.006, 0.020, 0.028) * smoothstep(0.38, 0.85, g1) * (0.6 + g2);
    c += vec3(0.030, 0.014, 0.005) * smoothstep(0.52, 0.9, g2) * (0.5 + g1);
    // Étoiles sur trois échelles.
    c += etoiles(d, 60.0, 0.86, 0.22) * 0.9;
    c += etoiles(d, 130.0, 0.90, 0.25) * 0.55;
    c += etoiles(d, 260.0, 0.93, 0.3) * 0.3;
    // La galaxie spirale, vue de trois quarts.
    float devant = dot(d, uCentre);
    if (devant > 0.05) {
      vec2 q = vec2(dot(d, uAxeX), dot(d, uAxeY)) / devant;
      q.y /= uIncl; q /= uTaille;
      float r = length(q), th = atan(q.y, q.x);
      float tourb = fbm(q * 3.0 + 11.0);
      float bras = cos(2.0 * th - 5.2 * log(r + 0.04) + tourb * 1.6);
      float bras2 = cos(4.0 * th - 9.5 * log(r + 0.05) + 1.3 + tourb * 2.0);
      float disque = exp(-r * 2.6) * smoothstep(1.25, 0.2, r);
      float densite = disque * (0.22 + 0.78 * pow(0.5 + 0.5 * bras, 2.2) + 0.18 * pow(0.5 + 0.5 * bras2, 3.0));
      float grain = fbm(q * 14.0 + tourb * 2.0);
      float poussiere = smoothstep(0.42, 0.75, fbm(q * 7.0 - 5.0 + bras * 0.6));
      densite *= 0.55 + 0.9 * grain;
      densite *= 1.0 - 0.72 * poussiere * smoothstep(0.05, 0.4, r);
      vec3 colBras = mix(vec3(0.16, 0.66, 0.85), vec3(0.45, 0.6, 1.0), grain);
      vec3 colCoeur = vec3(1.0, 0.74, 0.42);
      vec3 col = mix(colBras, colCoeur, exp(-r * 5.5));
      c += col * densite * 1.25 * uForce;
      c += colCoeur * exp(-r * r * 90.0) * 1.2 * uForce;
      c += colCoeur * exp(-r * 9.0) * 0.3 * uForce;
      // Pouponnières d'étoiles : petites taches roses le long des bras.
      float hii = smoothstep(0.80, 0.97, n2(vec2(q.x, q.y * 0.42) * 120.0)) * pow(0.5 + 0.5 * bras, 4.0) * disque;
      c += vec3(1.0, 0.36, 0.5) * hii * 0.5 * uForce;
      // Halo d'étoiles serrées du disque.
      c += etoiles(d, 420.0, 0.72, 0.35) * disque * 1.6;
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

/**
 * Calcule le ciel une seule fois dans un cube, puis le sert comme simple texture : presque gratuit ensuite.
 * @returns {THREE.CubeTexture}
 */
export function fabriquerCiel(rendu, { taille = 1024, centre = new THREE.Vector3(-0.35, 0.18, -1), inclinaison = 0.42, etendue = 0.85, force = 1 } = {}) {
  const c = centre.clone().normalize();
  const ax = new THREE.Vector3().crossVectors(new THREE.Vector3(0.25, 1, 0).normalize(), c).normalize();
  const ay = new THREE.Vector3().crossVectors(c, ax).normalize();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uCentre: { value: c }, uAxeX: { value: ax }, uAxeY: { value: ay }, uIncl: { value: inclinaison }, uTaille: { value: etendue }, uForce: { value: force } },
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: CIEL_FRAG,
  });
  const scene = new THREE.Scene();
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat);
  scene.add(sphere);
  const cible = new THREE.WebGLCubeRenderTarget(taille, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(0.1, 100, cible);
  const tm = rendu.toneMapping; rendu.toneMapping = THREE.NoToneMapping;
  cam.update(rendu, scene);
  rendu.toneMapping = tm;
  sphere.geometry.dispose(); mat.dispose();
  cible.texture.userData.centre = c;
  return cible.texture;
}

/** Quelques étoiles brillantes qui scintillent par-dessus le ciel calculé. */
export function etoilesVives(nb = 260, rayon = 400) {
  const R = alea(42), pos = new Float32Array(nb * 3), param = new Float32Array(nb * 3);
  for (let i = 0; i < nb; i++) {
    const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(a) * s * rayon, u * rayon, Math.sin(a) * s * rayon], i * 3);
    param.set([R(), 0.6 + R() * 1.6, R()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aParam', new THREE.BufferAttribute(param, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTemps: { value: 0 }, uTaille: { value: 3 } },
    vertexShader: /* glsl */`attribute vec3 aParam; uniform float uTemps, uTaille; varying vec3 vP;
      void main(){ vP = aParam; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = uTaille * aParam.y * (0.75 + 0.25 * sin(uTemps * (1.0 + aParam.x * 3.0) + aParam.z * 40.0)); }`,
    fragmentShader: /* glsl */`varying vec3 vP; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q);
      float a = smoothstep(0.5, 0.0, r); a = a * a + 0.5 * smoothstep(0.06, 0.0, abs(q.x)) * smoothstep(0.5, 0.0, abs(q.y)) + 0.5 * smoothstep(0.06, 0.0, abs(q.y)) * smoothstep(0.5, 0.0, abs(q.x));
      vec3 c = mix(vec3(1.0, 0.85, 0.65), vec3(0.75, 0.9, 1.0), vP.z); gl_FragColor = vec4(c * a * 1.6, a); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = -1;
  return p;
}

function textureCoque(R) {
  const t = 1024, cv = document.createElement('canvas'); cv.width = cv.height = t;
  const x = cv.getContext('2d');
  x.fillStyle = '#3a3630'; x.fillRect(0, 0, t, t);
  // Plaques de coque irrégulières.
  for (let i = 0; i < 900; i++) {
    const w = 12 + R() * 90, h = 8 + R() * 50, px = R() * t, py = R() * t, v = 40 + R() * 40;
    x.fillStyle = `rgba(${v + 14},${v + 8},${v},${0.35 + R() * 0.4})`; x.fillRect(px, py, w, h);
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1; x.strokeRect(px + 0.5, py + 0.5, w, h);
  }
  // Usure : traînées sombres.
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.12})`; x.fillRect(R() * t, R() * t, 2 + R() * 5, 30 + R() * 160); }
  const carte = new THREE.CanvasTexture(cv); carte.colorSpace = THREE.SRGBColorSpace; carte.wrapS = carte.wrapT = THREE.RepeatWrapping; carte.anisotropy = 4;
  // Hublots : petites lumières chaudes, la plupart éteintes après cent ans.
  const ce = document.createElement('canvas'); ce.width = ce.height = t; const e = ce.getContext('2d');
  e.fillStyle = '#000'; e.fillRect(0, 0, t, t);
  for (let rangee = 0; rangee < 70; rangee++) {
    const py = R() * t, px0 = R() * t, n = 4 + Math.floor(R() * 26), pas = 7 + R() * 5;
    for (let k = 0; k < n; k++) { if (R() < 0.62) continue; const a = 0.25 + R() * 0.75; e.fillStyle = R() < 0.85 ? `rgba(255,${170 + R() * 50},${90 + R() * 50},${a})` : `rgba(140,230,240,${a})`; e.fillRect((px0 + k * pas) % t, py, 3, 2); }
  }
  const emis = new THREE.CanvasTexture(ce); emis.colorSpace = THREE.SRGBColorSpace; emis.wrapS = emis.wrapT = THREE.RepeatWrapping;
  return { carte, emis };
}

function etage(points, epaisseur, biseau) {
  const s = new THREE.Shape(); s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: epaisseur, bevelEnabled: true, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 2, steps: 1 });
  g.rotateX(-Math.PI / 2); // la forme est dessinée vue de dessus ; l'épaisseur devient la hauteur
  return g;
}
function uvPlan(g, ech) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * ech; uv[i * 2 + 1] = (p.getZ(i) + p.getY(i) * 0.7) * ech; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
const miroir = (pts) => [...pts, ...pts.slice().reverse().map(([x, y]) => [-x, y]).filter(([x]) => x !== 0)];

/**
 * Le Destinée vu de l'extérieur : une longue flèche plate à étages, sombre et usée.
 * Longueur environ 12 unités, nez vers -Z.
 */
export function creerDestinee() {
  const R = alea(1947), groupe = new THREE.Group(); groupe.name = 'destinee';
  const { carte, emis } = textureCoque(R);
  const coque = new THREE.MeshStandardMaterial({ map: carte, emissiveMap: emis, emissive: 0xffffff, emissiveIntensity: 2.4, color: 0x8a8378, metalness: 0.75, roughness: 0.5 });
  const sombre = new THREE.MeshStandardMaterial({ color: 0x1b1a18, metalness: 0.8, roughness: 0.6 });
  const ajouter = (g, mat, y = 0) => { uvPlan(g, 0.21); const m = new THREE.Mesh(g, mat); m.position.y = y; groupe.add(m); return m; };
  // Vue de dessus (x, z) : demi-contour droit, complété par symétrie.
  const bas = miroir([[0, -6.2], [0.28, -5.6], [0.62, -3.4], [1.05, -1.2], [1.7, 0.6], [3.0, 2.6], [3.25, 3.5], [2.2, 3.3], [1.45, 3.9], [0.7, 3.55], [0, 3.8]]);
  const milieu = miroir([[0, -5.3], [0.22, -4.7], [0.46, -2.8], [0.78, -0.9], [1.25, 0.7], [2.1, 2.3], [2.2, 2.9], [1.3, 2.9], [0.8, 3.2], [0, 3.1]]);
  const haut = miroir([[0, -3.9], [0.17, -3.4], [0.34, -1.6], [0.5, 0.2], [0.72, 1.6], [0.62, 2.5], [0, 2.7]]);
  const toZ = (pts) => pts.map(([x, z]) => [x, -z]); // Shape : y vers le haut ; après rotation, y devient -z
  ajouter(etage(toZ(bas), 0.16, 0.05), coque, -0.08);
  ajouter(etage(toZ(milieu), 0.15, 0.04), coque, 0.13);
  ajouter(etage(toZ(haut), 0.14, 0.04), coque, 0.32);
  // Ventre : une quille sombre.
  ajouter(etage(toZ(miroir([[0, -4.6], [0.3, -3.0], [0.55, 0.5], [0.4, 2.8], [0, 3.0]])), 0.16, 0.05), sombre, -0.3);
  // Dôme arrière et arête centrale.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), coque); dome.scale.y = 0.5; dome.position.set(0, 0.5, 1.9); uvPlan(dome.geometry, 0.3); groupe.add(dome);
  const anneauDome = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.018, 6, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.62, 0.25).multiplyScalar(2.2) }));
  anneauDome.rotation.x = Math.PI / 2; anneauDome.position.set(0, 0.52, 1.9); groupe.add(anneauDome);
  for (let i = 0; i < 9; i++) {
    const l = 0.09 + R() * 0.12, b = new THREE.Mesh(new THREE.BoxGeometry(l, 0.07 + R() * 0.08, 0.25 + R() * 0.5), coque);
    b.position.set((R() - 0.5) * 0.3, 0.5, -3.2 + i * 0.55 + R() * 0.2); uvPlan(b.geometry, 0.4); groupe.add(b);
  }
  // Petits reliefs sur les ailes.
  for (let i = 0; i < 46; i++) {
    const z = -1 + R() * 4.2, lim = Math.max(0.4, (z + 2.2) * 0.5), x = (R() * 2 - 1) * lim;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.08 + R() * 0.3, 0.04 + R() * 0.06, 0.08 + R() * 0.4), R() < 0.3 ? sombre : coque);
    b.position.set(x, 0.3 + (Math.abs(x) < 0.7 ? 0.17 : 0), z); uvPlan(b.geometry, 0.5); groupe.add(b);
  }
  // Moteurs : une rangée de lueurs à l'arrière, faibles (l'énergie manque).
  const lueur = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.55, 0.22).multiplyScalar(3.2) });
  const moteurs = new THREE.Group(); moteurs.name = 'moteurs';
  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), lueur);
    m.position.set(i * 0.42, 0.06, 3.32 + (Math.abs(i) > 3 ? 0.2 : Math.abs(i) > 1 ? 0.5 : 0.25) - Math.abs(i) * 0.02); moteurs.add(m);
  }
  groupe.add(moteurs);
  groupe.userData.materiaux = { coque, sombre, lueur };
  return groupe;
}

/** Des plaques de coque sur trois échelles : teinte, joints creusés, rugosité. Rien à charger. */
function plaques(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ, vNq;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position; vNq = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vQ, vNq; float hq(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec2 plaque(vec2 p, float e, float l){ p *= e; float r = floor(p.y); p.x = p.x / l + hq(vec2(r, e)) * 7.0; vec2 c = floor(p), f = fract(p), w = fwidth(p) * 1.2; vec2 b = smoothstep(vec2(0.0), w + 0.035, f) * smoothstep(vec2(0.0), w + 0.035, 1.0 - f); return vec2(hq(c + e), mix(1.0, b.x * b.y, clamp(1.4 - max(w.x, w.y) * 2.0, 0.0, 1.0))); }
      vec3 qCoque;`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 a = abs(vNq); vec2 q = a.y > max(a.x, a.z) ? vQ.xz : a.x > a.z ? vQ.zy : vQ.xy; vec2 g = plaque(q, 2.6, 2.4), n = plaque(q + 3.1, 8.0, 1.7), k = plaque(q.yx + 1.7, 21.0, 2.6);
        float t = 0.62 + 0.34 * g.x + 0.3 * (n.x - 0.5) + 0.16 * (k.x - 0.5); float trace = 0.82 + 0.18 * sin(q.x * 31.0 + hq(floor(q * 9.0)) * 6.0); qCoque = vec3(t, g.y * mix(0.6, 1.0, n.y) * mix(0.8, 1.0, k.y), n.x);
        diffuseColor.rgb *= t * trace * mix(0.32, 1.0, g.y) * mix(0.5, 1.0, n.y) * mix(0.74, 1.0, k.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 0.98, 0.78), step(0.72, n.x) * 0.6); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (qCoque.z - 0.5) * 0.36 + (1.0 - qCoque.y) * 0.3, 0.12, 1.0);');
  };
  m.customProgramCacheKey = () => 'coque-plaques'; return m;
}

/** Remplace la silhouette simple par le modèle détaillé (public/modeles/destinee.glb) dès qu'il est arrivé. S'il ne vient pas, la silhouette reste. */
export async function detaillerDestinee(groupe, ressources) {
  let g; try { g = await ressources.gltf('modeles/destinee.glb'); } catch { return; }
  const { lueur } = groupe.userData.materiaux, uni = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const mats = { coque: plaques(uni(0x767a80, 0.78, 0.42)), sombre: plaques(uni(0x2b2a29, 0.7, 0.55)), laiton: uni(0x9a7038, 0.85, 0.35), hublot: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.68, 0.36).multiplyScalar(1.7) }), lueur, moteur: lueur };
  const modele = g.scene.clone(true); modele.rotation.y = Math.PI;
  modele.traverse((o) => { if (o.isMesh) o.material = mats[o.material.name] || mats.coque; });
  groupe.traverse((o) => o.geometry?.dispose()); groupe.clear(); groupe.add(modele);
}
