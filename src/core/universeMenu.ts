import { COLOR_CODES } from './colors';
import { currentLevel } from './mapLayout';
import {
  isUniverseComplete, isUniverseUnlocked, lastLevelOf, universeLevels, universeOf, type UniverseInfo,
} from './universes';

/** Level ids and stages of the game. */
type LevelRef = { id: number; stage: number };

export interface UniverseCard {
  id: number;
  key: string;
  /** Paint colour of the universe theme. */
  color: number;
  done: number;
  total: number;
  open: boolean;
  /** For a closed universe: the level to complete to open it. */
  unlockLevel?: number;
  /** All its levels exist (STAGES_PER_UNIVERSE full stages). */
  complete: boolean;
  firstLevel: number;
}

/** One card per universe that has levels, in order: open or closed, with its x/total progress. */
export function universeCards(universes: readonly UniverseInfo[], levels: readonly LevelRef[], completed: readonly number[]): UniverseCard[] {
  const done = new Set(completed);
  return universes
    .map((u) => ({ u, ids: universeLevels(levels, u.id) }))
    .filter(({ ids }) => ids.length > 0)
    .map(({ u, ids }) => {
      const open = isUniverseUnlocked(levels, completed, u.id);
      return {
        id: u.id,
        key: u.key,
        color: COLOR_CODES[u.color]!,
        done: ids.filter((id) => done.has(id)).length,
        total: ids.length,
        open,
        ...(open ? {} : { unlockLevel: lastLevelOf(levels, u.id - 1)! }),
        complete: isUniverseComplete(levels, u.id),
        firstLevel: ids[0]!,
      };
    });
}

/**
 * The universe the map shows: the one asked for if it is open, else the universe of the player's current level
 * (the map opens where the player is).
 */
export function mapUniverse(levels: readonly LevelRef[], progress: { unlocked: number; completed: readonly number[] }, requested?: number): number {
  if (requested !== undefined && isUniverseUnlocked(levels, progress.completed, requested)) return requested;
  return universeOf(levels, currentLevel(progress.unlocked, progress.completed, levels.length)) ?? 1;
}

/** The universe this win completes for the first time (its last level, every level done), else null. */
export function newlyCompletedUniverse(levels: readonly LevelRef[], before: readonly number[], levelId: number): number | null {
  if (before.includes(levelId)) return null;
  const universe = universeOf(levels, levelId);
  if (universe === undefined || !isUniverseComplete(levels, universe) || lastLevelOf(levels, universe) !== levelId) return null;
  const after = new Set([...before, levelId]);
  return universeLevels(levels, universe).every((id) => after.has(id)) ? universe : null;
}
