/**
 * The play screen on a short phone (#310), 360x640: the reduced layout proposed to the user before any code. Real levels,
 * real rules, the game's own tins and pixels, on a 2D canvas. Run through scripts/design/310-render.mjs.
 */
import { BLUE, RED } from '../../src/core/colors';
import { translate } from '../../src/core/i18n';
import { buildLanes, parseLevel, type LevelDef } from '../../src/core/level';
import { iceBadge } from '../../src/core/ice';
import { createBoard } from '../../src/core/rules';
import { runLoop } from '../../src/core/solver';
import { queueTabs } from '../../src/core/marks';
import { THEME, css } from '../../src/game/theme';
import { drawDropOnTin, drawTin, strokeRing, type TinText } from '../../src/game/tin';
import { drawCell, drawIce } from '../../src/game/ui';
import levels from '../../src/levels/levels.json';
import { canvasGraphics } from './canvasGraphics';

export type Kind = 'level83' | 'full' | 'message';

const W = 720;
const H = 1280;
/** Frame band outside the canvas (ink + gold mat) and how far from the canvas the tins ride. */
const FRAME = 58;
const LANE = 37;
const BELT_TIN = 84;
const FRAME_TOP = 134;
const TRAY = { y: 900, h: 108 };
const FRONT = { y: 1094, size: 108 };
const QUEUED = { y: 1192, size: 72 };

export function draw(ctx: CanvasRenderingContext2D, kind: Kind): void {
  const g = canvasGraphics(ctx);
  const def = (levels as unknown as LevelDef[])[(kind === 'full' ? 434 : 83) - 1]!;
  const level = parseLevel(def);
  const text = (s: string, x: number, y: number, size: number, o: { head?: boolean; color?: string; align?: CanvasTextAlign } = {}) => {
    ctx.font = o.head ? `600 ${size}px Fredoka` : `700 ${size}px Nunito`;
    ctx.fillStyle = o.color ?? THEME.inkCss;
    ctx.textAlign = o.align ?? 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y + size * 0.05);
  };
  const put = (ts: TinText[]) => ts.forEach((t) => text(t.value, t.x, t.y, t.size, { head: true, color: t.color }));
  const poly = (pts: number[][], w: number, color: string) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x!, y!) : ctx.moveTo(x!, y!)));
    ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke();
  };

  // Wall, lamp light, table.
  const table = TRAY.y - 14;
  g.fillStyle(THEME.wall).fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,253,248,.65)';
  ctx.beginPath(); ctx.moveTo(276, 122); ctx.lineTo(444, 122); ctx.lineTo(730, table); ctx.lineTo(-10, table); ctx.fill();
  g.fillStyle(0xa8987b, 0.45).fillRect(0, table - 8, W, 8);
  g.fillStyle(THEME.belt).fillRect(0, table, W, H - table);
  g.fillStyle(0xf0e9dd).fillRect(0, table, W, 8);
  g.fillStyle(THEME.beltDark);
  for (const y of [table + 130, table + 262]) g.fillRect(0, y, W, 3);

  // Header: four drawn buttons of 88 units (44 px); the level in the middle takes the place of the name card.
  const round = (x: number) => {
    g.fillStyle(THEME.paper).fillCircle(x, 60, 44);
    g.lineStyle(3, THEME.beltDark).strokeCircle(x, 60, 43);
  };
  [60, 160, 560, 660].forEach(round);
  const ink = THEME.inkCss;
  poly([[68, 42], [50, 60], [68, 78]], 7, ink);
  // Colour guide: the three shapes.
  g.lineStyle(3, THEME.ink);
  g.fillStyle(0xe63946).fillCircle(160, 44, 10).strokeCircle(160, 44, 10);
  g.fillStyle(0xffb703).fillTriangle(145, 62, 157, 82, 133, 82);
  poly([[145, 62], [157, 82], [133, 82], [145, 62]], 3, ink);
  g.fillStyle(0x3a86ff).fillRect(166, 64, 18, 18).strokeRect(166, 64, 18, 18);
  // Sound.
  ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(538, 52); ctx.lineTo(548, 52); ctx.lineTo(560, 41); ctx.lineTo(560, 79); ctx.lineTo(548, 68); ctx.lineTo(538, 68); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = ink; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(562, 60, 11, -0.9, 0.9); ctx.stroke();
  ctx.beginPath(); ctx.arc(562, 60, 21, -0.9, 0.9); ctx.stroke();
  // Restart.
  ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(660, 60, 18, -0.6, 4.6); ctx.stroke();
  ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(682, 36); ctx.lineTo(682, 58); ctx.lineTo(661, 52); ctx.fill();
  text(translate('it', `level.${def.name}`), 360, 46, 36, { head: true });
  text(`Livello ${def.id}  ·  ◆ ${translate('it', 'diff.hard')}`, 360, 84, 24, { color: THEME.subCss });
  // Lamp.
  g.fillStyle(THEME.gold).fillRoundedRect(250, 106, 220, 20, 10);
  g.lineStyle(3, THEME.ink).strokeRoundedRect(250, 106, 220, 20, 10);

  // Picture: as wide as 560 allows, as tall as the wall allows, centred between the lamp and the table.
  const strip = table - 60;
  const room = strip - 6 - FRAME_TOP;
  const cell = Math.floor(Math.min(560 / level.width, (room - 2 * FRAME) / level.height));
  const cw = cell * level.width;
  const ch = cell * level.height;
  const x0 = (W - cw) / 2;
  const y0 = FRAME_TOP + (room - ch) / 2;
  const fr = { x: x0 - FRAME, y: y0 - FRAME, w: cw + 2 * FRAME, h: ch + 2 * FRAME };
  g.fillStyle(0xa8987b, 0.6).fillRoundedRect(fr.x + 4, fr.y + 12, fr.w, fr.h, 8);
  g.fillStyle(THEME.ink).fillRoundedRect(fr.x, fr.y, fr.w, fr.h, 8);
  g.fillStyle(THEME.gold).fillRect(x0 - 11, y0 - 11, cw + 22, ch + 22);
  g.fillStyle(THEME.paper).fillRect(x0 - 5, y0 - 5, cw + 10, ch + 10);
  const chev = (x: number, y: number, dx: number, dy: number) => poly([[x - dx * 6 - dy * 9, y - dy * 6 - dx * 9], [x + dx * 6, y + dy * 6], [x - dx * 6 + dy * 9, y - dy * 6 + dx * 9]], 5, css(THEME.gold));
  for (const f of [0.2, 0.5, 0.8]) {
    chev(x0 + cw * f, y0 + ch + 35, 1, 0);
    chev(x0 + cw * f, y0 - 35, -1, 0);
    chev(x0 + cw + 35, y0 + ch * f, 0, -1);
    chev(x0 - 35, y0 + ch * f, 0, 1);
  }
  const board = createBoard(level);
  const lanes = buildLanes(level.width, level.height);
  const taken = kind === 'full' ? [2, 1, 1, 1] : [1, 1, 0, 0];
  const waiting: { color: number; ammo: number; start: number }[] = [];
  taken.forEach((n, c) => level.columns[c]!.slice(0, n).forEach((s) => {
    const left = runLoop(level, lanes, board, s.color, s.ammo);
    if (left > 0) waiting.push({ color: s.color, ammo: left, start: s.ammo });
  }));
  level.targets.forEach((t, i) => {
    const x = x0 + (i % level.width) * cell;
    const y = y0 + Math.floor(i / level.width) * cell;
    if (t === 0) { g.fillStyle(THEME.emptyPixel).fillRoundedRect(x + 1, y + 1, cell - 2, cell - 2, 2); return; }
    if (board.hidden[i]) {
      g.fillStyle(THEME.hidden).fillRoundedRect(x + 1, y + 1, cell - 2, cell - 2, 2);
      text('?', x + cell / 2, y + cell / 2, cell * 0.6, { head: true, color: '#fff' });
      return;
    }
    drawCell(g, x + 1, y + 1, cell - 2, cell - 2, t, board.paint[i]!);
    if (!board.ice[i]) return;
    drawIce(g, x + 1, y + 1, cell - 2, cell - 2);
    const badge = iceBadge(1, x + 1, y + 1, cell - 2, cell - 2);
    if (badge) text('1', badge.x, badge.y, badge.r * 1.5, { head: true, color: THEME.iceDarkCss });
  });

  // A tin on the frame, at a corner cell: it covers about 5 units of the edge pixels.
  const rider = level.columns[2]![taken[2]!]!;
  put(drawTin(g, { x: x0 + cw + LANE, y: y0 + ch * 0.34, size: BELT_TIN, color: rider.color, ammo: Math.ceil(rider.ammo * 0.6), start: rider.ammo }));
  if (kind === 'full') put(drawTin(g, { x: x0 + cell * 2.5, y: y0 + ch + LANE, size: BELT_TIN, color: RED, ammo: 9, start: 9 }));

  // Message: a paper strip on the wall just above the table, only when there is something to say.
  if (kind === 'message') {
    g.fillStyle(THEME.ink).fillRoundedRect(24, strip - 2, 672, 48, 12);
    text(translate('it', 'escape.slot'), 360, strip + 22, 26, { color: '#FFFDF8' });
  }

  // Tray.
  const slots = level.slots;
  const step = 100;
  const tw = slots * step + 24;
  const cy = TRAY.y + TRAY.h / 2;
  g.fillStyle(0x8f7f63, 0.45).fillRoundedRect(360 - tw / 2 + 2, TRAY.y + 7, tw, TRAY.h, TRAY.h / 2);
  g.fillStyle(0xf4eee4).fillRoundedRect(360 - tw / 2, TRAY.y, tw, TRAY.h, TRAY.h / 2);
  g.lineStyle(kind === 'message' ? 6 : 4, kind === 'message' ? THEME.alert : THEME.beltDark).strokeRoundedRect(360 - tw / 2, TRAY.y, tw, TRAY.h, TRAY.h / 2);
  const held = kind === 'message' ? [{ color: RED, ammo: 5, start: 12 }] : waiting.length ? waiting.slice(0, 1) : [{ color: BLUE, ammo: 4, start: 12 }];
  for (let i = 0; i < slots; i++) {
    const x = 360 - ((slots - 1) * step) / 2 + i * step;
    const s = held[i];
    if (s) { put(drawTin(g, { x, y: cy, size: 84, ...s })); continue; }
    g.fillStyle(0xe3d8c5).fillCircle(x, cy, 41);
    ctx.setLineDash([10, 8]); strokeRing(g, x, cy, 40, 3, THEME.subColor); ctx.setLineDash([]);
  }
  const riding = kind === 'full' ? 2 : 1;
  text('In attesa', 192, cy - 16, 28, { align: 'right' });
  text(`${held.length} di ${slots}`, 192, cy + 18, 26, { align: 'right', color: '#4d4a5e' });
  text('Sul nastro', 528, cy - 16, 28, { align: 'left' });
  text(`${riding} di ${level.beltCapacity}`, 528, cy + 18, 26, { align: 'left', color: '#4d4a5e' });

  // Buckets: the front row to tap, one queued row, the rest as tabs.
  level.columns.forEach((col, c) => {
    const x = 96 + c * 176;
    const rest = col.slice(taken[c]! + (c === 2 ? 1 : 0));
    const [front, next] = rest;
    if (!front) { g.fillStyle(0xcbbca2).fillCircle(x, FRONT.y, 46); return; }
    if (next) put(drawTin(g, { x, y: QUEUED.y, size: QUEUED.size, color: next.color, ammo: next.ammo, start: next.ammo, covered: next.covered }));
    put(drawTin(g, { x, y: FRONT.y, size: FRONT.size, color: front.color, ammo: front.ammo, start: front.ammo, covered: front.covered, mark: undefined }));
    if (c === 1 || (kind === 'full' && c === 3)) put([drawDropOnTin(g, x, FRONT.y, FRONT.size, c === 1 ? 5 : 3)]);
    g.fillStyle(THEME.paper).lineStyle(2, THEME.subColor);
    for (const t of queueTabs(Math.max(0, rest.length - 2))) {
      g.fillRoundedRect(x + t.x, QUEUED.y + 40 + t.y, t.w, t.h, 4).strokeRoundedRect(x + t.x, QUEUED.y + 40 + t.y, t.w, t.h, 4);
    }
  });
}
