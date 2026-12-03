import { LAYOUT, P } from '../art/palette';
import type { Ctx } from '../art/shapes';
import { outline, panel, roundRect, text } from '../art/shapes';

export type OverModel = { title: string; score: number; best: number; fresh: boolean };

/** A score, a best score, and one key. No menus in the loop. */
export function drawGameOver(ctx: Ctx, m: OverModel): void {
  ctx.fillStyle = P.scrim;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  const w = 520;
  const h = 320;
  const x = (LAYOUT.width - w) / 2;
  const y = (LAYOUT.height - h) / 2;
  panel(ctx, x, y, w, h);
  text(ctx, m.title, LAYOUT.width / 2, y + 56, 40, P.red, 'center', 800, 3);
  text(ctx, 'SCORE', LAYOUT.width / 2, y + 112, 12, P.grey, 'center', 800, 1.6);
  text(ctx, String(m.score), LAYOUT.width / 2, y + 150, 48, P.cream, 'center', 800);
  if (m.fresh) {
    roundRect(ctx, LAYOUT.width / 2 - 70, y + 182, 140, 26, 6);
    ctx.fillStyle = P.amber;
    ctx.fill();
    outline(ctx);
    text(ctx, 'NEW BEST', LAYOUT.width / 2, y + 195, 13, P.ink, 'center', 800, 1.6);
  } else {
    text(ctx, 'BEST ' + m.best, LAYOUT.width / 2, y + 194, 16, P.grey, 'center', 800, 1.2);
  }
  text(ctx, 'SPACE TO RUN AGAIN', LAYOUT.width / 2, y + 246, 18, P.amber, 'center', 800, 2);
  text(ctx, 'ESC FOR TOWN', LAYOUT.width / 2, y + 280, 14, P.grey, 'center', 800, 1.6);
}

export function drawCountIn(ctx: Ctx, seconds: number): void {
  ctx.fillStyle = P.scrim;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  text(ctx, String(seconds), LAYOUT.width / 2, LAYOUT.height / 2, 120, P.cream, 'center', 800);
}
