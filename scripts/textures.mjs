// Fabrique les textures PBR du jeu (sol et murs du vaisseau, sable, pierre), puis les compresse en KTX2.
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
  // Sol du vaisseau : 2 m × 2 m, quatre plaques dont une grille.
  sol: { taille: 1024, relief: 5.5, f(u, v) {
    const cu = u * 2, cv = v * 2, iu = Math.floor(cu), iv = Math.floor(cv), fu = cu - iu, fv = cv - iv, id = iu + iv * 2;
    const e = Math.min(fu, 1 - fu, fv, 1 - fv);
    let h = 0.25 + 0.75 * ss(0.006, 0.022, e); const joint = 1 - ss(0.004, 0.014, e);
    let fosse = joint, clair = ss(0.05, 0.02, e) * (1 - joint), sombre = 0;
    if (id === 1) { // grille : fentes parallèles
      const dedans = ss(0.1, 0.12, e), bande = Math.abs(fract(fv / 0.058) - 0.5), fente = ss(0.3, 0.22, bande) * dedans * ss(0.16, 0.2, Math.min(fu, 1 - fu));
      h -= fente * 0.6; sombre = fente; clair += ss(0.2, 0.3, bande) * ss(0.36, 0.3, bande) * dedans * 0.5;
    } else if (id === 0) { // plaque à cadre creusé
      const ei = Math.abs(e - 0.13); const rainure = ss(0.008, 0.002, ei); h -= rainure * 0.25; fosse = Math.max(fosse, rainure * 0.8);
    } else if (id === 2) { // plaque antidérapante : petits losanges
      const dedans = ss(0.09, 0.11, e), a = fract((fu + fv) / 0.07), b = fract((fu - fv) / 0.07 + 0.5), lo = ss(0.18, 0.08, Math.abs(a - 0.5)) * ss(0.42, 0.3, Math.abs(b - 0.5));
      h += lo * 0.22 * dedans; clair += lo * dedans * 0.35;
    } else { // trappe à câbles : deux longues trappes
      const dx = Math.abs(fu - 0.5), t1 = ss(0.006, 0.001, Math.abs(Math.abs(fv - 0.5) - 0.2)) * ss(0.4, 0.38, dx), t2 = ss(0.006, 0.001, Math.abs(dx - 0.38)) * ss(0.21, 0.2, Math.abs(fv - 0.5));
      const r = Math.max(t1, t2); h -= r * 0.22; fosse = Math.max(fosse, r * 0.7);
    }
    // Rivets aux quatre coins de chaque plaque.
    const rx = Math.min(fu, 1 - fu) - 0.055, ry = Math.min(fv, 1 - fv) - 0.055, rd = Math.hypot(rx, ry), rivet = ss(0.014, 0.006, rd);
    h += rivet * 0.3; clair += rivet * 0.5;
    const grand = fbm(u, v, 4, 4, 1), fin = fbm(u * 1, v * 8 % 1, 64, 3, 9), rouille = ss(0.56, 0.74, fbm(u, v, 6, 5, 21) * 0.8 + fosse * 0.25);
    h += (fin - 0.5) * 0.05 + (grand - 0.5) * 0.08;
    const rayure = ss(0.985, 1.0, bruit(u * 0.25 + v, v, 256, 55)) * 0.6;
    let c = melC([44, 40, 36], [66, 58, 50], grand);
    c = melC(c, [112, 98, 78], sat(clair * (0.5 + 0.6 * fbm(u, v, 24, 3, 5)) + rayure));
    c = melC(c, [84, 46, 26], rouille * 0.5); c = melC(c, [12, 11, 10], sat(fosse * 0.9 + sombre));
    const ru = sat(0.52 - clair * 0.2 + rouille * 0.3 + fosse * 0.3 + (fin - 0.5) * 0.2), me = sat(0.85 - rouille * 0.5 - fosse * 0.4);
    return { h, c, ru, me, ao: sat(1 - fosse * 0.75 - sombre * 0.6) };
  } },
  // Mur du vaisseau : 2 m de large (se répète), toute la hauteur du mur (3,2 m) dans v. v = 0 : le pied du mur.
  mur: { taille: 1024, relief: 6.5, f(u, v) {
    const y = v * 3.2, x = u * 2;
    const dp = Math.min(x, 2 - x); // distance au pilastre (posé sur la couture)
    const pil = ss(0.1, 0.075, dp), pilBord = ss(0.012, 0.0, Math.abs(dp - 0.088));
    let h = 0.45, clair = 0, fosse = 0, laiton = 0;
    const plinthe = ss(0.27, 0.25, y); h = mix(h, 0.95, plinthe);
    const ceinture = ss(1.0, 1.02, y) * ss(1.22, 1.2, y); h = mix(h, 0.85, ceinture); laiton = ceinture * ss(1.04, 1.06, y) * ss(1.18, 1.16, y);
    const corniche = ss(2.72, 2.75, y); h = mix(h, 0.7 + 0.25 * ss(2.95, 2.98, y), corniche);
    // Panneau bas : deux caissons d'un mètre, cadre creusé.
    if (y > 0.27 && y < 1.0) { const px = fract(x), ex = Math.min(px, 1 - px), ey = Math.min(y - 0.27, 1.0 - y), e = Math.min(ex, ey); const r = ss(0.012, 0.003, Math.abs(e - 0.07)); h -= r * 0.25 * (1 - pil); fosse += r * 0.8 * (1 - pil); h += ss(0.07, 0.1, e) * 0.08; }
    // Panneau haut : nervures verticales.
    if (y > 1.22 && y < 2.72) { const n = Math.abs(fract(x / 0.25) - 0.5), nerv = ss(0.16, 0.08, n) * ss(1.22, 1.3, y) * ss(2.72, 2.62, y); h += nerv * 0.22 * (1 - pil); clair += nerv * 0.25 * (1 - pil); fosse += ss(0.44, 0.5, n) * 0.5 * (1 - pil); }
    // Gravures sur la ceinture : petits traits, comme une écriture.
    if (laiton > 0) { const k = Math.floor(x / 0.07), r = h2(k, 3, 77), px = fract(x / 0.07), py = (y - 1.06) / 0.1; const trait = (r > 0.25 ? ss(0.12, 0.05, Math.abs(px - 0.5)) * ss(0.0, 0.1, py) * ss(r, r - 0.1, py * 0.9) : 0) + (h2(k, 5, 78) > 0.6 ? ss(0.08, 0.03, Math.abs(py - h2(k, 9, 79))) * ss(0.1, 0.2, px) * ss(0.9, 0.8, px) : 0); h -= sat(trait) * 0.2 * laiton; fosse += sat(trait) * 0.6 * laiton; }
    h = mix(h, 1.0, pil); fosse += pilBord * 0.7; clair += pil * 0.2;
    const lignes = ss(0.008, 0.0, Math.abs(y - 0.25)) + ss(0.008, 0.0, Math.abs(y - 1.0)) + ss(0.008, 0.0, Math.abs(y - 1.22)) + ss(0.008, 0.0, Math.abs(y - 2.73));
    fosse = sat(fosse + lignes * 0.7);
    const grand = fbm(u, v, 3, 4, 3), fin = fbm(u * 8 % 1, v, 64, 3, 12), coulure = ss(0.6, 0.85, fbm(u, v * 0.25, 24, 3, 40)) * ss(2.9, 1.2, y) * 0.6, rouille = ss(0.6, 0.78, fbm(u, v, 5, 5, 61));
    h += (fin - 0.5) * 0.04;
    let c = melC([38, 35, 33], [62, 55, 48], grand); c = melC(c, [26, 24, 23], plinthe * 0.6);
    c = melC(c, [98, 86, 70], sat(clair + ss(0.9, 1.0, h) * 0.25 * fbm(u, v, 20, 3, 8)));
    c = melC(c, [126, 92, 44], laiton * 0.85); c = melC(c, [80, 44, 26], rouille * 0.4); c = melC(c, [14, 13, 12], sat(fosse * 0.85 + coulure * 0.5));
    const ru = sat(0.55 - laiton * 0.2 - clair * 0.1 + rouille * 0.25 + coulure * 0.2 + (fin - 0.5) * 0.15), me = sat(0.82 - rouille * 0.45 - coulure * 0.3);
    return { h, c, ru, me, ao: sat(1 - fosse * 0.7) };
  } },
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
