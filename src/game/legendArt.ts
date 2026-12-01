import Phaser from 'phaser';
import { BLUE, RED } from '../core/colors';
import type { LegendId } from '../core/legend';
import { beltLoadMarks, queueTabs, threadPath } from '../core/marks';
import { PAINT, THEME } from './theme';
import { drawSkin } from './skins';
import { brownPixel, drawDashed, drawDashedDrop, drawDrop, drawFilm, drawIce, drawStone, drawTunnel, dropText, iceCounter, keyIcon, label, lockIcon } from './ui';

/** Size of a legend icon: every icon fits a square this wide, centred on its point. */
export const LEGEND_ICON = 64;

/**
 * Draws the sign of one legend row (#293, #288) centred on (x, y), the same way the board draws it, so the sheet shows
 * exactly what the player sees. Shapes go on `g`; texts are created on the scene and handed to `add`.
 */
export function drawLegendIcon(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, add: (o: Phaser.GameObjects.GameObject) => void, id: LegendId, x: number, y: number): void {
  const half = 22;
  const pixel = (fill: number, alpha = 1) => {
    g.fillStyle(fill, alpha);
    g.fillRoundedRect(x - half, y - half, 2 * half, 2 * half, THEME.radius.cell);
  };
  const jar = (fill: number) => {
    g.fillStyle(fill, 1);
    g.fillRoundedRect(x - 26, y - 26, 52, 52, THEME.radius.jar);
    g.lineStyle(3, THEME.ink, 1);
    g.strokeRoundedRect(x - 26, y - 26, 52, 52, THEME.radius.jar);
  };
  switch (id) {
    case 'drop': {
      const fill = PAINT[RED]!;
      drawDrop(g, x, y, 52, fill);
      const at = dropText(fill, y, 52);
      add(label(scene, x, at.y, '2', THEME.type.xs, at.color));
      break;
    }
    case 'urgent':
      g.lineStyle(4, THEME.alert, 1);
      g.strokeRoundedRect(x - 28, y - 28, 56, 56, THEME.radius.jar);
      drawDashedDrop(g, x, y, 38, THEME.ink);
      break;
    case 'tabs': {
      g.fillStyle(THEME.ink, 0.06);
      g.fillRoundedRect(x - 30, y - 30, 60, 26, 8);
      for (const t of queueTabs(3, 52, 7, 11)) {
        g.fillStyle(THEME.beltDark, 1);
        g.fillRoundedRect(x + t.x, y - 2 + t.y, t.w, t.h, t.h / 2);
        g.lineStyle(2, THEME.subColor, 1);
        g.strokeRoundedRect(x + t.x, y - 2 + t.y, t.w, t.h, t.h / 2);
      }
      break;
    }
    case 'belt': {
      const m = beltLoadMarks(x - 32, y, 1, 2, 16, 4, 22);
      g.fillStyle(THEME.belt, 1);
      g.fillRoundedRect(m.belt.x, m.belt.y + 3, m.belt.w, m.belt.h - 6, (m.belt.h - 6) / 2);
      g.lineStyle(2, THEME.ink, 0.7);
      g.strokeRoundedRect(m.belt.x, m.belt.y + 3, m.belt.w, m.belt.h - 6, (m.belt.h - 6) / 2);
      for (const p of m.places) {
        if (p.taken) {
          g.fillStyle(THEME.ink, 0.7);
          g.fillRoundedRect(p.x, p.y, p.w, p.h, 4);
        } else {
          drawDashed(g, [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]], 4, 3, THEME.ink, 2, 0.8, 0, true);
        }
      }
      break;
    }
    case 'key':
      pixel(THEME.emptyPixel);
      pixel(PAINT[RED]!, 0.3);
      keyIcon(g, x, y, 34);
      break;
    case 'lock': {
      const from: [number, number] = [x - 24, y - 20];
      const to: [number, number] = [x + 14, y + 12];
      const path = threadPath(from, to);
      g.lineStyle(6, THEME.gold, 0.9);
      g.strokePoints(path.map(([px, py]) => new Phaser.Math.Vector2(px, py)), false);
      drawDashed(g, path, 5, 6, THEME.ink, 3);
      g.lineStyle(3, THEME.ink, 1);
      g.strokeCircle(from[0], from[1], 5);
      lockIcon(g, to[0], to[1], 28);
      break;
    }
    case 'hidden':
      pixel(THEME.hidden);
      add(label(scene, x, y, '?', THEME.type.md, '#ffffff'));
      break;
    case 'stone':
      drawStone(g, x - half, y - half, 2 * half, 2 * half);
      break;
    case 'ice': {
      pixel(THEME.emptyPixel);
      pixel(PAINT[RED]!, 0.3);
      drawIce(g, x - half, y - half, 2 * half, 2 * half);
      const counter = iceCounter(scene, x - half, y - half, 2 * half, 2 * half);
      if (counter) add(counter);
      break;
    }
    case 'film':
      pixel(THEME.emptyPixel);
      pixel(PAINT[BLUE]!, 0.3);
      drawFilm(g, x - half, y - half, 2 * half, 2 * half, RED);
      break;
    case 'tunnel': {
      const band = 34;
      g.fillStyle(THEME.belt, 1);
      g.fillRoundedRect(x - 32, y - band / 2, 64, band, 8);
      const roof = { x: x - 18, y: y - band / 2 + 3, w: 36, h: band - 6 };
      drawTunnel(g, { pieces: [roof], mouths: [{ x: roof.x - 4, y: y - band / 2, w: 8, h: band }, { x: roof.x + roof.w - 4, y: y - band / 2, w: 8, h: band }] },
        [[x, roof.y + 4, x, roof.y + roof.h - 4]]);
      break;
    }
    case 'brown':
      pixel(THEME.emptyPixel);
      brownPixel(g, x - half, y - half, 2 * half, 2 * half, RED);
      break;
    case 'pattern':
      jar(PAINT[BLUE]!);
      drawSkin(g, 'dots', x, y, 52);
      g.lineStyle(3, THEME.ink, 1);
      g.strokeRoundedRect(x - 26, y - 26, 52, 52, THEME.radius.jar);
      break;
  }
}
