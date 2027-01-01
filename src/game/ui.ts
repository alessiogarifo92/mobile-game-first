import Phaser from 'phaser';
import { gestureOf } from '../core/gallery';
import { MIN_TOUCH, VIEW } from '../core/layout';
import { panelArmed } from '../core/panelInput';
import type { Level } from '../core/level';
import { brownWedges } from '../core/brownPixel';
import { iceBadge, iceGlints } from '../core/ice';
import { FILM_DISC, filmDashes, filmGlyph, type FilmGlyph } from '../core/film';
import type { TunnelRoof } from '../core/tunnel';
import { BROWN, PRIMARIES, isComplete, type Primary } from '../core/colors';
import { MURAL_SIDE, TILE_CELLS, tileCells } from '../core/mural';
import { dashSegments, dropOutline } from '../core/marks';
import type { Point } from '../core/brownPixel';
import { cellSigns } from '../core/cellSigns';
import { MURAL_PAINT, PAINT, THEME, TINT, YELLOW_DONE_SIGN, fontRole } from './theme';
import { drawTin, type TinSpec, type TinText } from './tin';
import { density, onScreen, viewHeight } from './view';

export interface ButtonOptions {
  fill?: number;
  color?: string;
  size?: number;
  name?: string;
  /** Ignore taps for this many ms after the button appears, and taps that started before it was armed (#161). */
  armMs?: number;
  /** Smallest side of the touch area, in the button's own units (default MIN_TOUCH); larger inside a shrunk card (#286). */
  minTouch?: number;
}

/**
 * Makes `zone` call `onClick` on a tap released over it. With `armMs`, taps in the first `armMs` after it appears, and
 * taps that started before then, are ignored (#161). A sideways swipe that ends over the zone is not a tap (#324): it is
 * left to the scene, which may turn a page with it. Nor is a tap on a page element above the canvas (the share view, the
 * save code panel): Phaser listens to the whole window, so it reports that one over the zone behind too.
 */
export function onTap(scene: Phaser.Scene, zone: Phaser.GameObjects.Zone, onClick: () => void, armMs?: number): void {
  zone.setInteractive({ useHandCursor: true });
  // #178: the game loop's clock, not scene.time.now, which in the create() of a restarted scene still holds the
  // time that scene last ran, so a button built there would count as armed on its first frame.
  const now = () => scene.game.loop.time;
  const shownAt = now();
  let pressed = false;
  zone.on('pointerdown', () => {
    pressed = armMs === undefined || panelArmed(now(), shownAt, armMs);
  });
  zone.on('pointerout', () => {
    pressed = false;
  });
  zone.on('pointerup', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
    if (p.upElement !== scene.game.canvas) return;
    const { x, y, downX, downY } = onScreen(scene, p);
    const gesture = gestureOf(x - downX, y - downY);
    if (gesture === 'next' || gesture === 'prev') return;
    e.stopPropagation();
    if (armMs !== undefined && !(pressed && panelArmed(now(), shownAt, armMs))) return;
    onClick();
  });
}

/**
 * Style of a canvas text: a bundled font, drawn at the canvas's own resolution so the zoomed camera shows it sharp (#308).
 */
export function textStyle(scene: Phaser.Scene, role: 'head' | 'body', size: number, color: string): Phaser.Types.GameObjects.Text.TextStyle {
  const { family, weight } = THEME.font[role];
  return { fontFamily: family, fontStyle: weight, fontSize: `${size}px`, color, resolution: density(scene) };
}

/** Pill button: rounded rect + label + hit zone. Returns the container so callers can show/hide it. */
export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
  opts: ButtonOptions = {},
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(opts.fill ?? THEME.ink, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  const text = scene.add
    .text(0, 0, label, textStyle(scene, 'head', opts.size ?? THEME.type.md, opts.color ?? '#ffffff'))
    .setOrigin(0.5);
  // Touch area is at least 88 logical units (44 px on a 360 px wide phone) even when the drawing is smaller.
  const touch = opts.minTouch ?? MIN_TOUCH;
  const zone = scene.add.zone(0, 0, Math.max(w, touch), Math.max(h, touch));
  onTap(scene, zone, onClick, opts.armMs);
  const container = scene.add.container(x, y, [g, text, zone]);
  if (opts.name) container.setName(opts.name);
  return container;
}

export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number = THEME.type.md,
  color: string = THEME.inkCss,
  emphasis = true,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, { ...textStyle(scene, fontRole(text, size, emphasis), size, color), align: 'center' })
    .setOrigin(0.5);
}

/** Paints a background over the whole screen with the camera at the origin: play-space y runs 0 → screen height. */
export function screenBackground(scene: Phaser.Scene, color: number, alpha = 1): Phaser.GameObjects.Rectangle {
  scene.cameras.main.setScroll(0, 0);
  return scene.add.rectangle(0, 0, VIEW.width, viewHeight(scene), color, alpha).setOrigin(0);
}

/** Progress bar: a belt-coloured track filled to `fraction` with `color` (the numbers go in a label beside it). */
export function progressBar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fraction: number, color: number): void {
  g.fillStyle(THEME.belt, 1);
  g.fillRoundedRect(x, y, w, h, h / 2);
  const filled = Math.max(0, Math.min(1, fraction)) * w;
  if (filled > 0) {
    g.fillStyle(color, 1);
    g.fillRoundedRect(x, y, Math.max(filled, h), h, h / 2);
  }
}

/** Padlock centred on (x, y), `size` tall: a shape, so "closed" never rests on colour alone. */
export function lockIcon(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, color: number = THEME.ink): void {
  const w = size * 0.8;
  const body = size * 0.55;
  g.lineStyle(size * 0.12, color, 1);
  g.beginPath();
  g.arc(x, y - size / 2 + size * 0.32, w * 0.32, Math.PI, 0);
  g.strokePath();
  g.lineBetween(x - w * 0.32, y - size / 2 + size * 0.32, x - w * 0.32, y + size / 2 - body);
  g.lineBetween(x + w * 0.32, y - size / 2 + size * 0.32, x + w * 0.32, y + size / 2 - body);
  g.fillStyle(color, 1);
  g.fillRoundedRect(x - w / 2, y + size / 2 - body, w, body, size * 0.1);
}

/**
 * Key centred on (x, y), `size` wide: a ring bow and a toothed shaft, the partner shape of `lockIcon`. `halo` is the
 * width of a paper outline around it, for a key that sits on a cell's colour signs (#308).
 */
export function keyIcon(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, color: number = THEME.ink, halo = 0): void {
  const bow = size * 0.22;
  const left = x - size / 2 + bow;
  const line = Math.max(size * 0.12, 1.5);
  const shaft = Math.max(size * 0.13, 1.5);
  const draw = (fill: number, grow: number) => {
    const bar = (bx: number, by: number, w: number, h: number) => g.fillRect(bx - grow, by - grow, w + 2 * grow, h + 2 * grow);
    g.lineStyle(line + 2 * grow, fill, 1);
    g.strokeCircle(left, y, bow);
    g.fillStyle(fill, 1);
    bar(left + bow, y - shaft / 2, size / 2 + x - left - bow, shaft);
    bar(x + size * 0.28, y, shaft, size * 0.22);
    bar(x + size * 0.1, y, shaft, size * 0.16);
  };
  if (halo > 0) {
    draw(THEME.paper, halo);
    g.fillCircle(left, y, bow); // the ring's hole too: a sign seen through it reads as part of the key
  }
  draw(color, 0);
}

/** A level's picture fitted in a `size` square at (x, y): painted, or as a silhouette in the empty-pixel colour. */
export function drawPicture(g: Phaser.GameObjects.Graphics, level: Level, x: number, y: number, size: number, painted: boolean): void {
  const cell = size / Math.max(level.width, level.height);
  const ox = x + (size - cell * level.width) / 2;
  const oy = y + (size - cell * level.height) / 2;
  level.targets.forEach((target, i) => {
    if (!target) return;
    g.fillStyle(painted ? PAINT[target]! : THEME.emptyPixel, 1);
    g.fillRect(ox + (i % level.width) * cell, oy + Math.floor(i / level.width) * cell, Math.ceil(cell), Math.ceil(cell));
  });
}

function drawGlyph(g: Phaser.GameObjects.Graphics, glyph: FilmGlyph, fill: number): void {
  g.fillStyle(fill, 1);
  if (glyph.kind === 'circle') g.fillCircle(glyph.x, glyph.y, glyph.r);
  else if (glyph.kind === 'square') g.fillRect(glyph.x, glyph.y, glyph.size, glyph.size);
  else g.fillPoints(vec(glyph.points), true);
}

/**
 * One pixel of the picture (#308), the same on the board, the tips, the legend and How to play. Still to paint: a light
 * tint of its final colour with a shape per primary it needs; a mix that got one colour fills its upper-left half with
 * it (a brown pixel, its wedges). Finished: plain paint, and yellow keeps one triangle. `signs` false draws no shapes:
 * the finished picture of a won level, or a pixel whose middle holds something else.
 */
export function drawCell(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, target: number, paint: number, signs = true): void {
  const done = isComplete(target, paint);
  g.fillStyle(done ? PAINT[target]! : TINT[target]!, 1);
  g.fillRoundedRect(x, y, w, h, THEME.radius.cell);
  if (!done && target === BROWN) brownPixel(g, x, y, w, h, paint);
  else if (!done && paint) {
    g.fillStyle(PAINT[paint]!, 1);
    g.fillTriangle(x, y, x + w, y, x, y + h);
  }
  if (!signs) return;
  for (const s of cellSigns(target, paint, x, y, w, h)) drawGlyph(g, s.glyph, done ? YELLOW_DONE_SIGN : PAINT[s.color]!);
}

/** `drawCell` for the illustrations: a square pixel `size` wide centred on (cx, cy). */
export function cellAt(g: Phaser.GameObjects.Graphics, cx: number, cy: number, size: number, target: number, paint: number, signs = true): void {
  drawCell(g, cx - size / 2, cy - size / 2, size, size, target, paint, signs);
}

/**
 * Stone block (#95) in the cell (x, y, w, h): bevelled grey with speckles, so it reads as a solid block at 14 px and
 * without relying on colour.
 */
export function drawStone(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
  const b = Math.max(2, Math.round(w * 0.12));
  g.fillStyle(THEME.stoneDark, 1);
  g.fillRoundedRect(x, y, w, h, THEME.radius.cell);
  g.fillStyle(THEME.stone, 1);
  g.fillRoundedRect(x, y, w - b, h - b, THEME.radius.cell);
  g.fillStyle(THEME.white, 0.55);
  g.fillRect(x + b, y + b / 2, w - 3 * b, Math.max(1, b / 2));
  g.fillStyle(THEME.stoneDark, 0.9);
  const dot = Math.max(1, w * 0.07);
  for (const [fx, fy] of [[0.3, 0.45], [0.62, 0.32], [0.5, 0.68], [0.24, 0.74]] as const) g.fillCircle(x + w * fx, y + h * fy, dot);
}

/** Opacity of the ice cover over the pixel: the colour it still needs shows through. */
export const ICE_ALPHA = 0.6;

/**
 * A frozen pixel's cover (#150): pale frost, an `iceDark` rim and two white glints, so it reads as a pane of ice, plus
 * the white disc of the counter of hits that still break it (`layers`); its number is a text, see `iceCounter`. The
 * same on the board, the tips and the blocked-lane card.
 */
export function drawIce(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, layers = 1): void {
  g.fillStyle(THEME.ice, ICE_ALPHA);
  g.fillRoundedRect(x, y, w, h, THEME.radius.cell);
  const line = Math.max(2, Math.round(w * 0.06));
  g.lineStyle(line, THEME.iceDark, 1);
  g.strokeRoundedRect(x + line / 2, y + line / 2, w - line, h - line, THEME.radius.cell);
  g.fillStyle(THEME.white, 0.95);
  for (const glint of iceGlints(x, y, w, h)) g.fillPoints(glint.map(([px, py]) => new Phaser.Math.Vector2(px, py)), true);
  const badge = iceBadge(layers, x, y, w, h);
  if (!badge) return;
  g.fillStyle(THEME.white, 1);
  g.fillCircle(badge.x, badge.y, badge.r);
  g.lineStyle(Math.max(1.5, badge.r * 0.18), THEME.iceDark, 1);
  g.strokeCircle(badge.x, badge.y, badge.r);
}

/** The number on a frozen pixel's counter (#150), drawn over `drawIce`'s disc; null when the pixel is not frozen. */
export function iceCounter(scene: Phaser.Scene, x: number, y: number, w: number, h: number, layers = 1): Phaser.GameObjects.Text | null {
  const badge = iceBadge(layers, x, y, w, h);
  return badge ? label(scene, badge.x, badge.y, badge.text, Math.max(badge.r * 1.4, 14), THEME.iceDarkCss) : null;
}

/** Opacity of a film's veil over the pixel: the colour under it still shows through (#98). */
export const FILM_ALPHA = 0.55;

/**
 * A film over a pixel (#98): a translucent veil of the primary that tears it, an ink dashed border like a sticker, and
 * in the middle a white disc with that primary's shape (● red, ▲ yellow, ■ blue), so it reads without the colour. The
 * same on the board, the tips and the tear animation.
 */
export function drawFilm(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: Primary): void {
  g.fillStyle(PAINT[color]!, FILM_ALPHA);
  g.fillRoundedRect(x, y, w, h, THEME.radius.cell);
  const line = Math.max(2, Math.round(w * 0.06));
  g.lineStyle(line, THEME.ink, 1);
  for (const [x1, y1, x2, y2] of filmDashes(x, y, w, h, line / 2)) g.lineBetween(x1, y1, x2, y2);
  const r = w * FILM_DISC;
  const cx = x + w / 2, cy = y + h / 2;
  g.fillStyle(THEME.white, 1);
  g.fillCircle(cx, cy, r);
  g.lineStyle(Math.max(1.5, r * 0.16), THEME.ink, 1);
  g.strokeCircle(cx, cy, r);
  const glyph = filmGlyph(color, cx, cy, r * 0.62);
  g.fillStyle(PAINT[color]!, 1);
  g.lineStyle(Math.max(1, r * 0.12), THEME.ink, 1);
  if (glyph.kind === 'circle') {
    g.fillCircle(glyph.x, glyph.y, glyph.r);
    g.strokeCircle(glyph.x, glyph.y, glyph.r);
  } else if (glyph.kind === 'square') {
    g.fillRect(glyph.x, glyph.y, glyph.size, glyph.size);
    g.strokeRect(glyph.x, glyph.y, glyph.size, glyph.size);
  } else {
    const pts = glyph.points.map(([px, py]) => new Phaser.Math.Vector2(px, py));
    g.fillPoints(pts, true);
    g.strokePoints(pts, true);
  }
}

/**
 * A tunnel over the belt (#99): an opaque roof of grey stone with an ink outline, a lighter ridge down its length and a
 * tie across every blind lane, and a dark mouth at each end. Buckets slide under it, so it has to hide them completely;
 * the ridge, the ties and the mouths carry it without its colour. `ties` are the lines across the roof (core/tunnel.ts).
 */
export function drawTunnel(g: Phaser.GameObjects.Graphics, roof: TunnelRoof, ties: readonly (readonly number[])[]): void {
  const edge = 3;
  g.fillStyle(THEME.ink, 1);
  for (const r of roof.pieces) g.fillRoundedRect(r.x - edge, r.y - edge, r.w + 2 * edge, r.h + 2 * edge, THEME.radius.jar);
  g.fillStyle(THEME.stoneDark, 1);
  for (const r of roof.pieces) g.fillRoundedRect(r.x, r.y, r.w, r.h, THEME.radius.jar - edge);
  // The ridge: a lighter strip along the middle of each run.
  g.fillStyle(THEME.stone, 1);
  for (const r of roof.pieces) {
    if (r.w >= r.h) g.fillRoundedRect(r.x + r.h * 0.2, r.y + r.h * 0.38, Math.max(0, r.w - r.h * 0.4), r.h * 0.24, 4);
    else g.fillRoundedRect(r.x + r.w * 0.38, r.y + r.w * 0.2, r.w * 0.24, Math.max(0, r.h - r.w * 0.4), 4);
  }
  g.lineStyle(3, THEME.ink, 1);
  for (const [x1, y1, x2, y2] of ties) g.lineBetween(x1!, y1!, x2!, y2!);
  g.fillStyle(THEME.ink, 1);
  for (const m of roof.mouths) g.fillRoundedRect(m.x, m.y, m.w, m.h, 4);
}

/**
 * One tile of a universe's mural (#92), in a mural `size` wide at (x, y): its cells when painted, else an empty tile
 * with a small gap around it, so the missing pieces read as boxes still to fill.
 */
export function drawMuralTile(g: Phaser.GameObjects.Graphics, universe: number, tile: number, x: number, y: number, size: number, painted: boolean): void {
  const side = size / MURAL_SIDE;
  const tx = x + (tile % MURAL_SIDE) * side, ty = y + Math.floor(tile / MURAL_SIDE) * side;
  if (!painted) {
    const gap = Math.max(1, side * 0.06);
    g.fillStyle(THEME.emptyPixel, 1);
    g.fillRect(tx + gap, ty + gap, side - 2 * gap, side - 2 * gap);
    return;
  }
  const cell = side / TILE_CELLS;
  tileCells(universe, tile).forEach((row, j) => row.forEach((code, i) => {
    g.fillStyle(MURAL_PAINT[code]!, 1);
    g.fillRect(tx + i * cell, ty + j * cell, Math.ceil(cell), Math.ceil(cell));
  }));
}

/** A universe's whole mural in a `size` square at (x, y) on a paper frame: painted tiles in colour, the others empty. */
export function drawMural(g: Phaser.GameObjects.Graphics, universe: number, painted: readonly boolean[], x: number, y: number, size: number): void {
  g.fillStyle(THEME.paper, 1);
  g.fillRect(x, y, size, size);
  painted.forEach((p, tile) => drawMuralTile(g, universe, tile, x, y, size, p));
}

/**
 * Unfinished brown pixel (#94), drawn over its empty background: each received primary fills its own wedge, and thin
 * dividers mark the three parts, so what is missing reads by position as well as by colour.
 */
export function brownPixel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, paint: number): void {
  const wedges = brownWedges(x, y, w, h);
  for (const p of PRIMARIES) {
    if (!(paint & p)) continue;
    g.fillStyle(PAINT[p]!, 1);
    g.fillPoints(wedges[p].map(([px, py]) => new Phaser.Math.Vector2(px, py)), true);
  }
  g.lineStyle(Math.max(1, w / 24), THEME.ink, 0.35);
  for (const p of PRIMARIES) {
    const [[cx, cy], [ex, ey]] = wedges[p] as [readonly [number, number], readonly [number, number]];
    g.lineBetween(cx, cy, ex, ey);
  }
}

const vec = (pts: readonly Point[]) => pts.map(([x, y]) => new Phaser.Math.Vector2(x, y));

/** Outline of a drop in dashes (#293): where paint would land, not paint yet. `offset` walks the dashes. */
export function drawDashedDrop(g: Phaser.GameObjects.Graphics, x: number, y: number, h: number, color: number, alpha = 1, width = 4, offset = 0): void {
  g.lineStyle(width, color, alpha);
  for (const seg of dashSegments(dropOutline(x, y, h), h * 0.18, h * 0.12, offset, true)) g.strokePoints(vec(seg), false);
}

/** Dashes along any polyline (the key thread of #288, a dashed bucket outline). */
export function drawDashed(g: Phaser.GameObjects.Graphics, points: readonly Point[], dash: number, gap: number, color: number, width: number, alpha = 1, offset = 0, closed = false): void {
  g.lineStyle(width, color, alpha);
  for (const seg of dashSegments(points, dash, gap, offset, closed)) g.strokePoints(vec(seg), false);
}

/** Puts the texts of a tin or a drop (#309) on an illustration; `add` takes each one into the caller's container. */
export function tinTexts(scene: Phaser.Scene, add: (o: Phaser.GameObjects.GameObject) => void, texts: readonly TinText[]): void {
  for (const t of texts) add(label(scene, t.x, t.y, t.value, t.size, t.color));
}

/** A tin of an illustration, with its label. */
export function tinAt(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, add: (o: Phaser.GameObjects.GameObject) => void, spec: TinSpec): void {
  tinTexts(scene, add, drawTin(g, spec));
}

/** Pales a tin that is out of play (it cannot board, it is not won yet): a veil of the colour behind it. */
export function veilTin(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, color: number): void {
  g.fillStyle(color, 0.6);
  g.fillCircle(x, y + size * 0.03, size * 0.56);
}
