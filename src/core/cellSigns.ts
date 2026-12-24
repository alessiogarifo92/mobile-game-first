import { BLUE, BROWN, RED, YELLOW, isComplete, primariesOf, type Primary } from './colors';
import { filmGlyph, type FilmGlyph } from './film';
import type { Point } from './brownPixel';

/**
 * The colour shapes on a pixel of the picture (#308): ● red, ▲ yellow, ■ blue, the same shapes the buckets carry. An
 * unpainted pixel shows one shape per primary it still needs, over a light tint of its final colour, so yellow (one
 * triangle) and orange (a circle and a triangle) never read alike. Pure geometry in the pixel's own coordinates.
 */
export interface CellSign {
  color: Primary;
  glyph: FilmGlyph;
}

/** Size of each shape as a share of the pixel, by how many share it: the three shapes then look equally heavy. */
const SIZE: Record<'one' | 'two' | 'three', Record<Primary, number>> = {
  one: { [RED]: 0.25, [YELLOW]: 0.33, [BLUE]: 0.31 } as Record<Primary, number>,
  two: { [RED]: 0.18, [YELLOW]: 0.23, [BLUE]: 0.233 } as Record<Primary, number>,
  three: { [RED]: 0.14, [YELLOW]: 0.18, [BLUE]: 0.18 } as Record<Primary, number>,
};

/** Centre of each shape on a mixed pixel: the first missing primary upper-left, the second lower-right. */
const FIRST: Point = [0.3, 0.31];
const SECOND: Point = [0.7, 0.71];
/** On a brown pixel each shape sits in the wedge of its colour (core/brownPixel.ts). */
const IN_WEDGE = { [RED]: [0.27, 0.3], [YELLOW]: [0.73, 0.32], [BLUE]: [0.5, 0.78] } as unknown as Record<Primary, Point>;
/** A triangle's centroid sits below the middle of its height: a lone one moves down to look centred. */
const loneCentre = (color: Primary): Point => [0.5, color === YELLOW ? 0.555 : 0.5];

/**
 * The shapes of a pixel of colour `target` that has received `paint`, in the box (x, y, w, h). A half-painted mix keeps
 * its one missing shape in the lower-right half, the part the received colour does not fill. A finished pixel is plain,
 * except yellow, which keeps one triangle so it is never taken for orange.
 */
export function cellSigns(target: number, paint: number, x: number, y: number, w: number, h: number): CellSign[] {
  const missing = target === 0 || isComplete(target, paint) ? [] : primariesOf(target & ~paint);
  const side = Math.min(w, h);
  const at = (color: Primary, [fx, fy]: Point, size: keyof typeof SIZE): CellSign => ({
    color,
    glyph: filmGlyph(color, x + w * fx, y + h * fy, side * SIZE[size][color]),
  });
  if (missing.length === 0) return target === YELLOW ? [{ color: YELLOW, glyph: filmGlyph(YELLOW, x + w / 2, y + h * 0.545, side * 0.267) }] : [];
  if (target === BROWN) return missing.map((c) => at(c, IN_WEDGE[c], 'three'));
  if (missing.length === 2) return [at(missing[0]!, FIRST, 'two'), at(missing[1]!, SECOND, 'two')];
  const only = missing[0]!;
  return [paint ? at(only, SECOND, 'two') : at(only, loneCentre(only), 'one')];
}
