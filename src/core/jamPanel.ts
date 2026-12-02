/**
 * Where the jam panel puts each line and button (#93, #73, #299), as offsets from the panel's top. Shared by the scene
 * and its published state, so tests tap what is drawn.
 *
 * #299: the note under the picture is one line while "+1 slot" is still offered and three once it has been used, and
 * on a hard level the line of comfort (#73) may wrap to two or more lines. Both used to sit at fixed offsets made for a
 * one-line note, so after "+1 slot" the comfort line was drawn on top of the note. Now the texts are stacked by their
 * measured heights: whatever their line count (and language), each one starts below the one before it, and the buttons
 * start below the last text.
 */

/** Side of the picture of what was left (#93). */
export const JAM_CANVAS = 150;

/** Heights of the panel's buttons, so the layout and the scene agree on them. */
export const JAM_BUTTON = { continue: 88, hint: 80, retry: 80 } as const;

/** Gap between the picture and the note. */
const NOTE_GAP = 20;
/** Gap between the note and the comfort line. */
const TEXT_GAP = 12;
/** Gap between the last text and the first button. */
const BUTTON_GAP = 24;
/** From one button's centre to the next one's (unchanged since #93). */
const AFTER_CONTINUE = 100;
const AFTER_HINT = 96;
/** From the retry button's centre to the panel's bottom edge. */
const BOTTOM = 70;

export interface JamPanelInput {
  /** The near-miss line ("So close!") shows. */
  nearMiss: boolean;
  /** Measured height of the note under the picture ("+1 slot works once…" or "You already used…"). */
  noteHeight: number;
  /** Measured height of the comfort line, or null when it is not shown. */
  comfortHeight: number | null;
  /** "+1 slot and continue" is offered (not yet used in this attempt). */
  continueOffered: boolean;
  /** The free hint button is offered (after three defeats in a row). */
  hintOffered: boolean;
}

export interface JamPanelLayout {
  height: number;
  /** Centre of the near-miss line, or null. */
  near: number | null;
  /** Top of the picture. */
  canvas: number;
  /** Centre of the note. */
  note: number;
  /** Centre of the comfort line, or null. */
  comfort: number | null;
  /** Centres of the buttons; null when not offered. */
  continue: number | null;
  hint: number | null;
  retry: number;
}

/** A measured height, never negative nor NaN (a text not yet laid out measures 0). */
const size = (h: number): number => (Number.isFinite(h) && h > 0 ? h : 0);

export function jamPanelLayout(input: JamPanelInput): JamPanelLayout {
  const near = input.nearMiss ? 238 : null;
  const canvas = near === null ? 252 : 278;
  const noteTop = canvas + JAM_CANVAS + NOTE_GAP;
  const noteHeight = size(input.noteHeight);
  const note = noteTop + noteHeight / 2;
  let bottom = noteTop + noteHeight;
  let comfort: number | null = null;
  if (input.comfortHeight !== null) {
    const h = size(input.comfortHeight);
    const top = bottom + TEXT_GAP;
    comfort = top + h / 2;
    bottom = top + h;
  }
  const first = input.continueOffered ? JAM_BUTTON.continue : input.hintOffered ? JAM_BUTTON.hint : JAM_BUTTON.retry;
  let y = bottom + BUTTON_GAP + first / 2;
  const cont = input.continueOffered ? y : null;
  if (cont !== null) y += AFTER_CONTINUE;
  const hint = input.hintOffered ? y : null;
  if (hint !== null) y += AFTER_HINT;
  return { height: y + BOTTOM, near, canvas, note, comfort, continue: cont, hint, retry: y };
}

/** The panel's top on a screen `screenHeight` logical units tall: centred, like every panel. */
export function jamPanelTop(layout: JamPanelLayout, screenHeight: number): number {
  return (screenHeight - layout.height) / 2;
}
