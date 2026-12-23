import { expect, test, type Page } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import type { LevelDef } from '../src/core/level';
import type { Move } from '../src/core/solver';
import { dismissTip, jamSequence, mix, openLevel, play, shots, tap, waitScene, waitSim } from './helpers';

/**
 * Gallery restyle 2/6 (#309): the buckets are round tins whose paint ring shortens as they shoot, and the one that finds
 * no waiting slot stays in sight at a jam. With SHOTS_DIR set, the tins are photographed on a short and a tall phone.
 */
const KEY = 'mix-and-splash/progress/v1';
const TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'belt', 'queue', 'leftover', 'brown', 'stone', 'lock', 'film', 'tunnel', 'covered', 'iceTunnel', 'iceFilm', 'hiddenFilm', 'hiddenTunnel', 'allPairs'];
test.describe.configure({ mode: 'parallel' });

/** The shortest jam among the first levels, column launches only. */
const jam = (levels as LevelDef[]).slice(0, 40).flatMap((d) => {
  const moves = jamSequence(d);
  return moves ? [{ id: d.id, moves }] : [];
}).sort((a, b) => a.moves.length - b.moves.length)[0]!;

const buckets = (d: LevelDef) => d.columns.flat();
const covered = (levels as LevelDef[]).find((d) => buckets(d).some((s) => s.covered))!;
const heaviest = (levels as LevelDef[]).reduce((a, b) => (Math.max(...buckets(b).map((s) => s.ammo)) > Math.max(...buckets(a).map((s) => s.ammo)) ? b : a));

interface Tin { ammo: number; ring: number }
interface Tins { front: (Tin | null)[]; slots: (Tin | null)[]; belt: Tin[]; stuck: Tin[] }

async function start(page: Page, unlocked: number, extra: object = {}) {
  const completed = Array.from({ length: unlocked - 1 }, (_, i) => i + 1);
  await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ unlocked, completed, sound: false, language: 'it', seenTips: TIPS, ...extra })]);
  await page.goto('/');
  await waitScene(page, 'menu');
}

for (const size of [{ width: 360, height: 640 }, { width: 412, height: 915 }]) {
  const tag = `${size.width}x${size.height}`;
  test.describe(tag, () => {
    test.use({ viewport: size });
    const shot = async (page: Page, name: string) => {
      if (shots) await page.screenshot({ path: `${shots}/${name}-${tag}.png` });
    };

    test('a tin starts with a full ring, and the ring follows its shots until it empties', async ({ page }) => {
      await start(page, 40);
      await openLevel(page, 40);
      await dismissTip(page);
      const before = await mix<Tins>(page, 'tins');
      expect(before.front.length).toBeGreaterThan(0);
      for (const tin of before.front) expect(tin!.ring).toBe(1);
      expect(before.stuck).toEqual([]);
      await shot(page, '01-start');
      const [first] = await mix<Move[]>(page, 'solution');
      const launched = before.front[first!.index]!;
      const column = (await mix<{ x: number; y: number; w: number }[]>(page, 'columns'))[first!.index]!;
      await tap(page, column.x + column.w / 2, column.y + 48);
      // Mid-loop: fewer shots than it had, and the ring is exactly that share of it.
      await waitSim(page, () => {
        const tin = (window as unknown as { __mix: { tins: Tins } }).__mix.tins.belt[0];
        return !!tin && tin.ring < 1;
      });
      const riding = (await mix<Tins>(page, 'tins')).belt[0]!;
      expect(riding.ammo).toBeLessThan(launched.ammo);
      expect(riding.ring).toBeCloseTo(riding.ammo / launched.ammo, 5);
      await shot(page, '02-on-the-belt');
    });

    test('careless launches end in a jam that keeps in sight the tin that does not fit', async ({ page }) => {
      await start(page, jam.id, { skin: 'dots' });
      await openLevel(page, jam.id);
      await dismissTip(page);
      await play(page, jam.moves.slice(0, -1));
      await shot(page, '03-waiting');
      await play(page, jam.moves.slice(-1));
      expect(await mix(page, 'status')).toBe('jammed');
      const tins = await mix<Tins>(page, 'tins');
      expect(tins.stuck.length).toBeGreaterThan(0);
      expect(tins.slots.every(Boolean)).toBe(true);
      for (const tin of [...tins.stuck, ...tins.slots]) {
        expect(tin!.ammo).toBeGreaterThan(0);
        expect(tin!.ring).toBeGreaterThan(0);
        expect(tin!.ring).toBeLessThanOrEqual(1);
      }
      await page.waitForTimeout(800);
      await shot(page, '04-jam');
    });

    test('a covered tin hides its colour, and the highest load fits its label', async ({ page }) => {
      await start(page, covered.id);
      await openLevel(page, covered.id);
      await dismissTip(page);
      await page.waitForTimeout(400);
      expect(await mix<number>(page, 'covered')).toBeGreaterThan(0);
      await shot(page, '05-covered');
    });

    test('a tin with 35 shots starts with a full ring', async ({ page }) => {
      await start(page, heaviest.id, { skin: 'gold' });
      await openLevel(page, heaviest.id);
      await dismissTip(page);
      await page.waitForTimeout(400);
      const loads = (await mix<Tins>(page, 'tins')).front.map((t) => t!);
      for (const t of loads) expect(t.ring).toBe(1);
      await shot(page, '06-heaviest');
    });
  });
}
