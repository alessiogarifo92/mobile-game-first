/**
 * The gallery map (#312): a room shows the ten levels of a stage, the museum plan shows the universes and their rooms.
 * Which room opens, what hangs where, what a tap or a swipe means. Pure, so it is unit-tested.
 */
import { MIN_TOUCH, VIEW, type Point, type Rect } from './layout';
import { currentLevel } from './mapLayout';
import { mapUniverse } from './universeMenu';
import { STAGES_PER_UNIVERSE, canOpenLevel, isUniverseUnlocked, universeOf, universeOfStage } from './universes';

type LevelRef = { id: number; stage: number };
type ProgressRef = { unlocked: number; completed: readonly number[] };

/** Logical units per unit of the approved mockup, which is 390 wide (scripts/design/312-mock.ts). */
const S = VIEW.width / 390;
const px = (v: number): number => v * S;
const box = (x: number, y: number, w: number, h: number): Rect => ({ x: px(x), y: px(y), w: px(w), h: px(h) });

// ---------- rooms ----------

/** Number of a room inside its universe, 1 to 10. */
export const roomNumber = (stage: number): number => ((stage - 1) % STAGES_PER_UNIVERSE) + 1;

/** Today's level: the first open one not painted yet, or null when every open level is painted. */
export function todayLevel(levels: readonly LevelRef[], progress: ProgressRef): number | null {
  const id = currentLevel(progress.unlocked, progress.completed, levels.length);
  return progress.completed.includes(id) || !canOpenLevel(levels, progress, id) ? null : id;
}

/** The rooms (stages) a universe has so far, in order. */
export function roomsOf(levels: readonly LevelRef[], universe: number): number[] {
  return [...new Set(levels.map((l) => l.stage))].filter((s) => universeOfStage(s) === universe).sort((a, b) => a - b);
}

/**
 * The room the map shows: the one asked for if its universe is open; else, in the open universe asked for, the player's
 * own room or the first one; else the room where the player is.
 */
export function mapRoom(levels: readonly LevelRef[], progress: ProgressRef, asked: { stage?: number; universe?: number } = {}): number {
  const { stage } = asked;
  if (stage !== undefined && levels.some((l) => l.stage === stage) && isUniverseUnlocked(levels, progress.completed, universeOfStage(stage))) return stage;
  const current = currentLevel(progress.unlocked, progress.completed, levels.length);
  const universe = mapUniverse(levels, progress, asked.universe);
  if (universeOf(levels, current) === universe) return levels.find((l) => l.id === current)!.stage;
  return roomsOf(levels, universe)[0] ?? 1;
}

/** `today` has the easel; `finished` is all painted; `open` has levels to choose from; `locked` has none yet. */
export type RoomState = 'today' | 'finished' | 'open' | 'locked';

export interface RoomView {
  stage: number;
  /** 1 to 10 inside the universe. */
  room: number;
  ids: number[];
  painted: number;
  state: RoomState;
  /** Today's level, when it hangs in this room. */
  today: number | null;
  /** For a locked room: the level to complete to open it. */
  unlockLevel: number;
  prev: number | null;
  next: number | null;
}

export function roomView(levels: readonly LevelRef[], progress: ProgressRef, stage: number): RoomView {
  const ids = levels.filter((l) => l.stage === stage).map((l) => l.id);
  const painted = ids.filter((id) => progress.completed.includes(id)).length;
  const now = todayLevel(levels, progress);
  const today = now !== null && ids.includes(now) ? now : null;
  const rooms = roomsOf(levels, universeOfStage(stage));
  const state: RoomState = today !== null ? 'today'
    : ids.length > 0 && painted === ids.length ? 'finished'
    : ids.some((id) => canOpenLevel(levels, progress, id)) ? 'open' : 'locked';
  return {
    stage, room: roomNumber(stage), ids, painted, state, today, unlockLevel: Math.max(0, (ids[0] ?? 1) - 1),
    prev: rooms.includes(stage - 1) ? stage - 1 : null,
    next: rooms.includes(stage + 1) ? stage + 1 : null,
  };
}

// ---------- room layout ----------

/** Below this height the header, the table and the tins take their compact sizes. */
const SHORT_BELOW = px(800);

/** The wall as the mockup draws it, in mockup units from y 104: nine places around the easel, ten without it. */
const WALL = { top: 104, height: 501 } as const;
const AROUND: readonly (readonly [number, number, number, number])[] = [
  [16, 112, 112, 112], [140, 104, 96, 132], [250, 112, 124, 92], [250, 218, 124, 92], [16, 238, 112, 96],
  [306, 326, 70, 100], [14, 350, 86, 86], [14, 452, 86, 100], [306, 446, 70, 112],
];
const FULL: readonly (readonly [number, number, number, number])[] = [
  [16, 112, 112, 112], [139, 104, 112, 128], [262, 112, 112, 112], [16, 248, 82, 96], [108, 252, 82, 88],
  [200, 248, 82, 96], [292, 252, 82, 88], [16, 364, 106, 140], [133, 372, 106, 120], [250, 360, 124, 148],
];

export interface RoomLayout {
  short: boolean;
  planButton: Point;
  settingsButton: Point;
  buttonRadius: number;
  titleY: number;
  countY: number;
  /** Room for the title between the two round buttons. */
  titleWidth: number;
  easel: { canvas: Rect; lampY: number; floorY: number; card: Rect; minCardWidth: number };
  around: Rect[];
  full: Rect[];
  /** Door tabs: they run off the edge of the screen; the visible part is what can be tapped. */
  prevDoor: Rect;
  nextDoor: Rect;
  tableY: number;
  rowY: number;
  mainButton: Rect;
  albumButton: Rect;
  tin: { size: number; step: number; right: number };
  /** The "share the game" card (#324), when the room makes space for it. */
  share: ShareCardLayout | null;
}

export interface ShareCardLayout {
  card: Rect;
  /** White square of the QR code, quiet zone included. */
  qr: Rect;
  textX: number;
  titleY: number;
  lineY: number;
  titleWidth: number;
  lineWidth: number;
  button: Rect;
  close: Point;
}

/** The card lies between the doors and the table, `top` in mockup units. */
function shareCard(top: number, height: number): ShareCardLayout {
  // The code comes with its own white margin, so its square goes closer to the edge than the rest.
  const pad = 11, side = height - 2 * pad;
  const left = 12 + pad + side + 12, right = 378 - pad;
  return {
    card: box(12, top, 366, height), qr: box(12 + 6, top + 6, height - 12, height - 12),
    textX: px(left), titleY: px(top + height * 0.2), lineY: px(top + height * 0.41),
    titleWidth: px(332 - left), lineWidth: px(right - left),
    button: box(left, top + height * 0.56, right - left, height * 0.44 - pad), close: { x: px(355), y: px(top + 21) },
  };
}

/**
 * Where everything of a room goes on a screen `viewHeight` tall: the wall takes the height the header and the table
 * leave, and gives some of it to the share card when there is one, so the card never covers anything.
 */
export function roomLayout(viewHeight: number, withShare = false): RoomLayout {
  const short = viewHeight < SHORT_BELOW;
  const h = viewHeight / S;
  const top = short ? 42 : 64;
  const tableY = h - (short ? 140 : 222);
  const start = short ? 80 : WALL.top;
  const cardH = short ? 104 : 122;
  // What hangs on the wall ends here: on the table, or on the share card.
  const wallEnd = tableY - (withShare ? cardH + 10 : 0);
  // Where the wall is low the boss canvas hangs right above the door, which is then lower too.
  const doorH = h < 850 ? 40 : 44;
  // A wall made shorter by the card also keeps its lowest paintings (down to 558) clear of the doors.
  const fy = Math.min((wallEnd - 12 - start) / WALL.height, withShare ? (wallEnd - 16 - doorH - start) / (558 - WALL.top) : Infinity);
  const fx = Math.min(1, fy + 0.06);
  const y = (v: number) => start + (v - WALL.top) * fy;
  const hang = ([bx, by, bw, bh]: readonly [number, number, number, number]): Rect => box(bx + (bw * (1 - fx)) / 2, y(by), bw * fx, bh * fy);
  const canvas = hang([114, 340, 184, 158]);
  const mid = (canvas.x + canvas.w / 2) / S;
  const cardMax = 184;
  const rowY = tableY + (short ? 37 : 58);
  const btnH = short ? 54 : 62;
  const tin = short ? 50 : 68;
  return {
    short,
    planButton: { x: px(34), y: px(top) },
    settingsButton: { x: px(356), y: px(top) },
    buttonRadius: px(22),
    titleY: px(top - 9),
    countY: px(top + 15),
    titleWidth: px(260),
    easel: {
      canvas, lampY: px(y(262)), floorY: px(y(576)),
      card: box(mid - cardMax / 2, (canvas.y + canvas.h) / S + 24, cardMax, 48), minCardWidth: px(148),
    },
    around: AROUND.map(hang),
    full: FULL.map(hang),
    prevDoor: box(-10, wallEnd - 10 - doorH, 98, doorH),
    nextDoor: box(390 - 88, wallEnd - 10 - doorH, 98, doorH),
    tableY: px(tableY),
    rowY: px(rowY),
    mainButton: box(24, h - btnH - (short ? 12 : 34), 342, btnH),
    albumButton: box(272, rowY - 22, 94, 44),
    tin: { size: px(tin), step: px(tin + 10), right: px(332) },
    share: withShare ? shareCard(tableY - cardH - 8, cardH) : null,
  };
}

/** Where each level of a room hangs: today's on the easel, the others in order around it. */
export function hangLevels(layout: RoomLayout, room: Pick<RoomView, 'ids' | 'today'>): { id: number; rect: Rect }[] {
  const others = room.today === null ? layout.full : layout.around;
  let place = 0;
  return room.ids.map((id) => ({ id, rect: id === room.today ? layout.easel.canvas : others[place++]! }));
}

/** The first free place of a room still being built, for the "more levels coming" note; null when the wall is full. */
export function freePlace(layout: RoomLayout, room: Pick<RoomView, 'ids' | 'today'>): Rect | null {
  return room.today === null ? layout.full[room.ids.length] ?? null : layout.around[room.ids.length - 1] ?? null;
}

// ---------- taps and gestures ----------

export type RoomTap =
  | { kind: 'level'; id: number } | { kind: 'room'; stage: number } | { kind: 'plan' } | { kind: 'settings' } | { kind: 'today' } | { kind: 'album' }
  | { kind: 'share' } | { kind: 'closeShare' };

export interface TapTarget {
  tap: RoomTap;
  rect: Rect;
}

/** `r` grown around its centre to a comfortable touch size, then kept inside the screen. */
export function touchArea(r: Rect, viewHeight: number, min: number = MIN_TOUCH): Rect {
  const w = Math.max(r.w, min), h = Math.max(r.h, min);
  const left = Math.max(0, r.x + r.w / 2 - w / 2), top = Math.max(0, r.y + r.h / 2 - h / 2);
  return { x: left, y: top, w: Math.min(VIEW.width, r.x + r.w / 2 + w / 2) - left, h: Math.min(viewHeight, r.y + r.h / 2 + h / 2) - top };
}

/** Everything that answers a tap in a room, first match wins. A locked level is not in the list: a tap on it does nothing. */
export function roomTargets(layout: RoomLayout, room: RoomView, viewHeight: number, canOpen: (id: number) => boolean, today: number | null): TapTarget[] {
  const out: TapTarget[] = [];
  const add = (tap: RoomTap, rect: Rect) => out.push({ tap, rect: touchArea(rect, viewHeight) });
  const round = (p: Point): Rect => ({ x: p.x - layout.buttonRadius, y: p.y - layout.buttonRadius, w: 2 * layout.buttonRadius, h: 2 * layout.buttonRadius });
  if (layout.share) {
    // The close button first: grown to a finger's size, the two areas meet.
    add({ kind: 'closeShare' }, round(layout.share.close));
    add({ kind: 'share' }, layout.share.button);
  }
  add({ kind: 'plan' }, round(layout.planButton));
  add({ kind: 'settings' }, round(layout.settingsButton));
  if (today !== null) add({ kind: 'today' }, layout.mainButton);
  if (room.state === 'finished') add({ kind: 'album' }, layout.albumButton);
  if (room.prev !== null) add({ kind: 'room', stage: room.prev }, layout.prevDoor);
  if (room.next !== null) add({ kind: 'room', stage: room.next }, layout.nextDoor);
  for (const { id, rect } of hangLevels(layout, room)) {
    if (!canOpen(id)) continue;
    add({ kind: 'level', id }, rect);
    if (id === room.today) add({ kind: 'level', id }, layout.easel.card);
  }
  return out;
}

export function tapAt(targets: readonly TapTarget[], x: number, y: number): RoomTap | null {
  return targets.find(({ rect: r }) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)?.tap ?? null;
}

/** Farthest a finger may slide and still tap, and shortest sideways swipe that changes room, in logical units. */
export const TAP_SLOP = 24;
export const SWIPE_MIN = 60;

/** What a finger that went down and up (dx, dy) apart did: a tap, a swipe to the next or previous room, or nothing. */
export function gestureOf(dx: number, dy: number): 'tap' | 'next' | 'prev' | null {
  if (Math.hypot(dx, dy) <= TAP_SLOP) return 'tap';
  if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) <= Math.abs(dy)) return null;
  return dx < 0 ? 'next' : 'prev';
}

/** The room a key leads to (desktop / PWA): arrows and page keys one room, Home and End the ends of the universe; null for no move. */
export function keyRoom(key: string, stage: number, rooms: readonly number[]): number | null {
  const at = rooms.indexOf(stage);
  const step: Record<string, number> = { LEFT: at - 1, UP: at - 1, PAGE_UP: at - 1, RIGHT: at + 1, DOWN: at + 1, PAGE_DOWN: at + 1, HOME: 0, END: rooms.length - 1 };
  const to = rooms[step[key] ?? -1];
  return to === undefined || to === stage ? null : to;
}

/** Shortest pause between two room changes by wheel: one spin of a trackpad sends dozens of events. */
export const WHEEL_PAUSE_MS = 350;

/** Rooms to move for a wheel event at `now`, the last accepted one being at `last`: 1, -1, or 0 for none. */
export function wheelStep(dx: number, dy: number, now: number, last: number): -1 | 0 | 1 {
  const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  if (d === 0 || now - last < WHEEL_PAUSE_MS) return 0;
  return d > 0 ? 1 : -1;
}

// ---------- museum plan ----------

export interface PlanCard {
  /** The whole card. */
  rect: Rect;
  /** Its always visible part: mural, name, progress. */
  head: Rect;
  mural: Rect;
  /** Rooms of the expanded card: `box` is the small painting, `hit` the area to tap. */
  rooms: { stage: number; box: Rect; hit: Rect }[];
}

export interface PlanLayout {
  short: boolean;
  backButton: Point;
  buttonRadius: number;
  title: { x: number; y: number; width: number };
  albumButton: Rect;
  cards: PlanCard[];
}

/** Smallest closed card: past seven universes on the shortest phone the plan would need a second page. */
const MIN_PLAN_CARD = 48;

/** The plan of the museum: one card per universe, the `expanded` one with its rooms in two rows of five. */
export function planLayout(roomsByUniverse: readonly (readonly number[])[], expanded: number, viewHeight: number): PlanLayout {
  const short = viewHeight < SHORT_BELOW;
  const h = viewHeight / S;
  const top = short ? 42 : 64;
  const gap = short ? 9 : 14;
  const start = short ? 78 : 112;
  const rowStep = short ? 86 : 90;
  const open = rowStep * 2 + 6;
  const n = roomsByUniverse.length;
  const fit = (h - start - 10 - gap * (n - 1) - open) / Math.max(1, n);
  const head = Math.max(MIN_PLAN_CARD, Math.min(short ? 72 : 84, fit));
  let y = start;
  const cards = roomsByUniverse.map((stages, i): PlanCard => {
    const cardH = i === expanded ? head + open : head;
    const card: PlanCard = {
      rect: box(16, y, 358, cardH),
      head: box(16, y, 358, head),
      mural: box(32, y + 11, head - 22, head - 22),
      rooms: i !== expanded ? [] : stages.map((stage) => {
        const k = roomNumber(stage) - 1;
        const x = 30 + (k % 5) * 67, ry = y + head + 4 + Math.floor(k / 5) * rowStep;
        return { stage, box: box(x + 7, ry, 48, 48), hit: box(x - 2, ry - 4, 66, 85) };
      }),
    };
    y += cardH + gap;
    return card;
  });
  return {
    short, backButton: { x: px(34), y: px(top) }, buttonRadius: px(22), title: { x: px(68), y: px(top), width: px(296 - 68 - 10) },
    albumButton: box(296, top - 22, 78, 44), cards,
  };
}
