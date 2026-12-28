// Une mise à jour ne doit jamais mélanger le nouveau code et d'anciens fichiers gardés par le téléphone.
import { test, expect } from '@playwright/test';

test('chaque fichier demandé porte l\'empreinte de son contenu', async ({ page }) => {
  const demandes = []; page.on('request', (r) => { const u = new URL(r.url()); if (/\/(modeles|textures|basis|images|videos|audio)\//.test(u.pathname)) demandes.push(u.pathname + u.search); });
  await page.goto('/'); await page.waitForFunction(() => window.__destinePret === true, null, { timeout: 60000 });
  await page.evaluate(() => window.__destine.aller('intro')); await expect.poll(() => demandes.some((d) => d.includes('/videos/')), { timeout: 60000 }).toBe(true);
  await page.goto('/?debug&net&etape=2'); await expect.poll(() => demandes.some((d) => d.includes('/textures/lumiere-')), { timeout: 60000 }).toBe(true);
  for (const dossier of ['modeles', 'textures', 'basis', 'images', 'videos']) expect(demandes.some((d) => d.startsWith(`/${dossier}/`)), dossier).toBe(true);
  expect(demandes.filter((d) => !/\?v=[0-9a-f]{8}$/.test(d))).toEqual([]);
});
