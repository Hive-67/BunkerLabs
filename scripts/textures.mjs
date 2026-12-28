// Fabrique les textures de la planète (sable, pierre, roche), puis les compresse en KTX2. Le sol et les murs viennent de Blender : scripts/blender/surfaces.py.
//   npm run textures
// Tout est calculé ici : aucun fichier externe, aucune licence à gérer. Chaque texture se répète sans couture.
// Sortie : public/textures/<nom>-couleur.ktx2, -normale.ktx2, -orm.ktx2 (R = occlusion, V = rugosité, B = métal).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { encodeToKTX2 } from 'ktx2-encoder';

const RACINE = path.resolve(import.meta.dirname, '..');
const SORTIE = path.join(RACINE, 'public/textures');
const APERCUS = path.join(RACINE, '.cache/apercus');

// ---------- Bruits qui se répètent ----------
const fract = (x) => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;
const sat = (x) => Math.min(1, Math.max(0, x));
const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function h2(x, y, g) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(g, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** Bruit de valeur périodique : u, v dans [0,1), `cases` cellules par côté. */
function bruit(u, v, cases, g = 0) {
  const x = u * cases, y = v * cases, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), m = (n) => ((n % cases) + cases) % cases;
  const a = h2(m(xi), m(yi), g), b = h2(m(xi + 1), m(yi), g), c = h2(m(xi), m(yi + 1), g), d = h2(m(xi + 1), m(yi + 1), g);
  return mix(mix(a, b, sx), mix(c, d, sx), sy);
}
function fbm(u, v, cases, oct, g = 0) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * bruit(u, v, cases << i, g + i * 31); n += a; a *= 0.5; } return s / n; }
const melC = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ---------- Les matières : pour chaque point (u, v), hauteur, couleur, rugosité, métal ----------
const MATIERES = {
  // Sable du désert : 4 m × 4 m, rides du vent. Couleur claire et neutre : le jeu la teinte (doré, ou blanc pour le calcaire).
  sable: { taille: 1024, relief: 3.2, f(u, v) {
    const warp = fbm(u, v, 3, 4, 2) * 0.9, r = fract(v * 22 + warp * 6 + Math.sin(u * Math.PI * 2 * 2 + warp * 3) * 0.35);
    const ride = r < 0.72 ? ss(0, 0.72, r) : 1 - ss(0.72, 1.0, r); // pente douce au vent, pente raide sous le vent
    const grain = bruit(u, v, 512, 7), moy = fbm(u, v, 12, 4, 3);
    const h = 0.25 + ride * 0.5 * (0.6 + 0.4 * fbm(u, v, 5, 3, 4)) + moy * 0.2 + (grain - 0.5) * 0.06;
    let c = melC([196, 180, 152], [236, 222, 196], sat(ride * 0.6 + moy * 0.5)); c = melC(c, [150, 134, 108], (1 - ride) * 0.25 + (grain < 0.12 ? 0.35 : 0));
    return { h, c, ru: 0.92 - (grain > 0.93 ? 0.4 : 0), me: 0, ao: sat(0.75 + ride * 0.25) };
  } },
  // Pierre taillée de la plateforme de la porte : 2 m × 2 m, gros blocs usés.
  pierre: { taille: 512, relief: 5, f(u, v) {
    const rang = Math.floor(v * 4), dec = (rang % 2) * 0.5, bx = fract(u * 2 + dec), by = fract(v * 4), e = Math.min(bx * 0.5, (1 - bx) * 0.5, by * 0.25, (1 - by) * 0.25) * 2;
    const usure = fbm(u, v, 10, 4, 5), joint = 1 - ss(0.004 + usure * 0.012, 0.022 + usure * 0.02, e), fissure = ss(0.03, 0.0, Math.abs(fbm(u, v, 5, 4, 77) - 0.5)) * ss(0.4, 0.7, fbm(u, v, 3, 2, 99));
    const h = 0.7 * (1 - joint) + (usure - 0.5) * 0.25 - fissure * 0.2, t = fbm(u, v, 6, 5, 13);
    let c = melC([112, 104, 92], [168, 156, 136], t); c = melC(c, [58, 52, 46], sat(joint * 0.85 + fissure * 0.6)); c = melC(c, [190, 172, 140], ss(0.6, 0.9, fbm(u, v, 14, 3, 31)) * 0.35);
    return { h, c, ru: 0.9, me: 0, ao: sat(1 - joint * 0.7 - fissure * 0.4) };
  } },
  // Roche naturelle des taches blanches et des mesas : 2 m × 2 m, grain, petits trous et fines fissures. Pas de joints : rien n'est taillé.
  roche: { taille: 512, relief: 4.5, f(u, v) {
    const gros = fbm(u, v, 4, 5, 41), fin = fbm(u, v, 24, 4, 57), trou = ss(0.66, 0.8, bruit(u, v, 46, 63)) * ss(0.45, 0.6, fbm(u, v, 5, 2, 71));
    const veine = Math.abs(fbm(u, v, 4, 5, 83) - 0.5), fissure = ss(0.012, 0.002, veine) * ss(0.42, 0.6, fbm(u, v, 3, 2, 97)), lit = fbm(u, v, 2, 3, 29);
    const h = gros * 0.55 + fin * 0.28 - trou * 0.16 - fissure * 0.2;
    let c = melC([124, 116, 104], [170, 160, 142], sat(gros * 1.3 - 0.15)); c = melC(c, [184, 166, 134], ss(0.5, 0.75, lit) * 0.4); c = melC(c, [82, 75, 66], sat(fissure * 0.55 + trou * 0.45));
    return { h, c, ru: 0.9, me: 0, ao: sat(1 - fissure * 0.45 - trou * 0.4) };
  } },
};

const decodeur = async (buffer) => { const { data, info } = await sharp(Buffer.from(buffer)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };

async function fabriquer(nom, { taille: T, relief, f }) {
  const H = new Float32Array(T * T), coul = Buffer.alloc(T * T * 3), orm = Buffer.alloc(T * T * 3), norm = Buffer.alloc(T * T * 3);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const p = f((i + 0.5) / T, (j + 0.5) / T), k = j * T + i;
    H[k] = p.h; coul[k * 3] = sat(p.c[0] / 255) * 255; coul[k * 3 + 1] = sat(p.c[1] / 255) * 255; coul[k * 3 + 2] = sat(p.c[2] / 255) * 255;
    orm[k * 3] = sat(p.ao) * 255; orm[k * 3 + 1] = sat(p.ru) * 255; orm[k * 3 + 2] = sat(p.me) * 255;
  }
  const w = (n) => ((n % T) + T) % T;
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const dx = (H[j * T + w(i + 1)] - H[j * T + w(i - 1)]) * relief, dy = (H[w(j + 1) * T + i] - H[w(j - 1) * T + i]) * relief;
    const l = Math.hypot(dx, dy, 1), k = (j * T + i) * 3;
    norm[k] = (-dx / l * 0.5 + 0.5) * 255; norm[k + 1] = (-dy / l * 0.5 + 0.5) * 255; norm[k + 2] = (1 / l * 0.5 + 0.5) * 255;
  }
  let total = 0;
  for (const [suffixe, buf, opts] of [['couleur', coul, { isPerceptual: true, isSetKTX2SRGBTransferFunc: true, qualityLevel: 200 }], ['normale', norm, { isNormalMap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false, qualityLevel: 230 }], ['orm', orm, { isPerceptual: false, isSetKTX2SRGBTransferFunc: false, qualityLevel: 170 }]]) {
    const png = await sharp(buf, { raw: { width: T, height: T, channels: 3 } }).png().toBuffer();
    fs.writeFileSync(path.join(APERCUS, `${nom}-${suffixe}.png`), png);
    const ktx = await encodeToKTX2(new Uint8Array(png), { isUASTC: false, generateMipmap: true, compressionLevel: 3, enableDebug: false, imageDecoder: decodeur, ...opts });
    fs.writeFileSync(path.join(SORTIE, `${nom}-${suffixe}.ktx2`), ktx); total += ktx.length;
  }
  console.log(`${nom} : ${T} px, ${(total / 1024).toFixed(0)} ko en KTX2`);
}

fs.mkdirSync(SORTIE, { recursive: true }); fs.mkdirSync(APERCUS, { recursive: true });
const voulus = process.argv.slice(2);
for (const [nom, def] of Object.entries(MATIERES)) if (!voulus.length || voulus.includes(nom)) await fabriquer(nom, def);
