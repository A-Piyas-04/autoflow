import { LAYOUT } from '../../art/palette';
import type { Ctx } from '../../art/shapes';
import type { Intent, Scene, SceneCtx } from '../../core/scene';
import { TIP_MS, showBanner } from '../../ui/banner';
import { TRAY_Y, trayHit } from '../../ui/tray';
import { kind, kindsAtWave } from '../../data/kinds';
import { term } from '../../data/terms';
import { INLET, cellAt, cellCX, cellCY, tickGrid } from './grid';
import type { Dir } from './grid';
import { schedule, strikeGlitch, tap } from './glitch';
import { TRAY_ORDER, machine } from './machines';
import type { MachineId } from './machines';
import { paintChrome, renderLine } from './render';
import { isCorrect, isOver, award, strike } from './score';
import { spawnTick } from './spawner';
import { UNLOCK_LABEL, WAVE_MS, waveConfig } from './waves';
import { addCrates, burst, grantTray, newRun } from './state';
import type { LineRun } from './state';

export class LineScene implements Scene {
  tickMs = 600;
  private run: LineRun;
  private chrome: HTMLCanvasElement | null = null;

  constructor(private readonly app: SceneCtx, private readonly seed: () => number) {
    this.run = newRun(seed());
  }

  enter(): void {
    this.run = newRun(this.seed());
    this.tickMs = this.run.cfg.tickMs;
  }

  exit(): void {
    this.app.store.flush();
  }

  update(): void {
    const run = this.run;
    const dt = this.tickMs;
    run.banner.left = Math.max(0, run.banner.left - dt);
    run.tip.left = Math.max(0, run.tip.left - dt);
    run.shake = Math.max(0, run.shake - dt);
    run.vignette = Math.max(0, run.vignette - dt);
    if (run.phase === 'over') return;

    run.grid.events.length = 0;
    tickGrid(run.grid);
    spawnTick(run.grid, run.sp, run.cfg, run.rng);
    this.consumeEvents();
    run.clockMs += dt;
    run.waveMs += dt;

    if (run.clockMs >= run.glitch.nextAt) {
      const at = strikeGlitch(run.grid, run.rng);
      if (at >= 0) this.app.audio.play('whirr');
      schedule(run.glitch, run.cfg, run.rng, run.clockMs);
    }
    if (run.waveMs >= WAVE_MS) this.nextWave();
    if (isOver(run.score)) this.endRun();
  }

  private consumeEvents(): void {
    const run = this.run;
    for (const e of run.grid.events) {
      if (e.t === 'stamp') {
        this.app.audio.play('thunk');
      } else if (e.t === 'jam') {
        strike(run.score);
        this.punish(cellCX(INLET), cellCY(INLET));
      } else if (e.t === 'resolve') {
        const ok = isCorrect(e.parcel, e.dest);
        award(run.score, ok);
        if (ok) {
          this.app.audio.play('chime', 1 + run.score.combo * 0.04);
          burst(run, cellCX(e.cell), cellCY(e.cell), kind(e.parcel.kind).colour(), 5);
        } else {
          this.punish(cellCX(e.cell), cellCY(e.cell));
        }
      }
    }
  }

  private punish(x: number, y: number): void {
    const run = this.run;
    this.app.audio.play('buzz');
    run.shake = 180;
    run.vignette = 400;
    burst(run, x, y, kind('complaint').colour(), 6);
  }

  private nextWave(): void {
    const run = this.run;
    run.wave++;
    run.waveMs = 0;
    run.cfg = waveConfig(run.wave);
    this.tickMs = run.cfg.tickMs;
    grantTray(run, run.wave);
    addCrates(run, run.cfg.blockedTiles);
    schedule(run.glitch, run.cfg, run.rng, run.clockMs);
    showBanner(run.banner, 'WAVE ' + run.wave, UNLOCK_LABEL[run.wave] ?? '');
    this.app.audio.play('riser');
  }

  private endRun(): void {
    const run = this.run;
    run.phase = 'over';
    const best = this.app.save.best.line;
    run.newBest = run.score.score > best;
    this.app.store.recordRun('line', run.score.score, Date.now());
    this.app.audio.play('buzz');
  }

  render(ctx: Ctx, alpha: number): void {
    if (this.run.chromeDirty || this.chrome === null) {
      this.chrome = this.chrome ?? document.createElement('canvas');
      this.chrome.width = LAYOUT.width;
      this.chrome.height = LAYOUT.height;
      const c = this.chrome.getContext('2d');
      if (c) paintChrome(c, this.run);
      this.run.chromeDirty = false;
    }
    renderLine(ctx, this.run, this.chrome, alpha, this.app.save.best.line, this.app.reducedMotion());
  }

  onInput(i: Intent): void {
    const run = this.run;
    if (i.t === 'RESTART') {
      if (run.phase === 'over') this.enter();
      return;
    }
    if (i.t === 'BACK') {
      this.app.goto('hub');
      return;
    }
    if (i.t === 'MUTE') {
      this.app.audio.muted = !this.app.audio.muted;
      this.app.save.options.sound = !this.app.audio.muted;
      this.app.store.flush();
      return;
    }
    if (run.phase === 'over') return;
    if (i.t === 'SELECT_TRAY') this.select(i.slot);
    else if (i.t === 'ROTATE') this.rotate();
    else if (i.t === 'CYCLE') this.cycleLamp();
    else if (i.t === 'REMOVE') this.remove(run.cursor);
    else if (i.t === 'POINTER_MOVE') this.move(i.x, i.y, i.down);
    else if (i.t === 'POINTER_UP') run.painting = false;
    else if (i.t === 'POINTER_DOWN') this.press(i.x, i.y, i.right);
  }

  private select(slot: number): void {
    const id = TRAY_ORDER[slot];
    if (id) {
      this.run.selected = id;
      this.app.audio.play('click');
    }
  }

  private move(x: number, y: number, down: boolean): void {
    const run = this.run;
    run.px = x;
    run.py = y;
    const at = cellAt(x, y);
    run.cursor = at;
    if (!down || !run.painting || run.selected !== 'belt' || at < 0 || at === run.paintFrom) return;
    const from = run.paintFrom;
    const dx = (at % LAYOUT.cols) - (from % LAYOUT.cols);
    const dy = Math.floor(at / LAYOUT.cols) - Math.floor(from / LAYOUT.cols);
    if (Math.abs(dx) + Math.abs(dy) !== 1) {
      run.paintFrom = at;
      return;
    }
    const dir = (dx === 1 ? 0 : dx === -1 ? 2 : dy === 1 ? 1 : 3) as Dir;
    this.place(from, 'belt', dir);
    this.place(at, 'belt', dir);
    run.paintFrom = at;
  }

  private press(x: number, y: number, right: boolean): void {
    const run = this.run;
    if (y >= TRAY_Y) {
      const hit = trayHit(x, y, false);
      if (hit) {
        run.selected = hit;
        this.app.audio.play('click');
      }
      return;
    }
    const at = cellAt(x, y);
    if (at < 0) return;
    if (right) {
      this.remove(at);
      return;
    }
    const cell = run.grid.cells[at];
    if (cell.fault !== null) {
      const res = tap(run.grid, at);
      this.app.audio.play(res === 'fixed' ? 'chime' : 'click');
      return;
    }
    if (cell.kind === 'empty') {
      run.painting = run.selected === 'belt';
      run.paintFrom = at;
      this.place(at, run.selected, cell.dir);
    }
  }

  private place(at: number, id: MachineId, dir: Dir): void {
    const run = this.run;
    const cell = run.grid.cells[at];
    const def = machine(id);
    if (cell.kind === 'machine' && cell.machine === id) {
      cell.dir = dir;
      return;
    }
    if (cell.kind !== 'empty') return;
    if (!def.infinite) {
      const have = run.counts[id] ?? 0;
      if (have <= 0) return;
      run.counts[id] = have - 1;
    }
    cell.kind = 'machine';
    cell.machine = id;
    cell.dir = dir;
    cell.lamp = run.cfg.kinds[0] ?? 'order';
    run.chromeDirty = true;
    this.app.audio.play('click');
    this.teach(def.term, at);
  }

  private teach(id: string | null, at: number): void {
    if (id === null) return;
    const t = term(id);
    if (!t) return;
    this.app.store.markTerm(id);
    if (this.app.store.firstSighting(id)) {
      this.run.tip = { left: TIP_MS, text: t.tip, cell: at };
    }
  }

  private remove(at: number): void {
    const run = this.run;
    if (at < 0) return;
    const cell = run.grid.cells[at];
    if (cell.kind !== 'machine' || cell.machine === null || cell.parcel !== null) return;
    const def = machine(cell.machine);
    if (!def.infinite) run.counts[cell.machine] = (run.counts[cell.machine] ?? 0) + 1;
    cell.kind = 'empty';
    cell.machine = null;
    cell.fault = null;
    cell.badStamp = null;
    cell.taps = 0;
    run.chromeDirty = true;
    this.app.audio.play('click');
  }

  private cycleLamp(): void {
    const run = this.run;
    if (run.cursor < 0) return;
    const cell = run.grid.cells[run.cursor];
    if (cell.machine !== 'gate') return;
    const kinds = kindsAtWave(run.wave);
    const i = kinds.indexOf(cell.lamp);
    cell.lamp = kinds[(i + 1) % kinds.length];
    this.app.audio.play('click');
  }

  private rotate(): void {
    const run = this.run;
    if (run.cursor < 0) return;
    const cell = run.grid.cells[run.cursor];
    if (cell.machine === null || !machine(cell.machine).rotatable) return;
    cell.dir = ((cell.dir + 1) % 4) as Dir;
    this.app.audio.play('click');
  }
}
