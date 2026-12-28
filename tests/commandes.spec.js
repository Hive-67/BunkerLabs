// Les commandes tactiles : marcher et tourner en même temps, avec deux pouces, un seul, ou un pouce posé sur les boutons.
import { test, expect } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

/** Joue une suite de gestes. Chaque geste : { id, cible?, pts: [[ms, x, y], ...] }. Rend l'angle tourné (à droite, en degrés) et les mètres parcourus. */
async function gestes(page, liste, duree) {
  return page.evaluate(async ([liste, duree]) => {
    const s = window.__destine.scene, can = document.querySelector('#rendu'), r = can.getBoundingClientRect(), attendre = (ms) => new Promise((f) => setTimeout(f, ms));
    s.joueur.placer(0, 14, 180); s.calerCamera(); const im = s.moteur.rendu.info.render.frame; while (s.moteur.rendu.info.render.frame < im + 12) await attendre(30); const l0 = s.cam.lacetVoulu, suivi = [s.joueur.x, s.joueur.z];
    const heure = () => s.moteur.temps * 1000, t0 = heure(); // le temps du jeu : un appareil lent joue la même chose
    let court = false, avance = 0; // chemin parcouru : en virant, on revient sur ses pas
    const suivre = () => { avance += Math.hypot(s.joueur.x - suivi[0], s.joueur.z - suivi[1]); suivi[0] = s.joueur.x; suivi[1] = s.joueur.z; };
    const envoyer = (g, type, x, y) => { const el = g.cible ? document.querySelector(g.cible) : can; el.dispatchEvent(new PointerEvent(type, { pointerId: g.id, pointerType: 'touch', isPrimary: g.id === 0, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: r.left + x, clientY: r.top + y, bubbles: true, cancelable: true })); };
    await Promise.all(liste.map(async (g) => {
      let [t, x, y] = g.pts[0]; while (heure() - t0 < t) await attendre(16); envoyer(g, 'pointerdown', x, y);
      for (const [t2, x2, y2] of g.pts.slice(1)) { const td = heure() - t0; while (heure() - t0 < t2) { const k = Math.min(1, (heure() - t0 - td) / Math.max(1, t2 - td)); envoyer(g, 'pointermove', x + (x2 - x) * k, y + (y2 - y) * k); court ||= s.joueur.vitesse > 4; suivre(); await attendre(16); } envoyer(g, 'pointermove', x2, y2); [x, y] = [x2, y2]; }
      envoyer(g, 'pointerup', x, y);
    }));
    while (heure() - t0 < duree) await attendre(16); await attendre(200);
    suivre(); return { tourne: ((l0 - s.cam.lacetVoulu) * 180) / Math.PI, avance, court, stick: s.entrees.stick, doigts: s.entrees.doigts.size, ecran: s.hud.occupe };
  }, [liste, duree]);
}

test('Marcher et tourner au doigt', async ({ page }) => {
  await page.goto('/?debug&etape=9'); await page.waitForFunction(() => window.__destine?.scene?.libre && !window.__destine._enTransition, null, { timeout: 90000 });
  await page.evaluate(() => { const a = window.__destine; a.reglages.ecrire('graphismes.qualite', 'basse'); a.reglages.ecrire('graphismes.echelle', 0.5); }); // dessin logiciel : le plus léger possible
  const avancer = (id) => ({ id, pts: [[0, 150, 260], [150, 150, 212], [1700, 150, 212]] }), regarder = (id, cible) => ({ id, cible, pts: [[500, 700, 200], [900, 560, 200], [1000, 560, 200]] });
  // Deux pouces. Certains téléphones donnent le numéro 0 au premier doigt : c'est lui qui bloquait le regard.
  for (const [a, b] of [[1, 2], [0, 1], [5, 0]]) {
    const g = await gestes(page, [avancer(a), regarder(b)], 1800);
    expect(Math.abs(g.tourne), `doigts ${a} et ${b}`).toBeGreaterThan(30); expect(g.avance).toBeGreaterThan(1); expect(g.stick).toBeNull(); expect(g.doigts).toBe(0);
  }
  // Le pouce droit part d'un bouton : la tête tourne, et le bouton ne se déclenche pas.
  const bouton = await gestes(page, [avancer(1), regarder(2, '.hud-boutons button:nth-child(3)')], 1800);
  expect(Math.abs(bouton.tourne)).toBeGreaterThan(30); expect(bouton.ecran).toBe(false);
  // Un seul pouce, poussé en avant et à droite : on avance et la vue tourne à droite.
  const seul = await gestes(page, [{ id: 1, pts: [[0, 150, 260], [150, 190, 222], [1700, 190, 222]] }], 1800);
  expect(seul.tourne).toBeGreaterThan(30); expect(seul.avance).toBeGreaterThan(1);
  // Le pouce droit a visé et reste posé : le gauche poussé de côté fait des pas de côté, la vue ne bouge plus.
  const cote = await gestes(page, [{ id: 2, pts: [[0, 600, 200], [100, 620, 200], [2000, 620, 200]] }, { id: 1, pts: [[300, 150, 260], [450, 200, 255], [1900, 200, 255]] }], 2100);
  expect(Math.abs(cote.tourne)).toBeLessThan(15); expect(cote.avance).toBeGreaterThan(0.4);
  // Tout droit : la vue ne dérive pas.
  const droit = await gestes(page, [avancer(1)], 1800); expect(Math.abs(droit.tourne)).toBeLessThan(2); expect(droit.court).toBe(false);
  // Pouce poussé hors du rond : on court.
  const course = await gestes(page, [{ id: 1, pts: [[0, 150, 260], [150, 150, 160], [1700, 150, 160]] }], 1800); expect(course.court).toBe(true);
  // L'appli passe derrière une autre pendant qu'on marche : au retour, personne ne marche tout seul.
  const seulAuRetour = await page.evaluate(() => { const e = window.__destine.scene.entrees; e.stickId = 0; e.stick = { x: 0, y: 1 }; window.dispatchEvent(new Event('blur')); return e.stick === null && e.stickId === null; }); expect(seulAuRetour).toBe(true);
});
