import { VIEW } from './layout';

/**
 * Tallest game: 720 x 1700 is about 9:21. Taller screens get side bars instead of a stretched layout, so controls
 * never end up far from the content and a measurement error cannot push them off the visible area.
 */
export const MAX_SCREEN_HEIGHT = 1700;

/**
 * Logical height of the game for a window of the given size: 720 wide, as tall as the window's aspect ratio asks,
 * never below the 1280 the content is designed for. Shorter screens (tablets) are fitted by scaling, not squeezed.
 */
export function screenHeight(windowWidth: number, windowHeight: number): number {
  const aspect = windowHeight / Math.max(1, windowWidth);
  return Math.round(Math.min(MAX_SCREEN_HEIGHT, Math.max(VIEW.height, VIEW.width * aspect)));
}

/**
 * Most canvas pixels per logical unit (#308): 1440 pixels across. Above it nobody sees the difference, and every frame
 * costs more to fill.
 */
export const MAX_DENSITY = 2;

/**
 * Canvas pixels for a window of the given CSS size: as many as the screen really has under the game (`pixelRatio` device
 * pixels per CSS pixel), so shapes and text are drawn sharp instead of being stretched. Never fewer than one per logical
 * unit, never more than `MAX_DENSITY`. The ratio width / 720 is the density each scene's camera zooms by.
 */
export function canvasSize(windowWidth: number, windowHeight: number, pixelRatio: number): { width: number; height: number } {
  const logicalHeight = screenHeight(windowWidth, windowHeight);
  // The game is fitted into the window: on a tablet the height decides how wide it is shown.
  const shownWidth = Math.min(windowWidth, (windowHeight * VIEW.width) / logicalHeight);
  const ratio = Number.isFinite(pixelRatio) && pixelRatio > 0 ? pixelRatio : 1;
  const width = Math.min(VIEW.width * MAX_DENSITY, Math.max(VIEW.width, Math.round(shownWidth * ratio)));
  return { width, height: Math.round((logicalHeight * width) / VIEW.width) };
}

/** Logical height of the game drawn on a canvas of the given size: the inverse of `canvasSize`. */
export function logicalHeight(canvasWidth: number, canvasHeight: number): number {
  return Math.round((canvasHeight * VIEW.width) / Math.max(1, canvasWidth));
}

/** Share of canvas width that may be off before the scene is rebuilt just to be sharper. */
const SHARP_TOLERANCE = 0.05;

/**
 * Is the canvas visibly too coarse or too fine for the window now (another monitor, browser zoom, a window made larger)?
 * A few pixels are not worth rebuilding a scene for.
 */
export function densityOff(currentWidth: number, wantedWidth: number): boolean {
  return Math.abs(currentWidth - wantedWidth) > wantedWidth * SHARP_TOLERANCE;
}

/**
 * What to do when the window changed shape: nothing if the game height is the same and still sharp (`blurred`), rebuild
 * the open scene now, or wait (a level in progress is never rebuilt under the player's fingers).
 */
export function relayoutAction(currentHeight: number, wantedHeight: number, canRelayout: boolean, blurred = false): 'none' | 'apply' | 'wait' {
  if (currentHeight === wantedHeight && !blurred) return 'none';
  return canRelayout ? 'apply' : 'wait';
}
