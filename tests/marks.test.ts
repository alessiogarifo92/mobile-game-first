import { describe, expect, it } from 'vitest';
import { MAX_TABS, beltLoadMarks, dashSegments, dropLabelY, dropOutline, keyThreads, marchOffset, pulseAlpha, quadCurve, queueTabs, threadPath } from '../src/core/marks';
import { applyHit, createBoard } from '../src/core/rules';
import { BLUE, RED, level } from './helpers';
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

describe('keyThreads (#288)', () => {
  it('ties every closed padlock to the nearest key still pending, the lower cell on a tie', () => {
    // Keys at 0 and 4; the padlock at 2 is 2 from each (tie: the lower cell), the one at 5 is next to the key at 4.
    const l = level(['RRBRRB'], [[[RED, 4]], [[BLUE, 2]]], { overlay: ['k.l.kl'] });
    expect(keyThreads(l, createBoard(l))).toEqual([{ key: 0, lock: 2 }, { key: 4, lock: 5 }]);
  });

  it('a done key no longer pulls threads, and none are left once the padlocks open', () => {
    const l = level(['RRB'], [[[RED, 2]], [[BLUE, 1]]], { overlay: ['k.l'] });
    const b = createBoard(l);
    expect(keyThreads(l, b)).toEqual([{ key: 0, lock: 2 }]);
    applyHit(l, b, 0, RED);
    expect(b.locked[2]).toBe(false);
    expect(keyThreads(l, b)).toEqual([]);
  });

  it('nothing on a level with no keys', () => {
    const l = level(['RB'], [[[RED, 1]], [[BLUE, 1]]]);
    expect(keyThreads(l, createBoard(l))).toEqual([]);
  });

  it('measures distance on the grid, not along the row', () => {
    // 3 wide: key at 0 (0,0) and at 5 (2,1); the padlock at 4 (1,1) is 1 from the key at 5, about 1.4 from the key at 0.
    const l = level(['RRB', 'RBR'], [[[RED, 4]], [[BLUE, 2]]], { overlay: ['k..', '.lk'] });
    expect(keyThreads(l, createBoard(l))).toEqual([{ key: 5, lock: 4 }]);
  });
});

describe('queueTabs (#288)', () => {
  it('one tab per hidden bucket, none when nothing hides', () => {
    expect(queueTabs(0)).toEqual([]);
    expect(queueTabs(-3)).toEqual([]);
    expect(queueTabs(1)).toEqual([{ x: -36, y: 0, w: 72, h: 8 }]);
    for (let n = 1; n <= MAX_TABS; n++) expect(queueTabs(n)).toHaveLength(n);
    expect(queueTabs(20)).toHaveLength(MAX_TABS);
    expect(queueTabs(2.7)).toHaveLength(2);
  });

  it('up to four stack in one column, centred and never overlapping', () => {
    const tabs = queueTabs(4);
    expect(tabs.map((t) => t.y)).toEqual([0, 12, 24, 36]);
    for (const t of tabs) expect(t.x + t.w / 2).toBe(0);
  });

  it('from five on, two stacks side by side, the left one taller, both inside the width and never more than 4 rows', () => {
    for (let n = 5; n <= MAX_TABS; n++) {
      const tabs = queueTabs(n);
      const left = tabs.filter((t) => t.x < 0);
      const right = tabs.filter((t) => t.x > 0);
      expect(left).toHaveLength(Math.ceil(n / 2));
      expect(right).toHaveLength(Math.floor(n / 2));
      for (const t of tabs) {
        expect(t.x).toBeGreaterThanOrEqual(-36);
        expect(t.x + t.w).toBeLessThanOrEqual(36);
        expect(t.y).toBeLessThanOrEqual(36);
      }
      // The two stacks keep a gap between them.
      expect(right[0]!.x - (left[0]!.x + left[0]!.w)).toBe(8);
    }
  });
});

describe('beltLoadMarks (#288)', () => {
  it('a belt strip, then one place per bucket the belt holds, the taken ones first', () => {
    const m = beltLoadMarks(10, 100, 1, 2);
    expect(m.belt).toEqual({ x: 10, y: 91, w: 52, h: 18 });
    expect(m.places).toEqual([
      { x: 74, y: 85, w: 30, h: 30, taken: true },
      { x: 112, y: 85, w: 30, h: 30, taken: false },
    ]);
    expect(m.right).toBe(142);
  });

  it('clamps the load to the capacity and never goes negative', () => {
    expect(beltLoadMarks(0, 0, 9, 3).places.every((p) => p.taken)).toBe(true);
    expect(beltLoadMarks(0, 0, -1, 3).places.some((p) => p.taken)).toBe(false);
  });

  it('with no capacity, only the strip', () => {
    const m = beltLoadMarks(0, 0, 0, 0);
    expect(m.places).toEqual([]);
    expect(m.right).toBe(52);
  });

  it('places never overlap and the largest belt of the levels (5) ends well before the middle of the screen', () => {
    const m = beltLoadMarks(24, 0, 2, 5);
    m.places.slice(1).forEach((p, i) => expect(p.x).toBeGreaterThan(m.places[i]!.x + m.places[i]!.w));
    expect(m.right).toBeLessThan(300);
  });
});
