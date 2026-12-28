// Les objets modélisés dans Blender (public/modeles/kit.glb).
// Chaque objet devient une seule géométrie : la matière (métal, rugosité, lumière) est écrite dans ses sommets,
// donc un objet = un seul appel de dessin. Les morceaux qui changent en jeu (écrans, voyants, verre) restent à part.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// couleur, métal, rugosité, lumière propre
const TABLE = {
  metal: ['#6c6a66', 0.85, 0.46, 0], clair: ['#908b82', 0.85, 0.4, 0], fonce: ['#2a2b2d', 0.75, 0.55, 0], laiton: ['#9a7343', 0.95, 0.32, 0], cuivre: ['#8c5a40', 0.95, 0.38, 0], cable: ['#1c1c1d', 0, 0.75, 0],
  ambre: ['#ffb060', 0, 0.5, 1.35], sarcelle: ['#6fe3e1', 0, 0.5, 1.6], rouge: ['#c03524', 0.3, 0.5, 0.15], tissu: ['#7d705f', 0, 0.95, 0], tissu2: ['#4c5c64', 0, 0.95, 0], cuir: ['#6b4530', 0, 0.7, 0], papier: ['#cfc2a6', 0, 0.9, 0],
  terre: ['#2a1d12', 0, 1, 0], roche: ['#ffffff', 0, 0.95, 0], stase: ['#5fb8ff', 0, 0.5, 1.6], corps: ['#0a1820', 0, 1, 0],
  acier: ['#4a5058', 0.9, 0.42, 0], acier_clair: ['#7f8993', 0.92, 0.34, 0], glace: ['#bfe0ff', 0, 0.5, 1.7], // la porte et les grandes structures : un acier froid
};
const A_PART = new Set(['ecran', 'verre', 'niveau', 'four', 'feu', 'corps']);
const A_PART_ICI = { montant: ['sarcelle'], linteau: ['sarcelle'], caisson: ['stase'], kino: ['sarcelle'], colonne: ['ambre'], galerie: ['ambre'], voute: ['ambre'], pylone: ['glace'], verriere: ['glace'] };
const LUMINEUX = new Set(['ambre', 'sarcelle', 'stase', 'rouge', 'glace']);

/** Lit un maillage compressé et le remet en nombres simples, avec sa matière dans les sommets. */
function lire(mesh, nom, simple) {
  const s = mesh.geometry, n = s.attributes.position.count, g = new THREE.BufferGeometry(), v = new THREE.Vector3(), mn = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), a = s.attributes;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(a.position, i).applyMatrix4(mesh.matrixWorld).toArray(pos, i * 3); v.fromBufferAttribute(a.normal, i).applyMatrix3(mn).normalize().toArray(nor, i * 3);
    if (nom === 'ecran') { uv[i * 2] = a.uv.getX(i); uv[i * 2 + 1] = 1 - a.uv.getY(i); } else { uv[i * 2] = (a.uv.getX(i) - 0.5) * 8; uv[i * 2 + 1] = (a.uv.getY(i) - 0.5) * 8; } // la patine fait 2 m
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(s.index.array) : new Uint16Array(s.index.array), 1));
  if (!simple) {
    const [hex, metal, rug, lum] = TABLE[nom] || TABLE.metal, c = new THREE.Color(hex), col = new Float32Array(n * 3), mat = new Float32Array(n * 3), k = LUMINEUX.has(nom) ? 1 : 1.15;
    for (let i = 0; i < n; i++) { const o = a.color ? a.color.getX(i) * k : 1; col[i * 3] = c.r * o; col[i * 3 + 1] = c.g * o; col[i * 3 + 2] = c.b * o; mat[i * 3] = metal; mat[i * 3 + 1] = rug; mat[i * 3 + 2] = lum; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 3));
  }
  return g;
}

/** Range le kit : nom → { geo, parts: { matière: géométrie }, taille }. */
export function preparerKit(gltf) {
  const kit = new Map(); gltf.scene.updateMatrixWorld(true);
  for (const noeud of gltf.scene.children) {
    const nom = noeud.userData.name || noeud.name, fixes = [], parts = {};
    noeud.traverse((o) => { if (!o.isMesh) return; const m = o.material.name; if (A_PART.has(m) || A_PART_ICI[nom]?.includes(m)) parts[m] = lire(o, m, true); else fixes.push(lire(o, m, false)); });
    const geo = fixes.length > 1 ? mergeGeometries(fixes) : fixes[0] || null, b = new THREE.Box3();
    for (const g of [geo, ...Object.values(parts)]) if (g) { g.computeBoundingBox(); g.computeBoundingSphere(); b.union(g.boundingBox); g.userData.partage = true; }
    kit.set(nom, { geo, parts, taille: b.getSize(new THREE.Vector3()) });
  }
  return kit;
}
