/** Geometry of the scrolling level map (world coordinates, y grows downward). Pure, so it is unit-tested. */

export interface MapLevel {
  id: number;
  stage: number;
  boss?: boolean;
}

export interface MapNode extends MapLevel {
  x: number;
  y: number;
  r: number;
}

export interface MapHeader {
  stage: number;
  y: number;
  /** Number of levels the stage holds so far. */
  count: number;
}

export interface MapLayout {
  width: number;
  height: number;
  nodes: MapNode[];
  headers: MapHeader[];
}

export const MAP = {
  /** Fixed title bar at the top of the screen; nodes scroll underneath it. */
  barHeight: 240,
  step: 112,
  /** Distance from the last node of a stage to the first node of the next one. */
  headerGap: 230,
  /** Header band centre, above the last node of the previous stage: clears its boss star and the next node. */
  headerOffset: 125,
  bottomPad: 80,
  /** Room above the top node: its boss star must clear the fixed title bar at scroll 0. */
  topPad: 150,
  swing: 190,
  radius: 32,
  bossRadius: 44,
} as const;

/** Level 1 sits at the bottom; the path climbs, with a header band where each stage starts. */
export function computeMapLayout(levels: readonly MapLevel[], width: number, viewHeight: number): MapLayout {
  const fromBottom: { level: MapLevel; d: number }[] = [];
  const headerAt: { stage: number; d: number; count: number }[] = [];
  let d = MAP.bottomPad;
  let previousStage: number | null = null;
  for (const level of levels) {
    if (level.stage !== previousStage) {
      headerAt.push({ stage: level.stage, d: previousStage === null ? d + MAP.headerOffset - 60 : d + MAP.headerOffset, count: 0 });
      d += MAP.headerGap;
      previousStage = level.stage;
    } else {
      d += MAP.step;
    }
    headerAt[headerAt.length - 1]!.count += 1;
    fromBottom.push({ level, d });
  }
  // Short maps still fill the screen below the bar, so the path starts at the bottom edge.
  const height = Math.max(d + MAP.topPad + MAP.barHeight, viewHeight);
  return {
    width,
    height,
    nodes: fromBottom.map(({ level, d: dist }, i) => ({
      ...level,
      x: width / 2 + Math.sin(i * 1.1) * MAP.swing,
      y: height - dist,
      r: level.boss ? MAP.bossRadius : MAP.radius,
    })),
    headers: headerAt.map((h) => ({ stage: h.stage, y: height - h.d, count: h.count })),
  };
}

export function maxScroll(layout: MapLayout, viewHeight: number): number {
  return Math.max(0, layout.height - viewHeight);
}

export function clampScroll(scroll: number, layout: MapLayout, viewHeight: number): number {
  return Math.min(Math.max(scroll, 0), maxScroll(layout, viewHeight));
}

/** Scroll that puts the given level a little below the middle of the visible area. */
export function scrollToLevel(layout: MapLayout, levelId: number, viewHeight: number): number {
  const node = layout.nodes.find((n) => n.id === levelId) ?? layout.nodes[0];
  if (!node) return 0;
  const visibleMiddle = MAP.barHeight + (viewHeight - MAP.barHeight) * 0.6;
  return clampScroll(node.y - visibleMiddle, layout, viewHeight);
}

/** The level the map opens on: the first unlocked level not yet completed, else the last unlocked. */
export function currentLevel(unlocked: number, completed: readonly number[], levelCount: number): number {
  for (let id = 1; id <= Math.min(unlocked, levelCount); id++) if (!completed.includes(id)) return id;
  return Math.max(1, Math.min(unlocked, levelCount));
}

/** Momentum after a flick: velocity decays each frame; returns the new scroll and velocity. */
export function inertia(scroll: number, velocity: number, dtMs: number, layout: MapLayout, viewHeight: number): { scroll: number; velocity: number } {
  const next = clampScroll(scroll + velocity * dtMs, layout, viewHeight);
  const decayed = velocity * Math.pow(0.92, dtMs / 16);
  const stopped = Math.abs(decayed) < 0.02 || next === 0 || next === maxScroll(layout, viewHeight);
  return { scroll: next, velocity: stopped ? 0 : decayed };
}

export type MapTap = { kind: 'level'; id: number } | { kind: 'stage'; stage: number };

/** Smallest touch radius around a level node, in logical units (≈ 28 px on a 360 px phone), whatever the drawn size. */
export const NODE_TOUCH_RADIUS = 56;
/** Half-height of a stage band's touch area. */
export const HEADER_TOUCH_HALF_HEIGHT = 44;

/**
 * What a tap at (x, worldY) hits on the map: an unlocked level node, else a stage band (which opens its album page).
 * Locked nodes are not tappable, so a tap on one falls through to whatever is under it.
 */
export function mapTapTarget(layout: MapLayout, unlocked: number, x: number, worldY: number): MapTap | null {
  const node = layout.nodes.find((n) => n.id <= unlocked && Math.hypot(n.x - x, n.y - worldY) <= Math.max(n.r * 1.2, NODE_TOUCH_RADIUS));
  if (node) return { kind: 'level', id: node.id };
  const header = layout.headers.find((h) => Math.abs(h.y - worldY) <= HEADER_TOUCH_HALF_HEIGHT && x >= 80 && x <= layout.width - 80);
  return header ? { kind: 'stage', stage: header.stage } : null;
}

/** Scroll change for a key on the map (desktop / PWA), or null for other keys. Home / End go to the very ends. */
export function keyScrollDelta(key: string, viewHeight: number): number | null {
  const page = viewHeight - MAP.barHeight;
  const deltas: Record<string, number> = { UP: -120, DOWN: 120, PAGE_UP: -page, PAGE_DOWN: page, HOME: -Infinity, END: Infinity };
  return deltas[key] ?? null;
}

/** Gap kept between a stage header's title and its progress counter (#160). */
export const HEADER_TEXT_GAP = 24;
/** Smallest font a stage header title shrinks to before it is cut (#160). */
export const HEADER_MIN_SIZE = 20;

export interface FittedTitle {
  text: string;
  fontSize: number;
}

/**
 * Fits a stage header's title in `available` logical units next to the counter (#160): first shrinks the font down to
 * `minSize`, then cuts the text and ends it with an ellipsis. `measure` returns the drawn width of a text at a size,
 * so the rule stays pure and testable.
 */
export function fitHeaderTitle(text: string, size: number, minSize: number, available: number, measure: (s: string, fontSize: number) => number): FittedTitle {
  for (let fontSize = size; fontSize >= minSize; fontSize -= 1) {
    if (measure(text, fontSize) <= available) return { text, fontSize };
  }
  let cut = text.length;
  while (cut > 1 && measure(`${text.slice(0, cut).trimEnd()}…`, minSize) > available) cut -= 1;
  return { text: `${text.slice(0, cut).trimEnd()}…`, fontSize: minSize };
}

/** Gap between the current level's ring and its name on the map (#277): clears the "hard" diamond on the ring too. */
export const NODE_LABEL_GAP = 16;
/** Margin kept between the current level's name and the screen edge (#277). */
export const NODE_LABEL_MARGIN = 16;

export interface NodeLabel extends FittedTitle {
  /** The text's anchor: its left edge when `originX` is 0, its right edge when it is 1. */
  x: number;
  originX: 0 | 1;
}

/**
 * Places the current level's name beside its node (#277): it starts `NODE_LABEL_GAP` past the ring, on the side with
 * more room, and grows away from the node, so a long name never covers the circle. If it does not fit before the
 * screen margin it shrinks to `minSize`, then is cut with an ellipsis (the rule of `fitHeaderTitle`).
 * `ringRadius` is the drawn outer radius of the node, its stroke included.
 */
export function placeNodeLabel(
  nodeX: number,
  ringRadius: number,
  width: number,
  text: string,
  size: number,
  minSize: number,
  measure: (s: string, fontSize: number) => number,
): NodeLabel {
  const reach = ringRadius + NODE_LABEL_GAP;
  const rightRoom = width - NODE_LABEL_MARGIN - (nodeX + reach);
  const leftRoom = nodeX - reach - NODE_LABEL_MARGIN;
  const right = rightRoom >= leftRoom;
  const fit = fitHeaderTitle(text, size, minSize, Math.max(0, right ? rightRoom : leftRoom), measure);
  return { ...fit, x: right ? nodeX + reach : nodeX - reach, originX: right ? 0 : 1 };
}
