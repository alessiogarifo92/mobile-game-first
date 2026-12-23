import { describe, expect, it } from 'vitest';
import { END_MOTION, REDUCED_MOTION_QUERY, cubicBezier, prefersReducedMotion } from '../src/core/motion';
import { PANEL_ARM_MS } from '../src/core/panelInput';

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

describe('cubicBezier (#311)', () => {
  it('starts at 0, ends at 1 and clamps what lies outside', () => {
    for (const ease of [END_MOTION.jamEase, END_MOTION.cardEase]) {
      expect([ease(-1), ease(0), ease(1), ease(2)]).toEqual([0, 0, 1, 1]);
    }
  });

  it('is the identity for a straight line, and CSS "ease" at its known midpoint', () => {
    const line = cubicBezier(0.25, 0.25, 0.75, 0.75);
    for (const p of [0.1, 0.5, 0.9]) expect(line(p)).toBeCloseTo(p, 4);
    expect(cubicBezier(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.8024, 3);
  });

  it('gives the end screens curves that start fast and never go back or past the end', () => {
    for (const ease of [END_MOTION.jamEase, END_MOTION.cardEase]) {
      expect(ease(0.3)).toBeGreaterThan(0.6);
      let last = 0;
      for (let p = 0; p <= 1; p += 0.02) {
        expect(ease(p)).toBeGreaterThanOrEqual(last);
        expect(ease(p)).toBeLessThanOrEqual(1);
        last = ease(p);
      }
    }
  });

  it('settles the panel, and the name card, about when their buttons start to answer', () => {
    expect(END_MOTION.jamMs).toBeLessThan(PANEL_ARM_MS);
    expect(END_MOTION.lampMs / 2 + END_MOTION.cardMs).toBeLessThan(PANEL_ARM_MS);
    expect(END_MOTION.reducedMs).toBeLessThan(PANEL_ARM_MS);
  });
});
