/**
 * The sheet of the round tins (#309): every state and every bucket style, drawn on a 2D canvas by the game's own code
 * (src/game/tin.ts, src/game/skins.ts), at the sizes of the board. Run through scripts/design/309-render.mjs.
 */
import { SKINS, UNIVERSE_SKINS, type Skin } from '../../src/core/album';
import { BLUE, RED, YELLOW } from '../../src/core/colors';
import { THEME, css } from '../../src/game/theme';
import { drawDropOnTin, drawTin, type TinSpec, type TinText } from '../../src/game/tin';
import { canvasGraphics } from './canvasGraphics';

const STATES: { name: string; spec: Omit<TinSpec, 'x' | 'y'>; drop?: number }[] = [
  { name: 'full', spec: { size: 96, color: YELLOW, ammo: 12, start: 12 } },
  { name: 'one shot fired', spec: { size: 96, color: YELLOW, ammo: 11, start: 12 } },
  { name: 'partly used', spec: { size: 96, color: RED, ammo: 7, start: 12 } },
  { name: 'nearly empty', spec: { size: 96, color: BLUE, ammo: 1, start: 12 } },
  { name: 'empty', spec: { size: 96, color: BLUE, ammo: 0, start: 12 } },
  { name: 'will come back', spec: { size: 96, color: RED, ammo: 14, start: 14 }, drop: 10 },
  { name: 'covered', spec: { size: 96, color: BLUE, ammo: 9, start: 9, covered: true } },
  { name: 'queued', spec: { size: 74, color: BLUE, ammo: 18, start: 18 } },
  { name: 'suggested', spec: { size: 96, color: YELLOW, ammo: 8, start: 8, mark: 'suggested' } },
  { name: 'does not fit', spec: { size: 96, color: RED, ammo: 6, start: 15, mark: 'stuck' } },
  { name: 'highest: 35', spec: { size: 96, color: YELLOW, ammo: 35, start: 35 } },
  { name: 'waiting slot', spec: { size: 80, color: YELLOW, ammo: 23, start: 35 }, drop: 12 },
  { name: 'on the belt', spec: { size: 60, color: RED, ammo: 24, start: 35 } },
  { name: 'suggested, gold', spec: { size: 96, color: YELLOW, ammo: 8, start: 8, mark: 'suggested', skin: 'gold' } },
  { name: 'lid turning', spec: { size: 96, color: BLUE, ammo: 9, start: 9, covered: true, squash: 0.45 } },
];

export function draw(ctx: CanvasRenderingContext2D, kind: 'states' | 'styles'): void {
  const g = canvasGraphics(ctx);
  const write = (t: TinText, font = 'Fredoka', weight = 600) => {
    ctx.font = `${weight} ${t.size}px ${font}`;
    ctx.fillStyle = t.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.value, t.x, t.y + t.size * 0.05);
  };
  const name = (s: string, x: number, y: number) => write({ x, y, value: s, size: 22, color: THEME.inkCss }, 'Nunito', 700);
  ctx.fillStyle = css(THEME.bg);
  ctx.fillRect(0, 0, 720, 1280);
  if (kind === 'states') {
    STATES.forEach(({ name: n, spec, drop }, i) => {
      const x = 130 + (i % 3) * 230;
      const y = 110 + Math.floor(i / 3) * 230;
      drawTin(g, { ...spec, x, y }).forEach((t) => write(t));
      if (drop !== undefined) write(drawDropOnTin(g, x, y, spec.size, drop));
      name(n, x, y + 88);
    });
    return;
  }
  const skins: Skin[] = [...SKINS, ...UNIVERSE_SKINS, 'petals-1', 'petals-8', 'stamps-4', 'bubbles-6', 'orbits-2'];
  skins.forEach((skin, i) => {
    const x = 95 + (i % 4) * 177;
    const y = 100 + Math.floor(i / 4) * 230;
    const color = [RED, YELLOW, BLUE][i % 3]!;
    drawTin(g, { x: x - 30, y, size: 96, color, ammo: 8, start: 12, skin }).forEach((t) => write(t));
    drawTin(g, { x: x + 52, y: y + 20, size: 60, color, ammo: 8, start: 12, skin }).forEach((t) => write(t));
    name(skin, x, y + 88);
  });
}
