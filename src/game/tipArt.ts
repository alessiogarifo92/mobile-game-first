import Phaser from 'phaser';
import { BLUE, RED, YELLOW } from '../core/colors';
import { queueTabs } from '../core/marks';
import type { CardTip } from '../core/onboarding';
import { PAINT, THEME, css } from './theme';
import { drawDropOnTin, drawTin } from './tin';
import { cellAt, drawDashedDrop, drawFilm, drawIce, drawStone, drawTunnel, iceCounter, label, tinAt, tinTexts, veilTin } from './ui';

/** Tips whose illustration is shared by the in-game card and How to play (#183): the rules How to play has no base page for. */
export type SharedTipArt = 'ice' | 'film' | 'tunnel' | 'belt' | 'hidden' | 'queue' | 'leftover' | 'stone' | 'iceFilm' | 'iceTunnel' | 'hiddenFilm' | 'hiddenTunnel' | 'allPairs';

export function hasSharedArt(id: CardTip): id is SharedTipArt {
  return id === 'ice' || id === 'film' || id === 'tunnel' || id === 'belt' || id === 'hidden' || id === 'queue' || id === 'leftover' || id === 'stone' || id === 'iceFilm' || id === 'iceTunnel' || id === 'hiddenFilm' || id === 'hiddenTunnel' || id === 'allPairs';
}

/** Horizontal extent of each illustration (belt at 4 buckets), so How to play can scale it to its card. */
export const TIP_ART_WIDTH: Record<SharedTipArt, number> = { ice: 370, film: 400, tunnel: 420, belt: 370, hidden: 390, queue: 320, leftover: 520, stone: 300, iceFilm: 400, iceTunnel: 420, hiddenFilm: 420, hiddenTunnel: 440, allPairs: 460 };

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
  const sq = (gx: number, gy: number, fill: number) => {
    g.fillStyle(fill, 1);
    g.fillRoundedRect(gx - 24, gy - 24, 48, 48, THEME.radius.cell);
  };
  if (id === 'ice') {
    // Frozen (its counter: one hit breaks it) → ice broken → painted.
    const y = y0 + 200;
    cellAt(g, cx - 160, y, 48, RED, 0);
    drawIce(g, cx - 160 - 24, y - 24, 48, 48);
    const counter = iceCounter(scene, cx - 160 - 24, y - 24, 48, 48);
    if (counter) add(counter);
    cellAt(g, cx, y, 48, RED, 0);
    cellAt(g, cx + 160, y, 48, RED, RED);
    add(label(scene, cx - 80, y, '●→', THEME.type.sm, css(PAINT[RED]!)));
    add(label(scene, cx + 80, y, '●→', THEME.type.sm, css(PAINT[RED]!)));
  } else if (id === 'film') {
    // A red pixel under a blue film: a blue shot tears the film off, then a red shot paints the pixel (#98).
    const y = y0 + 200;
    cellAt(g, cx - 170, y, 48, RED, 0);
    drawFilm(g, cx - 170 - 24, y - 24, 48, 48, BLUE);
    add(label(scene, cx - 85, y, '■→', THEME.type.sm, css(PAINT[BLUE]!)));
    cellAt(g, cx, y, 48, RED, 0);
    add(label(scene, cx + 85, y, '●→', THEME.type.sm, css(PAINT[RED]!)));
    cellAt(g, cx + 170, y, 48, RED, RED);
  } else if (id === 'iceFilm') {
    // The pair of stage 43 (#268): an iced red pixel (two red hits) beside a red pixel under a blue film (a blue hit, then red).
    const y = y0 + 180;
    cellAt(g, cx - 130, y, 48, RED, 0);
    drawIce(g, cx - 130 - 24, y - 24, 48, 48);
    const counter = iceCounter(scene, cx - 130 - 24, y - 24, 48, 48);
    if (counter) add(counter);
    add(label(scene, cx - 130, y + 60, '●●', THEME.type.sm, css(PAINT[RED]!)));
    add(label(scene, cx, y, '+', THEME.type.md));
    cellAt(g, cx + 130, y, 48, RED, 0);
    drawFilm(g, cx + 130 - 24, y - 24, 48, 48, BLUE);
    add(label(scene, cx + 115, y + 60, '■', THEME.type.sm, css(PAINT[BLUE]!)));
    add(label(scene, cx + 145, y + 60, '●', THEME.type.sm, css(PAINT[RED]!)));
  } else if (id === 'iceTunnel') {
    // The pair of stage 45 (#270): an iced red pixel (two red hits) beside a stretch of belt under a tunnel (no shot there).
    const y = y0 + 180;
    cellAt(g, cx - 140, y, 48, RED, 0);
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
    cellAt(g, cx - 175, y, 48, RED, 0);
    sq(cx - 115, y, THEME.hidden);
    add(label(scene, cx - 115, y, '?', THEME.type.md, '#ffffff'));
    add(label(scene, cx - 145, y + 60, '●→?', THEME.type.sm, css(PAINT[RED]!)));
    add(label(scene, cx - 20, y, '+', THEME.type.md));
    cellAt(g, cx + 130, y, 48, RED, 0);
    drawFilm(g, cx + 130 - 24, y - 24, 48, 48, BLUE);
    add(label(scene, cx + 115, y + 60, '■', THEME.type.sm, css(PAINT[BLUE]!)));
    add(label(scene, cx + 145, y + 60, '●', THEME.type.sm, css(PAINT[RED]!)));
  } else if (id === 'hiddenTunnel') {
    // The pair of stage 49 (#274): a "?" beside a red pixel (finish the red one, the "?" opens) + a stretch of belt
    // under a tunnel (no shot there).
    const y = y0 + 180;
    cellAt(g, cx - 195, y, 48, RED, 0);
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
    cellAt(g, cx - 190, y, 48, RED, 0);
    drawIce(g, cx - 190 - 24, y - 24, 48, 48);
    const counter = iceCounter(scene, cx - 190 - 24, y - 24, 48, 48);
    if (counter) add(counter);
    add(label(scene, cx - 190, y + 60, '●●', THEME.type.sm, css(PAINT[RED]!)));
    cellAt(g, cx - 100, y, 48, RED, 0);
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
    for (const bx of [cx - 160, cx + 160]) tinAt(scene, g, add, { x: bx, y, size: 50, color: RED });
    add(label(scene, cx - 112, y, '→', THEME.type.sm));
    add(label(scene, cx + 112, y, '→', THEME.type.sm));
    add(label(scene, cx, y - band / 2 - 26, '✕', THEME.type.md, THEME.inkCss));
  } else if (id === 'belt') {
    // As many buckets as the belt holds, then one more that cannot board.
    const n = Math.min(beltCapacity, 5);
    const y = y0 + 200;
    const colors = [RED, YELLOW, BLUE];
    const left = cx - (n * 80) / 2;
    for (let k = 0; k <= n; k++) tinAt(scene, g, add, { x: left + k * 80, y, size: 60, color: colors[k % 3]! });
    veilTin(g, left + n * 80, y, 60, THEME.paper);
    add(label(scene, left + n * 80, y, '✕', THEME.type.md, THEME.inkCss));
  } else if (id === 'hidden') {
    // "?" next to a pixel: finish the neighbour, the colour shows.
    const y = y0 + 200;
    cellAt(g, cx - 200, y, 48, RED, 0);
    sq(cx - 140, y, THEME.hidden);
    add(label(scene, cx - 140, y, '?', THEME.type.md, '#ffffff'));
    add(label(scene, cx - 30, y, '→', THEME.type.lg));
    cellAt(g, cx + 80, y, 48, RED, RED);
    cellAt(g, cx + 140, y, 48, BLUE, 0);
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
    cellAt(g, pixelX, ya, 48, RED, 0, false); // the ✕ takes the middle
    add(label(scene, pixelX, ya, '✕', THEME.type.md, THEME.inkCss));
    drawStone(g, stoneX - 24, yb - 24, 48, 48);
    cellAt(g, pixelX, yb, 48, RED, RED);
    add(label(scene, cx + 90, yb, '←●', THEME.type.sm, css(PAINT[RED]!)));
  } else if (id === 'queue') {
    // A column shows three buckets and two tabs under them (#288): two more wait behind them, out of sight.
    const colX = cx - 110;
    g.fillStyle(THEME.ink, 0.06);
    g.fillRoundedRect(colX - 34, y0 + 104, 68, 140, THEME.radius.jar);
    [RED, YELLOW, BLUE].forEach((col, k) => tinAt(scene, g, add, { x: colX, y: y0 + 130 + k * 46, size: k === 0 ? 48 : 38, color: col }));
    for (const tab of queueTabs(2, 56, 8, 12)) {
      g.fillStyle(THEME.beltDark, 1);
      g.fillRoundedRect(colX + tab.x, y0 + 252 + tab.y, tab.w, tab.h, tab.h / 2);
      g.lineStyle(2, THEME.subColor, 1);
      g.strokeRoundedRect(colX + tab.x, y0 + 252 + tab.y, tab.w, tab.h, tab.h / 2);
    }
    add(label(scene, cx, y0 + 190, '=', THEME.type.lg));
    // Two bare tins: how many wait is known, not their colour.
    for (const bx of [cx + 90, cx + 150]) {
      drawTin(g, { x: bx, y: y0 + 190, size: 46, color: RED, ammo: 0 });
      veilTin(g, bx, y0 + 190, 46, THEME.paper);
    }
    add(label(scene, cx + 120, y0 + 236, '2', THEME.type.sm, THEME.subCss));
  } else {
    // A bucket of 4 finds only 3 pixels of its colour in reach: 1 shot of paint comes back, the white drop with "1" (#293).
    const y = y0 + 190;
    const bucket = (bx: number, ammo: number) => tinAt(scene, g, add, { x: bx, y, size: 72, color: RED, ammo, start: 4 });
    bucket(cx - 222, 4);
    add(label(scene, cx - 168, y, '→', THEME.type.md));
    [0, 1, 2].forEach((k) => cellAt(g, cx - 126 + k * 50, y, 48, RED, RED));
    add(label(scene, cx + 16, y, '→', THEME.type.md));
    bucket(cx + 74, 1);
    tinTexts(scene, add, [drawDropOnTin(g, cx + 74, y, 72, 1, 44)]);
    // Then the warning (#176, a sign since #293): the last free waiting slot, with the dashed drop that will take it.
    const sx = cx + 208;
    g.lineStyle(5, THEME.alert, 1);
    g.strokeCircle(sx, y, 38);
    drawDashedDrop(g, sx, y, 46, THEME.alert, 1, 4);
  }
}
