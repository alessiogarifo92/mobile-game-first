import { expect, test, type Page } from '@playwright/test';
import { mix, shots, waitScene, type Rect } from './helpers';

// #277: today's name sits on its card under the easel and never covers the picture, however long it is.
type Label = { id: number; text: string; fontSize: number; left: number; right: number; top: number; bottom: number } | null;
type Target = Rect & { kind: string; id?: number };

const KEY = 'mix-and-splash/progress/v1';
const TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'queue', 'leftover', 'map'];
const WIDTH = 720;

// Long names as the current level: the longest in each language, and the ones reported in the ticket.
const CASES: { language: 'it' | 'en'; id: number; name: string }[] = [
  { language: 'it', id: 391, name: 'Arcobaleno sulle colline' },
  { language: 'it', id: 314, name: 'Stella della barriera' },
  { language: 'it', id: 98, name: 'Libro degli incantesimi' },
  { language: 'it', id: 415, name: 'La cometa di Halley' },
  { language: 'it', id: 410, name: 'Il sistema solare' },
  { language: 'en', id: 384, name: 'Lighthouse in the storm' },
  { language: 'en', id: 391, name: 'Rainbow over the hills' },
];

async function openMapOn(page: Page, language: string, current: number) {
  const save = { unlocked: current, completed: Array.from({ length: current - 1 }, (_, i) => i + 1), sound: false, language, seenTips: TIPS };
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(save)] as const);
  await page.goto('/');
  await waitScene(page, 'menu');
  await page.waitForFunction((id) => (window as unknown as { __mix: { currentLabel: Label } }).__mix.currentLabel?.id === id, current);
}

for (const viewport of [{ width: 360, height: 640 }, { width: 412, height: 915 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    for (const c of CASES) {
      test(`${c.language} ${c.id} "${c.name}" stays clear of its picture and on screen`, async ({ page }) => {
        await openMapOn(page, c.language, c.id);
        const label = (await mix<Label>(page, 'currentLabel'))!;
        const easel = (await mix<Rect>(page, 'easel'))!;
        expect(label.text.replace('…', '').length).toBeGreaterThan(0);
        expect(c.name.startsWith(label.text.replace('…', ''))).toBe(true);
        expect(label.left).toBeGreaterThanOrEqual(0);
        expect(label.right).toBeLessThanOrEqual(WIDTH);
        // Right under the picture and centred on it, so it reads as its name; never over it.
        expect(label.top).toBeGreaterThanOrEqual(easel.y + easel.h);
        expect(label.top).toBeLessThan(easel.y + easel.h + 90);
        expect(Math.abs((label.left + label.right) / 2 - (easel.x + easel.w / 2))).toBeLessThanOrEqual(1);
        // Clear of everything else that can be tapped: the other paintings, the doors, the main button.
        for (const r of (await mix<Target[]>(page, 'targets')).filter((x) => x.id !== c.id)) {
          const clear = label.right <= r.x || label.left >= r.x + r.w || label.bottom <= r.y || label.top >= r.y + r.h;
          expect(clear, `label ${label.left}..${label.right} vs ${r.kind} ${r.id ?? ''} ${r.x}..${r.x + r.w}`).toBe(true);
        }
        if (shots) await page.screenshot({ path: `${shots}/277-${viewport.width}x${viewport.height}-${c.language}-${c.id}.png` });
      });
    }
  });
}
