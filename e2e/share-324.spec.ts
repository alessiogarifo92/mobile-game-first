import { expect, test, type Page } from '@playwright/test';
import type { Move } from '../src/core/solver';
import { PANEL_ARM_WAIT, mix, openLevel, play, shots, tap, waitScene, waitSim, type Rect } from './helpers';

/** #324: sharing the game, from the settings (a full-screen QR code) and from a card on the map after a win. */
const KEY = 'mix-and-splash/progress/v1';
const SHARE_KEY = 'mix-and-splash/share/v1';
const URL_SHARED = 'https://alessiogarifo92.github.io/mobile-game-first/';
type Point = { x: number; y: number };
type Card = { card: Rect; button: Rect; close: Point };
type Fakes = { shared: unknown[]; copied: string[] };

const LONG = { width: 412, height: 915 };
const SHORT = { width: 360, height: 640 };

/**
 * Seeds the save, once, with `done` levels painted and `wins` counted for the card. `sheet` is how the phone's share
 * sheet ends (null: the phone has none), `copy` whether the clipboard works.
 */
async function open(page: Page, o: { language?: 'en' | 'it'; done?: number; wins?: number; sheet?: 'ok' | 'AbortError' | 'TypeError' | null; copy?: boolean } = {}) {
  const { language = 'en', done = 14, wins = 0, sheet = 'ok', copy = true } = o;
  const save = { unlocked: done + 1, completed: Array.from({ length: done }, (_, i) => i + 1), sound: false, language, seenTips: ['guide', 'map'], skin: 'classic' };
  await page.addInitScript(({ key, shareKey, save, wins, sheet, copy }) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, JSON.stringify(save));
      if (wins) localStorage.setItem(shareKey, JSON.stringify({ wins, shown: 0, closed: 0, shared: false }));
    }
    const fakes: { shared: unknown[]; copied: string[] } = { shared: [], copied: [] };
    Object.assign(window, { fakes });
    const share = async (p: unknown) => {
      fakes.shared.push(p);
      if (sheet !== 'ok') throw new DOMException('no', sheet!);
    };
    Object.defineProperty(navigator, 'share', { configurable: true, value: sheet ? share : undefined });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: sheet ? () => true : undefined });
    const writeText = async (s: string) => {
      if (!copy) throw new DOMException('no', 'NotAllowedError');
      fakes.copied.push(s);
    };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    if (!copy) document.execCommand = () => false;
  }, { key: KEY, shareKey: SHARE_KEY, save, wins, sheet, copy });
  await page.goto('/');
  await waitScene(page, 'menu');
}
const fakes = (page: Page) => page.evaluate(() => (window as unknown as { fakes: Fakes }).fakes);
const view = (page: Page) => page.locator('#share-view');
const card = (page: Page) => mix<Card | null>(page, 'shareCard');
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), SHARE_KEY);

async function openSettings(page: Page) {
  const gear = await mix<Point>(page, 'settingsButton');
  await tap(page, gear.x, gear.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { settingsOpen: boolean } }).__mix.settingsOpen);
}
async function openFull(page: Page) {
  await openSettings(page);
  const { share } = await mix<Record<string, Point>>(page, 'settingsButtons');
  await tap(page, share!.x, share!.y);
  await expect(view(page)).toBeVisible();
}
async function openSheet(page: Page) {
  const { button } = (await card(page))!;
  await tap(page, button.x + button.w / 2, button.y + button.h / 2);
  await expect(view(page)).toBeVisible();
}
async function shot(page: Page, name: string) {
  if (!shots) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${shots}/${name}.png` });
}

for (const [size, viewport] of [['long', LONG], ['short', SHORT]] as const) {
  for (const language of ['en', 'it'] as const) {
    test.describe(`${size} phone, ${language}`, () => {
      test.use({ viewport });

      test('the settings row opens the full-screen QR code, all of it on screen', async ({ page }) => {
        await open(page, { language });
        await openSettings(page);
        await shot(page, `1-settings-${size}-${language}`);
        const { share } = await mix<Record<string, Point>>(page, 'settingsButtons');
        await tap(page, share!.x, share!.y);
        await expect(view(page)).toHaveAttribute('data-kind', 'full');
        await expect(view(page)).toBeFocused();
        await expect(page.locator('#share-send')).toHaveText(language === 'it' ? 'Condividi' : 'Share');
        await expect(page.locator('#share-copy')).toHaveText(language === 'it' ? 'Copia link' : 'Copy link');
        for (const id of ['share-close', 'share-qr', 'share-link', 'share-send', 'share-copy']) await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 1 });
        for (const id of ['share-close', 'share-send', 'share-copy']) expect((await page.locator(`#${id}`).boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await shot(page, `2-full-${size}-${language}`);
      });

      test('the card after a win covers nothing and opens the sheet', async ({ page }) => {
        await open(page, { language, wins: 3 });
        expect(await card(page)).not.toBeNull();
        await shot(page, `3-card-${size}-${language}`);
        await openSheet(page);
        await expect(view(page)).toHaveAttribute('data-kind', 'sheet');
        for (const id of ['share-close', 'share-qr', 'share-link', 'share-send', 'share-copy']) await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 1 });
        await shot(page, `4-sheet-${size}-${language}`);
      });
    });
  }
}

test('shares the public address, and says nothing when the sheet is closed', async ({ page }) => {
  await open(page, { sheet: 'AbortError' });
  await openFull(page);
  await page.locator('#share-send').click();
  await expect.poll(async () => (await fakes(page)).shared).toEqual([expect.objectContaining({ url: URL_SHARED, title: 'Mix & Splash' })]);
  await expect(page.locator('#share-status')).toHaveText('');
  expect((await fakes(page)).copied).toEqual([]);
  expect((await saved(page))?.shared ?? false).toBe(false);
});

test('without a share sheet only "Copy link" is there, and it says it copied', async ({ page }) => {
  await open(page, { sheet: null });
  await openFull(page);
  await expect(page.locator('#share-send')).toHaveCount(0);
  await page.locator('#share-copy').click();
  await expect(page.locator('#share-status')).toHaveText('Link copied');
  expect((await fakes(page)).copied).toEqual([URL_SHARED]);
  await shot(page, '5-copied-no-sheet');
  await expect(page.locator('#share-status')).toHaveText('', { timeout: 6000 });
});

test('a sheet that fails copies the link; when that fails too, the address is there to copy by hand', async ({ page }) => {
  await open(page, { sheet: 'TypeError', copy: false });
  await openFull(page);
  await page.locator('#share-send').click();
  await expect(page.locator('#share-status')).toContainText("wasn't copied");
  await expect(page.locator('#share-link')).toHaveText(URL_SHARED);
  expect(await page.evaluate(() => String(window.getSelection()))).toBe(URL_SHARED);
  await shot(page, '6-copy-failed');
});

test('Back, Esc and the cross close the view and nothing else', async ({ page }) => {
  await open(page);
  await openFull(page);
  const length = await page.evaluate(() => history.length);
  const closed = async () => {
    await expect(view(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => history.state)).toBeNull();
    expect(await mix(page, 'settingsOpen')).toBe(true);
    const { share } = await mix<Record<string, Point>>(page, 'settingsButtons');
    await tap(page, share!.x, share!.y);
    await expect(view(page)).toBeVisible();
    // Opening it again and again never piles up history.
    expect(await page.evaluate(() => history.length)).toBe(length);
  };
  await page.evaluate(() => history.back());
  await closed();
  await page.keyboard.press('Escape');
  await closed();
  await page.locator('#share-close').click();
  await closed();
});

test('under the sheet the keys do not change room, and a tap beside it closes it', async ({ page }) => {
  await open(page, { wins: 3 });
  const stage = await mix(page, 'stage');
  await openSheet(page);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(200);
  expect(await mix(page, 'stage')).toBe(stage);
  await page.mouse.click(100, 40);
  await expect(view(page)).toHaveCount(0);
  // Only looked at: the card is still there.
  expect(await card(page)).not.toBeNull();
});

test('the card stays through a resize and a language change, and goes in another room', async ({ page }) => {
  await open(page, { wins: 3 });
  await page.setViewportSize(SHORT);
  await page.waitForFunction(() => (window as unknown as { __mix: { viewHeight: number } }).__mix.viewHeight === 1280);
  expect(await card(page)).not.toBeNull();
  await openSettings(page);
  const b = await mix<Record<string, Point>>(page, 'settingsButtons');
  await tap(page, b['lang-it']!.x, b['lang-it']!.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { language: string } }).__mix.language === 'it');
  expect(await card(page)).not.toBeNull();
  const again = await mix<Record<string, Point>>(page, 'settingsButtons');
  await tap(page, again.close!.x, again.close!.y);
  const door = (await mix<{ prev: Point }>(page, 'doors')).prev;
  await tap(page, door.x, door.y);
  await page.waitForFunction(() => (window as unknown as { __mix: { stage: number } }).__mix.stage === 1);
  expect(await card(page)).toBeNull();
});

test('sharing from the card takes it off the map for good', async ({ page }) => {
  await open(page, { wins: 3 });
  await openSheet(page);
  await page.locator('#share-send').click();
  await expect.poll(async () => (await saved(page)).shared).toBe(true);
  await page.locator('#share-close').click();
  await expect.poll(() => card(page)).toBeNull();
});

test('the card comes after the third new painting; closed, it does not come back at the next map', async ({ page }) => {
  await open(page, { done: 0, wins: 2 });
  expect(await card(page)).toBeNull();
  await openLevel(page, 1);
  await play(page, await mix<Move[]>(page, 'solution'));
  await waitSim(page, () => (window as unknown as { __mix: { overlay: string } }).__mix.overlay === 'win');
  await page.waitForTimeout(PANEL_ARM_WAIT);
  const { second } = await mix<{ second: Point }>(page, 'winButtons');
  await tap(page, second.x, second.y);
  await waitScene(page, 'menu');
  await expect.poll(() => card(page)).not.toBeNull();
  const { close } = (await card(page))!;
  await tap(page, close.x, close.y);
  await expect.poll(() => card(page)).toBeNull();
  expect(await saved(page)).toEqual({ wins: 0, shown: 1, closed: 1, shared: false });
  await page.reload();
  await waitScene(page, 'menu');
  expect(await card(page)).toBeNull();
});

test('a sideways swipe over a button is not a tap on it: the settings stay open, and the guide turns its page', async ({ page }) => {
  await page.setViewportSize(LONG);
  await open(page);
  const swipe = async (at: Point, dx: number) => {
    const box = (await page.locator('canvas').boundingBox())!;
    const k = box.width / 720;
    const x = box.x + at.x * k, y = box.y + at.y * k;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx * k, y, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(250);
  };
  await openSettings(page);
  const { share, howto } = await mix<Record<string, Point>>(page, 'settingsButtons');
  await swipe(share!, -150);
  await expect(view(page)).toHaveCount(0);
  await swipe(howto!, -150);
  expect(await mix(page, 'scene')).toBe('menu');
  expect(await mix(page, 'settingsOpen')).toBe(true);
  // A short slide of the finger still taps.
  await swipe(howto!, -30);
  await waitScene(page, 'howto');
  const next = async () => mix<Point>(page, 'next');
  await swipe(await next(), -150);
  expect(await mix(page, 'page')).toBe(1);
  await swipe(await next(), 150);
  expect(await mix(page, 'page')).toBe(0);
});

/** A tap with a real finger (touch events) or with the mouse, at a point of the page. */
const press = (page: Page, touch: boolean, { x, y }: Point) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
/** Where a point of the game is on the page. */
async function onPage(page: Page, at: Point): Promise<Point> {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 720;
  return { x: box.x + at.x * k, y: box.y + at.y * k };
}
/** The part of the open view at a point of the page: one of its buttons, its plain content, or nothing of it. */
const viewPart = (page: Page, at: Point) => page.evaluate(({ x, y }) => {
  const el = document.elementFromPoint(x, y);
  return el?.closest('#share-view > div') ? (el.closest('button') ? 'button' : 'content') : null;
}, at);

for (const touch of [true, false]) {
  const how = touch ? 'finger' : 'mouse';

  test(`a tap on the full view (${how}) presses none of the settings buttons behind it`, async ({ page }) => {
    await page.setViewportSize(LONG);
    await open(page);
    await openFull(page);
    const buttons = await mix<Record<string, Point>>(page, 'settingsButtons');
    const progress = () => page.evaluate((k) => localStorage.getItem(k), KEY);
    const before = await progress();
    for (const name of ['sound-on', 'lang-it', 'howto', 'replay-tutorial', 'progress']) {
      const at = await onPage(page, buttons[name]!);
      expect(await viewPart(page, at), name).toBe('content');
      await press(page, touch, at);
      await page.waitForTimeout(250);
      expect(await mix(page, 'scene'), name).toBe('menu');
      expect(await mix(page, 'settingsOpen'), name).toBe(true);
      expect(await mix(page, 'language'), name).toBe('en');
      expect(await progress(), name).toBe(before);
      await expect(view(page)).toBeVisible();
    }
    // Once the view is closed the same buttons work again.
    await page.locator('#share-close').click();
    await expect(view(page)).toHaveCount(0);
    await press(page, touch, await onPage(page, buttons.howto!));
    await waitScene(page, 'howto');
  });

  test(`a tap on the sheet (${how}) opens no painting behind it`, async ({ page }) => {
    await page.setViewportSize(LONG);
    await open(page, { wins: 3 });
    await openSheet(page);
    // The sheet has risen: its content is where it stays.
    await page.waitForTimeout(600);
    const stage = await mix<number>(page, 'stage');
    const nodes = (await mix<(Point & { stage: number; unlocked: boolean })[]>(page, 'nodes')).filter((n) => n.stage === stage && n.unlocked);
    const behind: Point[] = [];
    for (const n of nodes) {
      const at = await onPage(page, n);
      if (await viewPart(page, at) === 'content') behind.push(at);
    }
    expect(behind.length).toBeGreaterThan(0);
    for (const at of behind) {
      await press(page, touch, at);
      await page.waitForTimeout(250);
      expect(await mix(page, 'scene')).toBe('menu');
      await expect(view(page)).toBeVisible();
    }
  });
}
