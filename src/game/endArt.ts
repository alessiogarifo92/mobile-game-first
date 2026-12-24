import type Phaser from 'phaser';
import type { Level } from '../core/level';
import { VIEW } from '../core/layout';
import type { JamTray } from '../core/jamScreen';
import type { WinScreenLayout } from '../core/winScreen';
import { drawFrame, drawNameCard, drawRoom, drawTray } from './playArt';
import { THEME } from './theme';
import { drawCell, drawPicture } from './ui';

/** What the win and jam screens are drawn with (#311). Shapes only: the scene adds the texts, the tins and the taps. */
type G = Phaser.GameObjects.Graphics;

/** The wall with its lamp, the framed painting, finished, and the table. */
export function drawWinRoom(g: G, L: WinScreenLayout, level: Level, screenHeight: number): void {
  drawRoom(g, L, screenHeight);
  drawFrame(g, L, false);
  level.targets.forEach((target, i) => {
    if (!target) return;
    const x = L.canvas.x + (i % level.width) * L.cell;
    const y = L.canvas.y + Math.floor(i / level.width) * L.cell;
    drawCell(g, x + 1, y + 1, L.cell - 2, L.cell - 2, target, target, false);
  });
}

/** The room's ten paintings: done ones framed in ink with their picture, the others as pale empty frames. */
export function drawRoomStrip(g: G, strip: WinScreenLayout['strip'], room: readonly { level: Level; done: boolean }[]): void {
  room.forEach(({ level, done }, i) => {
    const x = strip.x + i * strip.step;
    const { y, size } = strip;
    g.fillStyle(done ? THEME.ink : THEME.beltDark, 1);
    g.fillRoundedRect(x, y, size, size, 3);
    g.fillStyle(done ? THEME.paper : THEME.canvasBack, 1);
    g.fillRect(x + 5, y + 5, size - 10, size - 10);
    if (done) drawPicture(g, level, x + 9, y + 9, size - 18, true);
  });
}

/** The paper that says what the finished stage gave: a name card with a gold rim. */
export function drawRewardCard(g: G, reward: NonNullable<WinScreenLayout['reward']>): void {
  const { rect } = reward;
  drawNameCard(g, rect);
  g.lineStyle(4, THEME.gold, 1);
  g.strokeRoundedRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 6);
}

/** The full tray in red and an arrow to the tin that found no place. */
export function drawJamTray(g: G, jam: JamTray): void {
  drawTray(g, jam, true);
  const { x, y } = jam.arrow;
  const tip = [[x - 8, y - 24], [x + 8, y], [x - 8, y + 24]] as const;
  g.lineStyle(9, THEME.alert, 1);
  g.strokePoints(tip.map(([px, py]) => ({ x: px, y: py })) as Phaser.Math.Vector2[], false);
  g.fillStyle(THEME.alert, 1);
  for (const [px, py] of tip) g.fillCircle(px, py, 4.5);
}

/** The paper panel that comes up from the bottom edge, with its red top line. */
export function drawJamSheet(g: G, top: number, screenHeight: number): void {
  g.fillStyle(THEME.paper, 1);
  g.fillRect(0, top, VIEW.width, screenHeight - top);
  g.fillStyle(THEME.alert, 1);
  g.fillRect(0, top, VIEW.width, 9);
}

/** The red label under the picture: how much is missing. */
export function drawMissingLabel(g: G, x: number, y: number, w: number, h: number): void {
  g.fillStyle(THEME.alertLabel, 1);
  g.fillRoundedRect(x, y, w, h, 6);
}
