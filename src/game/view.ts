import type Phaser from 'phaser';
import { VIEW } from '../core/layout';
import { logicalHeight } from '../core/screen';

/**
 * The canvas has as many pixels as the phone shows (core/screen.ts `canvasSize`), but every scene lays itself out in the
 * same logical units, 720 across: its camera zooms by the density. These helpers are the only place that knows (#308).
 */

/** Canvas pixels per logical unit. */
export function density(scene: Phaser.Scene): number {
  return scene.scale.width / VIEW.width;
}

/** Height of the screen in logical units: 1280 to 1700. */
export function viewHeight(scene: Phaser.Scene): number {
  return logicalHeight(scene.scale.width, scene.scale.height);
}

/** First line of every scene's `create`: from here on the scene draws in logical units, from the top left corner. */
export function openView(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(density(scene)).setScroll(0, 0);
}

/** Logical units per CSS pixel. */
export function unitsPerCssPixel(scene: Phaser.Scene): number {
  return scene.scale.displayScale.x / density(scene);
}

/** Where a pointer is on the screen and where it went down, in logical units (`worldX`/`worldY` already are, scroll included). */
export function onScreen(scene: Phaser.Scene, p: Phaser.Input.Pointer): { x: number; y: number; downX: number; downY: number } {
  const d = density(scene);
  return { x: p.x / d, y: p.y / d, downX: p.downX / d, downY: p.downY / d };
}
