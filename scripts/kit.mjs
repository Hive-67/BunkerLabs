// Compresse ce qui sort de Blender : le kit d'objets (kit.py) et les personnages (personnages.py), vers public/modeles/
//   node scripts/kit.mjs <kit.glb exporté par Blender> [nom de sortie]
import fs from 'node:fs'; import path from 'node:path'; import { NodeIO, Logger } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, resample, weld, reorder, quantize } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const [src, nom = 'kit.glb'] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), d = await io.read(src); d.setLogger(new Logger(Logger.Verbosity.ERROR));
// Les coordonnées de texture sont en mètres : on les ramène entre 0 et 1 pour les ranger en entiers (src/monde/kit.js fait l'inverse).
for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (p.getAttribute('TEXCOORD_0') && p.getMaterial().getName() !== 'ecran') { const a = p.getAttribute('TEXCOORD_0'), t = a.getArray().map((v) => v / 16 + 0.5); a.setArray(t); }
await d.transform(prune({ keepAttributes: true }), weld(), resample({ tolerance: 0.0005 }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeTexcoord: 14, quantizeColor: 8 }));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const s = path.resolve(import.meta.dirname, '../public/modeles', nom); await io.write(s, d); const p = d.getRoot().listMeshes()[0].listPrimitives()[0]; console.log(nom, (fs.statSync(s).size / 1024).toFixed(0), 'ko', p.listSemantics().join(' '));
