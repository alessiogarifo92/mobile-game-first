import { expect, test, type Page } from '@playwright/test';
import { MIN_TOUCH } from '../src/core/layout';
import { checkOnScreen, goToRoom, mix, openPlan, pressToRoom, room, shots, tap, tapLevel, waitRoom, waitScene, type Rect } from './helpers';

/**
 * Gallery restyle 5/6 (#312): the map is one room of the gallery per screen. What opens a level and what must not, the
 * doors, the way back to today's painting, the album of a finished room, and the museum plan.
 */
const KEY = 'mix-and-splash/progress/v1';
const TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'queue', 'leftover', 'map'];
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
type Point = { x: number; y: number };
type Target = Rect & { kind: string; id?: number; stage?: number };

async function start(page: Page, current: number, language: 'en' | 'it' = 'it') {
  await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ unlocked: current, completed: range(1, current - 1), sound: false, language, seenTips: TIPS })]);
  await page.goto('/');
  await waitScene(page, 'menu');
}

/** A tap that must change nothing: the same room is still there a moment later. */
async function expectNothing(page: Page, at: Point, stage: number) {
  await tap(page, at.x, at.y);
  await page.waitForTimeout(300);
  expect(await mix(page, 'scene')).toBe('menu');
  expect(await room(page)).toBe(stage);
}

for (const size of [{ width: 360, height: 640 }, { width: 412, height: 915 }]) {
  const tag = `${size.width}x${size.height}`;
  test.describe(tag, () => {
    test.use({ viewport: size });

    test("today's room: the easel, the finished paintings and the button open levels; a locked canvas does not", async ({ page }) => {
      await start(page, 17);
      expect(await mix(page, 'roomState')).toBe('today');
      expect([await room(page), await mix(page, 'today'), await mix(page, 'painted')]).toEqual([2, 17, 6]);
      await checkOnScreen(page, `${tag} today's room`);
      if (shots) await page.screenshot({ path: `${shots}/312-today-${tag}.png` });
      const nodes = await mix<(Point & { id: number })[]>(page, 'nodes');
      for (const id of [18, 20]) await expectNothing(page, nodes.find((n) => n.id === id)!, 2);

      await tapLevel(page, 12); // a finished painting can be painted again
      await waitScene(page, 'play');
      expect(await mix(page, 'levelId')).toBe(12);
      await tap(page, 60, 64);
      await waitScene(page, 'menu');
      const button = await mix<Point>(page, 'todayButton');
      await tap(page, button.x, button.y);
      await waitScene(page, 'play');
      expect(await mix(page, 'levelId')).toBe(17);
    });

    test('the doors lead to a finished room with its album and to a locked one, and back to today', async ({ page }) => {
      await start(page, 17);
      const next = (await mix<{ next: Point }>(page, 'doors')).next;
      await tap(page, next.x, next.y);
      await waitRoom(page, 3);
      expect(await mix(page, 'roomState')).toBe('locked');
      expect((await mix<Target[]>(page, 'targets')).filter((x) => x.kind === 'level')).toEqual([]);
      await checkOnScreen(page, `${tag} locked room`);
      if (shots) await page.screenshot({ path: `${shots}/312-locked-${tag}.png` });
      const nodes = await mix<(Point & { id: number })[]>(page, 'nodes');
      await expectNothing(page, nodes.find((n) => n.id === 21)!, 3);
      const today = await mix<Point>(page, 'todayButton');
      await tap(page, today.x, today.y);
      await waitRoom(page, 2);

      // Leaving a level leads to today's room, not to the last one visited.
      await goToRoom(page, 1);
      await tapLevel(page, 5);
      await waitScene(page, 'play');
      await tap(page, 60, 64);
      await waitRoom(page, 2);

      const prev = (await mix<{ prev: Point }>(page, 'doors')).prev;
      await tap(page, prev.x, prev.y);
      await waitRoom(page, 1);
      expect(await mix(page, 'roomState')).toBe('finished');
      expect((await mix<{ prev: Point | null }>(page, 'doors')).prev).toBeNull();
      await checkOnScreen(page, `${tag} finished room`);
      if (shots) await page.screenshot({ path: `${shots}/312-finished-${tag}.png` });
      const album = await mix<Point>(page, 'albumButton');
      await tap(page, album.x, album.y);
      await waitScene(page, 'album');
      expect(await mix(page, 'stage')).toBe(1);
    });

    test('drags that are not a sideways swipe, and swipes past the last room, change nothing', async ({ page }) => {
      await start(page, 17);
      const box = (await page.locator('canvas').boundingBox())!;
      const drag = async (dx: number, dy: number) => {
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y + dy, { steps: 5 });
        await page.mouse.up();
        await page.waitForTimeout(250);
        return { scene: await mix(page, 'scene'), stage: await room(page) };
      };
      expect(await drag(0, -150)).toEqual({ scene: 'menu', stage: 2 });
      expect(await drag(20, 0)).toEqual({ scene: 'menu', stage: 2 });
      await pressToRoom(page, 'End', 10);
      expect(await drag(-120, 0)).toEqual({ scene: 'menu', stage: 10 });
      // Under the open settings neither a swipe nor a key moves the map.
      await goToRoom(page, 9);
      const gear = await mix<Point>(page, 'settingsButton');
      await tap(page, gear.x, gear.y);
      await page.waitForFunction(() => (window as unknown as { __mix: { settingsOpen: boolean } }).__mix.settingsOpen);
      await page.keyboard.press('ArrowRight');
      expect(await drag(-120, 0)).toEqual({ scene: 'menu', stage: 9 });
      expect(await mix(page, 'settingsOpen')).toBe(true);
    });

    test('every room of a universe is on screen, with targets a thumb can hit', async ({ page }) => {
      await start(page, 143, 'en');
      await pressToRoom(page, 'Home', 11);
      for (let stage = 11; stage <= 20; stage++) {
        if (stage > 11) await pressToRoom(page, 'ArrowRight', stage);
        await checkOnScreen(page, `${tag} room ${stage}`);
        for (const r of await mix<Target[]>(page, 'targets')) expect(Math.min(r.w, r.h), `${stage} ${r.kind}`).toBeGreaterThanOrEqual(MIN_TOUCH - 0.01);
      }
    });

    test('the museum plan shows every room of the universe, opens one, and returns where the player was', async ({ page }) => {
      await start(page, 237);
      await goToRoom(page, 23);
      await openPlan(page);
      expect(await mix(page, 'expanded')).toBe(3);
      const rooms = await mix<(Point & { stage: number; state: string; painted: number })[]>(page, 'rooms');
      expect(rooms.map((r) => [r.stage, r.state, r.painted])).toEqual([
        [21, 'finished', 10], [22, 'finished', 10], [23, 'finished', 10], [24, 'today', 6], ...range(25, 30).map((s) => [s, 'locked', 0]),
      ]);
      await checkOnScreen(page, `${tag} museum plan`);
      if (shots) await page.screenshot({ path: `${shots}/312-plan-${tag}.png` });
      const back = await mix<Point>(page, 'backButton');
      await tap(page, back.x, back.y);
      await waitRoom(page, 23);

      // Another open universe: its card shows its rooms, a room opens its map.
      await openPlan(page);
      const card = (await mix<(Point & { id: number })[]>(page, 'cards')).find((c) => c.id === 1)!;
      await tap(page, card.x, card.y);
      await page.waitForFunction(() => (window as unknown as { __mix: { expanded: number } }).__mix.expanded === 1);
      await checkOnScreen(page, `${tag} museum plan, universe 1`);
      const seven = (await mix<(Point & { stage: number })[]>(page, 'rooms')).find((r) => r.stage === 7)!;
      await tap(page, seven.x, seven.y);
      await waitRoom(page, 7);
      expect(await mix(page, 'universe')).toBe(1);
    });
  });
}
