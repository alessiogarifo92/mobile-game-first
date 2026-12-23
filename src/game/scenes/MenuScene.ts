import Phaser from 'phaser';
import { COLOR_CODES } from '../../core/colors';
import { LANGUAGES, LANGUAGE_NAMES } from '../../core/i18n';
import { VIEW } from '../../core/layout';
import {
  HEADER_MIN_SIZE, HEADER_TEXT_GAP, MAP, clampScroll, computeMapLayout, currentLevel, fitHeaderTitle, inertia, keyScrollDelta, mapTapTarget, placeNodeLabel, scrollToLevel, type MapLayout,
} from '../../core/mapLayout';
import { moreLevelsComing, stageInfo } from '../../core/stages';
import { needsMapHint } from '../../core/onboarding';
import { mapUniverse } from '../../core/universeMenu';
import { universeLevels, universeOfStage } from '../../core/universes';
import { sfx } from '../audio';
import { publishDebug } from '../debug';
import { REDUCED_MOTION_QUERY, prefersReducedMotion } from '../../core/motion';
import { LEVELS, STAGES, UNIVERSES, canOpen, getProgress, levelTitle, markOf, markTip, resetTips, setLanguage, setSound, stageTitle, t, universeTitle } from '../store';
import { PAINT, THEME } from '../theme';
import { button, label, progressBar } from '../ui';
import { onScreen, openView, viewHeight } from '../view';

/** Most frequent target colour of a level, used to paint its node on the map once completed. */
function dominantColor(targets: number[]): number {
  const counts = new Map<number, number>();
  for (const c of targets) if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
}

const DRAG_THRESHOLD = 12;
/** Universe button in the title bar, under the game title (inside MAP.barHeight). */
const UNIVERSE_BAR = { y: 186, w: 600, h: 72 } as const;
/** Half-diagonal of the "hard" diamond on a map node (#73) and of its paper edge. */
const HARD_MARK = { radius: 13, edge: 17 } as const;
/** Smallest font the current level's name shrinks to before it is cut (#277), as for the stage headers. */
const NODE_LABEL_MIN_SIZE = HEADER_MIN_SIZE;

/** Scrolling map of one universe: one section per stage, a fixed title bar with the universe's progress, settings panel. */
export class MenuScene extends Phaser.Scene {
  private layout!: MapLayout;
  private scroll = 0;
  private velocity = 0;
  private dragging = false;
  private dragMoved = false;
  private lastY = 0;
  private lastT = 0;
  private bar!: Phaser.GameObjects.Container;
  /** Map labels created on first view and hidden when off screen: keeps draw calls to what is visible. */
  private cullable: { y: number; make: () => Phaser.GameObjects.Text; text?: Phaser.GameObjects.Text }[] = [];
  private settings: Phaser.GameObjects.Container | null = null;
  /** First-launch pointer at the open level (#190); null once a level was entered. */
  private hint: { levelId: number; x: number; y: number; animated: boolean } | null = null;
  private settingsButtons: Record<string, { x: number; y: number }> = {};
  /** The universe on the map (#91): its levels only, at most 100 nodes. */
  private universe = 1;
  /** Bounds of the current level's name once drawn (#277), for the e2e checks. */
  private currentLabel: { id: number; text: string; fontSize: number; left: number; right: number; top: number; bottom: number } | null = null;

  constructor() {
    super('menu');
  }

  relayoutData(): { settings: boolean; scroll: number; universe: number } {
    return { settings: !!this.settings, scroll: this.scroll, universe: this.universe };
  }

  /** The last universe with levels is being built: the map says more levels are coming above its top node. */
  private get comingSoon(): boolean {
    return this.universe === universeOfStage(LEVELS.at(-1)?.stage ?? 1) && moreLevelsComing(STAGES);
  }

  private get viewHeight(): number {
    return viewHeight(this);
  }

  create(data: { settings?: boolean; scroll?: number; universe?: number } = {}): void {
    openView(this);
    const progress = getProgress();
    sfx.enabled = progress.sound;
    this.settings = null;
    this.velocity = 0;
    this.dragging = false;
    // The map opens on the universe asked for (the selector) if it is open, else where the player is.
    this.universe = mapUniverse(LEVELS, progress, data.universe);
    const ids = new Set(universeLevels(LEVELS, this.universe));
    const shown = LEVELS.filter((l) => ids.has(l.id));
    this.layout = computeMapLayout(shown.map((l) => ({ id: l.id, stage: l.stage, boss: l.boss })), VIEW.width, this.viewHeight);
    const current = currentLevel(progress.unlocked, progress.completed, LEVELS.length);
    this.scroll = clampScroll(data.scroll ?? scrollToLevel(this.layout, current, this.viewHeight), this.layout, this.viewHeight);

    this.cameras.main.setBackgroundColor(THEME.bg);
    this.cullable = [];
    this.drawPath();
    this.drawHeaders(progress.completed);
    this.hint = null;
    this.currentLabel = null;
    this.drawNodes(progress.completed, progress.unlocked, current);
    if (needsMapHint(progress.completed, progress.seenTips)) this.drawHint(current);
    if (this.comingSoon) {
      const top = this.layout.nodes.at(-1);
      if (top) label(this, VIEW.width / 2, top.y - 90, t('map.comingSoon'), THEME.type.sm, THEME.subCss, false);
    }
    this.createBar();
    this.createDrag();
    this.applyScroll();
    if (data.settings) this.openSettings();
    this.publish();
  }

  // ---------- drawing ----------

  private drawPath(): void {
    const path = this.add.graphics();
    path.lineStyle(18, THEME.belt, 1);
    path.beginPath();
    this.layout.nodes.forEach((n, i) => (i === 0 ? path.moveTo(n.x, n.y) : path.lineTo(n.x, n.y)));
    path.strokePath();
  }

  /** Registers a label that is only created while its row is on (or near) the screen. */
  private lazy(y: number, make: () => Phaser.GameObjects.Text): void {
    this.cullable.push({ y, make });
  }

  private drawHeaders(completed: readonly number[]): void {
    const g = this.add.graphics();
    for (const h of this.layout.headers) {
      const info = stageInfo(STAGES, h.stage);
      const done = LEVELS.filter((l) => l.stage === h.stage && completed.includes(l.id)).length;
      g.fillStyle(PAINT[info?.color ?? 1]!, 1);
      g.fillRoundedRect(80, h.y - 34, VIEW.width - 160, 68, 34);
      const counter = `${t('map.progress', { done, total: h.count })}  ▸`;
      const title = `${t('map.stage', { n: h.stage })} · ${info ? stageTitle(info.key) : ''}`;
      this.lazy(h.y, () => {
        // The title yields to the counter: it shrinks, then is cut with an ellipsis, so the two never touch (#160).
        const probe = label(this, 0, 0, counter, THEME.type.sm, '#ffffff');
        const counterWidth = probe.width;
        probe.destroy();
        const available = VIEW.width - 240 - counterWidth - HEADER_TEXT_GAP;
        const text = label(this, 120, h.y, title, THEME.type.sm, '#ffffff').setOrigin(0, 0.5);
        const fit = fitHeaderTitle(title, THEME.type.sm, HEADER_MIN_SIZE, available, (s, size) => text.setFontSize(size).setText(s).width);
        return text.setFontSize(fit.fontSize).setText(fit.text);
      });
      this.lazy(h.y, () => label(this, VIEW.width - 120, h.y, counter, THEME.type.sm, '#ffffff').setOrigin(1, 0.5));
    }
  }

  /** The whole map shares a few Graphics and one tap handler instead of one object and one zone per node. */
  private drawNodes(completed: readonly number[], unlocked: number, current: number): void {
    const g = this.add.graphics();
    for (const n of this.layout.nodes) {
      const level = LEVELS[n.id - 1]!;
      const done = completed.includes(n.id);
      const open = n.id <= unlocked;
      const isCurrent = n.id === current && !done;
      const r = isCurrent ? n.r + 4 : n.r;
      // The current node pulses, so it lives in its own Graphics.
      const target = isCurrent ? this.add.graphics() : g;
      target.fillStyle(done ? PAINT[dominantColor(level.targets)]! : isCurrent ? THEME.paper : THEME.emptyPixel, 1);
      target.fillCircle(n.x, n.y, r);
      target.lineStyle(isCurrent ? 6 : 3, THEME.ink, open ? 1 : 0.3);
      target.strokeCircle(n.x, n.y, r);
      // #73: a hard level carries a diamond on the lower right of its ring: a shape, drawn in the same Graphics as the
      // node (no object or draw call per node, nothing for the culling to track). A boss keeps its star; a locked node fades it.
      if (markOf(n.id) === 'hard') this.drawHardMark(target, n.x + n.r * 0.78, n.y + n.r * 0.78, open ? 1 : 0.3);
      if (n.boss) this.lazy(n.y, () => label(this, n.x, n.y - r - 18, '★', THEME.type.md, open ? THEME.inkCss : THEME.subCss));
      this.lazy(n.y, () => label(this, n.x, n.y, String(n.id), isCurrent ? THEME.type.md : THEME.type.sm, done ? '#ffffff' : THEME.inkCss)
        .setAlpha(open ? 1 : 0.35));
      if (isCurrent) {
        // #277: the name starts past the ring and grows away from it; a long one shrinks, then is cut, before the edge.
        this.lazy(n.y, () => {
          const text = label(this, 0, n.y, '', THEME.type.sm, THEME.inkCss);
          const fit = placeNodeLabel(n.x, r + 3, VIEW.width, levelTitle(n.id), THEME.type.sm, NODE_LABEL_MIN_SIZE,
            (s, size) => text.setFontSize(size).setText(s).width);
          text.setFontSize(fit.fontSize).setText(fit.text).setOrigin(fit.originX, 0.5).setX(fit.x);
          const b = text.getBounds();
          this.currentLabel = { id: n.id, text: fit.text, fontSize: fit.fontSize, left: b.left, right: b.right, top: b.top, bottom: b.bottom };
          return text;
        });
        if (!this.reducedMotion()) this.tweens.add({ targets: target, alpha: 0.75, duration: 700, yoyo: true, repeat: -1 });
      }
    }
  }

  /** The "hard" diamond: ink with a paper edge, so it stays apart from the ring and the path. */
  private drawHardMark(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const diamond = (r: number, color: number) => {
      g.fillStyle(color, alpha);
      g.fillTriangle(x - r, y, x, y - r, x + r, y);
      g.fillTriangle(x - r, y, x, y + r, x + r, y);
    };
    diamond(HARD_MARK.edge, THEME.paper);
    diamond(HARD_MARK.radius, THEME.ink);
  }

  /**
   * First launch only (#190): an ink arrow over the open level and a paper tag saying what to do.
   * It bobs toward the node; with reduced motion it stays still. Gone once a level is opened.
   */
  private drawHint(levelId: number): void {
    const n = this.layout.nodes.find((node) => node.id === levelId);
    if (!n) return;
    const animated = !this.reducedMotion();
    const tip = n.y - n.r - THEME.space.md; // arrow tip, just above the node's ring
    const arrow = this.add.graphics();
    arrow.fillStyle(THEME.ink, 1);
    arrow.fillTriangle(n.x - 22, tip - 30, n.x + 22, tip - 30, n.x, tip);
    arrow.fillRoundedRect(n.x - 7, tip - 62, 14, 36, 7);
    const text = label(this, 0, 0, t('map.startHere'), THEME.type.sm, THEME.inkCss);
    const w = text.width + THEME.space.lg * 2;
    const h = THEME.type.sm + THEME.space.md;
    const cy = tip - 62 - THEME.space.xs - h / 2;
    const cx = Phaser.Math.Clamp(n.x, w / 2 + THEME.space.sm, VIEW.width - w / 2 - THEME.space.sm);
    const pill = this.add.graphics();
    pill.fillStyle(THEME.paper, 1);
    pill.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, h / 2);
    pill.lineStyle(4, THEME.ink, 1);
    pill.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, h / 2);
    text.setPosition(cx, cy).setDepth(1);
    if (animated) this.tweens.add({ targets: [arrow, pill, text], y: '+=12', duration: 600, ease: 'Sine.inOut', yoyo: true, repeat: -1 });
    this.hint = { levelId, x: n.x, y: tip, animated };
  }

  /** The system asks for less motion: the map's pulses and the first-launch pointer then stay still. */
  private reducedMotion(): boolean {
    return prefersReducedMotion(typeof window !== 'undefined' ? window.matchMedia?.(REDUCED_MOTION_QUERY) : null);
  }

  /** Creates labels that came into view and hides the ones that left it. */
  private cull(): void {
    const margin = 140;
    const top = this.scroll - margin;
    const bottom = this.scroll + this.viewHeight + margin;
    for (const item of this.cullable) {
      const visible = item.y >= top && item.y <= bottom;
      if (visible && !item.text) item.text = item.make();
      item.text?.setVisible(visible);
    }
  }

  /** A tap (touch that did not turn into a drag) on a level node or on a stage band. */
  private tapAt(x: number, worldY: number): void {
    if (this.settings) return;
    const target = mapTapTarget(this.layout, getProgress().unlocked, x, worldY);
    if (target?.kind === 'level' && canOpen(target.id)) {
      sfx.unlock();
      if (this.hint) markTip('map');
      this.scene.start('play', { levelId: target.id });
    } else if (target?.kind === 'stage') {
      this.scene.start('album', { stage: target.stage });
    }
  }

  /** Title bar that stays put while the map scrolls under it (re-positioned every frame). */
  private createBar(): void {
    const bg = this.add.rectangle(0, 0, VIEW.width, MAP.barHeight, THEME.bg).setOrigin(0);
    const title = label(this, VIEW.width / 2, 110, t('app.title'), THEME.type.xl);
    const gear = button(this, VIEW.width - 70, 50, 84, 64, '⚙', () => this.openSettings(), {
      fill: THEME.belt, color: THEME.inkCss, name: 'settings',
    });
    this.bar = this.add.container(0, 0, [bg, title, ...this.universeBar(), gear]).setDepth(5);
  }

  /** Universe name and x/100 under the title; a tap opens the universe selector. */
  private universeBar(): Phaser.GameObjects.GameObject[] {
    const { completed } = getProgress();
    const ids = universeLevels(LEVELS, this.universe);
    const done = ids.filter((id) => completed.includes(id)).length;
    const info = UNIVERSES.find((u) => u.id === this.universe);
    const { y, w, h } = UNIVERSE_BAR;
    const x = (VIEW.width - w) / 2;
    const g = this.add.graphics();
    g.fillStyle(THEME.paper, 1);
    g.fillRoundedRect(x, y - h / 2, w, h, h / 2);
    g.lineStyle(3, THEME.belt, 1);
    g.strokeRoundedRect(x, y - h / 2, w, h, h / 2);
    progressBar(g, x + 24, y + 10, w - 48, 10, done / Math.max(1, ids.length), info ? PAINT[COLOR_CODES[info.color]!]! : THEME.ink);
    const name = label(this, x + 28, y - 10, `${universeTitle(this.universe)}  ▾`, THEME.type.xs).setOrigin(0, 0.5);
    const count = label(this, x + w - 28, y - 10, t('map.progress', { done, total: ids.length }), THEME.type.xs, THEME.subCss).setOrigin(1, 0.5);
    const zone = this.add.zone(VIEW.width / 2, y, w, Math.max(h, 88)).setInteractive({ useHandCursor: true });
    zone.on('pointerup', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      if (!this.settings) this.scene.start('universes');
    });
    return [g, name, count, zone];
  }

  // ---------- scrolling ----------

  private createDrag(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const { y } = onScreen(this, p);
      if (this.settings || y < MAP.barHeight) return;
      this.dragging = true;
      this.dragMoved = false;
      this.velocity = 0;
      this.lastY = y;
      this.lastT = p.event.timeStamp || this.time.now;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) return;
      const { y, downY } = onScreen(this, p);
      const dy = y - this.lastY;
      if (Math.abs(y - downY) > DRAG_THRESHOLD) this.dragMoved = true;
      const now = p.event.timeStamp || this.time.now;
      const dt = Math.max(1, now - this.lastT);
      this.scroll = clampScroll(this.scroll - dy, this.layout, this.viewHeight);
      this.velocity = -dy / dt;
      this.lastY = y;
      this.lastT = now;
      this.applyScroll();
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const tapped = this.dragging && !this.dragMoved;
      this.endDrag();
      if (tapped) this.tapAt(p.worldX, p.worldY);
    });
    this.input.on('pointerupoutside', () => this.endDrag());
    // Desktop / PWA: mouse wheel and keyboard scroll the map too.
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.scrollBy(dy));
    for (const key of ['UP', 'DOWN', 'PAGE_UP', 'PAGE_DOWN', 'HOME', 'END']) {
      this.input.keyboard?.on(`keydown-${key}`, () => this.scrollBy(keyScrollDelta(key, this.viewHeight) ?? 0));
    }
  }

  private scrollBy(dy: number): void {
    if (this.settings) return;
    this.velocity = 0;
    this.scroll = clampScroll(this.scroll + dy, this.layout, this.viewHeight);
    this.applyScroll();
    this.publish();
  }

  private endDrag(): void {
    if (!this.dragging) return;
    this.dragging = false;
    if (!this.dragMoved) this.velocity = 0;
    this.publish();
  }

  private applyScroll(): void {
    this.cameras.main.setScroll(0, this.scroll);
    this.bar.setY(this.scroll);
    this.cull();
  }

  update(_time: number, delta: number): void {
    // The scene's pointerup is not delivered when the finger lifts over an interactive zone,
    // so a drag also ends whenever no pointer is down any more.
    if (this.dragging && !this.input.activePointer.isDown) this.endDrag();
    if (this.dragging || this.velocity === 0 || this.settings) return;
    const next = inertia(this.scroll, this.velocity, Math.min(delta, 50), this.layout, this.viewHeight);
    this.scroll = next.scroll;
    this.velocity = next.velocity;
    this.applyScroll();
    if (this.velocity === 0) this.publish();
  }

  // ---------- settings ----------

  private openSettings(): void {
    if (this.settings) return;
    this.velocity = 0;
    const progress = getProgress();
    // Panel coordinates are the usual 720×1280 logical ones, centred on the visible screen.
    const originY = this.scroll + (this.viewHeight - VIEW.height) / 2;
    const shade = this.add.rectangle(0, -(this.viewHeight - VIEW.height) / 2, VIEW.width, this.viewHeight, THEME.ink, 0.45)
      .setOrigin(0).setInteractive();
    const g = this.add.graphics();
    const w = 620;
    const h = 820;
    const x0 = (VIEW.width - w) / 2;
    const y0 = (VIEW.height - h) / 2;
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
    const reopen = () => this.scene.restart({ settings: true, scroll: this.scroll });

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
    this.settings = c;
    this.publish();
  }

  private publish(): void {
    publishDebug({
      scene: 'menu',
      nodes: this.layout.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y, unlocked: n.id <= getProgress().unlocked, boss: !!n.boss, mark: markOf(n.id) })),
      headers: this.layout.headers,
      comingSoon: this.comingSoon,
      universe: this.universe,
      universeButton: { x: VIEW.width / 2, y: this.scroll + UNIVERSE_BAR.y },
      scrollY: this.scroll,
      // True while the map still glides after a drag: scrollY is only republished when it stops.
      scrolling: this.velocity !== 0,
      viewHeight: this.viewHeight,
      barHeight: MAP.barHeight,
      settingsOpen: !!this.settings,
      settingsButtons: this.settings ? this.settingsButtons : {},
      language: getProgress().language,
      settingsButton: { x: VIEW.width - 70, y: this.scroll + 50 },
      mapHint: this.hint,
      currentLabel: this.currentLabel,
    });
  }
}
