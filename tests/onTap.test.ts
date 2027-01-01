import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { onTap } from '../src/game/ui';

// Phaser needs a browser to load; onTap only uses its types.
vi.mock('phaser', () => ({ default: {} }));

/** A zone with `onTap` on it, in a scene as wide as the logical screen, and a way to release a pointer over it. */
function tappable() {
  const canvas = {};
  const scene = { game: { canvas, loop: { time: 0 } }, scale: { width: 720, height: 1280 } };
  const handlers: Record<string, (...args: unknown[]) => void> = {};
  const zone = { setInteractive: vi.fn(), on: (event: string, run: (...args: unknown[]) => void) => (handlers[event] = run) };
  const onClick = vi.fn(), stopPropagation = vi.fn();
  onTap(scene as unknown as Phaser.Scene, zone as unknown as Phaser.GameObjects.Zone, onClick);
  const release = (upElement: unknown, dx = 0) => handlers.pointerup!({ x: 100 + dx, y: 100, downX: 100, downY: 100, upElement }, 0, 0, { stopPropagation });
  return { canvas, onClick, stopPropagation, release };
}

describe('tap on a button of the canvas (#324)', () => {
  it('clicks when it is released on the canvas, and the scene does not get it too', () => {
    const { canvas, onClick, stopPropagation, release } = tappable();
    release(canvas);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
  });

  it('does nothing when it is released on a page element above the canvas', () => {
    const { onClick, release } = tappable();
    release({});
    release(null);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('leaves a sideways swipe to the scene', () => {
    const { canvas, onClick, stopPropagation, release } = tappable();
    release(canvas, -150);
    expect(onClick).not.toHaveBeenCalled();
    expect(stopPropagation).not.toHaveBeenCalled();
  });
});
