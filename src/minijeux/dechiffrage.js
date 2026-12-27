// Mini-jeu de déchiffrage (Chloé) : trois anneaux de signes. Tourner un anneau entraîne le suivant.
// Quand les trois sillons sont alignés en haut, la phrase devient lisible. Toujours faisable : on part de la solution et on la mélange.
import './minijeux.css';
import { el, attendre, alea, vibrer } from '../noyau/outils.js';
import { bouton, montrer } from '../ui/kit.js';
import { signeSvg, signesSvg } from '../ui/signes.js';

export const CRANS = 8, ANNEAUX = 3;
/** Positions de départ : 0 partout = résolu. */
export function melanger(graine) { const R = alea(graine); let p; do p = Array.from({ length: ANNEAUX }, () => R.entier(0, CRANS - 1)); while (p.filter((x) => x === 0).length > 0); return p; }
/** Un toucher sur l'anneau i : il avance d'un cran, et l'anneau suivant recule d'un cran. */
export function tournerAnneau(p, i) { const q = [...p]; q[i] = (q[i] + 1) % CRANS; if (i + 1 < ANNEAUX) q[i + 1] = (q[i + 1] + CRANS - 1) % CRANS; return q; }

export function jouerDechiffrage(app, { graine = null } = {}) {
  return new Promise((resoudre) => {
    const g = graine ?? Math.floor(Math.random() * 1e9), audio = app.audio; let p = melanger(g), fini = false; const tours = [...p];
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-120 -120 240 240'); svg.classList.add('anneaux');
    svg.innerHTML = `<path class="fil" d="M0 -118V-24"/><g class="coeur"><circle r="22"/><g transform="translate(-17 -17) scale(.34)">${signeSvg(g % 50 + 1)}</g></g>`;
    const RAYONS = [46, 74, 102], anneaux = RAYONS.map((r, i) => {
      const a = document.createElementNS(NS, 'g'); a.classList.add('anneau'); a.setAttribute('role', 'button'); a.setAttribute('tabindex', '0'); a.setAttribute('aria-label', `Anneau ${i + 1}`);
      let s = `<circle class="piste" r="${r}"/><path class="sillon" d="M-7 ${-r - 12}L0 ${-r + 12}L7 ${-r - 12}"/>`;
      for (let k = 1; k < CRANS; k++) s += `<g transform="rotate(${k * 45}) translate(-10 ${-r - 10}) scale(.2)">${signeSvg((g >> i) % 40 + k * 3 + i * 11)}</g>`;
      a.innerHTML = s; const jouer = () => { if (fini) return; p = tournerAnneau(p, i); tours[i]++; if (i + 1 < ANNEAUX) tours[i + 1]--; audio.jouer('tuile', { volume: 0.45, hauteur: 0.7 + i * 0.12 }); maj(); };
      a.addEventListener('click', jouer); a.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); jouer(); } }); svg.append(a); return a;
    });
    const etat = el('div.etat'), consigne = el('p.consigne', { texte: 'Touche un anneau pour le tourner. Il entraîne le suivant à l\'envers. Aligne les trois sillons en haut.' });
    const bIndice = bouton('Écouter', { classe: 'secondaire', action: indice }); bIndice.hidden = true;
    const zone = el('div.zone-anneaux'); zone.append(svg);
    const panneau = el('div.panneau.mj.dechiffrage', { 'data-mj': 'dechiffrage' }, [zone, el('div.cote', null, [el('h2', { texte: 'Leur écriture' }), consigne, etat, el('div.pousse'), bIndice, bouton('Lâcher prise', { classe: 'secondaire', action: () => finir(false) })])]);
    const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Déchiffrage' }, [panneau]), fermer = montrer(app.racine, ecran, audio);
    const minuteur = setTimeout(() => { if (!fini) bIndice.hidden = false; }, 30000);
    // Toutes les quinze secondes, un spasme brouille les signes un instant.
    const spasme = setInterval(() => { if (fini) return; zone.classList.add('spasme'); app.moteur.effet('pouls', 0.7); vibrer(40, app.reglages); audio.jouer('souffle', { volume: 0.4 }); const s = el('div.hud-signes', { html: signesSvg(4) }); zone.append(s); setTimeout(() => { s.remove(); zone.classList.remove('spasme'); app.moteur.effet('pouls', 0); }, 1500); }, 15000);
    function maj() {
      anneaux.forEach((a, i) => { a.style.transform = `rotate(${tours[i] * 45}deg)`; a.classList.toggle('juste', p[i] === 0); });
      const n = p.filter((x) => x === 0).length; etat.textContent = n === 3 ? 'Je l\'entends' : `Sillons alignés : ${n} / 3`; if (n === 3) gagner();
    }
    async function gagner() { fini = true; panneau.classList.add('gagne'); audio.jouer('souvenir', { volume: 0.6, hauteur: 1.3 }); consigne.textContent = 'Les signes se taisent.'; await attendre(1400); finir(true); }
    /** L'indice montre quel anneau toucher : du plus petit au plus grand, chacun ne dérange que le suivant. */
    function indice() { const i = p.findIndex((x) => x !== 0); if (i < 0 || fini) return; anneaux[i].classList.remove('indice'); void anneaux[i].getBoundingClientRect(); anneaux[i].classList.add('indice'); audio.jouer('ui_valide', { volume: 0.4 }); }
    async function finir(v) { fini = true; clearTimeout(minuteur); clearInterval(spasme); app.moteur.effet('pouls', 0); await fermer(); resoudre(v); }
    window.__minijeu = { nom: 'dechiffrage', resoudre: () => { for (let i = 0; i < ANNEAUX; i++) while (p[i] !== 0) { p = tournerAnneau(p, i); tours[i]++; if (i + 1 < ANNEAUX) tours[i + 1]--; } maj(); }, abandonner: () => finir(false) };
    maj();
  });
}
