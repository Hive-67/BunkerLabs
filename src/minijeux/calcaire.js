// Mini-jeu du test du calcaire : le vrai test des géologues. On prélève du sable, on verse trois gouttes
// d'acide chlorhydrique dilué, on secoue, on observe. S'il y a du calcaire, ça mousse.
import './minijeux.css';
import { el, attendre, borner } from '../noyau/outils.js';
import { bouton, montrer } from '../ui/kit.js';

const TEINTES = { calcaire: '#e9e3d2', gypse: '#e4e4e0', sel: '#f1f3f4', sable: '#cfa76a' };
const CONSIGNES = [
  'Glisse le doigt vers le bas pour remplir le tube de sable.',
  'Touche la pipette : trois gouttes d\'acide chlorhydrique dilué à 10 %.',
  'Secoue le téléphone. Ou glisse vite à gauche et à droite.',
  'Observe le tube...',
];

/**
 * @param type 'calcaire' | 'gypse' | 'sel' | 'sable' : ce qu'il y a vraiment dans le sol
 * @param textes les résultats du carnet (donnees/chapitre1.json → planete.analyses)
 * @returns Promise<{ calcaire: boolean, rempli: boolean }>
 */
export function jouerCalcaire(app, type, textes, { peutRemplir = true } = {}) {
  return new Promise((resoudre) => {
    const audio = app.audio; let etape = 0, sable = 0, gouttes = 0, secoue = 0, tObs = 0, vivant = true, penche = 0, mousse = 0;
    const chutes = [], bulles = []; const calcaire = type === 'calcaire';
    const cv = el('canvas', { width: 300, height: 400 }), labo = el('div.labo', null, [cv]), c = cv.getContext('2d');
    const consigne = el('p.consigne', { texte: CONSIGNES[0] }), pas = el('div.etapes-labo', null, [el('i'), el('i'), el('i'), el('i')]), zone = el('div');
    const majPas = () => [...pas.children].forEach((p, i) => { p.className = i < etape ? 'fait' : i === etape ? 'actif' : ''; });
    const bAutoriser = bouton('Activer le capteur de mouvement', { classe: 'secondaire' }); bAutoriser.hidden = true;
    const panneau = el('div.panneau.mj', { 'data-mj': 'calcaire' }, [labo, el('div.cote', null, [el('h2', { texte: 'Test du calcaire' }), pas, consigne, zone, el('div.pousse'), bAutoriser, bouton('Ranger le kit', { classe: 'secondaire', action: () => finir({ calcaire: etape >= 4 && calcaire, rempli: false }) })])]);
    const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Test du calcaire' }, [panneau]);
    const fermer = montrer(app.racine, ecran, audio);
    majPas();

    // ----- Gestes -----
    let doigt = null;
    labo.addEventListener('pointerdown', (e) => {
      labo.setPointerCapture(e.pointerId); doigt = { x: e.clientX, y: e.clientY, sens: 0 };
      if (etape === 1) { const r = labo.getBoundingClientRect(); if ((e.clientY - r.top) / r.height < 0.5) goutte(); }
    });
    labo.addEventListener('pointermove', (e) => {
      if (!doigt) return; const dx = e.clientX - doigt.x, dy = e.clientY - doigt.y; doigt.x = e.clientX; doigt.y = e.clientY;
      if (etape === 0 && dy > 0) { sable = Math.min(1, sable + dy / 260); if (Math.random() < 0.3) audio.jouer('pas_sable', { volume: 0.2, hasard: 0.3 }); if (sable >= 1) suivant(); }
      if (etape === 2 && Math.abs(dx) > 2) { const s = Math.sign(dx); if (s !== doigt.sens) { doigt.sens = s; secouer(0.12 + Math.min(0.1, Math.abs(dx) / 200)); } penche = borner(penche + dx * 0.004, -0.5, 0.5); }
    });
    const lacher = () => { doigt = null; }; labo.addEventListener('pointerup', lacher); labo.addEventListener('pointercancel', lacher);
    function goutte() { if (gouttes + chutes.length >= 3) return; chutes.push({ y: 96, v: 0 }); audio.jouer('ui_clic', { volume: 0.3 }); }
    function secouer(q) { if (etape !== 2) return; secoue = Math.min(1, secoue + q); audio.jouer('secouer', { volume: 0.5, hasard: 0.2 }); if (secoue >= 1) suivant(); }
    // Accéléromètre (avec demande d'autorisation sur iPhone).
    let dernierA = null;
    const surMouvement = (e) => { const a = e.accelerationIncludingGravity || e.acceleration; if (!a || etape !== 2) return; const v = Math.hypot(a.x || 0, a.y || 0, a.z || 0); if (dernierA !== null && Math.abs(v - dernierA) > 7) { secouer(0.16); penche = (Math.random() - 0.5) * 0.8; } dernierA = v; };
    const brancherCapteur = () => window.addEventListener('devicemotion', surMouvement);
    if (typeof DeviceMotionEvent !== 'undefined') {
      if (typeof DeviceMotionEvent.requestPermission === 'function') { bAutoriser.addEventListener('click', async () => { try { if ((await DeviceMotionEvent.requestPermission()) === 'granted') brancherCapteur(); } catch { /* refusé : le glissement suffit */ } bAutoriser.hidden = true; }); }
      else brancherCapteur();
    }

    function suivant() {
      etape++; majPas(); audio.jouer('ui_valide', { volume: 0.4 });
      if (etape < 4) consigne.textContent = CONSIGNES[etape];
      bAutoriser.hidden = !(etape === 2 && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function');
      if (etape === 3) { tObs = 0; if (calcaire) audio.jouer('petillement', { volume: 0.9 }); }
    }
    function resultat() {
      etape = 4; majPas(); const t = textes[type] || textes.sable;
      consigne.textContent = 'Carnet d\'Eli';
      const carnet = el('div.carnet', null, [el('b', { texte: t.resultat }), t.equation ? el('code', { texte: t.equation }) : null, el('span', { texte: t.explication })]);
      zone.replaceChildren(carnet);
      if (calcaire && peutRemplir) {
        const jauge = el('i'), b = bouton('Maintiens pour remplir un conteneur', { classe: 'remplir centre' }); b.append(jauge);
        let t0 = null, boucle = null, anim = null;
        const debut = (e) => { e.preventDefault(); if (t0) return; t0 = performance.now(); boucle = audio.boucle('sable_verse', { volume: 0.5, bus: 'effets', fondu: 0.15 }); const pasA = () => { if (!t0) return; const k = (performance.now() - t0) / 3000; jauge.style.width = Math.min(100, k * 100) + '%'; if (k >= 1) { boucle?.arreter(0.2); t0 = null; audio.jouer('ui_valide', { volume: 0.7 }); finir({ calcaire: true, rempli: true }); return; } anim = requestAnimationFrame(pasA); }; pasA(); };
        const arret = () => { if (!t0) return; t0 = null; boucle?.arreter(0.2); cancelAnimationFrame(anim); jauge.style.width = '0%'; };
        b.addEventListener('pointerdown', debut); b.addEventListener('pointerup', arret); b.addEventListener('pointerleave', arret); b.addEventListener('pointercancel', arret); b.addEventListener('contextmenu', (e) => e.preventDefault());
        zone.append(b);
      } else if (calcaire) zone.append(el('p', { texte: 'Tes quatre conteneurs sont déjà pleins.' }));
    }

    // ----- Dessin du tube -----
    const t0 = performance.now(); let dernier = t0;
    function dessiner(maintenant) {
      if (!vivant) return; requestAnimationFrame(dessiner);
      const dt = Math.min(0.05, (maintenant - dernier) / 1000); dernier = maintenant; const t = (maintenant - t0) / 1000, W = 300, H = 400;
      c.clearRect(0, 0, W, H);
      // Le sol, en bas, d'où vient le sable.
      c.fillStyle = TEINTES[type]; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(0, H); c.lineTo(0, 352); for (let x = 0; x <= W; x += 20) c.lineTo(x, 350 + Math.sin(x * 0.07) * 6); c.lineTo(W, H); c.fill(); c.globalAlpha = 1;
      penche *= 0.9; const cx = 150 + penche * 30, haut = 120, bas = 330, l = 46;
      c.save(); c.translate(cx, bas); c.rotate(penche * 0.5); c.translate(-cx, -bas);
      // Contenu : sable, puis liquide.
      const hSable = sable * 78, hLiq = gouttes * 16;
      c.fillStyle = TEINTES[type]; c.beginPath(); c.roundRect(cx - l / 2 + 3, bas - hSable - 3, l - 6, hSable, [0, 0, 18, 18]); c.fill();
      c.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i < 30; i++) { const gx = cx - l / 2 + 6 + ((i * 37) % (l - 12)), gy = bas - 6 - ((i * 53) % Math.max(1, hSable - 6)); if (hSable > 8) c.fillRect(gx, gy, 2, 2); }
      if (hLiq > 0) { c.fillStyle = 'rgba(190,225,235,.35)'; c.fillRect(cx - l / 2 + 3, bas - hSable - hLiq - 3, l - 6, hLiq); }
      // Effervescence : bulles qui montent et mousse.
      if (etape === 3 || (etape === 4 && calcaire)) {
        if (calcaire) {
          mousse = Math.min(1, mousse + dt * 0.5);
          if (Math.random() < 0.9) bulles.push({ x: cx - l / 2 + 6 + Math.random() * (l - 12), y: bas - 4 - Math.random() * hSable, r: 1.2 + Math.random() * 3, v: 30 + Math.random() * 50 });
          c.fillStyle = 'rgba(255,255,255,.85)'; const hM = mousse * 30; c.beginPath(); for (let i = 0; i < 9; i++) c.arc(cx - l / 2 + 7 + i * 4.4, bas - hSable - hLiq - 3 - hM * (0.6 + 0.4 * Math.sin(t * 6 + i)), 5 + (i % 3), 0, Math.PI * 2); c.fill();
          c.fillRect(cx - l / 2 + 3, bas - hSable - hLiq - 3 - hM * 0.6, l - 6, hM * 0.6);
        }
      }
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1;
      for (let i = bulles.length - 1; i >= 0; i--) { const b = bulles[i]; b.y -= b.v * dt; b.x += Math.sin(t * 9 + i) * 0.4; if (b.y < bas - hSable - hLiq - 12 - mousse * 22) { bulles.splice(i, 1); continue; } c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.stroke(); }
      // Le verre.
      c.strokeStyle = 'rgba(200,235,245,.8)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx - l / 2, haut); c.lineTo(cx - l / 2, bas - 20); c.quadraticCurveTo(cx - l / 2, bas, cx, bas); c.quadraticCurveTo(cx + l / 2, bas, cx + l / 2, bas - 20); c.lineTo(cx + l / 2, haut); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx - l / 2 + 8, haut + 16); c.lineTo(cx - l / 2 + 8, bas - 40); c.stroke();
      c.restore();
      // Étape 0 : flèche vers le bas, et sable qui tombe dans le tube.
      if (etape === 0) { const k = (t * 1.2) % 1; c.strokeStyle = `rgba(111,227,225,${1 - k})`; c.lineWidth = 3; c.beginPath(); c.moveTo(240, 150 + k * 90); c.lineTo(240, 200 + k * 90); c.lineTo(228, 186 + k * 90); c.moveTo(240, 200 + k * 90); c.lineTo(252, 186 + k * 90); c.stroke(); }
      // Pipette et gouttes.
      if (etape === 1 || chutes.length) {
        c.fillStyle = 'rgba(200,235,245,.25)'; c.strokeStyle = 'rgba(200,235,245,.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(142, 20); c.lineTo(158, 20); c.lineTo(155, 74); c.lineTo(151, 92); c.lineTo(149, 92); c.lineTo(145, 74); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#7a4a2a'; c.beginPath(); c.roundRect(138, 2, 24, 20, 8); c.fill();
        c.fillStyle = 'rgba(190,225,235,.6)'; c.fillRect(146, 40, 8, 34 - gouttes * 9);
        if (etape === 1) { c.fillStyle = 'rgba(111,227,225,.9)'; c.font = '600 13px system-ui'; c.textAlign = 'center'; c.fillText('● '.repeat(gouttes) + '○ '.repeat(3 - gouttes), 150, 112 - 6 * Math.abs(Math.sin(t * 3))); }
      }
      for (let i = chutes.length - 1; i >= 0; i--) { const g = chutes[i]; g.v += 900 * dt; g.y += g.v * dt; c.fillStyle = 'rgba(200,235,245,.9)'; c.beginPath(); c.arc(150, g.y, 4, 0, Math.PI * 2); c.fill(); if (g.y > bas - sable * 78 - gouttes * 16 - 6) { chutes.splice(i, 1); gouttes++; audio.jouer('goutte', { volume: 0.6, hauteur: 0.9 + gouttes * 0.1 }); if (gouttes >= 3) suivant(); } }
      // Étape 2 : jauge de secousse.
      if (etape === 2) { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(60, 372, 180, 6); c.fillStyle = '#ffb454'; c.fillRect(60, 372, 180 * secoue, 6); secoue = Math.max(0, secoue - dt * 0.12); }
      if (etape === 3) { tObs += dt; c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(60, 372, 180, 6); c.fillStyle = '#6fe3e1'; c.fillRect(60, 372, 180 * Math.min(1, tObs / 3), 6); if (tObs >= 3) resultat(); }
    }
    requestAnimationFrame(dessiner);

    async function finir(r) { if (!vivant) return; vivant = false; r.observe = etape >= 4 || !!r.observe; window.removeEventListener('devicemotion', surMouvement); await fermer(); resoudre(r); }
    // Pour le test automatique : passe les gestes.
    window.__minijeu = { nom: 'calcaire', type, resoudre: async () => { sable = 1; gouttes = 3; secoue = 1; etape = 3; tObs = 2.9; majPas(); await attendre(400); if (calcaire && peutRemplir) finir({ calcaire: true, rempli: true, observe: true }); else finir({ calcaire, rempli: false, observe: true }); }, abandonner: () => finir({ calcaire: false, rempli: false }) };
  });
}
