// Audio du jeu, en Web Audio. Activé au premier toucher.
// Les bruitages sont synthétisés par le jeu (voir DECISIONS.md) : aucun fichier à télécharger,
// et un fichier déposé dans public/audio/effets/<nom>.ogg|mp3 remplace le son synthétisé du même nom.
// La musique se dépose dans public/audio/musique/ ; tant qu'un fichier manque, une ambiance générée le remplace.
import contenu from 'virtual:contenu';
import { alea, borner, Emetteur } from './outils.js';
import { adresse } from './adresses.js';

const TAUX = 44100;

// ---------- Petite boîte à outils de synthèse ----------
function env(param, points, t0 = 0) {
  param.setValueAtTime(points[0][1], t0 + points[0][0]);
  for (let i = 1; i < points.length; i++) {
    const [t, v, mode] = points[i];
    if (mode === 'exp') param.exponentialRampToValueAtTime(Math.max(v, 1e-4), t0 + t);
    else param.linearRampToValueAtTime(v, t0 + t);
  }
}
function osc(c, dest, { type = 'sine', f = 440, fEnv = null, g = [[0, 0.3], [0.2, 0]], t = 0, d = null, desaccord = 0 }) {
  const o = c.createOscillator(), a = c.createGain();
  o.type = type; o.detune.value = desaccord;
  if (fEnv) env(o.frequency, fEnv, t); else o.frequency.value = f;
  env(a.gain, g, t);
  o.connect(a).connect(dest);
  const fin = d ?? g[g.length - 1][0];
  o.start(t); o.stop(t + fin + 0.02);
  return a;
}
const _bruits = new Map();
function tamponBruit(c, d, couleur, R) {
  const n = Math.ceil(d * c.sampleRate), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, dernier = 0;
  for (let i = 0; i < n; i++) {
    const w = R() * 2 - 1;
    if (couleur === 'brun') { dernier = (dernier + 0.02 * w) / 1.02; x[i] = dernier * 3.5; }
    else if (couleur === 'rose') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; x[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    else x[i] = w;
  }
  return b;
}
function bruit(c, dest, R, { d = 0.5, t = 0, g = [[0, 0.3], [0.5, 0]], couleur = 'blanc', filtre = null, filtre2 = null }) {
  const s = c.createBufferSource(); s.buffer = tamponBruit(c, d + 0.05, couleur, R);
  const a = c.createGain(); env(a.gain, g, t);
  let n = s;
  for (const fl of [filtre, filtre2]) {
    if (!fl) continue;
    const f = c.createBiquadFilter(); f.type = fl.type || 'lowpass'; f.Q.value = fl.q ?? 0.8;
    if (Array.isArray(fl.f)) env(f.frequency, fl.f, t); else f.frequency.value = fl.f;
    n.connect(f); n = f;
  }
  n.connect(a).connect(dest);
  s.start(t); s.stop(t + d + 0.05);
  return a;
}

/** Un choc de métal lourd : le coup sourd, le claquement, et quelques partiels qui ne tombent pas juste, comme une vraie pièce d'acier. */
function choc(c, o, R, { t = 0, f0 = 100, v = 1 }) {
  osc(c, o, { fEnv: [[0, f0 * 1.7], [0.05, f0, 'exp'], [0.3, f0 * 0.7, 'exp']], t, g: [[0, 0.62 * v], [0.34, 0]] });
  bruit(c, o, R, { d: 0.09, t, g: [[0, 1.0 * v], [0.09, 0]], filtre: { type: 'bandpass', f: [[0, 1900], [0.08, 600]], q: 0.8 } });
  for (const [m, g, d] of [[2.76, 0.30, 0.8], [4.18, 0.34, 0.7], [5.93, 0.28, 0.55], [8.21, 0.18, 0.4], [11.6, 0.10, 0.26]]) osc(c, o, { f: f0 * m * (0.99 + R() * 0.02), t, g: [[0, g * v], [d, 0.0001, 'exp']] });
}

// ---------- Recettes des bruitages ----------
// Chaque recette : { d: durée, boucle?: true, f(contexte, sortie, hasard) }
const RECETTES = {
  ui_clic: { d: 0.09, f: (c, o) => { osc(c, o, { type: 'triangle', fEnv: [[0, 1500], [0.05, 700, 'exp']], g: [[0, 0.22], [0.07, 0]] }); } },
  ui_survol: { d: 0.06, f: (c, o) => { osc(c, o, { f: 2100, g: [[0, 0.06], [0.05, 0]] }); } },
  ui_ouvrir: { d: 0.35, f: (c, o, R) => { osc(c, o, { fEnv: [[0, 300], [0.25, 900, 'exp']], g: [[0, 0], [0.04, 0.16], [0.3, 0]] }); bruit(c, o, R, { d: 0.3, g: [[0, 0], [0.05, 0.05], [0.3, 0]], filtre: { type: 'bandpass', f: [[0, 800], [0.3, 4000]], q: 2 } }); } },
  ui_fermer: { d: 0.3, f: (c, o, R) => { osc(c, o, { fEnv: [[0, 800], [0.22, 240, 'exp']], g: [[0, 0.15], [0.25, 0]] }); bruit(c, o, R, { d: 0.25, g: [[0, 0.05], [0.25, 0]], filtre: { type: 'bandpass', f: [[0, 3000], [0.25, 600]], q: 2 } }); } },
  ui_valide: { d: 0.5, f: (c, o) => { osc(c, o, { type: 'triangle', f: 660, g: [[0, 0.18], [0.18, 0]] }); osc(c, o, { type: 'triangle', f: 990, t: 0.1, g: [[0, 0.18], [0.35, 0]] }); } },
  ui_erreur: { d: 0.35, f: (c, o) => { osc(c, o, { type: 'sawtooth', f: 140, g: [[0, 0.16], [0.12, 0.16], [0.14, 0]] }); osc(c, o, { type: 'sawtooth', f: 110, t: 0.17, g: [[0, 0.16], [0.14, 0.16], [0.17, 0]] }); } },
  texte: { d: 0.03, f: (c, o, R) => { bruit(c, o, R, { d: 0.02, g: [[0, 0.1], [0.02, 0]], filtre: { type: 'bandpass', f: 3200, q: 3 } }); } },
  souffle: { d: 1.4, f: (c, o, R) => { bruit(c, o, R, { d: 1.4, couleur: 'rose', g: [[0, 0], [0.5, 0.5], [1.4, 0]], filtre: { type: 'bandpass', f: [[0, 250], [0.6, 1800], [1.4, 300]], q: 0.9 } }); } },
  pas_metal: { d: 0.22, f: (c, o, R) => { bruit(c, o, R, { d: 0.12, couleur: 'brun', g: [[0, 0.9], [0.1, 0]], filtre: { type: 'lowpass', f: 420 } }); bruit(c, o, R, { d: 0.05, g: [[0, 0.1], [0.04, 0]], filtre: { type: 'bandpass', f: 2300 + R() * 900, q: 5 } }); osc(c, o, { f: 190 + R() * 40, g: [[0, 0.12], [0.16, 0]] }); } },
  pas_sable: { d: 0.25, f: (c, o, R) => { bruit(c, o, R, { d: 0.22, couleur: 'rose', g: [[0, 0], [0.03, 0.4], [0.22, 0]], filtre: { type: 'bandpass', f: [[0, 1800], [0.2, 700]], q: 0.8 } }); } },
  porte_ouvre: { d: 1.0, f: (c, o, R) => { bruit(c, o, R, { d: 0.9, couleur: 'rose', g: [[0, 0], [0.06, 0.45], [0.7, 0.3], [0.9, 0]], filtre: { type: 'bandpass', f: [[0, 300], [0.8, 1500]], q: 1.4 } }); osc(c, o, { type: 'sawtooth', fEnv: [[0, 55], [0.8, 95]], g: [[0, 0], [0.05, 0.1], [0.75, 0.08], [0.85, 0]] }); osc(c, o, { f: 70, t: 0.82, g: [[0, 0.5], [0.15, 0]] }); } },
  porte_ferme: { d: 0.9, f: (c, o, R) => { bruit(c, o, R, { d: 0.7, couleur: 'rose', g: [[0, 0], [0.05, 0.4], [0.6, 0.3], [0.7, 0]], filtre: { type: 'bandpass', f: [[0, 1500], [0.7, 300]], q: 1.4 } }); osc(c, o, { f: 60, t: 0.66, g: [[0, 0.7], [0.2, 0]] }); bruit(c, o, R, { d: 0.1, t: 0.66, g: [[0, 0.3], [0.1, 0]], filtre: { type: 'lowpass', f: 900 } }); } },
  porte_lourde: { d: 3.2, f: (c, o, R) => { osc(c, o, { type: 'sawtooth', fEnv: [[0, 30], [0.5, 48], [2.6, 44]], g: [[0, 0], [0.3, 0.22], [2.5, 0.2], [2.8, 0]] }); bruit(c, o, R, { d: 2.8, couleur: 'brun', g: [[0, 0], [0.4, 0.9], [2.5, 0.8], [2.8, 0]], filtre: { type: 'lowpass', f: 380 } }); bruit(c, o, R, { d: 2.6, g: [[0, 0], [0.5, 0.05], [2.6, 0]], filtre: { type: 'bandpass', f: [[0, 900], [2.6, 2600]], q: 6 } }); osc(c, o, { f: 42, t: 2.75, g: [[0, 0.9], [0.4, 0]] }); bruit(c, o, R, { d: 0.3, t: 2.75, couleur: 'brun', g: [[0, 1], [0.3, 0]], filtre: { type: 'lowpass', f: 300 } }); } },
  porte_refus: { d: 0.4, f: (c, o) => { osc(c, o, { type: 'square', f: 95, g: [[0, 0.12], [0.1, 0.12], [0.12, 0]] }); osc(c, o, { type: 'square', f: 95, t: 0.18, g: [[0, 0.12], [0.14, 0.12], [0.17, 0]] }); } },
  alarme: { d: 2.4, boucle: true, f: (c, o) => { for (const t of [0, 1.2]) { osc(c, o, { type: 'sawtooth', fEnv: [[0, 420], [0.55, 620], [0.9, 420]], t, g: [[0, 0], [0.05, 0.11], [0.8, 0.11], [0.95, 0]] }); osc(c, o, { type: 'square', fEnv: [[0, 210], [0.55, 310], [0.9, 210]], t, g: [[0, 0], [0.05, 0.05], [0.8, 0.05], [0.95, 0]] }); } } },
  bourdon: { d: 9, boucle: true, f: (c, o, R) => { bruit(c, o, R, { d: 9.6, couleur: 'brun', g: [[0, 0.8], [9.6, 0.8]], filtre: { type: 'lowpass', f: 160 } }); osc(c, o, { f: 46, g: [[0, 0.16], [9.6, 0.16]] }); osc(c, o, { f: 69.2, g: [[0, 0.06], [4.8, 0.1], [9.6, 0.06]] }); bruit(c, o, R, { d: 9.6, couleur: 'rose', g: [[0, 0.05], [9.6, 0.05]], filtre: { type: 'bandpass', f: 520, q: 0.7 } }); } },
  ventilation: { d: 7, boucle: true, f: (c, o, R) => { bruit(c, o, R, { d: 7.6, couleur: 'rose', g: [[0, 0.28], [7.6, 0.28]], filtre: { type: 'bandpass', f: 700, q: 0.5 } }); osc(c, o, { f: 120, g: [[0, 0.03], [7.6, 0.03]] }); } },
  ventilation_toux: { d: 2.2, f: (c, o, R) => { let t = 0; for (let i = 0; i < 6; i++) { const d = 0.08 + R() * 0.2; bruit(c, o, R, { d, t, couleur: 'rose', g: [[0, 0], [0.02, 0.35], [d, 0]], filtre: { type: 'bandpass', f: 400 + R() * 600, q: 1.5 } }); t += d + R() * 0.25; } } },
  ventilation_repart: { d: 4, f: (c, o, R) => { bruit(c, o, R, { d: 4, couleur: 'rose', g: [[0, 0], [1.5, 0.3], [4, 0.45]], filtre: { type: 'bandpass', f: [[0, 150], [2.5, 900]], q: 0.7 } }); osc(c, o, { type: 'sawtooth', fEnv: [[0, 30], [3, 120]], g: [[0, 0], [0.5, 0.07], [3.4, 0.05], [4, 0]] }); } },
  grincement: { d: 4.5, f: (c, o, R) => { const f0 = 60 + R() * 50; osc(c, o, { type: 'sawtooth', fEnv: [[0, f0], [1.5, f0 * 1.35], [2.6, f0 * 0.9], [4.2, f0 * 1.1]], g: [[0, 0], [0.8, 0.09], [2.2, 0.04], [3, 0.1], [4.4, 0]] }); const b = bruit(c, o, R, { d: 4.4, couleur: 'brun', g: [[0, 0], [1, 0.5], [4.4, 0]], filtre: { type: 'bandpass', f: [[0, 200], [2, 420], [4.4, 180]], q: 9 } }); void b; } },
  choc_lointain: { d: 2.5, f: (c, o, R) => { osc(c, o, { fEnv: [[0, 70], [0.6, 34, 'exp']], g: [[0, 0.7], [1.6, 0]] }); bruit(c, o, R, { d: 2.2, couleur: 'brun', g: [[0, 0.9], [0.2, 0.3], [2.2, 0]], filtre: { type: 'lowpass', f: 240 } }); } },
  // Le vaisseau vit : trois couches qui tournent sans fin, chacune d'une durée différente pour que l'oreille ne trouve pas la boucle.
  // Leur énergie est entre 200 et 2000 Hz : un haut-parleur de téléphone ne joue rien en dessous.
  souffle: { d: 13, boucle: true, f: (c, o, R) => {
    bruit(c, o, R, { d: 13.6, couleur: 'rose', g: [[0, 0.5], [3.4, 0.66], [7, 0.42], [10.2, 0.6], [13.6, 0.5]], filtre: { type: 'bandpass', f: [[0, 330], [4, 420], [9, 290], [13.6, 330]], q: 0.6 } });
    bruit(c, o, R, { d: 13.6, couleur: 'rose', g: [[0, 0.1], [2.5, 0.2], [6, 0.08], [9.5, 0.17], [13.6, 0.1]], filtre: { type: 'bandpass', f: [[0, 900], [5, 1300], [13.6, 900]], q: 0.9 } });
    for (const [f, v] of [[111, 0.03], [222, 0.034], [223.5, 0.02], [333, 0.016], [444.5, 0.008]]) osc(c, o, { f, g: [[0, v], [13.6, v]] });
  } },
  machines: { d: 11.2, boucle: true, f: (c, o, R) => {
    for (let i = 0; i < 9; i++) { const t = i * 1.4 + 0.02, k = i % 2 ? 0.55 : 1; if (t > 10.9) break;
      bruit(c, o, R, { d: 1.1, t, couleur: 'rose', g: [[0, 0], [0.2, 0.5 * k], [0.5, 0.2 * k], [1.1, 0]], filtre: { type: 'bandpass', f: [[0, 190], [0.22, 460], [1.1, 210]], q: 2.2 } });
      osc(c, o, { type: 'triangle', fEnv: [[0, 88], [0.2, 104], [0.9, 86]], t, g: [[0, 0], [0.16, 0.11 * k], [0.9, 0]] }); }
    bruit(c, o, R, { d: 11.8, couleur: 'rose', g: [[0, 0.1], [11.8, 0.1]], filtre: { type: 'bandpass', f: 640, q: 3 } }); osc(c, o, { type: 'triangle', f: 275, g: [[0, 0.013], [11.8, 0.013]] });
  } },
  appareils: { d: 9.7, boucle: true, f: (c, o, R) => {
    for (const [f, v] of [[1180, 0.009], [1186.6, 0.008], [592, 0.013]]) osc(c, o, { f, g: [[0, v], [10.3, v]] });
    for (let i = 0; i < 9; i++) { const t = 0.3 + R() * 8.8, f = 700 + Math.floor(R() * 7) * 170, n = 1 + Math.floor(R() * 3); for (let k = 0; k < n; k++) osc(c, o, { f, t: t + k * 0.11, g: [[0, 0], [0.006, 0.05], [0.05, 0.04], [0.07, 0]] }); }
    for (let i = 0; i < 7; i++) bruit(c, o, R, { d: 0.03, t: 0.2 + R() * 9, g: [[0, 0.22], [0.03, 0]], filtre: { type: 'bandpass', f: 1500 + R() * 1400, q: 3 } });
  } },
  // Au loin dans la coque. « loin » : la part d'écho, calculée une fois avec le son.
  coque: { d: 5, loin: 0.9, f: (c, o, R) => { bruit(c, o, R, { d: 5, couleur: 'rose', g: [[0, 0], [1.2, 1.5], [2.6, 0.6], [3.6, 1.3], [5, 0]], filtre: { type: 'bandpass', f: [[0, 300], [1.7, 540], [3.2, 310], [5, 460]], q: 16 } }); osc(c, o, { type: 'triangle', fEnv: [[0, 150], [1.7, 205], [3.2, 142], [5, 176]], g: [[0, 0], [1.2, 0.09], [2.6, 0.03], [3.6, 0.08], [5, 0]] }); } },
  tuyau: { d: 1.8, loin: 0.8, f: (c, o, R) => { const f0 = 260 + R() * 80; [0, 0.19, 0.62].forEach((t, i) => { const k = [1, 0.5, 0.7][i]; [[1, 0.2, 1], [2.32, 0.1, 0.6], [3.87, 0.06, 0.35], [5.12, 0.03, 0.2]].forEach(([m, v, d]) => osc(c, o, { f: f0 * m, t, g: [[0, v * k], [d, 0.0001, 'exp']] })); bruit(c, o, R, { d: 0.03, t, g: [[0, 0.2 * k], [0.03, 0]], filtre: { type: 'bandpass', f: 1800, q: 1 } }); }); } },
  relais: { d: 0.7, loin: 0.6, f: (c, o, R) => { for (const [t, v] of [[0, 0.5], [0.13, 0.35]]) { bruit(c, o, R, { d: 0.05, t, g: [[0, v], [0.05, 0]], filtre: { type: 'bandpass', f: 1250, q: 1.8 } }); osc(c, o, { type: 'triangle', fEnv: [[0, 320], [0.09, 170]], t, g: [[0, v * 0.5], [0.1, 0]] }); } } },
  sas_lointain: { d: 2.4, loin: 0.9, f: (c, o, R) => { osc(c, o, { type: 'triangle', fEnv: [[0, 180], [0.5, 290], [1.4, 260], [1.7, 170]], g: [[0, 0], [0.2, 0.12], [1.4, 0.1], [1.7, 0]] }); bruit(c, o, R, { d: 1.7, couleur: 'rose', g: [[0, 0], [0.2, 0.3], [1.4, 0.24], [1.7, 0]], filtre: { type: 'bandpass', f: [[0, 500], [0.6, 900], [1.7, 420]], q: 1.4 } }); bruit(c, o, R, { d: 0.4, t: 1.72, couleur: 'brun', g: [[0, 1.6], [0.4, 0]], filtre: { type: 'lowpass', f: 620 } }); } },
  vapeur: { d: 1.8, f: (c, o, R) => { bruit(c, o, R, { d: 1.8, g: [[0, 0], [0.05, 0.3], [0.5, 0.2], [1.8, 0]], filtre: { type: 'highpass', f: [[0, 2500], [1.8, 5200]], q: 0.7 } }); } },
  etincelle: { d: 0.3, f: (c, o, R) => { for (let i = 0; i < 4; i++) bruit(c, o, R, { d: 0.03, t: R() * 0.22, g: [[0, 0.35], [0.03, 0]], filtre: { type: 'highpass', f: 3500 } }); } },
  caisson: { d: 3.6, f: (c, o, R) => { bruit(c, o, R, { d: 3.2, g: [[0, 0], [0.1, 0.5], [0.8, 0.3], [3.2, 0]], filtre: { type: 'highpass', f: [[0, 1800], [3.2, 5200]], q: 0.6 } }); osc(c, o, { type: 'sawtooth', fEnv: [[0.9, 40], [2.6, 75]], t: 0, g: [[0.9, 0], [1.1, 0.12], [2.5, 0.1], [2.7, 0]] }); osc(c, o, { f: 55, t: 2.7, g: [[0, 0.7], [0.5, 0]] }); } },
  toux: { d: 1.5, f: (c, o, R) => { for (const [t, g] of [[0, 0.55], [0.34, 0.45], [0.95, 0.5]]) { bruit(c, o, R, { d: 0.2, t, couleur: 'rose', g: [[0, 0], [0.015, g], [0.2, 0]], filtre: { type: 'bandpass', f: [[0, 900], [0.2, 380]], q: 1.6 }, filtre2: { type: 'lowpass', f: 2600 } }); osc(c, o, { type: 'sawtooth', fEnv: [[0, 150], [0.15, 95]], t, g: [[0, g * 0.25], [0.15, 0]] }); } } },
  respiration: { d: 3.2, boucle: true, f: (c, o, R) => { bruit(c, o, R, { d: 1.2, t: 0, couleur: 'rose', g: [[0, 0], [0.5, 0.4], [1.2, 0]], filtre: { type: 'bandpass', f: [[0, 500], [1.1, 1300]], q: 1.2 } }); bruit(c, o, R, { d: 1.5, t: 1.5, couleur: 'rose', g: [[0, 0], [0.3, 0.3], [1.5, 0]], filtre: { type: 'bandpass', f: [[0, 1000], [1.4, 420]], q: 1.2 } }); } },
  coeur: { d: 1.0, boucle: true, f: (c, o) => { for (const [t, g] of [[0, 0.9], [0.26, 0.6]]) osc(c, o, { fEnv: [[0, 70], [0.12, 38, 'exp']], t, g: [[0, g], [0.16, 0]] }); } },
  souvenir: { d: 1.6, f: (c, o, R) => { bruit(c, o, R, { d: 1.2, g: [[0, 0], [1.05, 0.5], [1.2, 0]], filtre: { type: 'bandpass', f: [[0, 300], [1.1, 5200]], q: 1.5 } }); osc(c, o, { fEnv: [[0, 180], [1.1, 1250, 'exp']], g: [[0, 0], [1.05, 0.14], [1.2, 0]] }); osc(c, o, { f: 1760, t: 1.1, g: [[0, 0.2], [0.5, 0]] }); } },
  competence: { d: 2.2, f: (c, o) => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { osc(c, o, { type: 'triangle', f, t: i * 0.13, g: [[0, 0], [0.02, 0.17], [1.5, 0]] }); osc(c, o, { f: f * 2, t: i * 0.13, g: [[0, 0], [0.02, 0.05], [1.0, 0]] }); }); } },
  gargouillis: { d: 2.0, f: (c, o, R) => { const a = osc(c, o, { type: 'sawtooth', fEnv: [[0, 52], [0.5, 96], [0.9, 60], [1.4, 118], [1.9, 48]], g: [[0, 0], [0.2, 0.2], [0.8, 0.1], [1.3, 0.22], [1.9, 0]] }); void a; bruit(c, o, R, { d: 1.9, couleur: 'brun', g: [[0, 0], [0.3, 0.5], [1.9, 0]], filtre: { type: 'bandpass', f: [[0, 120], [1, 330], [1.9, 100]], q: 5 } }); } },
  distributeur: { d: 3.0, f: (c, o, R) => { osc(c, o, { type: 'sawtooth', fEnv: [[0, 75], [0.3, 118], [2.2, 118], [2.5, 60]], g: [[0, 0], [0.2, 0.08], [2.2, 0.08], [2.5, 0]] }); bruit(c, o, R, { d: 2.4, couleur: 'rose', g: [[0, 0], [0.3, 0.14], [2.2, 0.14], [2.4, 0]], filtre: { type: 'bandpass', f: 1100, q: 2 } }); for (let i = 0; i < 5; i++) osc(c, o, { fEnv: [[0, 260 - i * 20], [0.09, 120]], t: 0.6 + i * 0.33, g: [[0, 0.22], [0.1, 0]] }); osc(c, o, { type: 'triangle', f: 880, t: 2.6, g: [[0, 0.15], [0.3, 0]] }); } },
  prendre: { d: 0.3, f: (c, o, R) => { bruit(c, o, R, { d: 0.15, couleur: 'rose', g: [[0, 0.3], [0.15, 0]], filtre: { type: 'bandpass', f: 1400, q: 1 } }); osc(c, o, { type: 'triangle', fEnv: [[0.05, 500], [0.2, 800]], t: 0, g: [[0.05, 0.14], [0.28, 0]] }); } },
  grondement: { d: 6, f: (c, o, R) => { bruit(c, o, R, { d: 6, couleur: 'brun', g: [[0, 0], [0.8, 1.0], [3.5, 0.9], [6, 0]], filtre: { type: 'lowpass', f: [[0, 90], [2, 260], [6, 80]] } }); osc(c, o, { type: 'sawtooth', fEnv: [[0, 26], [2, 40], [6, 24]], g: [[0, 0], [1, 0.2], [4, 0.16], [6, 0]] }); for (let i = 0; i < 9; i++) bruit(c, o, R, { d: 0.12, t: 0.5 + R() * 4.5, g: [[0, 0.16], [0.12, 0]], filtre: { type: 'bandpass', f: 500 + R() * 2500, q: 3 } }); } },
  // La porte des étoiles. Des sons à nous, faits de zéro : une masse d'acier qui tourne, un verrou qui claque, l'eau qui jaillit.
  porte_reveil: { d: 3.6, loin: 0.35, f: (c, o, R) => {
    choc(c, o, R, { f0: 118, v: 0.8 }); osc(c, o, { type: 'sawtooth', fEnv: [[0, 34], [2.6, 92, 'exp'], [3.5, 88]], g: [[0, 0], [0.4, 0.16], [2.6, 0.2], [3.5, 0]] }); osc(c, o, { type: 'triangle', fEnv: [[0, 110], [2.6, 392, 'exp'], [3.5, 380]], g: [[0, 0], [0.8, 0.07], [2.5, 0.15], [3.5, 0]] }); osc(c, o, { type: 'triangle', fEnv: [[0, 111], [2.6, 397, 'exp'], [3.5, 384]], g: [[0, 0], [0.8, 0.05], [2.5, 0.12], [3.5, 0]] });
    bruit(c, o, R, { d: 2.4, t: 0.1, g: [[0, 0], [0.06, 0.24], [0.5, 0.13], [2.4, 0]], filtre: { type: 'bandpass', f: [[0, 2600], [2.4, 5200]], q: 0.7 } });
  } },
  chevron: { d: 1.9, loin: 0.45, f: (c, o, R) => {
    osc(c, o, { type: 'sawtooth', fEnv: [[0, 210], [0.11, 620, 'exp']], g: [[0, 0], [0.02, 0.10], [0.10, 0.12], [0.115, 0]] }); bruit(c, o, R, { d: 0.12, couleur: 'rose', g: [[0, 0], [0.1, 0.35], [0.12, 0]], filtre: { type: 'bandpass', f: [[0, 700], [0.11, 2200]], q: 2 } });  // le coin avance
    choc(c, o, R, { t: 0.12, f0: 96, v: 1 }); choc(c, o, R, { t: 0.29, f0: 171, v: 0.42 });                                                                               // il frappe, puis le crochet se ferme
    for (const [f, v] of [[523, 0.10], [527, 0.08], [784, 0.05]]) osc(c, o, { type: 'triangle', f, t: 0.3, g: [[0, 0], [0.05, v], [1.5, 0]] });                             // la lumière monte
  } },
  anneau: { d: 4, boucle: true, f: (c, o, R) => { // l'acier qui glisse sur l'acier, et les dents qui passent
    bruit(c, o, R, { d: 4.6, couleur: 'brun', g: [[0, 0.9], [4.6, 0.9]], filtre: { type: 'bandpass', f: 210, q: 0.9 } }); bruit(c, o, R, { d: 4.6, couleur: 'rose', g: [[0, 0.34], [1.1, 0.48], [2.3, 0.3], [3.4, 0.46], [4.6, 0.34]], filtre: { type: 'bandpass', f: [[0, 520], [1.3, 640], [2.7, 480], [4.6, 520]], q: 2.6 } });
    for (const [f, v] of [[58, 0.10], [116.6, 0.07], [174, 0.045], [349, 0.02]]) osc(c, o, { type: 'sawtooth', f, g: [[0, v], [4.6, v]] });
    for (let i = 0; i < 32; i++) { const t = i * 0.14375, v = 0.10 + (i % 4 === 0 ? 0.09 : 0) + R() * 0.03; bruit(c, o, R, { d: 0.035, t, g: [[0, v], [0.035, 0]], filtre: { type: 'bandpass', f: 1150 + (i % 4) * 90, q: 5 } }); osc(c, o, { type: 'triangle', f: 640 + (i % 4) * 34, t, g: [[0, v * 0.5], [0.07, 0]] }); }
  } },
  vortex: { d: 5.6, loin: 0.5, f: (c, o, R) => {
    bruit(c, o, R, { d: 0.2, couleur: 'rose', g: [[0, 0], [0.17, 0.5], [0.2, 0]], filtre: { type: 'bandpass', f: [[0, 2400], [0.19, 500]], q: 1.4 } });                                                       // l'air est aspiré
    osc(c, o, { fEnv: [[0, 190], [0.5, 46, 'exp']], t: 0.18, g: [[0, 0.7], [1.0, 0]] }); osc(c, o, { type: 'triangle', fEnv: [[0, 420], [0.6, 120, 'exp']], t: 0.18, g: [[0, 0.5], [0.8, 0]] });                       // le coup
    bruit(c, o, R, { d: 2.4, t: 0.18, couleur: 'rose', g: [[0, 2.0], [0.35, 1.7], [0.9, 1.2], [1.6, 0.6], [2.4, 0]], filtre: { type: 'bandpass', f: [[0, 900], [0.3, 2100], [0.8, 1200], [1.5, 480], [2.4, 300]], q: 0.7 } }); // la gerbe sort, puis se retire
    bruit(c, o, R, { d: 1.7, t: 0.2, g: [[0, 0.3], [0.5, 0.22], [1.7, 0]], filtre: { type: 'highpass', f: [[0, 2600], [1.7, 1500]], q: 0.7 } });
    bruit(c, o, R, { d: 0.9, t: 1.05, couleur: 'rose', g: [[0, 0], [0.62, 0.9], [0.72, 0.2], [0.9, 0]], filtre: { type: 'bandpass', f: [[0, 380], [0.65, 1500], [0.9, 500]], q: 1.8 } });                              // elle rentre d'un coup
    for (let i = 0; i < 60; i++) { const t = 0.35 + Math.pow(R(), 1.6) * 4.4, f = 260 + R() * 900; osc(c, o, { fEnv: [[0, f], [0.05 + R() * 0.05, f * (1.5 + R() * 0.8), 'exp']], t, g: [[0, 0], [0.008, 0.16 * (1 - t / 5.6)], [0.1, 0]] }); }     // les bulles
    for (const [f, v] of [[147, 0.14], [220.5, 0.1], [441, 0.05]]) osc(c, o, { type: 'triangle', f, t: 1.4, g: [[0, 0], [0.7, v], [4.1, 0]] });
  } },
  horizon: { d: 8, boucle: true, f: (c, o, R) => { // une nappe d'eau qui frémit, et la lumière qui ronronne dessous
    bruit(c, o, R, { d: 8.6, couleur: 'rose', g: [[0, 0.24], [2, 0.36], [4.3, 0.2], [6.4, 0.34], [8.6, 0.24]], filtre: { type: 'bandpass', f: [[0, 520], [2.2, 820], [4.5, 460], [6.6, 760], [8.6, 520]], q: 2.4 } }); bruit(c, o, R, { d: 8.6, g: [[0, 0.018], [3, 0.03], [8.6, 0.018]], filtre: { type: 'bandpass', f: 3100, q: 0.8 } });
    for (const [f, v] of [[110, 0.07], [165.3, 0.05], [220.6, 0.045], [331, 0.028], [441.5, 0.016]]) { osc(c, o, { type: 'triangle', f, g: [[0, v], [4.3, v * 0.6], [8.6, v]] }); osc(c, o, { f: f * 1.006, g: [[0, v * 0.5], [4.3, v], [8.6, v * 0.5]] }); }
    for (let i = 0; i < 34; i++) { const t = 0.1 + R() * 7.6, f = 300 + R() * 620; osc(c, o, { fEnv: [[0, f], [0.09, f * (1.25 + R() * 0.5), 'exp']], t, g: [[0, 0], [0.02, 0.028 + R() * 0.03], [0.13, 0]] }); }
  } },
  porte_etoiles_ferme: { d: 3.4, loin: 0.5, f: (c, o, R) => {
    bruit(c, o, R, { d: 0.75, couleur: 'rose', g: [[0, 0.3], [0.62, 1.3], [0.7, 0.3], [0.75, 0]], filtre: { type: 'bandpass', f: [[0, 420], [0.66, 2600, 'exp']], q: 1.3 } }); osc(c, o, { type: 'triangle', fEnv: [[0, 440], [0.66, 96, 'exp']], g: [[0, 0.2], [0.6, 0.26], [0.7, 0]] });
    choc(c, o, R, { t: 0.7, f0: 88, v: 1 }); osc(c, o, { fEnv: [[0, 150], [0.4, 48, 'exp']], t: 0.7, g: [[0, 0.34], [0.7, 0]] });
    bruit(c, o, R, { d: 2.2, t: 1.0, g: [[0, 0], [0.08, 0.2], [0.6, 0.1], [2.2, 0]], filtre: { type: 'bandpass', f: [[0, 2400], [2.2, 4800]], q: 0.7 } });
  } },
  traversee: { d: 3.6, f: (c, o, R) => {
    bruit(c, o, R, { d: 3.6, couleur: 'rose', g: [[0, 0], [0.15, 1.1], [0.7, 0.7], [3, 0.8], [3.4, 1.0], [3.6, 0]], filtre: { type: 'bandpass', f: [[0, 400], [0.2, 1700], [1.0, 700], [2.4, 2500], [3.6, 400]], q: 1.2 } });
    for (const [a, b, z, v] of [[92, 330, 64, 0.2], [93.6, 336, 65, 0.18], [276, 990, 190, 0.07], [279, 1003, 194, 0.06]]) osc(c, o, { type: 'triangle', fEnv: [[0, a], [1.8, b, 'exp'], [3.6, z, 'exp']], g: [[0, 0], [0.4, v], [3.2, v], [3.6, 0]] });
    for (let i = 0; i < 40; i++) { const t = R() * 3.2, f = 320 + R() * 1100; osc(c, o, { fEnv: [[0, f], [0.07, f * 1.8, 'exp']], t, g: [[0, 0], [0.008, 0.09], [0.09, 0]] }); }
  } },
  kino: { d: 0.5, f: (c, o) => { osc(c, o, { f: 1320, g: [[0, 0], [0.02, 0.1], [0.12, 0]] }); osc(c, o, { f: 1760, t: 0.16, g: [[0, 0], [0.02, 0.1], [0.3, 0]] }); } },
  donnees: { d: 0.9, f: (c, o, R) => { for (let i = 0; i < 9; i++) osc(c, o, { type: 'square', f: 900 + Math.floor(R() * 8) * 180, t: i * 0.09, g: [[0, 0.05], [0.05, 0.05], [0.06, 0]] }); } },
  tuile: { d: 0.12, f: (c, o, R) => { bruit(c, o, R, { d: 0.05, g: [[0, 0.25], [0.05, 0]], filtre: { type: 'bandpass', f: 1900, q: 3 } }); osc(c, o, { type: 'triangle', f: 420, g: [[0, 0.12], [0.09, 0]] }); } },
  courant: { d: 0.35, f: (c, o) => { osc(c, o, { type: 'sawtooth', fEnv: [[0, 220], [0.3, 660, 'exp']], g: [[0, 0.07], [0.32, 0]] }); osc(c, o, { fEnv: [[0, 440], [0.3, 1320, 'exp']], g: [[0, 0.07], [0.32, 0]] }); } },
  courant_revient: { d: 3.4, f: (c, o, R) => { osc(c, o, { type: 'sawtooth', fEnv: [[0, 28], [2.4, 110, 'exp']], g: [[0, 0], [0.3, 0.2], [2.4, 0.2], [3.2, 0]] }); osc(c, o, { fEnv: [[0, 56], [2.4, 440, 'exp']], g: [[0, 0], [0.5, 0.1], [2.4, 0.15], [3.3, 0]] }); bruit(c, o, R, { d: 3, couleur: 'rose', g: [[0, 0], [2.3, 0.3], [3, 0]], filtre: { type: 'bandpass', f: [[0, 200], [2.4, 3800]], q: 1.5 } }); osc(c, o, { f: 60, t: 2.4, g: [[0, 0.8], [0.5, 0]] }); } },
  goutte: { d: 0.25, f: (c, o) => { osc(c, o, { fEnv: [[0, 620], [0.06, 1500, 'exp'], [0.2, 900]], g: [[0, 0.3], [0.2, 0]] }); } },
  secouer: { d: 0.25, f: (c, o, R) => { bruit(c, o, R, { d: 0.22, couleur: 'rose', g: [[0, 0], [0.04, 0.3], [0.22, 0]], filtre: { type: 'bandpass', f: [[0, 900], [0.1, 2600], [0.22, 1200]], q: 2 } }); } },
  petillement: { d: 3.2, f: (c, o, R) => { bruit(c, o, R, { d: 3.2, g: [[0, 0], [0.3, 0.16], [2.4, 0.12], [3.2, 0]], filtre: { type: 'highpass', f: 4200 } }); for (let i = 0; i < 70; i++) { const t = R() * 3; osc(c, o, { fEnv: [[0, 1800 + R() * 3800], [0.025, 2600 + R() * 4000]], t, g: [[0, 0.05 * (1 - t / 3.4)], [0.03, 0]] }); } } },
  sable_verse: { d: 3.0, boucle: true, f: (c, o, R) => { bruit(c, o, R, { d: 3.5, couleur: 'rose', g: [[0, 0.3], [3.5, 0.3]], filtre: { type: 'bandpass', f: 2800, q: 0.8 } }); } },
  vent: { d: 12, boucle: true, f: (c, o, R) => { bruit(c, o, R, { d: 12.6, couleur: 'rose', g: [[0, 0.3], [3, 0.5], [6, 0.26], [9, 0.46], [12.6, 0.3]], filtre: { type: 'bandpass', f: [[0, 420], [3, 780], [6, 380], [9, 640], [12.6, 420]], q: 1.3 } }); bruit(c, o, R, { d: 12.6, couleur: 'brun', g: [[0, 0.5], [12.6, 0.5]], filtre: { type: 'lowpass', f: 200 } }); } },
  rafale: { d: 3.5, f: (c, o, R) => { bruit(c, o, R, { d: 3.5, couleur: 'rose', g: [[0, 0], [1.2, 0.5], [3.5, 0]], filtre: { type: 'bandpass', f: [[0, 500], [1.2, 1500], [3.5, 400]], q: 2 } }); bruit(c, o, R, { d: 3, t: 0.3, g: [[0, 0], [1, 0.06], [3, 0]], filtre: { type: 'highpass', f: 5000 } }); } },
  tic: { d: 0.08, f: (c, o) => { osc(c, o, { type: 'square', f: 1000, g: [[0, 0.07], [0.05, 0]] }); } },
  alerte_temps: { d: 0.6, f: (c, o) => { osc(c, o, { type: 'square', f: 880, g: [[0, 0.1], [0.12, 0.1], [0.14, 0]] }); osc(c, o, { type: 'square', f: 880, t: 0.25, g: [[0, 0.1], [0.12, 0.1], [0.14, 0]] }); } },
  echec: { d: 3, f: (c, o, R) => { osc(c, o, { type: 'sawtooth', fEnv: [[0, 220], [2.6, 40, 'exp']], g: [[0, 0.2], [2.8, 0]] }); bruit(c, o, R, { d: 3, couleur: 'brun', g: [[0, 0.8], [3, 0]], filtre: { type: 'lowpass', f: 300 } }); } },
  fin_chapitre: { d: 5, f: (c, o) => { [196, 293.66, 392, 587.33, 783.99].forEach((f, i) => { osc(c, o, { type: 'triangle', f, t: i * 0.22, g: [[0, 0], [0.4, 0.12], [4.2 - i * 0.2, 0]] }); osc(c, o, { f: f * 1.003, t: i * 0.22, g: [[0, 0], [0.4, 0.08], [4.2 - i * 0.2, 0]] }); }); } },
  manger: { d: 1.2, f: (c, o, R) => { for (let i = 0; i < 3; i++) bruit(c, o, R, { d: 0.18, t: i * 0.36, couleur: 'rose', g: [[0, 0], [0.03, 0.3], [0.18, 0]], filtre: { type: 'bandpass', f: 600 + R() * 300, q: 2 } }); } },
  mesure: { d: 0.7, f: (c, o) => { osc(c, o, { fEnv: [[0, 700], [0.5, 1400]], g: [[0, 0.08], [0.6, 0]] }); osc(c, o, { type: 'square', f: 1400, t: 0.52, g: [[0, 0.06], [0.12, 0]] }); } },
};

// Ce qu'on entend dans chaque lieu du vaisseau : [souffle de l'air et de la coque, machines au loin, appareils], puis les bruits propres au lieu.
const LIEUX = {
  stases: [0.62, 0.25, 0.55, ['relais']], filtres: [0.5, 0.95, 0.25, ['vapeur', 'tuyau']], couloir: [0.72, 0.42, 0.16, ['sas_lointain']], quartiers: [0.55, 0.2, 0.1, ['tuyau']],
  controle: [0.55, 0.28, 0.9, ['relais']], refectoire: [0.58, 0.3, 0.3, ['goutte']], armurerie: [0.55, 0.26, 0.22, ['relais']], infirmerie: [0.52, 0.2, 0.7, ['relais']],
  observatoire: [0.5, 0.18, 0.6, ['relais']], serres: [0.6, 0.26, 0.16, ['goutte', 'vapeur']], embarquement: [0.8, 0.62, 0.45, ['sas_lointain']],
};
const LOINTAINS = ['coque', 'tuyau', 'sas_lointain', 'relais', 'choc_lointain', 'grincement'];

// Ambiances générées quand la musique n'est pas encore déposée.
const HUMEURS = {
  menu: { base: 110, accords: [[0, 7, 14, 15], [-4, 3, 10, 15], [-7, 0, 7, 12], [-2, 5, 12, 14]], pas: 9, volume: 0.5, clochettes: 0.5, filtre: 900 },
  intro: { base: 73.42, accords: [[0, 7, 12, 15], [0, 8, 12, 15], [-2, 5, 12, 14], [-4, 3, 10, 15]], pas: 10, volume: 0.5, clochettes: 0.2, filtre: 700 },
  vaisseau: { base: 55, accords: [[0, 7, 13], [0, 6, 12], [-1, 7, 14], [0, 7, 15]], pas: 14, volume: 0.36, clochettes: 0.25, filtre: 520 },
  planete: { base: 82.41, accords: [[0, 7, 12, 16], [5, 12, 17, 21], [-3, 7, 12, 16], [2, 9, 14, 19]], pas: 11, volume: 0.42, clochettes: 0.4, filtre: 1500 },
  merveille: { base: 98, accords: [[0, 7, 12, 16, 19], [5, 12, 16, 21], [-3, 4, 12, 19], [0, 7, 14, 19]], pas: 7, volume: 0.6, clochettes: 0.7, filtre: 2200 },
};

/** Le volume de chaque couche. Sans courant, le vaisseau dort : presque plus de machines. Une fois l'air réparé, la ventilation souffle partout. */
function niveauxVaisseau({ lieu, courant, airRepare }) {
  const [souffle, machines, appareils] = LIEUX[lieu] || LIEUX.couloir;
  return { souffle: souffle * 0.62, machines: machines * (courant ? 2.4 : 1.1), appareils: appareils * (courant ? 1.8 : 0.7), ventilation: airRepare ? 0.3 : 0.05 };
}

export class Audio extends Emetteur {
  constructor(reglages) {
    super();
    this.reglages = reglages; this.ctx = null; this.pret = false;
    this.tampons = new Map(); this._enRendu = new Map(); this._boucles = new Set();
    this._musique = null; this._pisteVoulue = null; this._ambiance = null; this._ambVoulue = null;
    reglages.sur('change', (c) => { if (c.startsWith('audio.')) this._volumes(); });
  }

  /** À appeler sur le premier toucher : les navigateurs interdisent le son avant. */
  deverrouiller() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C({ latencyHint: 'interactive' });
    const c = this.ctx;
    this.maitre = c.createGain();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.3;
    this.maitre.connect(comp).connect(c.destination);
    this.bus = {};
    for (const n of ['musique', 'effets', 'ambiance']) { this.bus[n] = c.createGain(); this.bus[n].connect(this.maitre); }
    // Une réverbération fabriquée : donne l'espace du vaisseau.
    this.reverb = c.createConvolver(); this.reverb.buffer = this._impulsion(2.8, 2.2);
    this.envoiReverb = c.createGain(); this.envoiReverb.gain.value = 0.22;
    this.envoiReverb.connect(this.reverb).connect(this.maitre);
    this.bus.effets.connect(this.envoiReverb);
    this._volumes();
    this.pret = true;
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else this.ctx.resume(); });
    if (this._pisteVoulue) { const p = this._pisteVoulue; this._pisteVoulue = null; this.musique(p); }
    if (this._ambVoulue) { const a = this._ambVoulue; this._ambVoulue = null; this.ambiance(a.nom, a.options); }
    this.emettre('pret');
  }

  _impulsion(duree, pente, c = this.ctx) {
    const n = Math.floor(duree * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate), R = alea(7);
    for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch); for (let i = 0; i < n; i++) x[i] = (R() * 2 - 1) * Math.pow(1 - i / n, pente) * (i < 400 ? i / 400 : 1); }
    return b;
  }
  _volumes() {
    if (!this.ctx) return;
    const r = this.reglages, t = this.ctx.currentTime;
    this.maitre.gain.setTargetAtTime(r.lire('audio.general'), t, 0.05);
    this.bus.musique.gain.setTargetAtTime(r.lire('audio.musique'), t, 0.05);
    this.bus.effets.gain.setTargetAtTime(r.lire('audio.effets'), t, 0.05);
    this.bus.ambiance.gain.setTargetAtTime(r.lire('audio.ambiance'), t, 0.05);
  }

  /** Fabrique (une seule fois) le tampon d'un bruitage. */
  async tampon(nom) {
    if (this.tampons.has(nom)) return this.tampons.get(nom);
    if (this._enRendu.has(nom)) return this._enRendu.get(nom);
    const r = RECETTES[nom]; if (!r) { console.warn('Son inconnu :', nom); return null; }
    const p = (async () => {
      const fichier = await this._fichierEffet(nom);
      if (fichier) { this.tampons.set(nom, fichier); return fichier; }
      const marge = r.boucle ? 0.6 : r.loin ? 2.2 : 0;
      const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const oc = new C(1, Math.ceil((r.d + marge) * TAUX), TAUX);
      let graine = 0; for (const ch of nom) graine = (graine * 31 + ch.charCodeAt(0)) >>> 0;
      let sortie = oc.destination;
      if (r.loin) { sortie = oc.createGain(); const echo = oc.createConvolver(), part = oc.createGain(); echo.buffer = this._impulsion(2.6, 2.6, oc); part.gain.value = r.loin; sortie.connect(oc.destination); sortie.connect(echo).connect(part).connect(oc.destination); }
      r.f(oc, sortie, alea(graine || 1));
      let b = await oc.startRendering();
      { const x = b.getChannelData(0); let crete = 0; for (let i = 0; i < x.length; i++) crete = Math.max(crete, Math.abs(x[i])); if (crete > 0.95) for (let i = 0; i < x.length; i++) x[i] *= 0.95 / crete; } // jamais de saturation
      if (r.boucle) {
        // Fondu enchaîné de la queue dans la tête : la boucle n'a pas de couture.
        const n = Math.floor(r.d * TAUX), xf = Math.floor(marge * TAUX) - 2, src = b.getChannelData(0);
        const out = this.ctx.createBuffer(1, n, TAUX), o = out.getChannelData(0);
        for (let i = 0; i < n; i++) o[i] = src[i];
        for (let i = 0; i < xf; i++) { const k = i / xf; o[i] = src[i] * k + src[n + i] * (1 - k); }
        b = out;
      }
      this.tampons.set(nom, b); return b;
    })();
    this._enRendu.set(nom, p);
    return p;
  }
  async _fichierEffet(nom) {
    if (!this._manifeste) {
      this._manifeste = fetch(adresse('audio/effets/manifeste.json')).then((r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? r.json() : {})).catch(() => ({}));
    }
    const m = await this._manifeste; if (!m[nom]) return null;
    try { const r = await fetch(adresse('audio/effets/' + m[nom])); if (!r.ok) return null; return await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { return null; }
  }
  /** Prépare une liste de sons à l'avance (pendant un chargement). */
  async preparer(noms) { if (!this.ctx) return; await Promise.all(noms.map((n) => this.tampon(n))); }

  /** Joue un bruitage une fois. */
  jouer(nom, { volume = 1, hauteur = 1, bus = 'effets', delai = 0, pan = 0, hasard = 0 } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.tampon(nom).then((b) => {
      if (!b) return;
      const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
      s.buffer = b; s.playbackRate.value = hauteur * (1 + (Math.random() * 2 - 1) * hasard); g.gain.value = volume;
      let n = s.connect(g);
      if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = borner(pan, -1, 1); n = n.connect(p); }
      n.connect(this.bus[bus] || this.bus.effets);
      s.start(c.currentTime + delai);
    });
  }

  /** Lance un son en boucle. large : le son vient des deux côtés à la fois. Retourne { volume(v, t), arreter(t) }. */
  boucle(nom, { volume = 1, bus = 'ambiance', hauteur = 1, fondu = 1, large = false } = {}) {
    const etat = { arrete: false, g: null, s: [], volumeVoulu: volume };
    const ctl = {
      volume: (v, t = 0.5) => { etat.volumeVoulu = v; if (etat.g) etat.g.gain.setTargetAtTime(v, this.ctx.currentTime, Math.max(0.01, t / 3)); },
      hauteur: (h, t = 0.5) => { for (const s of etat.s) s.playbackRate.setTargetAtTime(h, this.ctx.currentTime, Math.max(0.01, t / 3)); },
      arreter: (t = 0.8) => {
        if (etat.arrete) return; etat.arrete = true; this._boucles.delete(ctl);
        if (etat.g) { const c = this.ctx; etat.g.gain.setTargetAtTime(0, c.currentTime, t / 4); for (const s of etat.s) try { s.stop(c.currentTime + t + 0.1); } catch { /* déjà arrêté */ } }
      },
    };
    this._boucles.add(ctl);
    if (!this.ctx) return ctl;
    this.tampon(nom).then((b) => {
      if (!b || etat.arrete) return;
      const c = this.ctx; etat.g = c.createGain(); etat.g.gain.value = 0; etat.g.gain.setTargetAtTime(etat.volumeVoulu, c.currentTime, fondu / 3); etat.g.connect(this.bus[bus] || this.bus.ambiance);
      // Large : deux lectures décalées de la même boucle, une de chaque côté.
      for (const cote of large && c.createStereoPanner ? [-0.75, 0.75] : [0]) {
        const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = hauteur * (1 + cote * 0.004); let n = s;
        if (cote) { const p = c.createStereoPanner(); p.pan.value = cote; n = s.connect(p); } n.connect(etat.g); s.start(0, cote > 0 ? b.duration * 0.41 : 0); etat.s.push(s);
      }
    });
    return ctl;
  }

  // ---------- Musique ----------
  /** Vrai si le morceau a été déposé dans public/audio/musique/ (liste faite à la construction du site). */
  async _musiqueDisponible(piste) { return contenu.musiques.includes(`${piste}.mp3`); }
  /** Change de musique : 'menu', 'intro', 'vaisseau', 'planete', 'merveille' ou null. */
  async musique(piste, { fondu = 2.5 } = {}) {
    if (!this.ctx) { this._pisteVoulue = piste; return; }
    if (this._musique?.piste === piste) return;
    const ancienne = this._musique; this._musique = null;
    ancienne?.arreter(fondu);
    if (!piste) return;
    const jeton = { piste, arreter: () => {} }; this._musique = jeton;
    const fichier = HUMEURS[piste] && piste !== 'merveille' ? await this._musiqueDisponible(piste) : false;
    if (this._musique !== jeton) return;
    if (fichier) {
      const a = new window.Audio(adresse(`audio/musique/${piste}.mp3`)); a.loop = true; a.crossOrigin = 'anonymous';
      const src = this.ctx.createMediaElementSource(a), g = this.ctx.createGain(); g.gain.value = 0;
      src.connect(g).connect(this.bus.musique); g.gain.setTargetAtTime(0.9, this.ctx.currentTime, fondu / 3);
      a.play().catch(() => {});
      jeton.arreter = (t = 2) => { g.gain.setTargetAtTime(0, this.ctx.currentTime, t / 4); setTimeout(() => { a.pause(); src.disconnect(); }, (t + 0.5) * 1000); };
    } else {
      jeton.arreter = this._ambianceGeneree(HUMEURS[piste] || HUMEURS.vaisseau, fondu);
    }
  }
  _ambianceGeneree(h, fondu) {
    const c = this.ctx, sortie = c.createGain(); sortie.gain.value = 0; sortie.gain.setTargetAtTime(h.volume, c.currentTime, fondu / 3);
    const filtre = c.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = h.filtre; filtre.Q.value = 0.4;
    const rev = c.createGain(); rev.gain.value = 0.7;
    filtre.connect(sortie); filtre.connect(rev).connect(this.reverb); sortie.connect(this.bus.musique);
    // La réverbération sort sur le bus maître : on la repasse par le volume musique via un gain dédié.
    const voix = [];
    const note = (demi) => h.base * Math.pow(2, demi / 12);
    for (let i = 0; i < 5; i++) {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o1.type = i === 0 ? 'sine' : 'triangle'; o2.type = 'sine'; o2.detune.value = 7 + i * 2;
      g.gain.value = 0; lfo.frequency.value = 0.05 + i * 0.023; lg.gain.value = 0.035;
      lfo.connect(lg).connect(g.gain); o1.connect(g); o2.connect(g); g.connect(filtre);
      o1.start(); o2.start(); lfo.start(); voix.push({ o1, o2, g, lfo });
    }
    let idx = 0, arrete = false; const R = alea(Math.floor(h.base * 100));
    const accord = () => {
      if (arrete) return;
      const a = h.accords[idx % h.accords.length]; idx++;
      const t = c.currentTime;
      voix.forEach((v, i) => {
        if (i < a.length) { const f = note(a[i]); v.o1.frequency.setTargetAtTime(f, t, 1.2); v.o2.frequency.setTargetAtTime(f, t, 1.2); v.g.gain.setTargetAtTime(i === 0 ? 0.16 : 0.09, t, 2.5); }
        else v.g.gain.setTargetAtTime(0, t, 2);
      });
      // Quelques notes cristallines, rares.
      const nb = R() < h.clochettes ? 1 + Math.floor(R() * 2) : 0;
      for (let k = 0; k < nb; k++) {
        const f = note(a[Math.floor(R() * a.length)] + 24 + (R() < 0.3 ? 12 : 0)), td = t + 1 + R() * (h.pas - 2);
        const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, td); g.gain.linearRampToValueAtTime(0.06, td + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, td + 3.5);
        o.connect(g); g.connect(filtre); o.start(td); o.stop(td + 3.6);
      }
    };
    accord(); const minuteur = setInterval(accord, h.pas * 1000);
    return (t = 2.5) => {
      if (arrete) return; arrete = true; clearInterval(minuteur);
      sortie.gain.setTargetAtTime(0, c.currentTime, t / 4); rev.gain.setTargetAtTime(0, c.currentTime, t / 4);
      setTimeout(() => { voix.forEach((v) => { v.o1.stop(); v.o2.stop(); v.lfo.stop(); }); sortie.disconnect(); rev.disconnect(); }, (t + 1) * 1000);
    };
  }

  // ---------- Ambiances de lieu ----------
  /**
   * 'vaisseau', 'planete' ou null. Boucles de fond + sons lointains au hasard.
   * Options du vaisseau : lieu (la zone où l'on est), courant, airRepare. Elles s'ajoutent à celles déjà données.
   */
  ambiance(nom, options = {}) {
    if (!this.ctx) { const v = this._ambVoulue; this._ambVoulue = nom ? { nom, options: { ...(v?.nom === nom ? v.options : null), ...options } } : null; return; }
    if (this._ambiance?.nom === nom) { Object.assign(this._ambiance.options, options); this._ambiance.rafraichir(); return; }
    this._ambiance?.arreter(); this._ambiance = null;
    if (!nom) return;
    const a = { nom, options: { ...options }, boucles: [], minuteur: null };
    const planifier = () => {
      const d = nom === 'vaisseau' ? 3500 + Math.random() * 6500 : 9000 + Math.random() * 12000;
      a.minuteur = setTimeout(() => {
        if (document.hidden) { planifier(); return; }
        if (nom === 'vaisseau') {
          // Un bruit du lieu, un bruit de la coque, ou la ventilation qui tousse. Jamais deux fois le même de suite.
          const r = Math.random(), propres = LIEUX[a.options.lieu]?.[3] || [], liste = (r < 0.4 && propres.length ? propres : r < 0.55 && !a.options.airRepare ? ['ventilation_toux'] : LOINTAINS).filter((x) => x !== a.dernier);
          const son = liste[Math.floor(Math.random() * liste.length)]; if (son) { a.dernier = son; this.jouer(son, { bus: 'ambiance', volume: (son === 'vapeur' ? 0.25 : 0.5) + Math.random() * 0.35, hauteur: 0.8 + Math.random() * 0.45, pan: Math.random() * 1.8 - 0.9 }); }
        } else this.jouer('rafale', { bus: 'ambiance', volume: 0.5 + Math.random() * 0.4, hauteur: 0.8 + Math.random() * 0.5, pan: Math.random() * 2 - 1 });
        planifier();
      }, d);
    };
    if (nom === 'vaisseau') {
      a.boucles.push(this.boucle('bourdon', { volume: 0.55 })); const niveaux = () => niveauxVaisseau(a.options), v = niveaux();
      a.couches = { souffle: this.boucle('souffle', { volume: v.souffle, fondu: 3, large: true }), machines: this.boucle('machines', { volume: v.machines, fondu: 3 }), appareils: this.boucle('appareils', { volume: v.appareils, fondu: 3, large: true }), ventilation: this.boucle('ventilation', { volume: v.ventilation, fondu: 3 }) };
      a.boucles.push(...Object.values(a.couches)); a.rafraichir = () => { const n = niveaux(); for (const k in a.couches) a.couches[k].volume(n[k], 2.4); };
    } else if (nom === 'planete') {
      a.boucles.push(this.boucle('vent', { volume: 0.7 }));
    }
    a.rafraichir ||= () => {};
    a.arreter = () => { clearTimeout(a.minuteur); a.boucles.forEach((b) => b.arreter(1.5)); };
    planifier();
    this._ambiance = a;
  }

  /** Coupe tout ce qui boucle (changement de scène). */
  silence() { for (const b of [...this._boucles]) b.arreter(0.6); this.ambiance(null); }
}
