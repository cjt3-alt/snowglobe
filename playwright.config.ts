import { defineConfig } from '@playwright/test';

/** The one full run through the app, on the committed sample resorts. On Windows it uses the Edge that is already installed. */
export default defineConfig({
  testDir: 'app/e2e', testMatch: '*.e2e.ts', outputDir: 'node_modules/.cache/e2e', timeout: 45_000, forbidOnly: true, reporter: 'list',
  use: { baseURL: 'http://localhost:5198', locale: 'en-US', ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true } },
  ],
  // The built app, so it can run while `npm run dev` is open.
  webServer: [
    { command: 'npm run build && npm run preview -w app -- --port 5198 --strictPort', url: 'http://localhost:5198', reuseExistingServer: false },
    // The same app as GitHub Pages would serve it, under /snowglobe/.
    { command: 'node app/e2e/pages-server.ts', url: 'http://localhost:5199/snowglobe/', reuseExistingServer: false },
  ],
});
