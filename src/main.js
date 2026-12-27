// Démarrage du jeu : moteur, audio, réglages, puis le lanceur. Les autres scènes se chargent à la demande.
import './style.css';
import { Moteur } from './noyau/moteur.js';
import { Audio } from './noyau/audio.js';
import { Reglages } from './noyau/reglages.js';
import { Sauvegarde } from './noyau/sauvegarde.js';
import { el, attendre, estTactile } from './noyau/outils.js';
import { brancherSons } from './ui/kit.js';

const SCENES = {
  lanceur: () => import('./scenes/lanceur.js'),
  intro: () => import('./scenes/intro.js'),
  vaisseau: () => import('./scenes/vaisseau.js'),
  planete: () => import('./scenes/planete.js'),
};

const conteneur = document.getElementById('jeu');
const racine = document.getElementById('ui');
const chargement = document.getElementById('chargement');
const barre = document.getElementById('chargement-barre');
const etat = document.getElementById('chargement-etat');

const reglages = new Reglages();
const audio = new Audio(reglages);
const moteur = new Moteur(document.getElementById('rendu'), conteneur, reglages);

const fondu = el('div#fondu');
const tourner = el('div#tourner', { role: 'alert' }, [el('div.tel'), el('p', { texte: 'Tourne ton téléphone' }), el('small', { texte: 'DESTINÉ se joue en paysage.' })]);
const ips = el('div#ips', { hidden: true });
racine.append(fondu, tourner, ips);

const app = {
  moteur, audio, reglages, racine, conteneur, partie: null, scene: null, debug: null,
  /** Barre de chargement plein écran. progres : 0 à 1, ou null pour la cacher. */
  chargement(progres, texte = null) {
    if (progres === null) { chargement.classList.add('parti'); return; }
    chargement.classList.remove('parti');
    barre.style.width = Math.round(progres * 100) + '%';
    if (texte) etat.textContent = texte;
  },
  /** Fondu au noir (true) ou retour à l'image (false). */
  async fondu(noir, { blanc = false, duree = 700 } = {}) {
    fondu.style.transitionDuration = duree + 'ms';
    fondu.classList.toggle('blanc', blanc);
    fondu.classList.toggle('noir', noir);
    await attendre(duree + 30);
  },
  /** Change de scène avec un fondu. */
  async aller(nom, options = {}) {
    // Un seul changement de scène à la fois : une deuxième demande attend la fin de la première.
    if (app._enTransition && app._cible === nom) return; // double clic : on ne relance pas la même scène
    while (app._enTransition) await attendre(60);
    app._enTransition = true; app._cible = nom;
    try {
      const vortex = options.transition === 'vortex';
      await app.fondu(true, { blanc: vortex || !!options.blanc, duree: options.duree ?? (vortex ? 350 : 700) });
      const ancienne = app.scene;
      moteur.definirScene(null);
      ancienne?.liberer?.();
      audio.silence();
      if (vortex) {
        // Le court tunnel entre les deux portes, puis un éclair blanc.
        const { creer } = await import('./scenes/vortex.js'); const tunnel = await creer(app);
        moteur.definirScene(tunnel); await app.fondu(false, { blanc: true, duree: 250 });
        await attendre(2400);
        await app.fondu(true, { blanc: true, duree: 350 }); moteur.definirScene(null); tunnel.liberer();
      }
      for (const k of ['trouble', 'chaleur', 'desat', 'pouls']) moteur.effet(k, 0);
      const module = await SCENES[nom]();
      app.scene = await module.creer(app, options);
      document.body.classList.toggle('en-jeu', nom !== 'lanceur'); // le bandeau BunkerLabs ne se montre qu'au lanceur
      moteur.definirScene(app.scene);
      app.chargement(null);
      await attendre(60);
      await app.fondu(false, { blanc: vortex || !!options.blanc, duree: options.dureeRetour ?? 900 });
    } catch (e) {
      console.error('Changement de scène impossible :', e);
      app.chargement(null);
      throw e;
    } finally { app._enTransition = false; }
  },
  /** Reprend la partie sauvegardée. */
  async continuer() {
    const s = Sauvegarde.lire(); if (!s) return app.aller('intro');
    const { Partie } = await import('./histoire/partie.js');
    app.partie = new Partie(app, s);
    return app.aller(app.partie.sceneCourante(), { reprise: true });
  },
  /** Commence une partie neuve (après l'intro). */
  async nouvellePartie(options = {}) {
    const { Partie } = await import('./histoire/partie.js');
    app.partie = new Partie(app, null);
    return app.aller('vaisseau', options);
  },
  async retourLanceur() { app.partie?.arreter(); app.partie = null; return app.aller('lanceur'); },
};
window.__destine = app;

// Le son démarre au premier toucher (règle des navigateurs).
const deverrouiller = () => audio.deverrouiller();
for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, deverrouiller, { passive: true });
brancherSons(racine, audio);

// Paysage obligatoire sur téléphone.
function verifierOrientation() {
  const portrait = conteneur.clientHeight > conteneur.clientWidth * 1.05;
  tourner.classList.toggle('visible', portrait && (estTactile() || conteneur.clientWidth < 520));
}
moteur.sur('taille', verifierOrientation); window.addEventListener('orientationchange', verifierOrientation); verifierOrientation();

// Compteur d'images par seconde.
let cumul = 0;
moteur.chaqueImage((dt) => {
  const voulu = reglages.lire('graphismes.fps') || app.debug?.ips;
  if (ips.hidden === voulu) ips.hidden = !voulu;
  if (!voulu) return;
  cumul += dt; if (cumul < 0.4) return; cumul = 0;
  const m = moteur.mesures(); ips.textContent = `${m.ips} i/s · ${m.appels} appels · ${(m.triangles / 1000).toFixed(0)}k tri · ×${m.densite}`;
});

// Mode debug caché : taper « kino », ou cinq touchers rapides dans le coin en haut à gauche.
let frappe = '', coups = [];
const ouvrirDebug = async () => { const { activerDebug } = await import('./debug.js'); const d = await activerDebug(app); d.panneau.hidden = false; };
window.addEventListener('keydown', (e) => { frappe = (frappe + e.key).slice(-4).toLowerCase(); if (frappe === 'kino') ouvrirDebug(); });
conteneur.addEventListener('pointerdown', (e) => { const r = conteneur.getBoundingClientRect(); if (e.clientX - r.left > 70 || e.clientY - r.top > 70) { coups = []; return; } const t = performance.now(); coups = coups.filter((x) => t - x < 2500); coups.push(t); if (coups.length >= 5) { coups = []; ouvrirDebug(); } }, true);

// Empêche le zoom et le menu du navigateur pendant le jeu.
conteneur.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

async function demarrer() {
  app.chargement(0.2, 'Réveil des systèmes');
  moteur.demarrer();
  const params = new URLSearchParams(location.search);
  if (params.has('debug')) { const { activerDebug } = await import('./debug.js'); await activerDebug(app); }
  if (params.has('net')) moteur.sansAdaptation = true; // captures : pas de baisse automatique de résolution
  if (params.has('debug') && params.get('etape')) {
    // Raccourci de test : ?debug&etape=7 ouvre directement le jeu au début de l'étape 7.
    app.chargement(null); window.__destinePret = true;
    await window.__debug.aller(+params.get('etape')); return;
  }
  app.chargement(0.6, 'Calcul de la galaxie');
  await attendre(30);
  try { await document.fonts.load('300 20px "Exo 2 Variable"'); } catch { /* la police de secours fera l'affaire */ }
  const module = await SCENES.lanceur();
  app.scene = await module.creer(app);
  app.chargement(1, 'Prêt');
  moteur.definirScene(app.scene);
  await attendre(250);
  app.chargement(null);
  window.__destinePret = true;
}
demarrer().catch((e) => { console.error(e); etat.textContent = 'Le jeu n\'a pas pu démarrer. Recharge la page.'; });
