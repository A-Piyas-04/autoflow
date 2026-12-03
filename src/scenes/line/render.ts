import { LAYOUT, P } from '../../art/palette';
import { DRAW_MACHINE } from '../../art/machines';
import type { Vis } from '../../art/machines';
import { drawCrate, drawFaultMark, drawInlet, drawOutlet, drawParcel } from '../../art/pieces';
import type { Ctx } from '../../art/shapes';
import { circle, lerp, roundRect, text, tickEase } from '../../art/shapes';
import { kind } from '../../data/kinds';
import { drawBanner, drawTip } from '../../ui/banner';
import { drawGameOver } from '../../ui/gameover';
import { drawStatusBar } from '../../ui/statusbar';
import { drawTray } from '../../ui/tray';
import { CELLS, GRID_X, GRID_Y, cellCX, cellCY, cellX, cellY } from './grid';
import { machine } from './machines';
import type { LineRun } from './state';

const C = LAYOUT.cell;
const vis: Vis = { dir: 0, holding: false, t: 0, lamp: P.amber };

/** The static grid and panel chrome, drawn once and blitted every frame. */
export function paintChrome(ctx: Ctx, run: LineRun): void {
  ctx.fillStyle = P.slate900;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  for (let i = 0; i < CELLS; i++) {
    const x = cellX(i);
    const y = cellY(i);
    roundRect(ctx, x + 2, y + 2, C - 4, C - 4, 8);
    ctx.fillStyle = run.grid.cells[i].kind === 'empty' ? P.slate700 : P.slate800;
    ctx.fill();
    ctx.strokeStyle = P.slate600;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = 3;
  roundRect(ctx, GRID_X - 6, GRID_Y - 6, LAYOUT.cols * C + 12, LAYOUT.rows * C + 12, 14);
  ctx.stroke();
}

function drawCells(ctx: Ctx, run: LineRun, now: number, flicker: boolean): void {
  for (let i = 0; i < CELLS; i++) {
    const cell = run.grid.cells[i];
    const x = cellX(i);
    const y = cellY(i);
    vis.dir = cell.dir;
    vis.holding = cell.parcel !== null;
    vis.lamp = kind(cell.lamp).colour();
    if (cell.kind === 'blocked') {
      drawCrate(ctx, x, y, C, vis);
      continue;
    }
    if (cell.kind === 'inlet') {
      vis.t = (now / 1000) % 1;
      drawInlet(ctx, x, y, C, vis);
      continue;
    }
    if (cell.kind === 'outlet') {
      drawOutlet(ctx, x, y, C, vis);
      continue;
    }
    if (cell.machine === null) continue;
    const def = machine(cell.machine);
    vis.t = def.id === 'belt' ? (now / run.cfg.tickMs) % 1 : (now / (def.holdTicks * run.cfg.tickMs || 1000)) % 1;
    DRAW_MACHINE[cell.machine](ctx, x, y, C, vis);
    if (cell.fault !== null) {
      const on = !flicker || Math.floor(now / 83) % 2 === 0;
      if (on) {
        roundRect(ctx, x + 6, y + 6, C - 12, C - 12, 10);
        ctx.strokeStyle = P.violet;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      drawFaultMark(ctx, cellCX(i), cellCY(i), flicker ? Math.sin(now / 160) * 3 : 0);
    }
  }
  ctx.lineWidth = 2;
}

function drawParcels(ctx: Ctx, run: LineRun, alpha: number): void {
  const t = tickEase(alpha);
  for (const p of run.grid.parcels) {
    const x = p.from === p.cell ? cellCX(p.cell) : lerp(cellCX(p.from), cellCX(p.cell), t);
    const y = p.from === p.cell ? cellCY(p.cell) : lerp(cellCY(p.from), cellCY(p.cell), t);
    const pop = Math.max(0, p.pop - alpha * 0.6);
    drawParcel(ctx, x, y, p.kind, p.required, p.stamps, pop);
  }
}

function drawFx(ctx: Ctx, run: LineRun, now: number): void {
  for (const f of run.fx) {
    const age = now - f.at;
    if (age < 0 || age > f.ttl) continue;
    const k = 1 - age / f.ttl;
    circle(ctx, f.x + f.vx * age, f.y + f.vy * age + 0.00022 * age * age, 4 * k + 1, f.colour);
  }
}

function drawCursor(ctx: Ctx, run: LineRun): void {
  if (run.cursor < 0) return;
  const cell = run.grid.cells[run.cursor];
  if (cell.kind !== 'empty' && cell.fault === null) return;
  roundRect(ctx, cellX(run.cursor) + 4, cellY(run.cursor) + 4, C - 8, C - 8, 8);
  ctx.strokeStyle = cell.fault !== null ? P.violet : P.amber;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.lineWidth = 2;
}

export function renderLine(
  ctx: Ctx,
  run: LineRun,
  chrome: HTMLCanvasElement | null,
  alpha: number,
  best: number,
  reduced: boolean,
): void {
  const now = run.clockMs + alpha * run.cfg.tickMs;
  const shake = reduced ? 0 : Math.max(0, run.shake - alpha * run.cfg.tickMs);
  ctx.save();
  if (shake > 0) {
    const k = (shake / 180) * 4;
    ctx.translate(Math.sin(now / 18) * k, Math.cos(now / 13) * k);
  }
  if (chrome) ctx.drawImage(chrome, 0, 0, LAYOUT.width, LAYOUT.height);
  drawCells(ctx, run, now, !reduced);
  drawCursor(ctx, run);
  drawParcels(ctx, run, alpha);
  if (!reduced) drawFx(ctx, run, now);
  ctx.restore();

  const vig = Math.max(0, run.vignette - alpha * run.cfg.tickMs);
  if (vig > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, vig / 400);
    ctx.fillStyle = P.vignette;
    ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
    ctx.restore();
  }

  drawStatusBar(ctx, {
    score: run.score.score,
    best,
    wave: run.wave,
    combo: run.score.combo,
    strikes: run.score.strikes,
    queue: run.sp.queue,
    waveProgress: run.waveMs / 30_000,
  });
  drawTray(ctx, { counts: run.counts, selected: run.selected, twoRows: false }, (now / run.cfg.tickMs) % 1);
  text(ctx, 'ESC · TOWN', 18, LAYOUT.height - 14, 12, P.grey, 'left', 800, 1.2);
  text(ctx, 'R ROTATE · C LAMP · X REMOVE', LAYOUT.width - 18, LAYOUT.height - 14, 12, P.grey, 'right', 800, 1.2);

  const tipLeft = run.tip.left - alpha * run.cfg.tickMs;
  if (tipLeft > 0 && run.tip.cell >= 0) {
    drawTip(ctx, { left: tipLeft, text: run.tip.text, cell: run.tip.cell }, cellCX(run.tip.cell), cellCY(run.tip.cell));
  }
  const bannerLeft = run.banner.left - alpha * run.cfg.tickMs;
  if (bannerLeft > 0) drawBanner(ctx, { left: bannerLeft, title: run.banner.title, sub: run.banner.sub });

  if (run.phase === 'over') {
    drawGameOver(ctx, { title: 'LINE DOWN', score: run.score.score, best, fresh: run.newBest });
  }
}
