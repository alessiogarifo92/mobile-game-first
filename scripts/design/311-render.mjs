// Renders the mockup of the win and jam states the design does not show (#311): node scripts/design/311-render.mjs [folder]
// `node scripts/design/311-render.mjs scan <level> <screen>` lists the random games that jam, to pick examples.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const scan = process.argv[2] === 'scan';
const out = scan ? null : process.argv[2] ?? 'docs/design/311-end';
const stub = { name: 'phaser', setup: (b) => { b.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export default { Math: { Vector2: class { constructor(x, y) { this.x = x; this.y = y; } } } }' })); } };
const bundle = await build({ entryPoints: ['scripts/design/311-mock.ts'], bundle: true, write: false, format: 'iife', globalName: 'Mock', plugins: [stub] });
const font = (family, weight, file) => `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`src/game/fonts/${file}`, 'base64')})}`;
const css = font('Fredoka', 600, 'fredoka-latin-600-normal.woff2') + font('Nunito', 700, 'nunito-latin-700-normal.woff2');
const TALL = 1600;
const SHORT = 1280;
const SHEETS = JSON.parse(readFileSync(new URL('./311-shots.json', import.meta.url), 'utf8'));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1700, height: 1100 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
if (scan) {
  await page.setContent('<p></p>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const rows = await page.evaluate(([id, screen]) => window.Mock.scan(id, screen, 200), [Number(process.argv[3]), Number(process.argv[4])]);
  for (const r of rows) console.log(JSON.stringify(r));
} else {
  mkdirSync(out, { recursive: true });
  for (const { name, title, shots } of SHEETS) {
    const H = (s) => (s.short ? SHORT : TALL);
    await page.setContent(`<style>${css}body{margin:0;background:#fff;color:#2B2D42;font:700 18px Nunito}#s{display:inline-block;padding:32px}h1{font:600 32px Fredoka;margin:0 0 20px}.r{display:flex;gap:32px}figure{margin:0;width:360px}canvas{width:360px;border-radius:14px;outline:1px solid #C4B498;display:block}b{font:600 23px Fredoka;display:block;margin:14px 0 4px}</style>
<div id="s"><h1>${title}</h1><div class="r">${shots.map((s, i) => `<figure><canvas id="c${i}" width="720" height="${H(s)}"></canvas><b>${s.title}</b>${s.text}</figure>`).join('')}</div></div>`);
    await page.evaluate(() => Promise.all(['600 20px Fredoka', '700 20px Nunito'].map((f) => document.fonts.load(f))));
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    for (const [i, s] of shots.entries()) {
      await page.evaluate(([k, shot]) => window.Mock.draw(document.getElementById(`c${k}`).getContext('2d'), shot), [i, { ...s, screen: H(s) }]);
    }
    await page.locator('#s').screenshot({ path: `${out}/${name}.png` });
  }
}
await browser.close();
