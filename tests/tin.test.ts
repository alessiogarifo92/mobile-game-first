import { computeLayout } from '../src/core/layout';
import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { SKINS, UNIVERSE_SKINS, type Skin } from '../src/core/album';
import { BLUE, RED, YELLOW } from '../src/core/colors';
import { circlePoints } from '../src/core/marks';
import { continueWithExtraSlot, createGame, launchFromColumn, step } from '../src/core/sim';
import { COMPACT_RADIUS, MIN_NUMBER, around, glossArc, markRings, returnDropSpot, ringArc, ringEdge, ringFraction, tinGeometry, tinLabel } from '../src/core/tin';
import { drawSkin } from '../src/game/skins';
import { PAINT, THEME, contrast } from '../src/game/theme';
import { drawDropOnTin, drawTin, type TinSpec } from '../src/game/tin';
import { level } from './helpers';

const SIZES = [44, 60, 74, 80, 96];
const TAU = 2 * Math.PI;

describe('small tins of the play screen (#310)', () => {
  it('put the sign above the number on the belt, in the queue and in the slots of a short screen, larger than beside it', () => {
    for (const height of [1280, 1420, 1600]) {
      const { tins } = computeLayout(8, 8, 4, 4, height);
      const sizes = [tins.belt, tins.queued, ...(height === 1280 ? [tins.slot] : [])];
      for (const size of sizes) {
        const geo = tinGeometry(size);
        expect(geo.compact).toBe(true);
        expect(tinLabel(geo, 8).sign!.r).toBeGreaterThan((size / 2) * 0.11 * 1.4);
      }
      expect(tinGeometry(tins.front).compact).toBe(false);
    }
  });
});

describe('ringFraction', () => {
  it('is the share of the shots left', () => {
    expect(ringFraction(12, 12)).toBe(1);
    expect(ringFraction(6, 12)).toBe(0.5);
    expect(ringFraction(1, 35)).toBeCloseTo(1 / 35);
  });
  it('is empty without shots, whatever the start', () => {
    for (const start of [undefined, 0, 12]) expect(ringFraction(0, start)).toBe(0);
    expect(ringFraction(-1, 12)).toBe(0);
    expect(ringFraction(NaN, 12)).toBe(0);
  });
  it('counts as full when the start is unknown, senseless or lower than what is left', () => {
    expect(ringFraction(5)).toBe(1);
    expect(ringFraction(5, 0)).toBe(1);
    expect(ringFraction(5, NaN)).toBe(1);
    expect(ringFraction(5, 3)).toBe(1);
  });
});

describe('ringArc', () => {
  const { ring } = tinGeometry(96);
  /** Angle covered by the paint, round ends included. */
  const covered = (fraction: number): number => {
    const a = ringArc(fraction, ring);
    if (a.kind === 'none') return 0;
    if (a.kind === 'full') return TAU;
    return a.kind === 'arc' ? a.to - a.from + ring.w / ring.r : (2 * a.r) / ring.r;
  };
  it('starts at the top, clockwise, and its round ends stay inside the share', () => {
    const a = ringArc(0.5, ring);
    if (a.kind !== 'arc') throw new Error(a.kind);
    const cap = ring.w / 2 / ring.r;
    expect(a.from - cap).toBeCloseTo(-Math.PI / 2);
    expect(a.to + cap).toBeCloseTo(Math.PI / 2);
  });
  it('leaves a gap after the first shot even with the highest ammo', () => {
    expect(ringArc(1, ring)).toEqual({ kind: 'full' });
    expect(covered(34 / 35)).toBeLessThan(TAU - 0.15);
  });
  it('never grows from one shot to the next, and the last shot is still seen', () => {
    for (let n = 35; n > 1; n--) expect(covered((n - 1) / 35)).toBeLessThanOrEqual(covered(n / 35) + 1e-9);
    const last = ringArc(1 / 35, ring);
    expect(last.kind).toBe('dot');
    expect(covered(1 / 35)).toBeGreaterThan(0);
  });
  it('draws nothing for an empty or broken ring', () => {
    expect(ringArc(0, ring)).toEqual({ kind: 'none' });
    expect(ringArc(NaN, ring)).toEqual({ kind: 'none' });
    expect(ringArc(0.5, { r: 0, w: 0 })).toEqual({ kind: 'none' });
  });
  it('the reflection never leaves the paint', () => {
    for (let n = 0; n <= 35; n++) {
      const paint = ringArc(n / 35, ring);
      const gloss = glossArc(paint);
      if (!gloss) continue;
      expect(gloss.to).toBeGreaterThan(gloss.from);
      if (paint.kind === 'arc') {
        expect(gloss.from).toBeGreaterThanOrEqual(paint.from);
        expect(gloss.to).toBeLessThanOrEqual(paint.to);
      }
    }
    expect(glossArc({ kind: 'none' })).toBeNull();
    expect(glossArc(ringArc(1 / 35, ring))).toBeNull();
  });
});

describe('tin geometry', () => {
  it('nests label, ring, inside and rim at every size', () => {
    for (const size of SIZES) {
      const geo = tinGeometry(size);
      expect(geo.compact).toBe(size / 2 < COMPACT_RADIUS);
      expect(geo.label).toBeLessThan(ringEdge(geo));
      expect(geo.label).toBeGreaterThanOrEqual(geo.ring.r - geo.ring.w / 2);
      expect(ringEdge(geo)).toBeLessThan(geo.inner);
      expect(geo.inner).toBeLessThan(geo.r);
    }
    expect(tinGeometry(-5).r).toBe(0);
  });
  it('keeps a two-digit number readable and, with its sign, on the label', () => {
    for (const size of [60, 74, 80, 96]) for (const ammo of [1, 9, 10, 35]) {
      const geo = tinGeometry(size);
      const { number, sign } = tinLabel(geo, ammo);
      expect(number!.size).toBeGreaterThanOrEqual(MIN_NUMBER);
      // Fredoka digits: about 0.55 em wide and 0.7 em tall.
      const half = (String(ammo).length * 0.55 * number!.size) / 2;
      expect(Math.hypot(number!.x + half, number!.y + 0.35 * number!.size)).toBeLessThan(ringEdge(geo));
      expect(number!.x + half).toBeLessThanOrEqual(geo.label);
      expect(Math.hypot(sign!.x, sign!.y) + sign!.r).toBeLessThanOrEqual(geo.label);
      if (!geo.compact) expect(sign!.x + sign!.r).toBeLessThan(number!.x - half + 1.5);
    }
  });
  it('an empty tin shows only its 0, an illustration only the sign', () => {
    const geo = tinGeometry(96);
    expect(tinLabel(geo, 0)).toMatchObject({ sign: null, number: { x: 0, y: 0 } });
    expect(tinLabel(geo)).toMatchObject({ number: null, sign: { x: 0, y: 0 } });
  });
  it('the drop never covers the label', () => {
    for (const size of SIZES) {
      const geo = tinGeometry(size);
      for (const at of [returnDropSpot(geo, 50), returnDropSpot(geo, 50, Math.PI / 9)]) {
        expect(at.x).toBeGreaterThan(0);
        expect(Math.hypot(at.x, at.y + 0.1 * 50) - 0.4 * 50).toBeGreaterThan(geo.label);
      }
    }
  });
  it('the marks go around the tin: two rings for the suggested one, one red for the stuck one', () => {
    expect(markRings('suggested', 48).map((m) => m.tone)).toEqual(['gold', 'ink']);
    expect(markRings('stuck', 48).map((m) => m.tone)).toEqual(['alert']);
    for (const m of [...markRings('suggested', 48), ...markRings('stuck', 48)]) expect(m.r - m.w / 2).toBeGreaterThan(48);
  });
  it('goes round clockwise from the top', () => {
    expect(around(10, 0)[1]).toBeCloseTo(-10);
    expect(around(10, 0.25)[0]).toBeCloseTo(10);
    const pts = circlePoints(5, 6, 10, 8);
    expect(pts).toHaveLength(8);
    for (const [x, y] of pts) expect(Math.hypot(x - 5, y - 6)).toBeCloseTo(10);
    expect(circlePoints(0, 0, 1, 1)).toHaveLength(3);
  });
});

/** Records what is drawn: for each call, the nearest and farthest distance from the tin's centre, and its colour. */
function recorder() {
  const drawn: { near: number; far: number; color: number }[] = [];
  let fill = 0;
  let line = { w: 0, color: 0 };
  const points = (pts: { x: number; y: number }[], w: number, color: number) => {
    const d = pts.map((p) => Math.hypot(p.x, p.y));
    drawn.push({ near: Math.min(...d) - w / 2, far: Math.max(...d) + w / 2, color });
  };
  const g: Record<string, unknown> = {
    fillStyle: (c: number) => { fill = c; },
    lineStyle: (w: number, c: number) => { line = { w, color: c }; },
    fillCircle: (x: number, y: number, r: number) => { const d = Math.hypot(x, y); drawn.push({ near: Math.max(0, d - r), far: d + r, color: fill }); },
    strokeCircle: (x: number, y: number, r: number) => { const d = Math.hypot(x, y); drawn.push({ near: Math.abs(r - d) - line.w / 2, far: d + r + line.w / 2, color: line.color }); },
    fillPoints: (pts: { x: number; y: number }[]) => points(pts, 0, fill),
    strokePoints: (pts: { x: number; y: number }[]) => points(pts, line.w, line.color),
    arc: (_x: number, _y: number, r: number) => { drawn.push({ near: r - line.w / 2, far: r + line.w / 2, color: line.color }); },
  };
  for (const k of ['save', 'restore', 'translateCanvas', 'scaleCanvas', 'beginPath', 'strokePath', 'fillRect', 'strokeRect']) g[k] = () => {};
  return { g: g as unknown as Phaser.GameObjects.Graphics, drawn };
}

describe('bucket styles', () => {
  const all: Skin[] = [...SKINS, ...UNIVERSE_SKINS, ...UNIVERSE_SKINS.flatMap((s) => Array.from({ length: 10 }, (_, i) => `${s}-${i + 1}` as Skin))];
  it('every style stays on the rim: outside the paint ring, inside the tin', () => {
    for (const skin of all) for (const size of SIZES) {
      const { g, drawn } = recorder();
      drawSkin(g, skin, size);
      const geo = tinGeometry(size);
      expect(drawn.length > 0, skin).toBe(skin !== 'classic');
      for (const d of drawn) {
        expect(d.near, `${skin} ${size}`).toBeGreaterThanOrEqual(ringEdge(geo));
        expect(d.far, `${skin} ${size}`).toBeLessThanOrEqual(geo.r + 0.5);
      }
    }
  });
  it('every style looks different', () => {
    const looks = all.map((skin) => {
      const { g, drawn } = recorder();
      drawSkin(g, skin, 96);
      return JSON.stringify(drawn);
    });
    expect(new Set(looks).size).toBe(all.length);
  });
});

describe('drawTin', () => {
  const draw = (spec: Partial<TinSpec>) => {
    const { g, drawn } = recorder();
    const texts = drawTin(g, { x: 0, y: 0, size: 96, color: RED, ammo: 8, start: 12, ...spec });
    return { texts, colors: drawn.map((d) => d.color) };
  };
  it('writes the shots left in ink on the label', () => {
    expect(draw({ ammo: 35, start: 35 }).texts).toMatchObject([{ value: '35', color: THEME.inkCss }]);
    expect(contrast(THEME.paper, THEME.ink)).toBeGreaterThan(7);
  });
  it('an empty tin has no paint left, and a grey 0', () => {
    const { texts, colors } = draw({ ammo: 0 });
    expect(texts).toMatchObject([{ value: '0', x: 0, color: THEME.subCss }]);
    expect(colors).not.toContain(PAINT[RED]);
  });
  it('a covered tin never gives its colour away, but keeps its number', () => {
    for (const color of [RED, YELLOW, BLUE]) {
      const { texts, colors } = draw({ color, covered: true, skin: 'dots' });
      expect(colors).not.toContain(PAINT[color]);
      expect(texts.map((t) => t.value)).toEqual(['8', '?']);
    }
    expect(draw({ covered: true, ammo: undefined }).texts.map((t) => t.value)).toEqual(['?']);
    expect(contrast(THEME.paper, THEME.hidden)).toBeGreaterThan(4.5);
  });
  it('draws the sign that belongs to the colour: ● red, ▲ yellow, ■ blue', () => {
    const signOf = (color: number, covered = false) => {
      const { g } = recorder();
      const shapes: string[] = [];
      let fill = 0;
      const spy = Object.assign(g as unknown as Record<string, unknown>, {
        fillStyle: (c: number) => { fill = c; },
        fillCircle: (x: number, _y: number, r: number) => { if (fill === PAINT[color] && r < 20 && x < 0) shapes.push('●'); },
        fillPoints: () => { if (fill === PAINT[color]) shapes.push('▲'); },
        fillRect: () => { if (fill === PAINT[color]) shapes.push('■'); },
      });
      drawTin(spy as never, { x: 0, y: 0, size: 96, color, ammo: 8, start: 8, covered });
      return shapes;
    };
    expect(signOf(RED)).toEqual(['●']);
    expect(signOf(YELLOW)).toEqual(['▲']);
    expect(signOf(BLUE)).toEqual(['■']);
    expect(signOf(BLUE, true)).toEqual([]);
  });
  it('leaves the texts out while the lid is edge-on', () => {
    expect(draw({ squash: 0.3 }).texts).toEqual([]);
    expect(draw({ squash: 0.9 }).texts).toHaveLength(1);
  });
  it('rings: red only on the one that does not fit, gold only on the suggested one', () => {
    expect(draw({ color: BLUE }).colors).not.toContain(THEME.alert);
    expect(draw({ color: BLUE, mark: 'stuck' }).colors).toContain(THEME.alert);
    expect(draw({ mark: 'suggested' }).colors).toContain(THEME.gold);
  });
  it('the drop is white, never the paint of the tin', () => {
    const { g, drawn } = recorder();
    expect(drawDropOnTin(g, 0, 0, 96, 12)).toMatchObject({ value: '12', color: THEME.inkCss });
    expect(drawn.map((d) => d.color)).toEqual([THEME.paper, THEME.ink]);
  });
});

describe('the starting shots of a bucket', () => {
  it('are kept from the start of the level through the belt, a slot and the extra slot', () => {
    // One red pixel for three buckets: the red one comes back with paint, the blue one finds no place.
    const valid = level(['R'], [[[RED, 1]]], { slots: 1 });
    const g = createGame({ ...valid, columns: [[{ color: BLUE, ammo: 4 }, { color: BLUE, ammo: 2 }, { color: RED, ammo: 3 }]] });
    expect(g.queues[0]!.map((s) => s.start)).toEqual([4, 2, 3]);
    const lap = () => {
      expect(launchFromColumn(g, 0)).toBe(true);
      for (let i = 0; i < 50 && g.belt.length + g.pending.length > 0 && g.status === 'playing'; i++) step(g);
    };
    lap();
    expect(g.slots[0]).toMatchObject({ ammo: 4, start: 4 });
    lap();
    expect(g.status).toBe('jammed');
    expect(g.jammed[0]).toMatchObject({ ammo: 2, start: 2 });
    expect(continueWithExtraSlot(g)).toBe(true);
    expect(g.slots[1]).toMatchObject({ ammo: 2, start: 2 });
    expect(launchFromColumn(g, 0)).toBe(true);
    const red = g.pending[0] ?? g.belt[0]!;
    for (let i = 0; i < 50 && red.ammo === 3; i++) step(g);
    expect(ringFraction(red.ammo, red.start)).toBeCloseTo(2 / 3);
  });
});
