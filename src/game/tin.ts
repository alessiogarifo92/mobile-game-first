import type Phaser from 'phaser';
import type { Skin } from '../core/album';
import type { Point } from '../core/brownPixel';
import type { Primary } from '../core/colors';
import { filmGlyph } from '../core/film';
import { glossArc, markRings, returnDropSpot, ringArc, ringEdge, ringFraction, tinGeometry, tinLabel, type TinMark } from '../core/tin';
import { dropLabelY, dropOutline } from '../core/marks';
import { drawSkin } from './skins';
import { PAINT, PAINT_GLOSS, THEME } from './theme';

type G = Phaser.GameObjects.Graphics;

/** A tin to draw, centred on (x, y) and `size` wide (its steel rim, without shadow and rings). */
export interface TinSpec {
  x: number;
  y: number;
  size: number;
  color: number;
  /** Shots left; without it the label shows only the colour's shape (illustrations, album). */
  ammo?: number;
  /** Shots it started with: how long the paint ring is. */
  start?: number;
  /** The share of the ring to paint, while it is still catching up with the shots (#313); by default what `ammo` says. */
  ring?: number;
  /** The "?" lid: no colour, the number stays. */
  covered?: boolean;
  /** Narrows the tin while its lid turns over (1 = flat on the table). */
  squash?: number;
  skin?: Skin;
  mark?: TinMark;
}

/** A text the caller puts on the tin (the scene pools its texts, the illustrations create labels). */
export interface TinText {
  x: number;
  y: number;
  value: string;
  size: number;
  color: string;
}

/** Phaser takes plain points; the type asks for its vector class. */
const vec = (pts: readonly Point[]) => pts.map(([x, y]) => ({ x, y })) as Phaser.Math.Vector2[];

function drawSign(g: G, color: number, x: number, y: number, r: number): void {
  const glyph = filmGlyph(color as Primary, x, y, r);
  g.fillStyle(PAINT[color]!, 1);
  g.lineStyle(Math.max(1.5, r * 0.18), THEME.ink, 1);
  if (glyph.kind === 'circle') {
    g.fillCircle(glyph.x, glyph.y, glyph.r);
    g.strokeCircle(glyph.x, glyph.y, glyph.r);
  } else if (glyph.kind === 'square') {
    g.fillRect(glyph.x, glyph.y, glyph.size, glyph.size);
    g.strokeRect(glyph.x, glyph.y, glyph.size, glyph.size);
  } else {
    g.fillPoints(vec(glyph.points), true);
    g.strokePoints(vec(glyph.points), true);
  }
}

function strokeArc(g: G, r: number, w: number, color: number, from: number, to: number): void {
  g.lineStyle(w, color, 1);
  g.beginPath();
  g.arc(0, 0, r, from, to);
  g.strokePath();
}

/** A closed circle of any thickness: it overshoots its start a little, or Phaser leaves a hairline where it closes. */
export function strokeRing(g: G, x: number, y: number, r: number, w: number, color: number, alpha = 1): void {
  g.lineStyle(w, color, alpha);
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI, false, 0.02);
  g.strokePath();
}

/** Draws a tin seen from above (#309), always at full strength, and returns the texts that go on its label. */
export function drawTin(g: G, spec: TinSpec): TinText[] {
  const { x, y, size, color, ammo, covered = false, squash = 1 } = spec;
  const geo = tinGeometry(size);
  const { r, ring } = geo;
  g.save();
  g.translateCanvas(x, y);
  g.scaleCanvas(Math.max(squash, 0.04), 1);

  g.fillStyle(THEME.tinShadow, 0.5);
  g.fillCircle(r * 0.05, r * 0.13, r * 0.98);
  g.fillStyle(THEME.steel, 1);
  g.fillCircle(0, 0, r);
  if (spec.skin && !covered) drawSkin(g, spec.skin, size);
  g.lineStyle(Math.max(2, r * 0.05), THEME.ink, 1);
  g.strokeCircle(0, 0, r);
  g.fillStyle(covered ? THEME.lidMid : THEME.steelMid, 1);
  g.fillCircle(0, 0, geo.inner);
  // The ring is a full disc: the label covers its middle, and a disc has no seam where a thick circle closes.
  g.fillStyle(covered ? THEME.hidden : THEME.steelDark, 1);
  g.fillCircle(0, 0, ringEdge(geo));
  if (covered) {
    strokeArc(g, geo.gloss.r, geo.gloss.w, THEME.lidLight, -Math.PI * 0.92, -Math.PI * 0.68);
  } else {
    const paint = ringArc(spec.ring ?? (ammo === undefined ? 1 : ringFraction(ammo, spec.start)), ring);
    if (paint.kind === 'full') {
      g.fillStyle(PAINT[color]!, 1);
      g.fillCircle(0, 0, ringEdge(geo));
    } else if (paint.kind === 'arc') {
      strokeArc(g, ring.r, ring.w, PAINT[color]!, paint.from, paint.to);
      g.fillStyle(PAINT[color]!, 1);
      for (const a of [paint.from, paint.to]) g.fillCircle(ring.r * Math.cos(a), ring.r * Math.sin(a), ring.w / 2);
    } else if (paint.kind === 'dot') {
      g.fillStyle(PAINT[color]!, 1);
      g.fillCircle(ring.r * Math.cos(paint.angle), ring.r * Math.sin(paint.angle), paint.r);
    }
    const gloss = glossArc(paint);
    if (gloss) strokeArc(g, geo.gloss.r, geo.gloss.w, PAINT_GLOSS[color]!, gloss.from, gloss.to);
  }
  g.fillStyle(THEME.paper, 1);
  g.fillCircle(0, 0, geo.label);

  const at = tinLabel(geo, ammo);
  if (at.sign && !covered) drawSign(g, color, at.sign.x, at.sign.y, at.sign.r);
  g.restore();
  if (spec.mark) drawMark(g, spec.mark, x, y, size);

  // A text cannot be squashed with the tin: it is left out while the lid is edge-on.
  if (squash <= 0.6) return [];
  const out: TinText[] = [];
  if (at.number) out.push({ x: x + at.number.x, y: y + at.number.y, value: String(Math.max(0, ammo!)), size: at.number.size, color: ammo! > 0 ? THEME.inkCss : THEME.subCss });
  if (covered && at.sign) out.push({ x: x + at.sign.x, y: y + at.sign.y, value: '?', size: Math.max(20, at.number ? r * 0.44 : r * 0.8), color: THEME.hiddenCss });
  return out;
}

/** The rings of a tin that must be noticed, around the tin `size` wide centred on (x, y). */
export function drawMark(g: G, mark: TinMark, x: number, y: number, size: number): void {
  const tones = { gold: THEME.gold, ink: THEME.ink, alert: THEME.alert };
  for (const m of markRings(mark, size / 2)) {
    strokeRing(g, x, y, m.r, m.w, tones[m.tone]);
  }
}

/** Height of the drop on a tin `size` wide: it grows with the tin, and its number always fits (#310). */
export const dropHeight = (size: number): number => Math.max(50, Math.min(64, Math.round(size * 0.5)));

/**
 * The "will come back" drop (#309, #293): white like the label, so it is read as a note about the tin and not as paint
 * it holds. Centred on (x, y); returns the text that goes in it.
 */
export function drawReturnDrop(g: G, x: number, y: number, h: number, leftover: number): TinText {
  const pts = vec(dropOutline(x, y, h));
  g.fillStyle(THEME.paper, 1);
  g.fillPoints(pts, true);
  g.lineStyle(3, THEME.ink, 1);
  g.strokePoints(pts, true);
  return { x, y: dropLabelY(y, h), value: String(leftover), size: THEME.type.xs, color: THEME.inkCss };
}

/** The same drop where it belongs on a tin `size` wide centred on (x, y); `lift` as in `returnDropSpot`. */
export function drawDropOnTin(g: G, x: number, y: number, size: number, leftover: number, h: number = dropHeight(size), lift?: number): TinText {
  const at = returnDropSpot(tinGeometry(size), h, lift);
  return drawReturnDrop(g, x + at.x, y + at.y, h, leftover);
}

/** The well a tin stands in: the outline of a waiting slot. */
export function drawWell(g: G, x: number, y: number, size: number, alpha = 0.3): void {
  g.lineStyle(3, THEME.ink, alpha);
  g.strokeCircle(x, y, size / 2);
}
