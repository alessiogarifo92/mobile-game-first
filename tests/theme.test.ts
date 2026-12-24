import { describe, expect, it } from 'vitest';
import { BLUE, ORANGE, RED, YELLOW } from '../src/core/colors';
import { PAINT, THEME, TINT, YELLOW_DONE_SIGN, blend, contrast, luminance } from '../src/game/theme';

describe('the empty part of a tin\'s paint ring (#310)', () => {
  it.each([['red', RED], ['blue', BLUE], ['yellow', YELLOW]])('stands off %s paint at 3:1 at least', (_, color) => {
    expect(contrast(THEME.steelDark, PAINT[color]!)).toBeGreaterThanOrEqual(3);
  });
});

describe('contrast helpers', () => {
  it('match the WCAG reference values', () => {
    expect(luminance(0xffffff)).toBeCloseTo(1);
    expect(luminance(0x000000)).toBe(0);
    expect(contrast(0x000000, 0xffffff)).toBeCloseTo(21);
    expect(contrast(0xffffff, 0x000000)).toBeCloseTo(21);
    expect(contrast(0x777777, 0x777777)).toBe(1);
  });

  it('blend lays a colour over another at an opacity', () => {
    expect(blend(0xffffff, 0x000000, 1)).toBe(0xffffff);
    expect(blend(0xffffff, 0x000000, 0)).toBe(0x000000);
    expect(blend(0xff0000, 0x0000ff, 0.5)).toBe(0x800080);
  });
});

describe('board tokens stay legible (#176, P5)', () => {
  // The ice cover is THEME.ice at 60 % over an empty pixel (ui.drawIce, ICE_ALPHA).
  const cover = blend(THEME.ice, THEME.emptyPixel, 0.6);

  it('the old white cracks on ice were the problem: barely above 1:1', () => {
    expect(contrast(THEME.white, cover)).toBeLessThan(1.5);
  });

  it('ice rim and cracks reach 4:1 on the cover and 3:1 on the paper and on an empty pixel', () => {
    expect(contrast(THEME.iceDark, cover)).toBeGreaterThanOrEqual(4);
    expect(contrast(THEME.iceDark, THEME.paper)).toBeGreaterThanOrEqual(3);
    expect(contrast(THEME.iceDark, THEME.emptyPixel)).toBeGreaterThanOrEqual(3);
  });

  it('the stone keeps its outline: the dark bevel is at least 3:1 on the paper and on an empty pixel', () => {
    expect(contrast(THEME.stoneDark, THEME.paper)).toBeGreaterThanOrEqual(3);
    expect(contrast(THEME.stoneDark, THEME.emptyPixel)).toBeGreaterThanOrEqual(3);
  });
});

describe('tints of the pixels to paint (#308)', () => {
  it('every paint has one, clearly lighter than the finished colour', () => {
    expect(Object.keys(TINT)).toEqual(Object.keys(PAINT));
    for (const c of Object.keys(PAINT)) expect(luminance(TINT[+c]!)).toBeGreaterThan(luminance(PAINT[+c]!) * 1.25);
  });

  it('signs over a pixel still read on every tint: ink and ice rim at least 3:1', () => {
    for (const tint of Object.values(TINT)) {
      expect(contrast(THEME.ink, tint)).toBeGreaterThanOrEqual(3);
      expect(contrast(THEME.iceDark, blend(THEME.ice, tint, 0.6))).toBeGreaterThanOrEqual(3);
      for (const film of [RED, YELLOW, BLUE]) expect(contrast(THEME.ink, blend(PAINT[film]!, tint, 0.55))).toBeGreaterThanOrEqual(3);
    }
  });

  it('a finished yellow is told from a finished orange by its triangle, not by colour alone', () => {
    expect(contrast(PAINT[YELLOW]!, PAINT[ORANGE]!)).toBeLessThan(3); // the reason for the sign
    expect(contrast(YELLOW_DONE_SIGN, PAINT[YELLOW]!)).toBeGreaterThan(1.35);
  });
});

describe('"N cells left" label (#313)', () => {
  it('keeps its white text readable: 4.5:1 or more', () => {
    expect(contrast(THEME.white, THEME.alertLabel)).toBeGreaterThanOrEqual(4.5);
  });
});
