import Phaser from 'phaser';
import { BLUE, RED, YELLOW } from '../core/colors';
import { queueTabs } from '../core/marks';
import type { CardTip } from '../core/onboarding';
import { PAINT, THEME, css } from './theme';
import { drawDashedDrop, drawDrop, drawFilm, drawIce, drawStone, drawTunnel, dropText, iceCounter, label } from './ui';

/** Tips whose illustration is shared by the in-game card and How to play (#183): the rules How to play has no base page for. */
export type SharedTipArt = 'ice' | 'film' | 'tunnel' | 'belt' | 'hidden' | 'queue' | 'leftover' | 'stone' | 'iceFilm' | 'iceTunnel' | 'hiddenFilm' | 'hiddenTunnel' | 'allPairs';

export function hasSharedArt(id: CardTip): id is SharedTipArt {
  return id === 'ice' || id === 'film' || id === 'tunnel' || id === 'belt' || id === 'hidden' || id === 'queue' || id === 'leftover' || id === 'stone' || id === 'iceFilm' || id === 'iceTunnel' || id === 'hiddenFilm' || id === 'hiddenTunnel' || id === 'allPairs';
}

/** Horizontal extent of each illustration (belt at 4 buckets), so How to play can scale it to its card. */
export const TIP_ART_WIDTH: Record<SharedTipArt, number> = { ice: 370, film: 400, tunnel: 420, belt: 370, hidden: 390, queue: 320, leftover: 500, stone: 300, iceFilm: 400, iceTunnel: 420, hiddenFilm: 420, hiddenTunnel: 440, allPairs: 460 };

/**
 * Draws a tip's illustration around (cx, y0): y0 is the top of the in-game tip card, so the art sits where it always has.
 * Shapes go on `g`; each text object is created on the scene and handed to `add` (the caller's container).
 */
export function drawTipArt(
  scene: Phaser.Scene,
  g: Phaser.GameObjects.Graphics,
  add: (o: Phaser.GameObjects.GameObject) => void,
  id: SharedTipArt,
  cx: number,
  y0: number,
  beltCapacity: number,
): void {
  const sq = (gx: number, gy: number, fill: number, alpha = 1) => {
    g.fillStyle(fill, alpha);
    g.fillRoundedRect(gx - 24, gy - 24, 48, 48, THEME.radius.cell);
  };
  if (id === 'ice') {
    // Frozen (its counter: one hit breaks it) → ice broken → painted.
    const y = y0 + 200;
    sq(cx - 160, y, THEME.emptyPixel);
    sq(cx - 160, y, PAINT[RED]!, 0.3);
    drawIce(g, cx - 160 - 24, y - 24, 48, 48);
    const counter = iceCounter(scene, cx - 160 - 24, y - 24, 48, 48);
    if (counter) add(counter);
    sq(cx, y, THEME.emptyPixel);
    sq(cx, y, PAINT[RED]!, 0.3);
    sq(cx + 160, y, PAINT[RED]!);
    add(label(scene, cx - 80, y, '●→', THEME.type.sm, css(PAINT[RED]!)));
    add(label(scene, cx + 80, y, '●→', THEME.type.sm, css(PAINT[RED]!)));
  } else if (id === 'film') {
    // A red pixel under a blue film: a blue shot tears the film off, then a red shot paints the pixel (#98).
    const y = y0 + 200;
    sq(cx - 170, y, THEME.emptyPixel);
    sq(cx - 170, y, PAINT[RED]!, 0.3);
    drawFilm(g, cx - 170 - 24, y - 24, 48, 48, BLUE);
    add(label(scene, cx - 85, y, '■→', THEME.type.sm, css(PAINT[BLUE]!)));
    sq(cx, y, THEME.emptyPixel);
    sq(cx, y, PAINT[RED]!, 0.3);
    add(label(scene, cx + 85, y, '●→', THEME.type.sm, css(PAINT[RED]!)));
    sq(cx + 170, y, PAINT[RED]!);
  } else if (id === 'iceFilm') {
    // The pair of stage 43 (#268): an iced red pixel (two red hits) beside a red pixel under a blue film (a blue hit, then red).
    const y = y0 + 180;
    sq(cx - 130, y, THEME.emptyPixel);
    sq(cx - 130, y, PAINT[RED]!, 0.3);
    drawIce(g, cx - 130 - 24, y - 24, 48, 48);
    const counter = iceCounter(scene, cx - 130 - 24, y - 24, 48, 48);
    if (counter) add(counter);
    add(label(scene, cx - 130, y + 60, '●●', THEME.type.sm, css(PAINT[RED]!)));
    add(label(scene, cx, y, '+', THEME.type.md));
    sq(cx + 130, y, THEME.emptyPixel);
    sq(cx + 130, y, PAINT[RED]!, 0.3);
    drawFilm(g, cx + 130 - 24, y - 24, 48, 48, BLUE);
    add(label(scene, cx + 115, y + 60, '■', THEME.type.sm, css(PAINT[BLUE]!)));
    add(label(scene, cx + 145, y + 60, '●', THEME.type.sm, css(PAINT[RED]!)));
  } else if (id === 'iceTunnel') {
    // The pair of stage 45 (#270): an iced red pixel (two red hits) beside a stretch of belt under a tunnel (no shot there).
    const y = y0 + 180;
    sq(cx - 140, y, THEME.emptyPixel);
    sq(cx - 140, y, PAINT[RED]!, 0.3);
    drawIce(g, cx - 140 - 24, y - 24, 48, 48);
    const counter = iceCounter(scene, cx - 140 - 24, y - 24, 48, 48);
    if (counter) add(counter);
    add(label(scene, cx - 140, y + 60, '●●', THEME.type.sm, css(PAINT[RED]!)));
    add(label(scene, cx - 50, y, '+', THEME.type.md));
    const band = 56;
    g.fillStyle(THEME.belt, 1);
    g.fillRoundedRect(cx + 10, y - band / 2, 200, band, THEME.radius.jar);
    const roof = { x: cx + 60, y: y - band / 2 + 3, w: 100, h: band - 6 };
    drawTunnel(g, { pieces: [roof], mouths: [{ x: roof.x - 5, y: y - band / 2, w: 10, h: band }, { x: roof.x + roof.w - 5, y: y - band / 2, w: 10, h: band }] },
      [-25, 0, 25].map((dx) => [cx + 110 + dx, roof.y + 6, cx + 110 + dx, roof.y + roof.h - 6]));
    add(label(scene, cx + 110, y + 60, '✕', THEME.type.md, THEME.inkCss));
  } else if (id === 'hiddenFilm') {
    // The pair of stage 47 (#272): a "?" beside a red pixel (finish the red one, the "?" opens) + a red pixel under a
    // blue film (a blue hit tears it, then red paints it).
    const y = y0 + 180;
    sq(cx - 175, y, PAINT[RED]!, 0.3);
    sq(cx - 115, y, THEME.hidden);
    add(label(scene, cx - 115, y, '?', THEME.type.md, '#ffffff'));
    add(label(scene, cx - 145, y + 60, '●→?', THEME.type.sm, css(PAINT[RED]!)));
    add(label(scene, cx - 20, y, '+', THEME.type.md));
    sq(cx + 130, y, THEME.emptyPixel);
    sq(cx + 130, y, PAINT[RED]!, 0.3);
    drawFilm(g, cx + 130 - 24, y - 24, 48, 48, BLUE);
    add(label(scene, cx + 115, y + 60, '■', THEME.type.sm, css(PAINT[BLUE]!)));
    add(label(scene, cx + 145, y + 60, '●', THEME.type.sm, css(PAINT[RED]!)));
  } else if (id === 'hiddenTunnel') {
    // The pair of stage 49 (#274): a "?" beside a red pixel (finish the red one, the "?" opens) + a stretch of belt
    // under a tunnel (no shot there).
    const y = y0 + 180;
    sq(cx - 195, y, PAINT[RED]!, 0.3);
    sq(cx - 135, y, THEME.hidden);
    add(label(scene, cx - 135, y, '?', THEME.type.md, '#ffffff'));
    add(label(scene, cx - 165, y + 60, '●→?', THEME.type.sm, css(PAINT[RED]!)));
    add(label(scene, cx - 60, y, '+', THEME.type.md));
    const band = 56;
    g.fillStyle(THEME.belt, 1);
    g.fillRoundedRect(cx + 10, y - band / 2, 200, band, THEME.radius.jar);
    const roof = { x: cx + 60, y: y - band / 2 + 3, w: 100, h: band - 6 };
    drawTunnel(g, { pieces: [roof], mouths: [{ x: roof.x - 5, y: y - band / 2, w: 10, h: band }, { x: roof.x + roof.w - 5, y: y - band / 2, w: 10, h: band }] },
      [-25, 0, 25].map((dx) => [cx + 110 + dx, roof.y + 6, cx + 110 + dx, roof.y + roof.h - 6]));
    add(label(scene, cx + 110, y + 60, '✕', THEME.type.md, THEME.inkCss));
  } else if (id === 'allPairs') {
    // The finale of stage 50 (#275): the four obstacles of the pairs side by side, an iced pixel, a pixel under a film,
    // a "?" and a stretch of belt under a tunnel; each keeps its own rule.
    const y = y0 + 180;
    sq(cx - 190, y, THEME.emptyPixel);
    sq(cx - 190, y, PAINT[RED]!, 0.3);
    drawIce(g, cx - 190 - 24, y - 24, 48, 48);
    const counter = iceCounter(scene, cx - 190 - 24, y - 24, 48, 48);
    if (counter) add(counter);
    add(label(scene, cx - 190, y + 60, '●●', THEME.type.sm, css(PAINT[RED]!)));
    sq(cx - 100, y, THEME.emptyPixel);
    sq(cx - 100, y, PAINT[RED]!, 0.3);
    drawFilm(g, cx - 100 - 24, y - 24, 48, 48, BLUE);
    add(label(scene, cx - 100, y + 60, '■●', THEME.type.sm, css(PAINT[BLUE]!)));
    sq(cx - 10, y, THEME.hidden);
    add(label(scene, cx - 10, y, '?', THEME.type.md, '#ffffff'));
    add(label(scene, cx - 10, y + 60, '→?', THEME.type.sm, THEME.inkCss));
    const band = 56;
    g.fillStyle(THEME.belt, 1);
    g.fillRoundedRect(cx + 50, y - band / 2, 180, band, THEME.radius.jar);
    const roof = { x: cx + 90, y: y - band / 2 + 3, w: 100, h: band - 6 };
    drawTunnel(g, { pieces: [roof], mouths: [{ x: roof.x - 5, y: y - band / 2, w: 10, h: band }, { x: roof.x + roof.w - 5, y: y - band / 2, w: 10, h: band }] },
      [-25, 0, 25].map((dx) => [cx + 140 + dx, roof.y + 6, cx + 140 + dx, roof.y + roof.h - 6]));
    add(label(scene, cx + 140, y + 60, '✕', THEME.type.md, THEME.inkCss));
  } else if (id === 'tunnel') {
    // A stretch of belt under a roof (#99): the bucket slides in, nothing is shot while it is under there, it comes out
    // the other side. The ✕ over the roof says the lane is blind.
    const y = y0 + 200;
    const band = 56;
    g.fillStyle(THEME.belt, 1);
    g.fillRoundedRect(cx - 210, y - band / 2, 420, band, THEME.radius.jar);
    const roof = { x: cx - 70, y: y - band / 2 + 3, w: 140, h: band - 6 };
    drawTunnel(g, { pieces: [roof], mouths: [{ x: roof.x - 5, y: y - band / 2, w: 10, h: band }, { x: roof.x + roof.w - 5, y: y - band / 2, w: 10, h: band }] },
      [-35, 0, 35].map((dx) => [cx + dx, roof.y + 6, cx + dx, roof.y + roof.h - 6]));
    const jarAt = (bx: number, alpha: number) => {
      g.fillStyle(PAINT[RED]!, alpha);
      g.fillRoundedRect(bx - 22, y - 18, 44, 36, THEME.radius.jar / 2);
      g.lineStyle(2, THEME.ink, alpha);
      g.strokeRoundedRect(bx - 22, y - 18, 44, 36, THEME.radius.jar / 2);
    };
    jarAt(cx - 160, 1);
    jarAt(cx + 160, 0.55);
    add(label(scene, cx - 112, y, '→', THEME.type.sm));
    add(label(scene, cx + 112, y, '→', THEME.type.sm));
    add(label(scene, cx, y - band / 2 - 26, '✕', THEME.type.md, THEME.inkCss));
  } else if (id === 'belt') {
    // As many buckets as the belt holds, then one more that cannot board.
    const n = Math.min(beltCapacity, 5);
    const y = y0 + 200;
    const colors = [RED, YELLOW, BLUE];
    const left = cx - (n * 80) / 2;
    for (let k = 0; k < n; k++) sq(left + k * 80, y, PAINT[colors[k % 3]!]!);
    sq(left + n * 80, y, PAINT[colors[n % 3]!]!, 0.3);
    add(label(scene, left + n * 80, y, '✕', THEME.type.md, THEME.inkCss));
  } else if (id === 'hidden') {
    // "?" next to a pixel: finish the neighbour, the colour shows.
    const y = y0 + 200;
    sq(cx - 200, y, PAINT[RED]!, 0.3);
    sq(cx - 140, y, THEME.hidden);
    add(label(scene, cx - 140, y, '?', THEME.type.md, '#ffffff'));
    add(label(scene, cx - 30, y, '→', THEME.type.lg));
    sq(cx + 80, y, PAINT[RED]!);
    sq(cx + 140, y, THEME.emptyPixel);
    sq(cx + 140, y, PAINT[BLUE]!, 0.3);
  } else if (id === 'stone') {
    // Two lanes through the same stone and pixel (#147). Top: the drop from the left bursts on the stone and the pixel
    // behind stays unpainted (✕). Bottom: the drop from the right meets the pixel first and paints it.
    const ya = y0 + 140;
    const yb = y0 + 220;
    const stoneX = cx - 40;
    const pixelX = cx + 20;
    add(label(scene, cx - 110, ya, '●→', THEME.type.sm, css(PAINT[RED]!)));
    drawStone(g, stoneX - 24, ya - 24, 48, 48);
    g.fillStyle(THEME.stoneDark, 1);
    [[-30, -10, 4], [-34, 6, 3], [-28, 16, 2]].forEach(([dx, dy, r]) => g.fillCircle(stoneX + dx!, ya + dy!, r!));
    sq(pixelX, ya, THEME.emptyPixel);
    sq(pixelX, ya, PAINT[RED]!, 0.3);
    add(label(scene, pixelX, ya, '✕', THEME.type.md, THEME.inkCss));
    drawStone(g, stoneX - 24, yb - 24, 48, 48);
    sq(pixelX, yb, PAINT[RED]!);
    add(label(scene, cx + 90, yb, '←●', THEME.type.sm, css(PAINT[RED]!)));
  } else if (id === 'queue') {
    // A column shows three buckets and two tabs under them (#288): two more wait behind them, out of sight.
    const jarAt = (bx: number, by: number, fill: number, alpha: number) => {
      g.fillStyle(fill, alpha);
      g.fillRoundedRect(bx - 22, by - 18, 44, 36, THEME.radius.jar / 2);
      g.lineStyle(2, THEME.ink, alpha);
      g.strokeRoundedRect(bx - 22, by - 18, 44, 36, THEME.radius.jar / 2);
    };
    const colX = cx - 110;
    g.fillStyle(THEME.ink, 0.06);
    g.fillRoundedRect(colX - 34, y0 + 104, 68, 140, THEME.radius.jar);
    [RED, YELLOW, BLUE].forEach((col, k) => jarAt(colX, y0 + 128 + k * 44, PAINT[col]!, k === 0 ? 1 : 0.55));
    for (const tab of queueTabs(2, 56, 8, 12)) {
      g.fillStyle(THEME.beltDark, 1);
      g.fillRoundedRect(colX + tab.x, y0 + 252 + tab.y, tab.w, tab.h, tab.h / 2);
      g.lineStyle(2, THEME.subColor, 1);
      g.strokeRoundedRect(colX + tab.x, y0 + 252 + tab.y, tab.w, tab.h, tab.h / 2);
    }
    add(label(scene, cx, y0 + 190, '=', THEME.type.lg));
    jarAt(cx + 90, y0 + 190, THEME.hidden, 0.35);
    jarAt(cx + 150, y0 + 190, THEME.hidden, 0.35);
    add(label(scene, cx + 120, y0 + 236, '2', THEME.type.sm, THEME.subCss));
  } else {
    // A bucket of 4 finds only 3 pixels of its colour in reach: 1 shot of paint comes back, the drop with "1" (#293).
    const y = y0 + 190;
    const bucket = (bx: number, n: string) => {
      g.fillStyle(PAINT[RED]!, 1);
      g.fillRoundedRect(bx - 30, y - 30, 60, 60, THEME.radius.jar);
      g.lineStyle(3, THEME.ink, 1);
      g.strokeRoundedRect(bx - 30, y - 30, 60, 60, THEME.radius.jar);
      add(label(scene, bx, y, n, THEME.type.md, '#ffffff'));
    };
    const drop = (dx: number, n: string) => {
      drawDrop(g, dx, y - 52, 44, PAINT[RED]!, THEME.ink, 3);
      const tx = dropText(PAINT[RED]!, y - 52, 44);
      add(label(scene, dx, tx.y, n, THEME.type.xs, tx.color));
    };
    bucket(cx - 240, '4');
    add(label(scene, cx - 180, y, '→', THEME.type.md));
    [0, 1, 2].forEach((k) => sq(cx - 122 + k * 54, y, PAINT[RED]!));
    add(label(scene, cx - 6, y, '→', THEME.type.md));
    bucket(cx + 64, '1');
    drop(cx + 94, '1');
    // Then the warning (#176, a sign since #293): the last free waiting slot, with the dashed drop that will take it.
    const sx = cx + 200;
    g.lineStyle(5, THEME.alert, 1);
    g.strokeRoundedRect(sx - 36, y - 36, 72, 72, THEME.radius.jar);
    drawDashedDrop(g, sx, y, 46, THEME.alert, 1, 4);
  }
}
