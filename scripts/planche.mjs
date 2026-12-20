// Planche-contact de modèles GLB : node scripts/planche.mjs sortie.png '{"f":[...],"cols":6}' 
import { chromium } from 'playwright';
const [,, sortie, json] = process.argv;
const p = JSON.parse(json);
const u = new URL('http://localhost:5173/outils/planche.html');
u.searchParams.set('f', JSON.stringify(p.f));
for (const k of ['cols','cell','clip','t','az','el','bg','noeuds']) if (p[k]!==undefined) u.searchParams.set(k, p[k]);
const b = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: (p.cols||6)*(p.cell||220), height: Math.ceil((p.n||p.f.length)/(p.cols||6))*(p.cell||220) } });
pg.on('console', m => { if (m.type()==='error') console.log('ERR', m.text()); });
await pg.goto(u.toString());
await pg.waitForFunction('window.__pret===true', null, { timeout: 120000 });
await pg.screenshot({ path: sortie });
if (p.info) console.log(JSON.stringify(await pg.evaluate('window.__info'), null, 0));
await b.close();
