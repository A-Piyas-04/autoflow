import { LAYOUT, P } from '../art/palette';
import type { Ctx } from '../art/shapes';
import { easeOut, outline, roundRect, text } from '../art/shapes';

export const BANNER_MS = 1200;

export type BannerState = { left: number; title: string; sub: string };

export const newBanner = (): BannerState => ({ left: 0, title: '', sub: '' });

export function showBanner(b: BannerState, title: string, sub: string): void {
  b.left = BANNER_MS;
  b.title = title;
  b.sub = sub;
}

/** Slides in, holds, eases out. Carries no information that is not also elsewhere. */
export function drawBanner(ctx: Ctx, b: BannerState): void {
  if (b.left <= 0) return;
  const t = 1 - b.left / BANNER_MS;
  const slide = t < 0.25 ? easeOut(t / 0.25) : t > 0.8 ? 1 - easeOut((t - 0.8) / 0.2) : 1;
  const w = 420;
  const h = b.sub ? 104 : 72;
  const x = (LAYOUT.width - w) / 2;
  const y = LAYOUT.statusH + 40 - (1 - slide) * 60;
  ctx.save();
  ctx.globalAlpha = slide;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = P.slate800;
  ctx.fill();
  outline(ctx, 3);
  text(ctx, b.title, LAYOUT.width / 2, y + 36, 34, P.amber, 'center', 800, 2);
  if (b.sub) text(ctx, b.sub, LAYOUT.width / 2, y + 76, 16, P.cream, 'center', 800, 1.2);
  ctx.restore();
}

export type Tip = { left: number; text: string; cell: number };

export const TIP_MS = 1600;

/** One tooltip, the first time a machine type is ever seen. Then silence. */
export function drawTip(ctx: Ctx, tip: Tip, cx: number, cy: number): void {
  if (tip.left <= 0) return;
  ctx.save();
  ctx.font = `700 14px ui-rounded, "Nunito", "Segoe UI", system-ui, sans-serif`;
  const w = ctx.measureText(tip.text).width + 28;
  ctx.restore();
  const x = Math.max(8, Math.min(LAYOUT.width - w - 8, cx - w / 2));
  const y = Math.max(LAYOUT.statusH + 6, cy - 86);
  ctx.save();
  ctx.globalAlpha = Math.min(1, tip.left / 300);
  roundRect(ctx, x, y, w, 40, 10);
  ctx.fillStyle = P.cream;
  ctx.fill();
  outline(ctx);
  text(ctx, tip.text, x + w / 2, y + 21, 14, P.ink, 'center', 700);
  ctx.restore();
}
