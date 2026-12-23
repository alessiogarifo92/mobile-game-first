import { describe, expect, it } from 'vitest';
import { TinMotion } from '../src/core/tinMotion';
import { THEME } from '../src/game/theme';

const M = THEME.motion;
const times = { slideMs: M.slideMs, slideEase: M.ease.inOut, press: M.press, ringMs: M.ringMs, outEase: M.ease.out };
const column = { x: 100, y: 1200, size: 120 };
const frame = { x: 60, y: 900, size: 80 };
const slot = { x: 400, y: 1050, size: 90 };

function launched(reduced = false): TinMotion {
  const tins = new TinMotion(times, reduced);
  tins.place(1, 'column', column, 1000);
  tins.place(1, 'belt', frame, 1016);
  return tins;
}

describe('TinMotion.place (#313)', () => {
  it('puts a tin never seen before straight in its place', () => {
    const tins = new TinMotion(times, false);
    expect(tins.place(1, 'belt', frame, 0)).toEqual({ ...frame, moving: false });
    expect(tins.moving()).toBe(0);
  });

  it('slides a launched tin from the table to the frame in 220 ms, and is exactly there at the end', () => {
    const tins = launched();
    expect(tins.seen(1)).toEqual(column);
    const half = tins.place(1, 'belt', frame, 1016 + 110);
    expect(half.moving).toBe(true);
    expect(half.y).toBeGreaterThan(frame.y);
    expect(half.y).toBeLessThan(column.y);
    expect(tins.place(1, 'belt', frame, 1016 + 220)).toEqual({ ...frame, moving: false });
    expect(tins.moving()).toBe(0);
  });

  it('never turns back or goes past the frame: no bounce', () => {
    const tins = launched();
    let last: number = column.y;
    for (let ms = 0; ms <= 260; ms += 10) {
      const { y } = tins.place(1, 'belt', frame, 1016 + ms);
      expect(y).toBeLessThanOrEqual(last);
      expect(y).toBeGreaterThanOrEqual(frame.y);
      last = y;
    }
  });

  it('gives under the finger first: at 50 ms it has hardly left the table, and is smaller', () => {
    const p = launched().place(1, 'belt', frame, 1016 + 50);
    expect(column.y - p.y).toBeLessThan((column.y - frame.y) * 0.05);
    expect(p.size / column.size).toBeLessThan(0.975);
    expect(p.size / column.size).toBeGreaterThan(0.94);
  });

  it('reaches a place that moves on meanwhile', () => {
    const tins = launched();
    for (let ms = 0; ms < 220; ms += 20) tins.place(1, 'belt', { ...frame, y: frame.y - ms }, 1016 + ms);
    expect(tins.place(1, 'belt', { ...frame, y: 680 }, 1016 + 220)).toEqual({ ...frame, y: 680, moving: false });
  });

  it('brings a tin back to the tray without the squeeze of a tap', () => {
    const tins = new TinMotion(times, false);
    tins.place(1, 'belt', frame, 0);
    tins.place(1, 'slot', slot, 10);
    const p = tins.place(1, 'slot', slot, 60);
    expect(p.moving).toBe(true);
    expect(p.size).toBeGreaterThanOrEqual(frame.size);
    expect(tins.place(1, 'slot', slot, 230)).toEqual({ ...slot, moving: false });
  });

  it('a tin tapped on its way back leaves from where it is, not from where it was going', () => {
    const tins = new TinMotion(times, false);
    tins.place(1, 'belt', frame, 0);
    tins.place(1, 'slot', slot, 10);
    const { x, y } = tins.place(1, 'slot', slot, 120);
    const p = tins.place(1, 'belt', frame, 130);
    expect([p.x, p.y]).toEqual([x, y]);
  });

  it('a tin moving up in its column does not slide: the queue stays still', () => {
    const tins = new TinMotion(times, false);
    tins.place(1, 'column', { ...column, y: 1300 }, 0);
    expect(tins.place(1, 'column', column, 16)).toEqual({ ...column, moving: false });
  });

  it('nothing slides with reduced motion', () => {
    const tins = launched(true);
    expect(tins.seen(1)).toEqual(frame);
    expect(tins.moving()).toBe(0);
  });
});

describe('where a tin on its way is', () => {
  it('shoots from itself until it rides the frame, then from its lane', () => {
    const tins = launched();
    expect(tins.onItsWay(1)).toEqual(column);
    expect(tins.slidingAt(1)).toEqual(column);
    tins.place(1, 'belt', frame, 1016 + 220);
    expect(tins.onItsWay(1)).toBeNull();
    expect(tins.slidingAt(1)).toBeNull();
  });

  it('shoots from the table when its first shot comes before it was drawn again', () => {
    const tins = new TinMotion(times, false);
    tins.place(1, 'column', column, 0);
    expect(tins.onItsWay(1)).toEqual(column);
    expect(tins.slidingAt(1)).toBeNull();
  });

  it('knows nothing of a tin it never drew', () => {
    const tins = new TinMotion(times, false);
    expect(tins.seen(9)).toBeNull();
    expect(tins.onItsWay(9)).toBeNull();
    expect(tins.slidingAt(9)).toBeNull();
    expect(tins.ring(9, 0.4, 0)).toBe(0.4);
  });
});

describe('TinMotion.ring (#313)', () => {
  const tin = (reduced = false) => {
    const tins = new TinMotion(times, reduced);
    tins.place(1, 'belt', frame, 0);
    tins.ring(1, 1, 0);
    return tins;
  };

  it('follows a shot in 120 ms, never past it', () => {
    const tins = tin();
    expect(tins.ring(1, 0.5, 100)).toBe(1);
    const mid = tins.ring(1, 0.5, 130);
    expect(mid).toBeLessThan(1);
    expect(mid).toBeGreaterThan(0.5);
    expect(tins.ring(1, 0.5, 220)).toBe(0.5);
    expect(tins.ring(1, 0.5, 9999)).toBe(0.5);
  });

  it('goes on from where it is when the next shot comes first (85 ms)', () => {
    const tins = tin();
    tins.ring(1, 0.8, 0);
    const before = tins.ring(1, 0.8, 85);
    expect(tins.ring(1, 0.6, 85)).toBeCloseTo(before, 9);
    expect(tins.ring(1, 0.6, 205)).toBeCloseTo(0.6, 9);
  });

  it('empties to nothing', () => {
    const tins = tin();
    tins.ring(1, 0, 0);
    expect(tins.ring(1, 0, 120)).toBe(0);
  });

  it('is just the paint left with reduced motion', () => {
    expect(tin(true).ring(1, 0.5, 1)).toBe(0.5);
  });
});
