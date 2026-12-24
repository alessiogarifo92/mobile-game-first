import Phaser from 'phaser';
import { BLUE, RED, YELLOW } from '../core/colors';
import { MIN_TOUCH } from '../core/layout';
import { PAINT, THEME } from './theme';
import { onTap } from './ui';

/** Icons drawn in code (#310), so they look the same on every phone; a text glyph changes with the system font. */
export type IconId = 'back' | 'legend' | 'soundOn' | 'soundOff' | 'retry' | 'next' | 'plus';

/** Width of a round header button: 44 px on a 360 px phone. */
export const ICON_BUTTON = MIN_TOUCH;

const vec = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y]) => new Phaser.Math.Vector2(x, y));

function arc(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, from: number, to: number): void {
  g.beginPath();
  g.arc(x, y, r, from, to);
  g.strokePath();
}

/** Draws an icon about 44 units wide, centred on the origin of `g`; `ink` is its colour, paper on a dark button (#311). */
export function drawIcon(g: Phaser.GameObjects.Graphics, id: IconId, ink: number = THEME.ink): void {
  if (id === 'back') {
    g.lineStyle(7, ink, 1);
    g.strokePoints(vec([[8, -18], [-10, 0], [8, 18]]), false);
    g.fillStyle(ink, 1);
    for (const [x, y] of [[8, -18], [-10, 0], [8, 18]] as const) g.fillCircle(x, y, 3.5);
  } else if (id === 'next' || id === 'plus') {
    const lines = id === 'next' ? [[[-16, 0], [16, 0]], [[4, -12], [16, 0], [4, 12]]] as const : [[[-16, 0], [16, 0]], [[0, -16], [0, 16]]] as const;
    g.lineStyle(6, ink, 1);
    g.fillStyle(ink, 1);
    for (const pts of lines) {
      g.strokePoints(vec(pts), false);
      for (const [x, y] of pts) g.fillCircle(x, y, 3);
    }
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
      // Muted: a cross in the place of the waves, so the state never rests on a fainter colour alone.
      g.lineBetween(8, -8, 24, 8);
      g.lineBetween(8, 8, 24, -8);
    }
  }
}

/** Room the hand of `drawHand` takes on the side it comes from. */
export const HAND_W = 62;

/**
 * The pointing hand of the guide and of the hint (#310), drawn in code because the emoji changes from phone to phone.
 * The fingertip is the origin of `g`; `side` 1 is a hand that comes from the lower right, -1 from the lower left.
 */
export function drawHand(g: Phaser.GameObjects.Graphics, side: 1 | -1): void {
  // x, y, w, h, corner: finger, palm, the three folded fingers, thumb. The finger points straight up; the turn is below.
  const parts = [[-8, 0, 16, 44, 8], [-8, 32, 44, 36, 12], [6, 25, 13, 20, 6], [17, 28, 12, 18, 6], [27, 32, 10, 16, 5], [-19, 37, 20, 15, 7]] as const;
  g.fillStyle(THEME.ink, 1);
  for (const [x, y, w, h, r] of parts) g.fillRoundedRect(x - 4, y - 4, w + 8, h + 8, r + 4);
  g.fillStyle(THEME.paper, 1);
  for (const [x, y, w, h, r] of parts) g.fillRoundedRect(x, y, w, h, r);
  g.lineStyle(3, THEME.ink, 1);
  for (const x of [7, 18, 28]) g.lineBetween(x, 32, x, 45);
  g.setScale(side, 1).setRotation(-side * 0.6);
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
