// La vraie lumière du vaisseau, calculée dans Blender (Cycles) à partir du plan du jeu.
//   1. le jeu tourne (npm run dev) ; 2. node scripts/lumiere.mjs export <dossier> ; 3. blender -b -P scripts/blender/lumiere.py -- <dossier> <mode> ; 4. node scripts/lumiere.mjs ranger <dossier>
// À refaire quand on déplace une salle ou un gros meuble. Sortie : public/textures/lumiere-<mode>.webp (moitié haute : sol avec ombres ; moitié basse : murs et objets).
import fs from 'node:fs'; import path from 'node:path';
const [action, dossier] = process.argv.slice(2), BASE = process.env.BASE || 'http://localhost:5173';
fs.mkdirSync(dossier, { recursive: true });
if (action === 'export') {
  const { chromium } = await import('playwright'), nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--headless=new', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await nav.newPage();
  await page.goto(BASE + '/?debug&etape=24'); await page.waitForFunction(() => window.__destine?.scene?.nom === 'vaisseau' && !window.__destine._enTransition, null, { timeout: 60000 });
  const r = await page.evaluate(() => {
    const s = window.__destine.scene, a = s.archi, gros = { mur: [], objet: [] }; a.racine.updateMatrixWorld(true);
    const M = a.racine.matrixWorld.constructor, m = new M(), im = new M();
    a.racine.traverse((o) => {
      if (!o.isMesh || o.name.startsWith('sol:') || o.material.transparent || o.material.isShaderMaterial || o.material.isMeshBasicMaterial || o.material === s.mat.sol) return;
      let p = o, mur = false; while (p) { if (/^(murs|porte|portes)(:|$)/.test(p.name)) mur = true; p = p.parent; }
      const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count, liste = gros[mur ? 'mur' : 'objet'];
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        m.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, im); m.multiply(im); } const e = m.elements;
        for (let i = 0; i < n; i++) { const j = idx ? idx.getX(i) : i, x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j); liste.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
      }
    });
    const b64 = (l) => { const u = new Uint8Array(new Float32Array(l).buffer); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(t); };
    const modes = {}; for (const mode of ['secours', 'normal', 'stable', 'plein']) { s.definirMode(mode); modes[mode] = a.lampes.map((l) => l.force); }
    const ecrans = s.partie && [...a.zones.values()].flatMap((z) => { const l = []; z.groupe.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial && o.material.map && !o.material.transparent) { o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(o.position.clone()).applyMatrix4(o.matrixWorld); l.push([c.x, c.y, c.z]); } }); return l; });
    return { mur: b64(gros.mur), objet: b64(gros.objet), json: { limites: a.limites, H: a.H, pieces: [...a.pieces.values()].map((p) => ({ id: p.id, zone: p.zone, rect: p.rect, baie: p.baie })), modes, ecrans, caissons: s.caissons.liste.map((c) => [c.x, c.z, c.rot, c.ouvert]),
      lampes: a.lampes.map((l) => ({ x: l.mx, z: l.mz, dx: Math.sign(l.type === 'v' ? l.x - l.mx : 0), dz: Math.sign(l.type === 'h' ? l.z - l.mz : 0), zone: l.zone, couleur: l.couleur })) } };
  });
  for (const k of ['mur', 'objet']) fs.writeFileSync(path.join(dossier, k + '.bin'), Buffer.from(r[k], 'base64')); fs.writeFileSync(path.join(dossier, 'plan.json'), JSON.stringify(r.json)); await nav.close();
  console.log('limites', r.json.limites, '·', r.json.lampes.length, 'lampes ·', r.json.ecrans.length, 'écrans');
} else {
  const { default: sharp } = await import('sharp');
  for (const mode of ['secours', 'normal', 'stable', 'plein']) {
    const f = (n) => path.join(dossier, `${mode}-${n}.png`); if (!fs.existsSync(f('sol'))) continue; const { width: w, height: h } = await sharp(f('sol')).metadata();
    const murs = await sharp(f('murs')).blur(5).toBuffer(), s = path.resolve(import.meta.dirname, `../public/textures/lumiere-${mode}.webp`);
    await sharp({ create: { width: w, height: h * 2, channels: 3, background: '#000' } }).composite([{ input: f('sol'), left: 0, top: 0 }, { input: murs, left: 0, top: h }]).webp({ quality: 86, smartSubsample: true }).toFile(s); console.log(mode, w, h, (fs.statSync(s).size / 1024).toFixed(0), 'ko');
  }
}
