// Le joueur ne suit pas l'ordre prévu. Ce test fait en avance ce que les étapes demandent plus tard,
// et vérifie que l'histoire ne se bloque pas (cas réel : manger au distributeur avant d'avoir faim).
import { test, expect } from '@playwright/test';

const libre = (page, delai = 120000) => page.waitForFunction(() => { const a = window.__destine; return a.scene?.libre && !a._enTransition && !a.partie?._transition && a.partie?.etat.debutFait && a.partie._scripts === 0; }, null, { timeout: delai });
const etape = (page) => page.evaluate(() => window.__debug.etape().numero);
const agir = (page, o, a) => page.evaluate(([x, y]) => { window.__debug.interagir(x, y); }, [o, a]);
async function manger(page) {
  await agir(page, 'distributeur', 'utiliser');
  await page.locator('.doses .bouton').nth(1).click({ timeout: 20000 });
  await page.getByRole('button', { name: 'Récupérer le bol' }).click({ timeout: 20000 });
}

test('manger et fouiller les chambres en avance ne bloque pas l\'histoire', async ({ page }) => {
  const erreurs = []; page.on('pageerror', (e) => erreurs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.goto('/?debug&net&etape=8');
  await page.evaluate(() => window.__destine.reglages.ecrire('jeu.vitesseTexte', 2));
  await libre(page);
  // En avance : un repas, et les cinq objets de l'équipage.
  await manger(page); await libre(page);
  expect(await page.evaluate(() => window.__debug.etat().drapeaux.mange)).toBe(true);
  for (const o of ['carnet_rush', 'plaque_young', 'carnet_chloe', 'trousse_tj', 'halteres_greer']) { await agir(page, o, 'examiner'); await page.waitForTimeout(500); await libre(page); }
  expect(await etape(page)).toBe(8);
  // Le kino : l'étape 8 se termine, et l'étape 9 (fouiller) se valide seule puisque tout est déjà trouvé.
  await agir(page, 'kino', 'prendre');
  await page.locator('.console.video').waitFor();
  for (let i = 0; i < 20 && (await page.locator('.console').count()); i++) { await page.locator('.console .actions .bouton').first().click({ force: true }).catch(() => {}); await page.waitForTimeout(600); }
  await page.waitForFunction(() => window.__debug.etape().numero === 10, null, { timeout: 120000 }); await libre(page);
  expect(await page.evaluate(() => window.__debug.etape().objectif)).toBe('Manger quelque chose.');
  // Le deuxième repas compte : la porte s'active.
  await manger(page);
  await page.waitForFunction(() => window.__debug.etape().numero === 11, null, { timeout: 120000 }); await libre(page);
  await page.evaluate(() => window.__debug.tp(16, -1));
  await page.waitForFunction(() => window.__debug.etape().numero === 12 && window.__debug.etat().drapeaux.porte_active, null, { timeout: 180000 });
  expect(erreurs, erreurs.join('\n')).toEqual([]);
});

test('une tablette déjà prise ne bloque pas l\'étape de la porte morte', async ({ page }) => {
  await page.goto('/?debug&net&etape=3');
  await libre(page);
  // Sauvegarde d'une ancienne version : la tablette a été prise trop tôt.
  await page.evaluate(() => { const e = window.__debug.etat(); e.inventaire.push('tablette'); e.competences.push('piratage'); e.souvenirs.push('jeu'); e.caches.push('tablette_eli'); });
  await page.evaluate(() => window.__debug.tp(0, -17.4));
  await page.waitForFunction(() => window.__debug.etape().numero === 5, null, { timeout: 120000 });
  expect(await page.evaluate(() => window.__debug.etape().objectif)).toBe('Utiliser la console au bout des quartiers.');
});

test('marcher dans la porte ouverte la traverse, mais seulement au bon moment', async ({ page }) => {
  await page.goto('/?debug&net&etape=12');
  await page.waitForFunction(() => window.__destine?.scene?.libre && !window.__destine._enTransition, null, { timeout: 120000 });
  const devant = () => page.evaluate(() => { const s = window.__destine.scene, [x, z] = s._defPorte.pos; window.__debug.tp(x, z + 2.5); s.cam.lacet = s.cam.lacetVoulu = 0; return z; });
  // Le kino n'est pas encore parti : l'horizon retient Eli.
  const zPorte = await devant(); await page.keyboard.down('w'); await page.waitForTimeout(4000); await page.keyboard.up('w');
  expect(await page.evaluate(() => window.__destine.scene.nom)).toBe('vaisseau');
  expect(await page.evaluate(() => window.__destine.scene.joueur.z)).toBeGreaterThan(zPorte);
  // Le kino est passé : on marche, et on arrive sur la planète.
  await page.waitForFunction(() => window.__destine.scene.libre && !window.__destine.scene._enAction, null, { timeout: 30000 });
  await page.evaluate(() => { window.__destine.partie.etat.drapeaux.kino_envoye = true; }); await devant();
  await page.keyboard.down('w'); await page.waitForFunction(() => window.__destine.scene?.nom === 'planete', null, { timeout: 60000 }); await page.keyboard.up('w');
});
