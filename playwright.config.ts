import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Gameplay tests play whole levels in real time; 100 levels made some of them longer.
  timeout: 180_000,
  // Tests of one file run in parallel too, so a CI shard can end in the middle of a file (.github/workflows/ci.yml).
  fullyParallel: true,
  // CI needs files to upload on failure: html report + traces/screenshots, one retry for runner hiccups. The trace is
  // recorded on that retry only: recording every test cost 40% of the run (#318). Locally: --trace on.
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // The canvas follows the phone's pixels (#308), and here it is drawn in software: at the Pixel 7's 2.625 the long levels
  // ran out of time on CI. At 1 the canvas is 720 wide, as it always was before; e2e/gallery-restyle-308.spec.ts covers
  // the real density. Screenshots (SHOTS_DIR) keep it too.
  use: {
    baseURL: 'http://localhost:4173', ...devices['Pixel 7'], deviceScaleFactor: process.env.SHOTS_DIR ? 2.625 : 1, screenshot: 'only-on-failure', trace: 'on-first-retry',
  },
  webServer: [
    { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI, timeout: 120_000 },
    // The same game with more levels than it ships (e2e/fixtures/more-levels.ts), for e2e/more-levels.spec.ts.
    {
      command: 'npx vite build --mode more-levels --outDir dist-more-levels && npx vite preview --outDir dist-more-levels --port 4174 --strictPort',
      url: 'http://localhost:4174', reuseExistingServer: !process.env.CI, timeout: 120_000,
    },
    // The game with the covered-bucket debut level after the shipped ones (vite.config.ts), for e2e/covered.spec.ts.
    {
      command: 'npx vite build --mode covered-debut --outDir dist-covered-debut && npx vite preview --outDir dist-covered-debut --port 4175 --strictPort',
      url: 'http://localhost:4175', reuseExistingServer: !process.env.CI, timeout: 120_000,
    },
    // The game with the coloured-film debut level after the shipped ones (vite.config.ts), for e2e/film.spec.ts.
    {
      command: 'npx vite build --mode film-debut --outDir dist-film-debut && npx vite preview --outDir dist-film-debut --port 4176 --strictPort',
      url: 'http://localhost:4176', reuseExistingServer: !process.env.CI, timeout: 120_000,
    },
    // The game with the blind-lanes debut level after the shipped ones (vite.config.ts), for e2e/tunnel.spec.ts.
    {
      command: 'npx vite build --mode tunnel-debut --outDir dist-tunnel-debut && npx vite preview --outDir dist-tunnel-debut --port 4177 --strictPort',
      url: 'http://localhost:4177', reuseExistingServer: !process.env.CI, timeout: 120_000,
    },
  ],
});
