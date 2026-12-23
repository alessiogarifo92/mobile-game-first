import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { parseLevel, type LevelDef } from '../src/core/level';
import { forecastLeftover } from '../src/core/leftover';
import { createGame } from '../src/core/sim';
import type { Move } from '../src/core/solver';
import { universeOfStage } from '../src/core/universes';

import { LAST_LEVEL, SEEN_ALL, dismissTip, jamSequence, mix, openLevel, play, shots, tap, throttleCpu, waitScene, waitSim, type Rect, PANEL_ARM_WAIT } from './helpers';

test('first launch: English, guided level 1 played to a win, level 2 unlocked', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await waitScene(page, 'menu');
  if (shots) await page.screenshot({ path: `${shots}/01-mappa.png` });

  const nodes = await mix<{ id: number; x: number; y: number; unlocked: boolean }[]>(page, 'nodes');
  expect(nodes.filter((n) => n.unlocked).map((n) => n.id)).toEqual([1]);
  await openLevel(page, 1);
  expect(await mix(page, 'levelId')).toBe(1);
  expect(await mix(page, 'guide')).toBe('tap');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  if (shots) await page.screenshot({ path: `${shots}/02-livello1-tutorial.png` });

  const solution = await mix<Move[]>(page, 'solution');
  // The guide ignores taps outside the highlighted column.
  const columns = await mix<Rect[]>(page, 'columns');
  const other = columns.findIndex((_, i) => i !== solution[0]!.index);
  expect(other).toBeGreaterThanOrEqual(0); // level 1 has more than one column, or this check proves nothing
  await tap(page, columns[other]!.x + columns[other]!.w / 2, columns[other]!.y + 40);
  expect(await mix(page, 'beltBusy')).toBe(false);
  await play(page, solution.slice(0, 1));
  if (shots) await page.screenshot({ path: `${shots}/03-livello1-in-corso.png` });
  await play(page, solution.slice(1));
  await waitSim(page, () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'win');
  if (shots) await page.screenshot({ path: `${shots}/04-vittoria.png` });

  await page.reload();
  await waitScene(page, 'menu');
  const after = await mix<{ id: number; unlocked: boolean }[]>(page, 'nodes');
  expect(after.filter((n) => n.unlocked).map((n) => n.id)).toEqual([1, 2]); // progress survived the reload
  expect(errors).toEqual([]);
});

test('a secondary colour is mixed on the canvas (level 4), after the one-time mixing tip', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mix-and-splash/progress/v1', JSON.stringify({ unlocked: 15, completed: [], sound: false, seenTips: ['guide'] })));
  await page.goto('/');
  await waitScene(page, 'menu');
  await openLevel(page, 4);
  await page.waitForFunction(() => (window as unknown as { __mix: { tip: string | null } }).__mix.tip === 'mixing');
  if (shots) await page.screenshot({ path: `${shots}/05-suggerimento-mixing.png` });
  await play(page, await mix<Move[]>(page, 'solution'));
  await waitSim(page, () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'win');
  if (shots) await page.screenshot({ path: `${shots}/06-livello4-arancione.png` });
});

test('a jam pauses the belt and +1 slot resumes play', async ({ page }) => {
  // The shortest jam among the first stages keeps this test quick and stable.
  const candidates = (levels as LevelDef[]).slice(0, 30).map((d) => ({ d, moves: jamSequence(d) })).filter((c) => c.moves);
  const { d: def, moves } = candidates.sort((a, b) => a.moves!.length - b.moves!.length || a.d.id - b.d.id)[0]! as { d: LevelDef; moves: Move[] };
  await page.addInitScript((p) => localStorage.setItem('mix-and-splash/progress/v1', p), SEEN_ALL);
  await page.goto('/');
  await waitScene(page, 'menu');
  await openLevel(page, def.id);
  await play(page, moves);
  await waitSim(page, () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'jam');
  if (shots) await page.screenshot({ path: `${shots}/07-ingorgo.png` });
  const slotsBefore = (await mix<Rect[]>(page, 'slots')).length;
  const jam = await mix<{ continue: { x: number; y: number } | null }>(page, 'jamButtons');
  await page.waitForTimeout(PANEL_ARM_WAIT);
  await tap(page, jam.continue!.x, jam.continue!.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { overlay: string | null } }).__mix.overlay === null);
  expect(await mix(page, 'status')).toBe('playing');
  expect((await mix<Rect[]>(page, 'slots')).length).toBe(slotsBefore + 1);
});

test('buckets that would return paint show a drop with the number (#145, #293)', async ({ page }) => {
  await page.addInitScript((p) => localStorage.setItem('mix-and-splash/progress/v1', p), SEEN_ALL);
  await page.goto('/');
  await waitScene(page, 'menu');
  // The first level of the first universe whose opening bucket would bring paint back.
  const withLeftover = (levels as LevelDef[]).slice(0, LAST_LEVEL).find((d) => {
    const gs = createGame(parseLevel(d));
    return gs.queues.some((q) => q[0] && forecastLeftover(gs, q[0].color, q[0].ammo).leftover > 0);
  })!;
  await openLevel(page, withLeftover.id);
  const hints = () => mix<string[]>(page, 'leftoverHints');
  await page.waitForFunction(() => (window as unknown as { __mix: { leftoverHints: string[] } }).__mix.leftoverHints.length > 0);
  const labels = await hints();
  expect(labels.length).toBeGreaterThan(0);
  for (const l of labels) expect(l).toMatch(/^\d+!?$/); // the number in the drop, "!" when risky (#293)
  if (shots) await page.screenshot({ path: `${shots}/08-avanzi.png` });
});

test('the language is chosen in Settings and remembered; How to play pages through', async ({ page }) => {
  await page.goto('/');
  await waitScene(page, 'menu');
  expect(await mix(page, 'language')).toBe('en');
  const gear = await mix<{ x: number; y: number }>(page, 'settingsButton');
  await tap(page, gear.x, gear.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { settingsOpen: boolean } }).__mix.settingsOpen);
  let buttons = await mix<Record<string, { x: number; y: number }>>(page, 'settingsButtons');
  await tap(page, buttons['lang-it']!.x, buttons['lang-it']!.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { language: string; settingsOpen: boolean } }).__mix.language === 'it');
  if (shots) await page.screenshot({ path: `${shots}/08-impostazioni-italiano.png` });
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('it');

  buttons = await mix<Record<string, { x: number; y: number }>>(page, 'settingsButtons');
  await tap(page, buttons.howto!.x, buttons.howto!.y);
  await waitScene(page, 'howto');
  const total = await mix<number>(page, 'pages'); // base pages plus the unlocked rules (#183)
  for (let i = 0; i < total; i++) {
    expect(await mix(page, 'page')).toBe(i);
    if (shots && i === 1) await page.screenshot({ path: `${shots}/09-come-si-gioca.png` });
    if (shots && i === 3) await page.screenshot({ path: `${shots}/09b-come-si-gioca-pietre.png` });
    const next = await mix<{ x: number; y: number }>(page, 'next');
    await tap(page, next.x, next.y);
    await waitScene(page, i < total - 1 ? 'howto' : 'menu');
  }

  // Swipe back and forth between pages, and a fresh visit starts on page 1 again.
  const settings = await mix<{ x: number; y: number }>(page, 'settingsButton');
  await tap(page, settings.x, settings.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { settingsOpen: boolean } }).__mix.settingsOpen);
  const howto = (await mix<Record<string, { x: number; y: number }>>(page, 'settingsButtons')).howto!;
  await tap(page, howto.x, howto.y);
  await waitScene(page, 'howto');
  expect(await mix(page, 'page')).toBe(0);
  const box = (await page.locator('canvas').boundingBox())!;
  const swipe = async (dx: number) => {
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, y, { steps: 6 });
    await page.mouse.up();
  };
  await swipe(-200);
  await page.waitForFunction(() => (window as unknown as { __mix: { page: number } }).__mix.page === 1);
  await swipe(-200);
  await page.waitForFunction(() => (window as unknown as { __mix: { page: number } }).__mix.page === 2);
  await swipe(200);
  await page.waitForFunction(() => (window as unknown as { __mix: { page: number } }).__mix.page === 1);
  await swipe(200);
  await page.waitForFunction(() => (window as unknown as { __mix: { page: number } }).__mix.page === 0);
  await swipe(200); // already on the first page: nothing happens
  expect(await mix(page, 'page')).toBe(0);
  // Leave from page 3, come back: it opens on page 1, not where it was left.
  await swipe(-200);
  await swipe(-200);
  await page.waitForFunction(() => (window as unknown as { __mix: { page: number } }).__mix.page === 2);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => (window as unknown as { __mix: { page: number } }).__mix.page === 2);
  await tap(page, 60, 64); // ◀ back to Settings
  await waitScene(page, 'menu');
  await page.waitForFunction(() => (window as unknown as { __mix: { settingsOpen: boolean } }).__mix.settingsOpen);
  const again = (await mix<Record<string, { x: number; y: number }>>(page, 'settingsButtons')).howto!;
  await tap(page, again.x, again.y);
  await waitScene(page, 'howto');
  expect(await mix(page, 'page')).toBe(0);

  await page.reload();
  await waitScene(page, 'menu');
  expect(await mix(page, 'language')).toBe('it'); // survives a reload
});

test('the map is split into stages and scrolls to far levels', async ({ page }) => {
  test.setTimeout(300_000); // the whole map to scroll with real drags
  await page.addInitScript((p) => localStorage.setItem('mix-and-splash/progress/v1', p), SEEN_ALL);
  await page.goto('/');
  await waitScene(page, 'menu');
  // A fresh save opens the map of universe 1: its stages and levels only.
  const universe1 = (levels as LevelDef[]).filter((d) => universeOfStage(d.stage) === 1);
  const headers = await mix<{ stage: number }[]>(page, 'headers');
  expect(headers.map((h) => h.stage)).toEqual([...new Set(universe1.map((d) => d.stage))]);
  const nodes = await mix<{ id: number; boss: boolean }[]>(page, 'nodes');
  expect(nodes.filter((n) => n.boss).map((n) => n.id)).toEqual(universe1.filter((d) => d.boss).map((d) => d.id));
  const before = await mix<number>(page, 'scrollY');
  const last = universe1.length;
  if (shots) await page.screenshot({ path: `${shots}/10-mappa-stage.png` });
  await openLevel(page, last); // needs real scrolling: the map opens at the bottom
  expect(await mix(page, 'levelId')).toBe(last);
  expect(before).toBeGreaterThan(0);
});

test('completing a stage unlocks its bucket style in the album', async ({ page }) => {
  test.setTimeout(300_000); // plays the whole stage-1 boss
  // Levels 1–9 done: winning level 10 (the boss) completes stage 1.
  await page.addInitScript(() => localStorage.setItem('mix-and-splash/progress/v1', JSON.stringify({
    unlocked: 10, completed: [1, 2, 3, 4, 5, 6, 7, 8, 9], sound: false, language: 'en',
    seenTips: ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'queue', 'leftover'],
  })));
  await page.goto('/');
  await waitScene(page, 'menu');
  await openLevel(page, 10);
  await play(page, await mix<Move[]>(page, 'solution'));
  await waitSim(page, () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'win');
  expect(await mix(page, 'completedStage')).toBe(1);
  if (shots) await page.screenshot({ path: `${shots}/13-stage-completato.png` });

  const buttons = await mix<{ second: { x: number; y: number } }>(page, 'winButtons');
  await page.waitForTimeout(PANEL_ARM_WAIT);
  await tap(page, buttons.second.x, buttons.second.y);
  await waitScene(page, 'album');
  expect(await mix(page, 'stage')).toBe(1);
  expect(await mix(page, 'complete')).toBe(true);
  expect(await mix(page, 'unlocked')).toBe(true);
  expect(await mix(page, 'activeSkin')).toBe('classic');
  const use = await mix<{ x: number; y: number }>(page, 'useButton');
  await tap(page, use.x, use.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { activeSkin: string } }).__mix.activeSkin === 'dots');
  if (shots) await page.screenshot({ path: `${shots}/14-album-stage-1.png` });

  // Saved before any reload (the init script would overwrite storage on the next navigation).
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mix-and-splash/progress/v1')!).skin)).toBe('dots');
});

test('the level 1 guide is in Italian when the language is Italian', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mix-and-splash/progress/v1', JSON.stringify({ unlocked: 1, completed: [], sound: false, language: 'it', seenTips: [] })));
  await page.goto('/');
  await waitScene(page, 'menu');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('it');
  await openLevel(page, 1);
  expect(await mix(page, 'guide')).toBe('tap');
  expect(await mix<string>(page, 'guideText')).toBe('Tocca una colonna per mandare un secchiello sul nastro');
  if (shots) await page.screenshot({ path: `${shots}/15-guida-it.png` });
  await play(page, (await mix<Move[]>(page, 'solution')).slice(0, 1));
  expect(await mix(page, 'guide')).toBe('next');
  expect(await mix<string>(page, 'guideText')).toBe('Manda il prossimo!');
});

test('the map scrolls with the mouse wheel and the keyboard', async ({ page }) => {
  await page.goto('/');
  await waitScene(page, 'menu');
  const box = (await page.locator('canvas').boundingBox())!;
  const start = await mix<number>(page, 'scrollY');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -300);
  await page.waitForFunction((y) => (window as unknown as { __mix: { scrollY: number } }).__mix.scrollY < y, start);
  const up = await mix<number>(page, 'scrollY');
  await page.keyboard.press('PageDown');
  await page.waitForFunction((y) => (window as unknown as { __mix: { scrollY: number } }).__mix.scrollY > y, up);
  await page.keyboard.press('Home');
  await page.waitForFunction(() => (window as unknown as { __mix: { scrollY: number } }).__mix.scrollY === 0);
});

test.describe('full belt on a 360x640 phone', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('a full belt refuses a launch: the indicator shows why and the belt tip explains it once', async ({ page }) => {
    // Level 71 opens stage 8, where every level has a belt of 2, and has more columns than that.
    await page.addInitScript((p) => localStorage.setItem('mix-and-splash/progress/v1', p), SEEN_ALL);
    await page.goto('/');
    await waitScene(page, 'menu');
    await openLevel(page, 71);
    await throttleCpu(page); // only from here: scrolling the map under throttling is slow and not what this test is about
    const { capacity } = await mix<{ used: number; capacity: number }>(page, 'belt');
    expect(capacity).toBe(2);
    const columns = await mix<Rect[]>(page, 'columns');
    expect(columns.length).toBeGreaterThan(capacity);

    // The indicator (#288: no "BELT 0/2"; #310: "On the belt, 0 of 2") sits beside the tray, on the other side from the
    // "waiting" label, and touches neither.
    const texts = (await page.evaluate(() => window.__mixBounds!())).filter((o) => o.type === 'Text');
    expect(texts.some((o) => /^BELT /.test(o.text ?? ''))).toBe(false);
    const belt = await mix<Rect>(page, 'beltMarks');
    const waiting = texts.find((o) => o.text === 'Waiting')!;
    expect(belt).toBeTruthy();
    expect(texts.some((o) => o.text === `0 of ${capacity}` && o.x >= belt.x - 1)).toBe(true);
    const slots = await mix<Rect[]>(page, 'slots');
    expect(waiting.x + waiting.w).toBeLessThan(slots[0]!.x);
    expect(belt.x).toBeGreaterThan(slots.at(-1)!.x + slots.at(-1)!.w);
    expect(belt.x + belt.w).toBeLessThanOrEqual(720);

    // Fills the belt and taps once more in a single burst of clicks, without reading the game state in between: four
    // round trips per tap used to take as long as a bucket's loop on a loaded runner, so the belt never filled (#105).
    // A burst can still lose the race if a bucket runs out of ammo at once: it is tried again, at most 3 times.
    const box = (await page.locator('canvas').boundingBox())!;
    const k = box.width / 720;
    const scroll = await mix<number>(page, 'scrollY');
    const points = columns.slice(0, capacity + 1).map((c) => ({ x: box.x + (c.x + c.w / 2) * k, y: box.y + (c.y + 40 - scroll) * k }));
    let launched = 0;
    let refusals = 0;
    for (let attempt = 0; attempt < 3 && refusals === 0; attempt++) {
      const before = await mix<number>(page, 'moves');
      for (const p of points) await page.mouse.click(p.x, p.y);
      refusals = await mix<number>(page, 'refusals');
      launched = (await mix<number>(page, 'moves')) - before;
    }
    expect(refusals).toBeGreaterThan(0);
    expect(launched).toBeLessThan(points.length); // the refused tap launched nothing
    await page.waitForFunction(() => (window as unknown as { __mix: { tip: string | null } }).__mix.tip === 'belt');
    if (shots) await page.screenshot({ path: `${shots}/09-suggerimento-nastro.png` });
    expect(await dismissTip(page)).toBe('belt');
    if (shots) await page.screenshot({ path: `${shots}/10-indicatore-nastro.png` });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mix-and-splash/progress/v1')!).seenTips as string[]);
    expect(saved).toContain('belt'); // shown once: remembered with the other tips
  });
});
