/**
 * Where everything goes on the win screen (#311): the finished painting on the wall under its lamp, the name card, the
 * room's strip of ten small paintings, and on the table the buttons. A stage that gives a bucket style adds a reward card
 * (#153) above the strip. Pure and shared by the scene, its published state and the mockup, so tests tap what is drawn.
 */
import { BLUE, RED, YELLOW } from './colors';
import { TALL_FROM, VIEW, type Point, type Rect } from './layout';

export interface WinScreenInput {
  /** The picture, in cells. */
  width: number;
  height: number;
  screenHeight: number;
  /** A stage was just finished and gives a bucket style. */
  reward: boolean;
  /** Two buttons on the table; one when both would lead to the same place. */
  second: boolean;
}

export interface WinScreenLayout {
  /** The names `drawRoom` and `drawFrame` use, as on the play screen. */
  tall: boolean;
  lamp: Rect;
  frame: Rect;
  canvas: Rect;
  cell: number;
  tableY: number;
  card: Rect;
  /** Centre lines of the card's three texts. */
  cardLines: [number, number, number];
  /** The reward card, its three tins and its "use it now" button; the text goes in `text`. */
  reward: { rect: Rect; tins: Point[]; tinSize: number; text: Rect; use: Rect } | null;
  /** The room's strip: its left edge, top, the side of a small painting, and the centre line of the text under it. */
  strip: { x: number; y: number; size: number; step: number; textY: number };
  next: Rect;
  secondary: Rect | null;
}

const MARGIN = 44;
/** The frame around the picture, gold mat included: thinner than on the play screen, no tin rides on it any more. */
export const WIN_FRAME = 33;
/** The lamp's gold bar. */
const LAMP = { w: 276, h: 20 };
/** Widest painting, frame included. */
const FRAME_MAX = VIEW.width - 16;
const REWARD_H = 160;
const THUMB = 54;

export function winScreenLayout(input: WinScreenInput): WinScreenLayout {
  const screen = Math.max(VIEW.height, input.screenHeight);
  // 0 on every short phone, 1 from 1600 units up; in between each gap grows with the screen.
  const grow = Math.max(0, Math.min(1, (screen - TALL_FROM) / 180));
  const size = (from: number, to: number) => Math.round(from + (to - from) * grow);
  const w = VIEW.width - 2 * MARGIN;

  // The table, from the bottom edge up.
  const secondary = input.second ? { x: MARGIN, y: screen - size(20, 68) - size(88, 96), w, h: size(88, 96) } : null;
  const nextH = size(96, 114);
  const next = { x: MARGIN, y: (secondary ? secondary.y - size(12, 26) : screen - size(28, 78)) - nextH, w, h: nextH };
  const tableY = next.y - size(22, 62);

  // The wall, from the table up: the strip, the reward, the name card.
  const textY = tableY - size(32, 46);
  const strip = { x: MARGIN, y: textY - 22 - THUMB, size: THUMB, step: (w - THUMB) / 9, textY };
  const gap = size(18, 34);
  const rewardRect = input.reward ? { x: 24, y: strip.y - gap - REWARD_H, w: VIEW.width - 48, h: REWARD_H } : null;
  const cardH = size(168, 210);
  const lowest = { x: 88, y: (rewardRect ?? strip).y - gap - cardH, w: VIEW.width - 176, h: cardH };

  // Lamp, painting and name card take the rest; what a low painting leaves is shared between the gaps around them.
  const top = size(28, 64);
  const drop = size(14, 34);
  const room = lowest.y - size(22, 40) - top - LAMP.h - drop;
  const cell = Math.floor(Math.min((FRAME_MAX - 2 * WIN_FRAME) / input.width, (room - 2 * WIN_FRAME) / input.height));
  const cw = cell * input.width;
  const ch = cell * input.height;
  const spare = Math.floor((room - ch - 2 * WIN_FRAME) / 3);
  const lampY = top + spare;
  const card = { ...lowest, y: lowest.y - spare };
  const cardLines: [number, number, number] = [card.y + size(46, 62), card.y + size(104, 124), card.y + size(140, 166)];
  const canvas = { x: (VIEW.width - cw) / 2, y: lampY + LAMP.h + drop + WIN_FRAME, w: cw, h: ch };

  return {
    tall: true, // the cord shows at every height: no header is in its way here
    lamp: { x: (VIEW.width - LAMP.w) / 2, y: lampY, w: LAMP.w, h: LAMP.h },
    frame: { x: canvas.x - WIN_FRAME, y: canvas.y - WIN_FRAME, w: cw + 2 * WIN_FRAME, h: ch + 2 * WIN_FRAME },
    canvas, cell, tableY, card, cardLines, strip, next, secondary,
    reward: rewardRect && {
      rect: rewardRect,
      tins: [0, 1, 2].map((k) => ({ x: rewardRect.x + 62 + k * 84, y: rewardRect.y + REWARD_H / 2 })),
      tinSize: 76,
      text: { x: rewardRect.x + 282, y: rewardRect.y + 12, w: rewardRect.w - 298, h: 60 },
      use: { x: rewardRect.x + 282, y: rewardRect.y + 80, w: rewardRect.w - 298, h: 68 },
    },
  };
}

/** How many of the three paints a picture needs, for the name card. */
export function paintCount(targets: readonly number[]): 1 | 2 | 3 {
  const n = [RED, YELLOW, BLUE].filter((c) => targets.some((target) => (target & c) !== 0)).length;
  return Math.max(1, n) as 1 | 2 | 3;
}
