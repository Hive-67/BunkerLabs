// Chapitre 2 : du réveil de Chloé à la fin de l'histoire. Coupé en morceaux qui ne dépendent pas les uns des autres.
import { test, expect } from '@playwright/test';

const etape = (page) => page.evaluate(() => window.__debug.etape()?.id);
const attendreEtape = async (page, id) => { await page.waitForFunction((x) => window.__debug?.etape()?.id === x, id, { timeout: 120000 }); };
const libre = (page) => page.waitForFunction(() => { const a = window.__destine; return a.scene?.libre && !a._enTransition && !a.partie?._transition && a.partie?.etat.debutFait && a.partie._scripts === 0; }, null, { timeout: 120000 });
const faire = (page, o, a, i = null) => page.evaluate(([x, y, z]) => { window.__debug.interagir(x, y, z); }, [o, a, i]);
const tp = (page, x, z) => page.evaluate(([a, b]) => window.__debug.tp(a, b), [x, z]);
const mini = async (page, nom) => { await page.locator(`[data-mj="${nom}"]`).waitFor({ timeout: 60000 }); await page.waitForTimeout(700); await page.evaluate(() => window.__minijeu.resoudre()); await page.locator(`[data-mj="${nom}"]`).waitFor({ state: 'detached', timeout: 60000 }); };
async function ecrans(page) { for (let i = 0; i < 20; i++) { const b = page.locator('.console .actions .bouton').first(); if (!(await b.count())) { await page.waitForTimeout(300); if (!(await page.locator('.console').count())) return; continue; } await b.click({ force: true }).catch(() => {}); await page.waitForTimeout(500); } }
async function ouvrir(page, n) {
  const erreurs = []; page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); }); page.on('pageerror', (e) => erreurs.push(String(e)));
  await page.goto(`/?debug&net&etape=${n}`); await page.waitForFunction(() => window.__debug?.etape(), null, { timeout: 60000 }); await page.evaluate(() => window.__destine.reglages.ecrire('jeu.vitesseTexte', 6)); return erreurs;
}
const drapeau = (page, d) => page.waitForFunction((x) => window.__debug.etat().drapeaux[x], d, { timeout: 60000 });
const rienCasse = (e) => expect(e, e.join('\n')).toEqual([]);

test('le chapitre 1 enchaîne sur le chapitre 2, et Chloé sort', async ({ page }) => {
  const e = await ouvrir(page, 16);
  await expect(page.locator('.fin-chapitre h2')).toHaveText('Chapitre 1 terminé', { timeout: 60000 }); await page.getByRole('button', { name: 'Continuer' }).click();
  await attendreEtape(page, 'alarme_stase'); await libre(page); expect(await page.evaluate(() => window.__destine.scene.persos.chloe.objet.visible)).toBe(false);
  await tp(page, 7, 23); await attendreEtape(page, 'signes'); await libre(page);
  expect(await page.evaluate(() => window.__destine.scene.joueur.qui)).toBe('chloe');
  // La touche C change de personnage, dans les deux sens.
  await page.keyboard.press('KeyC'); expect(await page.evaluate(() => window.__destine.scene.joueur.qui)).toBe('eli'); await page.waitForTimeout(200); await page.keyboard.press('KeyC'); expect(await page.evaluate(() => window.__destine.scene.joueur.qui)).toBe('chloe');
  rienCasse(e);
});

test('les signes, l\'infirmerie et le dossier', async ({ page }) => {
  const e = await ouvrir(page, 19); await attendreEtape(page, 'signes'); await libre(page);
  for (const n of [1, 2, 3]) { await faire(page, 'signe_' + n, 'lire'); await drapeau(page, 'signe' + n); }
  await attendreEtape(page, 'infirmerie'); await libre(page);
  await faire(page, 'porte_infirmerie', 'ouvrir', 'p_infirmerie'); await mini(page, 'dechiffrage'); await libre(page);
  await tp(page, -5, 9); await attendreEtape(page, 'dossier'); await libre(page);
  await faire(page, 'console_medicale', 'utiliser'); await page.locator('.console').waitFor(); await ecrans(page);
  await attendreEtape(page, 'observatoire'); await libre(page); expect(await page.evaluate(() => window.__destine.scene.joueur.qui)).toBe('eli'); rienCasse(e);
});

test('l\'observatoire, les serres et la balise', async ({ page }) => {
  const e = await ouvrir(page, 22); await attendreEtape(page, 'observatoire'); await libre(page);
  await faire(page, 'porte_observatoire', 'ouvrir', 'p_observatoire'); await mini(page, 'piratage'); await libre(page);
  await tp(page, 4.6, -16); await attendreEtape(page, 'carte'); await libre(page);
  await faire(page, 'carte_etoiles', 'utiliser'); await page.locator('.console').waitFor(); await ecrans(page);
  await attendreEtape(page, 'serres'); await libre(page);
  await faire(page, 'porte_serres', 'ouvrir', 'p_serres'); await mini(page, 'dechiffrage'); await libre(page);
  await tp(page, -4.6, -14); await attendreEtape(page, 'balise'); await libre(page);
  await faire(page, 'balise', 'retourner'); await mini(page, 'dechiffrage'); await attendreEtape(page, 'etoile'); await libre(page); rienCasse(e);
});

test('l\'étoile, le réveil de l\'équipage et la fin', async ({ page }) => {
  const e = await ouvrir(page, 26); await attendreEtape(page, 'etoile'); await libre(page);
  await faire(page, 'console_controle', 'piloter'); await mini(page, 'pilotage');
  await attendreEtape(page, 'reveils'); await libre(page); await tp(page, 0, 20);
  await expect(page.locator('.fin-chapitre h2')).toHaveText('Fin', { timeout: 120000 }); expect(await page.evaluate(() => window.__destine.scene.equipage.length)).toBe(4);
  await page.getByRole('button', { name: 'Rester à bord' }).click(); await libre(page); expect(await etape(page)).toBe('epilogue'); rienCasse(e);
});
