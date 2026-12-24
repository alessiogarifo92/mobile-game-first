import Phaser from 'phaser';
import { FRAME, VIEW, around, clipTo, inflate, type Layout, type Rect } from '../core/layout';
import { drawDashed } from './ui';
import { circlePoints } from '../core/marks';
import { RED } from '../core/colors';
import { THEME, TINT } from './theme';

/**
 * The still parts of the play screen (#310): the gallery wall with the lamp and the framed picture, and the work table.
 * They fill the whole screen on every frame, so no large area is painted twice: nothing is drawn where something opaque
 * goes over it. Painting them in full layers took a third of the frame's time.
 */
type G = Phaser.GameObjects.Graphics;

const fill = (g: G, r: Rect) => g.fillRect(r.x, r.y, r.w, r.h);

/** Wall, light and lamp, then the table: everything around the picture's frame, which `drawFrame` fills. */
export function drawRoom(g: G, layout: Pick<Layout, 'lamp' | 'tableY' | 'frame' | 'tall'>, screenHeight: number): void {
  const { lamp, tableY } = layout;
  const cx = lamp.x + lamp.w / 2;
  // Under the frame's edge only, so its round corners have the wall behind them.
  const wall = around({ x: 0, y: 0, w: VIEW.width, h: tableY }, inflate(layout.frame, -10));
  g.fillStyle(THEME.wall, 1);
  for (const r of wall) fill(g, r);
  // The light: a wide beam from the lamp to the table.
  g.fillStyle(THEME.paper, 0.65);
  const top = lamp.y + lamp.h;
  const beam = [{ x: cx - 84, y: top }, { x: cx + 84, y: top }, { x: VIEW.width, y: tableY }, { x: 0, y: tableY }];
  for (const r of wall) {
    const lit = clipTo(beam, r);
    if (lit.length > 2) g.fillPoints(lit.map((p) => new Phaser.Math.Vector2(p.x, p.y)), true);
  }
  // The lamp hangs from the top edge; on a short screen the level's name is there, so the cord is left out.
  if (layout.tall) {
    g.fillStyle(THEME.ink, 1);
    g.fillRect(cx - 2, 0, 4, lamp.y);
  }
  g.fillStyle(THEME.gold, 1);
  g.fillRoundedRect(lamp.x, lamp.y, lamp.w, lamp.h, lamp.h / 2);
  g.lineStyle(3, THEME.ink, 1);
  g.strokeRoundedRect(lamp.x, lamp.y, lamp.w, lamp.h, lamp.h / 2);
  // The table: a shadow line on the wall, a lit edge, two seams between the planks.
  g.fillStyle(THEME.wallShadow, 0.45);
  g.fillRect(0, tableY - 6, VIEW.width, 6);
  g.fillStyle(THEME.belt, 1);
  g.fillRect(0, tableY, VIEW.width, screenHeight - tableY);
  g.fillStyle(THEME.tableEdge, 1);
  g.fillRect(0, tableY, VIEW.width, 8);
  g.fillStyle(THEME.beltDark, 1);
  for (const k of [1, 2]) g.fillRect(0, Math.round(tableY + (k * (screenHeight - tableY)) / 3), VIEW.width, 3);
}

/**
 * The picture's frame with its gold mat, the paper inside, and the chevrons that tell which way the tins ride. A finished
 * painting (#311) has no chevrons: `riding` false.
 */
export function drawFrame(g: G, layout: Pick<Layout, 'canvas' | 'frame'>, riding = true): void {
  const { canvas: c, frame: f } = layout;
  g.fillStyle(THEME.wallShadow, 0.6);
  // The shadow shows on the right and under the frame.
  const right = f.x + f.w;
  const bottom = f.y + f.h;
  g.fillRoundedRect(right - 16, f.y + 12, 20, f.h - 28, { tl: 0, tr: 8, bl: 0, br: 0 });
  g.fillRoundedRect(f.x + 4, bottom - 16, f.w, 28, { tl: 0, tr: 0, bl: 8, br: 8 });
  const mat = inflate(c, 11);
  const [over, under, left, beside] = around(f, mat) as [Rect, Rect, Rect, Rect];
  g.fillStyle(THEME.ink, 1);
  g.fillRoundedRect(over.x, over.y, over.w, over.h, { tl: 8, tr: 8, bl: 0, br: 0 });
  g.fillRoundedRect(under.x, under.y, under.w, under.h, { tl: 0, tr: 0, bl: 8, br: 8 });
  fill(g, left);
  fill(g, beside);
  const sheet = inflate(c, 5);
  g.fillStyle(THEME.gold, 1);
  for (const r of around(mat, sheet)) fill(g, r);
  g.fillStyle(THEME.paper, 1);
  fill(g, sheet);
  if (!riding) return;
  g.lineStyle(5, THEME.gold, 1);
  g.fillStyle(THEME.gold, 1);
  const chevron = (x: number, y: number, dx: number, dy: number) => {
    g.lineBetween(x - dx * 6 - dy * 9, y - dy * 6 - dx * 9, x + dx * 6, y + dy * 6);
    g.lineBetween(x + dx * 6, y + dy * 6, x - dx * 6 + dy * 9, y - dy * 6 + dx * 9);
    // Round ends: without them the two strokes leave a notch at the tip.
    for (const [px, py] of [[x - dx * 6 - dy * 9, y - dy * 6 - dx * 9], [x + dx * 6, y + dy * 6], [x - dx * 6 + dy * 9, y - dy * 6 + dx * 9]] as const) g.fillCircle(px, py, 2.5);
  };
  const mid = 11 + (FRAME - 11) / 2;
  for (const at of [0.2, 0.5, 0.8]) {
    chevron(c.x + c.w * at, c.y + c.h + mid, 1, 0);
    chevron(c.x + c.w + mid, c.y + c.h * at, 0, -1);
    chevron(c.x + c.w * at, c.y - mid, -1, 0);
    chevron(c.x - mid, c.y + c.h * at, 0, 1);
  }
}

/** The paper tray with an empty place per waiting slot. At a jam (#311) it turns red. */
export function drawTray(g: G, layout: Pick<Layout, 'tray' | 'slots'>, jammed = false): void {
  const { tray, slots } = layout;
  g.fillStyle(THEME.tinShadow, 0.45);
  g.fillRoundedRect(tray.x + 2, tray.y + 7, tray.w, tray.h, tray.h / 2);
  g.fillStyle(jammed ? TINT[RED]! : THEME.tray, 1);
  g.fillRoundedRect(tray.x, tray.y, tray.w, tray.h, tray.h / 2);
  g.lineStyle(jammed ? 7 : 4, jammed ? THEME.alert : THEME.beltDark, 1);
  g.strokeRoundedRect(tray.x, tray.y, tray.w, tray.h, tray.h / 2);
  for (const s of slots) {
    const x = s.x + s.w / 2;
    const y = s.y + s.h / 2;
    g.fillStyle(THEME.trayWell, 1);
    g.fillCircle(x, y, s.w / 2 - 1);
    drawDashed(g, circlePoints(x, y, s.w / 2 - 3, 48), 10, 8, THEME.subColor, 3, 1, 0, true);
  }
}

/** A sheet of paper pinned under the picture. */
export function drawNameCard(g: G, card: Rect): void {
  g.fillStyle(THEME.beltDark, 1);
  g.fillRoundedRect(card.x + 2, card.y + 5, card.w, card.h, 6);
  g.fillStyle(THEME.paper, 1);
  g.fillRoundedRect(card.x, card.y, card.w, card.h, 6);
}
