import type Phaser from 'phaser';
import { BLUE, GREEN, RED, YELLOW } from '../core/colors';
import type { Point } from '../core/brownPixel';
import { parseSkin, type Skin } from '../core/album';
import { around, tinGeometry } from '../core/tin';
import { PAINT, SKIN_COLORS, THEME } from './theme';

const vec = (pts: readonly Point[]) => pts.map(([x, y]) => ({ x, y })) as Phaser.Math.Vector2[];

/**
 * Bucket styles unlocked by completing stages and universes, drawn on the steel rim of a tin `size` wide centred on
 * (0, 0) (#309). Only the rim: the paint ring and the number, which the player needs, are never touched.
 */
export function drawSkin(g: Phaser.GameObjects.Graphics, skin: Skin, size: number): void {
  const geo = tinGeometry(size);
  const { r, inner } = geo;
  // The rim band: its middle line and its thickness.
  const mid = (r + inner) / 2;
  const w = r - inner;
  const { pattern, variant } = parseSkin(skin);
  const [main, accent] = variant ? SKIN_COLORS.variants[variant - 1]! : SKIN_COLORS.own;

  const ring = (width: number, color: number) => {
    g.lineStyle(width, color, 1);
    g.beginPath();
    g.arc(0, 0, mid, 0, 2 * Math.PI, false, 0.02);
    g.strokePath();
  };
  const band = (color: number) => ring(w, color);
  /** A small disc: twelve sides are enough at this size and much cheaper than Phaser's circle. */
  const disc = ([cx, cy]: Point, radius: number, color: number) => {
    g.fillStyle(color, 1);
    g.fillPoints(vec(Array.from({ length: 12 }, (_, k): Point => {
      const [dx, dy] = around(radius, k / 12);
      return [cx + dx, cy + dy];
    })), true);
  };
  /** A piece of the rim from turn `a` to turn `b`, between two depths (0 = inside, 1 = outer edge); `lean` slants it. */
  const piece = (a: number, b: number, color: number, d0 = 0, d1 = 1, lean = 0) => {
    const [r0, r1] = [inner + d0 * w, inner + d1 * w];
    g.fillStyle(color, 1);
    g.fillPoints(vec([around(r0, a), around(r0, (a + b) / 2), around(r0, b), around(r1, b + lean), around(r1, (a + b) / 2 + lean), around(r1, a + lean)]), true);
  };
  const each = (n: number, draw: (turn: number, k: number) => void) => {
    for (let k = 0; k < n; k++) draw(k / n, k);
  };

  switch (pattern) {
    case 'classic':
      return;
    case 'dots':
      band(THEME.ink);
      each(14, (t) => disc(around(mid, t), w * 0.27, THEME.white));
      return;
    case 'stripes':
      each(16, (t) => piece(t, t + 0.03, THEME.ink, 0, 1, 0.022));
      return;
    case 'spots':
      // Uneven on purpose: big and small spots, like an animal's coat.
      each(11, (t, k) => disc(around(inner + w * (k % 3 === 1 ? 0.6 : 0.45), t + (k % 2) * 0.02), w * (k % 3 === 1 ? 0.22 : 0.4), THEME.hidden));
      return;
    case 'leaves':
      // A garland: leaves leaning in and out by turns.
      each(12, (t, k) => {
        const [r0, r1] = k % 2 ? [inner + w * 0.1, inner + w * 0.9] : [inner + w * 0.9, inner + w * 0.1];
        g.fillStyle(PAINT[GREEN]!, 1);
        g.fillPoints(vec([around(r0, t), around(r0, t + 0.032), around(mid, t + 0.052), around(r1, t + 0.066), around(r1, t + 0.034), around(mid, t + 0.014)]), true);
      });
      return;
    case 'waves': {
      band(THEME.iceDark);
      const n = 96;
      g.lineStyle(Math.max(1.5, w * 0.26), THEME.white, 1);
      g.strokePoints(vec(Array.from({ length: n }, (_, k) => around(mid + Math.sin((k / n) * 2 * Math.PI * 12) * w * 0.24, k / n))), true);
      return;
    }
    case 'checks':
      band(THEME.white);
      each(20, (t, k) => piece(t, t + 1 / 20, THEME.ink, k % 2 ? 0 : 0.5, k % 2 ? 0.5 : 1));
      return;
    case 'sprinkles': {
      const colors = [PAINT[RED]!, PAINT[YELLOW]!, PAINT[BLUE]!, PAINT[GREEN]!];
      band(THEME.white);
      each(16, (t, k) => piece(t, t + 0.026, colors[k % 4]!, k % 2 ? 0.15 : 0.5, k % 2 ? 0.5 : 0.85, k % 3 ? 0.01 : -0.01));
      return;
    }
    case 'racing':
      band(THEME.ink);
      ring(w * 0.3, THEME.white);
      return;
    case 'stars':
      band(THEME.ink);
      each(10, (t) => {
        const [cx, cy] = around(mid, t);
        g.fillStyle(THEME.gold, 1);
        g.fillPoints(vec(Array.from({ length: 10 }, (_, k): Point => {
          const [dx, dy] = around(w * (k % 2 ? 0.2 : 0.46), k / 10 + t);
          return [cx + dx, cy + dy];
        })), true);
      });
      return;
    case 'gold':
      band(THEME.gold);
      each(4, (t) => piece(t + 0.1, t + 0.15, THEME.white, 0.25, 0.75));
      return;
    case 'petals':
      // Flowers of four petals around a heart, edged in ink so white and yellow ones show on the steel.
      each(8, (t) => {
        const petals = ([[-0.021, 0], [0.021, 0], [0, -0.2], [0, 0.2]] as const).map(([dt, dr]) => around(mid + dr * w, t + dt));
        for (const p of petals) disc(p, w * 0.29, THEME.ink);
        for (const p of petals) disc(p, w * 0.22, main);
        disc(around(mid, t), w * 0.2, accent);
      });
      return;
    case 'stamps':
      // The perforated edge of a stamp: a row of holes in the two colours. The steel stays: a rim all of one paint
      // would be read as the bucket's colour.
      each(20, (t, k) => {
        disc(around(mid, t), w * 0.38, THEME.ink);
        disc(around(mid, t), w * 0.27, k % 2 ? accent : main);
      });
      return;
    case 'bubbles':
      // Bubbles of three sizes, each with a highlight.
      each(15, (t, k) => {
        const size3 = w * [0.44, 0.24, 0.32][k % 3]!;
        const at = around(inner + w * [0.5, 0.7, 0.4][k % 3]!, t);
        disc(at, size3, THEME.ink);
        disc(at, size3 * 0.76, main);
        disc([at[0] - size3 * 0.22, at[1] - size3 * 0.22], size3 * 0.3, accent);
      });
      return;
    case 'orbits':
      // An orbit all round, three planets and small stars between them.
      ring(w * 0.5, THEME.ink);
      ring(w * 0.26, main);
      each(9, (t, k) => {
        if (k % 3) return disc(around(mid, t), w * 0.24, main);
        disc(around(mid, t), w * 0.48, THEME.ink);
        disc(around(mid, t), w * 0.36, accent);
      });
      return;
  }
}
