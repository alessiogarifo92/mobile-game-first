/**
 * Mockup of the map elements the approved gallery screen does not show (#312): how to move between rooms, the plan of
 * the five universes, and the finished, locked, first-launch and short-phone rooms. Real levels, drawn by the game's own
 * code where it exists. Run through scripts/design/312-render.mjs. Units: CSS pixels of the approved 390-wide mockup.
 */
import { COLOR_CODES, RED, YELLOW, BLUE } from '../../src/core/colors';
import { LEVELS, STAGES, UNIVERSES, markOf } from '../../src/game/store';
import { levelName, stageName, translate, universeName } from '../../src/core/i18n';
import { paintedTiles } from '../../src/core/mural';
import { PAINT, THEME } from '../../src/game/theme';
import { drawTin } from '../../src/game/tin';
import { cellAt, drawMural, drawPicture, lockIcon } from '../../src/game/ui';
import { canvasGraphics, type G } from './canvasGraphics';

type Ctx = CanvasRenderingContext2D;
type Nav = 'doors' | 'scroll' | 'tabs';
interface Room { h: number; done: number; stage: number; nav?: Nav; first?: boolean }
type Box = [number, number, number, number];

const W = 390;
const SHADOW = 0xa8987b;
const CANVAS_BACK = 0xece4d6;
const WOOD = 0x8e857a;
const nameOf = (id: number) => levelName('it', LEVELS[id - 1]!.name);
const roomOf = (stage: number) => ((stage - 1) % 10) + 1;

let ctx: Ctx;
let g: G;

function text(s: string, x: number, y: number, size: number, o: { align?: CanvasTextAlign; color?: string; head?: boolean; max?: number } = {}): void {
  ctx.fillStyle = o.color ?? THEME.inkCss;
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = 'middle';
  let px = size;
  const font = () => { ctx.font = `${o.head ? 600 : 700} ${px}px ${o.head ? 'Fredoka' : 'Nunito'}`; };
  font();
  while (o.max && ctx.measureText(s).width > o.max && px > 11) { px -= 0.5; font(); }
  ctx.fillText(s, x, y);
}
function rect(x: number, y: number, w: number, h: number, c: number, r = 0, a = 1): void {
  g.fillStyle(c, a);
  g.fillRoundedRect(x, y, w, h, r);
}
function line(pts: [number, number][], w: number, c: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  g.lineStyle(w, c, 1);
  g.strokePoints(pts.map(([x, y]) => ({ x, y })) as never, false);
}

function painting(id: number, [x, y, w, h]: Box): void {
  const boss = LEVELS[id - 1]!.boss;
  rect(x + 2, y + 5, w, h, SHADOW, 2, 0.6);
  rect(x, y, w, h, boss ? THEME.gold : THEME.ink, 2);
  const f = Math.min(7, w * 0.09);
  rect(x + f, y + f, w - 2 * f, h - 2 * f, THEME.paper);
  const s = Math.min(w, h) - 2 * f - Math.min(10, w * 0.12);
  drawPicture(g, LEVELS[id - 1]!, x + (w - s) / 2, y + (h - s) / 2, s, true);
}
function turned(id: number, [x, y, w, h]: Box): void {
  const boss = LEVELS[id - 1]!.boss;
  rect(x + 2, y + 5, w, h, SHADOW, 2, 0.6);
  rect(x, y, w, h, boss ? THEME.gold : THEME.beltDark, 2);
  rect(x + 9, y + 9, w - 18, h - 18, CANVAS_BACK);
  rect(x + w / 2 - 3.5, y + 9, 7, h - 18, THEME.beltDark);
  g.fillStyle(THEME.paper, 1);
  g.fillCircle(x + w / 2, y + h / 2, 17);
  text(String(id), x + w / 2, y + h / 2 + 1, 17, { head: true });
  if (markOf(id) === 'hard') { // the diamond the map has today (#73)
    const [cx, cy] = [x + w / 2 + 15, y + h / 2 + 14];
    for (const [r, c] of [[9, THEME.paper], [6.5, THEME.ink]] as const) {
      g.fillStyle(c, 1);
      g.fillPoints([{ x: cx - r, y: cy }, { x: cx, y: cy - r }, { x: cx + r, y: cy }, { x: cx, y: cy + r }] as never, true);
    }
  }
}

/** The nine places around the easel, as in the approved screen, and the ten of a room with no easel. */
const AROUND: Box[] = [[16, 112, 112, 112], [140, 104, 96, 132], [250, 112, 124, 92], [250, 218, 124, 92], [16, 238, 112, 96], [306, 326, 70, 100], [14, 350, 86, 86], [14, 452, 86, 100], [306, 446, 70, 112]];
const FULL: Box[] = [[16, 112, 112, 112], [139, 104, 112, 128], [262, 112, 112, 112], [16, 248, 82, 96], [108, 252, 82, 88], [200, 248, 82, 96], [292, 252, 82, 88], [16, 364, 106, 140], [133, 372, 106, 120], [250, 360, 124, 148]];

function easel(id: number, k: (b: Box) => Box, first: boolean): void {
  const [ex, ey, ew, eh] = k([114, 340, 184, 158]);
  const mid = ex + ew / 2;
  const bottom = k([0, 576, 0, 0])[1];
  const lampY = k([0, 262, 0, 0])[1];
  g.fillStyle(THEME.paper, 0.65);
  g.fillPoints([{ x: mid - 38, y: lampY + 14 }, { x: mid + 38, y: lampY + 14 }, { x: mid + 103, y: bottom }, { x: mid - 103, y: bottom }] as never, true);
  line([[mid, lampY - 18], [mid, lampY]], 4, THEME.ink);
  rect(mid - 40, lampY, 80, 11, THEME.gold, 5.5);
  g.lineStyle(2, THEME.ink, 1);
  g.strokeRoundedRect(mid - 40, lampY, 80, 11, 5.5);
  line([[mid - 56, bottom + 40], [mid - 10, lampY + 38]], 9, WOOD);
  line([[mid + 56, bottom + 40], [mid + 8, lampY + 38]], 9, WOOD);
  rect(ex - 4, ey + eh, ew + 8, 12, WOOD, 2);
  rect(ex, ey, ew, eh, THEME.ink, 3);
  rect(ex + 7, ey + 7, ew - 14, eh - 14, THEME.paper);
  const level = LEVELS[id - 1]!;
  const cell = Math.min((ew - 22) / level.width, (eh - 22) / level.height);
  const [ox, oy] = [mid - (cell * level.width) / 2, ey + eh / 2 - (cell * level.height) / 2];
  level.targets.forEach((t, i) => t && cellAt(g, ox + ((i % level.width) + 0.5) * cell, oy + (Math.floor(i / level.width) + 0.5) * cell, cell - 1.2, t, 0));
  const cy = ey + eh + 24;
  rect(mid - 73, cy + 3, 148, 48, THEME.beltDark, 3);
  rect(mid - 74, cy, 148, 48, THEME.paper, 3);
  text(nameOf(id), mid, cy + 17, 21, { head: true, max: 136 });
  const hard = markOf(id) === 'hard';
  text(`Quadro ${id}${hard ? ', difficile' : ''}`, mid, cy + 36, 14, { color: THEME.subCss });
  if (first) {
    const ay = ey - 14;
    rect(mid - 72, ay - 38, 114, 28, THEME.paper, 14);
    g.lineStyle(1.5, THEME.beltDark, 1);
    g.strokeRoundedRect(mid - 72, ay - 38, 114, 28, 14);
    text('Tocca per giocare', mid - 15, ay - 23, 13);
    g.fillStyle(THEME.ink, 1);
    g.fillPoints([{ x: mid - 11, y: ay - 4 }, { x: mid + 11, y: ay - 4 }, { x: mid, y: ay + 10 }] as never, true);
  }
}

function roundButton(x: number, y: number, kind: 'map' | 'settings' | 'back'): void {
  g.fillStyle(THEME.paper, 1);
  g.fillCircle(x, y, 22);
  g.lineStyle(1.5, THEME.beltDark, 1);
  g.strokeCircle(x, y, 22);
  if (kind === 'back') return line([[x + 4, y - 8], [x - 4, y], [x + 4, y + 8]], 3, THEME.ink);
  if (kind === 'map') {
    line([[x - 9, y - 6], [x - 3, y - 8], [x + 3, y - 6], [x + 9, y - 8], [x + 9, y + 6], [x + 3, y + 8], [x - 3, y + 6], [x - 9, y + 8], [x - 9, y - 6]], 2.2, THEME.ink);
    line([[x - 3, y - 8], [x - 3, y + 6]], 2.2, THEME.ink);
    return line([[x + 3, y - 6], [x + 3, y + 8]], 2.2, THEME.ink);
  }
  line([[x - 8, y - 5], [x + 8, y - 5]], 2.6, THEME.ink);
  line([[x - 8, y + 5], [x + 8, y + 5]], 2.6, THEME.ink);
  g.fillStyle(THEME.ink, 1);
  g.fillCircle(x - 3, y - 5, 3.4);
  g.fillCircle(x + 3, y + 5, 3.4);
}

function pill(label: string, x: number, y: number, w: number, h: number, solid = true): void {
  rect(x, y, w, h, solid ? THEME.ink : THEME.paper, h / 2);
  if (!solid) { g.lineStyle(2, THEME.ink, 1); g.strokeRoundedRect(x, y, w, h, h / 2); }
  text(label, x + w / 2, y + h / 2 + 1, solid ? 21 : 16, { head: true, color: solid ? '#fff' : THEME.inkCss, max: w - 24 });
}

/** Hung paintings, turned canvases and, when today's level is here, the easel. */
function wall(o: { stage: number; done: number; first?: boolean }, k: (b: Box) => Box): void {
  const ids = LEVELS.filter((l) => l.stage === o.stage).map((l) => l.id);
  const today = o.done + 1;
  const here = ids.includes(today);
  const others = ids.filter((id) => id !== today);
  if (here) easel(today, k, !!o.first);
  others.forEach((id, i) => (id <= o.done ? painting : turned)(id, k((here ? AROUND : FULL)[i]!)));
}

export function room(o: Room): void {
  const short = o.h < 760;
  const top = short ? 42 : 64;
  const tableY = o.h - (short ? 140 : 222);
  const ribbon = o.nav === 'tabs' ? 58 : 0;
  const start = (short ? 80 : 104) + ribbon;
  const f = (tableY - 12 - start) / (617 - 12 - 104);
  const kx = Math.min(1, f + 0.06);
  const k = ([x, y, w, h]: Box): Box => [x + (w * (1 - kx)) / 2, start + (y - 104) * f, w * kx, h * f];
  rect(0, 0, W, o.h, THEME.wall);
  const ids = LEVELS.filter((l) => l.stage === o.stage).map((l) => l.id);
  const hung = ids.filter((id) => id <= o.done).length;
  const today = o.done + 1;
  const here = ids.includes(today);

  if (o.nav === 'scroll') {
    // Half-way between two rooms: the wall scrolls, header and table stay.
    const lift = 268;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 104, W, tableY - 104);
    ctx.clip();
    wall(o, ([x, y, w, h]) => [x, y - lift, w, h]);
    const sill = 617 - lift;
    rect(0, sill, W, 10, THEME.beltDark);
    rect(0, sill, W, 3, THEME.paper);
    text(`Sala ${roomOf(o.stage + 1)}: ${stageName('it', STAGES[o.stage]!.key)}`, W / 2, sill + 36, 21, { head: true });
    text('0 quadri appesi su 10', W / 2, sill + 58, 14, { color: THEME.subCss });
    wall({ stage: o.stage + 1, done: o.done }, ([x, y, w, h]) => [x, y - 104 + sill + 84, w, h]);
    ctx.restore();
  } else wall(o, k);

  roundButton(34, top, 'map');
  roundButton(356, top, 'settings');
  text(`Sala ${roomOf(o.stage)}: ${stageName('it', STAGES[o.stage - 1]!.key)}`, W / 2, top - 9, 24, { head: true, max: 260 });
  text(`${hung} quadri appesi su 10`, W / 2, top + 15, 15, { color: THEME.subCss });

  if (o.nav === 'tabs') {
    for (let i = 0; i < 10; i++) {
      const s = o.stage - roomOf(o.stage) + 1 + i;
      const on = s === o.stage;
      const x = 8 + i * 37.6;
      rect(x, 100, 34.5, 44, on ? THEME.ink : THEME.paper, 6);
      const last = LEVELS.filter((l) => l.stage === s).at(-1)!.id;
      if (last <= o.done) drawPicture(g, LEVELS[last - 1]!, x + 6.5, 103, 21.5, true);
      else if (!on) lockIcon(g, x + 17, 114, 14, THEME.subColor);
      else text('oggi', x + 17, 115, 12, { color: '#fff' });
      text(String(i + 1), x + 17, 135, 13, { head: true, color: on ? '#fff' : THEME.inkCss });
    }
  }
  if (o.nav === 'doors') {
    const y = tableY - 54;
    const tab = (left: boolean, n: number) => {
      const w = 98;
      const x = left ? -10 : W - w + 10;
      rect(x + (left ? 1 : -1), y + 3, w, 44, SHADOW, 10, 0.6);
      rect(x, y, w, 44, THEME.paper, 10);
      const ax = left ? 12 : W - 12;
      const d = left ? 1 : -1;
      line([[ax + 4 * d, y + 15], [ax - 3 * d, y + 22], [ax + 4 * d, y + 29]], 3, THEME.ink);
      text(`Sala ${n}`, left ? 50 : W - 50, y + 23, 15);
    };
    if (roomOf(o.stage) > 1) tab(true, roomOf(o.stage) - 1);
    if (roomOf(o.stage) < 10) tab(false, roomOf(o.stage) + 1);
  }

  // The table.
  rect(0, tableY - 5, W, 5, SHADOW, 0, 0.45);
  rect(0, tableY, W, o.h - tableY, THEME.belt);
  rect(0, tableY, W, 6, 0xf0e9dd);
  const btnH = short ? 54 : 62;
  const btnY = o.h - btnH - (short ? 12 : 34);
  const rowY = short ? tableY + 37 : tableY + 58;
  if (here || o.nav === 'scroll') {
    const level = LEVELS[today - 1]!;
    const used = [RED, YELLOW, BLUE].filter((c) => level.targets.some((t) => (t & c) !== 0));
    text('Oggi usi', 24, rowY - 10, 17, { align: 'left' });
    text(['', 'un colore', 'due colori', 'tre colori'][used.length]!, 24, rowY + 11, 15, { align: 'left', color: '#4d4a5e' });
    const size = short ? 50 : 68;
    used.forEach((color, i) => drawTin(g, { x: 332 - (used.length - 1 - i) * (size + 10), y: rowY, size, color }));
    pill('Dipingi questo quadro', 24, btnY, 342, btnH);
  } else {
    if (hung === 10) {
      text('Sala finita', 24, rowY - 10, 17, { align: 'left' });
      text('Tocca un quadro per rifarlo', 24, rowY + 11, 14, { align: 'left', color: '#4d4a5e' });
      pill('Album', 272, rowY - 22, 94, 44, false);
    } else {
      lockIcon(g, 40, rowY, 28);
      text(translate('it', 'universe.locked', { n: ids[0]! - 1 }), 64, rowY + 1, 16, { align: 'left', max: 300 });
    }
    pill('Vai al quadro di oggi', 24, btnY, 342, btnH);
  }
}

/** What the map button opens: the five universes, the current one with its ten rooms. */
export function plan(h: number, done: number): void {
  const short = h < 760;
  const top = short ? 42 : 64;
  rect(0, 0, W, h, THEME.wall);
  roundButton(34, top, 'back');
  text('Pianta del museo', 68, top + 1, 24, { head: true, align: 'left' });
  pill('Album', 296, top - 20, 78, 40, false);
  const completed = Array.from({ length: done }, (_, i) => i + 1);
  let y = short ? 78 : 112;
  const gap = short ? 9 : 14;
  const small = short ? 72 : 84;
  UNIVERSES.forEach((u) => {
    const open = (u.id - 1) * 100 <= done;
    const here = open && done < u.id * 100;
    const count = Math.max(0, Math.min(100, done - (u.id - 1) * 100));
    const cardH = here ? (short ? 252 : 270) : small;
    rect(16, y + 3, 358, cardH, SHADOW, 12, 0.45);
    rect(16, y, 358, cardH, THEME.paper, 12);
    rect(16, y + 12, 6, cardH - 24, PAINT[COLOR_CODES[u.color]!]!, 3, open ? 1 : 0.45);
    const m = small - 22;
    drawMural(g, u.id, paintedTiles(LEVELS, completed, u.id), 32, y + 11, m);
    if (!open) lockIcon(g, 32 + m / 2, y + 11 + m / 2, 28);
    const tx = 32 + m + 14;
    text(`${u.id}. ${universeName('it', u.key)}`, tx, y + small / 2 - 11, 19, { align: 'left', head: true });
    text(open ? `${count} quadri su 100` : translate('it', 'universe.locked', { n: (u.id - 1) * 100 }), tx, y + small / 2 + 13, 14, { align: 'left', color: THEME.subCss, max: 360 - tx });
    if (here) {
      for (let i = 0; i < 10; i++) {
        const stage = (u.id - 1) * 10 + i + 1;
        const ids = LEVELS.filter((l) => l.stage === stage).map((l) => l.id);
        const hung = ids.filter((id) => id <= done).length;
        const now = ids.includes(done + 1);
        const x = 30 + (i % 5) * 67;
        const ry = y + small + 4 + Math.floor(i / 5) * (short ? 86 : 90);
        if (now) { rect(x - 2, ry - 5, 66, 84, THEME.gold, 8); }
        const box: Box = [x + 7, ry, 48, 48];
        if (hung === 10) painting(ids[9]!, box);
        else {
          rect(box[0], box[1], 48, 48, now ? THEME.ink : THEME.beltDark, 2);
          rect(box[0] + 5, box[1] + 5, 38, 38, now ? THEME.paper : CANVAS_BACK);
          if (now) text('oggi', x + 31, ry + 25, 14);
          else lockIcon(g, x + 31, ry + 24, 20, THEME.subColor);
        }
        text(`Sala ${i + 1}`, x + 31, ry + 58, 13);
        text(`${hung}/10`, x + 31, ry + 72, 12, { color: now ? THEME.inkCss : THEME.subCss });
      }
    }
    y += cardH + gap;
  });
}

export function draw(context: Ctx, shot: string): void {
  ctx = context;
  g = canvasGraphics(ctx);
  const at = { done: 82, stage: 9, h: 844 };
  const shots: Record<string, () => void> = {
    doors: () => room({ ...at, nav: 'doors' }),
    scroll: () => room({ ...at, nav: 'scroll' }),
    tabs: () => room({ ...at, nav: 'tabs' }),
    plan: () => plan(844, 82),
    finished: () => room({ ...at, stage: 8, nav: 'doors' }),
    locked: () => room({ ...at, stage: 10, nav: 'doors' }),
    first: () => room({ h: 844, done: 0, stage: 1, nav: 'doors', first: true }),
    'doors-short': () => room({ ...at, h: 693, nav: 'doors' }),
    'plan-short': () => plan(693, 82),
  };
  shots[shot]!();
}
