import type { Point } from './brownPixel';
import type { Level } from './level';
import { cellDone, type Board } from './rules';

/**
 * Geometry of the signs drawn on the board instead of words (#293, #288, direction B of the symbols canvas): the paint
 * drop that tells how much paint a bucket would bring back, the dashed outlines that show where something will go, and
 * the thread from a key to its padlocks. Pure, in the game's logical units, so the shapes are unit-tested like the ice
 * and the tunnel; the scene only fills and strokes the points.
 */

/**
 * Outline of a paint drop `h` tall centred on (cx, cy): a point at the top and a round belly, `w = 0.8 h` wide. The
 * belly is a circle of radius 0.4 h whose centre sits at 0.6 h from the tip; the sides are tangents from the tip to it.
 * Points run clockwise from the tip; the first is not repeated at the end.
 */
export function dropOutline(cx: number, cy: number, h: number, steps = 20): Point[] {
  if (!(h > 0)) return [];
  const r = 0.4 * h;
  const top = cy - h / 2;
  const centre = top + 0.6 * h;
  // The sides touch the belly where the radius makes a right angle with the line from the tip: at ±acos(r/d) from the
  // upward direction (-π/2, screen y grows down). The belly runs clockwise from the right touch point to the left one.
  const d = centre - top;
  const a = Math.acos(r / d);
  const start = -Math.PI / 2 + a;
  const end = (3 * Math.PI) / 2 - a;
  const pts: Point[] = [[cx, top]];
  const n = Math.max(4, Math.floor(steps));
  for (let i = 0; i <= n; i++) {
    const t = start + ((end - start) * i) / n;
    pts.push([cx + r * Math.cos(t), centre + r * Math.sin(t)]);
  }
  return pts;
}

/** Where the number goes inside a drop of height `h` centred on (cx, cy): the middle of its round belly. */
export function dropLabelY(cy: number, h: number): number {
  return cy - h / 2 + 0.6 * h;
}

/** A circle as a closed outline of `steps` points, clockwise from the top (the dashed place of a tin on the belt, #309). */
export function circlePoints(cx: number, cy: number, r: number, steps = 32): Point[] {
  const n = Math.max(3, Math.floor(steps));
  return Array.from({ length: n }, (_, i): Point => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

/** Points along the quadratic Bézier a → c → b, both ends included. */
export function quadCurve(a: Point, c: Point, b: Point, steps = 24): Point[] {
  const n = Math.max(1, Math.floor(steps));
  const pts: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return pts;
}

/**
 * Cuts a polyline into dashes `dash` long with `gap` between them, starting `offset` along the dash pattern (a moving
 * offset walks the dashes along the line). `closed` joins the last point back to the first. Each dash is a short
 * polyline; together they never leave the path.
 */
export function dashSegments(points: readonly Point[], dash: number, gap: number, offset = 0, closed = false): Point[][] {
  if (points.length < 2 || !(dash > 0) || gap < 0) return [];
  const path = closed ? [...points, points[0]!] : points;
  const period = dash + gap;
  // Position inside the pattern at the start of the path, in [0, period).
  let phase = ((offset % period) + period) % period;
  const out: Point[][] = [];
  const eps = 1e-9;
  let current: Point[] | null = phase < dash ? [path[0]!] : null;
  for (let i = 1; i < path.length; i++) {
    let [x0, y0] = path[i - 1]!;
    const [x1, y1] = path[i]!;
    let len = Math.hypot(x1 - x0, y1 - y0);
    while (len > eps) {
      const inDash = phase < dash - eps;
      const step = Math.min(inDash ? dash - phase : period - phase, len);
      const x = x0 + ((x1 - x0) * step) / len;
      const y = y0 + ((y1 - y0) * step) / len;
      if (inDash) current!.push([x, y]);
      phase += step;
      len -= step;
      x0 = x;
      y0 = y;
      if (inDash && phase >= dash - eps) {
        if (current!.length > 1) out.push(current!);
        current = null;
      }
      if (phase >= period - eps) {
        phase = 0;
        current = [[x, y]];
      }
    }
  }
  if (current && current.length > 1) out.push(current);
  return out;
}

/**
 * The thread from a key to one of its padlocks (#288): a gentle arc between the two pixel centres, bowed to the side so
 * two threads from the same key to two padlocks never lie on top of each other. `bow` is the bend as a share of the
 * distance; the control point is pushed to the left of the key → padlock direction.
 */
export function threadPath(from: Point, to: Point, bow = 0.18, steps = 24): Point[] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const mid: Point = [(from[0] + to[0]) / 2 + dy * bow, (from[1] + to[1]) / 2 - dx * bow];
  return quadCurve(from, mid, to, steps);
}

/**
 * Opacity of a mark that pulses to ask for attention (the last free waiting slot, #293): a slow breath between 0.35 and
 * 1 every `periodMs`. With reduced motion it holds still at full strength, so the sign is still there, only not moving.
 */
export function pulseAlpha(ms: number, reduced: boolean, periodMs = 1100): number {
  if (reduced) return 1;
  const phase = (((ms % periodMs) + periodMs) % periodMs) / periodMs;
  return 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(phase * 2 * Math.PI));
}

/**
 * Offset of the dashes of a thread that slowly walks from the key to its padlock (#288). Still with reduced motion.
 */
export function marchOffset(ms: number, reduced: boolean, speed = 0.02): number {
  return reduced ? 0 : -ms * speed;
}

/**
 * Which key each padlock is tied to by a thread (#288): every padlock still closed gets one thread, from the nearest key
 * not yet done (grid distance, then the lower cell index), since all the keys open all the padlocks together and one
 * thread per padlock says it without a web of lines. Nothing once the keys are done or the padlocks open.
 */
export function keyThreads(level: Level, board: Board): { key: number; lock: number }[] {
  const keys = level.keys.flatMap((k, i) => (k && !cellDone(level, board, i) ? [i] : []));
  if (keys.length === 0) return [];
  const at = (i: number): Point => [i % level.width, Math.floor(i / level.width)];
  const out: { key: number; lock: number }[] = [];
  board.locked.forEach((locked, lock) => {
    if (!locked) return;
    const [lx, ly] = at(lock);
    let best = keys[0]!;
    let bestD = Infinity;
    for (const k of keys) {
      const [kx, ky] = at(k);
      const d = Math.hypot(kx - lx, ky - ly);
      if (d < bestD) {
        best = k;
        bestD = d;
      }
    }
    out.push({ key: best, lock });
  });
  return out;
}

/** Most tabs drawn under a column; the levels never hide more than 7 buckets behind the three shown. */
export const MAX_TABS = 8;

/**
 * Tabs that stand for the buckets hidden under a column (#288, instead of "+N"): one per bucket, counted, not read.
 * Up to 4 in one stack `w` wide; from 5 on, two stacks side by side (left one taller), so 8 fit in four rows under the
 * column. Rects are relative to the top centre of the space under the column; `pitch` is the row step.
 */
export function queueTabs(hidden: number, w = 72, h = 8, pitch = 12, gap = 8): { x: number; y: number; w: number; h: number }[] {
  const n = Math.max(0, Math.min(MAX_TABS, Math.floor(hidden)));
  if (n <= 4) return Array.from({ length: n }, (_, i) => ({ x: -w / 2, y: i * pitch, w, h }));
  const half = (w - gap) / 2;
  const left = Math.ceil(n / 2);
  return Array.from({ length: n }, (_, i) => {
    const col = i < left ? 0 : 1;
    const row = col === 0 ? i : i - left;
    return { x: col === 0 ? -w / 2 : gap / 2, y: row * pitch, w: half, h };
  });
}

/**
 * The belt load as a picture (#288, instead of "BELT 0/2"): a strip of belt, then one bucket outline per place on the
 * belt, solid when taken. Rects start at x and are centred on y; `used` beyond the capacity is clamped.
 */
export function beltLoadMarks(x: number, y: number, used: number, capacity: number, size = 30, gap = 8, beltW = 52): {
  belt: { x: number; y: number; w: number; h: number };
  places: { x: number; y: number; w: number; h: number; taken: boolean }[];
  right: number;
} {
  const belt = { x, y: y - 9, w: beltW, h: 18 };
  const cap = Math.max(0, Math.floor(capacity));
  const taken = Math.max(0, Math.min(cap, Math.floor(used)));
  const x0 = x + beltW + 12;
  const places = Array.from({ length: cap }, (_, i) => ({ x: x0 + i * (size + gap), y: y - size / 2, w: size, h: size, taken: i < taken }));
  const right = cap > 0 ? x0 + cap * (size + gap) - gap : x + beltW;
  return { belt, places, right };
}
