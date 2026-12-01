import { describe, expect, it } from 'vitest';
import { dashSegments, dropLabelY, dropOutline, marchOffset, pulseAlpha, quadCurve, threadPath } from '../src/core/marks';
import type { Point } from '../src/core/brownPixel';

const length = (pts: readonly Point[]) => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]), 0);

describe('dropOutline (#293)', () => {
  it('starts at the tip and stays inside an h tall, 0.8 h wide box centred on the point', () => {
    const pts = dropOutline(100, 200, 50);
    expect(pts[0]).toEqual([100, 175]);
    for (const [x, y] of pts) {
      expect(Math.abs(x - 100)).toBeLessThanOrEqual(20 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(175 - 1e-9);
      expect(y).toBeLessThanOrEqual(225 + 1e-9);
    }
    // The belly reaches the bottom edge and both sides.
    expect(Math.max(...pts.map((p) => p[1]))).toBeCloseTo(225, 1);
    expect(Math.max(...pts.map((p) => p[0]))).toBeCloseTo(120, 1);
    expect(Math.min(...pts.map((p) => p[0]))).toBeCloseTo(80, 1);
  });

  it('is symmetric left to right', () => {
    const pts = dropOutline(0, 0, 40, 16);
    const xs = pts.slice(1).map((p) => p[0]);
    expect(xs[0]! + xs[xs.length - 1]!).toBeCloseTo(0, 9);
  });

  it('the sides are tangent to the belly: no point of the outline lies inside the triangle tip/touch points', () => {
    const pts = dropOutline(0, 0, 100, 40);
    // Every belly point is at radius 0.4 h from the belly centre.
    for (const [x, y] of pts.slice(1)) expect(Math.hypot(x, y - 10)).toBeCloseTo(40, 6);
  });

  it('is empty for a zero or negative height, and never has fewer than 4 belly steps', () => {
    expect(dropOutline(0, 0, 0)).toEqual([]);
    expect(dropOutline(0, 0, -5)).toEqual([]);
    expect(dropOutline(0, 0, 10, 1)).toHaveLength(6);
  });

  it('puts the number in the belly, below the middle', () => {
    expect(dropLabelY(200, 50)).toBe(205);
  });
});

describe('quadCurve and threadPath (#288)', () => {
  it('runs from the first point to the last', () => {
    const pts = quadCurve([0, 0], [5, 10], [10, 0], 10);
    expect(pts).toHaveLength(11);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[10]).toEqual([10, 0]);
    expect(pts[5]![1]).toBeCloseTo(5, 9);
  });

  it('a thread bends to one side, more with a larger bow, and two threads from one key part ways', () => {
    const straight = threadPath([0, 0], [100, 0], 0, 10);
    expect(straight.every((p) => p[1] === 0 || Math.abs(p[1]) < 1e-9)).toBe(true);
    const bent = threadPath([0, 0], [100, 0], 0.2, 10);
    expect(bent[5]![1]).toBeCloseTo(-10, 6);
    const other = threadPath([0, 0], [0, 100], 0.2, 10);
    expect(other[5]![0]).toBeCloseTo(10, 6);
  });

  it('one step still joins both ends', () => {
    expect(quadCurve([0, 0], [1, 1], [2, 0], 0)).toEqual([[0, 0], [2, 0]]);
  });
});

describe('dashSegments', () => {
  it('cuts a straight line into dashes with gaps, covering dash/(dash+gap) of it', () => {
    const segs = dashSegments([[0, 0], [100, 0]], 10, 10);
    expect(segs).toHaveLength(5);
    expect(segs[0]![0]).toEqual([0, 0]);
    expect(segs[0]![segs[0]!.length - 1]![0]).toBeCloseTo(10, 9);
    expect(segs[1]![0]![0]).toBeCloseTo(20, 9);
    expect(segs.reduce((s, d) => s + length(d), 0)).toBeCloseTo(50, 9);
  });

  it('follows corners: a dash can bend round a vertex', () => {
    const segs = dashSegments([[0, 0], [5, 0], [5, 5]], 8, 100);
    expect(segs).toHaveLength(1);
    expect(segs[0]).toEqual([[0, 0], [5, 0], [5, 3]]);
  });

  it('an offset shifts the pattern, and a full period offset changes nothing', () => {
    const base = dashSegments([[0, 0], [40, 0]], 10, 10);
    expect(dashSegments([[0, 0], [40, 0]], 10, 10, 20)).toEqual(base);
    const shifted = dashSegments([[0, 0], [40, 0]], 10, 10, 15);
    // 15 into the pattern is inside the gap: the first dash starts at x = 5.
    expect(shifted[0]![0]![0]).toBeCloseTo(5, 9);
    const negative = dashSegments([[0, 0], [40, 0]], 10, 10, -5);
    expect(negative[0]![0]![0]).toBeCloseTo(5, 9);
  });

  it('closes a shape when asked', () => {
    const square: Point[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
    const open = dashSegments(square, 5, 5).reduce((s, d) => s + length(d), 0);
    const closed = dashSegments(square, 5, 5, 0, true).reduce((s, d) => s + length(d), 0);
    expect(open).toBeCloseTo(15, 9);
    expect(closed).toBeCloseTo(20, 9);
  });

  it('a zero gap gives one solid run of joined dashes', () => {
    const segs = dashSegments([[0, 0], [30, 0]], 10, 0);
    expect(segs.reduce((s, d) => s + length(d), 0)).toBeCloseTo(30, 9);
  });

  it('nothing for a path of one point, a zero dash or a negative gap', () => {
    expect(dashSegments([[0, 0]], 5, 5)).toEqual([]);
    expect(dashSegments([[0, 0], [10, 0]], 0, 5)).toEqual([]);
    expect(dashSegments([[0, 0], [10, 0]], 5, -1)).toEqual([]);
  });

  it('skips repeated points', () => {
    const segs = dashSegments([[0, 0], [0, 0], [10, 0]], 4, 2);
    expect(segs.reduce((s, d) => s + length(d), 0)).toBeCloseTo(8, 9);
  });
});

describe('pulseAlpha and marchOffset (reduced motion)', () => {
  it('breathes between 0.35 and 1 once per period', () => {
    expect(pulseAlpha(0, false)).toBeCloseTo(1, 9);
    expect(pulseAlpha(550, false)).toBeCloseTo(0.35, 9);
    expect(pulseAlpha(1100, false)).toBeCloseTo(1, 9);
    expect(pulseAlpha(-550, false)).toBeCloseTo(0.35, 9);
    for (let ms = 0; ms < 2200; ms += 37) {
      const a = pulseAlpha(ms, false);
      expect(a).toBeGreaterThanOrEqual(0.35 - 1e-9);
      expect(a).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('holds still at full strength with reduced motion', () => {
    expect(pulseAlpha(550, true)).toBe(1);
    expect(pulseAlpha(123456, true)).toBe(1);
    expect(marchOffset(1000, true)).toBe(0);
  });

  it('walks the dashes forward over time otherwise', () => {
    expect(marchOffset(0, false)).toBeCloseTo(0, 9);
    expect(marchOffset(1000, false)).toBe(-20);
  });
});
