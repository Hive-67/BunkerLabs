// Chaîne de fabrication des modèles 3D du jeu.
//   npm run modeles
// 1. Télécharge les modèles sources (CC0) dans .cache/sources/ s'ils n'y sont pas déjà.
// 2. Repeint les palettes Kenney aux couleurs du vaisseau (bronze sombre, laiton, sarcelle).
// 3. Rassemble tous les accessoires dans un seul fichier, compressé en Meshopt : public/modeles/accessoires.glb
// 4. Prépare le personnage d'Eli (animations utiles seulement) : public/modeles/eli.glb
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { mergeDocuments, prune, dedup, resample, quantize, reorder, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const RACINE = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(RACINE, '.cache/sources');
const SORTIE = path.join(RACINE, 'public/modeles');
const HF = 'https://huggingface.co/datasets';

// Les accessoires choisis, par kit Kenney (tous CC0).
export const ACCESSOIRES = {
  'space-station-kit': ['bed-single', 'bed-single-cover', 'chair', 'chair-armrest-headrest', 'chair-cushion', 'computer', 'computer-screen', 'computer-system', 'computer-wide',
    'container', 'container-flat', 'container-flat-open', 'container-tall', 'container-wide', 'display-wall', 'display-wall-wide', 'pipe', 'pipe-bend', 'pipe-ring', 'pipe-end',
    'table', 'table-display', 'table-display-small', 'table-display-planet', 'table-inset', 'table-large', 'structure-panel', 'wall-detail', 'wall-switch', 'skip', 'skip-rocks', 'rocks', 'rail'],
  'survival-kit': ['barrel', 'barrel-open', 'box', 'box-large', 'box-open', 'box-large-open', 'bottle', 'bottle-large', 'bucket', 'bedroll', 'bedroll-packed', 'metal-panel', 'metal-panel-screws',
    'metal-panel-narrow', 'tool-hammer', 'chest', 'workbench', 'rock-a', 'rock-b', 'rock-c', 'rock-flat', 'rock-sand-a', 'rock-sand-b', 'rock-sand-c', 'resource-stone', 'resource-stone-large'],
  'blaster-kit': ['blaster-a', 'blaster-b', 'blaster-d', 'blaster-g', 'blaster-h', 'blaster-n', 'crate-medium', 'crate-small', 'crate-wide', 'clip-large', 'scope-small', 'grenade-a'],
  'food-kit': ['bowl', 'bowl-soup', 'cup', 'can', 'can-small', 'plate', 'bottle-oil'],
};
const PERSONNAGE = { depot: 'codepawl/quaternius-glb', chemin: 'engine/animatedmen__Smooth_Male_LongSleeve/animatedmen__Smooth_Male_LongSleeve.glb' };
const CLIPS = { Man_Idle: 'repos', Man_Walk: 'marche', Man_Run: 'course', Man_Death: 'chute', Man_Sitting: 'assis', Man_Punch: 'geste' };

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

async function source(depot, chemin) {
  const f = path.join(CACHE, depot.replace('/', '__'), path.basename(chemin));
  if (!fs.existsSync(f)) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    const url = `${HF}/${depot}/resolve/main/${chemin.split('/').map(encodeURIComponent).join('/')}`;
    const r = await fetch(url); if (!r.ok) throw new Error(`Téléchargement impossible (${r.status}) : ${url}`);
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  return f;
}

// ---------- Repeinture des palettes ----------
function rvbVersTsl(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s, l];
}
const melange = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** Pour une couleur d'origine, retourne { couleur, emission, metal, rugosite } dans la charte du vaisseau. */
function repeindre(r, g, b, mode) {
  const [h, , l] = rvbVersTsl(r, g, b);
  const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  if (r + g + b < 12) return { c: [0, 0, 0], e: 0, m: 0.5, ru: 0.6 };
  const metal = () => { const t = Math.pow(l, 1.3); return { c: melange([16, 15, 14], [118, 104, 86], t), e: 0, m: 0.8, ru: 0.54 - t * 0.14 }; };
  if (mode === 'roche') return { c: melange([112, 104, 92], [236, 228, 208], Math.pow(l, 0.9)), e: 0, m: 0, ru: 0.95 };
  if (mode === 'arme') {
    if (h >= 22 && h < 62 && chroma > 0.3) return { c: melange([80, 54, 20], [160, 110, 44], l), e: 0.1, m: 0.7, ru: 0.4 };
    const t = Math.pow(l, 1.5); return { c: melange([10, 10, 11], [84, 82, 80], t), e: 0, m: 0.85, ru: 0.42 };
  }
  if (chroma < 0.25) return metal(); // gris, blancs et bleutés pâles : le métal du vaisseau, bronze sombre
  if (h >= 22 && h < 62) return { c: melange([64, 42, 15], [168, 114, 44], l), e: 0.16, m: 0.7, ru: 0.4 }; // jaunes : laiton
  if (h >= 180 && h < 255) return { c: melange([12, 40, 48], [58, 132, 140], l), e: chroma > 0.3 ? 0.5 : 0.15, m: 0.4, ru: 0.4 }; // bleus francs : veilleuses sarcelle
  if (h < 22 || h >= 330) { // rouges, orangés, tons chair : rouille, toile et cuir
    if (chroma < 0.42 && l > 0.45) return { c: melange([70, 58, 46], [142, 120, 96], l), e: 0, m: 0.05, ru: 0.9 };
    return { c: melange([40, 17, 11], [116, 50, 30], l), e: 0, m: 0.4, ru: 0.62 };
  }
  if (h >= 62 && h < 180) return { c: melange([18, 38, 33], [62, 104, 86], l), e: 0, m: 0.45, ru: 0.6 }; // verts : patine
  return { c: melange([28, 24, 36], [84, 74, 100], l), e: 0, m: 0.5, ru: 0.55 }; // violets
}
async function palettes(image, mode) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, base = Buffer.alloc(n * 4), emis = Buffer.alloc(n * 3), orm = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    const p = repeindre(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], mode);
    base[i * 4] = p.c[0]; base[i * 4 + 1] = p.c[1]; base[i * 4 + 2] = p.c[2]; base[i * 4 + 3] = 255;
    emis[i * 3] = p.c[0] * p.e; emis[i * 3 + 1] = p.c[1] * p.e; emis[i * 3 + 2] = p.c[2] * p.e;
    orm[i * 3] = 255; orm[i * 3 + 1] = Math.round(p.ru * 255); orm[i * 3 + 2] = Math.round(p.m * 255);
  }
  const png = (buf, canaux) => sharp(buf, { raw: { width: info.width, height: info.height, channels: canaux } }).resize(256, 256, { kernel: 'nearest' }).png({ compressionLevel: 9, palette: true }).toBuffer();
  return { base: await png(base, 4), emis: await png(emis, 3), orm: await png(orm, 3) };
}

// ---------- Accessoires ----------
async function accessoires() {
  const cible = new Document();
  cible.createBuffer();
  const scene = cible.createScene('accessoires');
  let total = 0;
  for (const [kit, noms] of Object.entries(ACCESSOIRES)) {
    const materiaux = new Map();
    for (const nom of noms) {
      const mode = /^(rock|resource-stone|rocks$|skip-rocks)/.test(nom) ? 'roche' : kit === 'blaster-kit' && !nom.startsWith('crate') ? 'arme' : 'vaisseau';
      let materiau = materiaux.get(mode);
      const f = await source('codepawl/kenney-glb', `engine/${kit}__${nom}/${kit}__${nom}.glb`);
      const doc = await io.read(f);
      if (!materiau) {
        const tex = doc.getRoot().listTextures()[0];
        const p = await palettes(Buffer.from(tex.getImage()), mode);
        const t = (nomT, img) => cible.createTexture(`${kit}-${mode}-${nomT}`).setImage(img).setMimeType('image/png');
        materiau = cible.createMaterial(`palette-${kit}-${mode}`).setBaseColorTexture(t('base', p.base)).setEmissiveTexture(t('emis', p.emis)).setEmissiveFactor([1, 1, 1])
          .setMetallicRoughnessTexture(t('orm', p.orm)).setMetallicFactor(1).setRoughnessFactor(1);
        for (const info of [materiau.getBaseColorTextureInfo(), materiau.getEmissiveTextureInfo(), materiau.getMetallicRoughnessTextureInfo()]) { info.setMinFilter(9729).setMagFilter(9729); }
        materiaux.set(mode, materiau);
      }
      // On regroupe les nœuds du modèle sous un nœud nommé « kit/nom ».
      const racines = doc.getRoot().listScenes()[0].listChildren();
      const map = mergeDocuments(cible, doc);
      const parent = cible.createNode(`${kit}/${nom}`);
      for (const r of racines) { const n = map.get(r); n.getParentNode?.(); parent.addChild(n); }
      parent.traverse((n) => { const m = n.getMesh(); if (m) for (const prim of m.listPrimitives()) prim.setMaterial(materiau); });
      scene.addChild(parent);
      total++;
    }
  }
  // Les scènes copiées par la fusion ne servent plus.
  for (const s of cible.getRoot().listScenes()) if (s !== scene) s.dispose();
  cible.getRoot().setDefaultScene(scene);
  for (const a of cible.getRoot().listAnimations()) a.dispose();
  await cible.transform(unpartition(), prune(), dedup(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeTexcoord: 12 }));
  cible.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const sortie = path.join(SORTIE, 'accessoires.glb');
  await io.write(sortie, cible);
  console.log(`accessoires.glb : ${total} modèles, ${(fs.statSync(sortie).size / 1024).toFixed(0)} ko`);
}

// ---------- Personnage ----------
async function personnage() {
  const doc = await io.read(await source(PERSONNAGE.depot, PERSONNAGE.chemin));
  for (const a of doc.getRoot().listAnimations()) { if (CLIPS[a.getName()]) a.setName(CLIPS[a.getName()]); else a.dispose(); }
  await doc.transform(prune(), dedup(), resample({ tolerance: 0.0005 }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const sortie = path.join(SORTIE, 'eli.glb');
  await io.write(sortie, doc);
  console.log(`eli.glb : ${doc.getRoot().listAnimations().map((a) => a.getName()).join(', ')} · ${(fs.statSync(sortie).size / 1024).toFixed(0)} ko`);
}

fs.mkdirSync(SORTIE, { recursive: true });
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
await accessoires();
await personnage();
