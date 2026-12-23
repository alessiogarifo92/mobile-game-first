import type Phaser from 'phaser';
import { FRAME, VIEW, type Layout, type Rect } from '../core/layout';
import { drawDashed } from './ui';
import { circlePoints } from '../core/marks';
import { THEME } from './theme';

/** The still parts of the play screen (#310): the gallery wall with the lamp and the framed picture, and the work table. */
type G = Phaser.GameObjects.Graphics;

/** Wall, light and lamp, then the table: everything behind the picture. */
export function drawRoom(g: G, layout: Layout, screenHeight: number): void {
  const { lamp, tableY } = layout;
  const cx = lamp.x + lamp.w / 2;
  g.fillStyle(THEME.wall, 1);
  g.fillRect(0, 0, VIEW.width, tableY);
  // The light: a wide beam from the lamp to the table.
  g.fillStyle(THEME.paper, 0.65);
  g.beginPath();
  g.moveTo(cx - 84, lamp.y + lamp.h);
  g.lineTo(cx + 84, lamp.y + lamp.h);
  g.lineTo(VIEW.width, tableY);
  g.lineTo(0, tableY);
  g.closePath();
  g.fillPath();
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

/** The picture's frame with its gold mat, the paper inside, and the chevrons that tell which way the tins ride. */
export function drawFrame(g: G, layout: Layout): void {
  const { canvas: c, frame: f } = layout;
  g.fillStyle(THEME.wallShadow, 0.6);
  g.fillRoundedRect(f.x + 4, f.y + 12, f.w, f.h, 8);
  g.fillStyle(THEME.ink, 1);
  g.fillRoundedRect(f.x, f.y, f.w, f.h, 8);
  g.fillStyle(THEME.gold, 1);
  g.fillRect(c.x - 11, c.y - 11, c.w + 22, c.h + 22);
  g.fillStyle(THEME.paper, 1);
  g.fillRect(c.x - 5, c.y - 5, c.w + 10, c.h + 10);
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

/** The paper tray with an empty place per waiting slot. */
export function drawTray(g: G, layout: Layout): void {
  const { tray, slots } = layout;
  g.fillStyle(THEME.tinShadow, 0.45);
  g.fillRoundedRect(tray.x + 2, tray.y + 7, tray.w, tray.h, tray.h / 2);
  g.fillStyle(THEME.tray, 1);
  g.fillRoundedRect(tray.x, tray.y, tray.w, tray.h, tray.h / 2);
  g.lineStyle(4, THEME.beltDark, 1);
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
