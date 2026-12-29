import { describe, expect, it } from 'vitest';
import {
  SWIPE_MIN, TAP_SLOP, WHEEL_PAUSE_MS, freePlace, gestureOf, hangLevels, keyRoom, mapRoom, planLayout, roomLayout, roomNumber, roomTargets,
  roomView, roomsOf, tapAt, todayLevel, touchArea, wheelStep, type RoomLayout,
} from '../src/core/gallery';
import { MIN_TOUCH, VIEW, type Rect } from '../src/core/layout';

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const game = (n: number) => range(1, n).map((id) => ({ id, stage: Math.floor((id - 1) / 10) + 1 }));
const levels = game(500);
const at = (current: number) => ({ unlocked: current, completed: range(1, current - 1) });
const HEIGHTS = [1280, 1364, 1476, 1477, 1599, 1700];
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
const inside = (r: Rect, h: number) => r.x >= -0.01 && r.y >= -0.01 && r.x + r.w <= VIEW.width + 0.01 && r.y + r.h <= h + 0.01;
const middle = (r: Rect) => [r.x + r.w / 2, r.y + r.h / 2] as const;

describe("today's level", () => {
  it('is the first open level not painted, holes included', () => {
    expect(todayLevel(levels, at(1))).toBe(1);
    expect(todayLevel(levels, { unlocked: 20, completed: [1, 2, 4] })).toBe(3);
  });

  it('is null when every open level is painted', () => {
    expect(todayLevel(levels, { unlocked: 500, completed: range(1, 500) })).toBeNull();
    expect(todayLevel([], { unlocked: 1, completed: [] })).toBeNull();
  });

  it('never points into a closed universe, even with a hand-edited save (#90)', () => {
    // Level 100 is open and not painted: it stays today's, whatever the save claims to have unlocked.
    expect(todayLevel(levels, { unlocked: 150, completed: range(1, 99) })).toBe(100);
    // Every open level painted but one inside a universe that is still closed.
    expect(todayLevel(levels, { unlocked: 101, completed: range(1, 99).concat(150) })).toBe(100);
  });
});

describe('rooms', () => {
  it('numbers rooms 1 to 10 inside each universe', () => {
    expect([1, 10, 11, 20, 50].map(roomNumber)).toEqual([1, 10, 1, 10, 10]);
  });

  it('lists the rooms a universe has so far', () => {
    expect(roomsOf(levels, 2)).toEqual(range(11, 20));
    expect(roomsOf(game(115), 2)).toEqual([11, 12]);
    expect(roomsOf(levels, 9)).toEqual([]);
  });

  it("opens on the player's room", () => {
    expect(mapRoom(levels, at(1))).toBe(1);
    expect(mapRoom(levels, at(237))).toBe(24);
    expect(mapRoom(levels, { unlocked: 500, completed: range(1, 500) })).toBe(50);
  });

  it('shows the room asked for, locked rooms of an open universe included', () => {
    expect(mapRoom(levels, at(17), { stage: 9 })).toBe(9);
  });

  it('never shows a room of a closed or unknown universe', () => {
    expect(mapRoom(levels, at(17), { stage: 11 })).toBe(2);
    expect(mapRoom(levels, at(17), { stage: 99 })).toBe(2);
    expect(mapRoom(levels, at(17), { universe: 3 })).toBe(2);
  });

  it("in another open universe starts from its first room, in the player's own from their room", () => {
    expect(mapRoom(levels, at(237), { universe: 1 })).toBe(1);
    expect(mapRoom(levels, at(237), { universe: 3 })).toBe(24);
  });

  it('survives a game with no levels', () => {
    expect(mapRoom([], { unlocked: 1, completed: [] })).toBe(1);
  });
});

describe('room state', () => {
  it("is today's room while its level waits", () => {
    expect(roomView(levels, at(17), 2)).toEqual({
      stage: 2, room: 2, ids: range(11, 20), painted: 6, state: 'today', today: 17, unlockLevel: 10, prev: 1, next: 3,
    });
  });

  it('is finished before it, locked after it', () => {
    expect(roomView(levels, at(17), 1)).toMatchObject({ state: 'finished', painted: 10, today: null, prev: null, next: 2 });
    expect(roomView(levels, at(17), 3)).toMatchObject({ state: 'locked', painted: 0, today: null, unlockLevel: 20 });
  });

  it('is open when it has levels to choose from but today hangs elsewhere', () => {
    expect(roomView(levels, { unlocked: 25, completed: [] }, 3)).toMatchObject({ state: 'open', painted: 0, today: null });
  });

  it('has no door out of its universe', () => {
    expect(roomView(levels, at(150), 10)).toMatchObject({ prev: 9, next: null });
    expect(roomView(levels, at(150), 11)).toMatchObject({ prev: null, next: 12 });
  });

  it('a stage without levels is a locked, empty room', () => {
    expect(roomView(levels, at(1), 51)).toMatchObject({ ids: [], painted: 0, state: 'locked', unlockLevel: 0, prev: null, next: null });
    expect(roomView([], { unlocked: 1, completed: [] }, 1)).toMatchObject({ ids: [], state: 'locked', unlockLevel: 0 });
  });
});

describe('room layout', () => {
  it.each(HEIGHTS)('hangs every painting on the wall, none over another, at %i', (h) => {
    const layout = roomLayout(h);
    for (const [places, extra] of [[layout.full, []], [layout.around, [layout.easel.canvas]]] as const) {
      const all: Rect[] = [...places, ...extra];
      expect(all).toHaveLength(10);
      for (const [i, r] of all.entries()) {
        expect(inside(r, h)).toBe(true);
        expect(r.y).toBeGreaterThan(layout.countY);
        expect(r.y + r.h).toBeLessThan(layout.tableY);
        for (const other of all.slice(i + 1)) expect(overlap(r, other), `place ${i}`).toBe(false);
      }
    }
  });

  it.each(HEIGHTS)('makes space for the share card, which covers nothing, at %i (#324)', (h) => {
    const layout = roomLayout(h, true);
    const { card, qr, button, close, textX, titleWidth, lineWidth } = layout.share!;
    const { easel, prevDoor, nextDoor, tableY } = layout;
    expect(card.y + card.h).toBeLessThanOrEqual(tableY);
    const doors = [prevDoor, nextDoor];
    for (const r of [...layout.full, ...layout.around, easel.canvas, easel.card, ...doors]) expect(r.y + r.h).toBeLessThan(card.y);
    for (const set of [layout.full, [...layout.around, easel.canvas]]) {
      for (const [i, r] of set.entries()) {
        expect(r.y).toBeGreaterThan(layout.countY);
        for (const other of [...set.slice(i + 1), ...doors]) expect(overlap({ ...r, h: r.h + 9 }, other), `place ${i}`).toBe(false);
      }
    }
    for (const door of doors) expect(overlap(easel.card, door)).toBe(false);
    for (const r of [qr, button]) expect(r.x > card.x && r.y > card.y && r.x + r.w < card.x + card.w && r.y + r.h < card.y + card.h).toBe(true);
    expect(qr.x + qr.w).toBeLessThan(textX);
    expect(textX + titleWidth).toBeLessThan(close.x);
    expect(textX + lineWidth).toBeLessThan(card.x + card.w);
    expect(roomLayout(h).share).toBeNull();
  });

  it.each(HEIGHTS)('the share card answers on its button and its cross only, at %i (#324)', (h) => {
    const layout = roomLayout(h, true);
    const targets = roomTargets(layout, roomView(levels, at(15), 2), h, (id) => id <= 15, 15);
    const { button, close, qr } = layout.share!;
    expect(tapAt(targets, ...middle(button))).toEqual({ kind: 'share' });
    expect(tapAt(targets, close.x, close.y)).toEqual({ kind: 'closeShare' });
    expect(tapAt(targets, ...middle(qr))).toBeNull();
    expect(tapAt(targets, ...middle(layout.mainButton))).toEqual({ kind: 'today' });
    expect(tapAt(targets, ...middle(layout.easel.canvas))).toEqual({ kind: 'level', id: 15 });
  });

  it.each(HEIGHTS)('keeps the card, the doors and the table apart at %i', (h) => {
    const { easel, around, prevDoor, nextDoor, tableY, mainButton, albumButton, rowY, tin } = roomLayout(h);
    expect(easel.card.y).toBeGreaterThanOrEqual(easel.canvas.y + easel.canvas.h);
    expect(easel.card.w).toBeGreaterThanOrEqual(easel.minCardWidth);
    expect(overlap(easel.card, prevDoor)).toBe(false);
    expect(overlap(easel.card, nextDoor)).toBe(false);
    expect(easel.lampY).toBeLessThan(easel.canvas.y);
    for (const door of [prevDoor, nextDoor]) expect(door.y + door.h).toBeLessThan(tableY);
    // A painting's shadow falls about 9 below its frame: the door stays clear of it.
    for (const door of [prevDoor, nextDoor]) for (const r of around) expect(overlap({ ...r, h: r.h + 9 }, door)).toBe(false);
    expect(inside(mainButton, h)).toBe(true);
    expect(mainButton.y).toBeGreaterThanOrEqual(rowY + tin.size / 2);
    expect(overlap(albumButton, mainButton)).toBe(false);
    expect(albumButton.y).toBeGreaterThan(tableY);
  });

  it('is compact only on short phones', () => {
    expect(HEIGHTS.map((h) => roomLayout(h).short)).toEqual([true, true, true, false, false, false]);
  });

  it("puts today's level on the easel and the others around it, in order", () => {
    const layout = roomLayout(1600);
    const hung = hangLevels(layout, { ids: range(11, 20), today: 13 });
    expect(hung.map((x) => x.id)).toEqual(range(11, 20));
    expect(hung[2]!.rect).toBe(layout.easel.canvas);
    expect([hung[1]!.rect, hung[3]!.rect]).toEqual([layout.around[1], layout.around[2]]);
    expect(hangLevels(layout, { ids: range(11, 20), today: null }).map((x) => x.rect)).toEqual(layout.full);
  });

  it('keeps a free place for the "more levels" note only in a room still being built', () => {
    const layout = roomLayout(1600);
    expect(freePlace(layout, { ids: range(1, 5), today: null })).toBe(layout.full[5]);
    expect(freePlace(layout, { ids: range(1, 5), today: 2 })).toBe(layout.around[4]);
    expect(freePlace(layout, { ids: range(1, 10), today: null })).toBeNull();
    expect(freePlace(layout, { ids: range(1, 10), today: 2 })).toBeNull();
  });
});

describe('room taps', () => {
  const targetsOf = (h: number, stage: number, current: number, layout: RoomLayout = roomLayout(h)) => ({
    layout, targets: roomTargets(layout, roomView(levels, at(current), stage), h, (id) => id <= current, current),
  });

  it.each(HEIGHTS)('every target is comfortable to tap, on screen and hides no other at %i', (h) => {
    for (const [stage, current] of [[1, 1], [2, 17], [1, 17], [3, 17], [5, 50]] as const) {
      const { targets } = targetsOf(h, stage, current);
      for (const { tap, rect } of targets) {
        expect(inside(rect, h)).toBe(true);
        expect(Math.min(rect.w, rect.h), JSON.stringify(tap)).toBeGreaterThanOrEqual(MIN_TOUCH - 0.01);
        expect(tapAt(targets, ...middle(rect))).toEqual(tap);
      }
    }
  });

  it('opens painted levels and today from picture, card or button, never a locked one', () => {
    const { layout, targets } = targetsOf(1600, 2, 17);
    const hung = hangLevels(layout, { ids: range(11, 20), today: 17 });
    for (const { id, rect } of hung) expect(tapAt(targets, ...middle(rect))).toEqual(id <= 17 ? { kind: 'level', id } : null);
    expect(tapAt(targets, ...middle(layout.easel.card))).toEqual({ kind: 'level', id: 17 });
    expect(tapAt(targets, ...middle(layout.mainButton))).toEqual({ kind: 'today' });
  });

  it('leads through its doors, and has none where there is no room', () => {
    const second = targetsOf(1600, 2, 17), first = targetsOf(1600, 1, 17);
    expect(tapAt(second.targets, ...middle(second.layout.prevDoor))).toEqual({ kind: 'room', stage: 1 });
    expect(tapAt(second.targets, ...middle(second.layout.nextDoor))).toEqual({ kind: 'room', stage: 3 });
    expect(first.targets.filter((x) => x.tap.kind === 'room')).toHaveLength(1);
  });

  it('offers the album only in a finished room, and no way to today once all is painted', () => {
    const kinds = (stage: number) => targetsOf(1600, stage, 17).targets.map((x) => x.tap.kind);
    expect(kinds(1)).toContain('album');
    expect(kinds(2)).not.toContain('album');
    expect(kinds(3)).not.toContain('album');
    const done = roomView(levels, { unlocked: 500, completed: range(1, 500) }, 50);
    expect(roomTargets(roomLayout(1600), done, 1600, () => true, null).map((x) => x.tap.kind)).not.toContain('today');
  });

  it('a tap on the bare wall does nothing', () => {
    expect(tapAt(targetsOf(1600, 2, 17).targets, 360, 2)).toBeNull();
    expect(tapAt([], 10, 10)).toBeNull();
  });

  it('grows a small target around its centre and stops at the edges of the screen', () => {
    expect(touchArea({ x: 100, y: 100, w: 10, h: 200 }, 1280, 88)).toEqual({ x: 61, y: 100, w: 88, h: 200 });
    expect(touchArea({ x: -10, y: -10, w: 100, h: 100 }, 1280, 88)).toEqual({ x: 0, y: 0, w: 90, h: 90 });
    expect(touchArea({ x: 700, y: 1270, w: 100, h: 100 }, 1280, 88)).toEqual({ x: 700, y: 1270, w: 20, h: 10 });
  });
});

describe('gestures', () => {
  it('a finger that hardly moves taps', () => {
    expect(gestureOf(0, 0)).toBe('tap');
    expect(gestureOf(TAP_SLOP, 0)).toBe('tap');
    expect(gestureOf(-10, 10)).toBe('tap');
  });

  it('a sideways swipe changes room: left to the next, right to the previous', () => {
    expect(gestureOf(-SWIPE_MIN, 0)).toBe('next');
    expect(gestureOf(200, 60)).toBe('prev');
  });

  it('a short, vertical or diagonal drag does nothing', () => {
    expect(gestureOf(TAP_SLOP + 1, 0)).toBeNull();
    expect(gestureOf(-(SWIPE_MIN - 1), 0)).toBeNull();
    expect(gestureOf(0, 300)).toBeNull();
    expect(gestureOf(-100, 100)).toBeNull();
  });

  it('keys walk the rooms and stop at both ends', () => {
    const rooms = range(11, 20);
    for (const k of ['LEFT', 'UP', 'PAGE_UP']) expect([keyRoom(k, 15, rooms), keyRoom(k, 11, rooms)]).toEqual([14, null]);
    for (const k of ['RIGHT', 'DOWN', 'PAGE_DOWN']) expect([keyRoom(k, 15, rooms), keyRoom(k, 20, rooms)]).toEqual([16, null]);
    expect([keyRoom('HOME', 15, rooms), keyRoom('HOME', 11, rooms)]).toEqual([11, null]);
    expect([keyRoom('END', 15, rooms), keyRoom('END', 20, rooms)]).toEqual([20, null]);
    expect(keyRoom('A', 15, rooms)).toBeNull();
    expect(keyRoom('END', 1, [])).toBeNull();
  });

  it('one spin of the wheel moves one room', () => {
    expect(wheelStep(0, 30, 1000, -Infinity)).toBe(1);
    expect(wheelStep(0, 30, 1000 + WHEEL_PAUSE_MS - 1, 1000)).toBe(0);
    expect(wheelStep(0, -30, 1000 + WHEEL_PAUSE_MS, 1000)).toBe(-1);
    expect(wheelStep(-50, 30, 5000, 0)).toBe(-1); // a trackpad swiped sideways
    expect(wheelStep(0, 0, 5000, 0)).toBe(0);
  });
});

describe('museum plan', () => {
  const five = [1, 2, 3, 4, 5].map((u) => roomsOf(levels, u));

  it.each(HEIGHTS)('fits five universes and ten rooms at %i, whichever is expanded', (h) => {
    for (let expanded = 0; expanded < 5; expanded++) {
      const plan = planLayout(five, expanded, h);
      expect(plan.cards.map((c) => c.rooms.length)).toEqual(five.map((_, i) => (i === expanded ? 10 : 0)));
      for (const [i, c] of plan.cards.entries()) {
        expect(inside(c.rect, h)).toBe(true);
        expect(c.head.h).toBeGreaterThanOrEqual(MIN_TOUCH - 0.01);
        if (i > 0) expect(c.rect.y).toBeGreaterThan(plan.cards[i - 1]!.rect.y + plan.cards[i - 1]!.rect.h);
        for (const [k, r] of c.rooms.entries()) {
          expect(Math.min(r.hit.w, r.hit.h)).toBeGreaterThanOrEqual(MIN_TOUCH - 0.01);
          expect(overlap(r.hit, c.head)).toBe(false);
          expect(r.hit.y + r.hit.h).toBeLessThanOrEqual(c.rect.y + c.rect.h + 0.01);
          for (const other of c.rooms.slice(k + 1)) expect(overlap(r.hit, other.hit)).toBe(false);
        }
      }
    }
  });

  it('keeps the first card below the header', () => {
    for (const h of HEIGHTS) {
      const plan = planLayout(five, 0, h);
      expect(plan.cards[0]!.rect.y).toBeGreaterThan(plan.backButton.y + plan.buttonRadius);
      expect(plan.title.x + plan.title.width).toBeLessThan(plan.albumButton.x);
    }
  });

  it('shows only the rooms a universe has, and nothing for a game without levels', () => {
    expect(planLayout([range(1, 10), [11, 12]], 1, 1280).cards[1]!.rooms.map((r) => r.stage)).toEqual([11, 12]);
    expect(planLayout([], -1, 1280).cards).toEqual([]);
  });
});
