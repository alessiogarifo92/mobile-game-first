import { expect, test, type Page } from '@playwright/test';
import { LAST_LEVEL, checkOnScreen, mix, play, tapLevel, waitScene, waitSim } from './helpers';

/**
 * Direction B of the symbols canvas (#293, #288): signs you see instead of labels you read. With EVIDENCE set, each step
 * leaves a screenshot in docs/test-evidence/293-288-direzione-b/.
 * - #293: a paint drop with the number replaces "↩N"; a dashed drop pulsing in the last free slot replaces "↩N!".
 */
const KEY = 'mix-and-splash/progress/v1';
const ALL_TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'brown', 'stone', 'queue', 'leftover'];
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

async function start(page: Page, language: 'it' | 'en', level: number, extra: Record<string, unknown> = {}) {
  const save = { unlocked: LAST_LEVEL, completed: [], sound: false, language, seenTips: ALL_TIPS, ...extra };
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
    }
  });
}
