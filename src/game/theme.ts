import { BLUE, BROWN, GREEN, ORANGE, PURPLE, RED, YELLOW } from '../core/colors';
import { cubicBezier } from '../core/motion';

/** Design tokens of the "Gallery" direction (docs/design/README.md, #307). The only source of style. */
export const THEME = {
  bg: 0xfff6e9,
  bgCss: '#FFF6E9',
  /** Gallery wall (#308), behind the picture. */
  wall: 0xefe3d0,
  /** Shadow of a painting on the wall (its frame too, #310), of the wall on the table (#312). */
  wallShadow: 0xa8987b,
  /** Back of a canvas turned to the wall: a level not painted yet (#312). */
  canvasBack: 0xece4d6,
  /** Legs and shelf of the easel (#312). */
  wood: 0x8e857a,
  /** Lit front edge of the table (#310, #312), whose top is `belt`. */
  tableEdge: 0xf0e9dd,
  /** Secondary text on the table: 6:1 on `belt`, where `subCss` only reaches 3.6:1. */
  tableCss: '#4D4A5E',
  /** The paper tray of the waiting slots and its empty places (#310). */
  tray: 0xf4eee4,
  trayWell: 0xe3d8c5,
  paper: 0xfffdf8,
  emptyPixel: 0xf1e7d8,
  belt: 0xd9cbb4,
  beltDark: 0xc4b498,
  /** Hidden-pixel cover: dark enough for a white "?" to reach 4.5:1 contrast. */
  hidden: 0x756a55,
  /** The same brown for the "?" on a covered tin's label (#309). */
  hiddenCss: '#756A55',
  ink: 0x2b2d42,
  inkCss: '#2B2D42',
  subCss: '#66637A',
  paperCss: '#FFFDF8',
  /** The same grey as a number, for shapes: the rim of the queue tabs (#288). */
  subColor: 0x66637a,
  white: 0xffffff,
  ice: 0xcfe8f7,
  /** Ice rim and cracks (#176): white cracks on the pale cover read at 1.26:1; this blue reaches 4.2:1 on it. */
  iceDark: 0x356f9c,
  /** The same blue for the number on the ice counter (#150): 5.4:1 on its white disc. */
  iceDarkCss: '#356F9C',
  /** Stone block (#95): cool grey, apart from the warm hidden cover; bevel and speckles carry it without colour. */
  stone: 0xa3a6ad,
  stoneDark: 0x5f626b,
  /** Tin steel (#308): the body of the paint cans. */
  steel: 0xe9ebee,
  /**
   * Inside of a tin (#309): the wall under the rim, and the empty part of the ring, where the paint has run out. That one is
   * dark so the paint left stands off it (#310): blue 3.7:1, red 3.1:1, yellow 7.3:1.
   */
  steelMid: 0xb9bdc5,
  steelDark: 0x2f323b,
  /** The same wall and reflection on a covered tin, warm like its lid (`hidden`). */
  lidMid: 0x8e8574,
  lidLight: 0xbab5aa,
  /** Shadow of a tin on the table (#309). */
  tinShadow: 0x8f7f63,
  /** Warning red (the red paint): the last free waiting slot pulses in it before a jam (#293). */
  alert: 0xe63946,
  /** The red of the "N cells left" label (#313): darker than `alert`, so its white text reads at 4.5:1 or more. */
  alertLabel: 0xd92b39,
  /** Reward gold: the 'gold' skin, finished-universe skins. */
  gold: 0xffd166,
  /** Bundled fonts (src/game/fonts.ts, #308): `head` for titles, numbers and buttons, `body` for everything else. */
  font: {
    head: { family: 'Fredoka, "Nunito", system-ui, sans-serif', weight: '600' },
    body: { family: 'Nunito, system-ui, sans-serif', weight: '700' },
  },
  type: { xs: 24, sm: 28, md: 36, lg: 48, xl: 64 },
  space: { xs: 8, sm: 16, md: 24, lg: 32, xl: 48 },
  /** `cell`: the pixels of the picture; `chip`: boxes that hold a small picture or a number. */
  radius: { cell: 2, chip: 12, jar: 14, panel: 24 },
  /**
   * What moves, for how long (ms) and on which curve (#313, the approved motion table in docs/design/README.md). With
   * reduced motion only the loop of the tins stays, and every other change is a fade of `reducedMs` or a cut.
   */
  motion: {
    ease: {
      /** Soft out: things that answer a tap or arrive. */
      out: cubicBezier(0.23, 1, 0.32, 1),
      /** Soft in and out: things that travel or turn over. */
      inOut: cubicBezier(0.77, 0, 0.175, 1),
      /** The panel that rises from the bottom edge. */
      drawer: cubicBezier(0.32, 0.72, 0, 1),
    },
    press: { ms: 120, scale: 0.96 },
    /** Table to frame, and back to the tray. */
    slideMs: 220,
    /** One cell of the frame: also the step of the game. */
    loopMs: 85,
    /** The drop's way to its cell, then the blot spreading on it. */
    splatMs: 110,
    ringMs: 120,
    lidMs: 280,
    /** The red border of the last free slot; `low` is how far each pulse dims. */
    urgent: { times: 2, ms: 300, low: 0.35 },
    jamMs: 260,
    lampMs: 400,
    cardMs: 240,
    /** The pointers (guide, hint, first launch) nod this many times, then rest: nothing moves for ever. */
    pointer: { times: 3 },
    /** The dashes from a key to its padlocks walk this long, then rest. */
    marchMs: 3000,
    reducedMs: 150,
  },
} as const;

export const PAINT: Record<number, number> = {
  [RED]: 0xe63946,
  [YELLOW]: 0xffb703,
  [BLUE]: 0x3a86ff,
  [ORANGE]: 0xfb8500,
  [GREEN]: 0x43aa8b,
  [PURPLE]: 0x8e5bd9,
  /** Warm gouache brown (#94): much darker than orange and warmer than purple, so the three never blur together. */
  [BROWN]: 0x8b5a3c,
};

/**
 * A pixel still to paint (#308): a light tint of its final colour, so the subject reads before it is finished. The mixed
 * colours are tinted more, to stand apart from the primaries.
 */
export const TINT: Record<number, number> = {
  [RED]: 0xfad6d4,
  [YELLOW]: 0xffeec2,
  [BLUE]: 0xd6e4f9,
  [ORANGE]: 0xfed29f,
  [GREEN]: 0xb9dfd1,
  [PURPLE]: 0xd6c3ed,
  [BROWN]: 0xd5c2b4,
};

/** The triangle a finished yellow pixel keeps (#308): a yellow is never taken for a finished orange. */
export const YELLOW_DONE_SIGN = 0xffe49f;

/** Reflection on the paint ring of a tin (#309): a light tint of the paint. */
export const PAINT_GLOSS: Record<number, number> = { [RED]: 0xf4a6ac, [YELLOW]: 0xffdf8e, [BLUE]: 0xa6c9ff };

/** Colour-blind support: every primary also has a shape. */
export const SYMBOL: Record<number, string> = { [RED]: '●', [YELLOW]: '▲', [BLUE]: '■' };

/** WCAG relative luminance of a 0xRRGGBB colour. */
export function luminance(color: number): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [16, 8, 0].map((s) => lin(((color >> s) & 255) / 255)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two 0xRRGGBB colours (1 to 21). */
export function contrast(a: number, b: number): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** `top` laid at `alpha` over `under`, as the canvas blends it. */
export function blend(top: number, under: number, alpha: number): number {
  return [16, 8, 0].reduce((acc, s) => acc | (Math.round(((top >> s) & 255) * alpha + ((under >> s) & 255) * (1 - alpha)) << s), 0);
}

export function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/**
 * Colour pairs [main, accent] of the universe skins (#92): the universe's own colours (earned by finishing it) and the
 * ten stage variants. A variant only swaps the palette; every colour is a token above.
 */
export const SKIN_COLORS: { own: readonly [number, number]; variants: readonly (readonly [number, number])[] } = {
  own: [THEME.gold, THEME.ink],
  variants: [
    [THEME.white, THEME.gold],
    [PAINT[RED]!, THEME.white],
    [PAINT[YELLOW]!, THEME.ink],
    [PAINT[BLUE]!, THEME.white],
    [PAINT[ORANGE]!, THEME.white],
    [PAINT[GREEN]!, THEME.white],
    [PAINT[PURPLE]!, THEME.white],
    [THEME.ink, THEME.gold],
    [THEME.gold, PAINT[RED]!],
    [THEME.ice, PAINT[BLUE]!],
  ],
};

/** Mural cell codes (core/mural.ts) to colours: the six paints, white and ink. */
export const MURAL_PAINT: Record<string, number> = {
  R: PAINT[RED]!, Y: PAINT[YELLOW]!, B: PAINT[BLUE]!, O: PAINT[ORANGE]!, G: PAINT[GREEN]!, P: PAINT[PURPLE]!, W: THEME.white, K: THEME.ink,
};

/**
 * Which bundled font a text uses (#308): titles, buttons and bare numbers or signs in the heading font, everything else
 * in the body font. `emphasis` false is running text, whatever its size.
 */
export function fontRole(text: string, size: number, emphasis = true): 'head' | 'body' {
  return emphasis && (size >= THEME.type.md || !/\p{L}/u.test(text)) ? 'head' : 'body';
}
