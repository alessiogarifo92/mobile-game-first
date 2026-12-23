import { describe, expect, it } from 'vitest';
import { MIN_TOUCH, MIN_TOUCH_PX, VIEW, around, beltPoint, cellRect, clipTo, computeLayout, contains, handSpot, placeTipCard, tipMinTouch, tipOkBand } from '../src/core/layout';

describe('layout', () => {
  const l = computeLayout(8, 6, 3, 2);

  it('fits the canvas inside the belt and the view', () => {
    expect(l.canvas.w).toBe(8 * l.cell);
    expect(l.canvas.h).toBe(6 * l.cell);
    expect(l.belt.x).toBeGreaterThanOrEqual(0);
    expect(l.belt.x + l.belt.w).toBeLessThanOrEqual(VIEW.width);
    expect(l.columns.at(-1)!.y + l.columns.at(-1)!.h).toBeLessThanOrEqual(VIEW.height);
  });

  it('places one lane per belt position, matching buildLanes order', () => {
    expect(l.lanes).toHaveLength(2 * 8 + 2 * 6);
    // first lane: bottom side under column 0; first right-side lane: beside the bottom row.
    expect(l.lanes[0]!.y).toBeGreaterThan(l.canvas.y + l.canvas.h);
    expect(l.lanes[8]!.x).toBeGreaterThan(l.canvas.x + l.canvas.w);
    expect(l.lanes[8]!.y).toBeCloseTo(l.canvas.y + 5.5 * l.cell);
  });

  it('interpolates and wraps belt positions', () => {
    const a = l.lanes[0]!, b = l.lanes[1]!;
    expect(beltPoint(l, 0.5)).toEqual({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    expect(beltPoint(l, l.lanes.length)).toEqual(a);
    expect(beltPoint(l, -1)).toEqual(l.lanes.at(-1));
  });

  it('centres slots and columns without overlap', () => {
    expect(l.slots).toHaveLength(3);
    expect(l.slots[1]!.x).toBeGreaterThan(l.slots[0]!.x + l.slots[0]!.w);
    const mid = (l.slots[0]!.x + l.slots[2]!.x + l.slots[2]!.w) / 2;
    expect(mid).toBeCloseTo(VIEW.width / 2);
    expect(l.columns[1]!.x).toBeGreaterThan(l.columns[0]!.x + l.columns[0]!.w);
  });

  it('maps cells to rects and hit-tests rects', () => {
    const r = cellRect(l, 8, 9); // x=1, y=1
    expect(r).toEqual({ x: l.canvas.x + l.cell, y: l.canvas.y + l.cell, w: l.cell, h: l.cell });
    expect(contains(r, { x: r.x + 1, y: r.y + 1 })).toBe(true);
    expect(contains(r, { x: r.x - 1, y: r.y })).toBe(false);
  });

  it('keeps big levels within the board', () => {
    const big = computeLayout(12, 12, 4, 4);
    expect(big.belt.w).toBeLessThanOrEqual(VIEW.width);
    expect(big.belt.y + big.belt.h).toBeLessThan(big.tableY);
    expect(big.columns[0]!.x).toBeGreaterThanOrEqual(0);
  });
});

describe('placeTipCard (#177)', () => {
  // 360×640 in logical pixels: belt bottom 750, screen 1280, 8px gap → 514 of room under the belt.
  it('docks a card that fits just below the belt, unscaled', () => {
    expect(placeTipCard(750, 1280, 514, 8)).toEqual({ top: 758, scale: 1 });
    expect(placeTipCard(750, 1599, 570, 8)).toEqual({ top: 758, scale: 1 });
  });

  it('shrinks a slightly too tall card so it still sits below the belt', () => {
    const p = placeTipCard(750, 1280, 570, 8);
    expect(p.top).toBe(758);
    expect(p.scale).toBeCloseTo(514 / 570);
    expect(p.top + 570 * p.scale).toBeCloseTo(1272);
  });

  it('stops shrinking at minScale and rises only as far as it must', () => {
    const p = placeTipCard(750, 1280, 800, 8, 0.85);
    expect(p.scale).toBe(0.85);
    expect(p.top).toBeCloseTo(1272 - 800 * 0.85);
    expect(p.top).toBeLessThan(758);
  });

  it('never goes above the top of the screen', () => {
    expect(placeTipCard(750, 1280, 2000, 8, 0.85)).toEqual({ top: 8, scale: 0.85 });
  });
});

describe('tipMinTouch (#286)', () => {
  it('is the 44 CSS px target in logical units on a 360 px wide phone', () => {
    expect(MIN_TOUCH).toBe(88);
    expect(MIN_TOUCH * (360 / VIEW.width)).toBe(MIN_TOUCH_PX);
  });

  it('keeps an unscaled card at the plain minimum', () => {
    expect(tipMinTouch(1)).toBe(MIN_TOUCH);
  });

  it('never goes below the minimum, even for a scale above 1', () => {
    expect(tipMinTouch(1.2)).toBe(MIN_TOUCH);
  });

  // Level 422 on a 360x640 phone: belt bottom 745, the "Why it came back" card about 650 tall, shrunk to 0.8.
  it('grows inside a shrunk card so the drawn target is still 44 CSS px', () => {
    const { scale } = placeTipCard(745, 1280, 650, 8);
    expect(scale).toBe(0.8);
    const touch = tipMinTouch(scale);
    expect(touch).toBeCloseTo(110);
    expect(touch * scale).toBeCloseTo(MIN_TOUCH);
    // The 88-unit zone the button had before (#286) is 35 CSS px once shrunk: below the minimum.
    expect(MIN_TOUCH * scale * (360 / VIEW.width)).toBeLessThan(MIN_TOUCH_PX);
  });

  it('scales with any custom minimum', () => {
    expect(tipMinTouch(0.5, 40)).toBe(80);
  });
});

describe('tipOkBand (#286)', () => {
  it('runs from pad above the end of the text to the foot of the card', () => {
    // A card whose text ends at 500: then pad, the 80-high button, pad → 628 high.
    expect(tipOkBand(500, 628, 24)).toEqual({ y: 476, h: 152 });
  });

  it('holds the whole button and a little of the last text line', () => {
    const band = tipOkBand(500, 628, 24);
    const okY = 628 - 24 - 40;
    expect(band.y).toBeLessThan(okY - 40);
    expect(band.y + band.h).toBe(628);
  });

  it('stays inside the card', () => {
    expect(tipOkBand(10, 100, 24)).toEqual({ y: 0, h: 100 });
    expect(tipOkBand(200, 100, 24)).toEqual({ y: 100, h: 0 });
  });
});

describe('hand of the guide and of the hint (#310)', () => {
  const HAND = 62;

  it.each([[2, 1280], [4, 1280], [5, 1280], [5, 1420], [3, 1599]])('touches the front tin and leaves its number and the next bucket free: %i columns, %i high', (columns, height) => {
    const l = computeLayout(16, 16, 4, columns, height);
    l.columns.forEach((c) => {
      const centre = { x: c.x + c.w / 2, y: l.queueY[0]! };
      const r = l.tins.front / 2;
      const at = handSpot(centre, r, HAND);
      expect(Math.hypot(at.x - centre.x, at.y - centre.y)).toBeCloseTo(r + 6);
      expect(at.y).toBeGreaterThan(centre.y);
      // The fingertip is already beside the queued bucket, not over it.
      expect(Math.abs(at.x - centre.x)).toBeGreaterThanOrEqual(l.tins.queued / 2);
      expect(at.x + (at.side > 0 ? HAND : 0)).toBeLessThanOrEqual(VIEW.width);
      expect(at.x - (at.side < 0 ? HAND : 0)).toBeGreaterThanOrEqual(0);
    });
  });

  it('comes from the left only when the right has no room', () => {
    expect(handSpot({ x: 100, y: 0 }, 50, HAND).side).toBe(1);
    expect(handSpot({ x: 660, y: 0 }, 50, HAND)).toMatchObject({ side: -1 });
    expect(handSpot({ x: 660, y: 0 }, 50, HAND).x).toBeLessThan(660);
  });
});

describe('rows of buckets on a tall screen (#310)', () => {
  it.each([1420, 1500, 1600, 1700])('keeps a clear gap between the rows: %i high', (height) => {
    const l = computeLayout(16, 16, 4, 4, height);
    const sizes = [l.tins.front, l.tins.queued, l.tins.queued];
    l.queueY.slice(1).forEach((y, k) => expect(y - l.queueY[k]! - (sizes[k]! + sizes[k + 1]!) / 2).toBeGreaterThanOrEqual(14));
  });
});

describe('still parts painted once (#310)', () => {
  const area = (r: { w: number; h: number }) => r.w * r.h;
  const outer = { x: 0, y: 0, w: 100, h: 80 };

  it('covers everything but the hole, with no overlap', () => {
    const hole = { x: 20, y: 10, w: 50, h: 40 };
    const parts = around(outer, hole);
    expect(parts.reduce((n, r) => n + area(r), 0)).toBe(area(outer) - area(hole));
    parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      expect(w > 0 && h > 0).toBe(false);
    }));
  });

  it('cuts a shape to a rectangle', () => {
    const triangle = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 100 }];
    expect(clipTo(triangle, { x: -10, y: -10, w: 200, h: 200 })).toEqual(triangle);
    expect(clipTo(triangle, { x: 200, y: 200, w: 10, h: 10 })).toEqual([]);
    const corner = clipTo(triangle, { x: 0, y: 0, w: 60, h: 60 });
    expect(corner).toHaveLength(5);
    expect(corner).toContainEqual({ x: 60, y: 40 });
    expect(corner).toContainEqual({ x: 40, y: 60 });
  });

  it.each([1280, 1420, 1600])('leaves the wall whole around the frame: %i high', (height) => {
    const l = computeLayout(16, 16, 4, 4, height);
    for (const r of around({ x: 0, y: 0, w: VIEW.width, h: l.tableY }, l.frame)) {
      expect(r.w).toBeGreaterThan(0);
      expect(r.h).toBeGreaterThan(0);
    }
  });
});
