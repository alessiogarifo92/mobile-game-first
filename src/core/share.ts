/** Sharing the game (#324): what is shared and what came of it. Pure: the phone's share sheet and clipboard are passed in. */

/** The one address the game is shared with, from the web and from the app. It carries nothing about the player. */
export const SHARE_URL = 'https://alessiogarifo92.github.io/mobile-game-first/';

/** The address as people read it. */
export const SHARE_LABEL = SHARE_URL.replace(/^https:\/\/|\/$/g, '');

export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

/** Opens a share sheet; resolves once something was shared, rejects when it was closed or could not open. */
export type ShareSheet = (payload: SharePayload) => Promise<unknown>;
/** Puts a text on the clipboard; rejects when it cannot. */
export type CopyText = (text: string) => Promise<void>;

/** `dismissed`: the player closed the sheet, or it was already open; nothing to say about it. */
export type ShareOutcome = 'shared' | 'copied' | 'dismissed' | 'failed';

/**
 * Whether a share sheet ended because the player closed it, or one was already open. Browsers reject with AbortError and
 * InvalidStateError, Capacitor's Android plugin with "Share canceled" and "Can't share while sharing is in progress".
 */
export function isDismissal(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  return name === 'AbortError' || name === 'InvalidStateError' || /cancell?ed|in progress/i.test(String(message ?? ''));
}

export async function copyLink(url: string, copy: CopyText): Promise<'copied' | 'failed'> {
  try {
    await copy(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** Opens the share sheet; without one, or when it does not work, copies the link instead. Never rejects. */
export async function shareOrCopy(payload: SharePayload, sheet: ShareSheet | null, copy: CopyText): Promise<ShareOutcome> {
  if (sheet) {
    try {
      await sheet(payload);
      return 'shared';
    } catch (error) {
      if (isDismissal(error)) return 'dismissed';
    }
  }
  return copyLink(payload.url, copy);
}
