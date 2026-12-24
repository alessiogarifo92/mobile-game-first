/**
 * A faster frame clock for the long level tests (#318). The game reads its time only from the timestamps of
 * `requestAnimationFrame` (Phaser's loop), so handing it later timestamps makes the belt go round faster: same taps, same
 * ticks, same rules, less waiting. It lives in the tests: the app has no hook for it.
 */

/** How many times faster than real time the frames run while `play` waits for the belt, if the machine draws enough of them. */
export const FAST = 8;

/** What the page needs: the part of `window` the clock wraps. */
export interface FrameWindow {
  requestAnimationFrame: (callback: (time: number) => void) => number;
  __frameClock?: { speed: number };
}

/**
 * Sets the speed of the page's frame clock, wrapping `requestAnimationFrame` the first time. Runs inside the page, so it
 * uses nothing from outside. The clock never goes back: after a fast stretch it goes on from where it is, at real speed.
 */
export function setFrameSpeed(speed: number, w: FrameWindow = window as unknown as FrameWindow): void {
  if (w.__frameClock) {
    w.__frameClock.speed = speed;
    return;
  }
  // Two belt ticks (85 ms each): no frame skips more of the game than this, and Phaser drops steps over 200 ms.
  const MAX_STEP = 170;
  const clock = { speed };
  w.__frameClock = clock;
  const native = w.requestAnimationFrame.bind(w);
  let real: number | null = null;
  let shown = 0;
  w.requestAnimationFrame = (callback) => native((time) => {
    // Every callback of one frame gets the same time. A slow frame is never made shorter than it was.
    if (real === null) shown = time;
    else if (time > real) shown += Math.max(time - real, Math.min((time - real) * clock.speed, MAX_STEP));
    real = Math.max(real ?? time, time);
    callback(shown);
  });
}
