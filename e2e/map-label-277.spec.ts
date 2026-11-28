import { expect, test, type Page } from '@playwright/test';
import { mix, shots, waitScene } from './helpers';

// #277: the current level's name sits beside its node and never covers the circle, however long it is.
type Label = { id: number; text: string; fontSize: number; left: number; right: number; top: number; bottom: number } | null;
type Node = { id: number; x: number; y: number; boss: boolean };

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
      test(`${c.language} ${c.id} "${c.name}" stays clear of its node and on screen`, async ({ page }) => {
        await openMapOn(page, c.language, c.id);
        const label = (await mix<Label>(page, 'currentLabel'))!;
        const node = (await mix<Node[]>(page, 'nodes')).find((n) => n.id === c.id)!;
        // Drawn ring of the current node: radius + 4, plus half of its 6 px stroke.
        const ring = (node.boss ? 44 : 32) + 4 + 3;
        expect(label.text.replace('…', '').length).toBeGreaterThan(0);
        expect(c.name.startsWith(label.text.replace('…', ''))).toBe(true);
        const clear = label.left >= node.x + ring || label.right <= node.x - ring;
        expect(clear, `label ${label.left}..${label.right} vs node ${node.x}±${ring}`).toBe(true);
        expect(label.left).toBeGreaterThanOrEqual(0);
        expect(label.right).toBeLessThanOrEqual(WIDTH);
        // Vertically on the node's row, so it reads as its name.
        expect(label.top).toBeLessThan(node.y);
        expect(label.bottom).toBeGreaterThan(node.y);
        if (shots) await page.screenshot({ path: `${shots}/277-${viewport.width}x${viewport.height}-${c.language}-${c.id}.png` });
      });
    }
  });
}
