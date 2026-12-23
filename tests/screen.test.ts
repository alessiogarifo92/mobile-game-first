import { describe, expect, it } from 'vitest';
import { HEADER_BOTTOM, MIN_TOUCH_PX, SLOT_HIT_PAD, TALL_FROM, VIEW, boardGap, computeLayout, inflate, slotAt, type Rect } from '../src/core/layout';
import { MAX_DENSITY, MAX_SCREEN_HEIGHT, canvasSize, densityOff, logicalHeight, relayoutAction, screenHeight } from '../src/core/screen';

/** Window sizes (CSS px) of the device matrix in issue #62. */
const WINDOWS: [string, number, number][] = [
  ['320x568 small 16:9', 320, 568], ['360x640', 360, 640], ['390x844', 390, 844], ['393x852', 393, 852],
  ['412x915', 412, 915], ['412x1000', 412, 1000], ['360x800', 360, 800],
  ['280x653 folded', 280, 653], ['717x512 unfolded', 717, 512],
  ['768x1024 tablet', 768, 1024], ['820x1180', 820, 1180], ['1024x1366', 1024, 1366],
  ['844x390 landscape', 844, 390], ['1920x1080 desktop', 1920, 1080],
];

describe('screenHeight', () => {
  it('is never below the designed 1280 or above the maximum', () => {
    for (const [, w, h] of WINDOWS) {
      const sh = screenHeight(w, h);
      expect(sh).toBeGreaterThanOrEqual(VIEW.height);
      expect(sh).toBeLessThanOrEqual(MAX_SCREEN_HEIGHT);
    }
  });

  it('follows the aspect ratio of tall phones', () => {
    expect(screenHeight(360, 640)).toBe(1280);
    expect(screenHeight(412, 915)).toBe(Math.round((720 * 915) / 412));
    expect(screenHeight(280, 10_000)).toBe(MAX_SCREEN_HEIGHT);
  });

  it('keeps 1280 for wide windows (side bars instead of squeezing)', () => {
    expect(screenHeight(1920, 1080)).toBe(1280);
    expect(screenHeight(0, 0)).toBe(1280);
  });
});

const inside = (r: Rect, height: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= VIEW.width && r.y + r.h <= height;

describe('computeLayout across screens', () => {
  // Smallest and largest boards, 1 to 5 columns, up to the most slots a level can have (4, and the extra one).
  const levels: [number, number, number, number][] = [[3, 3, 3, 1], [8, 6, 4, 2], [10, 10, 5, 4], [12, 8, 2, 4], [9, 14, 2, 4], [14, 14, 5, 5], [16, 16, 3, 5]];
  const heights = [...new Set([VIEW.height, 1398, TALL_FROM - 1, TALL_FROM, 1456, ...WINDOWS.map(([, w, h]) => screenHeight(w, h))])];

  it.each(heights)('everything fits and nothing overlaps at screen height %i', (screen) => {
    for (const [w, h, slots, cols] of levels) {
      const l = computeLayout(w, h, slots, cols, screen);
      for (const r of [l.belt, l.frame, l.lamp, l.card, l.tray, ...l.slots, ...l.columns]) expect(inside(r, screen)).toBe(true);
      // From the top: header, lamp, the ring the tins ride on, name card, table, tray, columns.
      expect(l.lamp.y).toBeGreaterThanOrEqual(HEADER_BOTTOM);
      expect(l.belt.y).toBeGreaterThanOrEqual(l.lamp.y + l.lamp.h);
      if (l.tall) {
        expect(l.card.y).toBeGreaterThan(l.belt.y + l.belt.h);
        expect(l.message.y).toBeGreaterThan(l.belt.y + l.belt.h);
        expect(l.tableY).toBeGreaterThan(l.card.y + l.card.h);
      } else {
        // The name sits in the header, over the lamp and between the inner buttons (centres at 160 and 560, 88 wide).
        expect(l.card.y + l.card.h).toBeLessThanOrEqual(l.lamp.y);
        expect(l.card.x).toBeGreaterThan(160 + 44);
        expect(l.card.x + l.card.w).toBeLessThan(560 - 44);
      }
      // A message never covers the tins that ride, nor the table.
      expect(l.message.y).toBeGreaterThanOrEqual(l.belt.y + l.belt.h);
      expect(l.message.y + l.message.h).toBeLessThan(l.tableY);
      expect(l.tray.y).toBeGreaterThan(l.tableY);
      expect(l.columns[0]!.y).toBeGreaterThan(l.tray.y + l.tray.h);
      expect(l.columns[0]!.y + l.columns[0]!.h).toBe(screen - 8);
      for (let i = 1; i < l.columns.length; i++) expect(l.columns[i]!.x).toBeGreaterThanOrEqual(l.columns[i - 1]!.x + l.columns[i - 1]!.w);
      for (let i = 1; i < l.slots.length; i++) expect(l.slots[i]!.x).toBeGreaterThanOrEqual(l.slots[i - 1]!.x + l.slots[i - 1]!.w);
    }
  });

  it.each(heights)('the tins never cover the picture, each other or the tabs at screen height %i', (screen) => {
    for (const [w, h, slots, cols] of levels) {
      const l = computeLayout(w, h, slots, cols, screen);
      const r = l.tins.belt / 2;
      for (const p of [...l.lanes, l.entry]) {
        const clear = Math.max(l.canvas.x - p.x, p.x - l.canvas.x - l.canvas.w, l.canvas.y - p.y, p.y - l.canvas.y - l.canvas.h);
        expect(clear).toBeGreaterThanOrEqual(r);
        expect(p.x - r).toBeGreaterThanOrEqual(0);
        expect(p.x + r).toBeLessThanOrEqual(VIEW.width);
      }
      expect(l.queueY).toHaveLength(l.shown);
      const sizes = l.queueY.map((_, k) => (k === 0 ? l.tins.front : l.tins.queued));
      l.queueY.slice(1).forEach((y, k) => expect(y - l.queueY[k]!).toBeGreaterThanOrEqual((sizes[k]! + sizes[k + 1]!) / 2));
      expect(l.tabsY).toBeGreaterThanOrEqual(l.queueY.at(-1)! + l.tins.queued / 2);
      // The tins of neighbouring columns stay apart, and the front one stays under the tray.
      if (l.columns.length > 1 && l.columns.length <= 4) expect(l.columns[1]!.x - l.columns[0]!.x).toBeGreaterThan(l.tins.front);
      expect(l.queueY[0]! - l.tins.front / 2).toBeGreaterThan(l.tray.y + l.tray.h);
      // Room for the texts at both sides of the tray, and for the tin that does not fit.
      expect(l.tray.x).toBeGreaterThanOrEqual(144);
    }
  });

  it('a short screen drops the name card and one queued row, and keeps the pixels at least as large as before #310', () => {
    const short = computeLayout(10, 10, 2, 4, VIEW.height);
    const tall = computeLayout(10, 10, 2, 4, TALL_FROM);
    expect([short.tall, short.shown]).toEqual([false, 2]);
    expect([tall.tall, tall.shown]).toEqual([true, 3]);
    expect(computeLayout(10, 10, 2, 4, TALL_FROM - 1).tall).toBe(false);
    // The board used to be 472 units wide or tall on the inside, whatever its shape.
    for (const [w, h] of levels) expect(computeLayout(w, h, 2, 4, VIEW.height).cell).toBeGreaterThanOrEqual(Math.floor(472 / Math.max(w, h)));
  });

  it('a screen height under the minimum, or none, gives the 1280 layout', () => {
    expect(computeLayout(8, 6, 3, 2, 900)).toEqual(computeLayout(8, 6, 3, 2, VIEW.height));
    expect(computeLayout(8, 6, 3, 2)).toEqual(computeLayout(8, 6, 3, 2, VIEW.height));
  });

  it('tins grow with the screen, and on the belt they are 30 to 42 px wide on a 360 px phone', () => {
    const small = computeLayout(10, 10, 2, 4, TALL_FROM);
    const tall = computeLayout(10, 10, 2, 4, 1700);
    for (const k of ['slot', 'front', 'queued'] as const) expect(tall.tins[k]).toBeGreaterThan(small.tins[k]);
    expect(tall.cell).toBeGreaterThanOrEqual(small.cell);
    for (const screen of heights) {
      for (const [w, h] of levels) {
        const { tins, cell } = computeLayout(w, h, 2, 4, screen);
        expect(tins.belt).toBeGreaterThanOrEqual(60);
        expect(tins.belt).toBeLessThanOrEqual(84);
        // Two tins board `boardGap` lanes apart: they only touch where the smallest tin is already wider than that.
        if (tins.belt > 60) expect(tins.belt).toBeLessThanOrEqual(boardGap(w, h, screen) * cell);
      }
    }
  });

  it('touch areas: columns and slots are at least 44 px at 360 wide', () => {
    for (const screen of heights) {
      const l = computeLayout(14, 14, 5, 4, screen);
      for (const c of l.columns) expect(c.w * (360 / VIEW.width)).toBeGreaterThanOrEqual(44);
      for (const s of l.slots) expect(inflate(s, SLOT_HIT_PAD).w * (360 / VIEW.width)).toBeGreaterThanOrEqual(44);
    }
    expect(inflate({ x: 10, y: 20, w: 30, h: 40 }, 5)).toEqual({ x: 5, y: 15, w: 40, h: 50 });
  });
});

describe('boardGap', () => {
  // A rule of the game: these are the values each picture always had, before the play screen was redrawn (#310).
  it.each([[8, 6, 1280, 1], [12, 12, 1280, 2], [16, 16, 1280, 2], [8, 8, 1700, 1], [10, 8, 1280, 2], [10, 10, 1700, 2]])('%ix%i on a screen of %i: %i', (w, h, screen, gap) => {
    expect(boardGap(w, h, screen)).toBe(gap);
  });

  it('a screen height under the minimum, or none, counts as 1280', () => {
    for (const [w, h] of [[8, 6], [10, 10], [16, 16]] as const) {
      expect(boardGap(w, h, 700)).toBe(boardGap(w, h, 1280));
      expect(boardGap(w, h)).toBe(boardGap(w, h, 1280));
    }
  });
});

describe('slotAt', () => {
  const slots: Rect[] = [{ x: 100, y: 800, w: 84, h: 84 }, { x: 200, y: 800, w: 84, h: 84 }, { x: 300, y: 800, w: 84, h: 84 }];
  const at = (x: number, y: number, minSize = 0) => slotAt(slots, { x, y }, minSize);

  it('hits a slot, and nothing outside its margin', () => {
    expect(at(142, 842)).toBe(0);
    expect(at(242, 842)).toBe(1);
    expect(at(142, 700)).toBe(-1);
    expect(at(10, 842)).toBe(-1);
  });

  it('a tap in the margin just above or below still counts (SLOT_HIT_PAD)', () => {
    expect(at(142, 800 - SLOT_HIT_PAD + 1)).toBe(0);
    expect(at(142, 800 - SLOT_HIT_PAD - 2)).toBe(-1);
  });

  it('in the gap between two slots the nearest one wins', () => {
    expect(at(188, 842)).toBe(0); // 4 from slot 0's edge, 12 from slot 1's
    expect(at(196, 842)).toBe(1);
  });

  it('the margin grows on small screens so the area is at least the minimum size', () => {
    const minSize = MIN_TOUCH_PX / 0.389; // a 280 px wide phone: 113 logical units
    expect(at(100 - 14, 842, minSize)).toBe(0);
    expect(at(100 - 16, 842, minSize)).toBe(-1);
    expect(at(100 - 14, 842, 0)).toBe(-1); // without the scale it keeps the default margin
  });

  it('caps the margin so a huge minimum cannot swallow the screen', () => {
    expect(at(100 - 41, 842, 10_000)).toBe(-1);
  });
});

describe('relayoutAction', () => {
  it('does nothing when the height is unchanged', () => {
    expect(relayoutAction(1280, 1280, true)).toBe('none');
    expect(relayoutAction(1280, 1280, false)).toBe('none');
  });

  it('rebuilds right away when nothing is in progress, and waits during a level', () => {
    expect(relayoutAction(1280, 1500, true)).toBe('apply');
    expect(relayoutAction(1280, 1500, false)).toBe('wait');
  });

  it('also rebuilds, with the same care, when the game would only look blurred', () => {
    expect(relayoutAction(1280, 1280, true, true)).toBe('apply');
    expect(relayoutAction(1280, 1280, false, true)).toBe('wait');
  });
});

describe('canvasSize (#308)', () => {
  it('has one canvas pixel per screen pixel on phones', () => {
    expect(canvasSize(360, 800, 3)).toEqual({ width: 1080, height: 2400 });
    expect(canvasSize(412, 915, 2.625).width).toBe(Math.round(412 * 2.625));
  });

  it('is never coarser than the logical size nor finer than the cap', () => {
    expect(canvasSize(320, 568, 1)).toEqual({ width: 720, height: 1280 });
    expect(canvasSize(412, 915, 4).width).toBe(720 * MAX_DENSITY);
  });

  it('counts the width the game is really shown at: a tablet fits it by height', () => {
    // 1024 x 1366 at 2x: 1280 logical units in 1366 px, so 768 px wide.
    expect(canvasSize(1024, 1366, 1.5).width).toBe(Math.round(((1366 * 720) / 1280) * 1.5));
    expect(canvasSize(1920, 1080, 1).width).toBe(720);
  });

  it('gives back the logical height on every window and screen', () => {
    for (const [, w, h] of WINDOWS) {
      for (const ratio of [1, 1.5, 2, 2.625, 3, 4]) {
        const c = canvasSize(w, h, ratio);
        expect(logicalHeight(c.width, c.height)).toBe(screenHeight(w, h));
      }
    }
  });

  it('survives a missing pixel ratio and a window with no size yet', () => {
    for (const bad of [Number.NaN, 0, -1, undefined as unknown as number]) expect(canvasSize(800, 1700, bad)).toEqual(canvasSize(800, 1700, 1));
    const { width, height } = canvasSize(0, 0, 3);
    expect(width).toBe(720);
    expect(height).toBeGreaterThanOrEqual(1280);
    expect(logicalHeight(0, 0)).toBe(0);
  });
});

describe('densityOff', () => {
  it('ignores a few pixels, reports a canvas that would look blurred or waste work', () => {
    expect(densityOff(1080, 1080)).toBe(false);
    expect(densityOff(1060, 1080)).toBe(false);
    expect(densityOff(720, 1080)).toBe(true);
    expect(densityOff(1440, 1080)).toBe(true);
  });
});
