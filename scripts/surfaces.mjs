// Compresse en KTX2 les textures du sol et des murs rendues par Blender (scripts/blender/surfaces.py).
//   node scripts/surfaces.mjs <dossier des images> [sol|mur|usure ...]
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { encodeToKTX2 } from 'ktx2-encoder';
const SORTIE = path.resolve(import.meta.dirname, '../public/textures'), [dossier, ...noms] = process.argv.slice(2);
const decodeur = async (b) => { const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
const OPTIONS = { couleur: { isPerceptual: true, isSetKTX2SRGBTransferFunc: true, qualityLevel: 190 }, normale: { isNormalMap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false, qualityLevel: 220 }, orm: { isPerceptual: false, isSetKTX2SRGBTransferFunc: false, qualityLevel: 150 } };
await Promise.all((noms.length ? noms : ['sol', 'mur']).flatMap((nom) => Object.entries(OPTIONS).map(async ([s, o]) => {
  const src = path.join(dossier, `${nom}-${s}.png`); if (!fs.existsSync(src)) return; const { width } = await sharp(src).metadata();
  // Le mur fait 4 m sur 3,2 m : on l'étire dans un carré, les coordonnées de texture s'en chargent.
  const png = await sharp(src).resize(width, width, { fit: 'fill' }).removeAlpha().png().toBuffer(), k = await encodeToKTX2(new Uint8Array(png), { isUASTC: false, generateMipmap: true, compressionLevel: 2, enableDebug: false, imageDecoder: decodeur, ...o });
  fs.writeFileSync(path.join(SORTIE, `${nom}-${s}.ktx2`), k); console.log(`${nom}-${s} : ${width} px, ${(k.length / 1024).toFixed(0)} ko`);
})));
