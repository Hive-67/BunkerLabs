// Mode debug caché : aller à une étape, afficher les images par seconde, remplir les jauges.
// S'active avec ?debug dans l'adresse, en tapant « kino » au clavier, ou par cinq touchers rapides dans le coin en haut à gauche.
import { el } from './noyau/outils.js';

export async function activerDebug(app) {
  if (app.debug) return app.debug;
  const { CHAPITRE } = await import('./histoire/partie.js');
  if (app.debug) return app.debug;
  const d = app.debug = { ips: true };
  const outils = {
    /** Va au début de l'étape n (1 à la dernière). */
    async aller(n) {
      const { Partie } = await import('./histoire/partie.js');
      app.partie?.arreter(); app.partie = new Partie(app, null); app.partie.allerEtape(n); app.partie.sauver();
      await app.aller(app.partie.sceneCourante(), { reprise: true }); return app.partie.etape.id;
    },
    etape: () => (app.partie ? { numero: app.partie.numero, id: app.partie.etape.id, objectif: app.partie.etat.objectif || app.partie.etape.objectif, scene: app.scene?.nom } : null),
    /** Fait une action sur un objet comme si le joueur l'avait choisie (sans marcher). */
    interagir: (objet, action, instance) => app.partie.interagir(objet, action, instance),
    evenement: (nom) => app.partie.evenement(nom),
    /** Pose Eli à un endroit. */
    tp(x, z) { const s = app.scene; s.joueur.placer(x, z, s.joueur.cap * 180 / Math.PI); s._tContours = 0; s.calerCamera?.(); },
    jauges(v = 1) { app.partie.etat.faim = v; app.partie.etat.air = v; },
    temps(s) { if (app.partie.etat.compte !== null) app.partie.etat.compte = s; },
    mesures: () => app.moteur.mesures(),
    etat: () => app.partie?.etat,
  };
  window.__debug = outils;
  // Petit panneau.
  const choix = el('select', { 'aria-label': 'Étape' }); for (let i = 1; i <= CHAPITRE.etapes.length; i++) choix.append(el('option', { value: i, texte: `${i} · ${CHAPITRE.etapes[i - 1].titre}` }));
  const panneau = el('div', { style: { position: 'absolute', left: '6px', bottom: '6px', zIndex: 45, display: 'flex', gap: '4px', font: '12px ui-monospace,monospace', background: 'rgba(0,0,0,.7)', padding: '4px', border: '1px solid #4a6' } }, [
    choix, el('button', { texte: 'Aller', onclick: () => outils.aller(+choix.value), style: { color: '#8f8', border: '1px solid #4a6', padding: '2px 8px' } }),
    el('button', { texte: 'Jauges', onclick: () => outils.jauges(1), style: { color: '#8f8', border: '1px solid #4a6', padding: '2px 8px' } }),
    el('button', { texte: '×', onclick: () => { panneau.hidden = true; }, style: { color: '#8f8', border: '1px solid #4a6', padding: '2px 8px' } }),
  ]);
  app.racine.append(panneau); d.panneau = panneau;
  return d;
}
