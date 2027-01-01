import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { copyLink, shareOrCopy, SHARE_URL, type CopyText, type ShareOutcome, type SharePayload, type ShareSheet } from '../core/share';
import { afterClosed, afterShared, afterShown, afterWin, parsePrompt, promptDue, type SharePromptState } from '../core/sharePrompt';
import { t } from './store';

/** Kept apart from the progress save: it is about this device, not part of a backup code. */
const KEY = 'mix-and-splash/share/v1';

const payload = (): SharePayload => ({ title: 'Mix & Splash', text: t('share.message'), url: SHARE_URL });

/** The share sheet of the phone: Android's through Capacitor (its WebView has none), the browser's elsewhere; null without one. */
export function shareSheet(
  native: boolean = Capacitor.isNativePlatform(), nav: Pick<Navigator, 'share' | 'canShare'> = navigator,
): ShareSheet | null {
  if (native) return (p) => Share.share({ ...p, dialogTitle: t('share.row') });
  if (typeof nav.share !== 'function') return null;
  if (typeof nav.canShare === 'function' && !nav.canShare(payload())) return null;
  return (p) => nav.share(p);
}

/** Copies with the Clipboard API or, where it is missing or refused, the old way, with a field put inside `host`. */
export function copyInto(host: HTMLElement, nav: Partial<Pick<Navigator, 'clipboard'>> = navigator): CopyText {
  return async (text) => {
    try {
      if (!nav.clipboard) throw new Error('no Clipboard API');
      await nav.clipboard.writeText(text);
    } catch {
      const field = document.createElement('textarea');
      field.value = text;
      field.readOnly = true;
      Object.assign(field.style, { position: 'fixed', opacity: '0', fontSize: '16px' });
      const focused = document.activeElement as HTMLElement | null;
      host.append(field);
      field.select();
      const done = document.execCommand('copy');
      field.remove();
      focused?.focus?.({ preventScroll: true });
      if (!done) throw new Error('copy refused');
    }
  };
}

function remember<T extends ShareOutcome>(outcome: T): T {
  if (outcome === 'shared' || outcome === 'copied') change(afterShared);
  return outcome;
}

export const shareGame = async (sheet: ShareSheet | null, copy: CopyText): Promise<ShareOutcome> => remember(await shareOrCopy(payload(), sheet, copy));
export const copyGameLink = async (copy: CopyText): Promise<'copied' | 'failed'> => remember(await copyLink(SHARE_URL, copy));

// ---------- the card on the map ----------

function read(): SharePromptState {
  try {
    return parsePrompt(window.localStorage.getItem(KEY));
  } catch {
    return parsePrompt(null);
  }
}

function change(step: (s: SharePromptState) => SharePromptState): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(step(read())));
  } catch {
    // No storage: the count never grows, so the card never shows.
  }
}

export const countWin = (firstTime: boolean): void => change((s) => afterWin(s, firstTime));
export const cardClosed = (): void => change(afterClosed);
export const cardAnswered = (): boolean => read().shared;

/** Whether the map opening now shows the card; saying yes counts as showing it. */
export function takeCard(): boolean {
  if (!promptDue(read())) return false;
  change(afterShown);
  return true;
}
