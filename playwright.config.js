import { defineConfig } from '@playwright/test';

// Le test joue le chapitre 1 en entier sur la version construite du jeu (npm run build).
export default defineConfig({
  testDir: 'tests', timeout: 15 * 60 * 1000, retries: 0, workers: 1, reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173', viewport: { width: 844, height: 390 }, trace: 'off',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 180000 },
});
