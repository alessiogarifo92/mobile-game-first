// Renders the sheets of the short-phone play screen (#310): node scripts/design/310-render.mjs [output folder]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const out = process.argv[2] ?? 'docs/design/310-play';
mkdirSync(out, { recursive: true });
// ui.ts imports Phaser as a value; the drawing code used here only needs its point class.
const stub = { name: 'phaser-stub', setup(b) {
  b.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export default { Math: { Vector2: class { constructor(x, y) { this.x = x; this.y = y; } } } };' }));
} };
const bundle = await build({ entryPoints: ['scripts/design/310-mock.ts'], bundle: true, write: false, format: 'iife', globalName: 'Mock', plugins: [stub] });
const font = (family, weight, file) => `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`src/game/fonts/${file}`, 'base64')})}`;
const css = font('Fredoka', 600, 'fredoka-latin-600-normal.woff2') + font('Nunito', 700, 'nunito-latin-700-normal.woff2');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
await page.setContent(`<style>${css}body{margin:0}</style><canvas id="c" width="1080" height="1920" style="width:360px;height:640px"></canvas>`);
await page.evaluate(() => Promise.all(['600 20px Fredoka', '700 20px Nunito'].map((f) => document.fonts.load(f))));
await page.addScriptTag({ content: bundle.outputFiles[0].text });
for (const kind of ['level83', 'full', 'message']) {
  await page.evaluate((k) => {
    const ctx = document.getElementById('c').getContext('2d');
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    window.Mock.draw(ctx, k);
  }, kind);
  await page.screenshot({ path: `${out}/short-${kind}.png` });
}
// The three states side by side, for the review.
const sheet = await browser.newPage({ viewport: { width: 1120, height: 640 }, deviceScaleFactor: 3 });
const img = (k) => `<img width="360" height="640" src="data:image/png;base64,${readFileSync(`${out}/short-${k}.png`, 'base64')}">`;
await sheet.setContent(`<style>body{margin:0;display:flex;gap:20px;background:#fff}</style>${['level83', 'full', 'message'].map(img).join('')}`);
await sheet.screenshot({ path: `${out}/short.png` });
await browser.close();
