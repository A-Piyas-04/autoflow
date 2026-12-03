import { P, FONT } from './palette';

export type Ctx = CanvasRenderingContext2D;

export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Ease-in-out applied to the last 20% of the tick, per spec 4.5. */
export function tickEase(t: number): number {
  if (t < 0.8) return t * (1 / 0.8) * 0.8;
  const u = (t - 0.8) / 0.2;
  return 0.8 + (u * u * (3 - 2 * u)) * 0.2;
}
export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
export const easeInOut = (t: number): number => t * t * (3 - 2 * t);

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

/** One soft shadow, never stacked. */
export function softShadow(ctx: Ctx, draw: () => void): void {
  ctx.save();
  ctx.shadowColor = P.shadow;
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 6;
  draw();
  ctx.restore();
}

export function outline(ctx: Ctx, w = 2): void {
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = w;
  ctx.stroke();
}

export function panel(ctx: Ctx, x: number, y: number, w: number, h: number, fill = P.slate800): void {
  ctx.fillStyle = fill;
  softShadow(ctx, () => {
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
  });
  roundRect(ctx, x, y, w, h, 14);
  outline(ctx);
}

/** Two-stop vertical gradient, the only gradient form used in the game. */
export function vGrad(ctx: Ctx, y: number, h: number, top: string, bottom: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  return g;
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

/** A requirement chip: hollow until stamped, always paired with a glyph. */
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
  pop = 0,
): void {
  ctx.save();
  if (pop > 0) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(1 + pop * 0.25, 1 + pop * 0.25);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = solid ? colour : P.slate800;
  ctx.fill();
  outline(ctx, 2);
  text(ctx, glyph + label, x + w / 2, y + h / 2 + 0.5, 13, solid ? P.ink : P.grey, 'center', 800, 0.6);
  ctx.restore();
}

/** Lightly isometric body used by every machine: a face plus a 6px top bevel. */
export function isoBox(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  top: string,
  face: string,
  r = 10,
): void {
  softShadow(ctx, () => {
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = face;
    ctx.fill();
  });
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = vGrad(ctx, y, h, top, face);
  ctx.fill();
  outline(ctx);
}

export function circle(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
