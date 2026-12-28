// La télécommande du kino : un boîtier tenu en main. On y choisit une adresse, on la compose, et ses six cases s'allument avec les verrous de la porte.
// Tous les textes viennent de donnees/chapitre1.json (planete.telecommande).
import './telecommande.css';
import { el } from '../noyau/outils.js';
import { bouton, montrer } from './kit.js';
import { svgGlyphe } from './glyphes.js';
import { dessinDuGlyphe } from '../monde/porte-etoiles.js';

const cases = (adresse, classe = '') => el('div.tc-cases' + classe, null, adresse.map((g) => { const i = el('i'); i.innerHTML = svgGlyphe(dessinDuGlyphe(g)); return i; }));

export class Telecommande {
  constructor(app, textes) { this.app = app; this.t = textes; }

  /** Ouvre le boîtier. Rend l'adresse composée (six glyphes), ou null si le joueur la range. */
  choisir() {
    const { t, app } = this;
    return new Promise((resoudre) => {
      let choix = t.adresses.find((a) => a.portee), fini = false;
      const message = el('p.tc-message', { texte: t.consigne, 'aria-live': 'polite' }), liste = el('div.tc-liste', { role: 'radiogroup', 'aria-label': t.titre });
      const maj = () => { for (const b of liste.children) { const oui = b._a === choix; b.classList.toggle('actif', oui); b.setAttribute('aria-checked', oui); } };
      for (const a of t.adresses) {
        const b = el('button.tc-adresse' + (a.portee ? '' : '.morte'), { type: 'button', role: 'radio' }, [el('span.tc-nom', null, [el('b', { texte: a.nom }), el('small', { texte: a.etat })]), cases(a.glyphes)]);
        b._a = a; b.addEventListener('click', () => { if (a.portee) { choix = a; message.textContent = t.consigne; message.classList.remove('refus'); maj(); } else { message.textContent = t.refus; message.classList.add('refus'); app.audio.jouer('porte_refus', { volume: 0.4 }); } });
        liste.append(b);
      }
      const finir = async (v) => { if (fini) return; fini = true; window.removeEventListener('keydown', touche); await fermer(); resoudre(v); };
      const touche = (e) => { if (e.code === 'Escape') { e.preventDefault(); finir(null); } };
      const composer = bouton(t.composer, { classe: 'tc-composer', action: () => finir(choix.glyphes) });
      const boitier = el('div.telecommande', { 'data-tc': 'choix' }, [el('div.tc-ecran', null, [el('h2', { texte: t.titre }), liste, message]), el('div.tc-boutons', null, [composer, bouton(t.ranger, { classe: 'secondaire', action: () => finir(null) })])]);
      const ecran = el('div.ecran.tc-fond', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t.titre }, [boitier]), fermer = montrer(app.racine, ecran, app.audio);
      window.addEventListener('keydown', touche); maj(); composer.focus({ preventScroll: true });
    });
  }

  /** Pendant que la porte tourne, le boîtier reste en bas de l'écran. */
  suivre(adresse) {
    this.etat = el('span', { texte: this.t.composition }); this.cases = cases(adresse, '.grandes');
    this.mini = el('div.telecommande.mini', { role: 'status' }, [el('div.tc-ecran', null, [this.etat, this.cases])]);
    this.app.racine.append(this.mini); requestAnimationFrame(() => requestAnimationFrame(() => this.mini?.classList.add('visible')));
  }
  allumer(k) { this.cases?.children[k]?.classList.add('allume'); }
  ouverte() { if (!this.mini) return; this.etat.textContent = this.t.ouverte; this.mini.classList.add('ouverte'); }
  ranger() { const m = this.mini; if (!m) return; this.mini = null; m.classList.remove('visible'); setTimeout(() => m.remove(), 500); }
}
