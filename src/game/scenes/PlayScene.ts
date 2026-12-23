import Phaser from 'phaser';
import { newlyCompletedStage, stageReward, stageSkin, type Skin } from '../../core/album';
import type { MessageKey } from '../../core/i18n';
import { winPanelLayout, winPanelTop, type WinPanelLayout } from '../../core/winPanel';
import { paintCount, winScreenLayout, type WinScreenLayout } from '../../core/winScreen';
import { jamPanelLayout as jamScreenLayout, jamReason, jamTray, type JamPanelLayout as JamScreenLayout, type JamTray } from '../../core/jamScreen';
import { roomNumber } from '../../core/gallery';
import { missingPrimaries, primariesOf } from '../../core/colors';
import { cellDone, colorShown } from '../../core/rules';
import type { StoneEvent } from '../../core/sim';
import { MIN_TOUCH_PX, VIEW, beltPoint, cellRect, boardGap, computeLayout, contains, handSpot, placeTipCard, HEADER_BOTTOM, slotAt, tipMinTouch, tipOkBand, type Layout, type Rect } from '../../core/layout';
import type { Level } from '../../core/level';
import { currentLevel } from '../../core/mapLayout';
import { blockExample, blockerAlpha, blockerSignature, refuseSlotLaunch, unlockColors, type BlockExample } from '../../core/blocked';
import type { Primary } from '../../core/colors';
import { comfortOffered } from '../../core/difficultyMark';
import { JAM_BUTTON, JAM_CANVAS, jamPanelLayout, jamPanelTop, type JamPanelLayout } from '../../core/jamPanel';
import { escapeKey, forecastLeftover, freeSlots, jamEscape, leftoverHint, urgentMark, type JamEscape, type LeftoverForecast, type UrgentMark } from '../../core/leftover';
import { keyThreads, marchOffset, pulseAlpha, queueTabs, threadPath } from '../../core/marks';
import { PANEL_ARM_MS, PANEL_FADE_MS, jamHintKey } from '../../core/panelInput';
import { newlyCompletedUniverse } from '../../core/universeMenu';
import { universeLevels, universeOf } from '../../core/universes';
import { COLOR_CODES } from '../../core/colors';
import {
  beltFull, beltLoad, continueWithExtraSlot, createGame, launchFromColumn, launchFromSlot, step, type GameState, type HitEvent, type Shooter,
} from '../../core/sim';
import {
  guideAllows, guideStep, needsGuide, showsLeftoverHints, tipOnBlockedTap, tipOnFullBelt, tipOnLevelStart, tipOnReturn, type CardTip, type GuideStep,
} from '../../core/onboarding';
import { solve, solveFrom, type Move } from '../../core/solver';
import { missingCells, nearMiss } from '../../core/defeat';
import { bannerFor, changeKey, levelChanges, unseenChanges, type DifficultyChange } from '../../core/levelChanges';
import { defeatsOn } from '../../core/progress';
import { REDUCED_MOTION_QUERY, prefersReducedMotion } from '../../core/motion';
import { pixelRevealFrame, runningReveals } from '../../core/reveal';
import { FILM_PEEL_MS, peelFrame } from '../../core/film';
import { ROOF_DEPTH, roofTies, tunnelRoof } from '../../core/tunnel';
import { sfx } from '../audio';
import { publishDebug } from '../debug';
import {
  LEVELS, STAGES, UNIVERSES, canOpen, getProgress, hintAvailable, levelBand, levelHint, levelTitle, markCompleted, markOf, markTip, recordDefeat, setSkin, setSound, stageTitle, t, tipSeen,
} from '../store';
import { BLUE, BROWN, GREEN, ORANGE, PURPLE, RED, YELLOW } from '../../core/colors';
import { PAINT, SYMBOL, THEME, css } from '../theme';
import { drawChangeIcon } from '../changeIcon';
import { ringFraction } from '../../core/tin';
import { drawDropOnTin, drawMark, drawTin, drawWell, dropHeight, strokeRing, type TinSpec, type TinText } from '../tin';
import { drawTipArt, hasSharedArt } from '../tipArt';
import { LEGEND_ICON, drawLegendIcon } from '../legendArt';
import { legendKeys, legendRows, type LegendId } from '../../core/legend';
import { HAND_W, drawHand, iconButton } from '../icons';
import { drawJamTray } from '../endArt';
import { openJam, openWin } from '../endScreens';
import { drawFrame, drawNameCard, drawRoom, drawTray } from '../playArt';
import { button, cellAt, drawDashed, drawDashedDrop, drawCell, drawFilm, drawIce, drawTunnel, drawStone, iceCounter, keyIcon, label, lockIcon, onTap, progressBar, screenBackground, textStyle, tinAt } from '../ui';
import { openView, unitsPerCssPixel, viewHeight } from '../view';

const TICK_MS = 85;
/** Gap left around each pixel: the paper shows as a thin line between them (#308). */
const CELL_INSET = 1;
/** How long an emptied tin stays in sight with its 0 before it leaves. */
const EMPTY_MS = 220;
/** The round header buttons (#310): back and the legend at the left, sound and restart at the right. */
const HEADER = { home: { x: 60, y: 60 }, legend: { x: 160, y: 60 }, sound: { x: VIEW.width - 160, y: 60 }, retry: { x: VIEW.width - 60, y: 60 } };
/** The stuck tin on the jam panel. */
const PANEL_TIN = 80;
/** How long a refused tap shakes its column and highlights the belt indicator. */
const REFUSE_MS = 450;
/** How long the pixels that block a refused waiting bucket stay circled (#146). */
/** The blocked-lane tip waits this long after a refusal, so the circles and their colour dots are seen first (#176). */
const BLOCKERS_TIP_MS = 1800;
/** Covered bucket reaching the front of its column: it turns over (squash, swap face, unsquash) in this time. */
const REVEAL_MS = 420;
/** Gap between the header and the difficulty-change banner (#77, #229) that hangs under it. */
const BANNER_GAP = 8;
const GUIDE_TEXT = { tap: 'guide.tap', watch: 'guide.watch', next: 'guide.next', free: 'guide.free' } as const;

const tinDebug = (s: Shooter) => ({ ammo: s.ammo, ring: ringFraction(s.ammo, s.start) });

type WinPoint = { x: number; y: number };
const middle = (r: Rect): WinPoint => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export class PlayScene extends Phaser.Scene {
  private level!: Level;
  private gs!: GameState;
  private layout!: Layout;
  private acc = 0;
  private pixels!: Phaser.GameObjects.Graphics;
  private dynamic!: Phaser.GameObjects.Graphics;
  private forecasts = new Map<string, LeftoverForecast>();
  /** Labels drawn on the buckets this frame (debug hook for e2e). */
  private hintLabels: string[] = [];
  /** The jam sign drawn this frame (#293), published for tests. */
  private urgent: UrgentMark | null = null;
  /** Key-to-padlock threads drawn this frame (#288). */
  private threads = 0;
  /** The legend sheet while open (#293, #288): it pauses the game like a tip card. */
  private legend: { card: Phaser.GameObjects.Container; rows: LegendId[]; others: LegendId[]; close: { x: number; y: number } } | null = null;
  /** The way out of the jam a "!" warns about (#182), cached per belt tick. */
  private escape: { key: string; e: JamEscape | null } | null = null;
  private texts: Phaser.GameObjects.Text[] = [];
  private textIndex = 0;
  /** Pixels changed since the last redraw: several hits in one frame cost a single redraw. */
  private pixelsDirty = false;
  private textState = new WeakMap<Phaser.GameObjects.Text, { value: string; size: number; color: string; role: 'head' | 'body' }>();
  private overlay: Phaser.GameObjects.Container | null = null;
  /** The win screen while it shows (#311); `covered` once it hides the board, which is not drawn any more. */
  private win: { layout: WinScreenLayout; covered: boolean } | null = null;
  /** The jam while its panel shows (#311): the panel, and the tray on its way to the left edge. */
  private jam: { panel: JamScreenLayout; tray: JamTray; missing: string } | null = null;
  private slotFrames!: Phaser.GameObjects.Graphics;
  private solution: ReturnType<typeof solve>['moves'] | undefined;
  private ended = false;
  private moves = 0;
  /** What the game has to say (a hint, the guide), and the way out of a jam, which goes first (#182): shown in place of the name card. */
  private message: string | null = null;
  private escapeText: string | null = null;
  private nameCard!: Phaser.GameObjects.Container;
  private messageStrip!: { box: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text };
  /** Guided level 1: current step, or null when the player is on their own. */
  private guide: GuideStep | null = null;
  private guideLayer: Phaser.GameObjects.Container | null = null;
  private tip: { id: CardTip; card: Phaser.GameObjects.Container } | null = null;
  /** Y of the open card's OK button, published for the e2e helpers. */
  private tipOkY = 0;
  private tipBox = { y: 0, h: 0 };
  /** The difficulty-change banner (#77), while it is open: what it says and the box it fills. */
  private banner: { container: Phaser.GameObjects.Container; changes: DifficultyChange[]; fact: string; why: string; y: number; h: number } | null = null;
  /** Cards shown in this level: at most one teaching card per level (#177, rule in core/onboarding). */
  private tipsShown: CardTip[] = [];
  /** Ammo each shooter had when it was launched, to tell whether its loop hit anything. */
  private launchAmmo = new Map<number, number>();
  private hiddenMarks = new Map<number, Phaser.GameObjects.Text>();
  private iceMarks = new Map<number, Phaser.GameObjects.Text>();
  /** Covered buckets that reached the front of their column, with the time their reveal started. */
  private reveals = new Map<number, number>();
  /** Buckets that just ran out of paint (#309): the lane they stood on and when. */
  private emptied: { lane: number; at: number; shooter: Shooter }[] = [];
  /** Hidden pixels turning over (#152): cell → time their reveal started. */
  private pixelReveals = new Map<number, number>();
  /** Hidden pixels uncovered by a shot still in flight: they stay covered until the drop lands. */
  private revealPending = new Set<number>();
  /** How many hidden pixels have turned over in this level, for e2e. */
  private pixelRevealCount = 0;
  private revealFx!: Phaser.GameObjects.Graphics;
  private reducedMotion = false;
  /** Stage completed by this win (album reward), if any. */
  private completedStage: number | null = null;
  /** The universe this win completes for the first time: the win panel leads to its party. */
  private completedUniverse: number | null = null;
  /** Whether this win is the first on this level (the universe bar shows +1). */
  private firstWin = false;
  private universeDone: { done: number; total: number; plusOne: boolean } | null = null;
  private winText = '';
  private winHint = '';
  private rewardButton: Phaser.GameObjects.Container | null = null;
  /** Where the belt load is written (#310), published so tests can check it stays clear of the tray. */
  private beltMarks: { x: number; y: number; w: number; h: number } | null = null;
  /** Last launch refused because the belt was full: the tapped column or slot shakes for a moment. */
  private refused: { column: number; slot: number; at: number; belt: boolean } | null = null;
  private refusals = 0;
  /** Last waiting bucket refused because it could not land a shot (#146): the pixels in its way, circled for a moment. */
  /**
   * Pixels circled after a refused waiting bucket (#146), with the colours that open each one (#176). They stay until the
   * next tap or until one of them changes (`sig`); `gs` ties them to the game they were drawn for, since the scene
   * instance is reused from level to level.
   */
  private blockers: { cells: number[]; unlock: Primary[][]; at: number; sig: string; gs: GameState } | null = null;
  /** The case the blocked-lane tip illustrates: the bucket just refused (#176). */
  private blockedCase: BlockExample | null = null;
  private blockedTaps = 0;
  /** Shots stopped by a stone so far (for tests). */
  private stoneSplashes = 0;
  /** Films torn off so far this level (#98), for the e2e. */
  private filmTears = 0;
  /** #93: this attempt was opened from the jam panel's "Hint" button, which marks the first move of a solution. */
  private hint = false;
  private hintMove: Move | null = null;
  private hintLayer: Phaser.GameObjects.Container | null = null;
  /** #93: one attempt counts as one defeat, also when "+1 slot" lets it jam a second time. */
  private defeatRecorded = false;
  /** #93: cells still missing when the level jammed, shown on the jam panel. */
  private missingList: number[] = [];

  constructor() {
    super('play');
  }

  init(data: { levelId?: number; hint?: boolean }): void {
    // A level the core refuses (locked, or in a closed universe) opens the player's current level instead.
    const requested = data.levelId ?? 1;
    const { unlocked, completed } = getProgress();
    const id = canOpen(requested) ? requested : currentLevel(unlocked, completed, LEVELS.length);
    this.level = LEVELS[id - 1] ?? LEVELS[0]!;
    this.layout = computeLayout(this.level.width, this.level.height, this.level.slots, this.level.columns.length, viewHeight(this));
    this.gs = createGame(this.level, { boardGap: boardGap(this.level.width, this.level.height, viewHeight(this)) });
    this.acc = 0;
    this.texts = [];
    this.overlay = null;
    this.jamL = null;
    this.win = null;
    this.jam = null;
    this.ended = false;
    this.moves = 0;
    this.solution = undefined;
    this.completedStage = null;
    this.completedUniverse = null;
    this.firstWin = false;
    this.universeDone = null;
    this.winText = '';
    this.winHint = '';
    this.rewardButton = null;
    this.guide = null;
    this.escape = null;
    this.message = null;
    this.escapeText = null;
    this.guideLayer = null;
    this.tip = null;
    this.legend = null;
    this.banner = null;
    this.tipOkY = 0;
    this.tipBox = { y: 0, h: 0 };
    this.tipsShown = [];
    this.launchAmmo = new Map();
    this.reveals = new Map();
    this.emptied = [];
    this.pixelReveals = new Map();
    this.revealPending = new Set();
    this.pixelRevealCount = 0;
    this.pixelsDirty = false;
    this.refused = null;
    this.refusals = 0;
    // The scene instance is reused: circles and the count of a previous level must not carry over (#179).
    this.blockers = null;
    this.blockedTaps = 0;
    this.stoneSplashes = 0;
    this.filmTears = 0;
    this.hint = data.hint === true;
    this.hintMove = null;
    this.hintLayer = null;
    this.defeatRecorded = false;
    this.missingList = [];
  }

  /** The level's name, led by its mark (#73): "★ Boss · …" or "◆ Hard · …"; easy and normal levels show the name alone. */
  private subtitleText(): string {
    const mark = markOf(this.level.id);
    const name = levelTitle(this.level.id);
    if (mark === 'boss') return `★ ${t('diff.boss')}  ·  ${name}`;
    return mark === 'hard' ? `◆ ${t('diff.hard')}  ·  ${name}` : name;
  }

  /** The level's name, then its number and difficulty: on the card under the picture, or in the header on a short screen. */
  private createNameCard(): void {
    const { card, message, tall } = this.layout;
    const mark = markOf(this.level.id);
    const difficulty = mark === 'boss' ? `  ·  ★ ${t('diff.boss')}` : mark === 'hard' ? `  ·  ◆ ${t('diff.hard')}` : '';
    const cx = card.x + card.w / 2;
    const name = label(this, cx, card.y + (tall ? 32 : 26), levelTitle(this.level.id), THEME.type.md);
    const number = label(this, cx, card.y + (tall ? 68 : 62), `${t('level.title', { n: this.level.id })}${difficulty}`, THEME.type.xs, THEME.subCss, false);
    if (tall) {
      const w = Math.min(VIEW.width - 2 * THEME.space.md, Math.max(card.w, name.width + 2 * THEME.space.lg, number.width + 2 * THEME.space.lg));
      const paper = this.add.graphics();
      drawNameCard(paper, { ...card, x: cx - w / 2, w });
      this.nameCard = this.add.container(0, 0, [paper, name, number]);
    } else {
      // Between the header's buttons: a long name gets smaller rather than reach them.
      for (const line of [name, number]) line.setScale(Math.min(1, card.w / line.width));
      this.nameCard = this.add.container(0, 0, [name, number]);
    }
    // Over the guide's veil (depth 8), which its text explains; under the tip cards.
    const box = this.add.graphics().setDepth(9);
    const text = label(this, cx, message.y + message.h / 2, '', THEME.type.xs, THEME.paperCss, false).setWordWrapWidth(message.w - 2 * THEME.space.sm).setDepth(9);
    this.messageStrip = { box, text };
  }

  private say(message: string | null): void {
    this.message = message;
    this.showMessage();
  }

  /** Shows what there is to say, in place of the name card or, on a short screen, in the strip above the table. */
  private showMessage(): void {
    // At a jam the red label says what is missing, in this same place (#311).
    const message = this.jam ? null : this.escapeText ?? this.message;
    const { box, text } = this.messageStrip;
    this.nameCard.setVisible((message === null && !this.jam) || !this.layout.tall);
    text.setText(message ?? '');
    box.clear();
    if (message === null) return;
    const area = this.layout.message;
    const h = Math.max(area.h, text.height + THEME.space.sm);
    // A second line grows upwards, never over the tray.
    const y = this.layout.tall ? area.y + (area.h - h) / 2 : area.y + area.h - h;
    text.setY(y + h / 2);
    box.fillStyle(THEME.ink, 1);
    box.fillRoundedRect(area.x, y, area.w, h, THEME.radius.chip);
  }

  create(): void {
    openView(this);
    const { layout } = this;
    this.cameras.main.setScroll(0, 0);
    const room = this.add.graphics();
    drawRoom(room, layout, viewHeight(this));
    drawFrame(room, layout);

    iconButton(this, HEADER.home.x, HEADER.home.y, 'back', () => this.scene.start('menu'), 'home');
    // The legend (#293, #288): every sign of the board in one sheet, opened any time from the header.
    iconButton(this, HEADER.legend.x, HEADER.legend.y, 'legend', () => this.openLegend(), 'legend');
    const soundIcon = () => (getProgress().sound ? 'soundOn' : 'soundOff');
    const sound = iconButton(this, HEADER.sound.x, HEADER.sound.y, soundIcon(), () => {
      const on = !getProgress().sound;
      setSound(on);
      sfx.enabled = on;
      sound.setIcon(soundIcon());
    }, 'sound');
    iconButton(this, HEADER.retry.x, HEADER.retry.y, 'retry', () => this.restart(), 'retry');

    this.createNameCard();
    this.say(levelHint(this.level.id));

    this.slotFrames = this.add.graphics();
    this.drawSlotFrames();

    this.pixels = this.add.graphics();
    this.dynamic = this.add.graphics();
    // Over the pixels, under the "?" marks (depth 3) and the splashes (depth 4).
    this.revealFx = this.add.graphics().setDepth(2);
    this.reducedMotion = prefersReducedMotion(typeof window !== 'undefined' ? window.matchMedia?.(REDUCED_MOTION_QUERY) : null);
    this.createHiddenMarks();
    this.drawPixels();
    this.drawTunnels();

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p.worldX, p.worldY));
    const seen = getProgress().seenTips;
    if (needsGuide(this.level, seen)) this.updateGuide();
    else {
      if (this.hint) this.showHint();
      const tip = tipOnLevelStart(this.level, seen);
      if (tip) this.time.delayedCall(350, () => this.showTip(tip));
      this.showChangeBanner();
    }
    this.publish();
  }

  /**
   * #77: what this level makes harder than the one before, told once. A strip in the subtitle line (icon, the fact,
   * what it means), closed by a tap on it or by the first launch; it covers nothing the player touches. Marked as seen
   * when it opens, so it shows once whatever the player does next. The pure rules are in core/levelChanges.
   */
  private showChangeBanner(): void {
    const shown = bannerFor(unseenChanges(levelChanges(LEVELS, this.level.id), getProgress().seenTips));
    if (shown.length === 0) return;
    for (const c of shown) markTip(changeKey(c));
    const first = shown[0]!;
    const fact = shown.map((c) => (c.kind === 'belt' || c.kind === 'slots' || c.kind === 'columns' ? t(`change.${c.kind}.fact` as const, { n: c.to }) : t(`change.${c.kind}.label` as const))).join(' · ');
    const why = shown.length > 1 ? t('change.limits.why') : t(`change.${first.kind}.why` as const);
    // #229: under the header and over the lamp, so it covers neither the level's name nor the picture.
    const top = HEADER_BOTTOM + BANNER_GAP;
    const pad = THEME.space.xs;
    const x = THEME.space.md;
    const w = VIEW.width - 2 * x;
    const iconW = 84;
    const textW = w - iconW - 56;
    const factText = label(this, x + iconW, top + pad, fact, THEME.type.xs).setOrigin(0, 0).setWordWrapWidth(textW);
    const whyText = label(this, x + iconW, top + pad + factText.height, why, THEME.type.xs, THEME.subCss, false).setOrigin(0, 0).setWordWrapWidth(textW);
    const h = Math.ceil(factText.height + whyText.height) + 2 * pad;
    const g = this.add.graphics();
    g.fillStyle(THEME.paper, 1).fillRoundedRect(x, top, w, h, THEME.radius.panel);
    g.lineStyle(3, THEME.ink, 1).strokeRoundedRect(x, top, w, h, THEME.radius.panel);
    drawChangeIcon(g, first.kind, x + iconW / 2, top + h / 2, 40);
    const close = label(this, x + w - 30, top + h / 2, '✕', THEME.type.sm);
    const zone = this.add.zone(x, top, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    const container = this.add.container(0, 0, [g, factText, whyText, close, zone]).setDepth(6);
    zone.on('pointerdown', () => this.hideChangeBanner());
    this.banner = { container, changes: shown, fact, why, y: top, h };
  }

  private hideChangeBanner(): void {
    if (!this.banner) return;
    this.banner.container.destroy();
    this.banner = null;
    this.publish();
  }

  /**
   * #93: the attempt opened from the jam panel's "Hint" button. The belt is empty, so the solver can answer from the
   * starting state: a white frame and the tutorial hand mark the bucket of its first move (shape and motion, not colour).
   * Playing it leaves a game that can still be won. One hint per attempt: it goes away at the first launch.
   */
  private showHint(): void {
    const move = solveFrom(this.gs).moves[0];
    if (!move) return;
    this.hintMove = move;
    const target = move.from === 'column' ? this.layout.columns[move.index]! : this.layout.slots[move.index]!;
    const pad = 10;
    const boxH = move.from === 'column' ? this.layout.tabsY - target.y + 2 * pad : target.h + 2 * pad;
    const g = this.add.graphics();
    g.lineStyle(6, THEME.white, 1);
    g.strokeRoundedRect(target.x - pad, target.y - pad, target.w + 2 * pad, boxH, THEME.radius.jar);
    g.lineStyle(2, THEME.ink, 1);
    g.strokeRoundedRect(target.x - pad - 4, target.y - pad - 4, target.w + 2 * pad + 8, boxH + 8, THEME.radius.jar);
    const hand = move.from === 'column' ? this.pointAtColumn(target) : this.pointAt({ x: target.x + target.w / 2, y: target.y + target.h / 2 }, target.w / 2);
    this.hintLayer = this.add.container(0, 0, [g, hand]).setDepth(8);
    this.say(t('hint.ready'));
  }

  /** The hand of the guide and of the hint: it touches the tin to tap from the gap beside it, and nods unless motion is reduced. */
  private pointAt(centre: { x: number; y: number }, r: number): Phaser.GameObjects.Graphics {
    const { x, y, side } = handSpot(centre, r, HAND_W);
    const hand = this.add.graphics().setPosition(x, y);
    drawHand(hand, side);
    if (!this.reducedMotion) this.tweens.add({ targets: hand, x: x + side * 9, y: y + 12, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return hand;
  }

  private pointAtColumn(column: { x: number; w: number }): Phaser.GameObjects.Graphics {
    return this.pointAt({ x: column.x + column.w / 2, y: this.layout.queueY[0]! }, this.layout.tins.front / 2);
  }

  /** A resize may rebuild the level only before the first move and with no panel open. */
  canRelayout(): boolean {
    return this.moves === 0 && !this.overlay;
  }

  relayoutData(): { levelId: number; hint: boolean } {
    // A resize before the first move keeps the hint: the attempt has not started yet.
    return { levelId: this.level.id, hint: this.hint };
  }

  private restart(): void {
    this.scene.restart({ levelId: this.level.id });
  }

  private tap(x: number, y: number): void {
    sfx.unlock();
    if (this.overlay || this.tip || this.legend || this.gs.status !== 'playing') return;
    // Any tap moves on from the last refusal: its circles have had their say (#176).
    if (this.blockers) {
      this.blockers = null;
      this.publish();
    }
    const pt = { x, y };
    const column = this.layout.columns.findIndex((r) => contains(r, pt));
    // Logical units per real pixel: a tap target is never smaller than 44 px, however small the screen.
    const slot = column < 0 ? slotAt(this.layout.slots, pt, MIN_TOUCH_PX * unitsPerCssPixel(this)) : -1;
    if (this.guide && !guideAllows(this.guide, column >= 0 ? column : null, this.guideTarget() ?? -1)) return;
    const wanted: Shooter | null | undefined = column >= 0 ? this.gs.queues[column]?.[0] : slot >= 0 ? this.gs.slots[slot] : null;
    if (!wanted) return;
    if (beltFull(this.gs)) {
      this.refuse(column, slot);
      return;
    }
    const stuck = slot >= 0 ? refuseSlotLaunch(this.gs, slot) : null;
    if (stuck) {
      this.refuseBlocked(slot, stuck.blockers);
      return;
    }
    if (column >= 0 ? !launchFromColumn(this.gs, column) : !launchFromSlot(this.gs, slot)) return;
    this.launchAmmo.set(wanted.id, wanted.ammo);
    this.moves += 1;
    this.hideChangeBanner();
    sfx.launch();
    if (this.hintLayer) {
      this.hintLayer.destroy();
      this.hintLayer = null;
    }
    if (this.guide) this.updateGuide();
    else this.say(null);
    this.publish();
  }

  /** A tap the full belt cannot take: shake what was tapped, light up the belt indicator, explain once. */
  private refuse(column: number, slot: number): void {
    this.refused = { column, slot, at: this.time.now, belt: true };
    this.refusals += 1;
    sfx.refuse();
    const tip = tipOnFullBelt(getProgress().seenTips);
    // A short delay lets the shake and the indicator be seen before the card covers them.
    if (tip && !this.guide) this.time.delayedCall(REFUSE_MS, () => this.showTip(tip));
    this.publish();
  }

  /**
   * A waiting bucket that would ride a whole lap without landing a shot (#146): it stays put and shakes, the pixels in
   * its way are circled, and the blocked-lane tip explains the rule the first time.
   */
  private refuseBlocked(slot: number, cells: number[]): void {
    const { gs } = this;
    this.refused = { column: -1, slot, at: this.time.now, belt: false };
    const unlock = cells.map((c) => unlockColors(this.level, gs, c));
    this.blockers = { cells, unlock, at: this.time.now, sig: blockerSignature(gs, cells), gs };
    const color = gs.slots[slot]?.color;
    this.blockedCase = color ? blockExample(this.level, gs, gs.lanes, color, cells) : null;
    this.blockedTaps += 1;
    sfx.refuse();
    const tip = tipOnBlockedTap(getProgress().seenTips);
    // The card waits for the circles and their colour dots to be seen first.
    if (tip && !this.guide) this.time.delayedCall(BLOCKERS_TIP_MS, () => this.showTip(tip));
    this.publish();
  }

  // ---------- onboarding ----------

  /** Column the guide points at: the solver's first two moves, when they are column launches. */
  private guideTarget(step: GuideStep | null = this.guide): number | null {
    const move = this.solutionMoves()[step === 'next' ? 1 : 0];
    return move && move.from === 'column' ? move.index : null;
  }

  private updateGuide(): void {
    let next: GuideStep = guideStep(this.moves, this.gs.belt.length + this.gs.pending.length > 0);
    // If the solution's second move is a slot relaunch there is no column to point at.
    if (next === 'next' && this.guideTarget('next') === null) next = 'free';
    if (next === this.guide) return;
    this.guide = next;
    this.guideLayer?.destroy();
    this.guideLayer = null;
    const text = GUIDE_TEXT;
    // The text takes the name card's place, under the picture: away from the slots and the highlighted column.
    this.say(t(text[next]));
    if (next === 'free') {
      this.guide = null;
      markTip('guide');
      this.publish();
      return;
    }
    if (next === 'watch') {
      this.publish();
      return;
    }
    const target = this.layout.columns[this.guideTarget()!]!;
    const g = this.add.graphics();
    g.fillStyle(THEME.ink, 0.35);
    const top = 0;
    const bottom = viewHeight(this);
    const pad = 10;
    // Dim everything except the target column.
    g.fillRect(0, top, VIEW.width, target.y - pad - top);
    g.fillRect(0, target.y - pad, target.x - pad, bottom - target.y + pad);
    g.fillRect(target.x + target.w + pad, target.y - pad, VIEW.width - target.x - target.w - pad, bottom - target.y + pad);
    const boxH = this.layout.tabsY - target.y + 2 * pad;
    g.fillRect(target.x - pad, target.y - pad + boxH, target.w + 2 * pad, bottom - target.y + pad - boxH);
    g.lineStyle(6, THEME.white, 1);
    // The hole in the shade is square: a small corner keeps the frame over it.
    g.strokeRoundedRect(target.x - pad, target.y - pad, target.w + 2 * pad, boxH, 6);
    const hand = this.pointAtColumn(target);
    this.guideLayer = this.add.container(0, 0, [g, hand]).setDepth(8);
    this.publish();
  }

  /**
   * The legend sheet (#293, #288; sheet C of the symbols canvas): the signs this level uses as full rows (icon, name,
   * one line), then every other sign as a small icon with its name. The game waits while it is open; ✕ closes it.
   */
  private openLegend(): void {
    // At a jam the board is still in sight, so its signs can still be asked about (#311).
    if (this.legend || this.tip || (!this.jam && (this.overlay || this.gs.status !== 'playing'))) return;
    const all = legendRows(this.level);
    const rows = all.filter((r) => r.here).map((r) => r.id);
    const others = all.filter((r) => !r.here).map((r) => r.id);
    const w = VIEW.width - 2 * THEME.space.lg;
    const x0 = THEME.space.lg;
    const pad = THEME.space.md;
    const shade = screenBackground(this, THEME.ink, 0.45).setInteractive();
    const bg = this.add.graphics();
    const g = this.add.graphics();
    const inner = this.add.container(0, 0, [bg, g]);
    const card = this.add.container(0, 0, [shade, inner]).setDepth(12);
    inner.add(label(this, x0 + pad, 56, t('legend.title'), THEME.type.md).setOrigin(0, 0.5));
    let y = 112;
    inner.add(label(this, x0 + pad, y, t('legend.here'), THEME.type.xs, THEME.subCss).setOrigin(0, 0.5));
    y += 28;
    const iconX = x0 + pad + LEGEND_ICON / 2;
    const textX = iconX + LEGEND_ICON / 2 + THEME.space.sm;
    for (const id of rows) {
      const keys = legendKeys(id);
      const title = label(this, textX, y, t(keys.title), THEME.type.sm).setOrigin(0, 0).setAlign('left');
      const body = label(this, textX, y + title.height + 2, t(keys.body), THEME.type.xs, THEME.subCss, false).setOrigin(0, 0).setAlign('left')
        .setWordWrapWidth(x0 + w - pad - textX);
      const h = Math.max(LEGEND_ICON + 8, title.height + 2 + body.height + 12);
      drawLegendIcon(this, g, (o) => inner.add(o), id, iconX, y + Math.min(h, LEGEND_ICON + 8) / 2);
      inner.add([title, body]);
      y += h;
    }
    if (others.length > 0) {
      g.lineStyle(2, THEME.beltDark, 1);
      g.lineBetween(x0 + pad, y + 8, x0 + w - pad, y + 8);
      y += 24;
      const cols = 3;
      const cellW = (w - 2 * pad) / cols;
      for (let i = 0; i < others.length; i += cols) {
        let rowH = 0;
        others.slice(i, i + cols).forEach((id, k) => {
          const cx = x0 + pad + cellW * (k + 0.5);
          drawLegendIcon(this, g, (o) => inner.add(o), id, cx, y + LEGEND_ICON / 2);
          const name = label(this, cx, y + LEGEND_ICON + 6, t(legendKeys(id).title), THEME.type.xs, THEME.subCss, false).setOrigin(0.5, 0)
            .setWordWrapWidth(cellW - 8);
          inner.add(name);
          rowH = Math.max(rowH, LEGEND_ICON + 6 + name.height + 16);
        });
        y += rowH;
      }
    }
    const h = y + pad;
    bg.fillStyle(THEME.bg, 1);
    bg.fillRoundedRect(x0, 0, w, h, THEME.radius.panel);
    // On a short screen the sheet shrinks to fit, centred; the ✕ keeps a full-size touch target.
    const room = viewHeight(this) - 2 * THEME.space.sm;
    const scale = Math.min(1, room / h);
    const top = Math.max(THEME.space.sm, (viewHeight(this) - h * scale) / 2);
    const closeLocal = { x: x0 + w - pad - 30, y: 56 };
    const close = () => {
      card.destroy();
      this.legend = null;
      this.publish();
    };
    inner.add(button(this, closeLocal.x, closeLocal.y, 72, 64, '✕', close, { fill: THEME.belt, color: THEME.inkCss, name: 'legend-close', minTouch: tipMinTouch(scale) }));
    inner.setScale(scale);
    inner.x = (VIEW.width / 2) * (1 - scale);
    inner.y = top;
    this.legend = { card, rows, others, close: { x: inner.x + closeLocal.x * scale, y: top + closeLocal.y * scale } };
    this.publish();
  }

  private showTip(id: CardTip): void {
    if (this.legend || this.tip || tipSeen(id) || this.gs.status !== 'playing') return;
    // The card is drawn in its own coordinates (top = 0), sized to its content, then docked just below the belt so the
    // belt and the slots it talks about stay in view (#177).
    // On a short screen the picture leaves less room under it (#310): the card is wider, and its content sits closer to the top.
    const w = this.layout.tall ? 600 : VIEW.width - 2 * THEME.space.sm;
    const x0 = (VIEW.width - w) / 2;
    const y0 = this.layout.tall ? 0 : -THEME.space.md;
    const shade = screenBackground(this, THEME.ink, 0.45).setInteractive();
    const bg = this.add.graphics();
    const g = this.add.graphics();
    const inner = this.add.container(0, 0, [bg, g]);
    const card = this.add.container(0, 0, [shade, inner]).setDepth(12);
    inner.add(label(this, VIEW.width / 2, y0 + 60, t(`tip.${id}.title` as const), THEME.type.lg));
    const sq = (gx: number, gy: number, fill: number) => {
      g.fillStyle(fill, 1);
      g.fillRoundedRect(gx - 24, gy - 24, 48, 48, THEME.radius.cell);
    };
    const cx = VIEW.width / 2;
    if (hasSharedArt(id)) drawTipArt(this, g, (o) => inner.add(o), id, cx, y0, this.level.beltCapacity);
    else if (id === 'slots') {
      // The waiting slots, as on page 2 of How to play: two buckets parked, one slot still free (#177).
      const y = y0 + 190;
      [YELLOW, BLUE, null].forEach((col, i) => {
        const sx = cx - 105 + i * 105;
        drawWell(g, sx, y, 88);
        if (col !== null) tinAt(this, g, (o) => inner.add(o), { x: sx, y, size: 76, color: col });
      });
    } else if (id === 'mixing') {
      // Visual equations: the whole tip in one glance. Rows packed at 56px (48px squares + 8) so the card fits under
      // the belt even on a 360×640 phone (#177).
      const rows: [number, number, number][] = [[RED, YELLOW, ORANGE], [YELLOW, BLUE, GREEN], [RED, BLUE, PURPLE]];
      rows.forEach(([a, b, c], i) => {
        const y = y0 + 125 + i * 56;
        [a, b, c].forEach((col, k) => cellAt(g, cx - 126 + k * 120, y, 48, col, col));
        inner.add(label(this, cx - 66, y, '+', THEME.type.md));
        inner.add(label(this, cx + 54, y, '=', THEME.type.md));
      });
    } else if (id === 'brown') {
      // Red + yellow + blue = brown, then a brown pixel with two of its three wedges painted: blue is missing.
      const y = y0 + 150;
      [RED, YELLOW, BLUE, BROWN].forEach((col, k) => cellAt(g, cx - 210 + k * 120 + (k === 3 ? 20 : 0), y, 48, col, col));
      inner.add(label(this, cx - 150, y, '+', THEME.type.md));
      inner.add(label(this, cx - 30, y, '+', THEME.type.md));
      inner.add(label(this, cx + 100, y, '=', THEME.type.md));
      const y2 = y0 + 225;
      cellAt(g, cx - 80, y2, 48, BROWN, RED | YELLOW);
      inner.add(label(this, cx, y2, `${SYMBOL[BLUE]}→`, THEME.type.sm, css(PAINT[BLUE]!)));
      cellAt(g, cx + 80, y2, 48, BROWN, BROWN);
    } else if (id === 'lock') {
      // Key done → padlock opens → the pixel can be painted.
      const y = y0 + 200;
      cellAt(g, cx - 200, y, 48, YELLOW, YELLOW, false);
      keyIcon(g, cx - 200, y, 38);
      inner.add(label(this, cx - 120, y, '→', THEME.type.lg));
      cellAt(g, cx - 40, y, 48, RED, 0, false);
      lockIcon(g, cx - 40, y, 36);
      inner.add(label(this, cx + 40, y, '→', THEME.type.lg));
      cellAt(g, cx + 120, y, 48, RED, 0);
      inner.add(label(this, cx + 200, y, '●→', THEME.type.sm, css(PAINT[RED]!)));
    } else if (id === 'covered') {
      // A "?" bucket behind the front → at the front it shows its colour.
      const y = y0 + 200;
      const bucket = (x: number, covered: boolean) => tinAt(this, g, (o) => inner.add(o), { x, y, size: 80, color: BLUE, covered });
      bucket(cx - 110, true);
      inner.add(label(this, cx, y, '→', THEME.type.lg));
      bucket(cx + 110, false);
    } else if (id === 'blocked') {
      // The bucket just refused (#176): its shot → the first cell in its way (circled, with what opens it) → the pixel
      // it wanted behind. Without a case (never expected), a blue shot stopped by an orange pixel.
      const ex: BlockExample = this.blockedCase ?? { color: BLUE, front: { kind: 'pixel', target: ORANGE, paint: 0, ice: false, unlock: [RED, YELLOW] }, behind: BLUE };
      const y = y0 + 200;
      const fx = cx - 110;
      // The refused bucket itself, as big as the pixels: a small "■→" alone read as "the picture is orange" (T17).
      const bx = cx - 236;
      tinAt(this, g, (o) => inner.add(o), { x: bx, y, size: 64, color: ex.color });
      inner.add(label(this, cx - 178, y, '→', THEME.type.md, css(PAINT[ex.color]!)));
      const f = ex.front;
      if (f.kind === 'stone') drawStone(g, fx - 24, y - 24, 48, 48);
      else if (f.kind === 'hidden') {
        sq(fx, y, THEME.hidden);
        inner.add(label(this, fx, y, '?', THEME.type.md, '#ffffff'));
      } else {
        cellAt(g, fx, y, 48, f.target, f.kind === 'pixel' ? f.paint : 0, f.kind === 'pixel');
        if (f.kind === 'locked') lockIcon(g, fx, y, 36);
        else if (f.ice) {
          drawIce(g, fx - 24, y - 24, 48, 48);
          const mark = iceCounter(this, fx - 24, y - 24, 48, 48);
          if (mark) inner.add(mark);
        }
      }
      g.lineStyle(5, THEME.ink, 1);
      g.strokeCircle(fx, y, 38);
      if (f.kind === 'pixel') this.unlockDots(g, f.unlock, fx, y - 38, 13, (dx, dy, s) => inner.add(label(this, dx, dy, s, 14, THEME.inkCss)));
      inner.add(label(this, cx - 20, y, '✕', THEME.type.md, THEME.inkCss));
      cellAt(g, cx + 70, y, 48, ex.behind, 0);
    }
    const bodyY = (id === 'mixing' ? y0 + 280 : id === 'leftover' ? y0 + 250 : y0 + 290) - (this.layout.tall ? 0 : THEME.space.xs);
    const text = label(this, VIEW.width / 2, bodyY, t(`tip.${id}.body` as const, { n: this.level.beltCapacity }), THEME.type.sm, THEME.subCss, false)
      .setWordWrapWidth(w - 60).setOrigin(0.5, 0);
    inner.add(text);
    // Height fitted to the text: no empty band between the body and the button (P3 of #174).
    const pad = this.layout.tall ? THEME.space.md : THEME.space.sm;
    const h = Math.ceil(text.y + text.height) + pad + 80 + pad;
    bg.fillStyle(THEME.bg, 1);
    bg.fillRoundedRect(x0, 0, w, h, THEME.radius.panel);
    const okY = h - pad - 40;
    const belt = this.layout.belt;
    // Docked under the belt; on short screens the card shrinks a little first, and rises over the belt only as a last
    // resort (#177). The scale is centred on the view, so the card stays centred horizontally.
    const { top, scale } = placeTipCard(belt.y + belt.h, viewHeight(this), h, THEME.space.xs);
    const dismiss = () => {
      markTip(id);
      card.destroy();
      this.tip = null;
      this.publish();
    };
    // #286: the button keeps a full-size touch target however much the card shrank, and the band around it (from just
    // above the last text line to the card's foot) answers too, at once like the button. The rest of the card still
    // swallows taps: on a short phone it lies over the columns, and a launch tap must not close it unread.
    const band = tipOkBand(text.y + text.height, h, THEME.space.md);
    const foot = this.add.zone(x0, band.y, w, band.h).setOrigin(0);
    onTap(this, foot, dismiss);
    inner.add(foot);
    inner.add(button(this, VIEW.width / 2, okY, 300, 80, t('tip.gotIt'), dismiss, { name: 'tip-ok', minTouch: tipMinTouch(scale) }));
    inner.setScale(scale);
    inner.x = (VIEW.width / 2) * (1 - scale);
    inner.y = top;
    this.tipOkY = top + okY * scale;
    this.tipBox = { y: top, h: h * scale };
    this.tipsShown.push(id);
    this.tip = { id, card };
    // #293: "why it came back" lets the pills show; draw them now, behind the card, so what is published matches.
    this.drawDynamic(this.acc / TICK_MS);
    this.publish();
  }

  update(_time: number, delta: number): void {
    if (this.gs.status === 'playing' && !this.tip && !this.legend) {
      this.acc += Math.min(delta, 250);
      while (this.acc >= TICK_MS && this.gs.status === 'playing') {
        this.acc -= TICK_MS;
        step(this.gs);
        for (const e of this.gs.events) this.splash(e);
        for (const e of this.gs.stoneHits) this.stoneSplash(e);
        for (const d of this.gs.departures) {
          if (d.slot === null) {
            // It empties on a hit: that lane is where it stood.
            const hit = this.gs.events.find((e) => e.shooterId === d.shooterId);
            if (hit) this.emptied.push({ lane: hit.lane, at: this.time.now, shooter: { id: d.shooterId, color: hit.color, ammo: 0, pos: hit.lane, traveled: 0 } });
            continue;
          }
          const back = this.gs.slots[d.slot];
          const tip = tipOnReturn(back?.ammo !== this.launchAmmo.get(d.shooterId), getProgress().seenTips, this.tipsShown);
          if (tip && !this.guide) this.showTip(tip);
        }
        if (this.guide) this.updateGuide();
        this.publish();
      }
    }
    if (!this.ended && this.gs.status !== 'playing') this.finish();
    if (this.win?.covered) return;
    if (this.pixelsDirty) {
      this.pixelsDirty = false;
      this.drawPixels();
    }
    this.drawPixelReveals();
    this.drawDynamic(this.gs.status === 'playing' ? this.acc / TICK_MS : 0);
  }

  // ---------- rendering ----------

  private drawPixels(): void {
    const g = this.pixels;
    g.clear();
    const { targets } = this.level;
    const inset = CELL_INSET;
    targets.forEach((target, i) => {
      if (this.level.stone[i]) {
        const r = cellRect(this.layout, this.level.width, i);
        drawStone(g, r.x + inset, r.y + inset, r.w - 2 * inset, r.h - 2 * inset);
        return;
      }
      if (!target) return;
      const r = cellRect(this.layout, this.level.width, i);
      const x = r.x + inset, y = r.y + inset, w = r.w - 2 * inset, h = r.h - 2 * inset;
      const paint = this.gs.paint[i]!;
      if (this.gs.hidden[i] || this.revealPending.has(i)) {
        // Hidden: no hint of the colour, just a "?" (text drawn once in createHiddenMarks).
        g.fillStyle(THEME.hidden, 1);
        g.fillRoundedRect(x, y, w, h, THEME.radius.cell);
        return;
      }
      // A pixel turning over keeps its "?" until the cover is gone (drawPixelReveals).
      if (!this.pixelReveals.has(i)) {
        this.hiddenMarks.get(i)?.destroy();
        this.hiddenMarks.delete(i);
      }
      // The board behind the win panel is the finished picture: no signs left on it (#308).
      const done = cellDone(this.level, this.gs, i);
      drawCell(g, x, y, w, h, target, done ? target : paint, this.gs.status !== 'won');
      if (done) return;
      if (this.gs.locked[i]) {
        // Locked: the colour still shows (so the player can plan), under a veil and an ink padlock.
        g.fillStyle(THEME.paper, 0.55);
        g.fillRoundedRect(x, y, w, h, THEME.radius.cell);
        lockIcon(g, x + w / 2, y + h / 2, h * 0.72);
      } else if (this.level.keys[i]) {
        // Key: what opens the padlocks, until it is done.
        this.drawKey(g, i);
      }
      // Film (#98): a veil of the colour that tears it off first, with a dashed border and that colour's shape.
      if (this.gs.film[i]! > 0) drawFilm(g, x, y, w, h, this.gs.film[i] as Primary);
      // Ice (#150): a block of ice with the hits of its colour that still break it.
      if (this.gs.ice[i]! > 0) {
        drawIce(g, x, y, w, h, this.gs.ice[i]!);
        if (!this.iceMarks.has(i)) {
          const mark = iceCounter(this, x, y, w, h, this.gs.ice[i]!);
          if (mark) this.iceMarks.set(i, mark.setDepth(3));
        }
      } else {
        this.iceMarks.get(i)?.destroy();
        this.iceMarks.delete(i);
      }
    });
  }

  private startPixelReveal(cell: number): void {
    this.revealPending.delete(cell);
    this.pixelReveals.set(cell, this.time.now);
    this.pixelRevealCount += 1;
    sfx.reveal();
  }

  /**
   * Hidden pixels turning over (#152, docs/design/152-rivelazione.md): the cover squashes away with its "?", the face
   * opens full of the revealed colour with an ink rim, then fades into the pixel to paint drawn underneath. With reduced
   * motion the colour and the rim hold still, then go. Frames come from core/reveal.
   */
  private drawPixelReveals(): void {
    if (this.pixelReveals.size === 0) return;
    const g = this.revealFx;
    g.clear();
    const inset = CELL_INSET;
    for (const [cell, start] of this.pixelReveals) {
      const f = pixelRevealFrame(this.time.now - start, this.reducedMotion);
      const mark = this.hiddenMarks.get(cell);
      if (f.cover <= 0 && mark) {
        mark.destroy();
        this.hiddenMarks.delete(cell);
      }
      if (f.done) {
        this.pixelReveals.delete(cell);
        continue;
      }
      const r = cellRect(this.layout, this.level.width, cell);
      const x = r.x + inset, y = r.y + inset, w = r.w - 2 * inset, h = r.h - 2 * inset;
      const cx = x + w / 2;
      if (f.cover > 0) {
        const cw = Math.max(w * f.cover, 1);
        g.fillStyle(THEME.hidden, 1);
        g.fillRoundedRect(cx - cw / 2, y, cw, h, Math.min(THEME.radius.cell, cw / 2));
        mark?.setScale(f.cover, 1);
      }
      if (f.face > 0 && f.fill > 0) {
        const fw = Math.max(w * f.face, 1);
        g.fillStyle(PAINT[this.level.targets[cell]!]!, f.fill);
        g.fillRoundedRect(cx - fw / 2, y, fw, h, Math.min(THEME.radius.cell, fw / 2));
      }
      if (f.ring > 0) {
        g.lineStyle(3, THEME.ink, f.ring);
        g.strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, THEME.radius.cell);
      }
    }
    if (this.pixelReveals.size === 0) g.clear();
  }

  private createHiddenMarks(): void {
    this.hiddenMarks = new Map();
    this.iceMarks = new Map();
    this.gs.hidden.forEach((hidden, i) => {
      if (!hidden) return;
      const r = cellRect(this.layout, this.level.width, i);
      this.hiddenMarks.set(i, label(this, r.x + r.w / 2, r.y + r.h / 2, '?', Math.max(r.w * 0.55, 22), '#ffffff').setDepth(3));
    });
  }


  private drawSlotFrames(): void {
    this.slotFrames.clear();
    if (this.jam) drawJamTray(this.slotFrames, this.jam.tray);
    else drawTray(this.slotFrames, this.layout);
  }

  /** Pooled text. Phaser re-rasterises and re-uploads a text on every setText/setFontSize/setColor, so only changes are applied. */
  private text(x: number, y: number, value: string, size: number, color = '#ffffff', originX = 0.5, role: 'head' | 'body' = 'head'): Phaser.GameObjects.Text {
    let t = this.texts[this.textIndex];
    if (!t) {
      t = this.add.text(0, 0, '', textStyle(this, 'head', THEME.type.xs, color)).setOrigin(0.5).setDepth(5);
      this.texts.push(t);
    }
    this.textIndex += 1;
    const shown = this.textState.get(t);
    t.setVisible(true).setOrigin(originX, 0.5).setPosition(x, y);
    if ((shown?.role ?? 'head') !== role) t.setStyle(textStyle(this, role, size, color));
    if (shown?.value !== value) t.setText(value);
    if (shown?.size !== size) t.setFontSize(size);
    if (shown?.color !== color) t.setColor(color);
    this.textState.set(t, { value, size, color, role });
    return t;
  }

  /** A bucket on the board (#309): a tin seen from above with its shots left; `extra` tells its state. */
  private tin(x: number, y: number, size: number, s: Shooter, extra: Pick<TinSpec, 'covered' | 'squash' | 'mark'> = {}): void {
    this.tinTexts(drawTin(this.dynamic, { x, y, size, color: s.color, ammo: s.ammo, start: s.start, skin: getProgress().skin, ...extra }));
  }

  private tinTexts(texts: readonly TinText[]): void {
    for (const t of texts) this.text(t.x, t.y, t.value, t.size, t.color);
  }

  /** Cover state of a column bucket: hidden behind the front, then turning over once it reaches the front. */
  private columnFace(s: Shooter, k: number): { covered: boolean; squash: number } {
    if (!s.covered) return { covered: false, squash: 1 };
    if (!colorShown(s, k)) return { covered: true, squash: 1 };
    let start = this.reveals.get(s.id);
    if (start === undefined) {
      start = this.time.now;
      this.reveals.set(s.id, start);
      sfx.reveal();
    }
    const p = Math.min((this.time.now - start) / REVEAL_MS, 1);
    return { covered: p < 0.5, squash: Math.abs(Math.cos(p * Math.PI)) };
  }

  /**
   * Tunnel (#99): the roof over the blind lanes of the belt, above the buckets (depth 5 holds their ammo) so they slip
   * under it and come out at the other mouth; the banner and cards (depth 6 and up) still open over it. Static: nothing moves, so there is nothing for reduced motion to cut.
   */
  private drawTunnels(): void {
    const { level, layout } = this;
    if (level.tunnels.length === 0) return;
    const roof = tunnelRoof(layout, level.width, level.height, level.tunnels);
    const g = this.add.graphics().setDepth(ROOF_DEPTH);
    drawTunnel(g, roof, roofTies(layout, level.width, level.height, level.tunnels));
  }

  private drawDynamic(alpha: number): void {
    const { layout, gs } = this;
    this.dynamic.clear();
    this.textIndex = 0;

    // Just emptied (#309): the bare tin with its 0 stays where it ran out for a moment, under the ones still riding.
    this.emptied = this.emptied.filter((e) => this.time.now - e.at < EMPTY_MS);
    for (const e of this.emptied) {
      const p = beltPoint(layout, e.lane);
      this.tin(p.x, p.y, layout.tins.belt, e.shooter);
    }
    // Drawn from the last in line, so the next one to board is on top.
    [...gs.pending].reverse().forEach((s, k) => {
      const i = gs.pending.length - 1 - k;
      this.tin(layout.entry.x, layout.entry.y + i * 12, layout.tins.belt, s);
    });
    for (const s of gs.belt) {
      const p = beltPoint(layout, s.pos - 1 + alpha);
      this.tin(p.x, p.y, layout.tins.belt, s);
    }
    // The one that found no place (#309): beside the full tray, with a red ring, where the belt load is written.
    const trayRight = layout.tray.x + layout.tray.w;
    const side = VIEW.width - trayRight;
    const stuck = this.jam?.tray.stuck ?? { x: trayRight + side / 2, y: layout.tray.y + layout.tray.h / 2, size: Math.min(layout.tins.slot, side - 40) };
    [...gs.jammed].reverse().forEach((s) => this.tin(stuck.x, stuck.y, stuck.size, s, { mark: 'stuck' }));
    const since = this.refused ? this.time.now - this.refused.at : Infinity;
    const flashing = since < REFUSE_MS;
    // Decaying side-to-side shake of whatever was tapped.
    const shake = flashing ? Math.sin(since / 25) * 8 * (1 - since / REFUSE_MS) : 0;
    this.drawKeyThreads();
    if (!this.jam) this.drawCounts(flashing && !!this.refused?.belt);
    this.drawBlockers();
    const slots = this.jam?.tray.slots ?? layout.slots;
    gs.slots.forEach((s, i) => {
      const r = slots[i];
      const dx = this.refused?.slot === i ? shake : 0;
      if (s && r) this.tin(r.x + r.w / 2 + dx, r.y + r.h / 2, layout.tins.slot, s);
    });
    gs.queues.forEach((queue, c) => {
      const r = layout.columns[c]!;
      const dx = this.refused?.column === c ? shake : 0;
      queue.slice(0, layout.shown).forEach((s, k) => {
        const face = this.columnFace(s, k);
        this.tin(r.x + r.w / 2 + dx, layout.queueY[k]!, k === 0 ? layout.tins.front : layout.tins.queued, s, face);
      });
      // One tab per bucket hidden behind the ones shown (#288, instead of "+N"): counted, not read.
      const top = layout.tabsY;
      for (const tab of queueTabs(queue.length - layout.shown)) {
        const g = this.dynamic;
        g.fillStyle(THEME.paper, 1);
        g.fillRoundedRect(r.x + r.w / 2 + tab.x + dx, top + tab.y, tab.w, tab.h, tab.h / 2);
        g.lineStyle(2, THEME.subColor, 1);
        g.strokeRoundedRect(r.x + r.w / 2 + tab.x + dx, top + tab.y, tab.w, tab.h, tab.h / 2);
      }
    });

    this.drawLeftoverHints();

    for (let i = this.textIndex; i < this.texts.length; i++) this.texts[i]!.setVisible(false);
  }

  /**
   * Leftover preview (#145, drawn as a sign since #293): a white drop with the number N on every bucket that could be
   * launched (top of a column, or waiting in a slot) and would come back with N shots; no drop, it empties. When that
   * return would take the last free waiting slot, a dashed drop pulses in that slot (the old "!"); when no slot would be
   * left at all, the whole waiting row pulses. The forecast ignores the buckets already on the belt, so it is exact on
   * a quiet belt and an estimate otherwise.
   */
  private drawLeftoverHints(): void {
    const { layout, gs } = this;
    this.hintLabels = [];
    this.urgent = null;
    // #293: no drop before its card ("why it came back") has opened.
    if (gs.status !== 'playing' || !showsLeftoverHints(getProgress().seenTips, this.tip?.id ?? null)) {
      this.drawEscape(null);
      return;
    }
    const g = this.dynamic;
    const buckets: { s: Shooter; x: number; y: number; size: number }[] = [];
    gs.queues.forEach((q, c) => {
      const r = layout.columns[c]!;
      if (q[0]) buckets.push({ s: q[0], x: r.x + r.w / 2, y: layout.queueY[0]!, size: layout.tins.front });
    });
    gs.slots.forEach((s, i) => {
      const r = layout.slots[i];
      if (s && r) buckets.push({ s, x: r.x + r.w / 2, y: r.y + r.h / 2, size: layout.tins.slot });
    });
    const free = freeSlots(gs);
    const shown: LeftoverForecast[] = [];
    for (const b of buckets) {
      const key = `${gs.tick}:${free}:${b.s.id}`;
      let f = this.forecasts.get(key);
      if (!f) {
        if (this.forecasts.size > 64) this.forecasts.clear();
        f = forecastLeftover(gs, b.s.color, b.s.ammo);
        this.forecasts.set(key, f);
      }
      const hint = leftoverHint(f);
      if (!hint) continue;
      shown.push(f);
      this.hintLabels.push(hint.label);
      this.tinTexts([drawDropOnTin(g, b.x, b.y, b.size, hint.leftover, dropHeight(b.size), b.size === layout.tins.front ? 0.5 : undefined)]);
    }
    this.urgent = urgentMark(gs, shown);
    this.drawUrgent(this.urgent);
    this.drawEscape(buckets.map((b) => b.s.id).join(','));
  }

  /** The pulsing sign of a jam about to happen (#293): a dashed red drop in the last free slot, or the whole row. */
  private drawUrgent(mark: UrgentMark | null): void {
    if (!mark) return;
    const g = this.dynamic;
    const alpha = pulseAlpha(this.time.now, this.reducedMotion);
    if (mark.kind === 'full') {
      // Round the whole tray, never round a tin: a red ring on a tin means it does not fit (#309).
      const { tray } = this.layout;
      g.lineStyle(6, THEME.alert, alpha);
      g.strokeRoundedRect(tray.x, tray.y, tray.w, tray.h, tray.h / 2);
    } else {
      const r = this.layout.slots[mark.index]!;
      strokeRing(g, r.x + r.w / 2, r.y + r.h / 2, r.w / 2 + 2, 5, THEME.alert, alpha);
      drawDashedDrop(g, r.x + r.w / 2, r.y + r.h / 2, r.h * 0.62, THEME.alert, alpha, 4);
    }
  }

  /** The way out the core suggests while a "!" shows, or null (the guide of level 1 keeps its place). */
  private currentEscape(ids: string): JamEscape | null {
    const { gs } = this;
    if (this.guide !== null || gs.status !== 'playing') return null;
    const key = `${gs.tick}:${gs.extraSlotUsed}:${ids}`;
    if (this.escape?.key !== key) this.escape = { key, e: jamEscape(gs) };
    return this.escape.e;
  }

  /**
   * #182: while a "!" shows, a message in place of the name card says how to get out of the jam it warns about, and a
   * gold and ink double ring marks the bucket to launch first when one would not come back. The card comes back after.
   */
  private drawEscape(ids: string | null): void {
    const e = this.gs.status === 'playing' && ids !== null ? this.currentEscape(ids) : null;
    const line = e ? t(escapeKey(e)) : null;
    if (line !== this.escapeText) {
      this.escapeText = line;
      this.showMessage();
    }
    if (e?.kind !== 'empty') return;
    const { layout } = this;
    const r = e.from === 'slot' ? layout.slots[e.index] : layout.columns[e.index];
    if (!r) return;
    const size = e.from === 'slot' ? layout.tins.slot : layout.tins.front;
    const x = r.x + r.w / 2;
    const y = e.from === 'slot' ? r.y + r.h / 2 : layout.queueY[0]!;
    drawMark(this.dynamic, 'suggested', x, y, size);
  }

  /** The blocker circles, when they belong to this game and none of their pixels has changed since; else none. */
  private liveBlockers(): NonNullable<PlayScene['blockers']> | null {
    const b = this.blockers;
    if (!b) return null;
    if (b.gs !== this.gs || blockerSignature(this.gs, b.cells) !== b.sig) {
      this.blockers = null;
      return null;
    }
    return b;
  }

  /**
   * Ink ring, white inside, around each pixel that blocks the waiting bucket just refused (#146): three pulses over
   * 3 s, then steady and fainter until the next tap or a change to those pixels (#176). A dot of each colour that would
   * open the pixel sits on the ring's corner, with its shape for colour-blind players.
   */
  private drawBlockers(): void {
    const had = this.blockers !== null;
    const b = this.liveBlockers();
    if (!b) {
      if (had) this.publish();
      return;
    }
    const g = this.dynamic;
    const alpha = blockerAlpha(this.time.now - b.at);
    // Two dots side by side stay within the pixel's width, so neighbouring circles never overlap theirs.
    const r0 = Math.max(8, Math.floor((this.layout.cell - 4) / 4));
    b.cells.forEach((cell, k) => {
      const r = cellRect(this.layout, this.level.width, cell);
      g.lineStyle(5, THEME.ink, alpha);
      g.strokeRoundedRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, THEME.radius.cell + 2);
      g.lineStyle(2, THEME.white, alpha);
      g.strokeRoundedRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, THEME.radius.cell);
      this.unlockDots(g, b.unlock[k]!, r.x + r.w / 2, r.y - 3, r0, (x, y, s) => this.text(x, y, s, Math.max(12, Math.round(r0 * 1.1)), THEME.inkCss));
    });
  }

  /**
   * Dots of the colours that open a blocking pixel (#176), side by side and centred on (x, y), the top edge of its
   * ring: full colour, ink rim, and the primary's shape drawn by `mark`.
   */
  private unlockDots(g: Phaser.GameObjects.Graphics, colors: readonly Primary[], x: number, y: number, r: number, mark: (x: number, y: number, s: string) => void): void {
    const step = 2 * r + 2;
    colors.forEach((c, k) => {
      const dx = x + (k - (colors.length - 1) / 2) * step;
      g.fillStyle(PAINT[c]!, 1);
      g.fillCircle(dx, y, r);
      g.lineStyle(2, THEME.ink, 1);
      g.strokeCircle(dx, y, r);
      mark(dx, y, SYMBOL[c]!);
    });
  }

  /**
   * How many buckets wait and how many ride, beside the tray (#310). The belt's count turns to paper on ink when the belt
   * has just refused a tap; it leaves its place to the tin that did not fit.
   */
  private drawCounts(flashing: boolean): void {
    const { tray, slots } = this.layout;
    const { used, capacity } = beltLoad(this.gs);
    const cy = tray.y + tray.h / 2;
    const gap = 8;
    const count = (n: number, total: number) => t('play.count', { n, total });
    const rows = (x: number, align: 0 | 1, title: string, value: string, invert = false): Phaser.GameObjects.Text[] => [
      this.text(x, cy - 16, title, THEME.type.xs, invert ? THEME.paperCss : THEME.inkCss, align, 'body'),
      this.text(x, cy + 16, value, THEME.type.xs, invert ? THEME.paperCss : THEME.tableCss, align, 'body'),
    ];
    rows(tray.x - gap, 1, t('play.waiting'), count(this.gs.slots.filter(Boolean).length, slots.length));
    if (this.gs.jammed.length > 0) {
      this.beltMarks = null;
      return;
    }
    const x = tray.x + tray.w + gap;
    const lines = rows(x, 0, t('play.belt'), count(used, capacity), flashing);
    const w = Math.max(...lines.map((l) => l.width));
    this.beltMarks = { x, y: cy - 32, w, h: 64 };
    if (!flashing) return;
    this.dynamic.fillStyle(THEME.ink, 1);
    this.dynamic.fillRoundedRect(x - 8, cy - 36, w + 16, 72, THEME.radius.chip);
  }

  /**
   * Threads from the keys to their padlocks (#288): a gold line with ink dashes walking from the key to each padlock
   * still closed, so "this opens that" is seen, not read. Still with reduced motion; gone once the padlocks open.
   */
  private drawKeyThreads(): void {
    const threads = keyThreads(this.level, this.gs);
    this.threads = threads.length;
    if (threads.length === 0) return;
    const g = this.dynamic;
    const centre = (i: number): [number, number] => {
      const r = cellRect(this.layout, this.level.width, i);
      return [r.x + r.w / 2, r.y + r.h / 2];
    };
    const offset = marchOffset(this.time.now, this.reducedMotion);
    for (const { key, lock } of threads) {
      const path = threadPath(centre(key), centre(lock));
      g.lineStyle(7, THEME.gold, 0.9);
      g.strokePoints(path.map(([x, y]) => new Phaser.Math.Vector2(x, y)), false);
      drawDashed(g, path, 6, 7, THEME.ink, 3, 1, offset);
    }
    // The threads start at the key's centre: the key goes back on top, or only its ring would show (#308).
    for (const key of new Set(threads.map((t) => t.key))) this.drawKey(g, key);
  }

  /** The key on its pixel, outlined in paper so that it stands off the colour signs below it. */
  private drawKey(g: Phaser.GameObjects.Graphics, cell: number): void {
    const r = cellRect(this.layout, this.level.width, cell);
    keyIcon(g, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.76, THEME.ink, r.w * 0.05);
  }

  private splash(e: HitEvent): void {
    // The pixels this hit uncovers stay covered until its drop lands, then turn over (#152).
    for (const cell of e.revealed) this.revealPending.add(cell);
    const from = beltPoint(this.layout, e.lane);
    const r = cellRect(this.layout, this.level.width, e.cell);
    const to = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    const color = PAINT[e.color]!;
    const drop = this.add.circle(from.x, from.y, 9, color).setDepth(4);
    this.tweens.add({
      targets: drop,
      x: to.x,
      y: to.y,
      duration: 110,
      onComplete: () => {
        drop.destroy();
        this.pixelsDirty = true;
        sfx.splat(e.color, e.completed);
        // Signature: an irregular paint blot with droplets.
        const blotColor = e.completed ? PAINT[e.paint]! : color;
        for (let k = 0; k < 5; k++) {
          const a = Math.random() * Math.PI * 2;
          const d = r.w * (0.3 + Math.random() * 0.5);
          const spot = this.add.circle(to.x, to.y, 3 + Math.random() * 5, blotColor).setDepth(4);
          this.tweens.add({
            targets: spot,
            x: to.x + Math.cos(a) * d,
            y: to.y + Math.sin(a) * d,
            alpha: 0,
            scale: 0.4,
            duration: 260 + Math.random() * 120,
            onComplete: () => spot.destroy(),
          });
        }
        if (e.tore) this.tearFilm(r, e.color);
        if (e.brokeIce) {
          for (let k = 0; k < 6; k++) {
            const shard = this.add.rectangle(to.x, to.y, 6, 10, THEME.ice).setDepth(4).setAngle(Math.random() * 180);
            this.tweens.add({
              targets: shard,
              x: to.x + (Math.random() - 0.5) * r.w * 1.6,
              y: to.y + (Math.random() - 0.5) * r.h * 1.6,
              alpha: 0,
              duration: 320,
              onComplete: () => shard.destroy(),
            });
          }
        }
        for (const cell of e.unlocked) {
          // The padlock lifts off and fades: the lane is open.
          const rr = cellRect(this.layout, this.level.width, cell);
          const lock = this.add.graphics().setPosition(rr.x + rr.w / 2, rr.y + rr.h / 2).setDepth(4);
          lockIcon(lock, 0, 0, rr.h * 0.72);
          this.tweens.add({ targets: lock, y: lock.y - rr.h * 0.8, angle: 18, alpha: 0, scale: 1.3, duration: 420, ease: 'Back.easeIn', onComplete: () => lock.destroy() });
        }
        for (const cell of e.revealed) this.startPixelReveal(cell);
        if (e.completed && primariesOf(e.paint).length === 2) {
          const ring = this.add.circle(to.x, to.y, r.w / 2, blotColor, 0).setStrokeStyle(4, blotColor).setDepth(4);
          this.tweens.add({ targets: ring, scale: 1.8, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
        }
      },
    });
  }

  /** The tear (#98): the film comes off the pixel it covered, curling up and away; the pixel under it shows at once. */
  private tearFilm(r: { x: number; y: number; w: number; h: number }, color: Primary): void {
    this.filmTears += 1;
    sfx.reveal();
    const veil = this.add.graphics().setPosition(r.x + r.w / 2, r.y + r.h / 2).setDepth(4);
    drawFilm(veil, -r.w / 2, -r.h / 2, r.w, r.h, color);
    const frames = { t: 0 };
    this.tweens.add({
      targets: frames,
      t: 1,
      duration: FILM_PEEL_MS,
      onUpdate: () => {
        const f = peelFrame(frames.t, this.reducedMotion);
        veil.setPosition(r.x + r.w / 2 + f.dx * r.w, r.y + r.h / 2 + f.dy * r.h).setAngle(f.angle).setScale(f.scale).setAlpha(f.alpha);
      },
      onComplete: () => veil.destroy(),
    });
  }

  /** A shot stopped by a stone: a grey drop that bursts on the stone without colouring anything (#95). */
  private stoneSplash(e: StoneEvent): void {
    this.stoneSplashes += 1;
    const from = beltPoint(this.layout, e.lane);
    const r = cellRect(this.layout, this.level.width, e.cell);
    const to = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    const drop = this.add.circle(from.x, from.y, 9, THEME.stone).setStrokeStyle(2, THEME.stoneDark).setDepth(4);
    this.tweens.add({
      targets: drop,
      x: to.x,
      y: to.y,
      duration: 110,
      onComplete: () => {
        drop.destroy();
        for (let k = 0; k < 4; k++) {
          const a = Math.random() * Math.PI * 2;
          const d = r.w * (0.4 + Math.random() * 0.4);
          const spot = this.add.circle(to.x, to.y, 2 + Math.random() * 3, THEME.stoneDark).setDepth(4);
          this.tweens.add({
            targets: spot, x: to.x + Math.cos(a) * d, y: to.y + Math.sin(a) * d, alpha: 0, duration: 220, onComplete: () => spot.destroy(),
          });
        }
      },
    });
  }

  // ---------- end of level ----------

  private finish(): void {
    this.ended = true;
    if (this.gs.status === 'won') {
      const before = getProgress().completed;
      this.completedStage = newlyCompletedStage(LEVELS, before, this.level.id);
      this.completedUniverse = newlyCompletedUniverse(LEVELS, before, this.level.id);
      this.firstWin = !before.includes(this.level.id);
      markCompleted(this.level.id);
      // #178: the panel opens now, fading in, rather than after a dead gap in which a tap meant for the board would
      // land on a panel button the moment it armed.
      sfx.win();
      this.showWin();
    } else {
      sfx.jam();
      // #93: what was left, and one defeat counted per attempt (taking "+1 slot" and jamming again is the same attempt).
      this.missingList = missingCells(this.level, this.gs);
      if (!this.defeatRecorded) {
        recordDefeat(this.level.id);
        this.defeatRecorded = true;
      }
      this.showJam();
    }
  }

  private panel(title: string, height: number): Phaser.GameObjects.Container {
    const shade = screenBackground(this, THEME.ink, 0.45).setInteractive();
    const g = this.add.graphics();
    const w = 600;
    const y = (viewHeight(this) - height) / 2;
    g.fillStyle(THEME.bg, 1);
    g.fillRoundedRect((VIEW.width - w) / 2, y, w, height, THEME.radius.panel);
    const t = label(this, VIEW.width / 2, y + 70, title, THEME.type.xl);
    this.overlay = this.add.container(0, 0, [shade, g, t]).setDepth(10);
    return this.overlay;
  }

  /** The win panel's layout: the larger one when a just-finished stage gives a bucket style (#153). */
  private winLayout(): WinPanelLayout {
    return winPanelLayout(stageReward(this.completedStage, getProgress().skin) !== null);
  }

  /** Whether this win has the full screen of #311 (else the earlier panel), and that screen's layout. */
  private plainWin(): boolean {
    return this.layout.tall && !this.completedStage && this.level.id < LEVELS.length;
  }

  private winScreenL(): WinScreenLayout {
    return winScreenLayout({ width: this.level.width, height: this.level.height, screenHeight: viewHeight(this), reward: false, second: true });
  }

  /**
   * The win screen (#311): no panel over the board, the finished painting under its lamp, its name, the room's ten
   * paintings and where to go next. It covers the whole screen, so once it has faded in nothing behind it is drawn.
   */
  private showWinScreen(): void {
    const { level } = this;
    const screenHeight = viewHeight(this);
    const layout = this.winScreenL();
    const { completed } = getProgress();
    const room = LEVELS.filter((l) => l.stage === level.stage).map((l) => ({ level: l, done: completed.includes(l.id) }));
    const mark = markOf(level.id);
    const colours = t(`map.colours.${paintCount(level.targets)}`);
    const said = t('win.line', { colours, moves: this.moves });
    const line = `${said[0]!.toUpperCase()}${said.slice(1)}${mark ? `, ${t(`win.mark.${mark}`)}` : ''}`;
    const name = levelTitle(level.id);
    const info = STAGES.find((s) => s.id === level.stage);
    const roomText = t('win.room', { room: roomNumber(level.stage), name: info ? stageTitle(info.key) : '', n: room.filter((r) => r.done).length, total: room.length });
    this.winText = [name, line, roomText].join('\n');
    this.win = { layout, covered: false };
    this.overlay = openWin(this, {
      layout, level, screenHeight, title: t('win.title'), name, line, room, roomText,
      next: { text: t('win.next'), onClick: () => this.scene.start('play', { levelId: level.id + 1 }) },
      secondary: { text: t('win.map'), name: 'map', onClick: () => this.scene.start('menu', { stage: level.stage }) },
      reducedMotion: this.reducedMotion,
      onCovered: () => {
        if (this.win) this.win.covered = true;
        for (const o of this.children.list) if (o !== this.overlay) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(false);
        this.publish();
      },
    });
    this.publish();
  }

  private showWin(): void {
    if (this.plainWin()) {
      this.showWinScreen();
      return;
    }
    // On a tall screen the panel covers the name card and names the picture itself.
    if (this.layout.tall) this.nameCard.setVisible(false);
    const L = this.winLayout();
    const c = this.panel(t('win.title'), L.height);
    const top = winPanelTop(L, viewHeight(this));
    const size = L.pictureSize;
    const cell = Math.floor(size / Math.max(this.level.width, this.level.height));
    const ox = VIEW.width / 2 - (cell * this.level.width) / 2;
    const oy = top + L.picture;
    const g = this.add.graphics();
    this.level.targets.forEach((t, i) => {
      if (!t) return;
      g.fillStyle(PAINT[t]!, 1);
      g.fillRect(ox + (i % this.level.width) * cell, oy + Math.floor(i / this.level.width) * cell, cell - 1, cell - 1);
    });
    c.add(g);
    // A stage beyond the skin list is celebrated without promising a new style.
    const stageDone = this.completedStage && (stageSkin(this.completedStage) ? t('win.stageComplete') : t('win.stageCompleteNoSkin'));
    // The stage message adds to the name and moves, it does not replace them (#155).
    const summary = t('win.summary', { name: levelTitle(this.level.id), moves: this.moves });
    // #73: with no stage message to say, a hard level or a boss gets one quiet line in the stage line's place.
    const mark = markOf(this.level.id);
    const markLine = !stageDone && mark ? (mark === 'boss' ? `★ ${t('diff.winBoss')}` : `◆ ${t('diff.winHard')}`) : '';
    this.winText = stageDone ? `${summary}\n${stageDone}` : markLine ? `${summary}\n${markLine}` : summary;
    c.add(label(this, VIEW.width / 2, top + L.summary, summary, THEME.type.sm, THEME.subCss, false).setWordWrapWidth(520));
    const stageLabel = stageDone ? label(this, VIEW.width / 2, top + L.stage, stageDone, THEME.type.sm, THEME.inkCss, true).setWordWrapWidth(560) : null;
    if (stageLabel) c.add(stageLabel);
    else if (markLine) c.add(label(this, VIEW.width / 2, top + L.stage + 10, markLine, THEME.type.sm, THEME.inkCss, true).setWordWrapWidth(560));
    // #153: the new style on three jars, with a button that puts it on the buckets right away.
    const reward = stageReward(this.completedStage, getProgress().skin);
    if (reward && L.card) this.addRewardCard(c, reward.skin, top, L.card);
    // #177 (P7): say where the new style lives and what the Album button is for,
    // hung under the stage line wherever it ends (it wraps to two lines in Italian), or under the reward card (#153).
    const albumHint = this.completedStage && stageSkin(this.completedStage) ? t('win.albumHint') : '';
    if (albumHint && stageLabel) {
      const hintY = L.hint === null ? stageLabel.y + stageLabel.height / 2 + 4 : top + L.hint;
      c.add(label(this, VIEW.width / 2, hintY, albumHint, THEME.type.xs, THEME.subCss, false).setWordWrapWidth(560).setOrigin(0.5, 0));
    }
    this.winHint = albumHint;
    this.addUniverseProgress(c, top + L.progress);
    const isLast = this.level.id >= LEVELS.length;
    const party = this.completedUniverse;
    const nextLabel = party ? t('universes.celebrate') : t(isLast ? 'win.map' : 'win.next');
    c.add(button(this, VIEW.width / 2, top + L.next, party ? 460 : 360, 88, nextLabel, () => {
      if (party) this.scene.start('universeEnd', { universe: party });
      else if (isLast) this.scene.start('menu');
      else this.scene.start('play', { levelId: this.level.id + 1 });
    }, { name: 'next', armMs: PANEL_ARM_MS }));
    const stage = this.completedStage;
    c.add(button(this, VIEW.width / 2, top + L.second, 260, 64, t(stage ? 'win.album' : 'win.map'), () => {
      if (stage) this.scene.start('album', { stage });
      else this.scene.start('menu');
    }, { fill: THEME.belt, color: THEME.inkCss, size: THEME.type.sm, name: stage ? 'album' : 'map', armMs: PANEL_ARM_MS }));
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: PANEL_FADE_MS, ease: 'Quad.easeOut' });
    this.publish();
  }

  /**
   * #153 (finding F9): the style the stage just gave, drawn on a red, a yellow and a blue jar as in the album, and a
   * "use it now" button that puts it on the buckets; once used, the button reads "in use" and does nothing more.
   */
  private addRewardCard(c: Phaser.GameObjects.Container, skin: Skin, top: number, card: NonNullable<WinPanelLayout['card']>): void {
    const bg = this.add.graphics();
    bg.fillStyle(THEME.paper, 1);
    bg.fillRoundedRect(100, top + card.top, VIEW.width - 200, card.height, THEME.radius.panel);
    bg.lineStyle(3, THEME.gold, 1);
    bg.strokeRoundedRect(100, top + card.top, VIEW.width - 200, card.height, THEME.radius.panel);
    c.add(bg);
    const jars = this.add.graphics();
    [RED, YELLOW, BLUE].forEach((color, k) => drawTin(jars, { x: VIEW.width / 2 - 110 + k * 110, y: top + card.jars, size: card.jarSize, color, skin }));
    c.add(jars);
    const y = top + card.use;
    const draw = (): void => {
      this.rewardButton?.destroy();
      const inUse = getProgress().skin === skin;
      this.rewardButton = inUse
        ? button(this, VIEW.width / 2, y, 300, 76, `✓ ${t('album.inUse')}`, () => {}, { fill: THEME.belt, color: THEME.inkCss, size: THEME.type.sm, name: 'skin-in-use' })
        : button(this, VIEW.width / 2, y, 300, 76, t('win.useSkin'), () => {
            if (setSkin(skin)) sfx.unlock();
            draw();
            this.publish();
          }, { size: THEME.type.sm, name: 'skin-use', armMs: PANEL_ARM_MS });
      c.add(this.rewardButton);
    };
    draw();
  }

  /** The universe's x/100 under the summary, with "+1" on a first win (goal gradient, #91). */
  private addUniverseProgress(c: Phaser.GameObjects.Container, y: number): void {
    const universe = universeOf(LEVELS, this.level.id) ?? 1;
    const ids = universeLevels(LEVELS, universe);
    const { completed } = getProgress();
    const done = ids.filter((id) => completed.includes(id)).length;
    const info = UNIVERSES.find((u) => u.id === universe);
    const g = this.add.graphics();
    progressBar(g, 140, y - 8, 300, 16, done / Math.max(1, ids.length), info ? PAINT[COLOR_CODES[info.color]!]! : THEME.ink);
    c.add(g);
    const count = `${t('map.progress', { done, total: ids.length })}${this.firstWin ? '  +1' : ''}`;
    c.add(label(this, 460, y, count, THEME.type.xs, THEME.inkCss).setOrigin(0, 0.5));
    this.universeDone = { done, total: ids.length, plusOne: this.firstWin };
  }

  /**
   * The jam panel's layout (#93, #299), set when the panel is drawn (its texts are measured first) and published so tests
   * tap what is drawn; null while no jam panel shows. The hint button shows only after three defeats in a row, and
   * "+1 slot" only once per attempt.
   */
  private jamL: (JamPanelLayout & { top: number }) | null = null;

  /**
   * The jam (#311): the painting, the full tray and the tin that does not fit stay in sight, the tray moves aside to make
   * room for that tin, and a panel rises under them with the reason and the ways on.
   */
  private showJamScreen(): void {
    const panel = jamScreenLayout({
      trayBottom: this.layout.tray.y + this.layout.tray.h, screenHeight: viewHeight(this), continueOffered: !this.gs.extraSlotUsed, hintOffered: false,
    });
    const why = jamReason(this.gs.jammed, this.gs.slots);
    const missing = t('jam.missing', { n: this.missingList.length });
    const jam = { panel, tray: jamTray(this.layout, 0), missing };
    this.jam = jam;
    this.beltMarks = null;
    this.showMessage();
    this.overlay = openJam(this, {
      panel, tray: jamTray(this.layout), screenHeight: viewHeight(this), message: this.layout.message, missing,
      stuck: t('jam.stuck'),
      title: t('jam.title'),
      reason: why ? t('jam.reason', {
        color: t(`jam.color.${why.color}` as MessageKey), n: why.shots, places: t(`jam.places.${why.slots}` as MessageKey),
        taken: t((why.sameColor ? `jam.taken.${why.sameColor}` : 'jam.taken') as MessageKey),
      }) : '',
      continue: { text: t('jam.continue'), onClick: () => this.takeExtraSlot() },
      retry: { text: t('jam.retry'), onClick: () => this.restart() },
      reducedMotion: this.reducedMotion,
      onRise: (k) => {
        jam.tray = jamTray(this.layout, k);
        this.drawSlotFrames();
      },
    });
    this.publish();
  }

  /** "One more slot": the game goes on with the tin that did not fit in a new place, and the board is laid out again. */
  private takeExtraSlot(): void {
    continueWithExtraSlot(this.gs);
    this.layout = computeLayout(this.level.width, this.level.height, this.gs.slots.length, this.level.columns.length, viewHeight(this));
    this.overlay?.destroy();
    this.overlay = null;
    this.jamL = null;
    this.jam = null;
    this.drawSlotFrames();
    this.showMessage();
    this.ended = false;
    this.publish();
  }

  private showJam(): void {
    const n = this.missingList.length;
    const hintOffered = hintAvailable(this.level.id);
    if (this.layout.tall && !this.gs.extraSlotUsed && !hintOffered && !nearMiss(n)) {
      this.showJamScreen();
      return;
    }
    // #151: say why the panel offers "+1 slot" (once per attempt) or only "Retry"; three lines once it has been used.
    const note = label(this, VIEW.width / 2, 0, t(jamHintKey(this.gs.extraSlotUsed)), THEME.type.xs, THEME.inkCss, false);
    // #73: on a hard level, after three defeats, a line of comfort under the note (it wraps, more often in Italian).
    const comfort = comfortOffered(levelBand(this.level.id), hintOffered)
      ? label(this, VIEW.width / 2, 0, t('diff.jamHard'), THEME.type.xs, THEME.inkCss, false).setWordWrapWidth(520)
      : null;
    // #299: stack the texts by their measured heights, so the three-line note never runs into the comfort line.
    const layout = jamPanelLayout({
      nearMiss: nearMiss(n),
      noteHeight: note.height,
      comfortHeight: comfort?.height ?? null,
      continueOffered: !this.gs.extraSlotUsed,
      hintOffered,
    });
    const L = { ...layout, top: jamPanelTop(layout, viewHeight(this)) };
    this.jamL = L;
    const c = this.panel(t('jam.title'), L.height);
    const top = L.top;
    // The panel covers the slots: the tin that does not fit shows beside the title too (#309).
    const stuck = this.gs.jammed[0];
    if (stuck) {
      const g = this.add.graphics();
      c.add(g);
      tinAt(this, g, (o) => c.add(o), { x: 150, y: top + 64, size: PANEL_TIN, color: stuck.color, ammo: stuck.ammo, start: stuck.start, skin: getProgress().skin, mark: 'stuck' });
    }
    c.add(label(this, VIEW.width / 2, top + 146, t('jam.body'), THEME.type.sm, THEME.subCss, false));
    c.add(label(this, VIEW.width / 2, top + 196, t('jam.missing', { n }), THEME.type.sm, THEME.inkCss, true));
    if (L.near !== null) c.add(label(this, VIEW.width / 2, top + L.near, t('jam.nearMiss', { missing: t('jam.missing', { n }) }), THEME.type.md, THEME.inkCss, true));
    c.add(this.missingCanvas(top + L.canvas));
    c.add(note.setY(top + L.note));
    if (comfort && L.comfort !== null) c.add(comfort.setY(top + L.comfort));
    if (L.continue !== null) {
      c.add(button(this, VIEW.width / 2, top + L.continue, 420, JAM_BUTTON.continue, t('jam.continue'), () => this.takeExtraSlot(), { name: 'continue', armMs: PANEL_ARM_MS }));
    }
    // #93: a free hint, separate from the "+1 slot" ad: a new attempt on the same level, with its first move marked.
    if (L.hint !== null) {
      c.add(button(this, VIEW.width / 2, top + L.hint, 360, JAM_BUTTON.hint, `👆 ${t('jam.hint')}`, () => this.scene.restart({ levelId: this.level.id, hint: true }), {
        fill: THEME.paper,
        color: THEME.inkCss,
        name: 'hint',
        armMs: PANEL_ARM_MS,
      }));
    }
    c.add(button(this, VIEW.width / 2, top + L.retry, 300, JAM_BUTTON.retry, t('jam.retry'), () => this.restart(), {
      fill: this.gs.extraSlotUsed ? THEME.ink : THEME.belt,
      color: this.gs.extraSlotUsed ? '#ffffff' : THEME.inkCss,
      name: 'retry-panel',
      armMs: PANEL_ARM_MS,
    }));
    this.publish();
  }

  /**
   * The picture as it stood at the jam (#93): finished pixels in their colour, missing ones as an empty square with an
   * outline and a cross, so the shape tells them apart and not only the colour.
   */
  private missingCanvas(oy: number): Phaser.GameObjects.Graphics {
    const { width: w, height: h } = this.level;
    const cell = Math.floor(JAM_CANVAS / Math.max(w, h));
    const ox = VIEW.width / 2 - (cell * w) / 2;
    const missing = new Set(this.missingList);
    const g = this.add.graphics();
    this.level.targets.forEach((target, i) => {
      if (!target) return;
      const x = ox + (i % w) * cell;
      const y = oy + Math.floor(i / w) * cell;
      if (!missing.has(i)) {
        g.fillStyle(PAINT[target]!, 1);
        g.fillRect(x, y, cell - 1, cell - 1);
        return;
      }
      g.fillStyle(THEME.paper, 1);
      g.fillRect(x, y, cell - 1, cell - 1);
      g.lineStyle(2, THEME.ink, 1);
      g.strokeRect(x + 1, y + 1, cell - 3, cell - 3);
      const m = Math.max(3, Math.floor(cell / 4));
      g.lineBetween(x + m, y + m, x + cell - 1 - m, y + cell - 1 - m);
      g.lineBetween(x + cell - 1 - m, y + m, x + m, y + cell - 1 - m);
    });
    return g;
  }

  private solutionMoves(): ReturnType<typeof solve>['moves'] {
    return (this.solution ??= solve(this.level).moves);
  }

  private pixelRevealDebug(): { started: number; running: number[]; reduced: boolean; frame: ReturnType<typeof pixelRevealFrame> | null } {
    const now = this.time.now;
    const running = runningReveals(this.pixelReveals, now, this.reducedMotion);
    const first = running[0];
    const frame = first === undefined ? null : pixelRevealFrame(now - this.pixelReveals.get(first)!, this.reducedMotion);
    return { started: this.pixelRevealCount, running, reduced: this.reducedMotion, frame };
  }

  /** Where the win panel's buttons are; `use` only while the reward card offers "use it now". */
  private winButtons(): { next: WinPoint; second: WinPoint; use: WinPoint | null } {
    if (this.plainWin()) {
      const { next, secondary } = this.win?.layout ?? this.winScreenL();
      return { next: middle(next), second: middle(secondary ?? next), use: null };
    }
    const L = this.winLayout();
    const top = winPanelTop(L, viewHeight(this));
    const x = VIEW.width / 2;
    const offer = this.overlay && this.gs.status === 'won' && L.card && this.rewardButton?.name === 'skin-use';
    return { next: { x, y: top + L.next }, second: { x, y: top + L.second }, use: offer ? { x, y: top + L.card!.use } : null };
  }

  private publish(): void {
    const gs = this.gs;
    const solutionOf = () => this.solutionMoves();
    const jam = this.overlay && gs.status !== 'won' ? this.jamL : null;
    publishDebug({
      scene: 'play',
      offsetY: 0,
      screenHeight: viewHeight(this),
      scrollY: this.cameras.main.scrollY,
      levelId: this.level.id,
      status: gs.status,
      overlay: this.overlay ? (gs.status === 'won' ? 'win' : 'jam') : null,
      completedStage: this.completedStage,
      completedUniverse: this.completedUniverse,
      universeProgress: this.universeDone,
      winText: this.winText,
      winHint: this.winHint,
      winButtons: this.winButtons(),
      // #153: the style the finished stage gave, and whether it is on the buckets now.
      reward: this.completedStage === null ? null : stageReward(this.completedStage, getProgress().skin),
      skin: getProgress().skin,
      beltBusy: gs.belt.length + gs.pending.length > 0,
      belt: beltLoad(gs),
      // Where the belt load is written (#310) and the key threads drawn (#288).
      beltMarks: this.beltMarks,
      keyThreads: this.threads,
      // Tabs under each column (#288): one per bucket hidden behind the ones shown.
      tabs: gs.queues.map((q) => queueTabs(q.length - this.layout.shown).length),
      // #77: the difficulty-change banner while it is open (what it says, the kinds it covers, its box), else null.
      banner: this.banner && { fact: this.banner.fact, why: this.banner.why, kinds: this.banner.changes.map((c) => c.kind), y: this.banner.y, h: this.banner.h },
      refusals: this.refusals,
      // Waiting buckets refused because they could not land a shot, and the pixels circled for the last one (#146).
      blockedTaps: this.blockedTaps,
      blockers: this.liveBlockers()?.cells.slice() ?? [],
      // The colours dotted on each circle (#176), and the case the blocked-lane tip draws.
      blockerUnlock: this.liveBlockers()?.unlock.map((u) => u.slice()) ?? [],
      blockedCase: this.blockedCase,
      // Started mixed or brown pixels and the primaries their shapes show (#149).
      missing: this.level.targets.flatMap((target, i) => {
        const colors = gs.hidden[i] ? [] : missingPrimaries(target, gs.paint[i]!);
        return colors.length ? [{ cell: i, colors }] : [];
      }),
      columns: this.layout.columns,
      // Buckets still in each column: the playtest harness numbers only the columns that hold one.
      columnsLeft: gs.queues.map((q) => q.length),
      slots: this.layout.slots,
      // Waiting slots holding a bucket: playtest telemetry records the highest occupancy (#68).
      slotsUsed: gs.slots.filter(Boolean).length,
      // Which waiting slots hold a bucket, in order (#293: the pulsing slot is always an empty one).
      slotFilled: gs.slots.map(Boolean),
      // Leftover pills currently drawn on the buckets (#145).
      leftoverHints: [...this.hintLabels],
      // The pulsing jam sign (#293): the last free slot, or the whole row.
      urgent: this.urgent,
      // The way out shown under the title while a "!" shows (#182), or null.
      escape: this.escape?.e && this.escapeText !== null ? { ...this.escape.e, key: escapeKey(this.escape.e) } : null,
      // Solved on demand (only the guide and tests read it), not at every level start.
      get solution() {
        return solutionOf();
      },
      tick: gs.tick,
      // The message in sight, or the level's name with its mark while the name card shows.
      subtitle: this.escapeText ?? this.message ?? this.subtitleText(),
      guideText: this.guide ? t(GUIDE_TEXT[this.guide]) : null,
      // #311: the win screen's parts, and the jam's panel, tray and stuck tin, for the tests that check nothing is covered.
      winScreen: this.win && { ...this.win.layout, covered: this.win.covered },
      jamScreen: this.jam && { panel: this.jam.panel, tray: jamTray(this.layout), missing: this.jam.missing },
      jamButtons: this.jam ? {
        continue: this.jam.panel.continue && middle(this.jam.panel.continue),
        hint: this.jam.panel.hint && middle(this.jam.panel.hint),
        retry: middle(this.jam.panel.retry),
      } : jam && {
        continue: jam.continue === null ? null : { x: VIEW.width / 2, y: jam.top + jam.continue },
        hint: jam.hint === null ? null : { x: VIEW.width / 2, y: jam.top + jam.hint },
        retry: { x: VIEW.width / 2, y: jam.top + jam.retry },
      },
      // #93: pixels left at the jam, the near-miss line, the defeat streak and the hinted first move.
      missingCount: this.missingList.length,
      missingList: this.missingList.slice(),
      nearMiss: jam?.near != null,
      // #73: where the line of comfort hangs (offset from the panel's top), null when it is not shown.
      jamComfort: jam?.comfort ?? null,
      defeats: defeatsOn(getProgress(), this.level.id),
      hintMove: this.hintMove,
      hintShown: this.hintLayer !== null,
      tip: this.tip?.id ?? null,
      // The legend sheet (#293, #288): where its button is, and while open the rows shown and where its ✕ is.
      legendButton: HEADER.legend,
      header: HEADER,
      legend: this.legend ? { rows: this.legend.rows, others: this.legend.others, close: this.legend.close } : null,
      moves: this.moves,
      tipButton: { x: VIEW.width / 2, y: this.tipOkY },
      // The tip card's vertical extent and the belt it docks under (#177).
      tipBox: this.tipBox,
      beltRect: this.layout.belt,
      canvasRect: this.layout.canvas,
      guide: this.guide,
      painted: this.level.targets.filter((t, i) => t && cellDone(this.level, gs, i)).length,
      // Pixels to paint, so playtest telemetry can say how many were missing (#68).
      targets: this.level.targets.filter(Boolean).length,
      ice: gs.ice.reduce((a, b) => a + b, 0),
      film: gs.film.filter((f) => f !== 0).length,
      // Blind lanes (#99) and the roof drawn over them, for the e2e.
      tunnels: this.level.tunnels.slice(),
      tunnelRoof: tunnelRoof(this.layout, this.level.width, this.level.height, this.level.tunnels),
      filmTears: this.filmTears,
      // The numbers drawn on frozen pixels (#150), cell → text, so e2e can check they follow the ice.
      iceCounters: Object.fromEntries([...this.iceMarks].map(([cell, t]) => [cell, t.text])),
      hidden: gs.hidden.filter(Boolean).length,
      stones: this.level.stone.filter(Boolean).length,
      stoneSplashes: this.stoneSplashes,
      locked: gs.locked.filter(Boolean).length,
      // What the player can see of each column's top three buckets: a covered one reads as null.
      queueColors: gs.queues.map((q) => q.slice(0, 3).map((s, k) => (colorShown(s, k) ? s.color : null))),
      covered: gs.queues.reduce((n, q) => n + q.filter((s, k) => !colorShown(s, k)).length, 0),
      reveals: this.reveals.size,
      // The tins on the board (#309): shots left and the share of the ring still painted.
      tins: {
        front: gs.queues.map((q) => (q[0] ? tinDebug(q[0]) : null)),
        slots: gs.slots.map((s) => (s ? tinDebug(s) : null)),
        belt: gs.belt.map(tinDebug),
        stuck: gs.jammed.map(tinDebug),
      },
      // Hidden pixels turning over (#152): how many started, which are running, and the frame of the first one.
      pixelReveal: this.pixelRevealDebug(),
    });
  }

}
