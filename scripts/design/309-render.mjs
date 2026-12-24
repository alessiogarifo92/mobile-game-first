// Renders the sheets of the round tins (#309): node scripts/design/309-render.mjs [output folder]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const out = process.argv[2] ?? 'docs/design/309-tins';
mkdirSync(out, { recursive: true });
const bundle = await build({ entryPoints: ['scripts/design/309-mock.ts'], bundle: true, write: false, format: 'iife', globalName: 'Mock', external: ['phaser'] });
const font = (family, weight, file) => `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`src/game/fonts/${file}`, 'base64')})}`;
const css = font('Fredoka', 600, 'fredoka-latin-600-normal.woff2') + font('Nunito', 700, 'nunito-latin-700-normal.woff2');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
await page.setContent(`<style>${css}body{margin:0}</style><canvas id="c" width="1080" height="1920" style="width:360px;height:640px"></canvas>`);
await page.evaluate(() => Promise.all(['600 20px Fredoka', '700 20px Nunito'].map((f) => document.fonts.load(f))));
await page.addScriptTag({ content: bundle.outputFiles[0].text });
for (const kind of ['states', 'styles']) {
  await page.evaluate((k) => {
    const ctx = document.getElementById('c').getContext('2d');
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    window.Mock.draw(ctx, k);
  }, kind);
  await page.screenshot({ path: `${out}/${kind}.png` });
}
await browser.close();
