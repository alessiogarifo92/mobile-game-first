import { expect, test, type Page } from '@playwright/test';
import type { Move } from '../src/core/solver';
import { mix, openLevel, play, pressToRoom, shots, tap, waitScene, waitSim, type Rect } from './helpers';

const KEY = 'mix-and-splash/progress/v1';
const TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'brown', 'stone', 'queue', 'leftover'];
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

async function start(page: Page, save: object) {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify({ sound: false, language: 'en', seenTips: TIPS, ...save })] as const);
  await page.goto('/');
  await waitScene(page, 'menu');
}

const won = () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'win';

test.describe('win panel ignores taps meant for the board (#161)', () => {
  test.use({ viewport: { width: 412, height: 915 } });

  test('a tap on a bucket right after the win does not leave the level', async ({ page }) => {
    await start(page, { unlocked: 166, completed: range(1, 165) });
    await openLevel(page, 166);
    const solution = await mix<Move[]>(page, 'solution');
    const columns = await mix<Rect[]>(page, 'columns');
    const panel = await mix<{ second: { x: number; y: number } }>(page, 'winButtons');
    // The win screen's second button lies over the columns of buckets (#311; over the slots before): a tap meant for a
    // bucket there is the very case of the bug.
    const column = columns[1]!;
    const at = { x: column.x + column.w / 2, y: panel.second.y };
    expect(at.y).toBeGreaterThan(column.y);
    expect(at.y).toBeLessThan(column.y + column.h);
    expect(Math.abs(panel.second.x - at.x)).toBeLessThan(300);
    // Tap the bucket in the same frame the panel shows up (a tap that is "in flight" at the win), from inside the page so
    // a slow runner cannot push it past the arming window.
    const tapped = page.evaluate(([x, y]) => new Promise<number>((resolve) => {
      const canvas = document.querySelector('canvas')!;
      const box = canvas.getBoundingClientRect();
      const k = box.width / 720;
      const start = performance.now();
      const poll = () => {
        if ((window as unknown as { __mix: { overlay: string } }).__mix.overlay !== 'win') return void requestAnimationFrame(poll);
        const init = { bubbles: true, clientX: box.x + x! * k, clientY: box.y + y! * k, button: 0 };
        canvas.dispatchEvent(new MouseEvent('mousedown', init));
        canvas.dispatchEvent(new MouseEvent('mouseup', init));
        resolve(performance.now() - start);
      };
      poll();
    }), [at.x, at.y]);
    await play(page, solution);
    expect(await tapped).toBeGreaterThan(0);
    await page.waitForTimeout(150);
    expect(await mix(page, 'scene')).toBe('play');
    expect(await mix(page, 'overlay')).toBe('win');
    if (shots) await page.screenshot({ path: `${shots}/01-pannello-dopo-tocco-sullo-slot.png` });
    // Its own button still works once the panel is armed.
    await page.waitForTimeout(600);
    const buttons = await mix<{ second: { x: number; y: number } }>(page, 'winButtons');
    await tap(page, buttons.second.x, buttons.second.y);
    await waitScene(page, 'menu');
  });
});

test.describe('stage boss win panel (#155, #154)', () => {
  test.use({ viewport: { width: 412, height: 915 } });

  for (const language of ['it', 'en'] as const) {
    test(`shows name, moves and the stage message (${language})`, async ({ page }) => {
      await start(page, { unlocked: 10, completed: range(1, 9), language });
      await openLevel(page, 10);
      await play(page, await mix<Move[]>(page, 'solution'));
      await waitSim(page, won);
      const text = await mix<string>(page, 'winText');
      expect(text).toMatch(language === 'it' ? /\d+ mosse/ : /\d+ moves/);
      expect(text).toContain(language === 'it' ? 'Sala completata!' : 'Room complete!');
      expect(text).not.toContain('Mondo');
      if (shots) await page.screenshot({ path: `${shots}/0${language === 'it' ? 2 : 3}-boss-vittoria-${language}.png` });
    });
  }
});

test.describe('room titles do not touch their count or the buttons beside them (#160)', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  for (const language of ['en', 'it'] as const) {
    test(`every room of the universe, ${language}`, async ({ page }) => {
      await start(page, { unlocked: 181, completed: range(1, 180), language });
      await pressToRoom(page, 'Home', 11);
      for (let stage = 11; stage <= 20; stage++) {
        if (stage > 11) await pressToRoom(page, 'ArrowRight', stage);
        const objs = await page.evaluate(() => window.__mixBounds!());
        const title = objs.find((o) => new RegExp(`^(Room|Sala) ${stage - 10}: .`).test(o.text ?? ''))!;
        const count = objs.find((o) => /^\d+ (of 10 paintings? hung|quadr[oi] appes[oi] su 10)$/.test(o.text ?? ''))!;
        expect(title, `title of stage ${stage}`).toBeTruthy();
        expect(count, `count of stage ${stage}`).toBeTruthy();
        const targets = await mix<{ kind: string; x: number; y: number; w: number; h: number }[]>(page, 'targets');
        const plan = targets.find((o) => o.kind === 'plan')!, settings = targets.find((o) => o.kind === 'settings')!;
        for (const o of [title, count]) {
          expect(o.x, `stage ${stage}, "${o.text}"`).toBeGreaterThanOrEqual(plan.x + plan.w);
          expect(o.x + o.w, `stage ${stage}, "${o.text}"`).toBeLessThanOrEqual(settings.x);
        }
        // The line boxes carry empty space above and below the letters: the drawn heights are about 70% of them.
        expect(title.y + title.h * 0.85, `stage ${stage}`).toBeLessThanOrEqual(count.y + count.h * 0.15);
        if (shots && language === 'en' && stage === 19) await page.screenshot({ path: `${shots}/04-mappa-stage19-360x640-en.png` });
      }
    });
  }
});
