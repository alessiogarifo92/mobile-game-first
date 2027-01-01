import type Phaser from 'phaser';
import { VIEW, type Point, type Rect } from '../core/layout';
import type { RoomLayout, ShareCardLayout } from '../core/gallery';
import type { Level } from '../core/level';
import { TITLE_MIN_SIZE, fitHeaderTitle } from '../core/mapLayout';
import { makeQr } from '../core/qr';
import { THEME } from './theme';
import { cellAt, drawPicture, textStyle } from './ui';
import { density } from './view';

/** What the gallery map and the museum plan are drawn with (#312): paintings, canvases, easel, table, buttons. */

type G = Phaser.GameObjects.Graphics;
type Pair = readonly [number, number];
/** One unit of the approved mockup (390 wide) in logical units. */
const S = VIEW.width / 390;

/** Phaser takes plain points; the type asks for its vector class. */
const vec = (pts: readonly Pair[]) => pts.map(([x, y]) => ({ x, y })) as Phaser.Math.Vector2[];

function polyline(g: G, pts: readonly Pair[], width: number, color: number): void {
  g.lineStyle(width, color, 1);
  g.strokePoints(vec(pts), false);
  g.fillStyle(color, 1);
  for (const [x, y] of pts) g.fillCircle(x, y, width / 2); // round joints and ends
}

/** The shadow falls less under a small painting, or it would reach the name below it on the plan. */
function shadow(g: G, r: Rect): void {
  const k = r.w < 60 * S ? 0.4 : 1;
  g.fillStyle(THEME.wallShadow, 0.6);
  g.fillRoundedRect(r.x + 2 * S * k, r.y + 5 * S * k, r.w, r.h, 4);
}

/** A finished level, hung: its picture on a paper mat in an ink frame, gold for a boss. */
export function drawPainting(g: G, level: Level, r: Rect): void {
  shadow(g, r);
  g.fillStyle(level.boss ? THEME.gold : THEME.ink, 1);
  g.fillRoundedRect(r.x, r.y, r.w, r.h, 4);
  const f = Math.min(7 * S, r.w * 0.09);
  g.fillStyle(THEME.paper, 1);
  g.fillRect(r.x + f, r.y + f, r.w - 2 * f, r.h - 2 * f);
  const side = Math.min(r.w, r.h) - 2 * f - Math.min(10 * S, r.w * 0.12);
  drawPicture(g, level, r.x + (r.w - side) / 2, r.y + (r.h - side) / 2, side, true);
}

/** A level not painted yet: a canvas turned to the wall. Its frame is ink when it can be opened, pale when it is locked. */
export function drawTurnedCanvas(g: G, r: Rect, look: { boss: boolean; hard: boolean; open: boolean }): void {
  shadow(g, r);
  const f = Math.min(9 * S, r.w * 0.12);
  g.fillStyle(look.boss ? THEME.gold : look.open ? THEME.ink : THEME.beltDark, 1);
  g.fillRoundedRect(r.x, r.y, r.w, r.h, 4);
  g.fillStyle(THEME.canvasBack, 1);
  g.fillRect(r.x + f, r.y + f, r.w - 2 * f, r.h - 2 * f);
  g.fillStyle(THEME.beltDark, 1);
  g.fillRect(r.x + r.w / 2 - 3.5 * S, r.y + f, 7 * S, r.h - 2 * f);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  g.fillStyle(THEME.paper, 1);
  g.fillCircle(cx, cy, 17 * S);
  if (!look.hard) return;
  // The "hard" diamond (#73): a shape, so it does not rest on colour; pale like the number while locked.
  for (const [d, color] of [[9 * S, THEME.paper], [6.5 * S, look.open ? THEME.ink : THEME.subColor]] as const) {
    const x = cx + 15 * S, y = cy + 14 * S;
    g.fillStyle(color, 1);
    g.fillPoints(vec([[x - d, y], [x, y - d], [x + d, y], [x, y + d]]), true);
  }
}

/** Today's level on the lit easel: its canvas shows every pixel still to paint, with the signs of the colours it needs. */
export function drawEasel(g: G, level: Level, easel: RoomLayout['easel'], cardWidth: number): void {
  const { canvas: c, lampY, floorY, card } = easel;
  const mid = c.x + c.w / 2;
  g.fillStyle(THEME.paper, 0.65);
  g.fillPoints(vec([[mid - 38 * S, lampY + 14 * S], [mid + 38 * S, lampY + 14 * S], [mid + 103 * S, floorY], [mid - 103 * S, floorY]]), true);
  g.fillStyle(THEME.ink, 1);
  g.fillRect(mid - 2 * S, lampY - 18 * S, 4 * S, 18 * S);
  g.fillStyle(THEME.gold, 1);
  g.fillRoundedRect(mid - 40 * S, lampY, 80 * S, 11 * S, 5.5 * S);
  g.lineStyle(2 * S, THEME.ink, 1);
  g.strokeRoundedRect(mid - 40 * S, lampY, 80 * S, 11 * S, 5.5 * S);
  polyline(g, [[mid - 56 * S, floorY + 40 * S], [mid - 10 * S, lampY + 38 * S]], 9 * S, THEME.wood);
  polyline(g, [[mid + 56 * S, floorY + 40 * S], [mid + 8 * S, lampY + 38 * S]], 9 * S, THEME.wood);
  g.fillStyle(THEME.wood, 1);
  g.fillRoundedRect(c.x - 4 * S, c.y + c.h, c.w + 8 * S, 12 * S, 4);
  g.fillStyle(THEME.ink, 1);
  g.fillRoundedRect(c.x, c.y, c.w, c.h, 5);
  g.fillStyle(THEME.paper, 1);
  g.fillRect(c.x + 7 * S, c.y + 7 * S, c.w - 14 * S, c.h - 14 * S);
  const cell = Math.min((c.w - 22 * S) / level.width, (c.h - 22 * S) / level.height);
  const left = mid - (cell * level.width) / 2, top = c.y + c.h / 2 - (cell * level.height) / 2;
  level.targets.forEach((target, i) => {
    if (target) cellAt(g, left + ((i % level.width) + 0.5) * cell, top + (Math.floor(i / level.width) + 0.5) * cell, cell - 2, target, 0);
  });
  g.fillStyle(THEME.beltDark, 1);
  g.fillRoundedRect(mid - cardWidth / 2 + 2, card.y + 3 * S, cardWidth, card.h, 5);
  g.fillStyle(THEME.paper, 1);
  g.fillRoundedRect(mid - cardWidth / 2, card.y, cardWidth, card.h, 5);
}

/** The card that offers to share the game (#324): paper with an ink outline, the QR code on white, the close cross. */
export function drawShareCard(scene: Phaser.Scene, g: G, share: ShareCardLayout, url: string): void {
  const { card, qr: box, close } = share;
  g.fillStyle(THEME.paper, 1);
  g.fillRoundedRect(card.x, card.y, card.w, card.h, THEME.radius.panel);
  g.lineStyle(2 * S, THEME.ink, 1);
  g.strokeRoundedRect(card.x, card.y, card.w, card.h, THEME.radius.panel);
  g.fillStyle(THEME.white, 1);
  g.fillRect(box.x, box.y, box.w, box.h);
  const qr = makeQr(url);
  // Whole pixels of the canvas, or the modules would come out uneven and hard to read.
  const d = density(scene);
  const module = Math.floor((box.w * d) / qr.size) / d;
  const left = Math.round((box.x + (box.w - module * qr.size) / 2) * d) / d, top = Math.round((box.y + (box.h - module * qr.size) / 2) * d) / d;
  g.fillStyle(THEME.ink, 1);
  for (const { x, y, length } of qr.runs) g.fillRect(left + x * module, top + y * module, length * module, module);
  for (const s of [1, -1]) polyline(g, [[close.x - 6 * S, close.y - 6 * S * s], [close.x + 6 * S, close.y + 6 * S * s]], 2.6 * S, THEME.ink);
}

/** A sign that says "QR code": the three corner squares and a few modules. It is not a code to read. */
export function drawQrSign(g: G, x: number, y: number, size: number): void {
  const m = size / 9, left = x - size / 2, top = y - size / 2;
  g.lineStyle(m * 0.9, THEME.ink, 1);
  g.fillStyle(THEME.ink, 1);
  for (const [cx, cy] of [[0, 0], [5.5, 0], [0, 5.5]] as const) {
    g.strokeRect(left + (cx + 0.45) * m, top + (cy + 0.45) * m, 2.6 * m, 2.6 * m);
    g.fillRect(left + (cx + 1.35) * m, top + (cy + 1.35) * m, 0.8 * m, 0.8 * m);
  }
  for (const [cx, cy] of [[5.5, 5.5], [7.5, 5.5], [6.5, 6.5], [5.5, 7.5], [7.5, 7.5]] as const) g.fillRect(left + cx * m, top + cy * m, m, m);
}

/** An arrow head that says the row opens something. */
export function drawChevron(g: G, x: number, y: number): void {
  polyline(g, [[x - 5, y - 14], [x + 7, y], [x - 5, y + 14]], 6, THEME.ink);
}

/** The share sign, three dots joined, centred on (x, y). */
export function drawShareIcon(g: G, x: number, y: number, size: number, color: number): void {
  const k = size / 24;
  const dots = [[-6, 0], [6, -7], [6, 7]] as const;
  for (const [dx, dy] of dots.slice(1)) polyline(g, [[x - 6 * k, y], [x + dx * k, y + dy * k]], 2 * k, color);
  g.fillStyle(color, 1);
  for (const [dx, dy] of dots) g.fillCircle(x + dx * k, y + dy * k, 3 * k);
}

/** The table at the bottom of a room, from `y` down. */
export function drawTable(g: G, y: number, viewHeight: number): void {
  g.fillStyle(THEME.wallShadow, 0.45);
  g.fillRect(0, y - 5 * S, VIEW.width, 5 * S);
  g.fillStyle(THEME.belt, 1);
  g.fillRect(0, y, VIEW.width, viewHeight - y);
  g.fillStyle(THEME.tableEdge, 1);
  g.fillRect(0, y, VIEW.width, 6 * S);
}

/** The door to a neighbouring room: a paper tab that runs off the edge of the screen, with an arrow. Its name is a text. */
export function drawDoor(g: G, r: Rect, side: 'prev' | 'next'): void {
  const d = side === 'prev' ? 1 : -1;
  g.fillStyle(THEME.wallShadow, 0.6);
  g.fillRoundedRect(r.x + d * S, r.y + 3 * S, r.w, r.h, 10 * S);
  g.fillStyle(THEME.paper, 1);
  g.fillRoundedRect(r.x, r.y, r.w, r.h, 10 * S);
  const x = side === 'prev' ? 12 * S : VIEW.width - 12 * S;
  const y = r.y + r.h / 2;
  polyline(g, [[x + 4 * S * d, y - 7 * S], [x - 3 * S * d, y], [x + 4 * S * d, y + 7 * S]], 3 * S, THEME.ink);
}

/** A round paper button with its icon: the museum plan, the settings, or back. */
export function drawRoundButton(g: G, at: Point, r: number, icon: 'plan' | 'settings' | 'back'): void {
  const { x, y } = at;
  const line = (pts: readonly Pair[], width: number) => polyline(g, pts.map(([px, py]) => [x + px * S, y + py * S] as const), width * S, THEME.ink);
  g.fillStyle(THEME.paper, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(1.5 * S, THEME.beltDark, 1);
  g.strokeCircle(x, y, r);
  if (icon === 'back') line([[4, -8], [-4, 0], [4, 8]], 3);
  else if (icon === 'plan') {
    line([[-9, -6], [-3, -8], [3, -6], [9, -8], [9, 6], [3, 8], [-3, 6], [-9, 8], [-9, -6]], 2.2);
    line([[-3, -8], [-3, 6]], 2.2);
    line([[3, -6], [3, 8]], 2.2);
  } else {
    line([[-8, -5], [8, -5]], 2.6);
    line([[-8, 5], [8, 5]], 2.6);
    g.fillStyle(THEME.ink, 1);
    g.fillCircle(x - 3 * S, y - 5 * S, 3.4 * S);
    g.fillCircle(x + 3 * S, y + 5 * S, 3.4 * S);
  }
}

/** Shrinks, then cuts, a text already on screen until it is at most `width` wide. */
export function fitText(text: Phaser.GameObjects.Text, size: number, width: number): Phaser.GameObjects.Text {
  const fit = fitHeaderTitle(text.text, size, TITLE_MIN_SIZE, width, (s, fontSize) => text.setFontSize(fontSize).setText(s).width);
  return text.setFontSize(fit.fontSize).setText(fit.text);
}

/** A pill with its name: solid ink for the main action, an ink outline on paper for the second one. The caller handles the tap. */
export function drawPill(scene: Phaser.Scene, g: G, r: Rect, name: string, solid: boolean): Phaser.GameObjects.Text {
  g.fillStyle(solid ? THEME.ink : THEME.paper, 1);
  g.fillRoundedRect(r.x, r.y, r.w, r.h, r.h / 2);
  if (!solid) {
    g.lineStyle(2 * S, THEME.ink, 1);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, r.h / 2);
  }
  const size = solid ? THEME.type.md : THEME.type.sm;
  const text = scene.add.text(r.x + r.w / 2, r.y + r.h / 2, name, textStyle(scene, 'head', size, solid ? '#ffffff' : THEME.inkCss)).setOrigin(0.5);
  return fitText(text, size, r.w - 24 * S);
}
