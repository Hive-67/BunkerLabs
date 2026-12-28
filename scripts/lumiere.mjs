// La vraie lumière du vaisseau, calculée dans Blender (Cycles) à partir du plan du jeu.
//   1. le jeu tourne (npm run dev) ; 2. node scripts/lumiere.mjs export <dossier> ; 3. blender -b -P scripts/blender/lumiere.py -- <dossier> [mode ...] ; 4. node scripts/lumiere.mjs ranger <dossier>
// À refaire quand on déplace une salle, une lampe ou un gros meuble. Sans carte graphique, compter cinq minutes. Sorties, pour chaque mode :
//   public/textures/lumiere-<mode>.webp : le sol vu de dessus, avec l'ombre des meubles ;
//   public/textures/volume-<mode>.webp  : la lumière dans l'espace, une mesure tous les 50 cm (couleur à gauche, direction d'où elle vient à droite).
import fs from 'node:fs'; import path from 'node:path';
const [action, dossier] = process.argv.slice(2), BASE = process.env.BASE || 'http://localhost:5173';
fs.mkdirSync(dossier, { recursive: true });
if (action === 'export') {
  const { chromium } = await import('playwright'), nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: process.platform === 'win32' ? ['--headless=new', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await nav.newPage();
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
    return { mur: b64(gros.mur), objet: b64(gros.objet), json: { limites: a.limites, H: a.H, pieces: [...a.pieces.values()].map((p) => ({ id: p.id, zone: p.zone, rect: p.rect, baie: p.baie, hauteur: p.hauteur || a.H, verriere: p.verriere })), modes, ecrans, caissons: s.caissons.liste.map((c) => [c.x, c.z, c.rot, c.ouvert]),
      lampes: a.lampes.map((l) => ({ x: l.mx, z: l.mz, dx: Math.sign(l.type === 'v' ? l.x - l.mx : 0), dz: Math.sign(l.type === 'h' ? l.z - l.mz : 0), zone: l.zone, couleur: l.couleur })), plafonniers: a.plafonniers.map(({ x, y, z, zone, etat }) => ({ x, y, z, zone, etat, couleur: a.zones.get(zone).clair })), projecteurs: a.projecteurs || [], lueurs: a.lueurs.map(({ nom, ...l }) => ({ ...l, couleur: a.matLueurs.get(nom).couleur, force: a.matLueurs.get(nom).force })) } };
  });
  for (const k of ['mur', 'objet']) fs.writeFileSync(path.join(dossier, k + '.bin'), Buffer.from(r[k], 'base64')); fs.writeFileSync(path.join(dossier, 'plan.json'), JSON.stringify(r.json)); await nav.close();
  console.log('limites', r.json.limites, '·', r.json.lampes.length, 'lampes ·', r.json.ecrans.length, 'écrans');
} else {
  const { default: sharp } = await import('sharp'), P = JSON.parse(fs.readFileSync(path.join(dossier, 'plan.json'))), sortie = (n) => path.resolve(import.meta.dirname, '../public/textures', n), ko = (f) => (fs.statSync(f).size / 1024).toFixed(0) + ' ko';
  for (const mode of ['secours', 'normal', 'stable', 'plein']) {
    const f = path.join(dossier, `${mode}-sol.png`), v = path.join(dossier, `${mode}-volume.bin`); if (!fs.existsSync(f) || !fs.existsSync(v)) continue;
    await sharp(f).webp({ quality: 86, smartSubsample: true }).toFile(sortie(`lumiere-${mode}.webp`));
    // Le volume : six mesures par point (est, ouest, haut, bas, sud, nord). On en tire une moyenne et une direction.
    const G = P.grille, [nx, ny, nz] = G.n, N = nx * ny * nz, brut = new Float32Array(fs.readFileSync(v).buffer.slice(0)), bon = new Uint8Array(N), C = new Float32Array(N * 3), D = new Float32Array(N * 3), ix = (x, y, z) => x + nx * (z + nz * y);
    for (let i = 0; i < N; i++) {
      const o = i * 18; if (brut[o] < 0) continue; bon[i] = 1; const L = (k) => brut[o + k * 3] * 0.3 + brut[o + k * 3 + 1] * 0.59 + brut[o + k * 3 + 2] * 0.11;
      for (let c = 0; c < 3; c++) { let s = 0; for (let k = 0; k < 6; k++) s += brut[o + k * 3 + c]; C[i * 3 + c] = s / 6; }
      const m = (L(0) + L(1) + L(2) + L(3) + L(4) + L(5)) / 6 + 1e-5; for (let a = 0; a < 3; a++) D[i * 3 + a] = Math.max(-3, Math.min(3, (L(a * 2) - L(a * 2 + 1)) / (2 * m)));
    }
    // Les points pris dans un mur ou un meuble empruntent la lumière de leurs voisins de la même salle, de proche en proche.
    const salle = Int16Array.from({ length: N }, () => -1), piece = (x, z) => P.pieces.findIndex((p) => x > p.rect[0] && x < p.rect[2] && z > p.rect[1] && z < p.rect[3]);
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const q = piece(G.min[0] + (x + 0.5) * G.pas, G.min[2] + (z + 0.5) * G.pas); for (let y = 0; y < ny; y++) salle[ix(x, y, z)] = q; }
    for (let tour = 0; tour < 24; tour++) {
      const neufs = [];
      for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
        const i = ix(x, y, z); if (bon[i]) continue; let n = 0; const t = [0, 0, 0, 0, 0, 0];
        for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + a, Y = y + b, Z = z + c; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const j = ix(X, Y, Z); if (!bon[j] || (salle[i] >= 0 && salle[j] !== salle[i])) continue; n++; for (let k = 0; k < 3; k++) { t[k] += C[j * 3 + k]; t[k + 3] += D[j * 3 + k]; } }
        if (n) neufs.push([i, t.map((u) => u / n)]);
      }
      if (!neufs.length) break; for (const [i, t] of neufs) { bon[i] = 1; for (let k = 0; k < 3; k++) { C[i * 3 + k] = t[k]; D[i * 3 + k] = t[k + 3]; } }
    }
    const col = Math.ceil(Math.sqrt(ny)), lig = Math.ceil(ny / col), W = nx * col, H = nz * lig, px = Buffer.alloc(W * 2 * H * 3);
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const i = ix(x, y, z), X = (y % col) * nx + x, Y = Math.floor(y / col) * nz + z;
      for (let k = 0; k < 3; k++) { px[(Y * W * 2 + X) * 3 + k] = Math.min(255, Math.round(Math.sqrt(C[i * 3 + k] / G.max) * 255)); px[(Y * W * 2 + W + X) * 3 + k] = Math.round((D[i * 3 + k] / 6 + 0.5) * 255); }
    }
    const s = sortie(`volume-${mode}.webp`); await sharp(px, { raw: { width: W * 2, height: H, channels: 3 } }).webp({ quality: 94, smartSubsample: true }).toFile(s); console.log(mode, 'sol', ko(sortie(`lumiere-${mode}.webp`)), '· volume', G.n.join('×'), ko(s));
  }
  fs.writeFileSync(path.resolve(import.meta.dirname, '../src/donnees/grille-lumiere.json'), JSON.stringify(P.grille) + '\n');
}
