import { BROWN } from './colors';
import type { Level } from './level';

/**
 * The legend (#293, #288, sheet C of the symbols canvas): every sign drawn on the board, in one table. The play screen
 * draws one row per entry, the icon by its `id` and the words from `legend.<id>.title` / `legend.<id>.body` in i18n;
 * tests check that every row has its words in both languages, so a new sign cannot ship unexplained.
 * Pure: `here` only reads the level, so the scene can mark the signs this level actually uses.
 */
export const LEGEND_IDS = ['drop', 'urgent', 'tabs', 'belt', 'key', 'lock', 'hidden', 'stone', 'ice', 'film', 'tunnel', 'brown', 'pattern'] as const;
export type LegendId = (typeof LEGEND_IDS)[number];

export type LegendRow = {
  id: LegendId;
  /** Does this level use the sign? Signs of every level (drop, tabs, belt, the reward) always do. */
  here: (level: Level) => boolean;
};

const always = (): boolean => true;

export const LEGEND: readonly LegendRow[] = [
  { id: 'drop', here: always },
  { id: 'urgent', here: always },
  { id: 'tabs', here: (l) => l.columns.some((c) => c.length > 3) },
  { id: 'belt', here: always },
  { id: 'key', here: (l) => l.keys.some(Boolean) },
  { id: 'lock', here: (l) => l.locked.some(Boolean) },
  { id: 'hidden', here: (l) => l.hidden.some(Boolean) },
  { id: 'stone', here: (l) => l.stone.some(Boolean) },
  { id: 'ice', here: (l) => l.ice.some((n) => n > 0) },
  { id: 'film', here: (l) => l.film.some((f) => f !== 0) },
  { id: 'tunnel', here: (l) => l.tunnels.length > 0 },
  { id: 'brown', here: (l) => l.targets.some((t) => t === BROWN) },
  { id: 'pattern', here: always },
];

/** The i18n keys of a row: its short name and the line that explains it. */
export function legendKeys(id: LegendId): { title: `legend.${LegendId}.title`; body: `legend.${LegendId}.body` } {
  return { title: `legend.${id}.title`, body: `legend.${id}.body` };
}

/**
 * The rows in the order the sheet shows them: the signs this level uses first (they are what the player is looking
 * at), then the others, each group in table order.
 */
export function legendRows(level: Level): { id: LegendId; here: boolean }[] {
  const rows = LEGEND.map((r) => ({ id: r.id, here: r.here(level) }));
  return [...rows.filter((r) => r.here), ...rows.filter((r) => !r.here)];
}
