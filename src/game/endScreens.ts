import type Phaser from 'phaser';
import type { Rect } from '../core/layout';
import { VIEW } from '../core/layout';
import type { Level } from '../core/level';
import type { JamPanelLayout, JamTray } from '../core/jamScreen';
import { END_MOTION } from '../core/motion';
import { PANEL_ARM_MS, PANEL_FADE_MS } from '../core/panelInput';
import type { WinScreenLayout } from '../core/winScreen';
import { drawJamSheet, drawMissingLabel, drawRoomStrip, drawWinRoom } from './endArt';
import { fitText } from './gallery';
import { drawIcon, type IconId } from './icons';
import { drawNameCard } from './playArt';
import { THEME } from './theme';
import { label, onTap, textStyle } from './ui';

/**
 * The win and jam screens (#311) as Phaser objects. The geometry is in core/winScreen and core/jamScreen, the shapes in
 * endArt; the play scene decides what they say and what their buttons do.
 */
type Container = Phaser.GameObjects.Container;

interface PillOptions {
  solid: boolean;
  icon?: IconId;
  size?: number;
  name: string;
  onClick: () => void;
}

/** Room for an icon in a button, the gap after it and the button's side margins. */
const ICON_W = 44;
const ICON_GAP = 14;
const PILL_PAD = 22;

/** A pill button filling `r`, with an icon before its text; it takes taps once the screen has settled (#161). */
function pillButton(scene: Phaser.Scene, r: Rect, text: string, o: PillOptions): Container {
  const g = scene.add.graphics();
  g.fillStyle(o.solid ? THEME.ink : THEME.paper, 1);
  g.fillRoundedRect(-r.w / 2, -r.h / 2, r.w, r.h, r.h / 2);
  if (!o.solid) {
    g.lineStyle(4, THEME.ink, 1);
    g.strokeRoundedRect(2 - r.w / 2, 2 - r.h / 2, r.w - 4, r.h - 4, r.h / 2 - 2);
  }
  const taken = o.icon ? ICON_W + ICON_GAP : 0;
  const words = scene.add.text(0, 0, text, textStyle(scene, 'head', o.size ?? THEME.type.md, o.solid ? '#ffffff' : THEME.inkCss)).setOrigin(0, 0.5);
  fitText(words, o.size ?? THEME.type.md, r.w - 2 * PILL_PAD - taken);
  const left = -(words.width + taken) / 2;
  words.setX(left + taken);
  const parts: Phaser.GameObjects.GameObject[] = [g, words];
  if (o.icon) {
    const icon = scene.add.graphics().setPosition(left + ICON_W / 2, 0).setScale(0.9);
    drawIcon(icon, o.icon, o.solid ? THEME.paper : THEME.ink);
    parts.push(icon);
  }
  const zone = scene.add.zone(0, 0, r.w, r.h);
  onTap(scene, zone, o.onClick, PANEL_ARM_MS);
  return scene.add.container(r.x + r.w / 2, r.y + r.h / 2, [...parts, zone]).setName(o.name);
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
  reducedMotion: boolean;
  /** The screen is fully opaque: what is behind it need not be drawn any more. */
  onCovered: () => void;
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
  const card = scene.add.container(0, 0, [paper, ...lines]);

  const buttons = [pillButton(scene, L.next, v.next.text, { solid: true, icon: 'next', name: 'next', onClick: v.next.onClick })];
  if (L.secondary) buttons.push(pillButton(scene, L.secondary, v.secondary.text, { solid: false, size: THEME.type.sm, name: v.secondary.name, onClick: v.secondary.onClick }));

  const c = scene.add.container(0, 0, [blocker, wall, roomLine, card, ...buttons]).setDepth(10).setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: v.reducedMotion ? END_MOTION.reducedMs : PANEL_FADE_MS, ease: 'Quad.easeOut', onComplete: v.onCovered });
  if (!v.reducedMotion) {
    // The wall in the dark, over which the lamp comes on. Under the card and the buttons, which stay readable.
    const dark = scene.add.rectangle(0, 0, VIEW.width, L.tableY, THEME.ink, 0.4).setOrigin(0);
    c.addAt(dark, c.getIndex(card));
    scene.tweens.add({ targets: dark, alpha: 0, duration: END_MOTION.lampMs, ease: 'Quad.easeOut', onComplete: () => dark.destroy() });
    card.setAlpha(0).setY(16);
    scene.tweens.add({ targets: card, alpha: 1, y: 0, delay: END_MOTION.lampMs / 2, duration: END_MOTION.cardMs, ease: END_MOTION.cardEase });
  }
  return c;
}

export interface JamView {
  panel: JamPanelLayout;
  tray: JamTray;
  screenHeight: number;
  /** Where the messages go: the red label takes that place. */
  message: Rect;
  missing: string;
  stuck: string;
  title: string;
  reason: string;
  continue: { text: string; onClick: () => void };
  retry: { text: string; onClick: () => void };
  reducedMotion: boolean;
  /** Every frame of the way, 0 to 1: the tray moves aside with the panel. */
  onRise: (k: number) => void;
}

/** What is missing under the picture, "no room" beside the stuck tin, and the panel that rises from the bottom edge. */
export function openJam(scene: Phaser.Scene, v: JamView): Container {
  const P = v.panel;
  const missing = label(scene, VIEW.width / 2, v.message.y + v.message.h / 2, v.missing, THEME.type.md, '#ffffff');
  const h = 68;
  const w = missing.width + 56;
  const plate = scene.add.graphics();
  drawMissingLabel(plate, (VIEW.width - w) / 2, missing.y - h / 2, w, h);
  const stuck = scene.add.text(v.tray.text.x, v.tray.text.y, v.stuck, textStyle(scene, 'body', THEME.type.sm, THEME.inkCss)).setOrigin(0, 0.5);
  const signs = scene.add.container(0, 0, [plate, missing, stuck]).setAlpha(0);

  const sheet = scene.add.graphics();
  drawJamSheet(sheet, P.top, v.screenHeight);
  const title = label(scene, P.reason.x, P.titleY, v.title, P.height < 390 ? THEME.type.lg : THEME.type.xl).setOrigin(0, 0.5);
  const size = P.short ? THEME.type.xs : THEME.type.sm;
  const reason = label(scene, P.reason.x, P.reason.y + P.reason.h / 2, v.reason, size, THEME.inkCss, false)
    .setOrigin(0, 0.5).setAlign('left').setWordWrapWidth(P.reason.w);
  const panel = scene.add.container(0, 0, [sheet, title, reason]);
  if (P.continue) panel.add(pillButton(scene, P.continue, v.continue.text, { solid: true, icon: 'plus', name: 'continue', onClick: v.continue.onClick }));
  panel.add(pillButton(scene, P.retry, v.retry.text, { solid: !P.continue, icon: 'retry', size: THEME.type.sm, name: 'retry-panel', onClick: v.retry.onClick }));

  const c = scene.add.container(0, 0, [signs, panel]).setDepth(10);
  if (v.reducedMotion) {
    v.onRise(1);
    panel.setAlpha(0);
    scene.tweens.add({ targets: [panel, signs], alpha: 1, duration: END_MOTION.reducedMs });
    return c;
  }
  const way = { k: 0 };
  const place = () => {
    panel.setY((1 - way.k) * P.height);
    signs.setAlpha(way.k);
    v.onRise(way.k);
  };
  place();
  const rise = scene.tweens.add({ targets: way, k: 1, duration: END_MOTION.jamMs, ease: END_MOTION.jamEase, onUpdate: place, onComplete: place });
  c.once('destroy', () => rise.remove());
  return c;
}
