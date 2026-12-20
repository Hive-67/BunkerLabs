// Mini-jeu de piratage : une grille de 5 × 5 tuiles de circuit. On tourne les tuiles pour relier
// la source d'énergie à la porte, en passant par les deux relais. La grille est fabriquée à partir
// d'une solution, donc toujours faisable. Un indice est proposé après 60 secondes.
import './minijeux.css';
import { el, attendre, alea } from '../noyau/outils.js';
import { bouton, montrer } from '../ui/kit.js';
import { svgGlyphe } from '../ui/glyphes.js';

const N = 5, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, est, sud, ouest
const tourner = (masque, n) => { let m = masque; for (let i = 0; i < n; i++) m = ((m << 1) | (m >> 3)) & 15; return m; };

/** Fabrique une grille avec sa solution. @returns { tuiles: [{ masque, rot, solution, relais }], source, porte } */
export function genererGrille(graine = Date.now()) {
  const R = alea(graine);
  for (let essai = 0; essai < 200; essai++) {
    const source = R.entier(0, N - 1), porte = R.entier(0, N - 1);
    const r1 = [R.entier(1, 2), R.entier(0, N - 1)], r2 = [R.entier(2, 3), R.entier(0, N - 1)];
    if (r1[0] === r2[0] && r1[1] === r2[1]) continue;
    const pris = new Set(), cle = (x, y) => x + ',' + y;
    // Plus court chemin entre deux cases, en évitant les cases déjà prises (avec un peu de hasard).
    const relier = (a, b) => {
      const vus = new Map([[cle(...a), null]]), file = [a];
      while (file.length) {
        const [x, y] = file.shift(); if (x === b[0] && y === b[1]) break;
        for (const k of [0, 1, 2, 3].sort(() => R() - 0.5)) { const nx = x + DIRS[k][0], ny = y + DIRS[k][1], c = cle(nx, ny); if (nx < 0 || ny < 0 || nx >= N || ny >= N || vus.has(c) || (pris.has(c) && c !== cle(...b))) continue; vus.set(c, [x, y]); file.push([nx, ny]); }
      }
      if (!vus.has(cle(...b))) return null;
      const chemin = []; let c = b; while (c) { chemin.unshift(c); c = vus.get(cle(...c)); } return chemin;
    };
    const etapes = [[0, source], r1, r2, [N - 1, porte]]; let chemin = [[0, source]], ok = true;
    if (new Set(etapes.map((e) => cle(...e))).size < 4) continue;
    for (const e of etapes) pris.add(cle(...e)); // les étapes sont réservées : aucun tronçon ne les traverse par hasard
    for (let i = 0; i < 3 && ok; i++) { const s = relier(etapes[i], etapes[i + 1]); if (!s) { ok = false; break; } for (const c of s.slice(1)) { chemin.push(c); pris.add(cle(...c)); } }
    if (!ok || chemin.length < 8) continue;
    const tuiles = Array.from({ length: N * N }, () => ({ masque: 0, rot: 0, solution: 0, relais: false, chemin: false }));
    const en = (x, y) => tuiles[y * N + x];
    chemin.forEach(([x, y], i) => {
      const t = en(x, y); t.chemin = true;
      const lier = (ax, ay) => { const k = DIRS.findIndex(([dx, dy]) => dx === ax - x && dy === ay - y); t.masque |= 1 << k; };
      if (i === 0) t.masque |= 8; else lier(...chemin[i - 1]);       // la source arrive par l'ouest
      if (i === chemin.length - 1) t.masque |= 2; else lier(...chemin[i + 1]); // la porte part par l'est
    });
    en(...r1).relais = true; en(...r2).relais = true;
    // Les autres tuiles : des leurres.
    for (const t of tuiles) if (!t.masque) t.masque = R.choix([5, 10, 3, 6, 12, 9, 7, 14, 3, 5]);
    // On mélange : chaque tuile est tournée au hasard. Sa « solution » est le nombre de quarts de tour à retrouver.
    let deja = true;
    for (const t of tuiles) { const base = t.masque, k = R.entier(0, 3); t.masque = tourner(base, k); t.rot = 0; t.solution = base; if (t.chemin && t.masque !== base) deja = false; }
    if (deja) continue;
    return { tuiles, source, porte, relais: [r1, r2] };
  }
  throw new Error('Grille impossible à fabriquer');
}

/** Calcule les tuiles alimentées depuis la source. @returns { allume: Set<number>, gagne: boolean } */
export function propager(g) {
  const allume = new Set(), dep = g.source * N;
  if (!(g.tuiles[dep].masque & 8)) return { allume, gagne: false };
  const file = [dep]; allume.add(dep);
  while (file.length) {
    const i = file.shift(), x = i % N, y = (i - x) / N, m = g.tuiles[i].masque;
    for (let k = 0; k < 4; k++) { if (!(m & (1 << k))) continue; const nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; if (allume.has(j) || !(g.tuiles[j].masque & (1 << ((k + 2) % 4)))) continue; allume.add(j); file.push(j); }
  }
  const fin = g.porte * N + N - 1;
  const gagne = allume.has(fin) && !!(g.tuiles[fin].masque & 2) && g.relais.every(([x, y]) => allume.has(y * N + x));
  return { allume, gagne };
}

function dessinTuile(t) {
  // Le dessin est fait pour le masque de départ ; la rotation CSS fait le reste.
  let d = ''; const fins = [[50, 0], [100, 50], [50, 100], [0, 50]];
  for (let k = 0; k < 4; k++) if (t.masque0 & (1 << k)) d += `M50 50L${fins[k][0]} ${fins[k][1]}`;
  return `<svg class="circuit" viewBox="0 0 100 100"><path d="${d}"/>${t.relais ? '<circle class="relais" cx="50" cy="50" r="19"/>' : '<circle cx="50" cy="50" r="7" fill="currentColor" style="color:#4a5560"/>'}</svg>`;
}

/** Lance le mini-jeu. Résout true si la porte est alimentée, false si le joueur abandonne. */
export function jouerPiratage(app, { graine = null } = {}) {
  return new Promise((resoudre) => {
    const g = genererGrille(graine ?? Math.floor(Math.random() * 1e9)), audio = app.audio;
    let fini = false, dernier = 0;
    const grille = el('div.grille-pirate'), etat = el('div.etat', { texte: 'Courant coupé' }), consigne = el('p.consigne', { texte: 'Tourne les tuiles pour relier la source à la porte. Le courant doit passer par les deux relais.' });
    const bSource = el('div.borne.source', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L5 13.5h6L10 22l9-12.5h-6.5z"/></svg>', title: 'Source' });
    const bPorte = el('div.borne.porte', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 21V4h14v17M12 4v17M2 21h20"/></svg>', title: 'Porte' });
    grille.append(bSource, bPorte);
    const boutons = g.tuiles.map((t, i) => {
      t.masque0 = t.masque; t.tours = 0;
      const b = el('button.tuile', { type: 'button', 'aria-label': `Tuile ${i + 1}`, html: dessinTuile(t) + svgGlyphe((i * 7 + 3) % 40) });
      b.addEventListener('click', () => { if (fini || t.fige) return; t.tours++; t.masque = tourner(t.masque, 1); b.firstChild.style.transform = `rotate(${t.tours * 90}deg)`; audio.jouer('tuile', { volume: 0.5, hasard: 0.1 }); maj(); });
      grille.append(b); return b;
    });
    const placerBornes = () => { const c = boutons[0].offsetHeight + 3; bSource.style.top = g.source * c + boutons[0].offsetHeight * 0.1 + 'px'; bPorte.style.top = g.porte * c + boutons[0].offsetHeight * 0.1 + 'px'; };
    const bIndice = bouton('Indice', { classe: 'secondaire', action: indice }); bIndice.hidden = true;
    const panneau = el('div.panneau.mj', { 'data-mj': 'piratage' }, [grille, el('div.cote', null, [el('h2', { texte: 'Console de dérivation' }), consigne, etat, el('div.pousse'), bIndice, bouton('Abandonner', { classe: 'secondaire', action: () => finir(false) })])]);
    const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Piratage' }, [panneau]);
    const fermer = montrer(app.racine, ecran, audio);
    requestAnimationFrame(() => requestAnimationFrame(placerBornes));
    const minuteur = setTimeout(() => { if (!fini) { bIndice.hidden = false; audio.jouer('ui_valide', { volume: 0.3 }); } }, 60000);
    function maj() {
      const r = propager(g);
      boutons.forEach((b, i) => b.classList.toggle('allume', r.allume.has(i)));
      if (r.allume.size > dernier) audio.jouer('courant', { volume: 0.35, hauteur: 0.8 + r.allume.size * 0.03 });
      dernier = r.allume.size;
      const relais = g.relais.filter(([x, y]) => r.allume.has(y * N + x)).length;
      etat.textContent = r.gagne ? 'Courant rétabli' : `Relais alimentés : ${relais} / 2`;
      if (r.gagne) gagner();
    }
    async function gagner() {
      fini = true; clearTimeout(minuteur); grille.classList.add('gagne'); bPorte.classList.add('allume');
      audio.jouer('ui_valide', { volume: 0.7 }); consigne.textContent = 'Le courant passe.';
      await attendre(1300); finir(true);
    }
    /** Indice : remet une tuile du chemin dans le bon sens et la fige. */
    function indice() {
      const i = g.tuiles.findIndex((t) => t.chemin && !t.fige && t.masque !== t.solution); if (i < 0) return;
      const t = g.tuiles[i]; while (t.masque !== t.solution) { t.masque = tourner(t.masque, 1); t.tours++; }
      boutons[i].firstChild.style.transform = `rotate(${t.tours * 90}deg)`; t.fige = true; boutons[i].classList.add('indice', 'fige'); audio.jouer('tuile', { volume: 0.5 }); maj();
    }
    async function finir(v) { fini = true; clearTimeout(minuteur); await fermer(); resoudre(v); }
    // Pour le test automatique et le mode debug : résout la grille d'un coup.
    ecran.resoudreTout = () => { g.tuiles.forEach((t, i) => { if (!t.chemin) return; while (t.masque !== t.solution) { t.masque = tourner(t.masque, 1); t.tours++; } boutons[i].firstChild.style.transform = `rotate(${t.tours * 90}deg)`; }); maj(); };
    window.__minijeu = { nom: 'piratage', resoudre: ecran.resoudreTout, abandonner: () => finir(false) };
    maj();
  });
}
