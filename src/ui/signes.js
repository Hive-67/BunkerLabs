// Les signes extraterrestres qui passent devant les yeux de Chloé. Dessins originaux, tirés au hasard.
import { alea } from '../noyau/outils.js';

/** Un signe en SVG : arcs et griffes. */
export function signeSvg(graine) {
  const R = alea(graine * 977 + 3), p = (a, r) => `${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`; let d = '';
  for (let i = 0; i < 3; i++) { const r = 14 + i * 11, a = R() * 6.3, b = a + 1.6 + R() * 1.4; d += `M${p(a, r)}A${r} ${r} 0 0 1 ${p(b, r)}`; }
  for (let i = 0; i < 5; i++) { const a = R() * 6.3, b = a + (R() - 0.5) * 1.4; d += `M${p(a, 5 + R() * 10)}Q${p(b, 24)} ${p(b, 30 + R() * 16)}`; }
  return `<svg class="signe" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="${d}"/></svg>`;
}
export function signesSvg(nb = 9) {
  let s = ''; for (let i = 0; i < nb; i++) { const t = 12 + Math.random() * 22; s += signeSvg(1 + Math.floor(Math.random() * 60)).replace('<svg ', `<svg style="width:${t}%;left:${Math.random() * 88}%;top:${Math.random() * 78}%;transform:rotate(${Math.random() * 360}deg)" `); } return s;
}
