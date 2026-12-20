// Gestes du joueur sur la vue 3D : toucher, double toucher, glisser, pincer, tourner à deux doigts ; souris et clavier.
import { Emetteur } from './outils.js';

export class Entrees extends Emetteur {
  constructor(cible) {
    super();
    this.cible = cible; this.actif = true; this.doigts = new Map(); this.touches = new Set();
    this._dernierTap = { t: 0, x: 0, y: 0 }; this._geste = null;
    const o = { passive: false };
    this._h = {
      pointerdown: (e) => this._bas(e), pointermove: (e) => this._bouge(e), pointerup: (e) => this._haut(e), pointercancel: (e) => this._haut(e, true),
      wheel: (e) => { if (!this.actif) return; e.preventDefault(); this.emettre('zoom', Math.exp(e.deltaY * 0.0012)); },
    };
    for (const [k, f] of Object.entries(this._h)) cible.addEventListener(k, f, o);
    this._kd = (e) => { if (e.target.closest?.('input, textarea')) return; this.touches.add(e.code); if (this.actif) this.emettre('touche', e.code, e); };
    this._ku = (e) => this.touches.delete(e.code);
    this._blur = () => this.touches.clear();
    window.addEventListener('keydown', this._kd); window.addEventListener('keyup', this._ku); window.addEventListener('blur', this._blur);
  }
  _pos(e) { const r = this.cible.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, l: r.width, h: r.height }; }
  _bas(e) {
    if (!this.actif) return;
    this.cible.setPointerCapture?.(e.pointerId);
    const p = this._pos(e); this.doigts.set(e.pointerId, { ...p, x0: p.x, y0: p.y, t0: performance.now(), bouton: e.button, type: e.pointerType, bouge: false });
    if (this.doigts.size === 2) { const [a, b] = [...this.doigts.values()]; this._geste = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; a.bouge = b.bouge = true; }
  }
  _bouge(e) {
    const d = this.doigts.get(e.pointerId); if (!d) return;
    const p = this._pos(e), dx = p.x - d.x, dy = p.y - d.y; d.x = p.x; d.y = p.y;
    if (!this.actif) return;
    if (Math.hypot(p.x - d.x0, p.y - d.y0) > (d.type === 'mouse' ? 5 : 10)) d.bouge = true;
    if (this.doigts.size === 1 && d.bouge) {
      if (d.type === 'mouse' && d.bouton === 2) this.emettre('tourner', -dx * 0.006);
      else this.emettre('glisser', dx, dy, p);
    } else if (this.doigts.size === 2 && this._geste) {
      const [a, b] = [...this.doigts.values()], dist = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (this._geste.d > 0) this.emettre('zoom', this._geste.d / Math.max(dist, 1));
      let da = ang - this._geste.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); this.emettre('tourner', -da);
      this._geste.d = dist; this._geste.ang = ang;
    }
  }
  _haut(e, annule = false) {
    const d = this.doigts.get(e.pointerId); if (!d) return;
    this.doigts.delete(e.pointerId); if (this.doigts.size < 2) this._geste = null;
    if (!this.actif || annule || d.bouge || d.bouton === 2) return;
    const maintenant = performance.now(); if (maintenant - d.t0 > 600) return;
    const dt = maintenant - this._dernierTap.t, proche = Math.hypot(d.x - this._dernierTap.x, d.y - this._dernierTap.y) < 40;
    const double = dt < 340 && proche;
    this._dernierTap = { t: double ? 0 : maintenant, x: d.x, y: d.y };
    this.emettre('toucher', { x: d.x, y: d.y, nx: (d.x / d.l) * 2 - 1, ny: -(d.y / d.h) * 2 + 1, double });
  }
  /** Direction demandée au clavier : { x, y } entre -1 et 1 (ZQSD, WASD ou flèches). */
  axe() {
    const t = this.touches; let x = 0, y = 0;
    if (t.has('KeyA') || t.has('KeyQ') || t.has('ArrowLeft')) x -= 1; if (t.has('KeyD') || t.has('ArrowRight')) x += 1;
    if (t.has('KeyW') || t.has('KeyZ') || t.has('ArrowUp')) y += 1; if (t.has('KeyS') || t.has('ArrowDown')) y -= 1;
    return { x, y };
  }
  liberer() {
    for (const [k, f] of Object.entries(this._h)) this.cible.removeEventListener(k, f);
    window.removeEventListener('keydown', this._kd); window.removeEventListener('keyup', this._ku); window.removeEventListener('blur', this._blur);
  }
}
