// Briques d'interface réutilisées partout : boutons, écrans animés, réglages, fenêtres.
import { el } from '../noyau/outils.js';
import { svgGlyphe } from './glyphes.js';

export const ICONES = {
  fermer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  journal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11M9 8h6M9 11h4"/></svg>',
  saut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V5M7 10l5-5 5 5M6 20h12"/></svg>',
  centrer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 6v12M15 6v12"/></svg>',
  examiner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  utiliser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5.5a1.5 1.5 0 013 0V10m0 0V4.5a1.5 1.5 0 013 0V10m0 0V6.5a1.5 1.5 0 013 0V14a7 7 0 01-7 7h-.5a6 6 0 01-4.9-2.6L4 15.2a1.6 1.6 0 012.5-2L9 15.5V11z"/></svg>',
  prendre: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11M7.5 9.5L12 14l4.5-4.5"/><path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3"/></svg>',
  pirater: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L5 13.5h6L10 22l9-12.5h-6.5z"/></svg>',
  manger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11h18a9 9 0 01-18 0z"/><path d="M8 7c0-1.5 1.5-1.5 1.5-3M12 7c0-1.5 1.5-1.5 1.5-3M16 7c0-1.5 1.5-1.5 1.5-3"/></svg>',
  ouvrir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V4a1 1 0 011-1h9v18M14 6l6 1.5V21M2 21h20"/><circle cx="10.5" cy="12" r=".9" fill="currentColor"/></svg>',
  traverser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8M13 8.5l3.5 3.5-3.5 3.5"/></svg>',
  kino: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.6"/><path d="M12 2v3M19 5l-2 2M5 5l2 2"/></svg>',
  verser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l-1.5 7h-6zM10.5 10v3M6 21h12M8 21c0-3 1-5 2.5-8M13 13c1.500 3 2 5 2 8"/></svg>',
  analyser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 001.8 3h10.4a2 2 0 001.8-3l-5-9V3"/><path d="M7.5 15h9"/></svg>',
  lire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5v14l11-7z"/></svg>',
  plein: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
};

/** Un bouton du jeu. */
export function bouton(texte, { glyphe = null, classe = '', icone = null, titre = null, action = null } = {}) {
  const b = el('button.bouton' + (classe ? '.' + classe.trim().split(/\s+/).join('.') : ''), { type: 'button', title: titre, 'aria-label': titre || texte });
  if (glyphe !== null) b.insertAdjacentHTML('beforeend', svgGlyphe(glyphe));
  if (icone) b.insertAdjacentHTML('beforeend', ICONES[icone] || icone);
  if (texte) b.append(el('span', { texte }));
  if (action) b.addEventListener('click', action);
  return b;
}

/** Affiche un écran (classe .ecran) avec sa transition, et retourne une fonction pour le fermer. */
export function montrer(racine, ecran, audio = null, son = 'ui_ouvrir') {
  racine.append(ecran);
  // Deux images d'attente pour que la transition CSS parte de l'état caché.
  requestAnimationFrame(() => requestAnimationFrame(() => ecran.classList.add('visible')));
  if (son) audio?.jouer(son, { volume: 0.5 });
  let ferme = false;
  return (sonFermeture = 'ui_fermer') => new Promise((res) => {
    if (ferme) return res(); ferme = true;
    ecran.classList.remove('visible');
    if (sonFermeture) audio?.jouer(sonFermeture, { volume: 0.5 });
    setTimeout(() => { ecran.remove(); res(); }, 470);
  });
}

/** Sons d'interface sur tous les boutons d'un conteneur. */
export function brancherSons(racine, audio) {
  racine.addEventListener('click', (e) => { if (e.target.closest('button')) audio.jouer('ui_clic', { volume: 0.55 }); });
  racine.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && e.target.closest?.('button.bouton')) audio.jouer('ui_survol', { volume: 0.4 }); }, true);
}

/** Ligne de réglage : une liste de choix (boutons segmentés). */
export function reglageChoix(nom, aide, options, valeur, changer) {
  const groupe = el('div.choix', { role: 'radiogroup', 'aria-label': nom });
  const maj = (v) => { for (const b of groupe.children) { const a = b.dataset.v === String(v); b.classList.toggle('actif', a); b.setAttribute('aria-checked', a); } };
  for (const [v, texte] of options) groupe.append(el('button', { type: 'button', role: 'radio', 'data-v': String(v), texte, onclick: () => { maj(v); changer(v); } }));
  maj(valeur);
  return el('div.reglage', null, [el('div.nom', null, [nom, aide ? el('small', { texte: aide }) : null]), groupe]);
}
/** Ligne de réglage : un curseur. */
export function reglageCurseur(nom, aide, { min = 0, max = 1, pas = 0.05, format = (v) => Math.round(v * 100) + ' %' }, valeur, changer) {
  const sortie = el('output', { texte: format(valeur) });
  const entree = el('input', { type: 'range', min, max, step: pas, value: valeur, 'aria-label': nom });
  const maj = () => { const v = parseFloat(entree.value); entree.style.setProperty('--p', ((v - min) / (max - min)) * 100 + '%'); sortie.textContent = format(v); return v; };
  entree.addEventListener('input', () => changer(maj()));
  maj();
  return el('div.reglage', null, [el('div.nom', null, [nom, aide ? el('small', { texte: aide }) : null]), el('div.curseur', null, [entree, sortie])]);
}

/** Vrai si le navigateur sait mettre la page en plein écran (l'iPhone ne le permet pas). */
export const pleinEcranPossible = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
export const enPleinEcran = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
/** Met le jeu en plein écran, ou en sort. Si le navigateur ne le permet pas, explique comment faire autrement. */
export async function basculerPleinEcran(app) {
  const d = document.documentElement;
  if (!pleinEcranPossible()) { await informer(app, { titre: 'Plein écran', texte: 'Ton navigateur ne permet pas le plein écran ici. Sur iPhone : touche Partager, puis « Sur l\'écran d\'accueil ». Le jeu s\'ouvrira alors sans les barres du navigateur.' }); return false; }
  try {
    if (enPleinEcran()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { await (d.requestFullscreen || d.webkitRequestFullscreen).call(d); screen.orientation?.lock?.('landscape').catch(() => {}); }
  } catch { /* refusé par le navigateur : on ne fait rien */ }
  return enPleinEcran();
}
/** Petite fenêtre d'information, avec un seul bouton. */
export function informer(app, { titre, texte, bouton: libelle = 'Compris' }) {
  return new Promise((res) => {
    let fermer;
    const e = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true' }, [el('div.panneau.fenetre.petite', null, [
      el('h2.titre-ecran', { texte: titre }), el('div.filet'), el('p', { texte }), el('div.actions', null, [bouton(libelle, { classe: 'centre', action: () => fermer().then(res) })]),
    ])]);
    fermer = montrer(app.racine, e, app.audio);
  });
}

/** Petite fenêtre de confirmation. Résout true ou false. */
export function confirmer(app, { titre, texte, oui = 'Oui', non = 'Annuler', danger = false }) {
  return new Promise((res) => {
    let fermer;
    const finir = (v) => { fermer().then(() => res(v)); };
    const e = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true' }, [
      el('div.panneau.fenetre.petite', null, [
        el('h2.titre-ecran', { texte: titre }), el('div.filet'), el('p', { texte }),
        el('div.actions', null, [
          bouton(non, { classe: 'secondaire centre', action: () => finir(false) }),
          bouton(oui, { classe: (danger ? 'danger ' : '') + 'centre', action: () => finir(true) }),
        ]),
      ]),
    ]);
    fermer = montrer(app.racine, e, app.audio);
  });
}
