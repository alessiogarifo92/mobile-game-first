import fredokaUrl from './fonts/fredoka-latin-600-normal.woff2?url';
import nunitoUrl from './fonts/nunito-latin-700-normal.woff2?url';

/**
 * The two fonts of the game (#308), shipped with it so it looks the same offline and on every phone. Both are under the
 * SIL Open Font License 1.1, whose text ships in public/licenses/. Only the Latin subset: it covers Italian and English;
 * signs such as ● ▲ ■ → come from the system, as before.
 */
export const FONTS = [
  { family: 'Fredoka', weight: '600', url: fredokaUrl },
  { family: 'Nunito', weight: '700', url: nunitoUrl },
] as const;

/** How long the game waits for its fonts before starting with the system one. */
export const FONT_WAIT_MS = 3000;

type Font = (typeof FONTS)[number];

async function loadFace({ family, weight, url }: Font): Promise<void> {
  const face = new FontFace(family, `url("${url}")`, { weight });
  document.fonts.add(await face.load());
}

/**
 * Loads both fonts; the game is created only after this, because a canvas text keeps the font it was first drawn with.
 * Never rejects and never hangs: a font that fails or takes too long leaves the system font in its place. Resolves to
 * whether both are ready.
 */
export function loadFonts(load: (font: Font) => Promise<void> = loadFace, waitMs: number = FONT_WAIT_MS): Promise<boolean> {
  const all = Promise.allSettled(FONTS.map(async (font) => load(font))).then((done) => done.every((r) => r.status === 'fulfilled'));
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), waitMs);
  });
  return Promise.race([all, late]).finally(() => clearTimeout(timer));
}
