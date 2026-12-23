import { pressScale, progress, type Ease } from './motion';

/**
 * How the tins travel between the table and the frame (#313). The game moves a tin from one place to the next in one step
 * and knows nothing of this: here each tin drawn is remembered, and when its place changes it slides from where it was last
 * seen to where it is now. The goal may be moving (a tin on the frame rides on), so the slide closes on it, never past it.
 * Pure, so the way is unit-tested; the scene asks where to draw.
 */

/** Where a tin stands. Moving up inside its column is not a journey: `column` is one place. */
export type TinZone = 'column' | 'belt' | 'slot' | 'stuck';

export interface TinPlace {
  x: number;
  y: number;
  size: number;
}

export interface TinTimes {
  slideMs: number;
  slideEase: Ease;
  /** The squeeze of a tapped tin, at the start of its way to the frame. */
  press: { ms: number; scale: number };
  /** How long the paint ring takes to follow a shot. */
  ringMs: number;
  outEase: Ease;
}

interface Seen extends TinPlace {
  zone: TinZone;
  slide: { from: TinPlace; at: number } | null;
  ring: { from: number; to: number; at: number } | null;
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export class TinMotion {
  private readonly tins = new Map<number, Seen>();

  constructor(private readonly times: TinTimes, private readonly reduced: boolean) {}

  /** Where to draw tin `id`, whose place is `goal` in `zone`; `moving` while it slides. A tin never seen before is just there. */
  place(id: number, zone: TinZone, goal: TinPlace, now: number): TinPlace & { moving: boolean } {
    let tin = this.tins.get(id);
    if (!tin) {
      tin = { ...goal, zone, slide: null, ring: null };
      this.tins.set(id, tin);
    } else if (tin.zone !== zone) {
      tin.slide = this.reduced ? null : { from: { x: tin.x, y: tin.y, size: tin.size }, at: now };
      tin.zone = zone;
    }
    const { slide } = tin;
    if (slide && now - slide.at < this.times.slideMs) {
      const { slideMs, slideEase, press, outEase } = this.times;
      const k = slideEase(progress(now - slide.at, slideMs));
      // Only a launch is a tap on the tin.
      const squeeze = zone === 'belt' ? pressScale(now - slide.at, press, outEase) : 1;
      tin.x = mix(slide.from.x, goal.x, k);
      tin.y = mix(slide.from.y, goal.y, k);
      tin.size = mix(slide.from.size * squeeze, goal.size, k);
      return { x: tin.x, y: tin.y, size: tin.size, moving: true };
    }
    tin.slide = null;
    tin.x = goal.x;
    tin.y = goal.y;
    tin.size = goal.size;
    return { ...goal, moving: false };
  }

  /** The share of the ring to paint: it follows `fraction` in `ringMs`, from where it is now if a new shot comes first. */
  ring(id: number, fraction: number, now: number): number {
    const tin = this.tins.get(id);
    if (!tin || this.reduced) return fraction;
    if (!tin.ring) tin.ring = { from: fraction, to: fraction, at: now };
    const { ring } = tin;
    if (ring.to !== fraction) {
      ring.from = this.ringNow(ring, now);
      ring.to = fraction;
      ring.at = now;
    }
    return this.ringNow(ring, now);
  }

  private ringNow(ring: NonNullable<Seen['ring']>, now: number): number {
    if (ring.from === ring.to) return ring.to;
    return mix(ring.from, ring.to, this.times.outEase(progress(now - ring.at, this.times.ringMs)));
  }

  /** Where a tin is while it slides, or null once it is in its place. */
  slidingAt(id: number): TinPlace | null {
    return this.tins.get(id)?.slide ? this.seen(id) : null;
  }

  /** Where a tin was last drawn, or null if it never was. */
  seen(id: number): TinPlace | null {
    const tin = this.tins.get(id);
    return tin ? { x: tin.x, y: tin.y, size: tin.size } : null;
  }

  /**
   * Where the paint of a tin that shoots comes from while it has not reached the frame yet: from the tin, wherever it is
   * drawn. Null once it rides: then it is the lane.
   */
  onItsWay(id: number): TinPlace | null {
    const tin = this.tins.get(id);
    return tin && (tin.zone !== 'belt' || tin.slide) ? this.seen(id) : null;
  }

  /** How many tins are sliding now (for the tests). */
  moving(): number {
    return [...this.tins.values()].filter((t) => t.slide !== null).length;
  }
}
