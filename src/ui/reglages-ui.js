// L'écran des réglages : graphismes, audio, jeu, contrôles. Tout s'applique tout de suite.
import { el } from '../noyau/outils.js';
import { bouton, montrer, reglageChoix, reglageCurseur } from './kit.js';

const pc = (v) => Math.round(v * 100) + ' %';

export function ouvrirReglages(app) {
  return new Promise((resoudre) => {
    const r = app.reglages;
    const corps = el('div.corps');
    const pages = {
      graphismes: () => [
        reglageChoix('Qualité', 'Auto choisit selon ton appareil et s\'adapte.', [['auto', 'Auto'], ['basse', 'Basse'], ['moyenne', 'Moyenne'], ['haute', 'Haute'], ['ultra', 'Ultra']], r.lire('graphismes.qualite'), (v) => r.ecrire('graphismes.qualite', v)),
        reglageCurseur('Échelle de résolution', 'Plus bas : plus fluide, moins net.', { min: 0.5, max: 1, pas: 0.05 }, r.lire('graphismes.echelle'), (v) => r.ecrire('graphismes.echelle', v)),
        reglageChoix('Ombres', null, [[true, 'Oui'], [false, 'Non']], r.lire('graphismes.ombres'), (v) => r.ecrire('graphismes.ombres', v)),
        reglageChoix('Post-traitement', 'Lueurs, vignette, grain.', [[true, 'Oui'], [false, 'Non']], r.lire('graphismes.post'), (v) => r.ecrire('graphismes.post', v)),
        reglageChoix('Images par seconde', 'Affiche le compteur.', [[true, 'Oui'], [false, 'Non']], r.lire('graphismes.fps'), (v) => r.ecrire('graphismes.fps', v)),
      ],
      audio: () => [
        reglageCurseur('Volume général', null, { format: pc }, r.lire('audio.general'), (v) => r.ecrire('audio.general', v)),
        reglageCurseur('Musique', null, { format: pc }, r.lire('audio.musique'), (v) => r.ecrire('audio.musique', v)),
        reglageCurseur('Effets', null, { format: pc }, r.lire('audio.effets'), (v) => { r.ecrire('audio.effets', v); }),
        reglageCurseur('Ambiance', 'Souffle du vaisseau, vent.', { format: pc }, r.lire('audio.ambiance'), (v) => r.ecrire('audio.ambiance', v)),
      ],
      jeu: () => [
        reglageChoix('Vitesse du texte', null, [[0.6, 'Lente'], [1, 'Normale'], [2, 'Rapide']], r.lire('jeu.vitesseTexte'), (v) => r.ecrire('jeu.vitesseTexte', v)),
        reglageChoix('Taille des sous-titres', null, [[0.85, 'Petite'], [1, 'Normale'], [1.3, 'Grande']], r.lire('jeu.tailleSousTitres'), (v) => r.ecrire('jeu.tailleSousTitres', v)),
        reglageChoix('Balancement de la vue', 'La vue suit les pas. À couper si ça donne mal au cœur.', [[true, 'Oui'], [false, 'Non']], r.lire('jeu.balancement'), (v) => r.ecrire('jeu.balancement', v)),
        reglageChoix('Repère de l\'objectif', 'La boussole montre le chemin vers le lieu de l\'objectif, quand Eli le connaît.', [[true, 'Oui'], [false, 'Non']], r.lire('jeu.repere'), (v) => r.ecrire('jeu.repere', v)),
        reglageChoix('Vibrations', null, [[true, 'Oui'], [false, 'Non']], r.lire('jeu.vibrations'), (v) => r.ecrire('jeu.vibrations', v)),
        reglageChoix('Compte à rebours de la porte', 'Le temps pour explorer la planète. Compte pour la prochaine ouverture de la porte.', [['detente', 'Détente · 25 min'], ['normal', 'Normal · 15 min'], ['tendu', 'Tendu · 10 min']], r.lire('jeu.compteARebours'), (v) => r.ecrire('jeu.compteARebours', v)),
      ],
      controles: () => [
        el('div.reglage', null, [el('div.nom', null, ['Tout remettre à zéro', el('small', { texte: 'Revient aux réglages de départ.' })]), el('div.choix', null, [bouton('Valeurs par défaut', { classe: 'secondaire centre', action: () => { r.remettre(); aller('controles'); } })])]),
        reglageCurseur('Sensibilité de la caméra', null, { min: 0.4, max: 2, pas: 0.1, format: (v) => '× ' + v.toFixed(1) }, r.lire('controles.sensibilite'), (v) => r.ecrire('controles.sensibilite', v)),
        reglageChoix('Tourner avec le pouce gauche', 'Pousser le joystick de côté fait aussi tourner la vue. On peut jouer d\'une seule main.', [[true, 'Oui'], [false, 'Non']], r.lire('controles.virage'), (v) => r.ecrire('controles.virage', v)),
        el('div.aide-controles', null, [
          el('div', null, [el('h3', { texte: 'Au doigt' }), el('dl', null, [
            el('dt', { texte: 'Pouce à gauche' }), el('dd', { texte: 'Marcher, et tourner en poussant de côté' }),
            el('dt', { texte: 'Pouce poussé hors du rond' }), el('dd', { texte: 'Courir' }),
            el('dt', { texte: 'Autre doigt' }), el('dd', { texte: 'Regarder. Un geste vif tourne plus' }),
            el('dt', { texte: 'Toucher un objet' }), el('dd', { texte: 'Agir' }),
            el('dt', { texte: 'Bouton flèche' }), el('dd', { texte: 'Sauter' }),
          ])]),
          el('div', null, [el('h3', { texte: 'Clavier et souris' }), el('dl', null, [
            el('dt', { texte: 'Souris' }), el('dd', { texte: 'Regarder (clique dans le jeu pour la prendre)' }),
            el('dt', { texte: 'ZQSD' }), el('dd', { texte: 'Marcher' }),
            el('dt', { texte: 'Flèches' }), el('dd', { texte: 'Avancer, reculer, tourner' }),
            el('dt', { texte: 'Maj' }), el('dd', { texte: 'Courir' }),
            el('dt', { texte: 'Espace' }), el('dd', { texte: 'Sauter' }),
            el('dt', { texte: 'E ou clic' }), el('dd', { texte: 'Agir sur ce que tu regardes' }),
            el('dt', { texte: 'Clic droit' }), el('dd', { texte: 'Viser de près' }),
            el('dt', { texte: 'C' }), el('dd', { texte: 'Changer de personnage' }),
            el('dt', { texte: 'J · Échap' }), el('dd', { texte: 'Journal · Pause' }),
          ])]),
        ]),
      ],
    };
    const noms = { graphismes: 'Graphismes', audio: 'Audio', jeu: 'Jeu', controles: 'Contrôles' };
    const onglets = el('div.onglets', { role: 'tablist' });
    const aller = (k) => {
      for (const o of onglets.children) { o.classList.toggle('actif', o.dataset.k === k); o.setAttribute('aria-selected', o.dataset.k === k); }
      corps.replaceChildren(...pages[k]()); corps.scrollTop = 0;
    };
    for (const k of Object.keys(pages)) onglets.append(el('button.onglet', { type: 'button', role: 'tab', 'data-k': k, texte: noms[k], onclick: () => aller(k) }));
    let fermer;
    const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Réglages' }, [
      el('div.panneau.fenetre', null, [
        el('div.entete', null, [el('h2.titre-ecran', { texte: 'Réglages' }), onglets, bouton('', { classe: 'rond', icone: 'fermer', titre: 'Fermer', action: () => fermer().then(resoudre) })]),
        corps,
      ]),
    ]);
    aller('graphismes');
    fermer = montrer(app.racine, ecran, app.audio);
  });
}
