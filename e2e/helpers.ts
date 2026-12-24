import { expect, type Page } from '@playwright/test';
import type { DrawnBounds } from '../src/game/debug';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { buildLanes, parseLevel, type LevelDef } from '../src/core/level';
import { cloneBoard, createBoard, type Board } from '../src/core/rules';
import { runLoop, type Move } from '../src/core/solver';
import { universeOfStage } from '../src/core/universes';
import { FAST, setFrameSpeed } from './frameClock';

export type Rect = { x: number; y: number; w: number; h: number };
/** The win and jam panel buttons ignore taps for 450 ms after they appear (#161): wait that out before pressing one. */
export const PANEL_ARM_WAIT = 500;
export const shots = process.env.SHOTS_DIR;

export async function mix<T = unknown>(page: Page, key: string): Promise<T> {
  return page.evaluate((k) => (window as unknown as { __mix: Record<string, unknown> }).__mix[k], key) as Promise<T>;
}

/** Taps a point given in the game's logical coordinates. */
export async function tap(page: Page, x: number, y: number) {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 720;
  const scroll = await mix<number>(page, 'scrollY');
  await page.mouse.click(box.x + x * k, box.y + (y - scroll) * k);
}

/**
 * Slows the page's CPU by `E2E_CPU_THROTTLE` times (Chromium only), to reproduce a loaded CI runner locally:
 * `E2E_CPU_THROTTLE=6 npx playwright test -g "full belt" --repeat-each=20`. Does nothing when the variable is unset.
 */
export async function throttleCpu(page: Page) {
  const rate = Number(process.env.E2E_CPU_THROTTLE);
  if (!(rate > 1)) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
}

export async function waitScene(page: Page, scene: string) {
  await page.waitForFunction((s) => (window as unknown as { __mix?: { scene: string } }).__mix?.scene === s, scene);
}

/** The room (stage) the map shows. */
export const room = (page: Page) => mix<number>(page, 'stage');

/** Waits until the map shows a room. */
export async function waitRoom(page: Page, stage: number) {
  await page.waitForFunction((s) => {
    const m = (window as unknown as { __mix?: { scene: string; stage: number } }).__mix;
    return m?.scene === 'menu' && m.stage === s;
  }, stage);
}

/** Swipes the map sideways with a real drag across the paintings, and waits for the next or previous room. */
export async function swipeRoom(page: Page, to: 'next' | 'prev') {
  const from = await room(page);
  const box = (await page.locator('canvas').boundingBox())!;
  const y = box.y + box.height / 2, x = box.x + box.width / 2;
  const dx = box.width * (to === 'next' ? -0.3 : 0.3);
  await page.mouse.move(x - dx / 2, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 6 });
  await page.mouse.up();
  await waitRoom(page, from + (to === 'next' ? 1 : -1));
}

/** Swipes through the rooms until the one of `stage` is on screen (same universe). */
export async function goToRoom(page: Page, stage: number) {
  for (let i = 0; i < 10; i++) {
    const at = await room(page);
    if (at === stage) return;
    await swipeRoom(page, at < stage ? 'next' : 'prev');
  }
  await waitRoom(page, stage);
}

/** Swipes to the room where the level hangs, then taps it (it may be locked). */
export async function tapLevel(page: Page, id: number) {
  const node = (await mix<{ id: number; stage: number; x: number; y: number }[]>(page, 'nodes')).find((n) => n.id === id)!;
  await goToRoom(page, node.stage);
  await tap(page, node.x, node.y);
}

/** Presses a key and waits for the room it leads to. */
export async function pressToRoom(page: Page, key: string, stage: number) {
  await page.keyboard.press(key);
  await waitRoom(page, stage);
}

/** Opens the museum plan from the map. */
export async function openPlan(page: Page) {
  const button = await mix<{ x: number; y: number }>(page, 'planButton');
  await tap(page, button.x, button.y);
  await waitScene(page, 'universes');
}

/** On the plan, taps an open universe's card until its map opens: the first tap shows its rooms, unless they already are. */
export async function openUniverse(page: Page, id: number) {
  type Card = { id: number; x: number; y: number };
  const card = async () => (await mix<Card[]>(page, 'cards')).find((c) => c.id === id)!;
  if ((await mix<number>(page, 'expanded')) !== id) {
    const closed = await card();
    await tap(page, closed.x, closed.y);
    await page.waitForFunction((u) => (window as unknown as { __mix: { expanded?: number } }).__mix.expanded === u, id);
  }
  const open = await card();
  await tap(page, open.x, open.y);
  await waitScene(page, 'menu');
}

/** Goes to an unlocked level's room and opens it. */
export async function openLevel(page: Page, id: number) {
  await tapLevel(page, id);
  await waitScene(page, 'play');
}


/** Closes an onboarding tip card if one is open; returns its id. */
export async function dismissTip(page: Page): Promise<string | null> {
  const tip = await mix<string | null>(page, 'tip');
  if (!tip) return null;
  const b = await mix<{ x: number; y: number }>(page, 'tipButton');
  await tap(page, b.x, b.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { tip: string | null } }).__mix.tip === null);
  return tip;
}

/**
 * Waits until `done` holds in the page. Game time slows down when the machine is loaded, so instead of a fixed
 * real-time limit the wait only fails when the simulation itself stops advancing (`tick` frozen for 15 s).
 */
export async function waitSim(page: Page, done: () => boolean): Promise<void> {
  let last = -1;
  for (;;) {
    try {
      await page.waitForFunction(done, null, { timeout: 15_000 });
      return;
    } catch (e) {
      const tick = await mix<number>(page, 'tick');
      if (tick === last) throw e;
      last = tick;
    }
  }
}

/**
 * Plays moves with real taps, waiting for the belt to empty between moves; returns the tips it closed. All the moves but
 * the last run on a faster frame clock (#318): the last one, and so the win or the jam it leads to and any single move a
 * test looks at, always runs at real speed.
 */
export async function play(page: Page, moves: Move[]): Promise<string[]> {
  const tips: string[] = [];
  const columns = await mix<Rect[]>(page, 'columns');
  for (const [i, m] of moves.entries()) {
    if (moves.length > 1) await page.evaluate(setFrameSpeed, i < moves.length - 1 ? FAST : 1);
    const closed = await dismissTip(page);
    if (closed) tips.push(closed);
    const r = m.from === 'column' ? columns[m.index]! : (await mix<Rect[]>(page, 'slots'))[m.index]!;
    const before = await mix<number>(page, 'moves');
    await tap(page, r.x + r.w / 2, r.y + 40);
    // The scene publishes right after a launch, so the next wait sees the belt busy, never a stale snapshot.
    expect(await mix<number>(page, 'moves')).toBe(before + 1);
    await waitSim(page, () => {
      const m = (window as unknown as { __mix: { beltBusy: boolean; status: string; tip: string | null } }).__mix;
      return !m.beltBusy || m.status !== 'playing' || m.tip !== null;
    });
    // A tip pauses the belt: close it and let the bucket finish its loop.
    const late = await dismissTip(page);
    if (late) {
      tips.push(late);
      await waitSim(page, () => {
        const m = (window as unknown as { __mix: { beltBusy: boolean; status: string } }).__mix;
        return !m.beltBusy || m.status !== 'playing';
      });
    }
  }
  return tips;
}


/** Last level of universe 1: it hangs in that universe's last room (a fresh save opens on the first). */
export const LAST_LEVEL = (levels as LevelDef[]).filter((l) => universeOfStage(l.stage) === 1).length;

export const SEEN_ALL = JSON.stringify({ unlocked: LAST_LEVEL, completed: [], sound: false, language: 'en', seenTips: ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'queue', 'leftover'] });


/** Column launches (sequential play) that end in a jam, found offline with the core rules. */
export function jamSequence(def: LevelDef): Move[] | null {
  const level = parseLevel(def);
  const lanes = buildLanes(level.width, level.height);
  const search = (board: Board, heads: number[], slots: number, path: Move[]): Move[] | null => {
    for (let c = 0; c < level.columns.length; c++) {
      const s = level.columns[c]![heads[c]!];
      if (!s) continue;
      const next = cloneBoard(board);
      const left = runLoop(level, lanes, next, s.color, s.ammo);
      const move: Move = { from: 'column', index: c };
      if (left > 0 && slots >= level.slots) return [...path, move];
      const h = heads.slice();
      h[c]! += 1;
      const found = search(next, h, slots + (left > 0 ? 1 : 0), [...path, move]);
      if (found) return found;
    }
    return null;
  };
  return search(createBoard(level), level.columns.map(() => 0), 0, []);
}

/**
 * #299: column launches that jam, then (after "+1 slot" moves the jammed bucket into an extra slot) jam again in the same
 * attempt. `first` ends in the first jam, `second` in the jam with "+1 slot" already used. Found offline with the core rules.
 */
export function jamTwiceSequence(def: LevelDef): { first: Move[]; second: Move[] } | null {
  const level = parseLevel(def);
  const lanes = buildLanes(level.width, level.height);
  const search = (board: Board, heads: number[], slots: number, path: Move[], split: number | null): { first: Move[]; second: Move[] } | null => {
    for (let c = 0; c < level.columns.length; c++) {
      const s = level.columns[c]![heads[c]!];
      if (!s) continue;
      const next = cloneBoard(board);
      const left = runLoop(level, lanes, next, s.color, s.ammo);
      const move: Move = { from: 'column', index: c };
      const h = heads.slice();
      h[c]! += 1;
      const jams = left > 0 && slots >= level.slots + (split === null ? 0 : 1);
      if (jams && split !== null) return { first: path.slice(0, split), second: [...path.slice(split), move] };
      // First jam: "+1 slot" puts the jammed bucket into the new slot, so the slots stay full.
      const found = jams
        ? search(next, h, slots + 1, [...path, move], path.length + 1)
        : search(next, h, slots + (left > 0 ? 1 : 0), [...path, move], split);
      if (found) return found;
    }
    return null;
  };
  return search(createBoard(level), level.columns.map(() => 0), 0, [], null);
}

/** Nothing visible (text, shape, tap zone) is drawn outside the screen; `minDepth` skips what lies under a fixed bar. */
export async function checkOnScreen(page: Page, label: string, opts: { minDepth?: number } = {}) {
  const [objects, screen, scrollY] = await Promise.all([
    page.evaluate(() => window.__mixBounds!()),
    page.evaluate(() => document.querySelector('canvas')!.height / (document.querySelector('canvas')!.width / 720)),
    page.evaluate(() => window.__mix!.scrollY as number),
  ]);
  const h = Math.round(screen);
  const bad: string[] = [];
  for (const o of objects as DrawnBounds[]) {
    if (o.depth < (opts.minDepth ?? 0)) continue;
    if (o.w === 0 && o.h === 0) continue;
    const top = scrollY;
    const outside = o.x < -2 || o.x + o.w > 722 || o.y < top - 2 || o.y + o.h > top + h + 2;
    if (outside) bad.push(`${o.type}${o.text ? ` "${o.text.slice(0, 24)}"` : ''} x=${Math.round(o.x)} y=${Math.round(o.y - top)} w=${Math.round(o.w)} h=${Math.round(o.h)} (screen 720x${h})`);
  }
  expect(bad, `${label}: drawn outside the screen`).toEqual([]);
}
