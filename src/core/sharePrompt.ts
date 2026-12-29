/**
 * When the map offers to share the game after a win (#324). Seldom, and never again once the player has answered: by
 * sharing from anywhere, or by closing the card twice.
 */
export interface SharePromptState {
  /** Paintings finished for the first time since the card was last shown (or since the start). */
  wins: number;
  shown: number;
  closed: number;
  /** The game was shared, or its link copied, from any screen. */
  shared: boolean;
}

/** New paintings before the first card, and between two cards. */
export const FIRST_AFTER = 3;
export const NEXT_AFTER = 10;
export const MAX_CLOSED = 2;
export const MAX_SHOWN = 5;

export const NEW_PROMPT: Readonly<SharePromptState> = { wins: 0, shown: 0, closed: 0, shared: false };

/** Whether the map shows the card the next time it opens. */
export function promptDue({ wins, shown, closed, shared }: SharePromptState): boolean {
  if (shared || closed >= MAX_CLOSED || shown >= MAX_SHOWN) return false;
  return wins >= (shown === 0 ? FIRST_AFTER : NEXT_AFTER);
}

/** A won level; painting one again does not count. */
export function afterWin(s: SharePromptState, firstTime: boolean): SharePromptState {
  return firstTime ? { ...s, wins: s.wins + 1 } : s;
}

export const afterShown = (s: SharePromptState): SharePromptState => ({ ...s, wins: 0, shown: s.shown + 1 });
export const afterClosed = (s: SharePromptState): SharePromptState => ({ ...s, closed: s.closed + 1 });
export const afterShared = (s: SharePromptState): SharePromptState => ({ ...s, shared: true });

/** Reads what was saved; anything missing or broken counts as new. */
export function parsePrompt(raw: string | null | undefined): SharePromptState {
  let r: Partial<Record<keyof SharePromptState, unknown>> | null = null;
  try {
    r = JSON.parse(raw ?? 'null');
  } catch {
    // broken save: start over
  }
  if (typeof r !== 'object' || r === null) return { ...NEW_PROMPT };
  const count = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0);
  return { wins: count(r.wins), shown: count(r.shown), closed: count(r.closed), shared: r.shared === true };
}
