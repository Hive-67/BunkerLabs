// Captures d'écran de chaque zone, en vue téléphone paysage (844 × 390) et PC (1920 × 1080).
//   npm run captures            (le jeu doit tourner : npm run preview, ou npm run dev avec URL=http://localhost:5173)
//   npm run captures -- telephone 13,14   refait seulement ces étapes, sur téléphone
// Les images vont dans captures/telephone/ et captures/pc/.
import fs from 'node:fs';
import { chromium } from 'playwright';

const URL_JEU = process.env.URL || 'http://localhost:4173';
const TAILLES = { telephone: [844, 390], pc: [1920, 1080] };
const seul = process.argv[2] || null, etapes = process.argv[3]?.split(',').map(Number);
const tp = (x, z, lacet = null) => `(() => { const s = __destine.scene; __debug.tp(${x}, ${z}); s._zoneId = null; s._pieceId = null; ${lacet !== null ? `s.cam.lacetVoulu = s.cam.lacet = ${lacet};` : ''} })()`;
// Chaque groupe ouvre le jeu à une étape, puis prend plusieurs vues.
const GROUPES = [
  { etape: 2, vues: [['01-salle-des-stases', tp(-2, 25.5)], ['02-stases-console', tp(0.6, 24)], ['08-salle-des-filtres-avant', tp(14.5, 23.5)]] },
  { etape: 5, vues: [['03-couloir-principal-porte-morte', tp(0, -12.5, 0)], ['04-quartiers-chambre-eli', tp(-16.4, 21.6, 1.57)], ['04-quartiers-couloir', tp(-12, 8, 0.9)]] },
  { etape: 8, vues: [['05-salle-de-controle', tp(0, -21.6, 0)], ['07-salle-d-embarquement', tp(23.5, 2.5, 0.15)], ['03-couloir-principal', tp(0, 6, 0)]] },
  { etape: 10, vues: [['06-refectoire', tp(8, 6)], ['09-journal', `(() => { __destine.scene.ouvrirJournal('equipage'); })()`]] },
  { etape: 12, attente: 4000, vues: [['07-salle-d-embarquement-porte-ouverte', tp(22, 1.2, 0)], ['06-armurerie', tp(7.5, -7)]] },
  { etape: 13, attente: 6000, vues: [['10-planete-arrivee', tp(3, 13, 0.2)], ['11-planete-tache-blanche', tp(36, 57)], ['12-planete-dunes', tp(-60, 90, 2.2)]] },
  { etape: 14, attente: 6000, vues: [['12-telecommande-du-kino', `(() => { __debug.tp(2, 14); const s = __destine.scene; s.cam.lacetVoulu = s.cam.lacet = 0.14; s.telecommande(); })()`]] },
  { etape: 16, attente: 9000, vues: [['08-salle-des-filtres-air-repare', `(() => { document.querySelector('.fin-chapitre .bouton')?.click(); })()`]] },
  { etape: 6, attente: 5000, vues: [['13-mini-jeu-piratage', '(() => {})()']] },
  { etape: 19, attente: 4000, vues: [['15-chloe-et-les-signes', '(() => {})()']] },
  { etape: 21, attente: 4000, vues: [['16-infirmerie', '(() => {})()']] },
  { etape: 23, attente: 4000, vues: [['17-observatoire', '(() => {})()']] },
  { etape: 25, attente: 4000, vues: [['18-serres', '(() => {})()']] },
  { etape: 13, attente: 6000, vues: [['14-mini-jeu-calcaire', `(() => { const s = __destine.scene; __debug.tp(38, 59); s.analyser(s.zones[0]); })()`]] },
];

// En JPEG : les images du jeu ont du grain, le PNG pèserait dix fois plus lourd.
const photo = (page, chemin) => page.screenshot({ path: chemin + '.jpg', type: 'jpeg', quality: 86 });
// Variables facultatives, comme pour les tests : CHROME = un navigateur déjà installé ; GPU=1 = vraie carte graphique.
const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: [...(process.env.GPU ? ['--use-angle=d3d11', '--headless=new'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist'] });
for (const [nom, [l, h]] of Object.entries(TAILLES)) {
  if (seul && seul !== nom) continue;
  const dossier = `captures/${nom}`; fs.mkdirSync(dossier, { recursive: true });
  const page = await nav.newPage({ viewport: { width: l, height: h }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('ERREUR', String(e).slice(0, 300)));
  // Lanceur, réglages, intro.
  if (!etapes) {
    await page.goto(`${URL_JEU}/?net`); await page.waitForFunction('window.__destinePret === true', null, { timeout: 120000 }); await page.waitForTimeout(6500);
    await photo(page, `${dossier}/00-lanceur`);
    await page.getByRole('button', { name: 'Réglages' }).click(); await page.waitForTimeout(1200); await photo(page, `${dossier}/00-reglages`);
    await page.locator('.fenetre .bouton.rond').click(); await page.waitForTimeout(800);
    await page.evaluate(() => window.__destine.aller('intro')); await page.waitForTimeout(13000); await photo(page, `${dossier}/00-intro`);
  }
  for (const g of GROUPES) {
    if (etapes && !etapes.includes(g.etape)) continue;
    await page.goto(`${URL_JEU}/?debug&net&etape=${g.etape}`);
    await page.waitForFunction('window.__destine?.scene?.nom && window.__destine.scene.nom !== "lanceur" && !window.__destine._enTransition', null, { timeout: 120000 });
    await page.evaluate(() => { window.__destine.debug.panneau.hidden = true; window.__destine.debug.ips = false; });
    await page.waitForTimeout(g.attente || 2500);
    // Sur une machine lente, l'arrivée sur la planète dure plus longtemps que l'attente.
    if (g.etape === 13) await page.waitForFunction(() => window.__destine?.scene?.libre && window.__destine.partie.etat.debutFait, null, { timeout: 120000 });
    for (const [fichier, js] of g.vues) { await page.evaluate(js); await page.waitForTimeout(2600); await photo(page, `${dossier}/${fichier}`); console.log(nom, fichier); }
  }
  await page.close();
}
await nav.close();
