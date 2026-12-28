// Gestes du joueur sur la vue 3D : joystick au pouce gauche, regard au doigt droit ; souris capturée et clavier sur ordinateur.
// L'événement « orbite » donne des angles, en radians.
import { Emetteur } from './outils.js';

export class Entrees extends Emetteur {
  constructor(cible) {
    super();
    this.cible = cible; this.actif = true; this.doigts = new Map(); this.touches = new Set();
    this._dernierTap = { t: 0, x: 0, y: 0 }; this._geste = null; this.stick = null; this.vise = false; this.capture = false; this.voulaitCapture = false;
    const o = { passive: false };
    this._h = {
      pointerdown: (e) => this._bas(e), pointermove: (e) => this._bouge(e), pointerup: (e) => this._haut(e), pointercancel: (e) => this._haut(e, true),
      wheel: (e) => { if (!this.actif) return; e.preventDefault(); this.emettre('zoom', Math.exp(e.deltaY * 0.0012)); },
    };
    this._h.contextmenu = (e) => e.preventDefault();
    for (const [k, f] of Object.entries(this._h)) cible.addEventListener(k, f, o);
    // Souris capturée : elle dirige le regard, sans curseur. Échap la rend, et met le jeu en pause.
    this._mm = (e) => { if (this.capture && this.actif && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) this.emettre('orbite', e.movementX * 0.0023, e.movementY * 0.0023); };
    this._plc = () => {
      const avant = this.capture; this.capture = document.pointerLockElement === cible;
      if (this.capture) { this.voulaitCapture = true; document.activeElement?.blur?.(); }
      else { this.vise = false; if (avant && !this._parNous) this.emettre('souris_lachee'); } this._parNous = false;
    };
    document.addEventListener('mousemove', this._mm); document.addEventListener('pointerlockchange', this._plc);
    this._kd = (e) => { if (e.target.closest?.('input, textarea')) return; if (e.code === 'Space' && !e.target.closest?.('button')) e.preventDefault(); this.touches.add(e.code); if (this.actif && !(e.repeat && e.code === 'Space')) this.emettre('touche', e.code, e); };
    this._ku = (e) => this.touches.delete(e.code);
    this._blur = () => { this.touches.clear(); this.vise = false; };
    window.addEventListener('keydown', this._kd); window.addEventListener('keyup', this._ku); window.addEventListener('blur', this._blur);
  }
  _pos(e) { const r = this.cible.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, l: r.width, h: r.height }; }
  _bas(e) {
    if (!this.actif) return;
    if (e.pointerType === 'mouse') {
      if (e.button === 2) this.vise = true;
      if (this.capture) { if (e.button === 0) this.emettre('toucher', { capture: true }); return; }
    }
    this.cible.setPointerCapture?.(e.pointerId);
    const p = this._pos(e); this.doigts.set(e.pointerId, { ...p, x0: p.x, y0: p.y, t0: performance.now(), bouton: e.button, type: e.pointerType, bouge: false, prise: e.pointerType === 'mouse' && e.button === 0, stick: e.pointerType === 'touch' && !this.stickId && p.x < p.l * 0.42 && p.y > p.h * 0.25 });
    if (this.doigts.get(e.pointerId).prise) this.capturer();
    if (this.doigts.get(e.pointerId).stick) this.stickId = e.pointerId;
    if (this.doigts.size === 2 && !this.stickId) { const [a, b] = [...this.doigts.values()]; this._geste = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; a.bouge = b.bouge = true; }
  }
  _bouge(e) {
    const d = this.doigts.get(e.pointerId); if (!d) return;
    const p = this._pos(e), dx = p.x - d.x, dy = p.y - d.y; d.x = p.x; d.y = p.y;
    if (!this.actif) return;
    if (Math.hypot(p.x - d.x0, p.y - d.y0) > (d.type === 'mouse' ? 5 : 10)) d.bouge = true;
    // Le doigt posé à gauche est un joystick : il apparaît là où on touche.
    if (d.stick) {
      if (!d.bouge) return; const R = 58, sx = p.x - d.x0, sy = p.y - d.y0, n = Math.hypot(sx, sy) || 1, k = Math.min(1, n / R);
      this.stick = { x: (sx / n) * k, y: (-sy / n) * k }; this.emettre('stick', { x0: d.x0, y0: d.y0, dx: (sx / n) * k * R, dy: (sy / n) * k * R }); return;
    }
    if ((this.doigts.size === 1 || this.stickId) && d.bouge) {
      if (!this.capture) this.emettre('orbite', dx * 0.0058, dy * 0.0058);
    } else if (this.doigts.size === 2 && this._geste) {
      const [a, b] = [...this.doigts.values()], dist = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (this._geste.d > 0) this.emettre('zoom', this._geste.d / Math.max(dist, 1));
      let da = ang - this._geste.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); this.emettre('tourner', -da);
      this._geste.d = dist; this._geste.ang = ang;
    }
  }
  _haut(e, annule = false) {
    if (e.pointerType === 'mouse' && e.button === 2) this.vise = false;
    const d = this.doigts.get(e.pointerId); if (!d) return;
    this.doigts.delete(e.pointerId); if (d.stick) { this.stickId = null; this.stick = null; this.emettre('stick', null); }
    if (this.doigts.size < 2) this._geste = null;
    if (!this.actif || annule || d.bouge || d.bouton === 2) return;
    const maintenant = performance.now(); if (maintenant - d.t0 > 600) return;
    const dt = maintenant - this._dernierTap.t, proche = Math.hypot(d.x - this._dernierTap.x, d.y - this._dernierTap.y) < 40;
    const double = dt < 340 && proche;
    this._dernierTap = { t: double ? 0 : maintenant, x: d.x, y: d.y };
    this.emettre('toucher', { prise: d.prise, x: d.x, y: d.y, nx: (d.x / d.l) * 2 - 1, ny: -(d.y / d.h) * 2 + 1, double });
  }
  /** Direction demandée : { x, y } entre -1 et 1. Les codes sont ceux des touches physiques : ZQSD et WASD marchent tous les deux. */
  axe() {
    if (this.stick) return this.stick; const t = this.touches; let x = 0, y = 0;
    if (t.has('KeyA') || t.has('ArrowLeft')) x -= 1; if (t.has('KeyD') || t.has('ArrowRight')) x += 1;
    if (t.has('KeyW') || t.has('ArrowUp')) y += 1; if (t.has('KeyS') || t.has('ArrowDown')) y -= 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; } return { x, y };
  }
  get court() { return this.touches.has('ShiftLeft') || this.touches.has('ShiftRight') || (!!this.stick && Math.hypot(this.stick.x, this.stick.y) > 0.92); }
  /** Prend la souris pour diriger le regard. Le navigateur peut refuser : on glisse alors en gardant le bouton appuyé. */
  capturer() { if (this.capture || !this.cible.requestPointerLock) return; try { this.cible.requestPointerLock()?.catch?.(() => {}); } catch { /* refusé */ } }
  relacher() { if (this.capture) { this._parNous = true; document.exitPointerLock(); } }
  liberer() {
    this.relacher(); document.removeEventListener('mousemove', this._mm); document.removeEventListener('pointerlockchange', this._plc);
    for (const [k, f] of Object.entries(this._h)) this.cible.removeEventListener(k, f);
    window.removeEventListener('keydown', this._kd); window.removeEventListener('keyup', this._ku); window.removeEventListener('blur', this._blur);
  }
}
