/**
 * The jam (#311): the board stays in sight. The tray moves to the left edge and the tin that did not fit stands beside it,
 * and a panel rises from the bottom edge up to the tray, never over the painting. Pure and shared by the scene, its
 * published state and the mockup, so tests tap what is drawn.
 */
import { VIEW, type Layout, type Point, type Rect } from './layout';
import type { Shooter } from './sim';

/** Room for "no room" beside the stuck tin. */
export const STUCK_TEXT_W = 92;
const EDGE = 16;
/** The arrow between the tray and the stuck tin, and the gap on its two sides. */
const ARROW = { w: 16, gap: 10 };
/** A stuck tin with its red ring is this much wider than the tin. */
const RING = 1.2;

export interface JamTray {
  tray: Rect;
  slots: Rect[];
  /** Centre of the arrow. */
  arrow: Point;
  stuck: Point & { size: number };
  /** Left edge and centre line of the words beside it. */
  text: Point;
}

/** The tray at a jam, `k` of the way (0 to 1) from its usual place to the left edge. */
export function jamTray(layout: Pick<Layout, 'tray' | 'slots' | 'tins'>, k = 1): JamTray {
  const dx = Math.round((EDGE - layout.tray.x) * Math.max(0, Math.min(1, k)));
  const tray = { ...layout.tray, x: layout.tray.x + dx };
  const y = tray.y + tray.h / 2;
  const arrowX = EDGE + tray.w + ARROW.gap + ARROW.w / 2;
  const left = arrowX + ARROW.w / 2 + ARROW.gap;
  // Never larger than the tins in the tray; smaller when a long tray leaves less room.
  const size = Math.min(layout.tins.slot, Math.floor((VIEW.width - EDGE / 2 - STUCK_TEXT_W - ARROW.gap - left) / RING));
  const stuck = { x: left + (size * RING) / 2, y, size };
  return {
    tray,
    slots: layout.slots.map((s) => ({ ...s, x: s.x + dx })),
    arrow: { x: arrowX, y },
    stuck,
    text: { x: stuck.x + (size * RING) / 2 + ARROW.gap, y },
  };
}

export interface JamPanelInput {
  /** Bottom edge of the tray: the panel starts just under it. */
  trayBottom: number;
  screenHeight: number;
  /** "+1 slot" is offered (not yet used in this attempt). */
  continueOffered: boolean;
  /** The free hint is offered (after three defeats in a row). */
  hintOffered: boolean;
}

export interface JamPanelLayout {
  top: number;
  height: number;
  /** One row of buttons and smaller type. */
  short: boolean;
  /** Centre line of the title. */
  titleY: number;
  /** Room for the line of comfort, at the right of the title. */
  comfort: Rect;
  /** Room for the reason of the jam. */
  reason: Rect;
  continue: Rect | null;
  hint: Rect | null;
  /** `icon`: only room for the icon. */
  retry: Rect & { icon: boolean };
}

const MARGIN = 24;
const GAP = 12;
/** A panel lower than this has one row of buttons. */
const TWO_ROWS_FROM = 330;

export function jamPanelLayout(input: JamPanelInput): JamPanelLayout {
  const top = input.trayBottom + 16;
  const height = input.screenHeight - top;
  const short = height < TWO_ROWS_FROM;
  const roomy = height >= 400;
  const w = VIEW.width - 2 * MARGIN;
  const bottom = input.screenHeight - (roomy ? 22 : 14);
  const h = 88;
  const titleY = top + (roomy ? 54 : short ? 38 : 42);
  const titleH = roomy ? 74 : 54;
  const row = (y: number, rowH: number, widths: number[]): Rect[] => {
    let x = MARGIN;
    return widths.map((bw) => {
      const r = { x, y, w: bw, h: rowH };
      x += bw + GAP;
      return r;
    });
  };
  const half = (w - GAP) / 2;
  let cont: Rect | null = null;
  let hint: Rect | null = null;
  let retry: Rect & { icon: boolean };
  let first: number;
  if (short) {
    first = bottom - h;
    if (input.continueOffered && input.hintOffered) {
      const wide = w - h - 2 * GAP;
      const [a, b, c] = row(first, h, [wide * 0.54, wide * 0.46, h]) as [Rect, Rect, Rect];
      [cont, hint, retry] = [a, b, { ...c, icon: true }];
    } else {
      const two = input.continueOffered || input.hintOffered;
      const [a, b] = row(first, h, two ? [half, half] : [w]) as [Rect, Rect];
      if (input.continueOffered) [cont, retry] = [a, { ...b, icon: false }];
      else [retry, hint] = [{ ...a, icon: false }, input.hintOffered ? b : null];
    }
  } else {
    const main = roomy ? 104 : h;
    const second = bottom - h;
    const both = input.continueOffered || input.hintOffered;
    first = both ? second - (roomy ? 16 : 10) - main : bottom - main;
    const [primary] = row(first, main, [w]) as [Rect];
    if (input.continueOffered) {
      cont = primary;
      const [a, b] = row(second, h, input.hintOffered ? [half, half] : [w]) as [Rect, Rect];
      if (input.hintOffered) [hint, retry] = [a, { ...b, icon: false }];
      else retry = { ...a, icon: false };
    } else {
      retry = { ...primary, icon: false };
      if (input.hintOffered) hint = { x: MARGIN, y: second, w, h };
    }
  }
  const reasonTop = titleY + titleH / 2 - 4;
  return {
    top, height, short, titleY,
    comfort: { x: 296, y: titleY - titleH / 2, w: VIEW.width - MARGIN - 296, h: titleH },
    reason: { x: MARGIN, y: reasonTop, w, h: first - 10 - reasonTop },
    continue: cont, hint, retry,
  };
}

/** What the panel says: which colour does not fit, with how many shots, and what fills the tray. Null when nothing is stuck. */
export interface JamReason {
  color: number;
  shots: number;
  slots: number;
  /** The colour of every waiting tin when they are all the same, else null. */
  sameColor: number | null;
}

export function jamReason(jammed: readonly Pick<Shooter, 'color' | 'ammo'>[], slots: readonly (Pick<Shooter, 'color'> | null)[]): JamReason | null {
  const stuck = jammed[0];
  if (!stuck) return null;
  const colors = new Set(slots.map((s) => s?.color ?? 0));
  const [only] = colors;
  return { color: stuck.color, shots: stuck.ammo, slots: slots.length, sameColor: colors.size === 1 && only ? only : null };
}
