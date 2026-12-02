import { describe, expect, it } from 'vitest';
import { VIEW } from '../src/core/layout';
import { JAM_BUTTON, JAM_CANVAS, jamPanelLayout, jamPanelTop, type JamPanelInput, type JamPanelLayout } from '../src/core/jamPanel';

/** One line of the small type (24 px) as Phaser measures it, roughly. */
const LINE = 29;
const base: JamPanelInput = { nearMiss: false, noteHeight: LINE, comfortHeight: null, continueOffered: true, hintOffered: false };

/** Vertical spans [top, bottom] of every text and button the layout places, in drawing order. */
function spans(l: JamPanelLayout, input: JamPanelInput): [string, number, number][] {
  const out: [string, number, number][] = [];
  out.push(['canvas', l.canvas, l.canvas + JAM_CANVAS]);
  out.push(['note', l.note - input.noteHeight / 2, l.note + input.noteHeight / 2]);
  if (l.comfort !== null) out.push(['comfort', l.comfort - input.comfortHeight! / 2, l.comfort + input.comfortHeight! / 2]);
  if (l.continue !== null) out.push(['continue', l.continue - JAM_BUTTON.continue / 2, l.continue + JAM_BUTTON.continue / 2]);
  if (l.hint !== null) out.push(['hint', l.hint - JAM_BUTTON.hint / 2, l.hint + JAM_BUTTON.hint / 2]);
  out.push(['retry', l.retry - JAM_BUTTON.retry / 2, l.retry + JAM_BUTTON.retry / 2]);
  return out;
}

/** Each part ends at least `gap` above the next one starts, and the last one ends inside the panel. */
function expectStacked(input: JamPanelInput, gap = 8) {
  const l = jamPanelLayout(input);
  const s = spans(l, input);
  for (let i = 1; i < s.length; i++) {
    expect(s[i]![1] - s[i - 1]![2], `${s[i - 1]![0]} → ${s[i]![0]}`).toBeGreaterThanOrEqual(gap);
  }
  expect(l.height - s.at(-1)![2]).toBeGreaterThanOrEqual(24);
  return l;
}

describe('jam panel layout (#93, #73, #299)', () => {
  it('keeps the first-jam layout of before #299 (one-line note, "+1 slot" offered)', () => {
    const l = jamPanelLayout(base);
    expect(l).toMatchObject({ near: null, canvas: 252, comfort: null, hint: null });
    // The note's centre and the buttons stay within a few units of the old fixed offsets (note 436, continue 518, retry 618).
    expect(Math.abs(l.note - 436)).toBeLessThanOrEqual(4);
    expect(Math.abs(l.continue! - 518)).toBeLessThanOrEqual(4);
    expect(l.retry - l.continue!).toBe(100);
    expect(l.height).toBe(l.retry + 70);
  });

  it('moves the picture down for the near-miss line', () => {
    const l = jamPanelLayout({ ...base, nearMiss: true });
    expect(l.near).toBe(238);
    expect(l.canvas).toBe(278);
    expect(l.near! + 18).toBeLessThan(l.canvas); // the md line (36 px) ends above the picture
  });

  it('#299: after "+1 slot" the three-line note and a two-line comfort line do not overlap', () => {
    // The case of playtest T28 (A14, level 489): note "You already used…" (3 lines), comfort (2 lines), hint, retry.
    const input = { ...base, noteHeight: 3 * LINE, comfortHeight: 2 * LINE, continueOffered: false, hintOffered: true };
    const l = expectStacked(input);
    expect(l.continue).toBeNull();
    expect(l.comfort! - input.comfortHeight / 2).toBeGreaterThanOrEqual(l.note + input.noteHeight / 2 + 8);
  });

  it('stacks every combination of near miss, note, comfort and buttons without overlaps', () => {
    for (const nearMiss of [false, true]) {
      for (const noteHeight of [LINE, 3 * LINE, 5 * LINE]) {
        for (const comfortHeight of [null, LINE, 2 * LINE, 4 * LINE]) {
          for (const continueOffered of [false, true]) {
            for (const hintOffered of [false, true]) expectStacked({ nearMiss, noteHeight, comfortHeight, continueOffered, hintOffered });
          }
        }
      }
    }
  });

  it('grows the panel by exactly the extra text height', () => {
    const one = jamPanelLayout(base);
    const three = jamPanelLayout({ ...base, noteHeight: 3 * LINE });
    expect(three.height - one.height).toBe(2 * LINE);
    expect(three.continue! - one.continue!).toBe(2 * LINE);
    const withComfort = jamPanelLayout({ ...base, comfortHeight: 2 * LINE });
    expect(withComfort.height - one.height).toBe(2 * LINE + 12);
  });

  it('puts the hint right under the continue button, and retry under the hint', () => {
    const l = jamPanelLayout({ ...base, hintOffered: true });
    expect(l.hint! - l.continue!).toBe(100);
    expect(l.retry - l.hint!).toBe(96);
  });

  it('places the first button by its own height when "+1 slot" is gone', () => {
    const withHint = jamPanelLayout({ ...base, continueOffered: false, hintOffered: true });
    const retryOnly = jamPanelLayout({ ...base, continueOffered: false, hintOffered: false });
    const noteBottom = withHint.note + LINE / 2;
    expect(withHint.hint! - JAM_BUTTON.hint / 2 - noteBottom).toBe(24);
    expect(retryOnly.retry - JAM_BUTTON.retry / 2 - noteBottom).toBe(24);
  });

  it('treats a text not laid out yet (0, negative or NaN height) as empty instead of moving things up', () => {
    const empty = jamPanelLayout({ ...base, noteHeight: 0, comfortHeight: 0 });
    for (const bad of [-50, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(jamPanelLayout({ ...base, noteHeight: bad, comfortHeight: bad })).toEqual(empty);
    }
    expect(empty.note).toBe(empty.canvas + JAM_CANVAS + 20);
    expect(empty.comfort).toBe(empty.note + 12);
  });

  it('fits the tallest real panel inside the shortest screen (360x640: the logical view itself)', () => {
    const tallest = jamPanelLayout({ nearMiss: true, noteHeight: 3 * LINE, comfortHeight: 3 * LINE, continueOffered: true, hintOffered: true });
    const top = jamPanelTop(tallest, VIEW.height);
    expect(top).toBeGreaterThan(0);
    expect(top + tallest.height).toBeLessThan(VIEW.height);
  });

  it('centres the panel on the screen', () => {
    const l = jamPanelLayout(base);
    expect(jamPanelTop(l, 1280)).toBe((1280 - l.height) / 2);
    expect(jamPanelTop(l, 1599)).toBe((1599 - l.height) / 2);
  });
});
