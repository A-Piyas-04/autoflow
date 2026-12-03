import { LAYOUT, P } from '../art/palette';
import type { Ctx } from '../art/shapes';
import { circle, outline, roundRect, text } from '../art/shapes';
import { kind } from '../data/kinds';
import type { KindId } from '../data/kinds';
import { MAX_STRIKES } from '../scenes/line/score';

export type StatusModel = {
  score: number;
  best: number;
  wave: number;
  combo: number;
  strikes: number;
  queue: readonly KindId[];
  /** 0..1 fraction of the wave elapsed. */
  waveProgress: number;
};

const H = LAYOUT.statusH;

export function drawStatusBar(ctx: Ctx, m: StatusModel): void {
  ctx.fillStyle = P.slate800;
  ctx.fillRect(0, 0, LAYOUT.width, H);
  ctx.fillStyle = P.ink;
  ctx.fillRect(0, H - 2, LAYOUT.width, 2);
  ctx.fillStyle = P.amber;
  ctx.fillRect(0, H - 2, LAYOUT.width * Math.min(1, m.waveProgress), 2);

  text(ctx, 'SCORE', 28, 22, 12, P.grey, 'left', 800, 1.4);
  text(ctx, String(m.score), 28, 48, 40, P.cream, 'left', 800);
  const scoreW = 28 + 24 + String(m.score).length * 23;

  if (m.combo > 1) {
    roundRect(ctx, scoreW, 34, 50, 26, 6);
    ctx.fillStyle = P.amber;
    ctx.fill();
    outline(ctx);
    text(ctx, '×' + m.combo, scoreW + 25, 48, 16, P.ink, 'center', 800);
  }

  text(ctx, 'WAVE', 420, 22, 12, P.grey, 'left', 800, 1.4);
  text(ctx, String(m.wave), 420, 46, 20, P.cream, 'left', 800);
  text(ctx, 'BEST', 520, 22, 12, P.grey, 'left', 800, 1.4);
  text(ctx, String(m.best), 520, 46, 20, P.cream, 'left', 800);

  for (let i = 0; i < MAX_STRIKES; i++) {
    const x = 660 + i * 34;
    const hit = i < m.strikes;
    circle(ctx, x, 36, 12, hit ? P.red : P.slate700);
    ctx.beginPath();
    ctx.arc(x, 36, 12, 0, Math.PI * 2);
    outline(ctx);
    if (hit) text(ctx, '×', x, 37, 16, P.ink, 'center', 800);
  }

  text(ctx, 'NEXT', LAYOUT.width - 28, 22, 12, P.grey, 'right', 800, 1.4);
  for (let i = 0; i < m.queue.length && i < 3; i++) {
    const k = kind(m.queue[i]);
    const x = LAYOUT.width - 28 - (i + 1) * 46 + 8;
    roundRect(ctx, x, 30, 38, 24, 6);
    ctx.fillStyle = k.colour();
    ctx.fill();
    outline(ctx);
    text(ctx, k.glyph, x + 19, 43, 14, P.ink, 'center', 800);
  }
}
