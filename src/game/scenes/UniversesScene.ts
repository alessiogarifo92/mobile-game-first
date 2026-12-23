import Phaser from 'phaser';
import { VIEW, type Rect } from '../../core/layout';
import { mapRoom, planLayout, roomNumber, roomView, roomsOf, type PlanCard, type PlanLayout, type RoomView } from '../../core/gallery';
import { paintedTileNumbers, paintedTiles } from '../../core/mural';
import { universeCards, type UniverseCard } from '../../core/universeMenu';
import { universeOfStage } from '../../core/universes';
import { publishDebug } from '../debug';
import { drawPainting, drawPill, drawRoundButton, fitText } from '../gallery';
import { LEVELS, UNIVERSES, getProgress, t } from '../store';
import { universeName } from '../../core/i18n';
import { PAINT, THEME } from '../theme';
import { button, drawMural, label, lockIcon, onTap, screenBackground } from '../ui';
import { density, openView, viewHeight } from '../view';

type Card = UniverseCard & { plan: PlanCard; rooms: RoomView[]; tiles: boolean[] };
/** Padding of a tap area around a drawn button smaller than a finger. */
const TOUCH_PAD = 8;

/**
 * The plan of the museum (#312, the universe selector of #91): a card per universe with its mural and progress, the
 * expanded one with its ten rooms. A room leads to the map; an open card expands; a closed one says what opens it.
 */
export class UniversesScene extends Phaser.Scene {
  private stage = 1;
  private expanded = 1;
  private explained: number | null = null;
  private okButton: { x: number; y: number } | null = null;
  private layout!: PlanLayout;
  private cards: Card[] = [];

  constructor() {
    super('universes');
  }

  relayoutData(): { stage: number; universe: number } {
    return { stage: this.stage, universe: this.expanded };
  }

  /** `stage` is the room the player came from, where Back returns; `universe` the card to expand (default: that room's). */
  create(data: { stage?: number; universe?: number } = {}): void {
    openView(this);
    this.explained = null;
    this.okButton = null;
    const progress = getProgress();
    this.stage = mapRoom(LEVELS, progress, { stage: data.stage });
    const list = universeCards(UNIVERSES, LEVELS, progress.completed);
    const wanted = list.find((c) => c.open && c.id === data.universe) ?? list.find((c) => c.id === universeOfStage(this.stage));
    this.expanded = wanted?.id ?? 1;
    const rooms = list.map((c) => roomsOf(LEVELS, c.id));
    this.layout = planLayout(rooms, list.findIndex((c) => c.id === this.expanded), viewHeight(this));
    this.cards = list.map((c, i) => ({
      ...c, plan: this.layout.cards[i]!, tiles: paintedTiles(LEVELS, progress.completed, c.id),
      rooms: c.id === this.expanded ? rooms[i]!.map((stage) => roomView(LEVELS, progress, stage)) : [],
    }));

    screenBackground(this, THEME.wall);
    this.drawHeader();
    for (const card of this.cards) this.drawCard(card);
    this.publish();
  }

  private tapZone(r: Rect, onClick: () => void): void {
    onTap(this, this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h), () => {
      if (this.explained === null) onClick();
    });
  }

  private drawHeader(): void {
    const { backButton: back, buttonRadius: r, title, albumButton: album } = this.layout;
    const g = this.add.graphics();
    drawRoundButton(g, back, r, 'back');
    this.tapZone({ x: back.x - r - TOUCH_PAD, y: back.y - r - TOUCH_PAD, w: 2 * (r + TOUCH_PAD), h: 2 * (r + TOUCH_PAD) }, () => this.scene.start('menu', { stage: this.stage }));
    fitText(label(this, title.x, title.y, t('map.plan'), THEME.type.lg).setOrigin(0, 0.5), THEME.type.lg, title.width);
    // The album opens on the player's universe: its mural, stages and bucket styles.
    drawPill(this, g, album, t('win.album'), false);
    this.tapZone({ x: album.x, y: album.y - TOUCH_PAD, w: album.w, h: album.h + 2 * TOUCH_PAD }, () => this.scene.start('album', {}));
  }

  private drawCard(card: Card): void {
    const { rect, head, mural } = card.plan;
    const g = this.add.graphics();
    g.fillStyle(THEME.wallShadow, 0.45);
    g.fillRoundedRect(rect.x, rect.y + 6, rect.w, rect.h, THEME.radius.panel);
    g.fillStyle(THEME.paper, 1);
    g.fillRoundedRect(rect.x, rect.y, rect.w, rect.h, THEME.radius.panel);
    // Theme colour as a band on the left; closed cards keep it, faded, so the universe is recognisable.
    g.fillStyle(PAINT[card.color]!, card.open ? 1 : 0.45);
    g.fillRoundedRect(rect.x, rect.y + 22, 11, rect.h - 44, 5);
    // The universe's mural (#92), a tile painted per completed level; a closed universe shows it empty.
    drawMural(g, card.id, card.tiles, mural.x, mural.y, mural.w);
    if (!card.open) lockIcon(g, mural.x + mural.w / 2, mural.y + mural.h / 2, Math.min(52, mural.h * 0.6));

    const x = mural.x + mural.w + THEME.space.md;
    const width = rect.x + rect.w - THEME.space.sm - x;
    const mid = head.y + head.h / 2;
    const key = UNIVERSES.find((u) => u.id === card.id)!.key;
    fitText(label(this, x, mid - 21, `${card.id}. ${universeName(getProgress().language, key)}`, THEME.type.md).setOrigin(0, 0.5), THEME.type.md, width);
    const progress = !card.open ? t('universe.locked', { n: card.unlockLevel! })
      : `${t(card.done === 1 ? 'map.paintedOne' : 'map.painted', { done: card.done, total: card.total })}${card.complete ? '' : ` · ${t('map.comingSoon')}`}`;
    fitText(label(this, x, mid + 23, progress, THEME.type.xs, THEME.subCss).setOrigin(0, 0.5), THEME.type.xs, width);

    this.tapZone(head, () => {
      if (!card.open) this.explain(card);
      // A closed-up card shows its rooms; the one already showing them leads to its map.
      else if (card.id === this.expanded) this.scene.start('menu', { universe: card.id });
      else this.scene.restart({ stage: this.stage, universe: card.id });
    });
    for (const [i, place] of card.plan.rooms.entries()) this.drawRoom(g, card.rooms[i]!, place);
  }

  /** A room of the expanded card: its last painting once finished, "today" on gold where the player is, else its canvas. */
  private drawRoom(g: Phaser.GameObjects.Graphics, room: RoomView, place: PlanCard['rooms'][number]): void {
    const { box: b, hit } = place;
    const today = room.state === 'today';
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (today) {
      g.fillStyle(THEME.gold, 1);
      g.fillRoundedRect(hit.x, hit.y, hit.w, hit.h, THEME.radius.jar);
    }
    if (room.state === 'finished') drawPainting(g, LEVELS[room.ids.at(-1)! - 1]!, b);
    else {
      const f = today ? 6 : 9;
      g.fillStyle(room.state === 'locked' ? THEME.beltDark : THEME.ink, 1);
      g.fillRoundedRect(b.x, b.y, b.w, b.h, 4);
      g.fillStyle(today ? THEME.paper : THEME.canvasBack, 1);
      g.fillRect(b.x + f, b.y + f, b.w - 2 * f, b.h - 2 * f);
      if (today) label(this, cx, cy, t('map.today'), THEME.type.xs);
      else if (room.state === 'locked') lockIcon(g, cx, cy, 37, THEME.subColor);
    }
    label(this, cx, b.y + b.h + 18, t('map.roomShort', { n: roomNumber(room.stage) }), THEME.type.xs);
    label(this, cx, b.y + b.h + 43, t('map.progress', { done: room.painted, total: room.ids.length }), THEME.type.xs, today ? THEME.inkCss : THEME.subCss, false);
    this.tapZone(hit, () => this.scene.start('menu', { stage: room.stage }));
  }

  /** A tap on a closed card is never silent: the card shakes and a panel says which level opens it. */
  private explain(card: UniverseCard): void {
    this.explained = card.id;
    // Phaser multiplies the strength by the camera zoom too: divided out, the shake is the same on every phone.
    this.cameras.main.shake(180, 0.004 / density(this));
    const shade = screenBackground(this, THEME.ink, 0.45).setInteractive();
    const pw = 560;
    const ph = 400;
    const py = (viewHeight(this) - ph) / 2;
    const g = this.add.graphics();
    g.fillStyle(THEME.bg, 1);
    g.fillRoundedRect((VIEW.width - pw) / 2, py, pw, ph, THEME.radius.panel);
    lockIcon(g, VIEW.width / 2, py + 80, 72);
    const title = label(this, VIEW.width / 2, py + 160, t('universes.closed'), THEME.type.md);
    const body = label(this, VIEW.width / 2, py + 230, t('universe.locked', { n: card.unlockLevel! }), THEME.type.sm, THEME.subCss, false)
      .setWordWrapWidth(pw - 80);
    this.okButton = { x: VIEW.width / 2, y: py + ph - 70 };
    const panel = this.add.container(0, 0, [shade, g, title, body]).setDepth(10);
    panel.add(button(this, this.okButton.x, this.okButton.y, 220, 80, t('universes.ok'), () => {
      panel.destroy();
      this.explained = null;
      this.okButton = null;
      this.publish();
    }, { name: 'ok' }));
    this.publish();
  }

  private publish(): void {
    const centre = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    publishDebug({
      scene: 'universes',
      cards: this.cards.map((c) => ({
        id: c.id, open: c.open, done: c.done, total: c.total, unlockLevel: c.unlockLevel ?? null, ...centre(c.plan.head), tiles: paintedTileNumbers(c.tiles),
      })),
      expanded: this.expanded,
      rooms: this.cards.flatMap((c) => c.rooms.map((r, i) => ({ stage: r.stage, state: r.state, painted: r.painted, total: r.ids.length, ...centre(c.plan.rooms[i]!.hit) }))),
      explained: this.explained,
      okButton: this.okButton,
      backButton: this.layout.backButton,
      albumButton: centre(this.layout.albumButton),
      scrollY: 0,
      offsetY: 0,
    });
  }
}
