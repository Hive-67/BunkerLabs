// Mesures pour RAPPORT.md : images par seconde (salle de contrôle, planète) en profil mobile, et temps de chargement en 4G.
//   npm run mesures            (le jeu doit tourner : npm run preview)
// Attention : sans carte graphique (rendu logiciel), les images par seconde ne disent rien d'un vrai téléphone.
// Les nombres d'appels de dessin et de triangles, eux, sont fiables.
import { chromium } from 'playwright';

const URL_JEU = process.env.URL || 'http://localhost:4173';
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const resultats = {};

// ----- Chargement initial en 4G (profil « Fast 4G » de Chrome : 9 Mbit/s, 150 ms) -----
{
  const ctx = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 });
  let octets = 0; cdp.on('Network.loadingFinished', (e) => { octets += e.encodedDataLength; });
  const t0 = Date.now(); await page.goto(`${URL_JEU}/`); await page.waitForFunction('window.__destinePret === true', null, { timeout: 120000 });
  resultats.chargement = { secondes: +((Date.now() - t0) / 1000).toFixed(1), kilo_octets: Math.round(octets / 1024) };
  await ctx.close();
}

// ----- Images par seconde, profil mobile (844 × 390, densité 2, processeur ralenti 4 fois, qualité moyenne) -----
async function mesurer(etape, js, nom) {
  const ctx = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await page.goto(`${URL_JEU}/?debug&net&etape=${etape}`);
  await page.waitForFunction('window.__destine?.scene?.nom && window.__destine.scene.nom !== "lanceur" && !window.__destine._enTransition', null, { timeout: 180000 });
  await page.evaluate(() => window.__destine.reglages.ecrire('graphismes.qualite', 'moyenne'));
  await page.waitForTimeout(3000); await page.evaluate(js); await page.waitForTimeout(3000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const r = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 8000) requestAnimationFrame(f); else res({ ips: +(n / ((performance.now() - t0) / 1000)).toFixed(1), ...window.__destine.moteur.mesures() }); }; requestAnimationFrame(f); }));
  resultats[nom] = { images_par_seconde: r.ips, appels_de_dessin: r.appels, triangles: r.triangles, densite: r.densite, profil: r.profil };
  await ctx.close();
}
await mesurer(8, `(() => { const s = __destine.scene; __debug.tp(0, -24.5); s._zoneId = null; s._pieceId = null; })()`, 'salle_de_controle');
await mesurer(13, `(() => { __debug.tp(20, 30); })()`, 'planete');
await nav.close();
console.log(JSON.stringify(resultats, null, 2));
