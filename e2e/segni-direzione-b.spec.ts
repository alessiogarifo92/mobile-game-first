import { expect, test, type Page } from '@playwright/test';
import { LAST_LEVEL, checkOnScreen, mix, play, tap, tapLevel, waitScene, waitSim } from './helpers';

/**
 * Direction B of the symbols canvas (#293, #288): signs you see instead of labels you read. With EVIDENCE set, each step
 * leaves a screenshot in docs/test-evidence/293-288-direzione-b/.
 * - #293: a paint drop with the number replaces "↩N"; a dashed drop pulsing in the last free slot replaces "↩N!".
 * - #288: a dashed thread ties the keys to their padlocks; tabs replace "+N" under a column; a strip of belt and one
 *   bucket outline per place replace "BELT 0/2".
 * - The legend: a header button opens a sheet with every sign; the game waits while it is open.
 */
const KEY = 'mix-and-splash/progress/v1';
const ALL_TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'brown', 'stone', 'queue', 'leftover', 'film', 'tunnel', 'lock'];
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const evidence = process.env.EVIDENCE;
const DIR = 'docs/test-evidence/293-288-direzione-b';

async function openLevel(page: Page, id: number) {
  for (let i = 0; i < 3; i++) {
    await tapLevel(page, id);
    const opened = await page.waitForFunction(() => (window as unknown as { __mix: { scene: string } }).__mix.scene === 'play', null, { timeout: 3000 })
      .then(() => true, () => false);
    if (opened) return;
  }
  throw new Error(`level ${id} did not open`);
}

/**
 * Opens `level` from a save where every earlier level is done, so the map opens on that level's node. With
 * `completed: []` the map opened on level 1 and reaching level 83 took 17 drags (~45 s locally, up to 2.1 min on a
 * CI runner, past the 120 s timeout: #303). Which levels are done does not change how the opened level plays.
 */
async function start(page: Page, language: 'it' | 'en', level: number, extra: Record<string, unknown> = {}) {
  const save = { unlocked: Math.max(LAST_LEVEL, level), completed: range(1, level - 1), sound: false, language, seenTips: ALL_TIPS, ...extra };
  await page.addInitScript(([key, v]) => localStorage.setItem(key, v), [KEY, JSON.stringify(save)] as const);
  await page.goto('/');
  await waitScene(page, 'menu');
  await openLevel(page, level);
}

for (const size of [{ width: 360, height: 640 }, { width: 412, height: 915 }]) {
  test.describe(`on a ${size.width}x${size.height} phone`, () => {
    test.use({ viewport: size });
    for (const language of ['it', 'en'] as const) {
      const tag = `${language}-${size.width}x${size.height}`;
      const shot = (page: Page, name: string) => (evidence ? page.screenshot({ path: `${DIR}/${name}-${tag}.png` }) : Promise.resolve());

      test(`#293: buckets that would bring paint back show a drop with the number (${tag})`, async ({ page }) => {
        test.setTimeout(120_000);
        // Level 83: the blue 12 at the top of its column has 2 pixels in reach, so its drop reads 10 from the start.
        await start(page, language, 83);
        await waitSim(page, () => (window as unknown as { __mix: { leftoverHints: string[] } }).__mix.leftoverHints.length > 0);
        const calm = await mix<string[]>(page, 'leftoverHints');
        expect(calm).toContain('10');
        for (const l of calm) expect(l).toMatch(/^\d+!?$/);
        expect(await mix<unknown>(page, 'urgent')).toBeNull();
        await checkOnScreen(page, `drops ${tag}`);
        await shot(page, '01-goccia-normale');
      });

      test(`#293: the last free slot pulses before a jam (${tag})`, async ({ page }) => {
        test.setTimeout(120_000);
        // Level 13: after the first column runs dry, its last bucket waits and would take the last free slot.
        await start(page, language, 13);
        await play(page, [0, 0, 0, 0].map((index) => ({ from: 'column' as const, index })));
        await page.waitForFunction(() => (window as unknown as { __mix: { urgent: unknown } }).__mix.urgent !== null, null, { timeout: 60_000 });
        const urgent = await mix<{ kind: string; index?: number }>(page, 'urgent');
        expect(['slot', 'full']).toContain(urgent.kind);
        expect((await mix<string[]>(page, 'leftoverHints')).some((h) => h.endsWith('!'))).toBe(true);
        if (urgent.kind === 'slot') {
          const filled = await mix<boolean[]>(page, 'slotFilled');
          expect(filled[urgent.index!]).toBe(false);
          expect(filled.filter((f) => !f)).toHaveLength(1);
        }
        await checkOnScreen(page, `urgent ${tag}`);
        await shot(page, '02-goccia-urgente');
      });

      test(`#288: a dashed thread runs from the keys to each closed padlock, and goes once they open (${tag})`, async ({ page }) => {
        test.setTimeout(120_000);
        // Level 201, the debut of locks and keys: the map is on universe 3 once universe 2 is done.
        await start(page, language, 201);
        await waitSim(page, () => (window as unknown as { __mix: { keyThreads: number } }).__mix.keyThreads > 0);
        expect(await mix<number>(page, 'keyThreads')).toBe(await mix<number>(page, 'locked'));
        await checkOnScreen(page, `threads ${tag}`);
        await shot(page, '03-filo-chiave-lucchetti');
        expect(await play(page, await mix<{ from: 'column' | 'slot'; index: number }[]>(page, 'solution'))).toEqual([]);
        await waitSim(page, () => (window as unknown as { __mix: { locked: number } }).__mix.locked === 0);
        expect(await mix<number>(page, 'keyThreads')).toBe(0);
      });

      test(`#288: tabs count the hidden buckets, and the belt load is not "BELT 0/2" (${tag})`, async ({ page }) => {
        test.setTimeout(120_000);
        // Level 40: one column holds 7 buckets (4 behind the three shown, 5 behind the two of a short phone, #310), and the
        // belt takes 2.
        await start(page, language, 40);
        const tabs = await mix<number[]>(page, 'tabs');
        expect(Math.max(...tabs)).toBe(size.height === 640 ? 5 : 4);
        const texts = (await page.evaluate(() => window.__mixBounds!())).filter((o) => o.type === 'Text').map((o) => o.text ?? '');
        expect(texts.some((t) => /^\+\d/.test(t))).toBe(false);
        expect(texts.some((t) => /^(BELT|NASTRO) /.test(t))).toBe(false);
        // Published once the first frame is drawn, which can come after the scene has opened on a loaded machine.
        await waitSim(page, () => (window as unknown as { __mix: { beltMarks: unknown } }).__mix.beltMarks !== null);
        const belt = await mix<{ x: number; y: number; w: number; h: number }>(page, 'beltMarks');
        expect(belt.w).toBeGreaterThan(0);
        await checkOnScreen(page, `tabs ${tag}`);
        await shot(page, '04-linguette-e-nastro');
      });

      test(`the legend button opens every sign, this level's first, and the game waits under it (${tag})`, async ({ page }) => {
        test.setTimeout(120_000);
        await start(page, language, 201);
        const button = await mix<{ x: number; y: number }>(page, 'legendButton');
        await tap(page, button.x, button.y);
        await page.waitForFunction(() => (window as unknown as { __mix: { legend: unknown } }).__mix.legend !== null);
        const legend = await mix<{ rows: string[]; others: string[]; close: { x: number; y: number } }>(page, 'legend');
        expect(legend.rows).toEqual(expect.arrayContaining(['drop', 'urgent', 'belt', 'key', 'lock', 'pattern']));
        expect([...legend.rows, ...legend.others]).toHaveLength(13);
        await checkOnScreen(page, `legend ${tag}`);
        await shot(page, '05-legenda');
        // A tap on a column while the sheet is open launches nothing.
        const columns = await mix<{ x: number; y: number; w: number; h: number }[]>(page, 'columns');
        await tap(page, columns[0]!.x + columns[0]!.w / 2, columns[0]!.y + 40);
        expect(await mix<number>(page, 'moves')).toBe(0);
        await tap(page, legend.close.x, legend.close.y);
        await page.waitForFunction(() => (window as unknown as { __mix: { legend: unknown } }).__mix.legend === null);
        await play(page, [{ from: 'column', index: 0 }]);
        expect(await mix<number>(page, 'moves')).toBe(1);
      });
    }
  });
}
