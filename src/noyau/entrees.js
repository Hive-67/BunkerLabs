// Gestes du joueur sur la vue 3D : joystick au pouce gauche, regard à l'autre doigt ; souris capturée et clavier sur ordinateur.
// L'événement « orbite » donne des angles, en radians.
import { borner, Emetteur } from './outils.js';

/** Le joystick : rayon du rond, repos au centre, distance où l'on se met à courir, distance où le rond suit le pouce (en pixels). */
export const STICK = { rayon: 56, repos: 7, course: 76, suit: 92 };
/** Le regard au doigt : radians par pixel. Un geste lent vise finement, un geste vif retourne le personnage. */
const REGARD = { base: 0.0066, lent: 0.72, vif: 1.85, debut: 3, tap: 10 };

export class Entrees extends Emetteur {
  constructor(cible) {
    super();
    this.cible = cible; this.actif = true; this.doigts = new Map(); this.touches = new Set(); this._retirer = [];
    // null = aucun doigt. Un doigt peut porter le numéro 0 : ne jamais tester « !this.stickId ».
    this.stickId = null; this.stick = null; this.pousse = false; this._regardeA = 0;
    this._dernierTap = { t: 0, x: 0, y: 0 }; this.vise = false; this.capture = false; this.voulaitCapture = false;
    const o = { passive: false };
    this._ecouter(cible, 'pointerdown', (e) => this._bas(e), o); this._suivre(cible, o);
    this._ecouter(cible, 'wheel', (e) => { if (this.actif) e.preventDefault(); }, o); this._ecouter(cible, 'contextmenu', (e) => e.preventDefault(), o);
    // Souris capturée : elle dirige le regard, sans curseur. Échap la rend, et met le jeu en pause.
    this._ecouter(document, 'mousemove', (e) => { if (this.capture && this.actif && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) this.emettre('orbite', e.movementX * 0.0023, e.movementY * 0.0023); });
    this._ecouter(document, 'pointerlockchange', () => {
      const avant = this.capture; this.capture = document.pointerLockElement === cible;
      if (this.capture) { this.voulaitCapture = true; document.activeElement?.blur?.(); }
      else { this.vise = false; if (avant && !this._parNous) this.emettre('souris_lachee'); } this._parNous = false;
    });
    this._ecouter(window, 'keydown', (e) => { if (e.target.closest?.('input, textarea')) return; if (e.code === 'Space' && !e.target.closest?.('button')) e.preventDefault(); this.touches.add(e.code); if (this.actif && !(e.repeat && e.code === 'Space')) this.emettre('touche', e.code, e); });
    this._ecouter(window, 'keyup', (e) => this.touches.delete(e.code));
    // L'appli passe derrière une autre : plus aucun doigt ni aucune touche ne compte, sinon le personnage marche tout seul au retour.
    this._ecouter(window, 'blur', () => this.toutLacher()); this._ecouter(document, 'visibilitychange', () => { if (document.hidden) this.toutLacher(); });
  }
  _ecouter(el, nom, f, o) { el.addEventListener(nom, f, o); this._retirer.push(() => el.removeEventListener(nom, f, o)); }
  _suivre(el, o) {
    this._ecouter(el, 'pointermove', (e) => this._bouge(e), o); this._ecouter(el, 'pointerup', (e) => this._haut(e), o);
    this._ecouter(el, 'pointercancel', (e) => this._haut(e, true), o); this._ecouter(el, 'lostpointercapture', (e) => this._haut(e, true), o);
  }
  /**
   * Les boutons posés sur la vue (à droite, sous le pouce) : un appui les déclenche, un glissé tourne la tête comme ailleurs.
   * @param {HTMLElement} zone l'élément qui les contient. @param {string} filtre les boutons concernés.
   */
  traverser(zone, filtre) {
    this._ecouter(zone, 'pointerdown', (e) => { if (this.actif && e.pointerType === 'touch' && e.target.closest?.(filtre)) this._poser(e, { stick: false, bouton: true }); });
    this._suivre(zone); this._ecouter(zone, 'click', (e) => { if (performance.now() - (this._glisse || -1e9) < 80 && e.detail && e.target.closest?.(filtre)) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  _pos(e) { const r = this.cible.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, l: r.width, h: r.height }; }
  _poser(e, plus) { const p = this._pos(e), d = { ...p, x0: p.x, y0: p.y, t0: performance.now(), t: e.timeStamp, v: 0, type: e.pointerType, bouge: false, ...plus }; this.doigts.set(e.pointerId, d); return d; }
  _bas(e) {
    if (!this.actif) return; const souris = e.pointerType === 'mouse';
    if (souris) {
      if (e.button === 2) this.vise = true;
      if (this.capture) { if (e.button === 0) this.emettre('toucher', { capture: true }); return; }
    }
    try { this.cible.setPointerCapture?.(e.pointerId); } catch { /* doigt déjà levé */ }
    const p = this._pos(e), stick = !souris && this.stickId === null && p.x < p.l * 0.45 && p.y > p.h * 0.2;
    const d = this._poser(e, { droit: e.button === 2, prise: souris && e.button === 0, stick });
    if (d.prise) this.capturer(); if (stick) this.stickId = e.pointerId;
  }
  _bouge(e) {
    const d = this.doigts.get(e.pointerId); if (!d) return;
    const p = this._pos(e), dx = p.x - d.x, dy = p.y - d.y, ms = Math.max(4, e.timeStamp - d.t); d.x = p.x; d.y = p.y; d.t = e.timeStamp;
    if (!this.actif) return; const loin = Math.hypot(p.x - d.x0, p.y - d.y0);
    if (d.stick) { this._majStick(d); return; }
    if (loin > (d.type === 'mouse' ? 5 : REGARD.tap)) d.bouge = true;
    // La tête suit le doigt presque tout de suite, bien avant qu'on sache si c'était un simple appui. Rien du geste n'est perdu.
    let gx = dx, gy = dy; if (!d.regarde) { if (loin < REGARD.debut) return; const k = 1 - REGARD.debut / loin; d.regarde = true; gx = (p.x - d.x0) * k; gy = (p.y - d.y0) * k; }
    if (this.capture) return; this._regardeA = performance.now();
    if (d.type === 'mouse') { this.emettre('orbite', gx * 0.0058, gy * 0.0058); return; }
    d.v += (Math.hypot(gx, gy) / ms - d.v) * Math.min(1, ms / 40); // vitesse du doigt, en pixels par milliseconde, lissée
    const k = REGARD.base * borner(REGARD.lent + d.v * 0.85, REGARD.lent, REGARD.vif); this.emettre('orbite', gx * k, gy * k);
  }
  /** Le doigt posé à gauche est un joystick : il apparaît là où on touche. Au-delà du rond on court ; plus loin encore, le rond suit le pouce. */
  _majStick(d) {
    let sx = d.x - d.x0, sy = d.y - d.y0, n = Math.hypot(sx, sy); if (n < STICK.repos && !this.stick) return; d.bouge = true;
    if (n > STICK.suit) { const k = 1 - STICK.suit / n; d.x0 += sx * k; d.y0 += sy * k; sx = d.x - d.x0; sy = d.y - d.y0; n = STICK.suit; }
    const u = n || 1, force = borner((n - STICK.repos) / (STICK.rayon - STICK.repos), 0, 1); this.stick = { x: (sx / u) * force, y: (-sy / u) * force };
    // Courir demande une poussée franche, et tient tant que le pouce reste au bord.
    this.pousse = n > STICK.course || (this.pousse && n > STICK.rayon * 0.9); const r = Math.min(n, STICK.rayon);
    this.emettre('stick', { x0: d.x0, y0: d.y0, dx: (sx / u) * r, dy: (sy / u) * r, court: this.court && this.stick.y > 0.3 });
  }
  _haut(e, annule = false) {
    if (e.pointerType === 'mouse' && e.button === 2) this.vise = false;
    const d = this.doigts.get(e.pointerId); if (!d) return;
    this.doigts.delete(e.pointerId); if (d.stick) this._lacherStick();
    if (d.bouton) { if (d.bouge) this._glisse = performance.now(); return; }
    if (!this.actif || annule || d.bouge || d.droit) return;
    const maintenant = performance.now(); if (maintenant - d.t0 > 600) return;
    const dt = maintenant - this._dernierTap.t, proche = Math.hypot(d.x - this._dernierTap.x, d.y - this._dernierTap.y) < 40;
    const double = dt < 340 && proche;
    this._dernierTap = { t: double ? 0 : maintenant, x: d.x, y: d.y };
    this.emettre('toucher', { prise: d.prise, x: d.x, y: d.y, nx: (d.x / d.l) * 2 - 1, ny: -(d.y / d.h) * 2 + 1, double });
  }
  _lacherStick() { this.stickId = null; this.stick = null; this.pousse = false; this.emettre('stick', null); }
  toutLacher() { this.touches.clear(); this.vise = false; this.doigts.clear(); if (this.stickId !== null) this._lacherStick(); }
  /** Vrai tant qu'un doigt dirige le regard, même immobile, et juste après : le pouce gauche fait alors des pas de côté au lieu de tourner. */
  get regarde() { for (const d of this.doigts.values()) if (d.regarde) return true; return performance.now() - this._regardeA < 260; }
  /** Direction demandée : { x, y } entre -1 et 1. Les codes sont ceux des touches physiques : ZQSD et WASD marchent tous les deux. */
  axe({ fleches = true } = {}) {
    if (this.stick) return this.stick; const t = this.touches; let x = 0, y = 0;
    if (t.has('KeyA') || (fleches && t.has('ArrowLeft'))) x -= 1; if (t.has('KeyD') || (fleches && t.has('ArrowRight'))) x += 1;
    if (t.has('KeyW') || t.has('ArrowUp')) y += 1; if (t.has('KeyS') || t.has('ArrowDown')) y -= 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; } return { x, y };
  }
  /** Les flèches gauche et droite tournent la tête : -1, 0 ou 1. */
  get tourne() { const t = this.touches; return (t.has('ArrowRight') ? 1 : 0) - (t.has('ArrowLeft') ? 1 : 0); }
  get court() { return this.touches.has('ShiftLeft') || this.touches.has('ShiftRight') || (!!this.stick && this.pousse); }
  /** Prend la souris pour diriger le regard. Le navigateur peut refuser : on glisse alors en gardant le bouton appuyé. */
  capturer() { if (this.capture || !this.cible.requestPointerLock) return; try { this.cible.requestPointerLock()?.catch?.(() => {}); } catch { /* refusé */ } }
  relacher() { if (this.capture) { this._parNous = true; document.exitPointerLock(); } }
  liberer() { this.relacher(); for (const f of this._retirer) f(); this._retirer = []; }
}
