import { expect, test, type Page } from '@playwright/test';
import { translate } from '../src/core/i18n';
import type { Move } from '../src/core/solver';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { checkOnScreen, dismissTip, mix, openLevel, play, shots, tap, waitScene, waitSim, type Rect } from './helpers';

/**
 * Gallery restyle 3/6 (#310): the play screen is a wall with the framed picture over a work table. Tall phones have a name
 * card and three rows of buckets; short ones have the name in the header, one queued row, and messages in a strip over the
 * table. With SHOTS_DIR set, the states are photographed on both.
 */
const KEY = 'mix-and-splash/progress/v1';
const TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'queue', 'leftover', 'brown', 'stone', 'lock', 'film', 'tunnel', 'covered', 'iceTunnel', 'iceFilm', 'hiddenFilm', 'hiddenTunnel', 'allPairs'];
const COUNT = { it: (n: number, total: number) => `${n} di ${total}`, en: (n: number, total: number) => `${n} of ${total}` };
test.describe.configure({ mode: 'parallel' });

type Point = { x: number; y: number };

async function start(page: Page, id: number, language: 'it' | 'en', seenTips = TIPS) {
  const completed = Array.from({ length: id - 1 }, (_, i) => i + 1);
  await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ unlocked: id, completed, sound: false, language, seenTips })]);
  await page.goto('/');
  await waitScene(page, 'menu');
  await openLevel(page, id);
}
const texts = async (page: Page) => (await page.evaluate(() => window.__mixBounds!())).filter((o) => o.type === 'Text' && o.text);
const nameOf = (id: number, language: 'it' | 'en') => translate(language, `level.${levels[id - 1]!.name}` as Parameters<typeof translate>[1]);

for (const size of [{ width: 360, height: 640, short: true }, { width: 412, height: 915, short: false }]) {
  for (const language of ['it', 'en'] as const) {
    const tag = `${size.width}x${size.height}-${language}`;
    test.describe(tag, () => {
      test.use({ viewport: { width: size.width, height: size.height } });
      const shot = async (page: Page, name: string) => {
        if (shots) await page.screenshot({ path: `${shots}/${name}-${tag}.png` });
      };

      test('the name, the counts and the picture have their own place, and no header button is a text glyph', async ({ page }) => {
        // Level 41 is 10x10 and paints all four corners.
        await start(page, 41, language);
        const all = await texts(page);
        const name = all.find((o) => o.text === nameOf(41, language))!;
        const [belt, slots, columns] = await Promise.all([mix<Rect>(page, 'beltRect'), mix<Rect[]>(page, 'slots'), mix<Rect[]>(page, 'columns')]);
        if (size.short) {
          expect(name.y + name.h).toBeLessThanOrEqual(belt.y);
          expect(name.x).toBeGreaterThan(204); // clear of the inner header buttons
          expect(name.x + name.w).toBeLessThan(516);
        } else {
          expect(name.y).toBeGreaterThanOrEqual(belt.y + belt.h);
          expect(name.y + name.h).toBeLessThan(slots[0]!.y);
        }
        expect(belt.y + belt.h).toBeLessThan(slots[0]!.y);
        expect(slots[0]!.y + slots[0]!.h).toBeLessThan(columns[0]!.y);
        expect(all.some((o) => /[◀⟲🔊🔇]/u.test(o.text!))).toBe(false);
        const load = await mix<{ used: number; capacity: number }>(page, 'belt');
        expect(all.map((o) => o.text)).toEqual(expect.arrayContaining([COUNT[language](0, slots.length), COUNT[language](0, load.capacity)]));
        await checkOnScreen(page, `level 41 ${tag}`);
        await shot(page, '01-start');
        await play(page, (await mix<Move[]>(page, 'solution')).slice(0, 2));
        await shot(page, '02-two-moves');
      });

      test('a message leaves the way of the tins free, and the name card comes back after the first launch', async ({ page }) => {
        await start(page, 2, language);
        const line = translate(language, 'hint.2' as Parameters<typeof translate>[1]);
        const message = (await texts(page)).find((o) => o.text === line)!;
        const belt = await mix<Rect>(page, 'beltRect');
        const slots = await mix<Rect[]>(page, 'slots');
        expect(message.y).toBeGreaterThanOrEqual(belt.y + belt.h);
        expect(message.y + message.h).toBeLessThan(slots[0]!.y);
        await shot(page, '03-message');
        await play(page, (await mix<Move[]>(page, 'solution')).slice(0, 1));
        const after = (await texts(page)).map((o) => o.text);
        expect(after).not.toContain(line);
        expect(after).toContain(nameOf(2, language));
      });

      test('the guide of level 1 speaks under the picture while the bucket rides', async ({ page }) => {
        await start(page, 1, language, []);
        await shot(page, '04-guide');
        const column = (await mix<Rect[]>(page, 'columns'))[(await mix<Move[]>(page, 'solution'))[0]!.index]!;
        await tap(page, column.x + column.w / 2, column.y + 48);
        const line = translate(language, 'guide.watch');
        await waitSim(page, () => (window as unknown as { __mix: { beltBusy: boolean } }).__mix.beltBusy);
        const watch = (await texts(page)).find((o) => o.text?.replace(/\n/g, ' ') === line)!;
        const belt = await mix<Rect>(page, 'beltRect');
        expect(watch.y).toBeGreaterThanOrEqual(belt.y + belt.h);
        await checkOnScreen(page, `guide ${tag}`);
      });

      test('the four header buttons answer: sound, legend, restart, home', async ({ page }) => {
        await start(page, 3, language);
        await dismissTip(page);
        const header = await mix<Record<'home' | 'legend' | 'sound' | 'retry', Point>>(page, 'header');
        const sound = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).sound as boolean, KEY);
        await tap(page, header.sound.x, header.sound.y);
        expect(await sound()).toBe(true);
        await tap(page, header.sound.x, header.sound.y);
        expect(await sound()).toBe(false);
        await play(page, (await mix<Move[]>(page, 'solution')).slice(0, 1));
        expect(await mix<number>(page, 'moves')).toBe(1);
        // 20 CSS px off the centre is still the button: 44 px wide at least.
        await tap(page, header.retry.x + 20 * (720 / size.width), header.retry.y);
        await page.waitForFunction(() => window.__mix?.scene === 'play' && window.__mix.moves === 0);
        await tap(page, header.legend.x, header.legend.y);
        await page.waitForFunction(() => (window as unknown as { __mix: { legend: unknown } }).__mix.legend !== null);
        const { close } = await mix<{ close: Point }>(page, 'legend');
        await tap(page, close.x, close.y);
        await page.waitForFunction(() => (window as unknown as { __mix: { legend: unknown } }).__mix.legend === null);
        await tap(page, header.home.x, header.home.y);
        await waitScene(page, 'menu');
      });
    });
  }
}
