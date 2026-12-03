import { LAYOUT, P } from '../../art/palette';
import { DRAW_MACHINE } from '../../art/machines';
import type { Vis } from '../../art/machines';
import type { Ctx } from '../../art/shapes';
import { chip, outline, panel, roundRect, text } from '../../art/shapes';
import { CHIP_GLYPH } from '../../data/kinds';
import { Rng } from '../../core/rng';
import type { Intent, Scene, SceneCtx } from '../../core/scene';
import { drawBanner, newBanner, showBanner } from '../../ui/banner';
import { drawGameOver } from '../../ui/gameover';
import { drawStatusBar } from '../../ui/statusbar';
import { award, isOver, newScore, strike } from '../line/score';
import { WAVE_MS } from '../line/waves';
import { CASES, buildCase } from './cases';
import type { CaseRow, Inspection } from './cases';

const SLOT = 168;
const ROW_Y = 300;
const INSPECT_COST = 1500;
const WRENCH = { x: LAYOUT.width - 196, y: LAYOUT.height - 104, w: 168, h: 64 };

const slotX = (i: number): number => (LAYOUT.width - 5 * SLOT) / 2 + i * SLOT;
const vis: Vis = { dir: 0, holding: false, t: 0, lamp: P.amber };

/** Short deduction bursts: read the symptom, inspect, accuse. Never require a guess. */
export class PatchShopScene implements Scene {
  tickMs = 100;
  private rng = new Rng(1);
  private score = newScore();
  private deck: CaseRow[] = [];
  private row: CaseRow = CASES[0];
  private records: Inspection[] = buildCase(CASES[0]);
  private revealed = new Set<number>();
  private armed = false;
  private left = 20_000;
  private wave = 1;
  private waveMs = 0;
  private clockMs = 0;
  private hover = -1;
  private phase: 'run' | 'over' = 'run';
  private banner = newBanner();
  private newBest = false;

  constructor(private readonly app: SceneCtx, private readonly seed: () => number) {}

  enter(): void {
    this.rng = new Rng(this.seed());
    this.score = newScore();
    this.deck = [];
    this.wave = 1;
    this.waveMs = 0;
    this.clockMs = 0;
    this.phase = 'run';
    this.newBest = false;
    this.banner = newBanner();
    this.load();
    showBanner(this.banner, 'PATCH SHOP', 'INSPECT, THEN ACCUSE');
  }

  exit(): void {
    this.app.store.flush();
  }

  private timerMs(): number {
    return Math.max(9000, 20_000 - (this.wave - 1) * 1600);
  }

  private load(): void {
    if (this.deck.length === 0) this.deck = this.rng.shuffle(CASES.slice());
    const row = this.deck.pop();
    if (row) {
      this.row = row;
      this.records = buildCase(row);
    }
    this.revealed = new Set<number>();
    this.armed = false;
    this.left = this.timerMs();
  }

  update(): void {
    const dt = this.tickMs;
    this.banner.left = Math.max(0, this.banner.left - dt);
    if (this.phase === 'over') return;
    this.clockMs += dt;
    this.waveMs += dt;
    this.left -= dt;
    if (this.left <= 0) {
      strike(this.score);
      this.app.audio.play('buzz');
      this.load();
    }
    if (this.waveMs >= WAVE_MS) {
      this.wave++;
      this.waveMs = 0;
      showBanner(this.banner, 'WAVE ' + this.wave, 'LESS TIME ON THE CLOCK');
      this.app.audio.play('riser');
    }
    if (isOver(this.score)) {
      this.phase = 'over';
      this.newBest = this.score.score > this.app.save.best.patchshop;
      this.app.store.recordRun('patchshop', this.score.score, Date.now());
      this.app.audio.play('buzz');
    }
  }

  private accuse(i: number): void {
    const ok = i === this.row.culprit;
    award(this.score, ok);
    this.app.audio.play(ok ? 'chime' : 'buzz');
    if (ok) this.load();
    else this.armed = false;
  }

  render(ctx: Ctx, alpha: number): void {
    const now = this.clockMs + alpha * this.tickMs;
    ctx.fillStyle = P.slate900;
    ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
    drawStatusBar(ctx, {
      score: this.score.score, best: this.app.save.best.patchshop, wave: this.wave,
      combo: this.score.combo, strikes: this.score.strikes, queue: [], waveProgress: this.waveMs / WAVE_MS,
    });

    panel(ctx, 320, 96, 640, 96);
    text(ctx, 'TICKET', 348, 122, 12, P.grey, 'left', 800, 1.6);
    text(ctx, this.row.symptom, 640, 156, 20, P.cream, 'center', 700);

    const frac = Math.max(0, (this.left - alpha * this.tickMs) / this.timerMs());
    roundRect(ctx, 320, 212, 640, 14, 7);
    ctx.fillStyle = P.slate700;
    ctx.fill();
    roundRect(ctx, 320, 212, 640 * frac, 14, 7);
    ctx.fillStyle = frac > 0.35 ? P.green : frac > 0.15 ? P.amber : P.red;
    ctx.fill();
    roundRect(ctx, 320, 212, 640, 14, 7);
    outline(ctx);

    for (let i = 0; i < this.records.length; i++) {
      const x = slotX(i);
      if (i < this.records.length - 1) {
        ctx.fillStyle = P.slate700;
        ctx.fillRect(x + LAYOUT.cell + 12, ROW_Y + 44, SLOT - LAYOUT.cell - 12, 8);
      }
      const on = this.hover === i;
      roundRect(ctx, x - 6, ROW_Y - 10, LAYOUT.cell + 12, LAYOUT.cell + 20, 12);
      ctx.fillStyle = on ? P.slate700 : P.slate800;
      ctx.fill();
      ctx.strokeStyle = this.armed && on ? P.red : P.ink;
      ctx.lineWidth = this.armed && on ? 3 : 2;
      ctx.stroke();
      vis.t = (now / 1000) % 1;
      vis.holding = this.revealed.has(i);
      DRAW_MACHINE[this.records[i].machine](ctx, x, ROW_Y, LAYOUT.cell, vis);
      this.readout(ctx, i, x);
    }

    roundRect(ctx, WRENCH.x, WRENCH.y, WRENCH.w, WRENCH.h, 10);
    ctx.fillStyle = this.armed ? P.red : P.slate700;
    ctx.fill();
    outline(ctx);
    text(ctx, this.armed ? 'ACCUSE' : 'WRENCH', WRENCH.x + WRENCH.w / 2, WRENCH.y + 32, 16, this.armed ? P.ink : P.cream, 'center', 800, 2);
    text(ctx, 'CLICK A MACHINE TO INSPECT · −1.5s', 36, LAYOUT.height - 72, 13, P.grey, 'left', 800, 0.8);
    text(ctx, 'ESC · TOWN', 36, LAYOUT.height - 44, 12, P.grey, 'left', 800, 1.2);

    drawBanner(ctx, { left: this.banner.left - alpha * this.tickMs, title: this.banner.title, sub: this.banner.sub });
    if (this.phase === 'over') {
      drawGameOver(ctx, { title: 'SHOP SHUT', score: this.score.score, best: this.app.save.best.patchshop, fresh: this.newBest });
    }
  }

  /** What the last parcel through this machine carried, in and out. */
  private readout(ctx: Ctx, i: number, x: number): void {
    const y = ROW_Y + LAYOUT.cell + 22;
    if (!this.revealed.has(i)) {
      text(ctx, 'INSPECT', x + LAYOUT.cell / 2, y + 14, 11, P.grey, 'center', 800, 1);
      return;
    }
    const rec = this.records[i];
    if (rec.starved) {
      text(ctx, 'NOTHING ARRIVED', x + LAYOUT.cell / 2, y + 14, 11, P.red, 'center', 800, 0.6);
      return;
    }
    const rows: readonly [string, readonly string[]][] = [['IN', rec.into], ['OUT', rec.out]];
    for (let r = 0; r < rows.length; r++) {
      const [label, list] = rows[r];
      text(ctx, label, x - 2, y + 10 + r * 50, 10, P.grey, 'left', 800, 0.6);
      if (list.length === 0) {
        text(ctx, '—', x + 26, y + 10 + r * 50, 12, P.red, 'left', 800);
      }
      for (let c = 0; c < list.length; c++) {
        chip(ctx, x + 22 + (c % 2) * 38, y + 2 + r * 50 + Math.floor(c / 2) * 16, 36, 13,
          '', CHIP_GLYPH[list[c] as keyof typeof CHIP_GLYPH], true, r === 1 ? P.amber : P.slate600);
      }
    }
  }

  onInput(i: Intent): void {
    if (i.t === 'BACK') {
      this.app.goto('hub');
      return;
    }
    if (i.t === 'RESTART') {
      if (this.phase === 'over') this.enter();
      return;
    }
    if (i.t === 'MUTE') {
      this.app.audio.muted = !this.app.audio.muted;
      return;
    }
    if (this.phase === 'over') return;
    if (i.t === 'POINTER_MOVE') {
      this.hover = this.machineAt(i.x, i.y);
      return;
    }
    if (i.t !== 'POINTER_DOWN') return;
    if (i.x >= WRENCH.x && i.x <= WRENCH.x + WRENCH.w && i.y >= WRENCH.y && i.y <= WRENCH.y + WRENCH.h) {
      this.armed = !this.armed;
      this.app.audio.play('click');
      return;
    }
    const at = this.machineAt(i.x, i.y);
    if (at < 0) return;
    if (this.armed) {
      this.accuse(at);
      return;
    }
    if (!this.revealed.has(at)) {
      this.revealed.add(at);
      this.left -= INSPECT_COST;
      this.app.audio.play('whirr');
    }
  }

  private machineAt(x: number, y: number): number {
    if (y < ROW_Y - 10 || y > ROW_Y + LAYOUT.cell + 10) return -1;
    for (let i = 0; i < this.records.length; i++) {
      const sx = slotX(i);
      if (x >= sx - 6 && x <= sx + LAYOUT.cell + 6) return i;
    }
    return -1;
  }
}
