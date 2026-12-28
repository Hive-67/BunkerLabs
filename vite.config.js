import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';

// Liste, au moment de la construction, les images et les vidéos de l'intro, et les musiques déjà déposées.
// Le jeu ne demande que les fichiers présents : pas d'erreur 404 dans la console pour ceux qui manquent.
// Donne aussi l'empreinte de chaque fichier de public/, ajoutée à son adresse (src/noyau/adresses.js).
function contenu() {
  const id = 'virtual:contenu', lister = (dossier, ext) => (fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => ext.test(f)) : []);
  const empreintes = () => Object.fromEntries(fs.readdirSync('public', { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name)).sort()
    .map((f) => [path.relative('public', f).split(path.sep).join('/'), createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 8)]));
  return {
    name: 'destine-contenu',
    resolveId(source) { if (source === id) return '\0' + id; },
    load(cle) { if (cle === '\0' + id) return `export default ${JSON.stringify({ images: lister('public/images/intro', /\.webp$/i), videos: lister('public/videos/intro', /\.mp4$/i), musiques: lister('public/audio/musique', /\.mp3$/i), empreintes: empreintes() })};`; },
  };
}

export default defineConfig({
  base: './',
  plugins: [contenu()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 2048 },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
