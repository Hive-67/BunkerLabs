// Réglages du joueur : sauvegardés dans le navigateur, appliqués sans redémarrer.
import { Emetteur } from './outils.js';

const CLE = 'destine.reglages.v1';

export const DEFAUTS = {
  graphismes: { qualite: 'auto', echelle: 1, ombres: true, post: true, fps: false },
  audio: { general: 0.8, musique: 0.7, effets: 0.85, ambiance: 0.7 },
  jeu: { vitesseTexte: 1, tailleSousTitres: 1, vibrations: true, compteARebours: 'normal', balancement: true, repere: true },
  controles: { sensibilite: 1, virage: true },
};

/** Durée du compte à rebours de la porte, en secondes. */
export const DUREES_PORTE = { detente: 25 * 60, normal: 15 * 60, tendu: 10 * 60 };

export class Reglages extends Emetteur {
  constructor() {
    super();
    this.valeurs = structuredClone(DEFAUTS);
    try {
      const lu = JSON.parse(localStorage.getItem(CLE) || 'null');
      if (lu) for (const g of Object.keys(DEFAUTS)) Object.assign(this.valeurs[g], lu[g] || {});
    } catch { /* réglages illisibles : on garde les défauts */ }
  }
  lire(chemin) { const [g, k] = chemin.split('.'); return this.valeurs[g][k]; }
  ecrire(chemin, v) {
    const [g, k] = chemin.split('.');
    if (this.valeurs[g][k] === v) return;
    this.valeurs[g][k] = v;
    try { localStorage.setItem(CLE, JSON.stringify(this.valeurs)); } catch { /* stockage plein ou interdit */ }
    this.emettre('change', chemin, v);
  }
  remettre() {
    for (const g of Object.keys(DEFAUTS)) for (const k of Object.keys(DEFAUTS[g])) this.ecrire(`${g}.${k}`, DEFAUTS[g][k]);
  }
}
