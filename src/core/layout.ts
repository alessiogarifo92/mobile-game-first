/** Screen geometry for a level, in the game's logical resolution. Pure so it can be unit-tested. */
export const VIEW = { width: 720, height: 1280 } as const;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  cell: number;
  canvas: Rect;
  /** The ring the tins ride on: the canvas plus `beltThickness` on every side. Wider than the frame, which the tins overhang. */
  belt: Rect;
  beltThickness: number;
  /** The picture's frame (#310), drawn under the tins. */
  frame: Rect;
  /** Centre of each lane on the belt, in belt order. */
  lanes: Point[];
  /** Where shooters wait to board (bottom-left corner of the belt). */
  entry: Point;
  /** The lamp over the picture: its gold bar. */
  lamp: Rect;
  /** Tall screens have a name card and three rows of buckets; short ones neither (#310). */
  tall: boolean;
  /** Where the level's name goes: the card under the frame, or the room between the header's buttons on a short screen. */
  card: Rect;
  /** Where the messages go: over the name card, or in the strip kept free above the table on a short screen. */
  message: Rect;
  /** Where the work table starts: the wall is above. */
  tableY: number;
  /** The paper tray that holds the waiting slots. */
  tray: Rect;
  slots: Rect[];
  columns: Rect[];
  /** Buckets a column shows, and the centre of each, top to bottom. */
  shown: number;
  queueY: number[];
  /** Where the tabs of the hidden buckets start, under the last one shown. */
  tabsY: number;
  /** Width of the tins in each place. */
  tins: { belt: number; slot: number; front: number; queued: number };
}

/** Drawn width of the frame, gold mat included. */
export const FRAME = 62;
/** The header's round buttons end here. */
export const HEADER_BOTTOM = 104;
/** Widest canvas: the tins on the two sides still fit the 720 view. */
const CANVAS_MAX = 552;
/** Tins on the belt: 42 px on a 360 px phone, never under the 30 px they had before. */
const BELT_TIN = { min: 60, max: 84 };
/** Screens from here up get the name card and three rows of buckets. */
export const TALL_FROM = 1420;
/** From here up everything has its full size; between the two it grows with the screen. */
const TALL_FULL = 1600;
const CARD = { w: 360, h: 92 };
/** Room for the tray's side labels ("On the belt", "1 of 2"). */
const TRAY_SIDE = 144;
const TRAY_PAD = 12;
const COLUMN_PITCH = 176;
/** Short screens: the name between the header's inner buttons, and the strip for the messages above the table. */
const HEADER_NAME = { x: 212, y: 20, w: 296, h: 80 };
const STRIP_H = 44;
/** Touch area added around each waiting slot, at least: a slot is then 100 units (50 px on a 360 px phone). */
export const SLOT_HIT_PAD = 8;
/** Smallest comfortable touch target, in real CSS pixels. */
export const MIN_TOUCH_PX = 44;
/** The same target in logical units on the narrowest supported phone (360 CSS px wide): 88. */
export const MIN_TOUCH = MIN_TOUCH_PX * (VIEW.width / 360);

/**
 * How far apart two buckets board the belt, in lanes: a rule of the game, so it keeps the value each level and screen
 * always had, whatever the picture's size on screen is now (#310). It comes from the board as it was drawn before: 54
 * unit tins on a board 600 to 680 units wide, belt included.
 */
export function boardGap(width: number, height: number, screenHeight: number = VIEW.height): number {
  const board = Math.min(680, 600 + (Math.max(VIEW.height, screenHeight) - VIEW.height) / 2);
  return Math.ceil(58 / Math.floor((board - 128) / Math.max(width, height)));
}

/**
 * The play screen (#310): the picture hangs on the wall in its frame, under a lamp, with its name card below; the work
 * table with the tray of waiting slots and the columns of buckets is anchored to the bottom edge, near the thumb. A short
 * screen (under `TALL_FROM`) has no name card and one queued row, so the picture keeps a readable size.
 * `screenHeight` is the real height of the game in logical units (1280 on a 16:9 phone, up to 1700 on tall ones).
 */
export function computeLayout(
  width: number,
  height: number,
  slotCount: number,
  columnCount: number,
  screenHeight: number = VIEW.height,
): Layout {
  const screen = Math.max(VIEW.height, screenHeight);
  const tall = screen >= TALL_FROM;
  const grow = Math.max(0, Math.min(1, (screen - TALL_FROM) / (TALL_FULL - TALL_FROM)));
  const size = (from: number, to: number) => Math.round(from + (to - from) * grow);

  // The table, from the bottom edge up: tabs, the queued rows (two, or one on a short screen), the front row, the tray.
  const front = tall ? size(100, 136) : 108;
  const queued = tall ? size(70, 92) : 72;
  const tabsY = screen - (tall ? 62 : 48);
  const lastQueued = tabsY - (tall ? 6 : 4) - queued / 2;
  const firstQueued = tall ? lastQueued - queued - 14 : lastQueued;
  const queueY = [firstQueued - queued / 2 - (tall ? 16 : 8) - front / 2, firstQueued, ...(tall ? [lastQueued] : [])];
  const slotGap = slotCount > 4 ? 6 : 12;
  const slotRoom = VIEW.width - 2 * TRAY_SIDE - 2 * TRAY_PAD - (slotCount - 1) * slotGap;
  const slot = Math.min(tall ? size(96, 124) : 84, Math.floor(slotRoom / slotCount));
  const slotsWidth = slotCount * slot + (slotCount - 1) * slotGap;
  const trayH = slot + 2 * TRAY_PAD;
  const trayY = queueY[0]! - front / 2 - 24 - trayH;
  const tray = { x: (VIEW.width - slotsWidth) / 2 - TRAY_PAD, y: trayY, w: slotsWidth + 2 * TRAY_PAD, h: trayH };
  const slots = Array.from({ length: slotCount }, (_, i) => ({
    x: tray.x + TRAY_PAD + i * (slot + slotGap),
    y: trayY + TRAY_PAD,
    w: slot,
    h: slot,
  }));
  const tableY = trayY - 14;

  const colW = Math.min(front + 24, COLUMN_PITCH - 8);
  const pitch = Math.min(COLUMN_PITCH, (VIEW.width - 16) / columnCount);
  const colY = queueY[0]! - front / 2 - 8;
  const w = Math.min(colW, pitch - 8);
  const columns = Array.from({ length: columnCount }, (_, i) => ({
    x: VIEW.width / 2 + (i - (columnCount - 1) / 2) * pitch - w / 2,
    y: colY,
    w,
    h: screen - 8 - colY,
  }));

  // The wall: lamp, picture, name card. The picture takes what is left, and picture and card sit centred together.
  const lamp = { x: VIEW.width / 2 - 110, y: tall ? size(120, 142) : HEADER_BOTTOM + 2, w: 220, h: 20 };
  const wallTop = lamp.y + lamp.h + (tall ? 8 : 2);
  const strip = { x: 24, y: tableY - 8 - STRIP_H, w: VIEW.width - 48, h: STRIP_H };
  const gapTin = boardGap(width, height, screenHeight);
  // A tin rides half over the frame and half outside it, and never over the picture.
  const room = (tall ? tableY - 24 - CARD.h - 16 : strip.y - 2) - wallTop;
  const cell = Math.floor(Math.min(CANVAS_MAX / width, (room - 2 * BELT_TIN.max) / height));
  const belt = Math.max(BELT_TIN.min, Math.min(BELT_TIN.max, gapTin * cell));
  const thickness = Math.max(belt, FRAME);
  const cw = cell * width;
  const ch = cell * height;
  const top = wallTop + (room - ch - 2 * thickness) / 2;
  const canvas = { x: (VIEW.width - cw) / 2, y: Math.round(top + thickness), w: cw, h: ch };
  const around = (d: number) => ({ x: canvas.x - d, y: canvas.y - d, w: cw + 2 * d, h: ch + 2 * d });
  const beltRect = around(thickness);
  const card = tall ? { x: (VIEW.width - CARD.w) / 2, y: beltRect.y + beltRect.h + 12, w: CARD.w, h: CARD.h } : { ...HEADER_NAME };

  const half = thickness / 2;
  const lanes: Point[] = [];
  const bottom = canvas.y + ch + half;
  const right = canvas.x + cw + half;
  const topY = canvas.y - half;
  const left = canvas.x - half;
  for (let x = 0; x < width; x++) lanes.push({ x: canvas.x + (x + 0.5) * cell, y: bottom });
  for (let k = 0; k < height; k++) lanes.push({ x: right, y: canvas.y + (height - 1 - k + 0.5) * cell });
  for (let k = 0; k < width; k++) lanes.push({ x: canvas.x + (width - 1 - k + 0.5) * cell, y: topY });
  for (let y = 0; y < height; y++) lanes.push({ x: left, y: canvas.y + (y + 0.5) * cell });

  return {
    cell,
    canvas,
    belt: beltRect,
    beltThickness: thickness,
    frame: around(FRAME),
    lanes,
    entry: { x: left, y: bottom },
    lamp,
    tall,
    card,
    message: tall ? { ...strip, y: card.y + (card.h - 56) / 2, h: 56 } : strip,
    tableY,
    tray,
    slots,
    columns,
    shown: queueY.length,
    queueY,
    tabsY,
    tins: { belt, slot, front, queued },
  };
}

/**
 * Where the drawn hand of the guide and of the hint touches a tin of radius `r` centred on `c` (#310): just off its
 * lower-right rim, so the hand lies in the gap beside the column and hides neither the number nor the next bucket.
 * On the last column it comes from the left. `side` is 1 when the hand is on the right.
 */
export function handSpot(c: Point, r: number, handW: number): Point & { side: 1 | -1 } {
  const d = (r + 6) * Math.SQRT1_2;
  const side = c.x + d + handW > VIEW.width ? -1 : 1;
  return { x: c.x + side * d, y: c.y + d, side };
}

/** Position on the belt for a fractional lane index (wraps around). */
export function beltPoint(layout: Layout, lane: number): Point {
  const n = layout.lanes.length;
  const wrapped = ((lane % n) + n) % n;
  const i = Math.floor(wrapped);
  const f = wrapped - i;
  const a = layout.lanes[i]!;
  const b = layout.lanes[(i + 1) % n]!;
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

export function cellRect(layout: Layout, width: number, cell: number): Rect {
  const x = cell % width;
  const y = Math.floor(cell / width);
  return { x: layout.canvas.x + x * layout.cell, y: layout.canvas.y + y * layout.cell, w: layout.cell, h: layout.cell };
}

/** The four rectangles that cover `outer` except `hole` (inside it): above, below, left and right, with no overlap. */
export function around(outer: Rect, hole: Rect): Rect[] {
  const right = hole.x + hole.w;
  const bottom = hole.y + hole.h;
  return [
    { x: outer.x, y: outer.y, w: outer.w, h: hole.y - outer.y },
    { x: outer.x, y: bottom, w: outer.w, h: outer.y + outer.h - bottom },
    { x: outer.x, y: hole.y, w: hole.x - outer.x, h: hole.h },
    { x: right, y: hole.y, w: outer.x + outer.w - right, h: hole.h },
  ];
}

/** The part of a convex shape that lies inside `r`; empty when they do not meet. */
export function clipTo(shape: readonly Point[], r: Rect): Point[] {
  const sides: ((p: Point) => number)[] = [(p) => p.x - r.x, (p) => r.x + r.w - p.x, (p) => p.y - r.y, (p) => r.y + r.h - p.y];
  let out = [...shape];
  for (const inside of sides) {
    out = out.flatMap((b, i) => {
      const a = out.at(i - 1)!;
      const da = inside(a);
      const db = inside(b);
      const cut = da < 0 !== db < 0 ? [{ x: a.x + ((b.x - a.x) * da) / (da - db), y: a.y + ((b.y - a.y) * da) / (da - db) }] : [];
      return db < 0 ? cut : [...cut, b];
    });
  }
  return out;
}

/** The rectangle grown by `pad` on every side (touch areas larger than what is drawn). */
export function inflate(r: Rect, pad: number): Rect {
  return { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad };
}

/**
 * The waiting slot under a tap, or -1. The touch area is the slot plus a margin that grows on small screens so it is
 * never under `minSize` logical units (44 px converted with the real scale); where two areas overlap, the slot whose
 * centre is nearest wins.
 */
export function slotAt(slots: readonly Rect[], p: Point, minSize: number): number {
  let best = -1;
  let bestDistance = Infinity;
  slots.forEach((r, i) => {
    const pad = Math.min(40, Math.max(SLOT_HIT_PAD, (minSize - r.w) / 2));
    if (!contains(inflate(r, pad), p)) return;
    const distance = Math.abs(p.x - (r.x + r.w / 2));
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
}

export function contains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** Where a tip card goes and how much it shrinks (#177). */
export interface TipPlacement {
  top: number;
  scale: number;
}

/**
 * Docks a tip card of natural height `cardH` just below the belt (`beltBottom + gap`). When the space left under the
 * belt is too short the card shrinks, down to `minScale`, so the belt and the slots it talks about stay in view; only
 * when even the smallest card does not fit does it rise over the belt, never above the top of the screen.
 */
export function placeTipCard(beltBottom: number, screenH: number, cardH: number, gap: number, minScale = 0.8): TipPlacement {
  const dock = beltBottom + gap;
  const room = screenH - gap - dock;
  if (cardH <= room) return { top: dock, scale: 1 };
  const scale = Math.max(minScale, room / cardH);
  const h = cardH * scale;
  return { top: Math.max(gap, Math.min(dock, screenH - gap - h)), scale };
}

/**
 * #286: the smallest touch target, in the card's own (unscaled) units, so that it is still `minTouch` once the card is
 * drawn at `scale`. A card shrunk to 0.8 on a 360x640 phone turned the 88-unit target of its "Got it" button into 70
 * (35 CSS px), and taps on the line just above it fell on the shade.
 */
export function tipMinTouch(scale: number, minTouch: number = MIN_TOUCH): number {
  return minTouch / Math.min(1, scale);
}

/**
 * #286: the band at the foot of a tip card that also means "Got it", in the card's own units: from `pad` above the end
 * of the body text down to the card's bottom edge, full width. It forgives a tap that lands just above the button (the
 * playtest agent's taps hit the last text line) while the rest of the card, which on a short phone lies over the
 * columns, still swallows taps so a launch on its way does not close the card unread.
 */
export function tipOkBand(textBottom: number, cardH: number, pad: number): { y: number; h: number } {
  const y = Math.max(0, Math.min(cardH, textBottom - pad));
  return { y, h: cardH - y };
}
