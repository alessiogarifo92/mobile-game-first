import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { dismissTip, mix, pressToRoom, tap, waitScene } from './helpers';

const KEY = 'mix-and-splash/progress/v1';
const SAVE = { unlocked: 7, completed: [1, 2, 3, 4, 5, 6], sound: false, language: 'it', seenTips: ['guide'], skin: 'classic' };

/** Seeds the save once: the init script runs on every navigation and would overwrite progress made later. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(([k, v]) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(k as string, v as string);
    }
  }, [KEY, JSON.stringify(SAVE)]);
});

async function controlled(page: import('@playwright/test').Page) {
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!reg?.active && !!navigator.serviceWorker.controller;
  }, null, { timeout: 30_000 });
}

test('the service worker installs, takes control and precaches the game', async ({ page }) => {
  await page.goto('/');
  await waitScene(page, 'menu');
  await controlled(page);
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) urls.push(new URL(r.url).pathname);
    return urls;
  });
  // The page, the manifest's icons and the game bundles are all available offline.
  expect(cached.some((u) => u.endsWith('/') || u.endsWith('/index.html'))).toBe(true);
  expect(cached.some((u) => /\/assets\/index-.*\.js$/.test(u))).toBe(true);
  expect(cached.some((u) => /\/assets\/phaser-.*\.js$/.test(u))).toBe(true);
  expect(cached.some((u) => u.endsWith('/icons/icon-192.png'))).toBe(true);
  // Both fonts too (#308): the game looks the same with the network down.
  for (const font of ['fredoka', 'nunito']) expect(cached.some((u) => new RegExp(`/assets/${font}-.*\\.woff2$`).test(u))).toBe(true);
});

test('the game opens offline after the first visit, with the progress intact', async ({ page, context }) => {
  await page.goto('/');
  await waitScene(page, 'menu');
  await controlled(page);

  await context.setOffline(true);
  await page.reload();
  await waitScene(page, 'menu');
  const nodes = await mix<{ id: number; unlocked: boolean }[]>(page, 'nodes');
  expect(nodes.filter((n) => n.unlocked).map((n) => n.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(await mix(page, 'language')).toBe('it');

  // The map still changes room with the network down.
  await pressToRoom(page, 'End', 10);
  await context.setOffline(false);
});

test('a new visit after an update keeps the saved progress', async ({ page }) => {
  await page.goto('/');
  await waitScene(page, 'menu');
  await controlled(page);
  // Same origin, new document: what an update does (autoUpdate activates the new worker and reloads the page).
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg?.update();
  });
  await page.reload();
  await waitScene(page, 'menu');
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY)).toMatchObject({ unlocked: 7, completed: [1, 2, 3, 4, 5, 6], language: 'it' });
});

test('a change made offline (language) is saved and survives a reload', async ({ page, context }) => {
  await page.goto('/');
  await waitScene(page, 'menu');
  await controlled(page);
  await context.setOffline(true);
  await page.reload();
  await waitScene(page, 'menu');
  // Change something in the save through the real UI (language), still offline.
  const gear = await mix<{ x: number; y: number }>(page, 'settingsButton');
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 720;
  const scroll = await mix<number>(page, 'scrollY');
  await page.mouse.click(box.x + gear.x * k, box.y + (gear.y - scroll) * k);
  await page.waitForFunction(() => (window as unknown as { __mix: { settingsOpen: boolean } }).__mix.settingsOpen);
  const buttons = await mix<Record<string, { x: number; y: number }>>(page, 'settingsButtons');
  await page.mouse.click(box.x + buttons['lang-en']!.x * k, box.y + (buttons['lang-en']!.y - scroll) * k);
  await page.waitForFunction(() => (window as unknown as { __mix: { language: string } }).__mix.language === 'en');
  await page.reload();
  await waitScene(page, 'menu');
  expect(await mix(page, 'language')).toBe('en');
  await context.setOffline(false);
});

/** The build on a server of its own, whose service worker changes with `version`: Playwright cannot route its update. */
async function serveBuild() {
  const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
  const site = { url: '', version: 'first', close: () => void server.close() };
  const server = createServer((request, response) => {
    const path = new URL(request.url!, 'http://x').pathname.replace(/\/$/, '/index.html');
    try {
      const body = readFileSync(join('dist', path));
      response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/json' });
      response.end(path === '/sw.js' ? `${body}\n// ${site.version}` : body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, 'localhost', done));
  site.url = `http://localhost:${(server.address() as AddressInfo).port}/`;
  return site;
}

test('a new version loads by itself on the map, never in the middle of a level (#324)', async ({ page }) => {
  const site = await serveBuild();
  await page.goto(site.url);
  await waitScene(page, 'menu');
  await controlled(page);
  await page.reload();
  await waitScene(page, 'menu');
  const { x, y } = await mix<{ x: number; y: number }>(page, 'todayButton');
  await tap(page, x, y);
  await waitScene(page, 'play');

  // The deploy: the server now has another service worker.
  site.version = 'next';
  await page.evaluate(() => {
    Object.assign(window, { oldPage: true });
    return new Promise<void>((done) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => done(), { once: true });
      void navigator.serviceWorker.getRegistration().then((r) => r!.update());
    });
  });
  const oldPage = () => page.evaluate(() => 'oldPage' in window);
  await page.waitForTimeout(1500);
  expect(await oldPage()).toBe(true);
  expect(await mix(page, 'scene')).toBe('play');

  await dismissTip(page);
  await tap(page, 60, 64);
  await expect.poll(async () => oldPage().catch(() => true)).toBe(false);
  await waitScene(page, 'menu');
  site.close();
});
