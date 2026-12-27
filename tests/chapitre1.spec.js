// Test de bout en bout : traverse les 16 étapes du chapitre 1 sans blocage, du lanceur à l'écran de fin.
// Les déplacements passent par le mode debug (téléportation, action directe sur un objet) ;
// l'histoire, les écrans, les mini-jeux et les cinématiques tournent pour de vrai.
import { test, expect } from '@playwright/test';

const etape = (page) => page.evaluate(() => window.__debug.etape());
const attendreEtape = async (page, n, delai = 120000) => { await page.waitForFunction((x) => window.__debug?.etape()?.numero === x, n, { timeout: delai }); console.log(`  étape ${n} atteinte`); };
/** Attend que le joueur ait la main : pas de cinématique, pas d'écran ouvert, pas de transition. */
const attendreLibre = (page, delai = 120000) => page.waitForFunction(() => { const a = window.__destine; return a.scene?.libre && !a._enTransition && !a.partie?._transition && a.partie?.etat.debutFait; }, null, { timeout: delai });
const interagir = (page, objet, action, instance = null) => page.evaluate(([o, a, i]) => { window.__debug.interagir(o, a, i); }, [objet, action, instance]);
const tp = (page, x, z) => page.evaluate(([a, b]) => window.__debug.tp(a, b), [x, z]);
/** Clique sur le bouton d'un écran de console jusqu'à sa fermeture. */
async function passerEcran(page, max = 12) {
  for (let i = 0; i < max; i++) {
    const b = page.locator('.console .actions .bouton').first();
    if (!(await b.count())) { await page.waitForTimeout(300); if (!(await page.locator('.console').count())) return; continue; }
    await b.click({ force: true }).catch(() => {}); await page.waitForTimeout(650);
  }
}

test('le chapitre 1 se joue en entier, sans erreur', async ({ page }) => {
  const erreurs = [];
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  page.on('pageerror', (e) => erreurs.push(String(e)));

  // --- Lanceur ---
  await page.goto('/?debug&net');
  await page.waitForFunction('window.__destinePret === true');
  await page.evaluate(() => { localStorage.clear(); window.__destine.reglages.ecrire('jeu.vitesseTexte', 2); });
  await expect(page.locator('.lanceur h1')).toHaveAttribute('aria-label', 'DESTINÉ');
  await page.getByRole('button', { name: 'Nouvelle partie' }).click({ timeout: 30000 });

  // --- Intro : on touche l'écran pour accélérer les plans du film ---
  await page.waitForFunction(() => window.__destine.scene?.nom === 'intro', null, { timeout: 30000 });
  await expect(page.locator('.intro-titre')).toHaveText('Précédemment dans Stargate');
  for (let i = 0; i < 400; i++) {
    if (await page.evaluate(() => window.__destine.scene?.nom !== 'intro' || !!window.__destine.partie)) break;
    await page.mouse.click(600, 200); await page.waitForTimeout(120);
  }
  await page.waitForFunction(() => window.__destine.scene?.nom === 'vaisseau', null, { timeout: 120000 });

  // --- 1. Le réveil ---
  await attendreEtape(page, 1); await attendreLibre(page);
  expect((await etape(page)).objectif).toBe('Comprendre où tu es.');
  // De vrais gestes : un clic sur le sol fait marcher Eli...
  const depart = await page.evaluate(() => { const j = window.__destine.scene.joueur; return [j.x, j.z]; });
  const sol = await page.evaluate(() => { const s = window.__destine.scene, r = s.moteur.canvas.getBoundingClientRect(), p = s._versEcran(new s.joueur.objet.position.constructor(-2, 0, 24)); return [r.left + p.x, r.top + p.y]; });
  await page.mouse.click(sol[0], sol[1]);
  await page.waitForFunction(([x, z]) => { const j = window.__destine.scene.joueur; return Math.hypot(j.x - x, j.z - z) > 1.2; }, depart, { timeout: 60000 });
  // ... et un clic sur un caisson ouvre le menu en cercle. On choisit « Examiner », Eli y va tout seul.
  await page.evaluate(() => { const s = window.__destine.scene; s.joueur.arreter(); s._majContours(); });
  // On prend un caisson bien visible à l'écran, loin des boutons.
  const cible = await page.evaluate(() => {
    const s = window.__destine.scene, r = s.moteur.canvas.getBoundingClientRect(); let mieux = null;
    for (const [id, it] of s.interactifs) { if (!id.startsWith('caisson_') || !it.utile) continue; const p = s._versEcran(it.position); if (p.x < 160 || p.x > r.width - 160 || p.y < 70 || p.y > r.height - 90) continue; const d = Math.hypot(p.x - r.width / 2, p.y - r.height / 2); if (!mieux || d < mieux.d) mieux = { d, x: r.left + p.x, y: r.top + p.y }; }
    return mieux && [mieux.x, mieux.y];
  });
  expect(cible, 'un caisson doit être visible à l\'écran').not.toBeNull();
  await page.mouse.click(cible[0], cible[1]);
  await page.locator('.radial button').first().click({ timeout: 15000 });
  // --- 2. Les caissons ---
  await attendreEtape(page, 2); await attendreLibre(page);
  await interagir(page, 'console_stases', 'utiliser');
  await page.locator('.console').waitFor(); await passerEcran(page);
  // --- 3. La console des stases ---
  await attendreEtape(page, 3); await attendreLibre(page);
  await expect(page.locator('.hud-jauges')).toHaveClass(/visible/);
  await tp(page, 0, -17.4);
  // --- 4. La porte morte ---
  await attendreEtape(page, 4); await attendreLibre(page);
  await interagir(page, 'tablette_eli', 'prendre');
  // --- 5. La chambre d'Eli (souvenir 1, compétence Piratage) ---
  await attendreEtape(page, 5); await attendreLibre(page);
  expect(await page.evaluate(() => window.__debug.etat().competences)).toContain('piratage');
  await tp(page, -12, -5.8);
  await interagir(page, 'console_piratage', 'pirater');
  // --- 6. Pirater le courant (mini-jeu) ---
  await attendreEtape(page, 6);
  await page.locator('[data-mj="piratage"]').waitFor({ timeout: 30000 });
  await page.locator('.grille-pirate .tuile').first().click(); // un vrai toucher sur une tuile
  await page.evaluate(() => window.__minijeu.resoudre());
  await page.waitForFunction(() => window.__debug.etat().drapeaux.courant, null, { timeout: 60000 });
  await attendreLibre(page);
  await tp(page, 0, -22);
  // --- 7. La salle de contrôle ---
  await attendreEtape(page, 7); await attendreLibre(page);
  await interagir(page, 'console_controle', 'utiliser');
  await page.locator('.console').waitFor(); await passerEcran(page);
  await page.waitForFunction(() => window.__debug.etat().drapeaux.plan, null, { timeout: 60000 });
  await attendreLibre(page);
  await tp(page, 16, -1);
  // --- 8. Le kino ---
  await attendreEtape(page, 8); await attendreLibre(page);
  await interagir(page, 'kino', 'prendre');
  await page.locator('.console.video').waitFor(); await passerEcran(page, 20);
  // --- 9. Les chambres de l'équipage ---
  await attendreEtape(page, 9); await attendreLibre(page);
  for (const o of ['carnet_rush', 'plaque_young', 'carnet_chloe']) { await interagir(page, o, 'examiner'); await page.waitForTimeout(600); await page.waitForFunction(() => window.__destine.partie._scripts === 0 || window.__debug.etape().numero === 10, null, { timeout: 150000 }); }
  // --- 10. Le réfectoire ---
  await attendreEtape(page, 10); await attendreLibre(page);
  expect((await etape(page)).objectif).toBe('Manger quelque chose.');
  await tp(page, 11.2, 6);
  await interagir(page, 'distributeur', 'utiliser');
  await page.locator('.doses .bouton').nth(1).click();
  await page.getByRole('button', { name: 'Récupérer le bol' }).click({ timeout: 20000 });
  // --- 11. La porte s'active (souvenir 2, compétence Instinct de porte) ---
  await attendreEtape(page, 11); await attendreLibre(page);
  await tp(page, 16, -1);
  // --- 12. La préparation ---
  await attendreEtape(page, 12, 180000); await attendreLibre(page, 180000);
  await expect(page.locator('.hud-compte')).toHaveClass(/visible/);
  for (const o of ['sac', 'arme', 'gourde', 'kit_analyse', 'conteneurs']) { await interagir(page, o, 'prendre'); await page.waitForTimeout(400); await page.waitForFunction(() => window.__destine.partie._scripts === 0, null, { timeout: 30000 }); }
  await page.waitForFunction(() => window.__debug.etat().drapeaux.pret, null, { timeout: 30000 });
  await tp(page, 22, -5.4);
  await interagir(page, 'porte_etoiles', 'kino');
  await page.locator('.kino-vue').waitFor({ timeout: 30000 });
  await expect(page.locator('.kino-vue dd')).toHaveCount(4, { timeout: 20000 });
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.waitForFunction(() => window.__debug.etat().drapeaux.kino_envoye, null, { timeout: 30000 });
  await page.waitForFunction(() => window.__destine.partie._scripts === 0, null, { timeout: 30000 });
  await interagir(page, 'porte_etoiles', 'traverser');
  // --- 13. La planète des dunes (mini-jeu du calcaire, avec un piège) ---
  await page.waitForFunction(() => window.__destine.scene?.nom === 'planete', null, { timeout: 120000 });
  await attendreEtape(page, 13); await attendreLibre(page);
  const zones = await page.evaluate(() => window.__destine.scene.zones.map((z) => ({ id: z.id, type: z.type, x: z.pos[0], z: z.pos[1] })));
  const piege = zones.find((z) => z.type !== 'calcaire');
  await tp(page, piege.x, piege.z + 1.2);
  await page.evaluate((id) => { const s = window.__destine.scene; s.analyser(s.zones.find((z) => z.id === id)); }, piege.id);
  await page.locator('[data-mj="calcaire"]').waitFor({ timeout: 30000 });
  await page.evaluate(() => window.__minijeu.resoudre());
  await page.locator('[data-mj="calcaire"]').waitFor({ state: 'detached', timeout: 30000 });
  expect(await page.evaluate(() => window.__debug.etat().conteneurs)).toBe(0);
  for (const z of zones.filter((x) => x.type === 'calcaire')) {
    await attendreLibre(page); await tp(page, z.x, z.z + 1.2);
    await page.evaluate((id) => { const s = window.__destine.scene; s.analyser(s.zones.find((q) => q.id === id)); }, z.id);
    await page.locator('[data-mj="calcaire"]').waitFor({ timeout: 30000 });
    await page.evaluate(() => window.__minijeu.resoudre());
    await page.locator('[data-mj="calcaire"]').waitFor({ state: 'detached', timeout: 30000 });
  }
  // --- 14. Le retour ---
  await attendreEtape(page, 14); await attendreLibre(page);
  expect(await page.evaluate(() => window.__debug.etat().conteneurs)).toBe(4);
  await tp(page, 0, 1.8);
  await page.evaluate(() => window.__destine.scene.interactifs.get('porte').surAction('traverser'));
  // --- 15. Les filtres ---
  await page.waitForFunction(() => window.__destine.scene?.nom === 'vaisseau', null, { timeout: 120000 });
  await attendreEtape(page, 15); await attendreLibre(page);
  expect(await page.evaluate(() => window.__debug.etat().compte)).toBeNull();
  await tp(page, 14.6, 20.6);
  await interagir(page, 'module_filtres', 'verser');
  await page.locator('.console').waitFor({ timeout: 30000 }); await passerEcran(page);
  // --- 16. Fin du chapitre 1 ---
  await attendreEtape(page, 16, 180000);
  await expect(page.locator('.fin-chapitre h2')).toHaveText('Chapitre 1 terminé', { timeout: 60000 });
  await page.getByRole('button', { name: 'Continuer' }).click();
  // --- 17. Le chapitre 2 enchaîne (la suite est dans chapitre2.spec.js) ---
  await attendreEtape(page, 17, 60000); await attendreLibre(page);
  expect((await etape(page)).objectif).toBe('Retourner à la salle des stases.');
  expect(await page.evaluate(() => window.__debug.etat().air)).toBeGreaterThan(0.5);
  expect(await page.evaluate(() => !!localStorage.getItem('destine.sauvegarde.v1'))).toBe(true);

  // Aucune erreur dans la console pendant toute la partie.
  expect(erreurs, erreurs.join('\n')).toEqual([]);
});
