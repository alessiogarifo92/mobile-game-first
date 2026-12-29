import Phaser from 'phaser';
import { BLUE, RED, YELLOW } from '../../core/colors';
import {
  freePlace, gestureOf, hangLevels, keyRoom, mapRoom, roomLayout, roomTargets, roomView, roomsOf, tapAt, todayLevel, wheelStep,
  type RoomLayout, type RoomTap, type RoomView, type TapTarget,
} from '../../core/gallery';
import { LANGUAGES, LANGUAGE_NAMES } from '../../core/i18n';
import { VIEW, type Rect } from '../../core/layout';
import { REDUCED_MOTION_QUERY, prefersReducedMotion } from '../../core/motion';
import { needsMapHint } from '../../core/onboarding';
import { moreLevelsComing, stageInfo } from '../../core/stages';
import { SHARE_URL } from '../../core/share';
import { universeOfStage } from '../../core/universes';
import { sfx } from '../audio';
import { publishDebug } from '../debug';
import { drawChevron, drawDoor, drawEasel, drawPainting, drawPill, drawQrSign, drawRoundButton, drawShareCard, drawShareIcon, drawTable, drawTurnedCanvas, fitText } from '../gallery';
import { cardAnswered, cardClosed, takeCard } from '../share';
import { openShareView, shareViewOpen } from '../shareView';
import { LEVELS, STAGES, canOpen, getProgress, levelTitle, markOf, markTip, resetTips, setLanguage, setSound, stageTitle, t } from '../store';
import { THEME } from '../theme';
import { drawTin } from '../tin';
import { button, label, lockIcon, onTap, screenBackground } from '../ui';
import { onScreen, openView, viewHeight } from '../view';

const KEYS = ['UP', 'DOWN', 'LEFT', 'RIGHT', 'PAGE_UP', 'PAGE_DOWN', 'HOME', 'END'] as const;
/** The share row (#324) and its distance from the settings panel above it. */
const SHARE_ROW = { gap: THEME.space.sm, h: 116 };

/**
 * The map (#312): one room of the gallery per screen, its ten levels hung on the wall and today's level on the easel.
 * Doors, a sideways swipe, the wheel and the arrow keys lead to the next room; the plan button to the whole museum.
 */
export class MenuScene extends Phaser.Scene {
  private room!: RoomView;
  private layout!: RoomLayout;
  private targets: TapTarget[] = [];
  /** A finger went down on the map and has not come up yet. */
  private pressed = false;
  /** When the wheel last changed room: it survives the restart, so one spin does not run through the universe. */
  private lastWheel = -Infinity;
  /** The card that offers to share the game (#324) is on the wall: it stays through a relayout, not in another room. */
  private shareCard = false;
  private settings: Phaser.GameObjects.Container | null = null;
  /** First-launch pointer at today's level (#190); null once a level was entered. */
  private hint: { levelId: number; x: number; y: number; animated: boolean } | null = null;
  private settingsButtons: Record<string, { x: number; y: number }> = {};
  /** Bounds of today's name on its card (#277), for the e2e checks. */
  private currentLabel: { id: number; text: string; fontSize: number; left: number; right: number; top: number; bottom: number } | null = null;

  constructor() {
    super('menu');
  }

  relayoutData(): { settings: boolean; stage: number; shareCard: boolean } {
    return { settings: !!this.settings, stage: this.room.stage, shareCard: this.shareCard };
  }

  /** Nothing is open over the map: it can be reloaded without the player losing anything (main.ts). */
  get idle(): boolean {
    return !this.settings && !this.shareCard && !this.pressed && !shareViewOpen();
  }

  private get universe(): number {
    return universeOfStage(this.room.stage);
  }

  /** The last universe with levels is being built: its last room says more levels are coming. */
  private get comingSoon(): boolean {
    return this.universe === universeOfStage(LEVELS.at(-1)?.stage ?? 1) && moreLevelsComing(STAGES);
  }

  private get viewHeight(): number {
    return viewHeight(this);
  }

  /** Opens on the room asked for (a door, the plan, the album) if its universe is open, else where the player is. */
  create(data: { settings?: boolean; stage?: number; universe?: number; shareCard?: boolean } = {}): void {
    openView(this);
    // Phaser keeps the data of the last start: without this, coming back from a level would show the last room visited.
    this.scene.settings.data = {};
    const progress = getProgress();
    sfx.enabled = progress.sound;
    this.settings = null;
    this.pressed = false;
    this.hint = null;
    this.currentLabel = null;
    this.room = roomView(LEVELS, progress, mapRoom(LEVELS, progress, data));
    this.shareCard = data.shareCard ?? takeCard();
    this.layout = roomLayout(this.viewHeight, this.shareCard);
    this.targets = roomTargets(this.layout, this.room, this.viewHeight, canOpen, todayLevel(LEVELS, progress));

    screenBackground(this, THEME.wall);
    this.drawWall(progress.completed);
    this.drawTableTop();
    this.drawDoors();
    this.drawHeader();
    this.drawShareOffer();
    if (this.room.today !== null && needsMapHint(progress.completed, progress.seenTips)) this.drawHint(this.room.today);
    this.createInput();
    if (data.settings) this.openSettings();
    this.publish();
  }

  // ---------- drawing ----------

  private drawHeader(): void {
    const { layout, room } = this;
    const g = this.add.graphics();
    drawRoundButton(g, layout.planButton, layout.buttonRadius, 'plan');
    drawRoundButton(g, layout.settingsButton, layout.buttonRadius, 'settings');
    const info = stageInfo(STAGES, room.stage);
    const title = label(this, VIEW.width / 2, layout.titleY, t('map.room', { n: room.room, name: info ? stageTitle(info.key) : '' }), THEME.type.lg);
    fitText(title, THEME.type.lg, layout.titleWidth);
    const count = t(room.painted === 1 ? 'map.hungOne' : 'map.hung', { done: room.painted, total: room.ids.length });
    label(this, VIEW.width / 2, layout.countY, count, THEME.type.sm, THEME.subCss);
  }

  /** The paintings, the canvases still turned to the wall and, in the player's room, the easel. Nothing here ever moves. */
  private drawWall(completed: readonly number[]): void {
    const g = this.add.graphics();
    for (const { id, rect } of hangLevels(this.layout, this.room)) {
      const level = LEVELS[id - 1]!;
      if (id === this.room.today) this.drawToday(g, id);
      else if (completed.includes(id)) drawPainting(g, level, rect);
      else {
        const open = canOpen(id);
        drawTurnedCanvas(g, rect, { boss: !!level.boss, hard: markOf(id) === 'hard', open });
        label(this, rect.x + rect.w / 2, rect.y + rect.h / 2, String(id), THEME.type.sm, open ? THEME.inkCss : THEME.subCss);
      }
    }
    const last = this.room.next === null && this.comingSoon ? freePlace(this.layout, this.room) : null;
    if (last) {
      label(this, last.x + last.w / 2, last.y + last.h / 2, t('map.comingSoon'), THEME.type.xs, THEME.subCss, false).setWordWrapWidth(last.w);
    }
  }

  private drawToday(g: Phaser.GameObjects.Graphics, id: number): void {
    const { easel } = this.layout;
    const mid = easel.card.x + easel.card.w / 2;
    // The card takes the width of the name, between its own size and the easel's; a longer name shrinks, then is cut (#277).
    const name = label(this, mid, easel.card.y + easel.card.h * 0.35, levelTitle(id), THEME.type.md).setDepth(1);
    const margin = THEME.space.md;
    const width = Phaser.Math.Clamp(name.width + margin, easel.minCardWidth, easel.card.w);
    const fontSize = parseInt(String(fitText(name, THEME.type.md, width - margin).style.fontSize), 10);
    drawEasel(g, LEVELS[id - 1]!, easel, width);
    label(this, mid, easel.card.y + easel.card.h * 0.76, t(markOf(id) === 'hard' ? 'map.paintingHard' : 'map.painting', { n: id }), THEME.type.xs, THEME.subCss).setDepth(1);
    const b = name.getBounds();
    this.currentLabel = { id, text: name.text, fontSize, left: b.left, right: b.right, top: b.top, bottom: b.bottom };
  }

  private drawShareOffer(): void {
    const { share } = this.layout;
    if (!share) return;
    const g = this.add.graphics();
    drawShareCard(this, g, share, SHARE_URL);
    fitText(label(this, share.textX, share.titleY, t('share.cardTitle'), THEME.type.md).setOrigin(0, 0.5), THEME.type.md, share.titleWidth);
    fitText(label(this, share.textX, share.lineY, t('share.cardLine'), THEME.type.sm, THEME.subCss, false).setOrigin(0, 0.5), THEME.type.sm, share.lineWidth);
    const name = drawPill(this, g, share.button, t('share.button'), true);
    name.x += 26;
    drawShareIcon(g, name.x - name.width / 2 - 32, name.y, 36, THEME.white);
  }

  /** The room without the card, the wall at its full height again. */
  private dropCard(): void {
    this.scene.restart({ ...this.relayoutData(), shareCard: false });
  }

  private drawDoors(): void {
    const g = this.add.graphics();
    const door = (rect: Rect, side: 'prev' | 'next') => {
      drawDoor(g, rect, side);
      // The name takes the tab from its arrow to its edge.
      const visible = side === 'prev' ? rect.x + rect.w : VIEW.width - rect.x;
      const from = 38, to = visible - THEME.space.xs;
      const x = (from + to) / 2;
      const n = this.room.room + (side === 'prev' ? -1 : 1);
      const name = label(this, side === 'prev' ? x : VIEW.width - x, rect.y + rect.h / 2, t('map.roomShort', { n }), THEME.type.sm);
      fitText(name, THEME.type.sm, to - from);
    };
    if (this.room.prev !== null) door(this.layout.prevDoor, 'prev');
    if (this.room.next !== null) door(this.layout.nextDoor, 'next');
  }

  /** The table: what today's picture is painted with, or what this room is, and the way to today's picture. */
  private drawTableTop(): void {
    const { layout, room } = this;
    const { rowY, tin, mainButton } = layout;
    const left = mainButton.x;
    const g = this.add.graphics();
    drawTable(g, layout.tableY, this.viewHeight);
    const two = (first: string, second: string, width: number) => {
      const above = label(this, left, rowY - 18, first, THEME.type.sm).setOrigin(0, 0.5);
      const below = label(this, left, rowY + 18, second, THEME.type.xs, THEME.tableCss).setOrigin(0, 0.5);
      fitText(above, THEME.type.sm, width);
      fitText(below, THEME.type.xs, width);
    };
    if (room.today !== null) {
      const { targets } = LEVELS[room.today - 1]!;
      const used = [RED, YELLOW, BLUE].filter((c) => targets.some((target) => (target & c) !== 0));
      const first = tin.right - (used.length - 1) * tin.step;
      two(t('map.todayUse'), t(`map.colours.${used.length as 1 | 2 | 3}`), first - tin.size / 2 - left - THEME.space.sm);
      used.forEach((color, i) => drawTin(g, { x: first + i * tin.step, y: rowY, size: tin.size, color }));
    } else if (room.state === 'finished') {
      two(t('map.finished'), t('map.repaint'), layout.albumButton.x - left - THEME.space.sm);
      drawPill(this, g, layout.albumButton, t('win.album'), false);
    } else if (room.state === 'open') {
      two(t('map.open'), t('map.pick'), mainButton.w);
    } else {
      lockIcon(g, left + 30, rowY, 52);
      fitText(label(this, left + 74, rowY, t('universe.locked', { n: room.unlockLevel }), THEME.type.sm).setOrigin(0, 0.5), THEME.type.sm, mainButton.w - 74);
    }
    if (this.targets.some(({ tap }) => tap.kind === 'today')) {
      drawPill(this, g, mainButton, t(room.today !== null ? 'map.paint' : 'map.toToday'), true);
    }
  }

  /**
   * First launch only (#190): a paper tag and an ink arrow over the easel say what to do. They bob three times above
   * the canvas, never over it, then rest; with reduced motion they stay still. Gone once a level is opened.
   */
  private drawHint(levelId: number): void {
    const { canvas } = this.layout.easel;
    const animated = !this.reducedMotion();
    const x = canvas.x + canvas.w / 2;
    const tip = canvas.y - THEME.space.xs;
    const text = label(this, 0, 0, t('map.startHere'), THEME.type.xs).setDepth(3);
    const w = text.width + THEME.space.md, h = 52;
    const cy = tip - 26 - h / 2;
    // The tag leans left: the canvas on the right of the easel hangs lower than the one on its left.
    const cx = x + 79 - w / 2;
    text.setPosition(cx, cy);
    const g = this.add.graphics().setDepth(2);
    g.fillStyle(THEME.ink, 1);
    g.fillTriangle(x - 20, tip - 28, x + 20, tip - 28, x, tip);
    g.fillStyle(THEME.paper, 1);
    g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, h / 2);
    g.lineStyle(3, THEME.beltDark, 1);
    g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, h / 2);
    if (animated) this.tweens.add({ targets: [g, text], y: '-=10', duration: 600, ease: 'Sine.inOut', yoyo: true, repeat: THEME.motion.pointer.times - 1 });
    this.hint = { levelId, x, y: tip, animated };
  }

  /** The system asks for less motion: the first-launch pointer then stays still. */
  private reducedMotion(): boolean {
    return prefersReducedMotion(typeof window !== 'undefined' ? window.matchMedia?.(REDUCED_MOTION_QUERY) : null);
  }

  // ---------- taps, swipes, wheel, keys ----------

  /** One handler for the whole room: a swipe that ends over a painting or a door must not count as a tap on it. */
  private createInput(): void {
    this.input.on('pointerdown', () => {
      this.pressed = !this.settings;
    });
    const release = (p: Phaser.Input.Pointer) => {
      if (!this.pressed || this.settings) return;
      this.pressed = false;
      const { x, y, downX, downY } = onScreen(this, p);
      const gesture = gestureOf(x - downX, y - downY);
      if (gesture === 'tap') this.act(tapAt(this.targets, x, y));
      else if (gesture) this.goTo(gesture === 'next' ? this.room.next : this.room.prev);
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const { x, y } = onScreen(this, p);
      this.input.setDefaultCursor(!this.settings && tapAt(this.targets, x, y) ? 'pointer' : '');
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.setDefaultCursor(''));
    // Desktop / PWA: the wheel and the keyboard walk through the rooms too.
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, dx: number, dy: number) => {
      const now = performance.now();
      const step = wheelStep(dx, dy, now, this.lastWheel);
      if (step === 0 || this.settings) return;
      this.lastWheel = now;
      this.goTo(step === 1 ? this.room.next : this.room.prev);
    });
    for (const key of KEYS) {
      this.input.keyboard?.on(`keydown-${key}`, () => this.goTo(keyRoom(key, this.room.stage, roomsOf(LEVELS, this.universe))));
    }
  }

  private goTo(stage: number | null): void {
    if (stage !== null && !this.settings) this.scene.restart({ stage });
  }

  private act(tap: RoomTap | null): void {
    if (!tap) return;
    const today = todayLevel(LEVELS, getProgress());
    if (tap.kind === 'share') {
      openShareView('sheet', () => {
        if (cardAnswered() && this.shareCard && this.scene.isActive()) this.dropCard();
      });
    } else if (tap.kind === 'closeShare') {
      cardClosed();
      this.dropCard();
    } else if (tap.kind === 'level') this.play(tap.id);
    else if (tap.kind === 'room') this.goTo(tap.stage);
    else if (tap.kind === 'plan') this.scene.start('universes', { stage: this.room.stage });
    else if (tap.kind === 'settings') this.openSettings();
    else if (tap.kind === 'album') this.scene.start('album', { stage: this.room.stage });
    else if (today !== null && today === this.room.today) this.play(today);
    else this.scene.restart({});
  }

  private play(levelId: number): void {
    if (!canOpen(levelId)) return;
    sfx.unlock();
    if (this.hint) markTip('map');
    this.scene.start('play', { levelId });
  }

  // ---------- settings ----------

  private openSettings(): void {
    if (this.settings) return;
    const progress = getProgress();
    // Panel coordinates are the usual 720×1280 logical ones, centred on the visible screen.
    const originY = (this.viewHeight - VIEW.height) / 2;
    const shade = this.add.rectangle(0, -(this.viewHeight - VIEW.height) / 2, VIEW.width, this.viewHeight, THEME.ink, 0.45)
      .setOrigin(0).setInteractive();
    const g = this.add.graphics();
    const w = 620;
    const h = 820;
    const x0 = (VIEW.width - w) / 2;
    // The panel and the share row under it are centred together.
    const y0 = (VIEW.height - h - SHARE_ROW.gap - SHARE_ROW.h) / 2;
    g.fillStyle(THEME.bg, 1);
    g.fillRoundedRect(x0, y0, w, h, THEME.radius.panel);
    const c = this.add.container(0, originY, [shade, g]).setDepth(10);
    c.add(label(this, VIEW.width / 2, y0 + 70, t('settings.title'), THEME.type.lg));
    this.settingsButtons = {};
    const add = (name: string, x: number, y: number, bw: number, bh: number, text: string, onClick: () => void, active = true) => {
      this.settingsButtons[name] = { x, y: y + originY };
      c.add(button(this, x, y, bw, bh, text, onClick, {
        fill: active ? THEME.ink : THEME.belt, color: active ? '#ffffff' : THEME.inkCss, size: THEME.type.sm, name,
      }));
    };
    // Re-entering the scene with the panel open applies a language change to every label at once.
    const reopen = () => this.scene.restart({ ...this.relayoutData(), settings: true });

    c.add(label(this, VIEW.width / 2, y0 + 150, t('settings.language'), THEME.type.sm, THEME.subCss));
    LANGUAGES.forEach((lang, i) => {
      add(`lang-${lang}`, VIEW.width / 2 + (i - (LANGUAGES.length - 1) / 2) * 260, y0 + 215, 240, 72, LANGUAGE_NAMES[lang], () => {
        setLanguage(lang);
        reopen();
      }, progress.language === lang);
    });

    c.add(label(this, VIEW.width / 2, y0 + 310, t('settings.sound'), THEME.type.sm, THEME.subCss));
    [true, false].forEach((on, i) => {
      add(on ? 'sound-on' : 'sound-off', VIEW.width / 2 + (i - 0.5) * 260, y0 + 375, 240, 72, t(on ? 'settings.on' : 'settings.off'), () => {
        setSound(on);
        sfx.enabled = on;
        reopen();
      }, progress.sound === on);
    });

    add('howto', VIEW.width / 2, y0 + 480, 420, 80, t('settings.howto'), () => this.scene.start('howto', { page: 0 }), false);
    add('replay-tutorial', VIEW.width / 2, y0 + 570, 420, 80, t('settings.replayTutorial'), () => {
      resetTips();
      this.scene.start('play', { levelId: 1 });
    }, false);
    add('progress', VIEW.width / 2, y0 + 660, 420, 80, t('settings.progress'), () => this.scene.start('data'), false);
    add('close', VIEW.width / 2, y0 + 750, 300, 80, t('settings.close'), () => {
      c.destroy();
      this.settings = null;
      this.publish();
    });
    this.addShareRow(c, { x: x0, y: y0 + h + SHARE_ROW.gap, w, h: SHARE_ROW.h });
    this.settings = c;
    this.publish();
  }

  /** Under the settings panel (#324): a paper row with a small QR code that opens the full one. */
  private addShareRow(c: Phaser.GameObjects.Container, { x, y, w, h }: Rect): void {
    const mid = y + h / 2;
    const g = this.add.graphics();
    g.fillStyle(THEME.paper, 1);
    g.fillRoundedRect(x, y, w, h, THEME.radius.panel);
    g.lineStyle(4, THEME.ink, 1);
    g.strokeRoundedRect(x, y, w, h, THEME.radius.panel);
    drawQrSign(g, x + 58, mid, 60);
    drawChevron(g, x + w - 40, mid);
    const textX = x + 112, room = w - 112 - 72;
    const title = label(this, textX, mid - 20, t('share.row'), THEME.type.md).setOrigin(0, 0.5);
    const line = label(this, textX, mid + 24, t('share.rowHint'), THEME.type.xs, THEME.subCss).setOrigin(0, 0.5);
    fitText(title, THEME.type.md, room);
    fitText(line, THEME.type.xs, room);
    const zone = this.add.zone(x + w / 2, mid, w, h);
    onTap(this, zone, () => openShareView('full'));
    c.add([g, title, line, zone]);
    this.settingsButtons.share = { x: x + w / 2, y: mid + c.y };
  }

  private publish(): void {
    const progress = getProgress();
    const rooms = roomsOf(LEVELS, this.universe).map((stage) => roomView(LEVELS, progress, stage));
    const centre = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const at = (kind: RoomTap['kind']) => {
      const target = this.targets.find(({ tap }) => tap.kind === kind);
      return target ? centre(target.rect) : null;
    };
    const door = (stage: number | null) => {
      const target = this.targets.find(({ tap }) => tap.kind === 'room' && tap.stage === stage);
      return target ? centre(target.rect) : null;
    };
    publishDebug({
      scene: 'menu',
      // Every level of the universe, each where it hangs in its own room (`stage`); only `stage`'s room is on screen.
      nodes: rooms.flatMap((room) => hangLevels(this.layout, room).map(({ id, rect }) => ({
        id, stage: room.stage, ...centre(rect), unlocked: id <= progress.unlocked, boss: !!LEVELS[id - 1]!.boss, mark: markOf(id),
      }))),
      headers: rooms.map((room) => ({ stage: room.stage, count: room.ids.length })),
      comingSoon: this.comingSoon,
      universe: this.universe,
      stage: this.room.stage,
      roomState: this.room.state,
      painted: this.room.painted,
      today: this.room.today,
      targets: this.targets.map(({ tap, rect }) => ({ ...tap, ...rect })),
      doors: { prev: door(this.room.prev), next: door(this.room.next) },
      planButton: at('plan'),
      todayButton: at('today'),
      albumButton: at('album'),
      easel: this.room.today !== null ? this.layout.easel.canvas : null,
      scrollY: 0,
      viewHeight: this.viewHeight,
      settingsOpen: !!this.settings,
      settingsButtons: this.settings ? this.settingsButtons : {},
      language: progress.language,
      settingsButton: this.layout.settingsButton,
      shareCard: this.layout.share,
      mapHint: this.hint,
      currentLabel: this.currentLabel,
    });
  }
}
