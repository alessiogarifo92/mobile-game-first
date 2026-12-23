import { describe, expect, it } from 'vitest';
import { currentLevel, fitHeaderTitle } from '../src/core/mapLayout';

describe('current level', () => {
  it('picks the first unlocked level not completed', () => {
    expect(currentLevel(1, [], 100)).toBe(1);
    expect(currentLevel(5, [1, 2, 4], 100)).toBe(3);
    expect(currentLevel(3, [1, 2, 3], 3)).toBe(3); // everything done
    expect(currentLevel(50, [], 15)).toBe(1);
  });

  it('opens the map on a deep level when every earlier one is done, not on level 1 (#303)', () => {
    // The e2e saves rely on this to land on their level's node without dragging across the whole universe.
    const before = (id: number) => Array.from({ length: id - 1 }, (_, i) => i + 1);
    expect(currentLevel(100, [], 100)).toBe(1);
    expect(currentLevel(100, before(83), 100)).toBe(83);
    expect(currentLevel(201, before(201), 300)).toBe(201);
    expect(currentLevel(100, before(1), 100)).toBe(1);
  });
});

describe('title fit (#160, #277)', () => {
  const measure = (s: string, size: number) => s.length * size * 0.5;

  it('leaves a title that fits alone', () => {
    expect(fitHeaderTitle('Stage 1 · Fruit', 28, 20, 400, measure)).toEqual({ text: 'Stage 1 · Fruit', fontSize: 28 });
  });

  it('shrinks the font before cutting', () => {
    const fit = fitHeaderTitle('Stage 19 · Night in the woods', 28, 20, 300, measure);
    expect(fit.text).toBe('Stage 19 · Night in the woods');
    expect(fit.fontSize).toBeLessThan(28);
    expect(measure(fit.text, fit.fontSize)).toBeLessThanOrEqual(300);
  });

  it('cuts with an ellipsis once the minimum size is reached, never overflowing', () => {
    const fit = fitHeaderTitle('Stage 19 · Night in the woods', 28, 20, 150, measure);
    expect(fit.fontSize).toBe(20);
    expect(fit.text.endsWith('…')).toBe(true);
    expect(measure(fit.text, fit.fontSize)).toBeLessThanOrEqual(150);
  });

  it('with no room at all still returns one letter and an ellipsis (#277)', () => {
    expect(fitHeaderTitle('Stella', 28, 20, -10, measure)).toEqual({ text: 'S…', fontSize: 20 });
  });
});
