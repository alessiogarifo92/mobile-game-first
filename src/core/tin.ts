import type { Point } from './brownPixel';

/**
 * Geometry of a paint tin seen from above (#309): a steel rim, the paint as a ring around a white label, the number of
 * shots left on the label. Pure, relative to the tin's centre (0, 0) and in the game's logical units, so the shapes are
 * unit-tested; `src/game/tin.ts` only fills and strokes them.
 *
 * Every measure is a share of the outer radius. Two proportions: the `regular` tin of the approved mockup, and a
 * `compact` one for small tins (the belt), whose label is wider so the number keeps a readable size.
 */
export interface TinGeometry {
  /** Outer radius: the edge of the steel rim. */
  r: number;
  compact: boolean;
  /** Radius of the inside of the tin, where the rim ends. */
  inner: number;
  /** Middle line and thickness of the paint ring. */
  ring: { r: number; w: number };
  /** Light reflection on the paint: a thin arc along the ring. */
  gloss: { r: number; w: number };
  /** Radius of the white label. */
  label: number;
}

/** Under this radius a tin takes the compact proportions: every belt tin (84 at most) and the slots of a short screen (#310). */
export const COMPACT_RADIUS = 48;

export function tinGeometry(size: number): TinGeometry {
  const r = Math.max(0, size) / 2;
  const compact = r < COMPACT_RADIUS;
  const [inner, ringR, ringW, glossR, glossW, label] = compact ? [0.89, 0.74, 0.24, 0.8, 0.05, 0.66] : [0.87, 0.66, 0.3, 0.73, 0.07, 0.56];
  return { r, compact, inner: inner! * r, ring: { r: ringR! * r, w: ringW! * r }, gloss: { r: glossR! * r, w: glossW! * r }, label: label! * r };
}

/** Outer edge of the paint ring: nothing of a bucket style may be drawn inside it. */
export function ringEdge(geo: TinGeometry): number {
  return geo.ring.r + geo.ring.w / 2;
}

/**
 * How much of the ring is painted: the shots left out of those the bucket started with. A bucket whose start is not
 * known (or makes no sense) counts as full while it has paint; the result is always between 0 and 1.
 */
export function ringFraction(ammo: number, start?: number): number {
  if (!(ammo > 0)) return 0;
  if (start === undefined || !(start > 0)) return 1;
  return Math.min(1, ammo / start);
}

/** Paint on the ring: all round, an arc (its round ends stay inside the share of the ring it stands for), a last dot, or none. */
export type RingArc = { kind: 'none' } | { kind: 'full' } | { kind: 'arc'; from: number; to: number } | { kind: 'dot'; angle: number; r: number };

const TOP = -Math.PI / 2;

/**
 * The painted part of the ring for a share of it, clockwise from the top. Angles are in radians from the x axis (screen
 * y grows down). The ends are round: the arc gives up half a thickness at each end, so one shot fewer always leaves a
 * visible gap; once the two ends meet, what is left is a dot that keeps shrinking.
 */
export function ringArc(fraction: number, ring: TinGeometry['ring']): RingArc {
  if (!(fraction > 0) || !(ring.r > 0)) return { kind: 'none' };
  if (fraction >= 1) return { kind: 'full' };
  const sweep = fraction * 2 * Math.PI;
  const cap = ring.w / 2 / ring.r;
  if (sweep > 2 * cap) return { kind: 'arc', from: TOP + cap, to: TOP + sweep - cap };
  // Never under 40% of the thickness: the last shot must still be seen.
  return { kind: 'dot', angle: TOP + sweep / 2, r: (ring.w / 2) * Math.max(0.4, sweep / (2 * cap)) };
}

/** The reflection, from about 9° to 43° after the top, cut where the paint ends; null when the paint does not reach it. */
export function glossArc(paint: RingArc): { from: number; to: number } | null {
  const from = TOP + 0.16;
  const to = TOP + 0.75;
  if (paint.kind === 'full') return { from, to };
  if (paint.kind !== 'arc' || paint.to <= from + 0.1) return null;
  return { from: Math.max(from, paint.from), to: Math.min(to, paint.to) };
}

/** Smallest number drawn on a tin: 12 px on a 360 px phone. */
export const MIN_NUMBER = 24;

export interface TinLabel {
  number: { x: number; y: number; size: number } | null;
  /** Colour shape (or the "?" of a covered tin): centre and radius. */
  sign: { x: number; y: number; r: number } | null;
}

/**
 * What the label holds. With a number: the number right of the middle and the sign on its left; on a compact tin the
 * sign goes above the number. An empty tin shows only its 0, in the middle. Without a number (illustrations) the sign
 * alone fills the label.
 */
export function tinLabel(geo: TinGeometry, ammo?: number): TinLabel {
  const { r } = geo;
  if (ammo === undefined) return { number: null, sign: { x: 0, y: 0, r: geo.label * 0.5 } };
  const size = Math.max(MIN_NUMBER, r * 0.6);
  if (ammo <= 0) return { number: { x: 0, y: 0, size }, sign: null };
  if (geo.compact) return { number: { x: 0, y: geo.label * 0.25, size: Math.max(MIN_NUMBER, r * 0.75) }, sign: { x: 0, y: -geo.label * 0.62, r: Math.max(4, geo.label * 0.26) } };
  const two = ammo >= 10;
  return { number: { x: r * 0.13, y: 0, size }, sign: { x: -r * (two ? 0.38 : 0.27), y: 0, r: r * 0.11 } };
}

/** Rings around a tin that must be noticed: gold and ink for the one to launch first, red for the one that does not fit. */
export type TinMark = 'suggested' | 'stuck';

export function markRings(mark: TinMark, r: number): { r: number; w: number; tone: 'gold' | 'ink' | 'alert' }[] {
  if (mark === 'stuck') return [{ r: r * 1.12, w: r * 0.1, tone: 'alert' }];
  return [{ r: r * 1.1, w: r * 0.09, tone: 'gold' }, { r: r * 1.17, w: r * 0.07, tone: 'ink' }];
}

/**
 * Centre of the "will come back" drop, `h` tall, on a tin: up and to the right, as close as it gets with its round belly
 * (radius 0.4 h, centre 0.1 h under the drop's) clear of the label, so it never covers the number.
 * `lift` is how far up it goes, as an angle from the horizontal: less in the waiting slots, which have a title over them.
 */
export function returnDropSpot(geo: TinGeometry, h: number, lift = Math.PI / 4): { x: number; y: number } {
  const d = geo.label + 0.4 * h + 1;
  return { x: d * Math.cos(lift), y: -d * Math.sin(lift) - 0.1 * h };
}

/** A point at `radius` from the centre, `turn` of the way round (0 to 1) clockwise from the top. */
export function around(radius: number, turn: number): Point {
  const a = TOP + turn * 2 * Math.PI;
  return [radius * Math.cos(a), radius * Math.sin(a)];
}
