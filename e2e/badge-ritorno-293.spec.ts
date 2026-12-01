import { expect, test, type Page } from '@playwright/test';
import { LAST_LEVEL, checkOnScreen, dismissTip, openLevel, waitScene, waitSim } from './helpers';

/**
 * #293: the "↩N" pills never show before the "Why it came back" card that explains them. A level that does not open
 * that card keeps them hidden (level 2 of a new player, whose card is the slots one) (and with them the way out of the jam of #182); the level that opens it draws the first
 * pills behind the card, and they stay once it is closed. With EVIDENCE set, each step leaves a screenshot in
 * docs/test-evidence/293-badge-ritorno/.
 */
const KEY = 'mix-and-splash/progress/v1';
const evidence = process.env.EVIDENCE;
const BASE = ['guide', 'slots', 'belt'];
type Sim = { tip: string | null; leftoverHints: string[]; escape: unknown };
const sim = (page: Page) => page.evaluate(() => {
  const m = (window as unknown as { __mix: Sim }).__mix;
  return { tip: m.tip, leftoverHints: [...m.leftoverHints], escape: m.escape };
});

for (const size of [{ width: 360, height: 640 }, { width: 412, height: 915 }]) {
  test.describe(`on a ${size.width}x${size.height} phone`, () => {
    test.use({ viewport: size });
    for (const language of ['it', 'en'] as const) {
      const tag = `${language}-${size.width}x${size.height}`;
      const shot = (page: Page, name: string) => evidence ? page.screenshot({ path: `docs/test-evidence/293-badge-ritorno/${name}-${tag}.png` }) : Promise.resolve();

      async function start(page: Page, seenTips: string[], level: number) {
        const save = { unlocked: LAST_LEVEL, completed: [1, 2], sound: false, language, seenTips };
        await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify(save)]);
        await page.goto('/');
        await waitScene(page, 'menu');
        await openLevel(page, level);
      }

      test(`level 2, before "Why it came back": no "↩" pill and no way-out line (${tag})`, async ({ page }) => {
        await start(page, ['guide'], 2);
        await page.waitForTimeout(900);
        const s = await sim(page);
        expect(s.tip).toBeNull();
        expect(s.leftoverHints).toEqual([]);
        expect(s.escape).toBeNull();
        await shot(page, '01-livello-2-senza-badge');
      });

      test(`once the slots card is seen, level 2 opens "Why it came back" and its first pills with it; they stay after (${tag})`, async ({ page }) => {
        await start(page, BASE, 2);
        await waitSim(page, () => (window as unknown as { __mix: Sim }).__mix.tip !== null);
        const open = await sim(page);
        expect(open.tip).toBe('leftover');
        // Drawn behind the card while it is open: the card names what the player sees on the board.
        await waitSim(page, () => (window as unknown as { __mix: Sim }).__mix.leftoverHints.length > 0);
        for (const l of (await sim(page)).leftoverHints) expect(l).toMatch(/^↩\d+!?$/);
        await checkOnScreen(page, `leftover ${tag}`);
        await shot(page, '02-scheda-con-badge');
        await dismissTip(page);
        const after = await sim(page);
        expect(after.tip).toBeNull();
        expect(after.leftoverHints.length).toBeGreaterThan(0);
        await shot(page, '03-badge-dopo-scheda');
      });

      test(`a save that saw the card shows the pills at once (${tag})`, async ({ page }) => {
        await start(page, [...BASE, 'leftover', 'blocked'], 2);
        await waitSim(page, () => (window as unknown as { __mix: Sim }).__mix.leftoverHints.length > 0);
        expect((await sim(page)).tip).toBeNull();
      });
    }
  });
}
