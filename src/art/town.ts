import { P } from './palette';
import type { Ctx } from './shapes';
import { circle, isoBox, outline, roundRect, text } from './shapes';

export const TIERS: readonly number[] = [100, 300, 600, 1000, 2000];

export type Building = { x: number; y: number; w: number; h: number; label: string; hint: string };

/** Lightly isometric, flat, friendly. Cosmetics accrete with the mode's best score. */
export function drawBuilding(ctx: Ctx, b: Building, best: number, t: number, hover: boolean): void {
  const tier = TIERS.filter((v) => best >= v).length;
  const storeys = tier >= 5 ? 2 : 1;
  const h = b.h + (storeys === 2 ? 70 : 0);
  const y = b.y - h;

  isoBox(ctx, b.x, y, b.w, h, P.slate700, P.slate800, 10);
  ctx.beginPath();
  ctx.moveTo(b.x - 10, y + 2);
  ctx.lineTo(b.x + b.w / 2, y - 34);
  ctx.lineTo(b.x + b.w + 10, y + 2);
  ctx.closePath();
  ctx.fillStyle = hover ? P.amber : P.amberDark;
  ctx.fill();
  outline(ctx);

  const rows = storeys;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < 2; i++) {
      const wx = b.x + 26 + i * (b.w - 92);
      const wy = y + 34 + r * 70;
      roundRect(ctx, wx, wy, 66, 46, 6);
      ctx.fillStyle = P.cream;
      ctx.fill();
      outline(ctx);
      ctx.beginPath();
      ctx.moveTo(wx + 33, wy);
      ctx.lineTo(wx + 33, wy + 46);
      ctx.moveTo(wx, wy + 23);
      ctx.lineTo(wx + 66, wy + 23);
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (tier >= 1) {
        roundRect(ctx, wx - 4, wy + 44, 74, 10, 4);
        ctx.fillStyle = P.slate600;
        ctx.fill();
        outline(ctx);
        for (let f = 0; f < 3; f++) circle(ctx, wx + 12 + f * 24, wy + 44, 5, f % 2 ? P.red : P.amber);
      }
    }
  }

  roundRect(ctx, b.x + b.w / 2 - 70, b.y - 56, 140, 34, 8);
  ctx.fillStyle = P.cream;
  ctx.fill();
  outline(ctx);
  text(ctx, b.label, b.x + b.w / 2, b.y - 39, 14, P.ink, 'center', 800, 1.2);

  roundRect(ctx, b.x + b.w / 2 - 46, b.y - 18, 92, 22, 6);
  ctx.fillStyle = P.slate700;
  ctx.fill();
  outline(ctx);
  text(ctx, 'BEST ' + best, b.x + b.w / 2, b.y - 7, 12, P.amber, 'center', 800, 0.8);

  if (tier >= 2) {
    const sway = Math.sin(t * 1.4) * 0.12;
    ctx.save();
    ctx.translate(b.x + b.w - 6, y + 96);
    ctx.rotate(sway);
    roundRect(ctx, -56, 0, 56, 26, 6);
    ctx.fillStyle = P.green;
    ctx.fill();
    outline(ctx);
    text(ctx, 'OPEN', -28, 13, 11, P.ink, 'center', 800, 0.8);
    ctx.restore();
  }
  if (tier >= 3) {
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x + b.w / 2, y - 34);
    ctx.lineTo(b.x + b.w / 2, y - 64);
    ctx.stroke();
    circle(ctx, b.x + b.w / 2, y - 68, 6, Math.sin(t * 3) > 0 ? P.red : P.slate600);
  }
  if (tier >= 4) {
    const rx = b.x + 20 + ((t * 26) % (b.w - 40));
    isoBox(ctx, rx, b.y + 10, 20, 24, P.slate600, P.slate700, 6);
    circle(ctx, rx + 10, b.y + 18, 4, P.amber);
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx + 18, b.y + 30);
    ctx.lineTo(rx + 30, b.y + 38);
    ctx.stroke();
  }
  text(ctx, b.hint, b.x + b.w / 2, b.y + 56, 12, P.grey, 'center', 800, 1);
}

export function drawGround(ctx: Ctx, w: number, horizon: number): void {
  ctx.fillStyle = P.slate800;
  ctx.fillRect(0, horizon, w, 720 - horizon);
  ctx.fillStyle = P.ink;
  ctx.fillRect(0, horizon, w, 2);
  ctx.fillStyle = P.slate700;
  for (let x = 0; x < w; x += 64) ctx.fillRect(x + 8, horizon + 26, 40, 4);
}

/** A hand-painted sign post, the only navigation the hub has. */
export function drawSignPost(ctx: Ctx, x: number, y: number): void {
  roundRect(ctx, x - 5, y, 10, 90, 4);
  ctx.fillStyle = P.amberDark;
  ctx.fill();
  outline(ctx);
  const arms = ['INBOX', 'LINE', 'WORKSHOP'];
  for (let i = 0; i < arms.length; i++) {
    const w = 96 - i * 8;
    const dirLeft = i % 2 === 0;
    const ax = dirLeft ? x - w : x;
    roundRect(ctx, ax, y + 6 + i * 24, w, 18, 4);
    ctx.fillStyle = P.cream;
    ctx.fill();
    outline(ctx);
    text(ctx, arms[i], ax + w / 2, y + 15 + i * 24, 10, P.ink, 'center', 800, 0.6);
  }
}
