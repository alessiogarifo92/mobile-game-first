import type Phaser from 'phaser';
import type { Skin } from '../core/album';
import { BLUE, RED, YELLOW } from '../core/colors';
import type { Rect } from '../core/layout';
import { VIEW } from '../core/layout';
import type { Level } from '../core/level';
import type { JamPanelLayout, JamTray } from '../core/jamScreen';
import { PANEL_ARM_MS, PANEL_FADE_MS } from '../core/panelInput';
import type { WinScreenLayout } from '../core/winScreen';
import { drawJamSheet, drawMissingLabel, drawRewardCard, drawRoomStrip, drawWinRoom } from './endArt';
import { fitText } from './gallery';
import { HAND_W, drawHand, drawIcon, type IconId } from './icons';
import { drawNameCard } from './playArt';
import { THEME } from './theme';
import { drawTin } from './tin';
import { label, onTap, textStyle } from './ui';

/**
 * The win and jam screens (#311) as Phaser objects. The geometry is in core/winScreen and core/jamScreen, the shapes in
 * endArt; the play scene decides what they say and what their buttons do.
 */
type Container = Phaser.GameObjects.Container;

interface PillOptions {
  solid: boolean;
  icon?: IconId | 'hand';
  size?: number;
  /** A second, smaller line under the button's name. */
  under?: string;
  name: string;
  /** Without it the pill only says something (the style is already in use). */
  onClick?: () => void;
}

/** Room for an icon in a button, the gap after it and the button's side margins. */
const ICON_W = 44;
const ICON_GAP = 14;
const PILL_PAD = 22;
/** The same with the hand, which is wider: "Suggerimento" keeps 12 px beside it on a short phone. */
const HAND_GAP = 8;
const HAND_PAD = 16;

/** A pill button filling `r`, with an icon before its text (or alone, without text); it takes taps once the screen has settled (#161). */
function pillButton(scene: Phaser.Scene, r: Rect, text: string, o: PillOptions): Container {
  const g = scene.add.graphics();
  g.fillStyle(o.solid ? THEME.ink : THEME.paper, 1);
  g.fillRoundedRect(-r.w / 2, -r.h / 2, r.w, r.h, r.h / 2);
  if (!o.solid) {
    g.lineStyle(4, THEME.ink, 1);
    g.strokeRoundedRect(2 - r.w / 2, 2 - r.h / 2, r.w - 4, r.h - 4, r.h / 2 - 2);
  }
  const parts: Phaser.GameObjects.GameObject[] = [g];
  const iconW = o.icon === 'hand' ? HAND_W : o.icon ? ICON_W : 0;
  const hand = o.icon === 'hand';
  const pad = hand ? HAND_PAD : PILL_PAD;
  const taken = iconW && text ? iconW + (hand ? HAND_GAP : ICON_GAP) : iconW;
  const color = o.solid ? '#ffffff' : THEME.inkCss;
  const size = o.size ?? THEME.type.md;
  const lines = text ? [scene.add.text(0, o.under ? -15 : 0, text, textStyle(scene, 'head', size, color)).setOrigin(0, 0.5)] : [];
  if (o.under) lines.push(scene.add.text(0, 21, o.under, textStyle(scene, 'body', THEME.type.xs, color)).setOrigin(0, 0.5));
  lines.forEach((line, i) => fitText(line, i ? THEME.type.xs : size, r.w - 2 * pad - taken));
  const left = -(Math.max(0, ...lines.map((line) => line.width)) + taken) / 2;
  for (const line of lines) line.setX(left + taken);
  parts.push(...lines);
  if (hand) {
    const drawing = scene.add.graphics();
    drawHand(drawing, 1);
    parts.push(scene.add.container(left + 8, -24, [drawing]).setScale(0.8));
  } else if (o.icon && o.icon !== 'hand') {
    const icon = scene.add.graphics().setPosition(left + ICON_W / 2, 0).setScale(text ? 0.9 : 1);
    drawIcon(icon, o.icon, o.solid ? THEME.paper : THEME.ink);
    parts.push(icon);
  }
  if (o.onClick) {
    // 44 px on a 360 px phone, even where the pill is drawn lower ("use it now").
    const zone = scene.add.zone(0, 0, r.w, Math.max(r.h, 88));
    onTap(scene, zone, o.onClick, PANEL_ARM_MS);
    parts.push(zone);
  }
  return scene.add.container(r.x + r.w / 2, r.y + r.h / 2, parts).setName(o.name);
}

/** The bucket style a finished room gave (#153). */
export interface RewardView {
  skin: Skin;
  text: string;
  useText: string;
  inUseText: string;
  inUse: () => boolean;
  onUse: () => void;
}

/** The new style on three tins, and "use it now", which puts it on the buckets; once used, the pill only says so. */
function rewardCard(scene: Phaser.Scene, R: NonNullable<WinScreenLayout['reward']>, v: RewardView): Phaser.GameObjects.GameObject[] {
  const g = scene.add.graphics();
  drawRewardCard(g, R);
  R.tins.forEach((p, k) => drawTin(g, { ...p, size: R.tinSize, color: [RED, YELLOW, BLUE][k]!, skin: v.skin }));
  const text = label(scene, R.text.x + R.text.w / 2, R.text.y + R.text.h / 2, v.text, THEME.type.xs, THEME.inkCss, false).setWordWrapWidth(R.text.w, true);
  const holder = scene.add.container(0, 0);
  const draw = (): void => {
    holder.removeAll(true);
    holder.add(v.inUse()
      ? pillButton(scene, R.use, v.inUseText, { solid: false, size: THEME.type.sm, name: 'skin-in-use' })
      : pillButton(scene, R.use, v.useText, { solid: true, size: THEME.type.sm, name: 'skin-use', onClick: () => { v.onUse(); draw(); } }));
  };
  draw();
  return [g, text, holder];
}

export interface WinView {
  layout: WinScreenLayout;
  level: Level;
  screenHeight: number;
  /** The three lines of the name card. */
  title: string;
  name: string;
  line: string;
  room: { level: Level; done: boolean }[];
  roomText: string;
  next: { text: string; onClick: () => void };
  secondary: { text: string; name: string; onClick: () => void };
  reward: RewardView | null;
  reducedMotion: boolean;
  /** The screen is fully opaque: what is behind it need not be drawn any more. */
  onCovered: () => void;
  /** The name card is in its place: nothing moves any more. */
  onSettled: () => void;
}

/** The finished painting under its lamp: it covers the board, fading in, then the lamp lights and the name card settles. */
export function openWin(scene: Phaser.Scene, v: WinView): Container {
  const L = v.layout;
  const cx = VIEW.width / 2;
  const wall = scene.add.graphics();
  drawWinRoom(wall, L, v.level, v.screenHeight);
  drawRoomStrip(wall, L.strip, v.room);
  // Takes every tap that is not on a button: the board behind is over.
  const blocker = scene.add.zone(0, 0, VIEW.width, v.screenHeight).setOrigin(0).setInteractive();
  const roomLine = scene.add.text(L.strip.x, L.strip.textY, v.roomText, textStyle(scene, 'body', THEME.type.sm, THEME.tableCss)).setOrigin(0, 0.5);
  fitText(roomLine, THEME.type.sm, L.next.w);

  const paper = scene.add.graphics();
  drawNameCard(paper, L.card);
  const width = L.card.w - 32;
  const lines = [
    label(scene, cx, L.cardLines[0], v.title, THEME.type.xl),
    label(scene, cx, L.cardLines[1], v.name, THEME.type.md),
    label(scene, cx, L.cardLines[2], v.line, THEME.type.sm, THEME.subCss, false),
  ];
  lines.forEach((l, i) => fitText(l, [THEME.type.xl, THEME.type.md, THEME.type.sm][i]!, width));
  const card = scene.add.container(0, 0, [paper, ...lines, ...(L.reward && v.reward ? rewardCard(scene, L.reward, v.reward) : [])]);

  const buttons = [pillButton(scene, L.next, v.next.text, { solid: true, icon: 'next', name: 'next', onClick: v.next.onClick })];
  if (L.secondary) buttons.push(pillButton(scene, L.secondary, v.secondary.text, { solid: false, size: THEME.type.sm, name: v.secondary.name, onClick: v.secondary.onClick }));

  const c = scene.add.container(0, 0, [blocker, wall, roomLine, card, ...buttons]).setDepth(10).setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: v.reducedMotion ? THEME.motion.reducedMs : PANEL_FADE_MS, ease: THEME.motion.ease.out, onComplete: () => {
    v.onCovered();
    if (v.reducedMotion) v.onSettled();
  } });
  if (!v.reducedMotion) {
    // The wall in the dark, over which the lamp comes on. Under the card and the buttons, which stay readable.
    const dark = scene.add.rectangle(0, 0, VIEW.width, L.tableY, THEME.ink, 0.4).setOrigin(0);
    c.addAt(dark, c.getIndex(card));
    scene.tweens.add({ targets: dark, alpha: 0, duration: THEME.motion.lampMs, ease: THEME.motion.ease.out, onComplete: () => dark.destroy() });
    card.setAlpha(0).setY(16);
    scene.tweens.add({ targets: card, alpha: 1, y: 0, delay: THEME.motion.lampMs, duration: THEME.motion.cardMs, ease: THEME.motion.ease.out, onComplete: v.onSettled });
  }
  return c;
}

export interface JamView {
  panel: JamPanelLayout;
  tray: JamTray;
  screenHeight: number;
  tall: boolean;
  /** Where the messages go: the red label takes that place. */
  message: Rect;
  missing: string;
  stuck: string;
  title: string;
  reason: string;
  /** The line of comfort on a hard level (#73). */
  comfort: string | null;
  continue: { text: string; under: string; onClick: () => void };
  hint: { text: string; onClick: () => void };
  retry: { text: string; onClick: () => void };
  reducedMotion: boolean;
  /** Every frame of the way, 0 to 1: the tray moves aside with the panel. */
  onRise: (k: number) => void;
}

/** What is missing under the picture, "no room" beside the stuck tin, and the panel that rises from the bottom edge. */
export function openJam(scene: Phaser.Scene, v: JamView): Container {
  const P = v.panel;
  const missing = scene.add.text(VIEW.width / 2, v.message.y + v.message.h / 2, v.missing, textStyle(scene, 'head', v.tall ? THEME.type.md : THEME.type.md - 4, '#ffffff')).setOrigin(0.5);
  const h = v.tall ? 68 : v.message.h;
  const w = missing.width + 56;
  const plate = scene.add.graphics();
  drawMissingLabel(plate, (VIEW.width - w) / 2, missing.y - h / 2, w, h);
  const stuck = scene.add.text(v.tray.text.x, v.tray.text.y, v.stuck, textStyle(scene, 'body', THEME.type.sm, THEME.inkCss)).setOrigin(0, 0.5);
  const signs = scene.add.container(0, 0, [plate, missing, stuck]).setAlpha(0);

  const sheet = scene.add.graphics();
  drawJamSheet(sheet, P.top, v.screenHeight);
  const title = label(scene, P.reason.x, P.titleY, v.title, P.height < 390 ? THEME.type.lg : THEME.type.xl).setOrigin(0, 0.5);
  let size: number = P.short ? THEME.type.xs : THEME.type.sm;
  const reason = label(scene, P.reason.x, P.reason.y + P.reason.h / 2, v.reason, size, THEME.inkCss, false)
    .setOrigin(0, 0.5).setAlign('left').setWordWrapWidth(P.reason.w, true);
  // Two lines: its longest wording (a used slot) goes down a little in size rather than up into the title.
  while ((reason.getWrappedText().length > 2 || reason.height > P.reason.h) && size > 20) reason.setFontSize(--size);
  const panel = scene.add.container(0, 0, [sheet, title, reason]);
  if (v.comfort) {
    panel.add(label(scene, P.comfort.x + P.comfort.w, P.comfort.y + P.comfort.h / 2, v.comfort, THEME.type.xs, THEME.subCss, false)
      .setOrigin(1, 0.5).setAlign('right').setWordWrapWidth(P.comfort.w, true));
  }
  const small = { size: THEME.type.sm };
  if (P.continue) panel.add(pillButton(scene, P.continue, v.continue.text, { solid: true, icon: 'plus', under: v.continue.under, name: 'continue', onClick: v.continue.onClick, ...(P.short ? small : {}) }));
  if (P.hint) panel.add(pillButton(scene, P.hint, v.hint.text, { solid: false, icon: 'hand', name: 'hint', onClick: v.hint.onClick, ...small }));
  panel.add(pillButton(scene, P.retry, P.retry.icon ? '' : v.retry.text, { solid: !P.continue, icon: 'retry', name: 'retry-panel', onClick: v.retry.onClick, ...small }));

  const c = scene.add.container(0, 0, [signs, panel]).setDepth(10);
  if (v.reducedMotion) {
    v.onRise(1);
    panel.setAlpha(0);
    scene.tweens.add({ targets: [panel, signs], alpha: 1, duration: THEME.motion.reducedMs });
    return c;
  }
  const way = { k: 0 };
  const place = () => {
    panel.setY((1 - way.k) * P.height);
    signs.setAlpha(way.k);
    v.onRise(way.k);
  };
  place();
  const rise = scene.tweens.add({ targets: way, k: 1, duration: THEME.motion.jamMs, ease: THEME.motion.ease.drawer, onUpdate: place, onComplete: place });
  c.once('destroy', () => rise.remove());
  return c;
}
