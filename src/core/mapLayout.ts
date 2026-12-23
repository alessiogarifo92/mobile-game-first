/** Rules shared by the map's screens: which level is the player's, and how a name fits its place. Pure, so it is unit-tested. */

/** The level the map opens on: the first unlocked level not yet completed, else the last unlocked. */
export function currentLevel(unlocked: number, completed: readonly number[], levelCount: number): number {
  for (let id = 1; id <= Math.min(unlocked, levelCount); id++) if (!completed.includes(id)) return id;
  return Math.max(1, Math.min(unlocked, levelCount));
}

/** Smallest font a title shrinks to before it is cut (#160). */
export const TITLE_MIN_SIZE = 20;

export interface FittedTitle {
  text: string;
  fontSize: number;
}

/**
 * Fits a title in `available` logical units (#160: a room's name between its buttons, a level's name on its card): first
 * shrinks the font down to `minSize`, then cuts the text and ends it with an ellipsis. `measure` returns the drawn width
 * of a text at a size, so the rule stays pure and testable.
 */
export function fitHeaderTitle(text: string, size: number, minSize: number, available: number, measure: (s: string, fontSize: number) => number): FittedTitle {
  for (let fontSize = size; fontSize >= minSize; fontSize -= 1) {
    if (measure(text, fontSize) <= available) return { text, fontSize };
  }
  let cut = text.length;
  while (cut > 1 && measure(`${text.slice(0, cut).trimEnd()}…`, minSize) > available) cut -= 1;
  return { text: `${text.slice(0, cut).trimEnd()}…`, fontSize: minSize };
}
