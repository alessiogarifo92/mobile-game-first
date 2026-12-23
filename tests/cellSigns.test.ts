import { describe, expect, it } from 'vitest';
import { brownWedges } from '../src/core/brownPixel';
import { cellSigns, type CellSign } from '../src/core/cellSigns';
import { BROWN, GREEN, ORANGE, PRIMARIES, PURPLE } from '../src/core/colors';
import { BLUE, RED, YELLOW } from './helpers';

const BOX = [10, 20, 60, 60] as const;
const TARGETS = [RED, YELLOW, BLUE, ORANGE, GREEN, PURPLE, BROWN];

/** Corners of the shape's bounding box. */
function bounds({ glyph: s }: CellSign): { x0: number; y0: number; x1: number; y1: number } {
  if (s.kind === 'circle') return { x0: s.x - s.r, y0: s.y - s.r, x1: s.x + s.r, y1: s.y + s.r };
  if (s.kind === 'square') return { x0: s.x, y0: s.y, x1: s.x + s.size, y1: s.y + s.size };
  const xs = s.points.map(([x]) => x), ys = s.points.map(([, y]) => y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
const middle = (s: CellSign) => {
  const b = bounds(s);
  return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2] as const;
};
const colors = (target: number, paint: number) => cellSigns(target, paint, ...BOX).map((s) => s.color);
const kinds = (target: number, paint: number) => cellSigns(target, paint, ...BOX).map((s) => s.glyph.kind);

describe('cellSigns (#308)', () => {
  it('an unpainted pixel shows one shape per primary it needs', () => {
    expect(TARGETS.map((c) => colors(c, 0))).toEqual([[RED], [YELLOW], [BLUE], [RED, YELLOW], [YELLOW, BLUE], [RED, BLUE], [RED, YELLOW, BLUE]]);
    expect(kinds(BROWN, 0)).toEqual(['circle', 'triangle', 'square']);
  });

  it('yellow and orange never read alike: one triangle always, against two signs and then none', () => {
    expect(kinds(YELLOW, 0)).toEqual(['triangle']);
    expect(kinds(YELLOW, YELLOW)).toEqual(['triangle']);
    expect(kinds(ORANGE, 0)).toEqual(['circle', 'triangle']);
    expect(kinds(ORANGE, ORANGE)).toEqual([]);
  });

  it('every other finished pixel is plain', () => {
    for (const c of TARGETS.filter((t) => t !== YELLOW)) expect(cellSigns(c, c, ...BOX)).toEqual([]);
  });

  it('a half-painted mix keeps only the missing shape, clear of the corner the received colour fills', () => {
    const cases: [number, number, number][] = [[ORANGE, RED, YELLOW], [ORANGE, YELLOW, RED], [GREEN, YELLOW, BLUE], [GREEN, BLUE, YELLOW], [PURPLE, RED, BLUE], [PURPLE, BLUE, RED]];
    for (const [target, paint, missing] of cases) {
      expect(colors(target, paint)).toEqual([missing]);
      const [x, y] = middle(cellSigns(target, paint, ...BOX)[0]!);
      expect(x - 10 + (y - 20)).toBeGreaterThan(60); // below the diagonal
    }
  });

  it('a brown pixel puts each missing shape in the wedge of its colour', () => {
    expect(colors(BROWN, RED)).toEqual([YELLOW, BLUE]);
    expect(colors(BROWN, RED | BLUE)).toEqual([YELLOW]);
    const wedges = brownWedges(...BOX);
    for (const paint of [0, RED, YELLOW, BLUE, RED | YELLOW]) {
      for (const s of cellSigns(BROWN, paint, ...BOX)) expect(inside(middle(s), wedges[s.color])).toBe(true);
    }
  });

  it('shapes stay inside the pixel and never overlap, at any size', () => {
    for (const side of [12, 24, 60]) {
      for (const target of TARGETS) {
        const all = cellSigns(target, 0, 5, 7, side, side).map(bounds);
        for (const b of all) {
          expect(Math.min(b.x0 - 5, b.y0 - 7)).toBeGreaterThan(0);
          expect(Math.max(b.x1 - 5, b.y1 - 7)).toBeLessThan(side);
        }
        all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0).toBe(true)));
      }
    }
  });

  it('a lone shape is centred across the pixel', () => {
    for (const p of PRIMARIES) expect(middle(cellSigns(p, 0, ...BOX)[0]!)[0]).toBeCloseTo(40);
  });

  it('an empty place has no signs', () => {
    expect(cellSigns(0, 0, ...BOX)).toEqual([]);
  });
});

/** Ray casting: whether a point lies inside a polygon. */
function inside([px, py]: readonly [number, number], poly: readonly (readonly [number, number])[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
