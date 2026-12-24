import { describe, expect, it } from 'vitest';
import { setFrameSpeed, type FrameWindow } from '../e2e/frameClock';

/** A window whose frames are fired by hand: `frame(t)` runs what was requested, as the browser does at time `t`. */
function fakeWindow() {
  let queue: ((time: number) => void)[] = [];
  const w: FrameWindow = { requestAnimationFrame: (callback) => queue.push(callback) };
  const frame = (time: number) => {
    const now = queue;
    queue = [];
    for (const callback of now) callback(time);
  };
  /** Requests a frame, fires it at `time` and returns the time the callback got. */
  const at = (time: number) => {
    let got = NaN;
    w.requestAnimationFrame((t) => { got = t; });
    frame(time);
    return got;
  };
  return { w, frame, at };
}

describe('setFrameSpeed', () => {
  it('starts from the real time, then runs `speed` times faster', () => {
    const { w, at } = fakeWindow();
    setFrameSpeed(8, w);
    expect(at(1000)).toBe(1000);
    expect(at(1016)).toBe(1000 + 16 * 8);
    expect(at(1026)).toBe(1000 + 26 * 8);
  });

  it('goes on at real speed after a fast stretch, without going back', () => {
    const { w, at } = fakeWindow();
    setFrameSpeed(8, w);
    at(0);
    expect(at(10)).toBe(80);
    setFrameSpeed(1, w);
    expect(at(20)).toBe(90);
    expect(at(520)).toBe(590);
  });

  it('never moves more than two belt ticks in a frame, unless the frame itself took longer', () => {
    const { w, at } = fakeWindow();
    setFrameSpeed(8, w);
    at(0);
    expect(at(50)).toBe(170);
    expect(at(350)).toBe(470);
  });

  it('gives the same time to every callback of a frame', () => {
    const { w, frame } = fakeWindow();
    setFrameSpeed(8, w);
    const got: number[] = [];
    w.requestAnimationFrame((t) => got.push(t));
    frame(0);
    w.requestAnimationFrame((t) => got.push(t));
    w.requestAnimationFrame((t) => got.push(t));
    frame(10);
    expect(got).toEqual([0, 80, 80]);
  });

  it('wraps the window once, however many times the speed changes', () => {
    const { w } = fakeWindow();
    setFrameSpeed(8, w);
    const wrapped = w.requestAnimationFrame;
    setFrameSpeed(1, w);
    setFrameSpeed(8, w);
    expect(w.requestAnimationFrame).toBe(wrapped);
  });

  it('ignores a frame time that goes back', () => {
    const { w, at } = fakeWindow();
    setFrameSpeed(8, w);
    at(100);
    expect(at(90)).toBe(100);
    expect(at(110)).toBe(180);
  });
});
