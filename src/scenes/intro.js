// L'intro « Précédemment dans Stargate » : un film sans voix, un plan par carte, rendu dans Blender.
// Si une vidéo ne peut pas se lire, la carte montre son image fixe (zoom lent), ou à défaut un fond animé.
import './intro.css';
import * as THREE from 'three';
import intro from '../donnees/intro.json';
import contenu from 'virtual:contenu';
import { el, attendre, alea, ecrireTexte } from '../noyau/outils.js';
import { adresse } from '../noyau/adresses.js';
import { Sauvegarde } from '../noyau/sauvegarde.js';
import { bouton } from '../ui/kit.js';
import { glyphesHasard, dessinerGlyphe } from '../ui/glyphes.js';

/** Essaie de charger une image de l'intro. Résout l'URL, ou null si elle n'est pas encore là. */
function chercherImage(nom) {
  if (!contenu.images.includes(`${nom}.webp`)) return Promise.resolve(null); // pas encore déposée
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i.naturalWidth > 8 ? i.src : null); i.onerror = () => res(null); i.src = adresse(`images/intro/${nom}.webp`); });
}

/** Prépare la vidéo d'une carte. Résout l'élément prêt à jouer, ou null (absente, illisible, ou trop lente à venir). */
function preparerVideo(nom) {
  if (!contenu.videos.includes(`${nom}.mp4`)) return Promise.resolve(null);
  return new Promise((res) => {
    const v = el('video', { muted: '', playsinline: '', preload: 'auto', src: adresse(`videos/intro/${nom}.mp4`) }); v.muted = true; v.playsInline = true;
    const fin = (r) => { clearTimeout(garde); res(r); }, garde = setTimeout(() => fin(null), 6000);
    v.addEventListener('canplaythrough', () => fin(v), { once: true }); v.addEventListener('error', () => fin(null), { once: true }); v.load();
  });
}

/** Fond animé de remplacement : étoiles, poussière, et un motif simple selon la carte. */
function fondAnime(cv, motif, teinte, graine) {
  const c = cv.getContext('2d'), R = alea(graine), etoiles = Array.from({ length: 160 }, () => [R(), R(), 0.4 + R() * 1.6, R()]);
  const col = new THREE.Color(teinte), rgb = (a) => `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},${a})`;
  let vivant = true; const t0 = performance.now();
  const dessiner = (m) => {
    if (!vivant) return; requestAnimationFrame(dessiner);
    const W = cv.width, H = cv.height, t = (m - t0) / 1000, u = Math.min(W, H);
    const g = c.createRadialGradient(W * 0.62, H * 0.45, 0, W * 0.62, H * 0.45, W * 0.75); g.addColorStop(0, rgb(0.28)); g.addColorStop(0.45, rgb(0.07)); g.addColorStop(1, '#030507'); c.fillStyle = '#030507'; c.fillRect(0, 0, W, H); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (const [x, y, r, p] of etoiles) { c.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * Math.abs(Math.sin(t * (0.3 + p) + p * 9))})`; c.fillRect(((x * W + t * 6 * r) % W), y * H, r, r); }
    const cx = W * 0.64, cy = H * 0.48; c.lineCap = 'round';
    if (motif === 'anneau' || motif === 'porte') {
      const r = u * 0.3; c.strokeStyle = rgb(0.9); c.lineWidth = u * 0.045; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = 'rgba(5,8,12,.9)'; c.lineWidth = u * 0.006; for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2 + t * 0.05; c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - u * 0.02), cy + Math.sin(a) * (r - u * 0.02)); c.lineTo(cx + Math.cos(a) * (r + u * 0.02), cy + Math.sin(a) * (r + u * 0.02)); c.stroke(); }
      c.fillStyle = rgb(1); for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i / 9) * Math.PI * 2; c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, u * 0.022, 0, Math.PI * 2); c.fill(); }
      if (motif === 'porte') { const e = c.createRadialGradient(cx, cy, 0, cx, cy, r * 0.94); e.addColorStop(0, 'rgba(255,255,255,.85)'); e.addColorStop(0.5 + 0.08 * Math.sin(t * 2), rgb(0.65)); e.addColorStop(1, rgb(0.15)); c.fillStyle = e; c.beginPath(); c.arc(cx, cy, r * 0.9, 0, Math.PI * 2); c.fill(); }
      else { c.fillStyle = '#0a0806'; c.beginPath(); c.moveTo(0, H); c.lineTo(0, cy + r * 0.5); for (let x = 0; x <= W; x += W / 24) c.lineTo(x, cy + r * 0.55 + Math.sin(x * 0.01 + 1) * u * 0.04); c.lineTo(W, H); c.fill(); }
    } else if (motif === 'vaisseau') {
      c.save(); c.translate(cx + Math.sin(t * 0.2) * u * 0.02, cy); c.rotate(-0.18); const L = u * 0.62;
      c.fillStyle = '#07090c'; c.strokeStyle = rgb(0.7); c.lineWidth = u * 0.004; c.beginPath(); c.moveTo(-L * 0.55, 0); c.lineTo(L * 0.1, -L * 0.07); c.lineTo(L * 0.45, -L * 0.2); c.lineTo(L * 0.5, -L * 0.02); c.lineTo(L * 0.42, 0); c.lineTo(L * 0.5, L * 0.03); c.lineTo(L * 0.45, L * 0.1); c.lineTo(L * 0.1, L * 0.05); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = rgb(0.9); for (let i = 0; i < 26; i++) { if ((i * 7 + Math.floor(t * 0.7)) % 5 === 0) continue; c.fillRect(-L * 0.42 + i * L * 0.033, -L * 0.012 + ((i * 13) % 5) * L * 0.006, L * 0.008, L * 0.004); }
      if (motif === 'vaisseau' && Math.sin(t * 2.4) > 0.2) { c.fillStyle = 'rgba(255,60,40,.95)'; c.beginPath(); c.arc(L * 0.3, -L * 0.1, u * 0.008, 0, Math.PI * 2); c.fill(); }
      c.restore();
    } else if (motif === 'caissons') {
      for (let i = 0; i < 6; i++) { const x = W * 0.34 + i * u * 0.2, h = u * 0.5, ouvert = i === 3; c.strokeStyle = rgb(ouvert ? 0.25 : 0.8); c.fillStyle = ouvert ? '#05070a' : rgb(0.12 + 0.04 * Math.sin(t * 1.3 + i)); c.lineWidth = u * 0.006; c.beginPath(); c.roundRect(x, cy - h / 2, u * 0.13, h, u * 0.06); c.fill(); c.stroke(); if (!ouvert) { c.fillStyle = 'rgba(4,8,12,.8)'; c.beginPath(); c.ellipse(x + u * 0.065, cy - h * 0.22, u * 0.03, u * 0.04, 0, 0, Math.PI * 2); c.fill(); c.fillRect(x + u * 0.03, cy - h * 0.14, u * 0.07, h * 0.5); } }
    } else if (motif === 'essaim') {
      const s = c.createRadialGradient(cx, cy, 0, cx, cy, u * 0.3); s.addColorStop(0, 'rgba(255,255,255,.95)'); s.addColorStop(0.2, rgb(0.8)); s.addColorStop(1, rgb(0)); c.fillStyle = s; c.fillRect(0, 0, W, H);
      c.fillStyle = '#05070a'; for (let i = 0; i < 90; i++) { const a = i * 2.4 + t * (0.1 + (i % 7) * 0.02), d = u * (0.12 + ((i * 37) % 100) / 300); c.save(); c.translate(cx + Math.cos(a) * d * 1.5, cy + Math.sin(a) * d * 0.8); c.rotate(a); c.fillRect(-u * 0.012, -u * 0.004, u * 0.024, u * 0.008); c.restore(); }
    } else if (motif === 'glyphes') {
      c.strokeStyle = c.fillStyle = rgb(0.85); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + t * 0.15, allume = i <= Math.floor(t * 0.9) % 10; c.globalAlpha = allume ? 1 : 0.25; dessinerGlyphe(c, i * 4 + 2, cx + Math.cos(a) * u * 0.27 - u * 0.03, cy + Math.sin(a) * u * 0.27 - u * 0.04, u * 0.08, 1.4); } c.globalAlpha = 1;
      c.lineWidth = u * 0.004; c.beginPath(); c.arc(cx, cy, u * 0.18, 0, Math.PI * 2); c.stroke();
    } else { for (let i = 0; i < 3; i++) { c.strokeStyle = rgb(0.25 - i * 0.06); c.lineWidth = u * 0.003; c.beginPath(); c.ellipse(cx, cy, u * (0.2 + i * 0.12), u * (0.07 + i * 0.04), -0.4 + t * 0.02, 0, Math.PI * 2); c.stroke(); } }
    const v = c.createLinearGradient(0, 0, W * 0.6, 0); v.addColorStop(0, 'rgba(3,5,7,.92)'); v.addColorStop(1, 'rgba(3,5,7,0)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  };
  requestAnimationFrame(dessiner);
  return () => { vivant = false; };
}

export async function creer(app) {
  const scene3d = new THREE.Scene(); scene3d.background = new THREE.Color(0x020304);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 10);
  const meta = Sauvegarde.meta(), dejaVue = (meta.intros || 0) >= 1;
  const images = await Promise.all(intro.cartes.map((c) => chercherImage(c.image)));
  let vivant = true, accelere = false, arrets = [];
  const fond = el('div.intro-fond'), texte = el('p.intro-texte'), compteur = el('div.intro-compteur'), bandeHaut = el('div.intro-bande.haut', { html: `<span class="glyphes">${glyphesHasard(40, 3)}</span>` }), bandeBas = el('div.intro-bande.bas', { html: `<span class="glyphes">${glyphesHasard(40, 8)}</span>` });
  const passer = bouton('Passer', { classe: 'secondaire', action: () => finir() }); passer.classList.add('intro-passer'); passer.hidden = !dejaVue;
  const ecran = el('div.ecran.intro', null, [fond, bandeHaut, bandeBas, el('div.intro-zone', null, [compteur, texte]), passer]);
  ecran.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) accelere = true; });

  const videos = new Map(), video = (i) => { if (i < intro.cartes.length && !videos.has(i)) videos.set(i, preparerVideo(intro.cartes[i].image)); return videos.get(i); };
  video(0);

  async function ecrire(cible, phrase) {
    const v = app.reglages.lire('jeu.vitesseTexte');
    await ecrireTexte(phrase.length, 26 / v, (i) => { cible.textContent = phrase.slice(0, i); }, () => vivant && !accelere, () => app.audio.jouer('texte', { volume: 0.14, hauteur: 0.8, hasard: 0.2 }));
  }
  async function tenir(ms) { const fin = performance.now() + ms; accelere = false; while (vivant && performance.now() < fin && !accelere) await attendre(50); accelere = false; }
  async function carte(c, i) {
    const calque = el('div.intro-image'), film = await video(i); video(i + 1); if (!vivant) return;
    if (i === 1) passer.hidden = false;
    if (film) { calque.append(film); film.currentTime = 0; film.play().catch(() => {}); }
    else if (images[i]) { calque.append(el('div.plan.loin', { style: { backgroundImage: `url("${images[i]}")` } }), el('div.plan.pres', { style: { backgroundImage: `url("${images[i]}")` } })); }
    else { const cv = el('canvas', { width: 960, height: 540 }); calque.append(cv); arrets.push(fondAnime(cv, c.motif, c.teinte, i * 31 + 7)); }
    fond.append(calque); requestAnimationFrame(() => requestAnimationFrame(() => calque.classList.add('visible')));
    app.audio.jouer('souffle', { volume: 0.45, hauteur: 0.8 + (i % 4) * 0.08 });
    const sons = (c.sons || []).map(([nom, t, volume]) => setTimeout(() => { if (vivant) app.audio.jouer(nom, { volume }); }, t * 1000));
    compteur.textContent = `${String(i + 1).padStart(2, '0')} / ${intro.cartes.length}`;
    texte.classList.remove('visible'); await attendre(350); texte.textContent = ''; texte.classList.add('visible');
    await ecrire(texte, c.texte);
    if (c.suite) { await tenir((c.pause || 1) * 1000); const s = el('span.suite'); texte.append(el('br'), s); await ecrire(s, c.suite); await tenir(2600); }
    else await tenir(1200 + c.texte.length * 16);
    sons.forEach(clearTimeout);
    setTimeout(() => { calque.classList.remove('visible'); setTimeout(() => { calque.remove(); if (film) { film.pause(); film.removeAttribute('src'); film.load(); } }, 1400); }, 100);
  }
  let termine = false;
  async function finir() {
    if (termine) return; termine = true; vivant = false;
    Sauvegarde.noterMeta({ intros: (meta.intros || 0) + 1 });
    await app.nouvellePartie();
  }
  async function derouler() {
    const titre = el('h1.intro-titre', { texte: intro.titre }); ecran.append(titre);
    await attendre(300); titre.classList.add('visible'); app.audio.jouer('souffle', { volume: 0.6, hauteur: 0.6 });
    await tenir(2600); titre.classList.remove('visible'); await attendre(700); titre.remove();
    for (let i = 0; i < intro.cartes.length && vivant; i++) await carte(intro.cartes[i], i);
    if (vivant) finir();
  }
  return {
    nom: 'intro', scene3d, camera, bloom: { force: 0 }, vignette: 0,
    entrer() { app.racine.append(ecran); requestAnimationFrame(() => requestAnimationFrame(() => ecran.classList.add('visible'))); app.audio.musique('intro'); derouler(); },
    sortir() { vivant = false; },
    liberer() { for (const a of arrets) a(); for (const p of videos.values()) p.then((v) => { if (v) { v.pause(); v.removeAttribute('src'); v.load(); } }); ecran.remove(); },
  };
}
