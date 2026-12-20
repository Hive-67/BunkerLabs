// Capture rapide : node scripts/photo.mjs sortie.png [largeur] [hauteur] [url] [attenteMs] [js à évaluer avant]
import { chromium } from 'playwright';
const [,, sortie, l = '844', h = '390', url = 'http://localhost:5173/', attente = '4000', js = ''] = process.argv;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pg = await b.newPage({ viewport: { width: +l, height: +h }, deviceScaleFactor: 1 });
pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type().toUpperCase(), m.text().slice(0, 400)); });
pg.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 600)));
await pg.goto(url);
await pg.waitForFunction('window.__destinePret === true', null, { timeout: 60000 }).catch(() => console.log('pas prêt'));
if (js) { const r = await pg.evaluate(js); if (r !== undefined) console.log('JS →', JSON.stringify(r)); }
await pg.waitForTimeout(+attente);
await pg.screenshot({ path: sortie });
await b.close();
