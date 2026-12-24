import { readFileSync, statSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FONTS, loadFonts } from '../src/game/fonts';
import { THEME, fontRole } from '../src/game/theme';

afterEach(() => vi.useRealTimers());

describe('loadFonts (#308)', () => {
  it('is ready once every font is in', async () => {
    const asked: string[] = [];
    await expect(loadFonts(async (f) => void asked.push(`${f.weight} ${f.family}`))).resolves.toBe(true);
    expect(asked).toEqual(['600 Fredoka', '700 Nunito']);
  });

  it('a font that fails does not stop the game', async () => {
    await expect(loadFonts(async (f) => {
      if (f.family === 'Nunito') throw new Error('network');
    })).resolves.toBe(false);
  });

  it('a browser without the font API does not stop the game either', async () => {
    await expect(loadFonts(() => {
      throw new ReferenceError('FontFace is not defined');
    })).resolves.toBe(false);
  });

  it('a font that never answers is given up on after the wait', async () => {
    vi.useFakeTimers();
    const done = vi.fn();
    void loadFonts(() => new Promise(() => undefined), 3000).then(done);
    await vi.advanceTimersByTimeAsync(2999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledWith(false);
  });
});

describe('the bundled fonts', () => {
  it('are the families and weights the theme asks for', () => {
    expect(FONTS.map((f) => f.family)).toEqual([THEME.font.head.family.split(',')[0], THEME.font.body.family.split(',')[0]]);
    expect(FONTS.map((f) => f.weight)).toEqual([THEME.font.head.weight, THEME.font.body.weight]);
  });

  it('ship with their licence, and stay small', () => {
    for (const name of ['fredoka', 'nunito']) expect(readFileSync(`public/licenses/${name}-OFL.txt`, 'utf8')).toContain('SIL OPEN FONT LICENSE Version 1.1');
    for (const file of ['fredoka-latin-600-normal', 'nunito-latin-700-normal']) expect(statSync(`src/game/fonts/${file}.woff2`).size).toBeLessThan(40_000);
  });
});

describe('fontRole', () => {
  it('titles, buttons, numbers and signs use the heading font', () => {
    expect(fontRole('Capolavoro!', THEME.type.xl)).toBe('head');
    expect(fontRole('14', THEME.type.xs)).toBe('head');
    expect(fontRole('✕', THEME.type.sm)).toBe('head');
    expect(fontRole('', THEME.type.xs)).toBe('head');
  });

  it('small labels and running text use the body font, accents included', () => {
    expect(fontRole('Livello 3', THEME.type.sm)).toBe('body');
    expect(fontRole('È così', THEME.type.xs)).toBe('body');
    expect(fontRole('Testo grande', THEME.type.lg, false)).toBe('body');
    expect(fontRole('3', THEME.type.xs, false)).toBe('body');
  });
});
