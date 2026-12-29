import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHARE_LABEL, SHARE_URL, copyLink, isDismissal, shareOrCopy } from '../src/core/share';

const native = vi.hoisted(() => ({ share: vi.fn() }));
vi.mock('@capacitor/share', () => ({ Share: native }));

const payload = { title: 'T', text: 'x', url: SHARE_URL };
const named = (name: string, message = '') => Object.assign(new Error(message), { name });
const ok = () => vi.fn(async () => undefined);
const refused = () => vi.fn(async () => { throw new Error('refused'); });

describe('sharing the game (#324)', () => {
  it('always shares the public page, with nothing about the player in the address', () => {
    expect(SHARE_URL).toBe('https://alessiogarifo92.github.io/mobile-game-first/');
    expect(new URL(SHARE_URL).search + new URL(SHARE_URL).hash).toBe('');
    expect(SHARE_LABEL).toBe('alessiogarifo92.github.io/mobile-game-first');
  });

  it('opens the share sheet and copies nothing when it works', async () => {
    const sheet = ok(), copy = ok();
    expect(await shareOrCopy(payload, sheet, copy)).toBe('shared');
    expect(sheet).toHaveBeenCalledWith(payload);
    expect(copy).not.toHaveBeenCalled();
  });

  it.each([
    ['a closed sheet (browser)', named('AbortError')],
    ['a sheet already open (browser)', named('InvalidStateError')],
    ['a closed sheet (Android)', new Error('Share canceled')],
    ['a sheet already open (Android)', new Error("Can't share while sharing is in progress")],
  ])('says nothing and copies nothing after %s', async (_, error) => {
    const copy = ok();
    expect(await shareOrCopy(payload, async () => { throw error; }, copy)).toBe('dismissed');
    expect(copy).not.toHaveBeenCalled();
  });

  it('copies the link when there is no sheet, or when it fails', async () => {
    for (const sheet of [null, refused(), vi.fn(async () => { throw named('NotAllowedError'); })]) {
      const copy = ok();
      expect(await shareOrCopy(payload, sheet, copy)).toBe('copied');
      expect(copy).toHaveBeenCalledWith(SHARE_URL);
    }
  });

  it('says it failed when the copy fails too', async () => {
    expect(await shareOrCopy(payload, null, refused())).toBe('failed');
    expect(await copyLink(SHARE_URL, refused())).toBe('failed');
    expect(await copyLink(SHARE_URL, ok())).toBe('copied');
  });

  it('takes nothing but a dismissal for one', () => {
    for (const e of [null, undefined, 'AbortError', 3, {}, named('TypeError'), { message: 5 }]) expect(isDismissal(e)).toBe(false);
  });
});

describe('what the phone offers (#324)', async () => {
  const { copyInto, shareSheet } = await import('../src/game/share');
  afterEach(() => {
    vi.unstubAllGlobals();
    native.share.mockReset();
  });

  it("uses Android's sheet in the app, even where the page has its own", async () => {
    native.share.mockResolvedValue({});
    const nav = { share: ok(), canShare: () => true };
    await shareSheet(true, nav)!(payload);
    expect(native.share).toHaveBeenCalledWith(expect.objectContaining({ ...payload, dialogTitle: 'Share Mix & Splash' }));
    expect(nav.share).not.toHaveBeenCalled();
  });

  it("uses the browser's sheet on the web", async () => {
    const nav = { share: ok(), canShare: vi.fn(() => true) };
    await shareSheet(false, nav)!(payload);
    expect(nav.share).toHaveBeenCalledWith(payload);
    expect(shareSheet(false, { share: ok() } as unknown as Navigator)).not.toBeNull();
  });

  it('has no sheet where the browser has none or refuses a link', () => {
    expect(shareSheet(false, {} as Navigator)).toBeNull();
    expect(shareSheet(false, { share: ok(), canShare: () => false })).toBeNull();
  });

  const page = (copied: boolean) => {
    const field = { style: {}, select: vi.fn(), remove: vi.fn(), value: '', readOnly: false };
    const execCommand = vi.fn(() => copied);
    vi.stubGlobal('document', { createElement: () => field, execCommand, activeElement: null });
    return { field, execCommand, host: { append: vi.fn() } as unknown as HTMLElement };
  };

  it('copies with the Clipboard API', async () => {
    const { host, execCommand } = page(true);
    const writeText = ok();
    await copyInto(host, { clipboard: { writeText } as unknown as Clipboard })(SHARE_URL);
    expect(writeText).toHaveBeenCalledWith(SHARE_URL);
    expect(execCommand).not.toHaveBeenCalled();
  });

  it('copies the old way when the Clipboard API is missing or refuses, and leaves nothing behind', async () => {
    for (const nav of [{}, { clipboard: { writeText: refused() } as unknown as Clipboard }]) {
      const { host, field, execCommand } = page(true);
      await copyInto(host, nav)(SHARE_URL);
      expect(field.value).toBe(SHARE_URL);
      expect(execCommand).toHaveBeenCalledWith('copy');
      expect(field.remove).toHaveBeenCalled();
    }
  });

  it('rejects when neither way copies', async () => {
    const { host, field } = page(false);
    await expect(copyInto(host, {})(SHARE_URL)).rejects.toThrow();
    expect(field.remove).toHaveBeenCalled();
  });
});

describe('the card after a win, on this device (#324)', async () => {
  const share = await import('../src/game/share');
  const store = () => {
    const data = new Map<string, string>();
    vi.stubGlobal('window', { localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } });
    return data;
  };
  afterEach(() => vi.unstubAllGlobals());
  const win = (n: number) => { for (let i = 0; i < n; i++) share.countWin(true); };

  it('shows once after three new paintings', () => {
    store();
    win(2);
    expect(share.takeCard()).toBe(false);
    win(1);
    expect(share.takeCard()).toBe(true);
    expect(share.takeCard()).toBe(false);
  });

  it.each([
    ['sharing', () => share.shareGame(async () => undefined, ok())],
    ['copying the link', () => share.copyGameLink(ok())],
    ['sharing where only a copy is possible', () => share.shareGame(null, ok())],
  ])('never shows again after %s', async (_, answer) => {
    store();
    await answer();
    expect(share.cardAnswered()).toBe(true);
    win(50);
    expect(share.takeCard()).toBe(false);
  });

  it('a dismissed sheet or a failed copy is not an answer', async () => {
    store();
    await share.shareGame(async () => { throw named('AbortError'); }, ok());
    await share.shareGame(null, refused());
    await share.copyGameLink(refused());
    expect(share.cardAnswered()).toBe(false);
  });

  it('never shows, and never throws, without storage', () => {
    vi.stubGlobal('window', { get localStorage(): Storage { throw new Error('blocked'); } });
    win(5);
    share.cardClosed();
    expect(share.takeCard()).toBe(false);
  });
});
