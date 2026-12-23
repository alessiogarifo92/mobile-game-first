import { describe, expect, it } from 'vitest';
import { BLUE, BROWN, GREEN, RED } from '../src/core/colors';
import { MIN_TOUCH, VIEW, type Rect } from '../src/core/layout';
import { paintCount, winScreenLayout } from '../src/core/winScreen';
import levels from '../src/levels/levels.json';

/** 360x640, 412x800 (just under "tall"), the first tall phone, 360x800, 412x915 and the longest screen. */
const SCREENS = [1280, 1398, 1420, 1500, 1600, 1700];
const sizes = [...new Set(levels.map((l) => `${l.image[0]!.length}x${l.image.length}`)), '12x4', '4x12', '1x1'].map((s) => s.split('x').map(Number) as [number, number]);
const bottom = (r: Rect) => r.y + r.h;
const cases = SCREENS.flatMap((screenHeight) => sizes.flatMap(([width, height]) => [true, false].flatMap((reward) => [true, false].map((second) => ({ screenHeight, width, height, reward, second })))));

describe('win screen layout (#311)', () => {
  it('stacks lamp, painting, card, reward, strip and buttons without a touch, for every picture size and screen', () => {
    for (const input of cases) {
      const L = winScreenLayout(input);
      const where = JSON.stringify(input);
      const wall = [L.lamp, L.frame, L.card, ...(L.reward ? [L.reward.rect] : []), { ...L.strip, w: 0, h: L.strip.size }];
      expect(L.lamp.y, where).toBeGreaterThanOrEqual(20);
      for (let i = 1; i < wall.length; i++) expect(wall[i]!.y - bottom(wall[i - 1]!), `${i} ${where}`).toBeGreaterThanOrEqual(12);
      expect(L.strip.textY - 14, where).toBeGreaterThanOrEqual(L.strip.y + L.strip.size);
      expect(L.strip.textY + 14, where).toBeLessThan(L.tableY);
      expect(L.next.y, where).toBeGreaterThan(L.tableY);
      if (L.secondary) expect(L.secondary.y, where).toBeGreaterThanOrEqual(bottom(L.next) + 12);
      expect(bottom(L.secondary ?? L.next), where).toBeLessThanOrEqual(input.screenHeight - 20);
    }
  });

  it('keeps everything inside the screen, buttons and "use it now" big enough to tap', () => {
    for (const input of cases) {
      const L = winScreenLayout(input);
      for (const r of [L.lamp, L.frame, L.card, L.next, ...(L.secondary ? [L.secondary] : []), ...(L.reward ? [L.reward.rect, L.reward.use, L.reward.text] : [])]) {
        expect(r.x).toBeGreaterThanOrEqual(8);
        expect(r.x + r.w).toBeLessThanOrEqual(VIEW.width - 8);
      }
      expect(L.strip.x + 9 * L.strip.step + L.strip.size).toBeCloseTo(VIEW.width - L.strip.x, 5);
      for (const b of [L.next, L.secondary]) if (b) expect(b.h).toBeGreaterThanOrEqual(MIN_TOUCH);
    }
  });

  it('draws the painting in whole cells inside its frame, and larger on a taller screen', () => {
    for (const input of cases) {
      const L = winScreenLayout(input);
      expect(Number.isInteger(L.cell)).toBe(true);
      expect(L.cell).toBeGreaterThan(20);
      expect(L.canvas.w).toBe(L.cell * input.width);
      expect(L.canvas.h).toBe(L.cell * input.height);
      expect(L.canvas.x - L.frame.x).toBe(L.frame.x + L.frame.w - L.canvas.x - L.canvas.w);
    }
    const cell = (screenHeight: number, reward = false) => winScreenLayout({ width: 10, height: 10, screenHeight, reward, second: true }).cell;
    expect(cell(1600)).toBeGreaterThan(cell(1280));
    expect(cell(1600, true)).toBeLessThan(cell(1600));
  });

  it('keeps the three lines of the card apart and inside it', () => {
    for (const input of cases) {
      const { card, cardLines: [title, name, line] } = winScreenLayout(input);
      expect(title - 32).toBeGreaterThanOrEqual(card.y);
      expect(name - title).toBeGreaterThanOrEqual(55);
      expect(line - name).toBeGreaterThanOrEqual(36);
      expect(line + 14).toBeLessThan(bottom(card));
    }
  });

  it('puts the reward tins, text and button inside the reward card, apart from each other', () => {
    for (const screenHeight of SCREENS) {
      const R = winScreenLayout({ width: 10, height: 10, screenHeight, reward: true, second: true }).reward!;
      expect(R.tins).toHaveLength(3);
      for (let i = 1; i < 3; i++) expect(R.tins[i]!.x - R.tins[i - 1]!.x).toBeGreaterThan(R.tinSize);
      expect(R.tins[2]!.x + R.tinSize / 2).toBeLessThan(R.use.x);
      expect(bottom(R.text)).toBeLessThan(R.use.y);
      expect(bottom(R.use)).toBeLessThan(bottom(R.rect));
    }
    expect(winScreenLayout({ width: 10, height: 10, screenHeight: 1600, reward: false, second: true }).reward).toBeNull();
  });

  it('never lays out a screen shorter than the game draws', () => {
    const at = (screenHeight: number) => winScreenLayout({ width: 8, height: 8, screenHeight, reward: false, second: true });
    expect(at(900)).toEqual(at(VIEW.height));
  });
});

describe('paintCount (#311)', () => {
  it('counts the paints, not the colours of the pixels', () => {
    expect(paintCount([RED, 0, RED])).toBe(1);
    expect(paintCount([GREEN])).toBe(2);
    expect(paintCount([RED, GREEN])).toBe(3);
    expect(paintCount([BROWN])).toBe(3);
    expect(paintCount([RED, BLUE, 0])).toBe(2);
  });
  it('never says "no colour", even for an empty picture', () => expect(paintCount([0, 0])).toBe(1));
});
