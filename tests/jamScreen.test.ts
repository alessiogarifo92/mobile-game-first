import { describe, expect, it } from 'vitest';
import { BLUE, RED, YELLOW, type Primary } from '../src/core/colors';
import { translate } from '../src/core/i18n';
import { STUCK_TEXT_W, jamPanelLayout, jamReason, jamTray } from '../src/core/jamScreen';
import { MIN_TOUCH, VIEW, computeLayout, type Rect } from '../src/core/layout';
import levels from '../src/levels/levels.json';

const SCREENS = [1280, 1398, 1420, 1500, 1600, 1700];
const bottom = (r: Rect) => r.y + r.h;
const right = (r: Rect) => r.x + r.w;
/** Every board shape of the shipped levels, with its trays: as given, and with the extra slot. */
const shapes = [...new Set(levels.map((l) => `${l.image[0]!.length},${l.image.length},${l.slots},${l.columns.length}`))]
  .map((s) => s.split(',').map(Number) as [number, number, number, number])
  .flatMap(([w, h, slots, columns]) => [[w, h, slots, columns], [w, h, slots + 1, columns]] as const);
const layouts = SCREENS.flatMap((screen) => shapes.map((s) => ({ screen, layout: computeLayout(...s, screen), slots: s[2] })));
const flags = [[true, false], [true, true], [false, false], [false, true]] as const;

describe('the tray at a jam (#311)', () => {
  it('fits the tray, the arrow, the whole stuck tin with its ring and its words in one row, on every level and screen', () => {
    for (const { layout } of layouts) {
      const J = jamTray(layout);
      const ring = (J.stuck.size * 1.2) / 2;
      expect(J.tray.x).toBe(16);
      expect(J.arrow.x - 8).toBeGreaterThan(right(J.tray));
      expect(J.stuck.x - ring).toBeGreaterThan(J.arrow.x + 8);
      expect(J.text.x).toBeGreaterThan(J.stuck.x + ring);
      expect(J.text.x + STUCK_TEXT_W).toBeLessThanOrEqual(VIEW.width);
      // Still a tin one can read, and never larger than the waiting ones.
      expect(J.stuck.size).toBeGreaterThanOrEqual(56);
      expect(J.stuck.size).toBeLessThanOrEqual(layout.tins.slot);
    }
  });

  it('moves the places with the tray, and starts from where the tray stands', () => {
    const layout = computeLayout(8, 8, 3, 3, 1600);
    const start = jamTray(layout, 0);
    expect(start.tray).toEqual(layout.tray);
    expect(start.slots).toEqual(layout.slots);
    const half = jamTray(layout, 0.5), end = jamTray(layout);
    expect(half.tray.x).toBeGreaterThan(end.tray.x);
    expect(half.tray.x).toBeLessThan(start.tray.x);
    end.slots.forEach((s, i) => expect(s.x - end.tray.x).toBe(layout.slots[i]!.x - layout.tray.x));
    // The tin and its words are already where they will stay.
    expect([start.stuck, start.text, start.arrow]).toEqual([end.stuck, end.text, end.arrow]);
    expect(jamTray(layout, -1)).toEqual(start);
    expect(jamTray(layout, 2)).toEqual(end);
  });
});

describe('the jam panel (#311)', () => {
  it('starts under the tray and the stuck tin, so it never covers them or the painting', () => {
    for (const { layout, screen } of layouts) {
      const J = jamTray(layout);
      const P = jamPanelLayout({ trayBottom: bottom(J.tray), screenHeight: screen, continueOffered: true, hintOffered: true });
      expect(P.top).toBeGreaterThan(bottom(layout.belt));
      expect(P.top).toBeGreaterThan(J.stuck.y + (J.stuck.size * 1.2) / 2);
      expect(P.top + P.height).toBe(screen);
    }
  });

  it('gives every button a full touch size inside the panel, none over another or over the reason', () => {
    for (const { layout, screen } of layouts) {
      for (const [continueOffered, hintOffered] of flags) {
        const P = jamPanelLayout({ trayBottom: bottom(layout.tray), screenHeight: screen, continueOffered, hintOffered });
        const buttons = [P.continue, P.hint, P.retry].filter((b) => b !== null);
        expect(P.continue !== null).toBe(continueOffered);
        expect(P.hint !== null).toBe(hintOffered);
        for (const b of buttons) {
          expect(b.w).toBeGreaterThanOrEqual(MIN_TOUCH);
          expect(b.h).toBeGreaterThanOrEqual(MIN_TOUCH);
          expect(b.x).toBeGreaterThanOrEqual(24);
          expect(right(b)).toBeLessThanOrEqual(VIEW.width - 24 + 0.01);
          expect(bottom(b)).toBeLessThanOrEqual(screen - 14);
          expect(b.y).toBeGreaterThan(bottom(P.reason));
        }
        for (const a of buttons) for (const b of buttons) {
          if (a !== b) expect(right(a) <= b.x || right(b) <= a.x || bottom(a) <= b.y || bottom(b) <= a.y).toBe(true);
        }
        // Two lines of the reason fit.
        expect(P.reason.h).toBeGreaterThanOrEqual(P.short ? 56 : 66);
        expect(P.titleY - 24).toBeGreaterThan(P.top);
      }
    }
  });

  it('has one row of buttons on a low panel, where three of them leave "start over" only its icon', () => {
    const at = (height: number, continueOffered: boolean, hintOffered: boolean) => jamPanelLayout({ trayBottom: 1000, screenHeight: 1016 + height, continueOffered, hintOffered });
    const three = at(300, true, true);
    expect(three.short).toBe(true);
    expect(three.retry.icon).toBe(true);
    expect(new Set([three.continue!.y, three.hint!.y, three.retry.y]).size).toBe(1);
    expect(at(300, true, false).retry.icon).toBe(false);
    expect(at(329, true, true).short).toBe(true);
    const tall = at(330, true, true);
    expect(tall.short).toBe(false);
    expect(tall.retry.icon).toBe(false);
    expect(tall.hint!.y).toBeGreaterThan(bottom(tall.continue!));
  });

  it('gives "start over" the first place once the extra slot is used', () => {
    for (const height of [300, 380, 440]) {
      const P = jamPanelLayout({ trayBottom: 1000, screenHeight: 1016 + height, continueOffered: false, hintOffered: true });
      expect(P.retry.x + P.retry.y).toBeLessThan(P.hint!.x + P.hint!.y);
    }
  });
});

describe('why it jammed (#311)', () => {
  const tin = (color: Primary, ammo = 3) => ({ color, ammo });

  it('names the tin that does not fit and what fills the tray', () => {
    expect(jamReason([tin(RED, 4)], [tin(BLUE), tin(BLUE)])).toEqual({ color: RED, shots: 4, slots: 2, sameColor: BLUE });
    expect(jamReason([tin(RED, 1), tin(BLUE)], [tin(BLUE), tin(YELLOW), tin(BLUE)])).toEqual({ color: RED, shots: 1, slots: 3, sameColor: null });
  });

  it('says nothing when no tin is stuck, and never claims one colour for a tray with an empty place', () => {
    expect(jamReason([], [tin(BLUE)])).toBeNull();
    expect(jamReason([tin(RED)], [tin(BLUE), null])!.sameColor).toBeNull();
    expect(jamReason([tin(RED)], [null, null])!.sameColor).toBeNull();
    expect(jamReason([tin(RED)], [])!.sameColor).toBeNull();
  });

  it('has words in both languages for every paint and every tray of the shipped levels, extra slot included', () => {
    const trays = new Set(levels.flatMap((l) => [l.slots, l.slots + 1]));
    for (const lang of ['en', 'it']) {
      for (const key of [...[...trays].map((n) => `jam.places.${n}`), ...[RED, YELLOW, BLUE].flatMap((c) => [`jam.color.${c}`, `jam.taken.${c}`])]) {
        expect(translate(lang, key), `${lang} ${key}`).not.toBe(key);
      }
    }
    const say = (lang: string, n: number) => translate(lang, 'jam.reason', { n, color: translate(lang, 'jam.color.1'), places: translate(lang, 'jam.places.2'), taken: translate(lang, 'jam.taken.4') });
    expect(say('it', 1)).toBe('Il rosso torna con 1 colpo, ma i due posti del vassoio sono occupati dai blu.');
    expect(say('en', 4)).toBe('The red bucket comes back with 4 shots, but both waiting slots are taken by blues.');
  });
});
