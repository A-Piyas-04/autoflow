import { P, FONT } from '../art/palette';

export type Ctx = CanvasRenderingContext2D;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Ease-in-out applied to the last 20% of the tick, per spec 4.5. */
export function tickEase(t: number): number {
  if (t < 0.8) return t;
  const u = (t - 0.8) / 0.2;
  return 0.8 + u * u * (3 - 2 * u) * 0.2;
}

/**
 * How a parcel crosses a cell. Ease in and out of the whole hop rather than only the
 * tail: at 600 ms a tick, a linear slide reads as a stutter, a smoothstep reads as weight.
 */
export function glideEase(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/** The height of the little arc a parcel makes while it travels. */
export const hop = (t: number): number => Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function outline(ctx: Ctx, w = 2): void {
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = w;
  ctx.stroke();
}

export function text(
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  colour: string = P.cream,
  align: CanvasTextAlign = 'left',
  weight = 700,
  track = 0,
): void {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = track > 0 ? 'left' : align;
  ctx.textBaseline = 'middle';
  if (track > 0) {
    const chars = s.split('');
    let total = -track;
    for (const c of chars) total += ctx.measureText(c).width + track;
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    for (const c of chars) {
      ctx.fillText(c, cx, y);
      cx += ctx.measureText(c).width + track;
    }
  } else {
    ctx.fillText(s, x, y);
  }
  ctx.restore();
}

/**
 * A requirement chip, painted into a texture: hollow until stamped, always paired with a
 * glyph so colour never carries the meaning alone.
 */
export function chip(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  glyph: string,
  solid: boolean,
  colour: string,
): void {
  ctx.save();
  roundRect(ctx, x, y, w, h, h * 0.42);
  ctx.fillStyle = solid ? colour : P.tileAlt;
  ctx.fill();
  ctx.strokeStyle = solid ? colour : P.grey;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, glyph + label, x + w / 2, y + h / 2 + 1, Math.round(h * 0.52),
    solid ? P.white : P.inkSoft, 'center', 800, 1);
  ctx.restore();
}
