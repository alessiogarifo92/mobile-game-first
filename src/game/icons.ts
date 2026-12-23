import Phaser from 'phaser';
import { BLUE, RED, YELLOW } from '../core/colors';
import { MIN_TOUCH } from '../core/layout';
import { PAINT, THEME } from './theme';
import { onTap } from './ui';

/** Icons drawn in code (#310), so they look the same on every phone; a text glyph changes with the system font. */
export type IconId = 'back' | 'legend' | 'soundOn' | 'soundOff' | 'retry';

/** Width of a round header button: 44 px on a 360 px phone. */
export const ICON_BUTTON = MIN_TOUCH;

const vec = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y]) => new Phaser.Math.Vector2(x, y));

function arc(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, from: number, to: number): void {
  g.beginPath();
  g.arc(x, y, r, from, to);
  g.strokePath();
}

/** Draws an icon about 44 units wide, centred on the origin of `g`. */
export function drawIcon(g: Phaser.GameObjects.Graphics, id: IconId): void {
  const ink = THEME.ink;
  if (id === 'back') {
    g.lineStyle(7, ink, 1);
    g.strokePoints(vec([[8, -18], [-10, 0], [8, 18]]), false);
    g.fillStyle(ink, 1);
    for (const [x, y] of [[8, -18], [-10, 0], [8, 18]] as const) g.fillCircle(x, y, 3.5);
  } else if (id === 'legend') {
    // The three colour signs: the button opens the sheet that explains the signs.
    g.lineStyle(3, ink, 1);
    g.fillStyle(PAINT[RED]!, 1);
    g.fillCircle(0, -14, 10);
    g.strokeCircle(0, -14, 10);
    const tri = vec([[-14, 3], [-2, 23], [-26, 23]]);
    g.fillStyle(PAINT[YELLOW]!, 1);
    g.fillPoints(tri, true);
    g.strokePoints(tri, true);
    g.fillStyle(PAINT[BLUE]!, 1);
    g.fillRect(5, 5, 18, 18);
    g.strokeRect(5, 5, 18, 18);
  } else if (id === 'retry') {
    g.lineStyle(6, ink, 1);
    arc(g, 0, 0, 18, -0.6, 4.4);
    g.fillStyle(ink, 1);
    g.fillPoints(vec([[23, -24], [23, -2], [2, -8]]), true);
  } else {
    g.fillStyle(ink, 1);
    g.fillPoints(vec([[-23, -8], [-13, -8], [-1, -19], [-1, 19], [-13, 8], [-23, 8]]), true);
    g.lineStyle(5, ink, 1);
    if (id === 'soundOn') {
      arc(g, 1, 0, 11, -0.9, 0.9);
      arc(g, 1, 0, 21, -0.9, 0.9);
    } else {
      // Muted: no waves and a bar across the speaker, so the state never rests on a fainter colour alone.
      g.lineStyle(11, THEME.paper, 1);
      g.lineBetween(-20, 22, 20, -22);
      g.lineStyle(5, ink, 1);
      g.lineBetween(-20, 22, 20, -22);
    }
  }
}

/** A round button with a drawn icon, 44 px wide on the smallest phone. `setIcon` swaps the drawing. */
export function iconButton(scene: Phaser.Scene, x: number, y: number, id: IconId, onClick: () => void, name: string): { container: Phaser.GameObjects.Container; setIcon: (id: IconId) => void } {
  const r = ICON_BUTTON / 2;
  const plate = scene.add.graphics();
  plate.fillStyle(THEME.paper, 1);
  plate.fillCircle(0, 0, r);
  plate.lineStyle(3, THEME.beltDark, 1);
  plate.strokeCircle(0, 0, r - 1.5);
  const icon = scene.add.graphics();
  drawIcon(icon, id);
  const zone = scene.add.zone(0, 0, ICON_BUTTON, ICON_BUTTON);
  onTap(scene, zone, onClick);
  const container = scene.add.container(x, y, [plate, icon, zone]).setName(name);
  return {
    container,
    setIcon: (next) => {
      icon.clear();
      drawIcon(icon, next);
    },
  };
}
