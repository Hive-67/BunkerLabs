// Plusieurs captures de mise au point dans une seule session : node scripts/vue.mjs etape sortiePrefixe 'js1' 'js2' ...
import { chromium } from 'playwright';
const [,, etape, prefixe, ...scripts] = process.argv;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: +(process.env.L || 1280), height: +(process.env.H || 640) } });
pg.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 500)); });
pg.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 600)));
await pg.goto(`http://localhost:5173/?debug&net&etape=${etape}`);
await pg.waitForFunction('window.__destine?.scene?.nom && !window.__destine._enTransition', null, { timeout: 90000 });
await pg.waitForTimeout(+(process.env.ATTENTE || 2500));
let i = 0;
for (const js of scripts) { i++; const r = await pg.evaluate(js); if (r !== undefined && r !== null) console.log(`#${i} →`, JSON.stringify(r)); await pg.waitForTimeout(+(process.env.PAUSE || 1800)); await pg.screenshot({ path: `${prefixe}${i}.png` }); }
await b.close();
