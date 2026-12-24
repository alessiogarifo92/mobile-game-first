// Renders the mockup of the map navigation (#312): node scripts/design/312-render.mjs [output folder]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const out = process.argv[2] ?? 'docs/design/312-map-navigation';
mkdirSync(out, { recursive: true });
const stub = { name: 'phaser', setup: (b) => { b.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export default { Math: { Vector2: class { constructor(x, y) { this.x = x; this.y = y; } } } }' })); } };
const bundle = await build({ entryPoints: ['scripts/design/312-mock.ts'], bundle: true, write: false, format: 'iife', globalName: 'Mock', plugins: [stub] });
const font = (family, weight, file) => `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`src/game/fonts/${file}`, 'base64')})}`;
const css = font('Fredoka', 600, 'fredoka-latin-600-normal.woff2') + font('Nunito', 700, 'nunito-latin-700-normal.woff2');

const SHEETS = {
  '1-rooms': { title: 'Passare da una sala all’altra: tre modi', shots: [
    ['doors', 'A. Porte', 'Una sala per schermata. Tocchi la porta o scorri di lato.'],
    ['scroll', 'B. Corridoio', 'Le sale sono una sotto l’altra e scorri in giù. Il tavolo resta fermo. Qui è a metà strada.'],
    ['tabs', 'C. Linguette', 'Le dieci sale sempre in vista, in alto. Bersagli stretti e quadri più piccoli.']] },
  '2-plan-and-states': { title: 'Pianta e sale, con le porte', shots: [
    ['plan', 'Pianta', 'La apre il pulsante mappa. Tocchi una sala e ci vai; tocchi un universo aperto e si espande.'],
    ['finished', 'Sala finita', 'Dieci quadri appesi. Quello del boss ha la cornice oro.'],
    ['locked', 'Sala chiusa', 'La puoi guardare: dice quale livello la apre. Il rombo segna i livelli difficili.'],
    ['first', 'Primo avvio', 'Resta il suggerimento di oggi, sopra il cavalletto.']] },
  '3-short-phone': { title: 'Telefono corto (360 × 640)', shots: [
    ['doors-short', 'Sala', 'Quadri un po’ più bassi, barattoli e pulsante più compatti.'],
    ['plan-short', 'Pianta', 'I cinque universi stanno in una schermata.']] },
};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1700, height: 1100 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
for (const [name, { title, shots }] of Object.entries(SHEETS)) {
  const H = (s) => (s.endsWith('-short') ? 693 : 844);
  await page.setContent(`<style>${css}body{margin:0;background:#fff;color:#2B2D42;font:700 18px Nunito}#s{display:inline-block;padding:32px}h1{font:600 32px Fredoka;margin:0 0 20px}.r{display:flex;gap:32px}figure{margin:0;width:390px}canvas{width:390px;border-radius:18px;outline:1px solid #C4B498;display:block}b{font:600 23px Fredoka;display:block;margin:14px 0 4px}</style>
<div id="s"><h1>${title}</h1><div class="r">${shots.map(([s, t, d]) => `<figure><canvas id="${s}" width="780" height="${H(s) * 2}"></canvas><b>${t}</b>${d}</figure>`).join('')}</div></div>`);
  await page.evaluate(() => Promise.all(['600 20px Fredoka', '700 20px Nunito'].map((f) => document.fonts.load(f))));
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (const [s] of shots) {
    await page.evaluate((id) => { const c = document.getElementById(id).getContext('2d'); c.scale(2, 2); window.Mock.draw(c, id); }, s);
  }
  await page.locator('#s').screenshot({ path: `${out}/${name}.png` });
}
await browser.close();
