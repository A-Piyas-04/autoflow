import { P } from './palette';
import type { Ctx } from './shapes';
import type { Vis } from './machines';
import { chip, circle, isoBox, outline, roundRect, softShadow, text } from './shapes';
import { CHIP_GLYPH, kind } from '../data/kinds';
import type { ChipId, KindId } from '../data/kinds';

const BODY = 68;

export function drawInlet(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  const b = (s - BODY) / 2;
  isoBox(ctx, x + b, y + b + 10, BODY, BODY - 16, P.cream, P.amberDark, 10);
  roundRect(ctx, x + b + 10, y + b + 20, BODY - 20, 8, 3);
  ctx.fillStyle = P.ink;
  ctx.fill();
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + b + BODY - 8, y + b + 10);
  ctx.lineTo(x + b + BODY - 8, y + b - 6);
  ctx.stroke();
  circle(ctx, x + b + BODY - 8, y + b - 10, 5, v.holding ? P.amber : P.green);
}

export function drawOutlet(ctx: Ctx, x: number, y: number, s: number, _v: Vis): void {
  const b = (s - BODY) / 2;
  isoBox(ctx, x + b, y + b + 6, BODY, BODY - 12, P.slate600, P.slate800, 10);
  roundRect(ctx, x + b + 8, y + b + 16, BODY - 16, BODY - 34, 6);
  ctx.fillStyle = P.ink;
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    roundRect(ctx, x + b + 10 + i * 13, y + b + BODY - 20, 9, 8, 2);
    ctx.fillStyle = P.amber;
    ctx.fill();
  }
  text(ctx, 'OUT', x + s / 2, y + b + 26, 12, P.cream, 'center', 800, 1.4);
}

export function drawCrate(ctx: Ctx, x: number, y: number, s: number, _v: Vis): void {
  const b = (s - BODY) / 2 + 4;
  const w = BODY - 8;
  isoBox(ctx, x + b, y + b, w, w, P.amberDark, P.slate800, 6);
  ctx.strokeStyle = P.amberDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + b + 4, y + b + 4);
  ctx.lineTo(x + b + w - 4, y + b + w - 4);
  ctx.moveTo(x + b + w - 4, y + b + 4);
  ctx.lineTo(x + b + 4, y + b + w - 4);
  ctx.stroke();
}

export const PARCEL_W = 64;

/**
 * The parcel card: kind colour, kind glyph, and its requirement chips left to right.
 * Stamped chips are solid, unstamped hollow - the only place the chain is shown.
 */
export function drawParcel(
  ctx: Ctx,
  cx: number,
  cy: number,
  k: KindId,
  required: readonly ChipId[],
  stamps: readonly ChipId[],
  pop: number,
  scale = 1,
): void {
  const def = kind(k);
  const rows = Math.max(1, required.length);
  const w = PARCEL_W;
  const h = 26 + rows * 15;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  softShadow(ctx, () => {
    roundRect(ctx, -w / 2, -h / 2, w, h, 10);
    ctx.fillStyle = P.cream;
    ctx.fill();
  });
  roundRect(ctx, -w / 2, -h / 2, w, h, 10);
  ctx.fillStyle = P.cream;
  ctx.fill();
  outline(ctx);
  roundRect(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, 16, 6);
  ctx.fillStyle = def.colour();
  ctx.fill();
  outline(ctx);
  text(ctx, def.glyph, -w / 2 + 12, -h / 2 + 12, 13, P.ink, 'center', 800);
  text(ctx, def.label.slice(0, 3), 2, -h / 2 + 12.5, 11, P.ink, 'center', 800, 0.8);
  for (let i = 0; i < required.length; i++) {
    const done = i < stamps.length && stamps[i] === required[i];
    const last = i === stamps.length - 1;
    chip(ctx, -w / 2 + 5, -h / 2 + 24 + i * 15, w - 10, 13,
      required[i].slice(0, 4), CHIP_GLYPH[required[i]], done, def.colour(), last ? pop : 0);
  }
  if (required.length === 0) {
    text(ctx, 'JUNK', 0, 6, 12, P.grey, 'center', 800, 1.2);
  }
  ctx.restore();
}

/** The floating '!' over a glitched machine. */
export function drawFaultMark(ctx: Ctx, cx: number, cy: number, bob: number): void {
  circle(ctx, cx, cy - 34 - bob, 11, P.violet);
  ctx.beginPath();
  ctx.arc(cx, cy - 34 - bob, 11, 0, Math.PI * 2);
  outline(ctx);
  text(ctx, '!', cx, cy - 33 - bob, 15, P.ink, 'center', 800);
}
