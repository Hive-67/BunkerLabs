import fs from 'node:fs';
import { defineConfig } from 'vite';

// Liste, au moment de la construction, les images et les vidéos de l'intro, et les musiques déjà déposées.
// Le jeu ne demande que les fichiers présents : pas d'erreur 404 dans la console pour ceux qui manquent.
function contenu() {
  const id = 'virtual:contenu', lister = (dossier, ext) => (fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => ext.test(f)) : []);
  return {
    name: 'destine-contenu',
    resolveId(source) { if (source === id) return '\0' + id; },
    load(cle) { if (cle === '\0' + id) return `export default ${JSON.stringify({ images: lister('public/images/intro', /\.webp$/i), videos: lister('public/videos/intro', /\.mp4$/i), musiques: lister('public/audio/musique', /\.mp3$/i) })};`; },
  };
}

export default defineConfig({
  base: './',
  plugins: [contenu()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 2048 },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
