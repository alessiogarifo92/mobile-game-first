import { describe, expect, it } from 'vitest';
import { DICTIONARIES, LANGUAGES } from '../src/core/i18n';
import { LEGEND, LEGEND_IDS, legendKeys, legendRows } from '../src/core/legend';
import { BROWN } from '../src/core/colors';
import { BLUE, RED, level } from './helpers';

describe('legend table (#293, #288)', () => {
  it('has exactly one row per sign, in the order of the ids', () => {
    expect(LEGEND.map((r) => r.id)).toEqual([...LEGEND_IDS]);
    expect(new Set(LEGEND_IDS).size).toBe(LEGEND_IDS.length);
  });

  it('covers every sign of direction B and every board mechanic', () => {
    for (const id of ['drop', 'urgent', 'tabs', 'belt', 'key', 'lock', 'hidden', 'stone', 'ice', 'film', 'tunnel', 'brown', 'pattern']) {
      expect(LEGEND_IDS).toContain(id);
    }
  });

  it('every row has a title and a line in Italian and in English, not left in English in Italian', () => {
    for (const language of LANGUAGES) {
      const dict = DICTIONARIES[language] as Record<string, string>;
      for (const { id } of LEGEND) {
        const { title, body } = legendKeys(id);
        expect(dict[title], `${language} ${title}`).toBeTruthy();
        expect(dict[body], `${language} ${body}`).toBeTruthy();
        // One short line: the sheet gives each row two lines at most.
        expect(dict[body]!.length, `${language} ${body}`).toBeLessThanOrEqual(80);
        expect(dict[body]).not.toContain('\n');
      }
      for (const k of ['legend.open', 'legend.title', 'legend.here']) expect(dict[k], `${language} ${k}`).toBeTruthy();
    }
    for (const { id } of LEGEND) expect(DICTIONARIES.it[legendKeys(id).body]).not.toBe(DICTIONARIES.en[legendKeys(id).body]);
  });

  it('no legend copy still talks about the old labels', () => {
    for (const language of LANGUAGES) {
      for (const { id } of LEGEND) {
        const text = (DICTIONARIES[language] as Record<string, string>)[legendKeys(id).body]!;
        expect(text).not.toMatch(/↩|\+\d|BELT|NASTRO/);
      }
    }
  });
});

describe('legendRows', () => {
  it('a plain level: only the signs of every level are marked as here, and they come first', () => {
    const l = level(['RB'], [[[RED, 1]], [[BLUE, 1]]]);
    const rows = legendRows(l);
    expect(rows).toHaveLength(LEGEND.length);
    expect(rows.filter((r) => r.here).map((r) => r.id)).toEqual(['drop', 'urgent', 'belt', 'pattern']);
    expect(rows.slice(0, 4).every((r) => r.here)).toBe(true);
    expect(rows.slice(4).some((r) => r.here)).toBe(false);
  });

  it('marks the mechanics a level uses, keeping table order inside each group', () => {
    const l = level(['RRB'], [[[RED, 2]], [[BLUE, 1]]], { overlay: ['k.l'] });
    // A column of four buckets: one waits behind the three shown.
    const deep = { ...l, columns: [[...l.columns[0]!, ...l.columns[0]!, ...l.columns[0]!, ...l.columns[0]!], l.columns[1]!] };
    const here = legendRows(deep).filter((r) => r.here).map((r) => r.id);
    expect(here).toEqual(['drop', 'urgent', 'tabs', 'belt', 'key', 'lock', 'pattern']);
  });

  it('every predicate reads its own mechanic', () => {
    const base = level(['RB'], [[[RED, 1]], [[BLUE, 1]]]);
    const with_ = (patch: Partial<typeof base>) => legendRows({ ...base, ...patch }).filter((r) => r.here).map((r) => r.id);
    expect(with_({ hidden: [true, false] })).toContain('hidden');
    expect(with_({ stone: [false, true] })).toContain('stone');
    expect(with_({ ice: [1, 0] })).toContain('ice');
    expect(with_({ film: [0, RED] })).toContain('film');
    expect(with_({ tunnels: [0] })).toContain('tunnel');
    expect(with_({ targets: [BROWN, BLUE] })).toContain('brown');
    expect(with_({})).not.toContain('brown');
  });
});
