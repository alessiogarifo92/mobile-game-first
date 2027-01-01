import { describe, expect, it } from 'vitest';
import {
  FIRST_AFTER, MAX_CLOSED, MAX_SHOWN, NEW_PROMPT, NEXT_AFTER, afterClosed, afterShared, afterShown, afterWin, parsePrompt, promptDue, type SharePromptState,
} from '../src/core/sharePrompt';

const wins = (s: SharePromptState, n: number) => Array.from({ length: n }).reduce<SharePromptState>((x) => afterWin(x, true), s);

describe('when the share card shows (#324)', () => {
  it('first after three new paintings, not before', () => {
    expect(promptDue(NEW_PROMPT)).toBe(false);
    expect(promptDue(wins(NEW_PROMPT, FIRST_AFTER - 1))).toBe(false);
    expect(promptDue(wins(NEW_PROMPT, FIRST_AFTER))).toBe(true);
  });

  it('then only after ten more', () => {
    const shown = afterShown(wins(NEW_PROMPT, 7));
    expect(promptDue(shown)).toBe(false);
    expect(promptDue(wins(shown, NEXT_AFTER - 1))).toBe(false);
    expect(promptDue(wins(shown, NEXT_AFTER))).toBe(true);
  });

  it('painting a picture again does not count', () => {
    expect(afterWin(NEW_PROMPT, false)).toEqual(NEW_PROMPT);
  });

  it('never again once shared, closed twice or shown five times', () => {
    expect(promptDue(wins(afterShared(NEW_PROMPT), 100))).toBe(false);
    let s: SharePromptState = NEW_PROMPT;
    for (let i = 0; i < MAX_CLOSED; i++) {
      s = wins(s, NEXT_AFTER);
      expect(promptDue(s)).toBe(true);
      s = afterClosed(afterShown(s));
    }
    expect(promptDue(wins(s, 100))).toBe(false);
    s = NEW_PROMPT;
    for (let i = 0; i < MAX_SHOWN; i++) {
      s = wins(s, NEXT_AFTER);
      expect(promptDue(s)).toBe(true);
      s = afterShown(s);
    }
    expect(promptDue(wins(s, 100))).toBe(false);
  });

  it('reads back what was saved; a broken save starts over', () => {
    const s = afterClosed(afterShown(wins(NEW_PROMPT, 4)));
    expect(parsePrompt(JSON.stringify(s))).toEqual(s);
    expect(parsePrompt(JSON.stringify(afterShared(s))).shared).toBe(true);
    for (const raw of [null, undefined, '', '{', 'null', '3', '[]', '{"wins":-1,"shown":1.5,"closed":"2","shared":"yes"}']) expect(parsePrompt(raw)).toEqual(NEW_PROMPT);
  });
});
