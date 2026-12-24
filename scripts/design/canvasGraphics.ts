import type Phaser from 'phaser';

export type G = Phaser.GameObjects.Graphics;

/** The subset of Phaser.Graphics the tins and their styles use, on a canvas. */
export function canvasGraphics(ctx: CanvasRenderingContext2D): G {
  const rgba = (c: number, a: number) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
  type Corners = number | { tl: number; tr: number; br: number; bl: number };
  const rr = (x: number, y: number, w: number, h: number, r: Corners) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, typeof r === 'number' ? r : [r.tl, r.tr, r.br, r.bl]); };
  const path = (pts: { x: number; y: number }[], close: boolean) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (close) ctx.closePath();
  };
  const g = {
    fillStyle(c: number, a = 1) { ctx.fillStyle = rgba(c, a); return g; },
    lineStyle(w: number, c: number, a = 1) { ctx.lineWidth = w; ctx.strokeStyle = rgba(c, a); return g; },
    fillCircle(x: number, y: number, r: number) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); return g; },
    strokeCircle(x: number, y: number, r: number) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); return g; },
    fillEllipse(x: number, y: number, w: number, h: number) { ctx.beginPath(); ctx.ellipse(x, y, w / 2, h / 2, 0, 0, 7); ctx.fill(); return g; },
    strokeEllipse(x: number, y: number, w: number, h: number) { ctx.beginPath(); ctx.ellipse(x, y, w / 2, h / 2, 0, 0, 7); ctx.stroke(); return g; },
    fillRect(x: number, y: number, w: number, h: number) { ctx.fillRect(x, y, w, h); return g; },
    fillTriangle(a: number, b: number, c: number, d: number, e: number, f: number) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); ctx.fill(); return g; },
    lineBetween(a: number, b: number, c: number, d: number) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); return g; },
    beginPath() { ctx.beginPath(); return g; },
    moveTo(x: number, y: number) { ctx.moveTo(x, y); return g; },
    lineTo(x: number, y: number) { ctx.lineTo(x, y); return g; },
    arc(x: number, y: number, r: number, a: number, b: number) { ctx.arc(x, y, r, a, b); return g; },
    save() { ctx.save(); return g; },
    restore() { ctx.restore(); return g; },
    translateCanvas(x: number, y: number) { ctx.translate(x, y); return g; },
    scaleCanvas(x: number, y: number) { ctx.scale(x, y); return g; },
    fillPoints(pts: { x: number; y: number }[]) { path(pts, true); ctx.fill(); return g; },
    strokePoints(pts: { x: number; y: number }[], close = false) { path(pts, close); ctx.stroke(); return g; },
    strokeRect(x: number, y: number, w: number, h: number) { ctx.strokeRect(x, y, w, h); return g; },
    strokePath() { ctx.stroke(); return g; },
    fillRoundedRect(x: number, y: number, w: number, h: number, r: Corners) { rr(x, y, w, h, r); ctx.fill(); return g; },
    strokeRoundedRect(x: number, y: number, w: number, h: number, r: number) { rr(x, y, w, h, r); ctx.stroke(); return g; },
  };
  return g as unknown as G;
}
