// Petits outils partagés par tout le jeu.

export const borner = (v, a, b) => Math.min(b, Math.max(a, v));
export const mel = (a, b, t) => a + (b - a) * t;
export const lisse = (t) => t * t * (3 - 2 * t);
export const lisseEntre = (a, b, v) => lisse(borner((v - a) / (b - a), 0, 1));
/** Amortissement indépendant du nombre d'images par seconde. */
export const amortir = (a, b, lambda, dt) => mel(a, b, 1 - Math.exp(-lambda * dt));
export const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/** Générateur pseudo-aléatoire à graine (mulberry32). */
export function alea(graine = 1) {
  let a = graine >>> 0;
  const f = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.entre = (x, y) => x + (y - x) * f();
  f.entier = (x, y) => Math.floor(f.entre(x, y + 1));
  f.choix = (t) => t[Math.floor(f() * t.length)];
  return f;
}

function hash2(x, y, g) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(g, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Bruit de valeur 2D, lissé, entre 0 et 1. */
export function bruit2(x, y, g = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = lisse(x - xi), fy = lisse(y - yi);
  const a = hash2(xi, yi, g), b = hash2(xi + 1, yi, g), c = hash2(xi, yi + 1, g), d = hash2(xi + 1, yi + 1, g);
  return mel(mel(a, b, fx), mel(c, d, fx), fy);
}
/** Bruit fractal (plusieurs octaves). */
export function fbm2(x, y, octaves = 4, g = 0) {
  let s = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < octaves; i++) { s += amp * bruit2(x * f, y * f, g + i * 17); n += amp; amp *= 0.5; f *= 2.03; }
  return s / n;
}

/** Fabrique un élément du DOM. el('div.classe#id', {attributs}, [enfants | texte]) */
export function el(sel, attrs = null, enfants = null) {
  const m = sel.match(/^([a-z0-9]+)?(.*)$/i);
  const e = document.createElement(m[1] || 'div');
  for (const part of m[2].match(/[.#][^.#]+/g) || []) {
    if (part[0] === '.') e.classList.add(part.slice(1)); else e.id = part.slice(1);
  }
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'texte') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  if (enfants !== null && enfants !== undefined) {
    for (const c of Array.isArray(enfants) ? enfants : [enfants]) {
      if (c === null || c === undefined || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
  }
  return e;
}

/** Petit émetteur d'événements. */
export class Emetteur {
  constructor() { this._e = new Map(); }
  sur(nom, f) { if (!this._e.has(nom)) this._e.set(nom, new Set()); this._e.get(nom).add(f); return () => this._e.get(nom)?.delete(f); }
  emettre(nom, ...a) { for (const f of [...(this._e.get(nom) || [])]) f(...a); for (const f of [...(this._e.get('*') || [])]) f(nom, ...a); }
  /** Promesse résolue au prochain événement du nom donné (avec filtre optionnel). */
  prochain(nom, filtre = null) {
    return new Promise((res) => { const off = this.sur(nom, (...a) => { if (!filtre || filtre(...a)) { off(); res(a[0]); } }); });
  }
}

/**
 * Écrit un texte lettre par lettre, calé sur l'horloge : sur un appareil lent, plusieurs lettres arrivent
 * d'un coup au lieu que le texte ralentisse.
 * @param afficher (nombreDeLettres) => void   @param continuer () => boolean : faux pour tout afficher tout de suite
 */
export async function ecrireTexte(longueur, msParLettre, afficher, continuer = () => true, surTic = null) {
  const t0 = performance.now(); let vu = 0;
  while (vu < longueur && continuer()) {
    const n = Math.min(longueur, Math.max(vu + 1, Math.floor((performance.now() - t0) / msParLettre)));
    if (surTic && Math.floor(n / 3) > Math.floor(vu / 3)) surTic();
    vu = n; afficher(vu);
    if (vu < longueur) await attendre(Math.max(8, msParLettre));
  }
  afficher(longueur);
}

export const estTactile = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
export const estMobile = () => estTactile() && Math.min(screen.width, screen.height) < 900;

export function formatDuree(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function vibrer(motif, reglages) {
  if (reglages && !reglages.lire('jeu.vibrations')) return;
  try { navigator.vibrate?.(motif); } catch { /* rien */ }
}
