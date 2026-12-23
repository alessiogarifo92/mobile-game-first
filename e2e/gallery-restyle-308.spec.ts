import { expect, test, type Page } from '@playwright/test';
import type { Move } from '../src/core/solver';
import { checkOnScreen, dismissTip, mix, openLevel, play, shots, tap, waitScene, waitSim } from './helpers';

/**
 * Gallery restyle 1/6 (#308): the canvas has the phone's real pixels, the text uses the bundled fonts, and a level still
 * plays with real taps to a win. With SHOTS_DIR set, the changed screens are photographed too, on a short and a tall phone.
 */
const KEY = 'mix-and-splash/progress/v1';
const TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'queue', 'leftover', 'brown', 'stone', 'lock', 'film', 'tunnel', 'covered', 'iceTunnel'];
test.describe.configure({ mode: 'parallel' });

const SIZES = [{ width: 360, height: 640 }, { width: 412, height: 915 }];

async function start(page: Page, unlocked: number, language: 'en' | 'it' = 'it', seenTips = TIPS) {
  const completed = Array.from({ length: unlocked - 1 }, (_, i) => i + 1);
  await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ unlocked, completed, sound: false, language, seenTips })]);
  await page.goto('/');
  await waitScene(page, 'menu');
}

for (const size of SIZES) {
  const tag = `${size.width}x${size.height}`;
  test.describe(tag, () => {
    // A real phone's density: the rest of the suite runs at 1 (playwright.config.ts).
    test.use({ viewport: size, deviceScaleFactor: 2.625 });

    test('the canvas is as sharp as the phone, the fonts are the bundled ones, and level 4 is won with taps', async ({ page }) => {
      await start(page, 4);
      const canvas = await page.evaluate(() => {
        const c = document.querySelector('canvas')!;
        return { width: c.width, height: c.height, css: c.getBoundingClientRect().width, ratio: devicePixelRatio };
      });
      // Real pixels up to twice the logical width: at most 1 px of rounding.
      expect(Math.abs(canvas.width - Math.min(1440, canvas.css * canvas.ratio))).toBeLessThanOrEqual(1);
      expect(canvas.width).toBeGreaterThan(720);
      const fonts = await page.evaluate(() => [...document.fonts].map((f) => `${f.family.replaceAll('"', '')} ${f.weight} ${f.status}`).sort());
      expect(fonts).toEqual(['Fredoka 600 loaded', 'Nunito 700 loaded']);
      if (shots) await page.screenshot({ path: `${shots}/01-map-${tag}.png` });

      await openLevel(page, 4);
      await dismissTip(page);
      await page.waitForTimeout(400);
      await checkOnScreen(page, `${tag} level 4`);
      if (shots) await page.screenshot({ path: `${shots}/02-orange-start-${tag}.png` });
      const moves = await mix<Move[]>(page, 'solution');
      const half = Math.ceil(moves.length / 2);
      await play(page, moves.slice(0, half));
      if (shots) await page.screenshot({ path: `${shots}/03-orange-halfway-${tag}.png` });
      await play(page, moves.slice(half));
      await waitSim(page, () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'win');
      await page.waitForTimeout(600);
      if (shots) await page.screenshot({ path: `${shots}/04-win-${tag}.png` });
    });

    test('the map is dragged, and the settings, the guide and a level answer to taps, at the real density', async ({ page }) => {
      await start(page, 40);
      // From level 40 down to level 1: real drags, then a tap on the node.
      await openLevel(page, 1);
      expect(await mix(page, 'levelId')).toBe(1);
      await checkOnScreen(page, `${tag} level 1`);
      await tap(page, 60, 64);
      await waitScene(page, 'menu');
      const gear = await mix<{ x: number; y: number }>(page, 'settingsButton');
      await tap(page, gear.x, gear.y);
      await page.waitForFunction(() => (window as unknown as { __mix: { settingsOpen: boolean } }).__mix.settingsOpen);
      const buttons = await mix<Record<string, { x: number; y: number }>>(page, 'settingsButtons');
      await tap(page, buttons.howto!.x, buttons.howto!.y);
      await waitScene(page, 'howto');
      await page.waitForTimeout(400);
      // A swipe turns the page: the pointer is read in the same units as the drawing.
      const box = (await page.locator('canvas').boundingBox())!;
      const y = box.y + box.height / 2;
      await page.mouse.move(box.x + box.width * 0.8, y);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.2, y, { steps: 8 });
      await page.mouse.up();
      await page.waitForFunction(() => (window as unknown as { __mix: { page: number } }).__mix.page === 1);
      await page.waitForTimeout(400);
      await checkOnScreen(page, `${tag} how to play`);
    });

    // Not even listed without SHOTS_DIR: scripts/ci/shards-cli.ts reads a skipped test as one that never ran.
    if (shots) test('photos of the special cells and the other screens', async ({ page }) => {
      for (const [name, id, moves] of [['05-ice', 31, 0], ['06-hidden', 52, 0], ['07-brown', 102, 4], ['08-key-lock', 201, 2], ['09-film', 302, 3], ['10-full-mix', 450, 5]] as const) {
        const p = await page.context().newPage();
        await start(p, id);
        await openLevel(p, id);
        // A level can open two cards, one after the other.
        for (let i = 0; i < 2; i++) {
          await p.waitForTimeout(600);
          await dismissTip(p);
        }
        const solution = await mix<Move[]>(p, 'solution');
        await play(p, solution.slice(0, moves));
        await p.waitForTimeout(300);
        await p.screenshot({ path: `${shots}/${name}-${tag}.png` });
        await p.close();
      }
      await start(page, 302);
      const gear = await mix<{ x: number; y: number }>(page, 'settingsButton');
      await tap(page, gear.x, gear.y);
      await page.waitForFunction(() => (window as unknown as { __mix: { settingsOpen: boolean } }).__mix.settingsOpen);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${shots}/11-settings-${tag}.png` });
      const buttons = await mix<Record<string, { x: number; y: number }>>(page, 'settingsButtons');
      await tap(page, buttons.howto!.x, buttons.howto!.y);
      await waitScene(page, 'howto');
      for (let i = 0; i < 12; i++) {
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${shots}/12-howto-${String(i).padStart(2, '0')}-${tag}.png` });
        await page.keyboard.press('ArrowRight');
      }
    });
  });
}
