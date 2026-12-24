import { expect, test, type Page } from '@playwright/test';
import { translate } from '../src/core/i18n';
import type { LevelDef } from '../src/core/level';
import type { Move } from '../src/core/solver';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { PANEL_ARM_WAIT, checkOnScreen, jamSequence, mix, openLevel, play, shots, tap, waitRoom, waitScene, waitSim, type Rect } from './helpers';

/**
 * Gallery restyle 4/6 (#311): the end of a level. A win shows the finished painting under its lamp, its name, the room's
 * ten paintings and two buttons; a jam keeps the painting, the full tray and the tin that does not fit in sight, with a
 * panel under them. With SHOTS_DIR set, the states are photographed.
 */
const KEY = 'mix-and-splash/progress/v1';
const TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'queue', 'leftover', 'brown', 'stone', 'lock', 'film', 'tunnel', 'covered', 'iceTunnel', 'iceFilm', 'hiddenFilm', 'hiddenTunnel', 'allPairs'];
test.describe.configure({ mode: 'parallel' });

type Point = { x: number; y: number };
type JamButtons = { continue: Point | null; hint: Point | null; retry: Point };
type JamScreen = { panel: { top: number; height: number }; tray: { tray: Rect; slots: Rect[]; stuck: Point & { size: number } }; missing: string };
type WinScreen = { frame: Rect; card: Rect; tableY: number; strip: { y: number; size: number; textY: number }; next: Rect; secondary: Rect; covered: boolean; settled: boolean };

async function start(page: Page, id: number, language: 'it' | 'en') {
  const completed = Array.from({ length: id - 1 }, (_, i) => i + 1);
  await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ unlocked: id, completed, sound: false, language, seenTips: TIPS })]);
  await page.goto('/');
  await waitScene(page, 'menu');
  await openLevel(page, id);
}
const overlay = (page: Page, what: 'win' | 'jam') => waitSim(page, what === 'win' ? won : stuckNow);
const won = () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'win';
const stuckNow = () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'jam';
const texts = async (page: Page) => (await page.evaluate(() => window.__mixBounds!())).filter((o) => o.type === 'Text' && o.text);
const bottom = (r: Rect) => r.y + r.h;

/** The first level whose shortest jam leaves more than three pixels to paint. */
const jammed = (levels as LevelDef[]).slice(10, 60)
  .map((def) => ({ id: def.id, moves: jamSequence(def) }))
  .filter((c) => c.moves && c.id % 10 !== 0)
  .sort((a, b) => a.moves!.length - b.moves!.length || a.id - b.id)[0]!;

for (const size of [{ width: 360, height: 640 }, { width: 412, height: 915 }]) {
  for (const language of ['it', 'en'] as const) {
    const tag = `${size.width}x${size.height}-${language}`;
    test.describe(tag, () => {
      test.use({ viewport: size });
      const shot = async (page: Page, name: string) => {
        if (shots) await page.screenshot({ path: `${shots}/${name}-${tag}.png` });
      };

      test('a win hangs the painting on the wall, names it and leads on or back to the room', async ({ page }) => {
        await start(page, 11, language);
        await play(page, await mix<Move[]>(page, 'solution'));
        await overlay(page, 'win');
        await page.waitForFunction(() => (window as unknown as { __mix: { winScreen: { covered: boolean; settled: boolean } } }).__mix.winScreen.settled);
        await page.waitForTimeout(PANEL_ARM_WAIT);
        await shot(page, '01-win');
        const L = await mix<WinScreen>(page, 'winScreen');
        expect(L.covered).toBe(true);
        // One thing under the other, none over the painting.
        expect(L.card.y).toBeGreaterThan(bottom(L.frame));
        expect(L.strip.y).toBeGreaterThan(bottom(L.card));
        expect(L.next.y).toBeGreaterThan(L.tableY);
        const said = (await texts(page)).filter((o) => o.depth >= 10).map((o) => o.text);
        const name = translate(language, `level.${(levels as LevelDef[])[10]!.name}` as Parameters<typeof translate>[1]);
        expect(said).toEqual(expect.arrayContaining([translate(language, 'win.title'), name, translate(language, 'win.next'), translate(language, 'win.map')]));
        // Room 2 with this first painting just hung.
        expect(said.some((s) => (language === 'it' ? /^Sala 2, .+: 1 quadro su 10$/ : /^Room 2, .+: 1 of 10 paintings$/).test(s!))).toBe(true);
        await checkOnScreen(page, `win ${tag}`);
        const buttons = await mix<{ next: Point; second: Point }>(page, 'winButtons');
        await tap(page, buttons.second.x, buttons.second.y);
        await waitRoom(page, 2);
      });

      test('a jam covers nothing: painting, tray and the tin that does not fit stay in sight, with the reason', async ({ page }) => {
        await start(page, jammed.id, language);
        await play(page, jammed.moves!);
        await overlay(page, 'jam');
        await page.waitForTimeout(PANEL_ARM_WAIT);
        await shot(page, '02-jam');
        const J = await mix<JamScreen>(page, 'jamScreen');
        const { tray, stuck } = J.tray;
        const frame = await mix<Rect>(page, 'beltRect');
        const signs = (await texts(page)).filter((o) => o.depth >= 10);
        const missing = signs.find((o) => o.text === J.missing)!;
        const ring = (stuck.size * 1.2) / 2;
        expect(missing.y).toBeGreaterThanOrEqual(bottom(frame));
        expect(bottom(missing)).toBeLessThanOrEqual(tray.y);
        expect(stuck.x - ring).toBeGreaterThan(tray.x + tray.w);
        const word = signs.find((o) => o.text === translate(language, 'jam.stuck'))!;
        expect(word.x).toBeGreaterThanOrEqual(stuck.x + ring);
        expect(word.x + word.w).toBeLessThanOrEqual(720);
        expect(J.panel.top).toBeGreaterThan(bottom(tray));
        expect(J.panel.top).toBeGreaterThan(stuck.y + ring);
        expect(signs.some((o) => (language === 'it' ? /^Il (rosso|giallo|blu) torna con/ : /^The (red|yellow|blue) bucket comes back/).test(o.text!.replace(/\n/g, ' ')))).toBe(true);
        await checkOnScreen(page, `jam ${tag}`);

        // The signs of the board can still be looked up.
        const { legend } = await mix<{ legend: Point }>(page, 'header');
        await tap(page, legend.x, legend.y);
        await page.waitForFunction(() => (window as unknown as { __mix: { legend: unknown } }).__mix.legend !== null);
        const { close } = await mix<{ close: Point }>(page, 'legend');
        await tap(page, close.x, close.y);

        // One more slot: the tray goes back to its place with the tin in it, and the name card returns.
        const { continue: more } = await mix<JamButtons>(page, 'jamButtons');
        const slots = (await mix<Rect[]>(page, 'slots')).length;
        await tap(page, more!.x, more!.y);
        await page.waitForFunction(() => (window as unknown as { __mix: { overlay: unknown } }).__mix.overlay === null);
        expect(await mix(page, 'jamScreen')).toBeNull();
        expect((await mix<Rect[]>(page, 'slots')).length).toBe(slots + 1);
        await shot(page, '03-after-extra-slot');
        expect((await texts(page)).filter((o) => o.depth >= 10)).toEqual([]);
      });
    });
  }
}
