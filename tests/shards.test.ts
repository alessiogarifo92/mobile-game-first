import { describe, expect, it } from 'vitest';
import { coverage, parseList, parseLog, shardWeights, wallTime } from '../scripts/ci/shards';

const LIST = [
  'Listing tests:',
  '  a.spec.ts:3:1 › opens (it, 360x640)',
  '  b.spec.ts:10:5 › on a phone › wins',
  'Total: 2 tests in 2 files',
].join('\n');

describe('parsing', () => {
  it('reads the tests of --list in order, without the header and the total', () => {
    expect(parseList(LIST)).toEqual(['a.spec.ts:3 › opens (it, 360x640)', 'b.spec.ts:10 › on a phone › wins']);
  });

  it('reads passed tests from a CI log, with the ids of --list and every time unit', () => {
    const log = [
      '2026-12-03T12:58:12.6Z Running 2 tests using 2 workers',
      '2026-12-03T12:58:21.2Z   ✓    1 e2e/a.spec.ts:3:1 › opens (it, 360x640) (850ms)',
      '2026-12-03T12:58:26.8Z   ✓    2 e2e/b.spec.ts:10:5 › on a phone › wins (1.5m)',
      '2026-12-03T12:58:27.0Z   2 passed (1.6m)',
    ].join('\n');
    expect(parseLog(log)).toEqual([
      { id: 'a.spec.ts:3 › opens (it, 360x640)', seconds: 0.85 },
      { id: 'b.spec.ts:10 › on a phone › wins', seconds: 90 },
    ]);
  });

  it('counts a test that passed on its retry once', () => {
    const log = [
      '  ✘  1 e2e/a.spec.ts:3:1 › opens (12.0s)',
      '  ✓  2 e2e/a.spec.ts:3:1 › opens (retry #1) (7.8s)',
    ].join('\n');
    expect(parseLog(log)).toEqual([{ id: 'a.spec.ts:3 › opens', seconds: 7.8 }]);
  });

  it('finds nothing in an empty log', () => {
    expect(parseLog('')).toEqual([]);
    expect(parseList('')).toEqual([]);
  });
});

describe('coverage', () => {
  const t = (id: string) => ({ id, seconds: 1 });

  it('is clean when every listed test ran once, in any order', () => {
    expect(coverage(['a', 'b'], [t('b'), t('a')])).toEqual({ missing: [], duplicated: [], unknown: [] });
  });

  it('names the tests missing, run twice and not in the suite', () => {
    expect(coverage(['a', 'b'], [t('a'), t('a'), t('c')])).toEqual({ missing: ['b'], duplicated: ['a'], unknown: ['c'] });
  });
});

describe('wallTime', () => {
  it('gives each test to the first free worker', () => {
    expect(wallTime([10, 2, 3, 4], 2)).toBe(10);
    expect(wallTime([1, 2, 3], 1)).toBe(6);
    expect(wallTime([], 2)).toBe(0);
  });
});

describe('shardWeights', () => {
  it('gives fewer tests to the shard with the slow ones', () => {
    expect(shardWeights([10, 10, 10, 10, 20, 20], 2, 1)).toEqual([4, 2]);
  });

  it('covers every test, and the slowest shard is no slower than an even split', () => {
    const seconds = Array.from({ length: 50 }, (_, i) => 5 + ((i * 37) % 60) + (i > 40 ? 120 : 0));
    const slowest = (sizes: number[]) => {
      let from = 0;
      return Math.max(...sizes.map((n) => wallTime(seconds.slice(from, (from += n)), 2)));
    };
    const weights = shardWeights(seconds, 5, 2);
    expect(weights).toHaveLength(5);
    expect(weights.reduce((a, b) => a + b)).toBe(50);
    expect(slowest(weights)).toBeLessThan(slowest([10, 10, 10, 10, 10]));
  });

  it('keeps one weight per shard even with fewer tests than shards', () => {
    const weights = shardWeights([5, 5], 4, 2);
    expect(weights).toHaveLength(4);
    expect(weights.reduce((a, b) => a + b)).toBe(2);
  });
});
