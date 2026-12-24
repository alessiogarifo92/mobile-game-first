import { describe, expect, it } from 'vitest';
import {
  REDUCED_MOTION_QUERY, appearance, cubicBezier, lidFrame, prefersReducedMotion, pressScale, progress, pulseAlpha, refusedScale,
} from '../src/core/motion';
import { PANEL_ARM_MS } from '../src/core/panelInput';
import { THEME } from '../src/game/theme';

const { ease, press, urgent } = THEME.motion;
const curves = Object.entries(ease);

describe('prefersReducedMotion', () => {
  it('follows the media query when there is one', () => {
    expect(prefersReducedMotion({ matches: true })).toBe(true);
    expect(prefersReducedMotion({ matches: false })).toBe(false);
  });

  it('reads a missing matchMedia as no preference', () => {
    expect(prefersReducedMotion(undefined)).toBe(false);
    expect(prefersReducedMotion(null)).toBe(false);
  });

  it('asks for the standard query', () => {
    expect(REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)');
  });
});

describe('cubicBezier (#311, #313)', () => {
  it.each(curves)('%s starts at 0, ends at 1 and clamps what lies outside', (_, curve) => {
    expect([curve(-1), curve(0), curve(1), curve(2)]).toEqual([0, 0, 1, 1]);
  });

  it('is the identity for a straight line, and CSS "ease" at its known midpoint', () => {
    const line = cubicBezier(0.25, 0.25, 0.75, 0.75);
    for (const p of [0.1, 0.5, 0.9]) expect(line(p)).toBeCloseTo(p, 4);
    expect(cubicBezier(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.8024, 3);
  });

  it.each(curves)('%s never goes back or past the end: nothing bounces', (_, curve) => {
    let last = 0;
    for (let p = 0; p <= 1; p += 0.02) {
      expect(curve(p)).toBeGreaterThanOrEqual(last);
      expect(curve(p)).toBeLessThanOrEqual(1);
      last = curve(p);
    }
  });

  it('answers at once on the way out, and leaves and arrives gently in between', () => {
    for (const curve of [ease.out, ease.drawer]) expect(curve(0.3)).toBeGreaterThan(0.6);
    expect(ease.inOut(0.2)).toBeLessThan(0.1);
    expect(ease.inOut(0.8)).toBeGreaterThan(0.9);
  });
});

describe('the approved motion table (#313)', () => {
  it('holds the times the user approved', () => {
    const { slideMs, loopMs, splatMs, ringMs, lidMs, jamMs, lampMs, cardMs, reducedMs } = THEME.motion;
    expect(press).toEqual({ ms: 120, scale: 0.96 });
    expect({ slideMs, loopMs, splatMs, ringMs, lidMs, jamMs, lampMs, cardMs, reducedMs })
      .toEqual({ slideMs: 220, loopMs: 85, splatMs: 110, ringMs: 120, lidMs: 280, jamMs: 260, lampMs: 400, cardMs: 240, reducedMs: 150 });
    expect(urgent).toMatchObject({ times: 2, ms: 300 });
  });

  it('settles the jam panel, and every fade of reduced motion, before the buttons answer', () => {
    expect(THEME.motion.jamMs).toBeLessThan(PANEL_ARM_MS);
    expect(THEME.motion.reducedMs).toBeLessThan(PANEL_ARM_MS);
  });
});

describe('progress', () => {
  it('goes from 0 to 1 and clamps both ends', () => {
    expect([-5, 0, 60, 120, 500].map((ms) => progress(ms, 120))).toEqual([0, 0, 0.5, 1, 1]);
  });

  it('is over at once when it takes no time, or makes no sense', () => {
    for (const ms of [0, -1, NaN]) expect(progress(0, ms)).toBe(1);
  });
});

describe('pressScale and refusedScale (#313)', () => {
  it('shrinks a pressed tin to 96% in 120 ms and holds it there', () => {
    expect(pressScale(0, press, ease.out)).toBe(1);
    expect(pressScale(-16, press, ease.out)).toBe(1);
    expect(pressScale(40, press, ease.out)).toBeLessThan(0.98);
    expect(pressScale(120, press, ease.out)).toBeCloseTo(0.96, 9);
    expect(pressScale(5000, press, ease.out)).toBeCloseTo(0.96, 9);
  });

  it('gives a refused tin its size back', () => {
    expect(refusedScale(0, press, ease.out)).toBe(1);
    expect(refusedScale(120, press, ease.out)).toBeCloseTo(0.96, 9);
    expect(refusedScale(121, press, ease.out)).toBeCloseTo(0.96, 1);
    expect(refusedScale(240, press, ease.out)).toBeCloseTo(1, 9);
    expect(refusedScale(9999, press, ease.out)).toBeCloseTo(1, 9);
  });
});

describe('pulseAlpha (#313)', () => {
  const at = (ms: number, reduced = false) => pulseAlpha(ms, urgent, ease.inOut, reduced);

  it('dims and lights up twice, 300 ms each, then stays lit for good', () => {
    expect([at(0), at(300), at(600)]).toEqual([1, 1, 1]);
    expect(at(150)).toBeCloseTo(urgent.low, 9);
    expect(at(450)).toBeCloseTo(urgent.low, 9);
    for (const ms of [601, 750, 1050, 60_000]) expect(at(ms)).toBe(1);
  });

  it('never leaves its range', () => {
    for (let ms = -100; ms < 800; ms += 7) {
      expect(at(ms)).toBeGreaterThanOrEqual(urgent.low - 1e-9);
      expect(at(ms)).toBeLessThanOrEqual(1);
    }
  });

  it('is simply lit with reduced motion', () => {
    for (const ms of [0, 150, 450, 9999]) expect(at(ms, true)).toBe(1);
  });
});

describe('lidFrame (#313)', () => {
  const at = (ms: number, reduced = false) => lidFrame(ms, 280, ease.inOut, reduced);

  it('narrows the covered tin edge-on, then opens it on its colour in 280 ms', () => {
    expect(at(0)).toEqual({ covered: true, squash: 1 });
    expect(at(-16)).toEqual({ covered: true, squash: 1 });
    expect(at(130).covered).toBe(true);
    expect(at(134).squash).toBeLessThan(0.2);
    expect(at(150).covered).toBe(false);
    expect(at(280)).toEqual({ covered: false, squash: 1 });
    expect(at(9999)).toEqual({ covered: false, squash: 1 });
  });

  it('just shows the colour with reduced motion', () => {
    for (const ms of [0, 100, 9999]) expect(at(ms, true)).toEqual({ covered: false, squash: 1 });
  });
});

describe('appearance (#313)', () => {
  it('starts when the sign appears and keeps that start while it stays', () => {
    const first = appearance(null, 'slot 3', 100, 1000);
    expect(first).toEqual({ key: 'slot 3', at: 100, seen: 100 });
    expect(appearance(first, 'slot 3', 900, 1000)).toEqual({ key: 'slot 3', at: 100, seen: 900 });
  });

  it('does not start again when the sign wavers for a moment', () => {
    let a = appearance(null, 'full', 100, 1000);
    a = appearance(a, null, 200, 1000);
    expect(appearance(a, 'full', 285, 1000)!.at).toBe(100);
  });

  it('starts again for another sign, or for the same one after a real absence', () => {
    const a = appearance(null, 'slot 3', 100, 1000);
    expect(appearance(a, 'full', 200, 1000)!.at).toBe(200);
    expect(appearance(a, 'slot 3', 1101, 1000)!.at).toBe(1101);
  });

  it('is nothing until something shows', () => {
    expect(appearance(null, null, 50, 1000)).toBeNull();
  });
});
