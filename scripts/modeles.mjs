// Prépare le corps d'origine (Quaternius, CC0) dont partent les personnages du jeu.
//   npm run modeles <sortie.glb>
// Le télécharge dans .cache/sources/ s'il n'y est pas, garde les six animations utiles, et l'écrit sans compression :
// c'est l'entrée de scripts/blender/personnages.py, qui l'habille. Le reste des objets vient de scripts/blender/kit.py.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const RACINE = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(RACINE, '.cache/sources');
const SORTIE = path.resolve(process.argv[2] || path.join(CACHE, 'corps.glb'));
const HF = 'https://huggingface.co/datasets';

const PERSONNAGE = { depot: 'codepawl/quaternius-glb', chemin: 'engine/animatedmen__Smooth_Male_LongSleeve/animatedmen__Smooth_Male_LongSleeve.glb' };
const CLIPS = { Man_Idle: 'repos', Man_Walk: 'marche', Man_Run: 'course', Man_Death: 'chute', Man_Sitting: 'assis', Man_Punch: 'geste' };

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

async function source(depot, chemin) {
  const f = path.join(CACHE, depot.replace('/', '__'), path.basename(chemin));
  if (!fs.existsSync(f)) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    const url = `${HF}/${depot}/resolve/main/${chemin.split('/').map(encodeURIComponent).join('/')}`;
    const r = await fetch(url); if (!r.ok) throw new Error(`Téléchargement impossible (${r.status}) : ${url}`);
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  return f;
}

// ---------- Personnage ----------
async function personnage() {
  const doc = await io.read(await source(PERSONNAGE.depot, PERSONNAGE.chemin));
  for (const a of doc.getRoot().listAnimations()) { if (CLIPS[a.getName()]) a.setName(CLIPS[a.getName()]); else a.dispose(); }
  await doc.transform(prune(), dedup(), resample({ tolerance: 0.0005 }));
  await io.write(SORTIE, doc);
  console.log(`${path.basename(SORTIE)} : ${doc.getRoot().listAnimations().map((a) => a.getName()).join(', ')} · ${(fs.statSync(SORTIE).size / 1024).toFixed(0)} ko`);
}

fs.mkdirSync(path.dirname(SORTIE), { recursive: true });
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
await personnage();
