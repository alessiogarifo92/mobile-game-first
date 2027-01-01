import { describe, expect, it } from 'vitest';
import { QUIET_ZONE, makeQr, qrPath } from '../src/core/qr';
import { SHARE_URL } from '../src/core/share';

/** The dark modules as a grid of booleans, quiet zone included. */
function grid({ size, runs }: ReturnType<typeof makeQr>): boolean[][] {
  const out = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (const { x, y, length } of runs) for (let i = 0; i < length; i++) out[y]![x + i] = true;
  return out;
}

describe('QR code (#324)', () => {
  const qr = makeQr(SHARE_URL);

  it('is a whole QR version with four light modules on every side', () => {
    expect(QUIET_ZONE).toBe(4);
    expect((qr.size - 2 * QUIET_ZONE - 17) % 4).toBe(0);
    const g = grid(qr);
    g.forEach((row, y) => row.forEach((dark, x) => {
      if (Math.min(x, y, qr.size - 1 - x, qr.size - 1 - y) < QUIET_ZONE) expect(dark).toBe(false);
    }));
  });

  it('has the three finder patterns, and none in the last corner', () => {
    const g = grid(qr);
    const last = qr.size - QUIET_ZONE - 7;
    const finder = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'].join();
    const at = (x: number, y: number) => Array.from({ length: 7 }, (_, j) => g[y + j]!.slice(x, x + 7).map(Number).join('')).join();
    for (const [x, y] of [[QUIET_ZONE, QUIET_ZONE], [last, QUIET_ZONE], [QUIET_ZONE, last]] as const) expect(at(x, y)).toBe(finder);
    expect(at(last, last)).not.toBe(finder);
  });

  it('keeps runs whole: two of a row never touch', () => {
    qr.runs.forEach((r, i) => {
      const next = qr.runs[i + 1];
      expect(r.length).toBeGreaterThan(0);
      if (next?.y === r.y) expect(next.x).toBeGreaterThan(r.x + r.length);
    });
  });

  it('grows for a longer text, and becomes one path', () => {
    expect(makeQr('x'.repeat(200)).size).toBeGreaterThan(qr.size);
    expect(qrPath({ size: 9, runs: [{ x: 4, y: 5, length: 3 }] })).toBe('M4 5h3v1h-3z');
  });
});
