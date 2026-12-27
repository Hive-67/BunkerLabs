import { defineConfig } from '@playwright/test';

// Les tests jouent le jeu sur la version construite (npm run build).
// Variables facultatives : CHROME = un navigateur déjà installé ; GPU=1 = vraie carte graphique, bien plus rapide ; BASE = un serveur déjà lancé.
const { CHROME, GPU, BASE } = process.env, base = BASE || 'http://localhost:4173';
const rendu = GPU ? ['--use-angle=d3d11', '--headless=new'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
export default defineConfig({
  testDir: 'tests', timeout: 15 * 60 * 1000, retries: 0, workers: GPU ? +(process.env.EN_MEME_TEMPS || 4) : 1, fullyParallel: !!GPU, reporter: 'list',
  use: { baseURL: base, viewport: { width: 844, height: 390 }, trace: 'off', launchOptions: { executablePath: CHROME || undefined, args: [...rendu, '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] } },
  webServer: BASE ? undefined : { command: 'npm run build && npm run preview', url: base, reuseExistingServer: true, timeout: 180000 },
});
