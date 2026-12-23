import { expect, test, type Page } from '@playwright/test';
import type { Move } from '../src/core/solver';
import { mix, openLevel, play, tap, waitScene, waitSim, type Rect } from './helpers';

/**
 * Gallery restyle 6/6 (#313): what moves and what does not. The curves and times are unit-tested (tests/motion.test.ts,
 * tests/tinMotion.test.ts); here the running game is watched frame by frame.
 */
const KEY = 'mix-and-splash/progress/v1';
const TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'queue', 'leftover', 'brown', 'stone', 'lock'];

interface Place { x: number; y: number; size: number }
interface Motion { now: number; sliding: number; numbersOnTop: number; belt: (Place | null)[]; slots: (Place | null)[]; tweens: number }
type Mix = { __mix: { motion: Motion; slots: Rect[] }; __seen: Motion[] };

async function start(page: Page, id: number, seenTips: string[] = TIPS) {
  const completed = Array.from({ length: id - 1 }, (_, i) => i + 1);
  await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ unlocked: id, completed, sound: false, language: 'en', seenTips })]);
  await page.goto('/');
  await waitScene(page, 'menu');
  await openLevel(page, id);
}

/** Keeps what `__mix.motion` says at every frame from now on. */
const watch = (page: Page) => page.evaluate(() => {
  const w = window as unknown as Mix;
  w.__seen = [];
  const look = () => {
    w.__seen.push(w.__mix.motion);
    requestAnimationFrame(look);
  };
  look();
});
const seen = (page: Page) => page.evaluate(() => (window as unknown as Mix).__seen);

/** Launches the first tin of a solution that comes back to the tray, and returns the column it leaves from. */
async function launchFirst(page: Page): Promise<{ from: Rect }> {
  const move = (await mix<Move[]>(page, 'solution'))[0]!;
  const from = (await mix<Rect[]>(page, 'columns'))[move.index]!;
  await watch(page);
  await tap(page, from.x + from.w / 2, from.y + 40);
  await waitSim(page, () => (window as unknown as { __mix: { beltBusy: boolean } }).__mix.beltBusy === false);
  await page.waitForFunction(() => (window as unknown as Mix).__mix.motion.sliding === 0);
  return { from };
}

test('a launched tin slides from the table to the frame, without a jump or a bounce', async ({ page }) => {
  await start(page, 11);
  const belt = await mix<Rect>(page, 'beltRect');
  const { from } = await launchFirst(page);
  const frames = (await seen(page)).filter((m) => m.belt.length > 0 && m.belt[0]);
  const first = frames[0]!.belt[0]!;
  // It leaves from its column, below the picture, and is on the frame once it stops sliding.
  expect(first.x).toBeCloseTo(from.x + from.w / 2, -2);
  expect(first.y).toBeGreaterThan(belt.y + belt.h);
  const riding = frames.find((m) => m.sliding === 0)!.belt[0]!;
  expect(riding.y).toBeLessThanOrEqual(belt.y + belt.h);
  const slide = frames.filter((m) => m.sliding > 0).map((m) => m.belt[0]!.y);
  expect(slide.every((y, i) => i === 0 || y <= slide[i - 1]! + 0.01)).toBe(true);
  // It keeps its number in sight all the way.
  expect(frames.filter((m) => m.sliding > 0).every((m) => m.numbersOnTop > 0)).toBe(true);
});

test('with reduced motion nothing slides: the tins go round the frame and that is all', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 11);
  const belt = await mix<Rect>(page, 'beltRect');
  await launchFirst(page);
  const frames = await seen(page);
  expect(frames.every((m) => m.sliding === 0)).toBe(true);
  const ride = frames.flatMap((m) => (m.belt[0] ? [m.belt[0]] : []));
  expect(ride.length).toBeGreaterThan(0);
  // From its first frame it is on the frame, not on the table; then it rides, which is the game.
  expect(ride.every((p) => p.y <= belt.y + belt.h + 1)).toBe(true);
  expect(new Set(ride.map((p) => Math.round(p.x + p.y))).size).toBeGreaterThan(5);
});

test('nothing moves for ever: the hand of the guide nods, then rests', async ({ page }) => {
  await start(page, 1, []);
  expect(await mix(page, 'guide')).toBe('tap');
  expect((await mix<Motion>(page, 'motion')).tweens).toBeGreaterThan(0);
  await page.waitForFunction(() => (window as unknown as Mix).__mix.motion.tweens === 0);
  // The hand is still there to say where to tap.
  expect(await mix(page, 'guide')).toBe('tap');
});

test('the win lights the lamp, then hangs the name card, and stops', async ({ page }) => {
  await start(page, 11);
  await play(page, await mix<Move[]>(page, 'solution'));
  await waitSim(page, () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'win');
  await page.waitForFunction(() => (window as unknown as { __mix: { winScreen: { settled: boolean } } }).__mix.winScreen.settled);
  await page.waitForFunction(() => (window as unknown as Mix).__mix.motion.tweens === 0);
});
