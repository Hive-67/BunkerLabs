// La porte des étoiles : elle s'éteint dès qu'on l'a passée, six chevrons la rouvrent, avec la télécommande du kino.
import { test, expect } from '@playwright/test';

const libre = (page, nom) => page.waitForFunction((n) => { const a = window.__destine; return a?.scene?.nom === n && a.scene.libre && !a._enTransition && !a.partie?._transition && a.partie?.etat.debutFait; }, nom, { timeout: 180000 });
const porte = (page) => page.evaluate(() => { const s = window.__destine.scene; return { ouverte: s.porte.active, verrous: s.porte.chevrons.filter((c) => c.allume).length, actions: s.interactifs.get('porte')?.actions().map((a) => a.id) }; });

test('la porte s\'éteint après le passage, et la télécommande du kino la rouvre en six chevrons', async ({ page }) => {
  const erreurs = []; page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); }); page.on('pageerror', (e) => erreurs.push(String(e)));
  await page.goto('/?debug&net&etape=13'); await libre(page, 'planete');
  // À l'arrivée, elle s'est éteinte. Sans le calcaire, on ne peut que l'examiner, et passer dans l'anneau vide ne fait rien.
  await page.waitForFunction(() => window.__destine.scene.porte.chevrons.every((c) => !c.allume), null, { timeout: 60000 });
  expect(await porte(page)).toEqual({ ouverte: false, verrous: 0, actions: ['examiner'] });
  await page.evaluate(() => window.__debug.tp(0, 0.2)); await page.waitForTimeout(1500);
  expect(await page.evaluate(() => [window.__destine.scene.nom, window.__debug.etape().numero])).toEqual(['planete', 13]);

  // Au retour, même avec une partie commencée avant que la télécommande existe.
  await page.goto('/?debug&net&etape=14'); await libre(page, 'planete');
  expect(await porte(page)).toEqual({ ouverte: false, verrous: 0, actions: ['telecommande'] });
  expect(await page.evaluate(() => window.__debug.etat().inventaire)).toContain('telecommande');
  const composer = page.locator('.tc-composer'), sortir = () => page.locator('.bouton-terrain', { hasText: 'Télécommande' }).dispatchEvent('click', {}, { timeout: 30000 }); // la barre du mode debug est posée par-dessus
  // Trop loin, le boîtier ne s'ouvre pas.
  await page.evaluate(() => window.__debug.tp(20, 60)); await sortir(); await page.waitForTimeout(800); expect(await composer.count()).toBe(0);
  // De près : une adresse hors de portée est refusée, on peut ranger, puis on compose.
  await page.evaluate(() => window.__debug.tp(2, 14)); await sortir(); await composer.waitFor({ timeout: 30000 });
  await page.locator('.tc-adresse.morte').first().click(); await expect(page.locator('.tc-message')).toHaveClass(/refus/); await expect(page.locator('.tc-adresse').first()).toHaveClass(/actif/);
  await page.getByRole('button', { name: 'Ranger' }).click(); await composer.waitFor({ state: 'detached', timeout: 30000 }); expect((await porte(page)).ouverte).toBe(false);
  await libre(page, 'planete'); await sortir(); const avant = await page.evaluate(() => window.__debug.etat().compte); await composer.click({ timeout: 30000 });
  await page.waitForFunction(() => window.__debug.etat().drapeaux.porte_planete, null, { timeout: 240000 }); await libre(page, 'planete');
  expect(await porte(page)).toEqual({ ouverte: true, verrous: 6, actions: ['traverser'] });
  expect(avant - await page.evaluate(() => window.__debug.etat().compte)).toBeLessThan(20); // le temps s'arrête pendant que la porte tourne

  // On marche dans l'eau, on rentre au vaisseau, et la porte s'éteint là aussi.
  await page.evaluate(() => { window.__debug.tp(0, 2.4); const s = window.__destine.scene; s.cam.lacet = s.cam.lacetVoulu = 0; });
  await page.keyboard.down('w'); await page.waitForFunction(() => window.__destine.scene?.nom === 'vaisseau', null, { timeout: 120000 }); await page.keyboard.up('w');
  await libre(page, 'vaisseau'); expect(await page.evaluate(() => [window.__destine.scene.porte.active, !!window.__debug.etat().drapeaux.porte_planete])).toEqual([false, false]);
  expect(erreurs, erreurs.join('\n')).toEqual([]);
});
