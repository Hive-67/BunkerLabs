// Le décor : chaque objet surélevé est vraiment posé sur quelque chose, aucune salle ne donne une image invalide, et le vaisseau s'entend.
import { test, expect } from '@playwright/test';

const lancer = async (page, etape) => {
  const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message)); await page.goto(`/?debug&etape=${etape}`); await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.waitForFunction(() => window.__destine?.scene?.libre && !window.__destine._enTransition, null, { timeout: 90000 }); return erreurs;
};

test('Les objets reposent sur leur support', async ({ page }) => {
  const erreurs = await lancer(page, 9);
  const bilan = await page.evaluate(() => {
    const s = window.__destine.scene, V = s.camera.position.constructor, res = []; window.__destine.moteur.arreter();
    for (const z of s.archi.zones.values()) {
      z.groupe.updateMatrixWorld(true); const objets = z.groupe.children.filter((o) => o.name && !o.name.startsWith('relief:') && !o.isMesh && !o.isInstancedMesh);
      // Ce qui est posé en hauteur : les objets du plan qui ont un « y », et les morceaux posés sur un autre (kino, armes du râtelier, conteneur du dessus). La porte est encastrée dans son socle.
      const poses = objets.filter((o) => o.name !== 'porte_etoiles' && o.position.y > 0.1 && o.position.y < 1.5 && !s.objets.get(o.name)?.def?.mur && o.children.length).map((o) => [o.name, o, z.groupe.children.filter((x) => x !== o)]);
      for (const p of objets) for (const c of p.children) if (c.isGroup && c.position.y > 0.1 && c.position.y < 2 && c.visible) poses.push([`${p.name}/${c.children[0]?.name || 'morceau'}`, c, p.children.filter((x) => x !== c)]);
      for (const [nom, o, autour] of poses) {
        const v = new V(); let bas = Infinity; const pts = []; o.traverse((m) => { if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); bas = Math.min(bas, v.y); pts.push(v.clone()); } });
        // Les points du dessous, ramenés un peu vers le centre : chacun doit avoir un support à moins de 3 cm.
        const dessous = pts.filter((p) => p.y < bas + 0.012), cx = dessous.reduce((t, p) => t + p.x, 0) / dessous.length, cz = dessous.reduce((t, p) => t + p.z, 0) / dessous.length, pas = Math.max(1, Math.floor(dessous.length / 12)); let tenus = 0, n = 0, ecart = Infinity;
        for (let i = 0; i < dessous.length; i += pas) { n++; s.rayon.set(new V(cx + (dessous[i].x - cx) * 0.85, bas + 0.06, cz + (dessous[i].z - cz) * 0.85), new V(0, -1, 0)); s.rayon.near = 0; s.rayon.far = 3; const h = s.rayon.intersectObjects(autour, true)[0], e = h ? h.distance - 0.06 : bas; ecart = Math.min(ecart, Math.abs(e)); if (Math.abs(e) < 0.03) tenus++; }
        res.push({ nom, tenu: +(tenus / n).toFixed(2), ecart: +ecart.toFixed(3) });
      }
    }
    return res;
  });
  expect(bilan.length).toBeGreaterThan(14); for (const id of ['sac', 'gourde', 'arme', 'kit_analyse', 'bol_table', 'assiette_table']) expect(bilan.map((b) => b.nom)).toContain(id);
  expect(bilan.filter((b) => b.tenu < 0.3)).toEqual([]); expect(erreurs).toEqual([]);
});

test('Aucune salle ne donne une image noire, et le vaisseau s\'entend', async ({ page }) => {
  const erreurs = await lancer(page, 9);
  // Le son : les couches de l'ambiance tournent, et il sort vraiment quelque chose au-dessus de 350 Hz (ce que joue un téléphone).
  await page.waitForFunction(() => window.__destine.audio.ctx?.state === 'running' && window.__destine.audio._ambiance?.couches, null, { timeout: 30000 });
  const niveau = await page.evaluate(async () => {
    const a = window.__destine.audio, c = a.ctx, f = c.createBiquadFilter(), an = c.createAnalyser(); a.reglages.ecrire('audio.musique', 0); a.reglages.ecrire('audio.effets', 0); f.type = 'highpass'; f.frequency.value = 350; an.fftSize = 8192; a.maitre.connect(f).connect(an);
    const x = new Float32Array(an.fftSize); let max = 0; for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 200)); an.getFloatTimeDomainData(x); max = Math.max(max, Math.sqrt(x.reduce((t, v) => t + v * v, 0) / x.length)); if (i > 14 && max > 0.012) break; } return 20 * Math.log10(max + 1e-9);
  });
  expect(niveau).toBeGreaterThan(-42);
  // Les reflets de chaque salle : un seul point invalide noircit toute l'image.
  const invalides = await page.evaluate(() => {
    const s = window.__destine.scene, re = s.reflets, rd = s.moteur.rendu, n = re.taille, buf = new Uint16Array(n * n * 4), mauvais = []; window.__destine.moteur.arreter();
    for (const p of s.archi.pieces.values()) {
      const [x0, z0, x1, z1] = p.rect, x = (x0 + x1) / 2, z = z1 - z0 > 14 ? z0 + 6 : (z0 + z1) / 2, cle = 'essai' + p.id; s.joueur.placer(x, z); s._visibilite(p.zone); let k = 0;
      for (let i = 0; i < 6; i++) re.maj(cle, x, 1.7, z); for (let f = 0; f < 6; f++) { rd.readRenderTargetPixels(re.cible, 0, 0, n, n, buf, f); for (let i = 0; i < buf.length; i++) if (((buf[i] >> 10) & 31) === 31) k++; } re.enCours = null; if (k) mauvais.push([p.id, k]);
    }
    return mauvais;
  });
  expect(invalides).toEqual([]); expect(erreurs).toEqual([]);
});
