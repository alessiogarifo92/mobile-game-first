import { expect, test, type Page } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import difficulty from '../src/levels/difficulty.json' with { type: 'json' };
import type { LevelDef } from '../src/core/level';
import { translate } from '../src/core/i18n';
import { LAST_LEVEL, PANEL_ARM_WAIT, checkOnScreen, jamTwiceSequence, mix, openLevel, play, tap, waitScene, waitSim, type Rect } from './helpers';

/**
 * #299 (playtest T28, A14 on level 489): after "+1 slot", the jam panel's note says it is not offered again in three lines,
 * and on a hard level after three defeats the line of comfort (#73) sat on top of it. Here a hard level jams twice in one
 * attempt (the second time with "+1 slot" used and the comfort line shown) and no text of the panel may overlap another
 * text or a button, nor leave the screen. With EVIDENCE set, screenshots land in docs/test-evidence/299-pannello-ingorgo.
 */
const KEY = 'mix-and-splash/progress/v1';
const ALL_TIPS = ['guide', 'mixing', 'blocked', 'slots', 'ice', 'hidden', 'lock', 'belt', 'brown', 'stone', 'covered', 'queue', 'leftover', 'map'];
const DIR = 'docs/test-evidence/299-pannello-ingorgo';
const evidence = process.env.EVIDENCE;
const band = new Map((difficulty.levels as { id: number; band: string }[]).map((l) => [l.id, l.band]));
const ids = (levels as LevelDef[]).slice(0, LAST_LEVEL).map((l) => l.id);
type Mix = { overlay: string | null };
type JamButtons = { continue: { x: number; y: number } | null; hint: { x: number; y: number } | null; retry: { x: number; y: number } };

// The hard level of universe 1 with the shortest way into two jams in one attempt.
const twice = ids
  .filter((id) => band.get(id) === 'hard' && (levels as LevelDef[])[id - 1]!.boss !== true)
  .map((id) => ({ id, seq: jamTwiceSequence((levels as LevelDef[])[id - 1]!) }))
  .filter((c) => c.seq)
  .sort((a, b) => a.seq!.first.length + a.seq!.second.length - (b.seq!.first.length + b.seq!.second.length) || a.id - b.id)[0];

/** Panel objects (depth 10 and up) that are texts longer than three characters, and the tap zones of its buttons. */
async function panelParts(page: Page) {
  const all = (await page.evaluate(() => window.__mixBounds!())).filter((o) => o.depth >= 10 && o.w > 0 && o.h > 0);
  return { texts: all.filter((o) => o.text && o.text.length > 3), zones: all.filter((o) => o.type === 'Zone') };
}

const overlap = (a: Rect, b: Rect) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 2;
const inside = (a: Rect, b: Rect) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1;

/** Every pair of panel texts that overlap, and every text that is not a button's own label but runs into a button. */
async function collisions(page: Page): Promise<string[]> {
  const { texts, zones } = await panelParts(page);
  const bad: string[] = [];
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) if (overlap(texts[i]!, texts[j]!)) bad.push(`"${texts[i]!.text}" overlaps "${texts[j]!.text}"`);
  }
  for (const t of texts) {
    if (zones.some((z) => inside(t, z))) continue; // a button's own label
    for (const z of zones) if (overlap(t, z)) bad.push(`"${t.text}" runs into the button at ${Math.round(z.x)},${Math.round(z.y)}`);
  }
  return bad;
}

for (const size of [{ width: 360, height: 640 }, { width: 412, height: 915 }]) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size });
    for (const language of ['it', 'en'] as const) {
      const tag = `${size.width}x${size.height}-${language}`;

      test(`after "+1 slot", the jam panel of a hard level keeps every text apart, comfort line included (${tag})`, async ({ page }) => {
        test.setTimeout(180_000);
        expect(twice, 'a hard level of universe 1 that can jam twice in one attempt').toBeDefined();
        const { id, seq } = twice!;
        // Two defeats already counted: this jam is the third, so the hint and the comfort line are offered.
        const save = { sound: false, seenTips: ALL_TIPS, unlocked: id, completed: ids.filter((x) => x < id), language, defeats: { [String(id)]: 2 } };
        await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem(k!, v!); } }, [KEY, JSON.stringify(save)]);
        await page.goto('/');
        await waitScene(page, 'menu');
        await openLevel(page, id);

        await play(page, seq!.first);
        await waitSim(page, () => (window as unknown as { __mix: Mix }).__mix.overlay === 'jam');
        await page.waitForTimeout(PANEL_ARM_WAIT);
        expect(await collisions(page), 'first jam').toEqual([]);
        if (evidence) await page.screenshot({ path: `${DIR}/01-primo-ingorgo-${tag}.png` });
        const first = await mix<JamButtons>(page, 'jamButtons');
        expect(first.continue, '"+1 slot" is offered on the first jam').not.toBeNull();
        await tap(page, first.continue!.x, first.continue!.y);
        await waitSim(page, () => (window as unknown as { __mix: Mix }).__mix.overlay === null);

        await play(page, seq!.second);
        await waitSim(page, () => (window as unknown as { __mix: Mix }).__mix.overlay === 'jam');
        await page.waitForTimeout(PANEL_ARM_WAIT);
        const second = await mix<JamButtons>(page, 'jamButtons');
        expect(second.continue, '"+1 slot" is not offered again').toBeNull();
        expect(second.hint, 'the hint is offered after three defeats').not.toBeNull();
        expect(await mix<number | null>(page, 'jamComfort'), 'the comfort line is shown').not.toBeNull();

        // The three-line note and the comfort line are both drawn, whole.
        const { texts } = await panelParts(page);
        const drawn = texts.map((o) => (o.text ?? '').replace(/\s+/g, ' '));
        const used = translate(language, 'jam.used').replace(/\s+/g, ' ');
        const comfort = translate(language, 'diff.jamHard');
        expect(drawn.some((text) => text.endsWith(used)), 'the panel says the extra slot is used').toBe(true);
        expect(drawn).toContain(comfort);

        if (evidence) await page.screenshot({ path: `${DIR}/02-ingorgo-dopo-piu-uno-${tag}.png` });
        expect(await collisions(page)).toEqual([]);
        await checkOnScreen(page, `jam after +1 slot ${tag}`);
      });
    }
  });
}
