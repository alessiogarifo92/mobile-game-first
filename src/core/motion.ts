/**
 * Whether the player asked the system for less motion (`prefers-reduced-motion: reduce`). The scene passes
 * `window.matchMedia?.(...)`; a missing API (old browser, tests) reads as "no preference".
 */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(query?: { matches: boolean } | null): boolean {
  return query?.matches === true;
}

/** Eased progress: 0 to 1 in, 0 to 1 out. The curves and the times of the game are `THEME.motion`. */
export type Ease = (p: number) => number;

/** A CSS-style cubic-bezier curve as a function of progress (0 to 1), for tweens that take a function as their ease. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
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

/** How far a motion of `ms` is after `elapsed` ms, from 0 to 1. One that takes no time is over at once. */
export function progress(elapsed: number, ms: number): number {
  if (!(ms > 0)) return 1;
  return Math.min(1, Math.max(0, elapsed / ms));
}

/** Size of a tin pressed `elapsed` ms ago (#313): down to `scale` in `ms`, and it stays there. */
export function pressScale(elapsed: number, press: { ms: number; scale: number }, ease: Ease): number {
  return 1 - (1 - press.scale) * ease(progress(elapsed, press.ms));
}

/** The same for a tap that was refused: the tin stays where it is, so it comes back to its size in as much time again. */
export function refusedScale(elapsed: number, press: { ms: number; scale: number }, ease: Ease): number {
  if (elapsed <= press.ms) return pressScale(elapsed, press, ease);
  return press.scale + (1 - press.scale) * ease(progress(elapsed - press.ms, press.ms));
}

/**
 * Opacity of a warning that pulses a few times and then stays lit (#313): each pulse dims to `low` and lights up again
 * in `ms`. With reduced motion it is simply lit.
 */
export function pulseAlpha(elapsed: number, pulse: { times: number; ms: number; low: number }, ease: Ease, reduced: boolean): number {
  if (reduced || !(elapsed > 0) || elapsed >= pulse.times * pulse.ms) return 1;
  const phase = (elapsed % pulse.ms) / pulse.ms;
  return 1 - (1 - pulse.low) * ease(1 - Math.abs(2 * phase - 1));
}

/**
 * The lid of a covered tin turning over (#313): the tin narrows edge-on, then opens on its colour. `squash` is its width.
 * With reduced motion the colour just shows.
 */
export function lidFrame(elapsed: number, ms: number, ease: Ease, reduced: boolean): { covered: boolean; squash: number } {
  const p = reduced ? 1 : ease(progress(elapsed, ms));
  return { covered: p < 0.5, squash: Math.abs(Math.cos(p * Math.PI)) };
}

/** When a sign that comes and goes appeared: `key` says which one it is, `seen` when it was last on screen. */
export interface Appearance {
  key: string;
  at: number;
  seen: number;
}

/**
 * Follows a sign that is worked out again at every step (#313), so its pulse starts once when it appears. The same sign back
 * after less than `gap` ms is still the same one: a forecast that wavers for a step must not make it pulse again and again.
 */
export function appearance(last: Appearance | null, key: string | null, now: number, gap: number): Appearance | null {
  if (key === null) return last;
  if (last && last.key === key && now - last.seen <= gap) return { ...last, seen: now };
  return { key, at: now, seen: now };
}
