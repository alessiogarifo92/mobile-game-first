/**
 * The states of the win and jam screens the approved gallery design does not show (#311): short phones, a stage reward,
 * the end of a universe, the hint, "one more slot" already used, near misses and longer trays. Real levels, real jams
 * played by the rules, the geometry and the drawing code of the game. Run through scripts/design/311-render.mjs.
 */
import { BLUE, RED, YELLOW } from '../../src/core/colors';
import { stageSkin } from '../../src/core/album';
import { missingCells, nearMiss } from '../../src/core/defeat';
import { createRng } from '../../src/core/rng';
import { roomNumber } from '../../src/core/gallery';
import { translate } from '../../src/core/i18n';
import { iceBadge } from '../../src/core/ice';
import { jamPanelLayout, jamReason, jamTray } from '../../src/core/jamScreen';
import { VIEW, boardGap, computeLayout, type Rect } from '../../src/core/layout';
import { createGame, launchFromColumn, launchFromSlot, step, type GameState } from '../../src/core/sim';
import { winScreenLayout } from '../../src/core/winScreen';
import { drawJamSheet, drawJamTray, drawMissingLabel, drawRewardCard, drawRoomStrip, drawWinRoom } from '../../src/game/endArt';
import { drawHand, drawIcon, type IconId } from '../../src/game/icons';
import { drawFrame, drawNameCard, drawRoom } from '../../src/game/playArt';
import { LEVELS, STAGES, markOf } from '../../src/game/store';
import { THEME } from '../../src/game/theme';
import { drawTin, type TinText } from '../../src/game/tin';
import { drawCell, drawFilm, drawIce, drawStone } from '../../src/game/ui';
import { canvasGraphics, type G } from './canvasGraphics';

interface Win { kind: 'win'; level: number; moves: number; done?: number; end?: 'stage' | 'universe' | 'last' }
interface Jam { kind: 'jam'; level: number; seed: number; hint?: boolean; used?: boolean; comfort?: boolean }
export type Shot = { screen: number; lang?: string } & (Win | Jam);

let ctx: CanvasRenderingContext2D;
let g: G;
let lang = 'it';
const t = (key: string, params: Record<string, string | number> = {}) => translate(lang, key, params);

interface Style { head?: boolean; color?: string; align?: CanvasTextAlign; width?: number; line?: number }
/** Text centred on (x, y) in height: shrunk to `width`, or wrapped to it when `line` gives a line height. */
function text(s: string, x: number, y: number, size: number, o: Style = {}): number {
  const font = (px: number) => { ctx.font = o.head ? `600 ${px}px Fredoka` : `700 ${px}px Nunito`; };
  font(size);
  ctx.fillStyle = o.color ?? THEME.inkCss;
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = 'middle';
  let lines = s.split('\n');
  if (o.width && o.line) {
    lines = [''];
    for (const word of s.split(' ')) {
      const next = `${lines.at(-1)} ${word}`.trim();
      if (ctx.measureText(next).width > o.width) lines.push(word);
      else lines[lines.length - 1] = next;
    }
  } else if (o.width) {
    while (ctx.measureText(s).width > o.width && size > 18) font(--size);
  }
  const step = o.line ?? size * 1.2;
  lines.forEach((l, i) => ctx.fillText(l, x, y + (i - (lines.length - 1) / 2) * step + size * 0.05));
  return lines.length * step;
}
const tins = (ts: TinText[]) => ts.forEach((p) => text(p.value, p.x, p.y, p.size, { head: true, color: p.color }));

function at(x: number, y: number, k: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  draw();
  ctx.restore();
}

function pill(r: Rect, solid: boolean, name: string, o: { icon?: IconId | 'hand'; size?: number; under?: string } = {}): void {
  g.fillStyle(solid ? THEME.ink : THEME.paper, 1).fillRoundedRect(r.x, r.y, r.w, r.h, r.h / 2);
  if (!solid) g.lineStyle(4, THEME.ink, 1).strokeRoundedRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.h / 2 - 2);
  const color = solid ? '#ffffff' : THEME.inkCss;
  const cy = r.y + r.h / 2;
  const icon = o.icon === 'hand' ? 62 : o.icon ? 44 : 0;
  if (!name) { at(r.x + r.w / 2, cy, 1, () => drawIcon(g, o.icon as IconId)); return; }
  const size = o.size ?? THEME.type.md;
  const gap = o.icon ? 14 : 0;
  ctx.font = `600 ${size}px Fredoka`;
  let w = ctx.measureText(name).width;
  ctx.font = `700 ${THEME.type.xs}px Nunito`;
  if (o.under) w = Math.max(w, ctx.measureText(o.under).width);
  w = Math.min(w, r.w - 44 - icon - gap);
  const left = r.x + (r.w - w - icon - gap) / 2;
  if (o.icon === 'hand') at(left + 8, cy - 24, 0.8, () => {
    // Phaser turns the whole drawing; the canvas is turned instead.
    g.setScale = g.setRotation = () => g;
    ctx.rotate(-0.6);
    drawHand(g, 1);
  });
  else if (o.icon) at(left + 22, cy, 0.9, () => drawIcon(g, o.icon as IconId, solid ? THEME.paper : THEME.ink));
  const x = left + icon + gap;
  text(name, x, o.under ? cy - 15 : cy, size, { head: true, color, align: 'left', width: w + 1 });
  if (o.under) text(o.under, x, cy + 21, THEME.type.xs, { color, align: 'left', width: r.w - 44 - icon - gap });
}

function win(o: Win, screen: number): void {
  const level = LEVELS[o.level - 1]!;
  const stage = o.end ? level.stage : null;
  const skin = o.end ? stageSkin(level.stage) : null;
  const universe = o.end === 'universe' || o.end === 'last';
  const L = winScreenLayout({ width: level.width, height: level.height, screenHeight: screen, reward: skin !== null, second: true });
  drawWinRoom(g, L, level, screen);
  drawNameCard(g, L.card);
  const cx = VIEW.width / 2;
  const mark = markOf(o.level);
  const colours = [RED, YELLOW, BLUE].filter((c) => level.targets.some((x) => (x & c) !== 0)).length;
  const line = t('win.line', { colours: t(`map.colours.${colours}`), moves: o.moves });
  text(t('win.title'), cx, L.cardLines[0], THEME.type.xl, { head: true });
  text(t(`level.${level.name}`), cx, L.cardLines[1], THEME.type.md, { width: L.card.w - 32 });
  text(line[0]!.toUpperCase() + line.slice(1) + (mark ? `, ${t(`win.mark.${mark}`)}` : ''), cx, L.cardLines[2], THEME.type.sm, { color: THEME.subCss, width: L.card.w - 32 });
  if (L.reward && skin) {
    const R = L.reward;
    drawRewardCard(g, R);
    R.tins.forEach((p, k) => tins(drawTin(g, { ...p, size: R.tinSize, color: [RED, YELLOW, BLUE][k]!, skin })));
    text(t('win.stageComplete'), R.text.x + R.text.w / 2, R.text.y + R.text.h / 2, THEME.type.xs, { width: R.text.w, line: 30 });
    pill(R.use, true, t('win.useSkin'), { size: THEME.type.sm });
  }
  const room = LEVELS.filter((l) => l.stage === level.stage);
  const done = o.done ?? room.length;
  const strip = room.map((l, i) => ({ level: l, done: i < done }));
  drawRoomStrip(g, L.strip, strip);
  const info = STAGES.find((s) => s.id === level.stage)!;
  text(t('win.room', { room: roomNumber(level.stage), name: t(`stage.${info.key}`), n: done, total: room.length }), L.strip.x, L.strip.textY, THEME.type.sm, { align: 'left', color: THEME.tableCss, width: L.next.w });
  if (universe) pill(L.next, true, t('universes.celebrate').replace(' ▸', ''), { icon: 'next' });
  else pill(L.next, true, t('win.next'), { icon: 'next' });
  if (L.secondary) pill(L.secondary, false, t(stage ? 'win.toAlbum' : 'win.map'), { size: THEME.type.sm });
}

/** Plays random moves until the tray jams. */
export function jamState(id: number, seed: number, screen: number): GameState {
  const level = LEVELS[id - 1]!;
  const rnd = createRng(seed);
  const s = createGame(level, { boardGap: boardGap(level.width, level.height, screen) });
  for (let n = 0; n < 20000 && s.status === 'playing'; n++) {
    if (!s.belt.length && !s.pending.length) {
      const moves = [...s.queues.map((q, c) => (q.length ? () => launchFromColumn(s, c) : null)), ...s.slots.map((x, i) => (x && rnd() < 0.4 ? () => launchFromSlot(s, i) : null))].filter((m) => m !== null);
      if (!moves.length) break;
      moves[Math.floor(rnd() * moves.length)]!();
    }
    step(s);
  }
  return s;
}
/** For picking the examples: seeds that jam, with what is missing. */
export function scan(id: number, screen: number, seeds: number): { seed: number; missing: number; stuck: number; shots: number; slots: string }[] {
  return Array.from({ length: seeds }, (_, seed) => {
    const s = jamState(id, seed, screen);
    return { seed, status: s.status, missing: missingCells(s.level, s).length, stuck: s.jammed[0]?.color ?? 0, shots: s.jammed[0]?.ammo ?? 0, slots: s.slots.map((x) => `${x?.color}:${x?.ammo}`).join(' ') };
  }).filter((r) => r.status === 'jammed');
}

function jam(o: Jam, screen: number): void {
  const s = jamState(o.level, o.seed, screen);
  const { level } = s;
  if (o.used) { // The extra slot is taken by the tin that jammed first; another one is stuck now.
    s.slots.push({ ...s.jammed[0]! });
    s.jammed = [{ ...s.jammed[0]!, color: s.jammed[0]!.color === RED ? YELLOW : RED, ammo: 4, start: 12 }];
  }
  const L = computeLayout(level.width, level.height, s.slots.length, level.columns.length, screen);
  drawRoom(g, L, screen);
  drawFrame(g, L);
  level.targets.forEach((target, i) => {
    const x = L.canvas.x + (i % level.width) * L.cell + 1, y = L.canvas.y + Math.floor(i / level.width) * L.cell + 1, w = L.cell - 2;
    if (level.stone[i]) { drawStone(g, x, y, w, w); return; }
    if (!target) return;
    if (s.hidden[i]) {
      g.fillStyle(THEME.hidden).fillRoundedRect(x, y, w, w, 2);
      text('?', x + w / 2, y + w / 2, w * 0.6, { head: true, color: '#fff' });
      return;
    }
    drawCell(g, x, y, w, w, target, s.paint[i]!);
    if (s.film[i]) drawFilm(g, x, y, w, w, s.film[i] as never);
    if (s.ice[i]) {
      drawIce(g, x, y, w, w, s.ice[i]!);
      const b = iceBadge(s.ice[i]!, x, y, w, w);
      if (b) text(b.text, b.x, b.y, b.r * 1.4, { head: true, color: THEME.iceDarkCss });
    }
  });
  // Header.
  for (const [x, id] of [[60, 'back'], [160, 'legend'], [560, 'soundOn'], [660, 'retry']] as const) {
    g.fillStyle(THEME.paper).fillCircle(x, 60, 44).lineStyle(3, THEME.beltDark).strokeCircle(x, 60, 42.5);
    at(x, 60, 1, () => drawIcon(g, id));
  }
  const mark = markOf(o.level);
  if (!L.tall) {
    text(t(`level.${level.name}`), 360, 46, THEME.type.md, { head: true, width: L.card.w });
    text(`${t('level.title', { n: o.level })}${mark ? `  ·  ${mark === 'boss' ? '★' : '◆'} ${t(`diff.${mark}`)}` : ''}`, 360, 82, THEME.type.xs, { color: THEME.subCss });
  }
  // What is missing, on a red label where the messages go.
  const n = missingCells(level, s).length;
  const missing = t('jam.missing', { n });
  const label = nearMiss(n) ? t('jam.nearMiss', { missing }) : missing;
  ctx.font = `600 ${THEME.type.md}px Fredoka`;
  const w = ctx.measureText(label).width + 56;
  const h = L.tall ? 68 : L.message.h;
  const y = L.message.y + (L.message.h - h) / 2;
  drawMissingLabel(g, (VIEW.width - w) / 2, y, w, h);
  text(label, VIEW.width / 2, y + h / 2, L.tall ? THEME.type.md : 32, { head: true, color: '#ffffff' });
  // Tray and stuck tin.
  const J = jamTray(L);
  drawJamTray(g, J);
  s.slots.forEach((x, i) => x && tins(drawTin(g, { x: J.slots[i]!.x + L.tins.slot / 2, y: J.stuck.y, size: L.tins.slot, color: x.color, ammo: x.ammo, start: x.start })));
  const stuck = s.jammed[0]!;
  tins(drawTin(g, { x: J.stuck.x, y: J.stuck.y, size: J.stuck.size, color: stuck.color, ammo: stuck.ammo, start: stuck.start, mark: 'stuck' }));
  text(t('jam.stuck'), J.text.x, J.text.y, THEME.type.sm, { align: 'left' });
  // Panel.
  const P = jamPanelLayout({ trayBottom: J.tray.y + J.tray.h, screenHeight: screen, continueOffered: !o.used, hintOffered: !!o.hint });
  drawJamSheet(g, P.top, screen);
  text(t('jam.title'), 24, P.titleY, P.height < 390 ? THEME.type.lg : THEME.type.xl, { head: true, align: 'left' });
  if (o.comfort) text(t('diff.jamHard'), P.comfort.x + P.comfort.w, P.comfort.y + P.comfort.h / 2, THEME.type.xs, { align: 'right', width: P.comfort.w, line: 26, color: THEME.subCss });
  const why = jamReason(s.jammed, s.slots)!;
  const reason = t('jam.reason', { color: t(`jam.color.${why.color}`), n: why.shots, places: t(`jam.places.${why.slots}`), taken: t(why.sameColor ? `jam.taken.${why.sameColor}` : 'jam.taken') });
  const size = P.short ? THEME.type.xs : THEME.type.sm;
  text(o.used ? `${reason} ${t('jam.used')}` : reason, P.reason.x, P.reason.y + P.reason.h / 2, size, { align: 'left', width: P.reason.w, line: size * 1.2 });
  const small = { size: THEME.type.sm };
  if (P.continue) pill(P.continue, true, t('jam.continue'), { icon: 'plus', under: t('jam.once'), ...(P.short ? small : {}) });
  if (P.hint) pill(P.hint, false, t('jam.hint'), { icon: 'hand', ...small });
  pill(P.retry, !P.continue, P.retry.icon ? '' : t('jam.retry'), { icon: 'retry', ...small });
}

export function draw(context: CanvasRenderingContext2D, shot: Shot): void {
  ctx = context;
  g = canvasGraphics(ctx);
  lang = shot.lang ?? 'it';
  if (shot.kind === 'win') win(shot, shot.screen);
  else jam(shot, shot.screen);
}
