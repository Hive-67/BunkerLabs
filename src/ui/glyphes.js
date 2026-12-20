// Les glyphes du vaisseau : une écriture inventée pour le jeu (design original).
// Chaque glyphe est fait de quelques traits sur une petite grille, toujours les mêmes pour une lettre donnée.
import { alea } from '../noyau/outils.js';

const NB = 40;
const cache = [];

function fabriquer(i) {
  const R = alea(9000 + i * 131);
  // Grille 3 colonnes × 4 lignes, dans un carré 12 × 16.
  const pt = (c, l) => [2 + c * 4, 2 + l * 4];
  const traits = [], points = [];
  // Une hampe (presque toujours), puis 2 ou 3 traits qui s'y accrochent.
  const col = R.entier(0, 2);
  if (R() < 0.85) { const a = R.entier(0, 1), b = R.entier(2, 3); traits.push([...pt(col, a), ...pt(col, b)]); }
  const n = R.entier(2, 3);
  let dernier = pt(col, R.entier(0, 3));
  for (let k = 0; k < n; k++) {
    let c2 = R.entier(0, 2), l2 = R.entier(0, 3), essais = 0;
    while ((c2 === (dernier[0] - 2) / 4 && l2 === (dernier[1] - 2) / 4) && essais++ < 5) { c2 = R.entier(0, 2); l2 = R.entier(0, 3); }
    const p2 = pt(c2, l2);
    traits.push([dernier[0], dernier[1], p2[0], p2[1]]);
    dernier = R() < 0.6 ? p2 : pt(col, R.entier(0, 3));
  }
  if (R() < 0.45) points.push(pt(R.entier(0, 2), R.entier(0, 3)));
  const arc = R() < 0.25 ? { c: pt(1, R.entier(1, 2)), r: 3 } : null;
  return { traits, points, arc };
}
export function glyphe(i) { i = ((i % NB) + NB) % NB; return cache[i] || (cache[i] = fabriquer(i)); }

/** Numéro de glyphe pour un caractère (les lettres accentuées partagent le glyphe de leur lettre). */
export function indiceGlyphe(ch) {
  const base = ch.normalize('NFD')[0].toUpperCase();
  const code = base.charCodeAt(0);
  if (code >= 65 && code <= 90) return code - 65;
  if (code >= 48 && code <= 57) return 26 + (code - 48);
  return 36 + (code % 4);
}

function cheminSVG(g) {
  let d = '';
  for (const [a, b, c, e] of g.traits) d += `M${a} ${b}L${c} ${e}`;
  return d;
}
/** Un glyphe en SVG (chaîne), à insérer dans du HTML. Prend la couleur du texte. */
export function svgGlyphe(i, classe = 'glyphe') {
  const g = glyphe(i);
  let extra = '';
  for (const [x, y] of g.points) extra += `<circle cx="${x}" cy="${y}" r="1.1" fill="currentColor" stroke="none"/>`;
  if (g.arc) extra += `<circle cx="${g.arc.c[0]}" cy="${g.arc.c[1]}" r="${g.arc.r}"/>`;
  return `<svg class="${classe}" viewBox="0 0 12 16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="${cheminSVG(g)}"/>${extra}</g></svg>`;
}
/** Un texte écrit en glyphes (HTML). Les espaces sont gardés. */
export function texteEnGlyphes(texte) {
  let h = '';
  for (const ch of texte) h += /\s/.test(ch) ? '<span class="glyphe-espace"></span>' : svgGlyphe(indiceGlyphe(ch));
  return h;
}
/** Une suite de glyphes au hasard, pour les décors. */
export function glyphesHasard(n, graine = 1) {
  const R = alea(graine); let h = '';
  for (let i = 0; i < n; i++) h += svgGlyphe(R.entier(0, NB - 1));
  return h;
}
/** Dessine un glyphe dans un canvas 2D (textures des écrans et de la porte). */
export function dessinerGlyphe(ctx, i, x, y, taille, epaisseur = null) {
  const g = glyphe(i), k = taille / 16;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.lineWidth = epaisseur ?? 1.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [a, b, c, e] of g.traits) { ctx.moveTo(a, b); ctx.lineTo(c, e); }
  ctx.stroke();
  for (const [px, py] of g.points) { ctx.beginPath(); ctx.arc(px, py, 1.1, 0, Math.PI * 2); ctx.fill(); }
  if (g.arc) { ctx.beginPath(); ctx.arc(g.arc.c[0], g.arc.c[1], g.arc.r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}
