import { expect, test } from '@playwright/test';
import { mix, openLevel, room, shots, swipeRoom, waitRoom, waitScene } from './helpers';

type Hint = { levelId: number; x: number; y: number; animated: boolean } | null;

// #190: on the very first launch the map points at the open level; once a level was opened the pointer is gone.
test.use({ viewport: { width: 360, height: 640 } });

test('first launch points at level 1; the pointer is gone after opening it', async ({ page }) => {
  await page.goto('/');
  await waitScene(page, 'menu');
  const hint = await mix<Hint>(page, 'mapHint');
  expect(hint).toMatchObject({ levelId: 1, animated: true });
  const node = (await mix<{ id: number; x: number; y: number }[]>(page, 'nodes')).find((n) => n.id === 1)!;
  expect(hint!.x).toBe(node.x);
  expect(hint!.y).toBeLessThan(node.y); // drawn above the painting, pointing down at it
  if (shots) await page.screenshot({ path: `${shots}/190-01-primo-avvio.png` });

  await openLevel(page, 1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mix-and-splash/progress/v1')!).seenTips)).toContain('map');

  // Back to the map without finishing the level: no pointer, and none after a reload either.
  await page.reload();
  await waitScene(page, 'menu');
  expect(await mix<Hint>(page, 'mapHint')).toBeNull();
  if (shots) await page.screenshot({ path: `${shots}/190-02-dopo-primo-livello.png` });
});

test('with reduced motion the pointer is still there, but does not move', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await waitScene(page, 'menu');
  expect(await mix<Hint>(page, 'mapHint')).toMatchObject({ levelId: 1, animated: false });
  if (shots) await page.screenshot({ path: `${shots}/190-03-movimento-ridotto.png` });
});

test('a save that already played never sees the pointer', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('mix-and-splash/progress/v1', JSON.stringify({ unlocked: 1, completed: [], sound: false, language: 'en', seenTips: ['guide'] })); } });
  await page.goto('/');
  await waitScene(page, 'menu');
  expect(await mix<Hint>(page, 'mapHint')).toBeNull();
});

test('with the pointer on screen, another open level of the room (10) still opens with a tap', async ({ page }) => {
  // The case of e2e/feedback-176 but with the pointer drawn: every level open, nothing completed, no tip seen yet.
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('mix-and-splash/progress/v1', JSON.stringify({ unlocked: 20, completed: [], sound: false, language: 'it', seenTips: [] })); } });
  await page.goto('/');
  await waitScene(page, 'menu');
  expect(await mix<Hint>(page, 'mapHint')).toMatchObject({ levelId: 1 });
  await openLevel(page, 10);
  expect(await mix<number>(page, 'levelId')).toBe(10);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mix-and-splash/progress/v1')!).seenTips)).toContain('map');
});

test('a fast swipe moves one room, never opens the painting under the finger, and leaves the pointer waiting', async ({ page }) => {
  await page.goto('/');
  await waitScene(page, 'menu');
  const box = (await page.locator('canvas').boundingBox())!;
  const node = (await mix<{ id: number; x: number; y: number }[]>(page, 'nodes')).find((n) => n.id === 1)!;
  const k = box.width / 720, x0 = box.x + node.x * k, y = box.y + node.y * k;
  await page.mouse.move(x0, y); // from the middle of today's picture
  await page.mouse.down();
  for (let s = 1; s <= 4; s++) await page.mouse.move(x0 - 40 * s, y);
  await page.mouse.up();
  await waitRoom(page, 2);
  await page.waitForTimeout(300);
  expect(await room(page)).toBe(2);
  expect(await mix(page, 'scene')).toBe('menu');
  expect(await mix<Hint>(page, 'mapHint')).toBeNull(); // the pointer belongs to today's room
  await swipeRoom(page, 'prev');
  expect(await mix<Hint>(page, 'mapHint')).toMatchObject({ levelId: 1 });
  await openLevel(page, 1);
});
