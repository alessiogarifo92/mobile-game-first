/**
 * Whether the player asked the system for less motion (`prefers-reduced-motion: reduce`). The scene passes
 * `window.matchMedia?.(...)`; a missing API (old browser, tests) reads as "no preference".
 */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(query?: { matches: boolean } | null): boolean {
  return query?.matches === true;
}

/** A CSS-style cubic-bezier curve as a function of progress (0 to 1), for tweens that take a function as their ease. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (p: number) => number {
  const at = (a: number, b: number, s: number) => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s ** 2 * b + s ** 3;
  return (p) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let lo = 0;
    let hi = 1;
    // x grows with s on every valid curve, so halving finds the point; 20 steps are far below a pixel.
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < p) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/** The motion of the win and jam screens (#311): the panel that rises, the lamp that lights, the name card that follows. */
export const END_MOTION = {
  jamMs: 260,
  jamEase: cubicBezier(0.32, 0.72, 0, 1),
  lampMs: 400,
  cardMs: 240,
  cardEase: cubicBezier(0.23, 1, 0.32, 1),
  /** With reduced motion, a fade and nothing else. */
  reducedMs: 150,
} as const;
