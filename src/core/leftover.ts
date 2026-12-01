import type { Primary } from './colors';
import type { GameState } from './sim';
import { beltLength, createGame } from './sim';
import type { Level } from './level';
import { applyHit, cloneBoard, findTarget, type Board } from './rules';

/** What a bucket launched now would do on one lap of the belt, as if it rode it alone (#145). */
export interface LeftoverForecast {
  /** Shots that would land. */
  hits: number;
  /** Shots left when the lap ends: this is the paint that goes back to a waiting slot. 0 when it is emptied. */
  leftover: number;
  /** True when it would come back to a slot, i.e. it has paint left after the lap. */
  returns: boolean;
  /** True when it returns into the only free waiting slot: after it, the next returning bucket jams. */
  fillsLastSlot: boolean;
  /** True when it returns and no slot is free right now (the launch itself is what would jam). */
  jams: boolean;
}

/**
 * Pure forecast, same rules as `step` (`findTarget` + `applyHit` on a copy of the board, one shot per lane,
 * lanes 0..length-1 once). It ignores the other buckets already on the belt: they may paint, or block, before this one
 * arrives, so the number is exact on a quiet belt and an estimate otherwise. It never mutates the state.
 */
export function forecastLeftover(state: GameState, color: Primary, ammo: number): LeftoverForecast {
  const board: Board = cloneBoard(state);
  let left = ammo;
  const length = beltLength(state);
  for (let lane = 0; lane < length && left > 0; lane++) {
    const cell = findTarget(state.level, board, state.lanes[lane]!, color);
    if (cell < 0) continue;
    applyHit(state.level, board, cell, color);
    left -= 1;
  }
  const returns = left > 0;
  const free = freeSlots(state);
  return { hits: ammo - left, leftover: left, returns, fillsLastSlot: returns && free === 1, jams: returns && free === 0 };
}

/** Waiting slots with nobody in them. */
export function freeSlots(state: GameState): number {
  return state.slots.filter((s) => s === null).length;
}

export interface LeftoverHint {
  /** Shots that would come back to the waiting slots. */
  leftover: number;
  /** Warning level: the return takes the last free slot, or finds none. */
  risky: boolean;
  /**
   * Short form of the mark, published for tests and the playtest harness: the number in the drop, with "!" when it is
   * risky ("16", "3!"). Nothing on screen spells it: the board draws a paint drop with the number (#293).
   */
  label: string;
}

/** What the board shows on a bucket for its forecast (a drop with the number), or null when nothing would come back. */
export function leftoverHint(f: LeftoverForecast): LeftoverHint | null {
  if (f.leftover <= 0) return null;
  const risky = f.fillsLastSlot || f.jams;
  return { leftover: f.leftover, risky, label: `${f.leftover}${risky ? '!' : ''}` };
}

/**
 * Where the board shows that a launch now would use up the waiting slots (#293, the old "!"):
 * - `slot`: a returning bucket would take the last free slot, `index`; the board draws a dashed drop pulsing in it.
 * - `full`: a returning bucket would find no slot at all; the board makes the whole waiting row pulse.
 * Null when no launchable bucket is risky. `forecasts` are those of the buckets that show a drop, as drawn.
 */
export type UrgentMark = { kind: 'slot'; index: number } | { kind: 'full' };

export function urgentMark(state: GameState, forecasts: readonly LeftoverForecast[]): UrgentMark | null {
  if (state.status !== 'playing') return null;
  const index = state.slots.indexOf(null);
  if (index >= 0 && freeSlots(state) === 1 && forecasts.some((f) => f.fillsLastSlot)) return { kind: 'slot', index };
  if (index < 0 && forecasts.some((f) => f.jams)) return { kind: 'full' };
  return null;
}

/**
 * How to get out of the jam a "!" warns about (#182), from the buckets the player could launch now:
 * - `empty`: one of them would not come back (no drop). Launch it first; from a waiting slot it also frees that slot.
 *   A slot is preferred to a column, then the leftmost.
 * - `extraSlot`: none is safe, but the jam panel will still offer "+1 slot" (once per attempt).
 * - `order`: none is safe and "+1 slot" is used: only another order of launches avoids the jam.
 * Null when no bucket shows a "!", so there is nothing to warn about. Same forecast as the pills, so an estimate
 * while other buckets ride the belt.
 */
export type JamEscape =
  | { kind: 'empty'; from: 'slot' | 'column'; index: number }
  | { kind: 'extraSlot' }
  | { kind: 'order' };

export function jamEscape(state: GameState): JamEscape | null {
  if (state.status !== 'playing') return null;
  const launchable: { from: 'slot' | 'column'; index: number; f: LeftoverForecast }[] = [];
  state.slots.forEach((s, index) => {
    if (s) launchable.push({ from: 'slot', index, f: forecastLeftover(state, s.color, s.ammo) });
  });
  state.queues.forEach((q, index) => {
    if (q[0]) launchable.push({ from: 'column', index, f: forecastLeftover(state, q[0].color, q[0].ammo) });
  });
  if (!launchable.some((b) => leftoverHint(b.f)?.risky)) return null;
  const safe = launchable.find((b) => !b.f.returns);
  if (safe) return { kind: 'empty', from: safe.from, index: safe.index };
  return state.extraSlotUsed ? { kind: 'order' } : { kind: 'extraSlot' };
}

/** The i18n key of the line that tells the player the way out (`escape.*`). */
export function escapeKey(e: JamEscape): 'escape.column' | 'escape.slot' | 'escape.extraSlot' | 'escape.order' {
  return e.kind === 'empty' ? (e.from === 'slot' ? 'escape.slot' : 'escape.column') : e.kind === 'extraSlot' ? 'escape.extraSlot' : 'escape.order';
}

/**
 * What a level's buckets can do on its starting board, to teach the card before it happens (#225): the forecast of every
 * bucket of every column on the untouched board. `canReturn` is true when one would come back with paint left over (the
 * drop case, and a fuller board only makes it less likely later); `canBeBlocked` when one would ride a whole lap without
 * landing a shot (the blocked-lane case, #146).
 */
export function levelCases(level: Level): { canReturn: boolean; canBeBlocked: boolean } {
  const gs = createGame(level);
  const forecasts = level.columns.flat().map((s) => forecastLeftover(gs, s.color, s.ammo));
  return { canReturn: forecasts.some((f) => f.returns), canBeBlocked: forecasts.some((f) => f.hits === 0) };
}
