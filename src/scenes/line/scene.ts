import type { Intent, Scene, SceneCtx } from '../../core/scene';
import type { LineView } from '../../core/views';
import { newHudModel } from '../../ui/hud';
import type { HudModel, TraySlot } from '../../ui/hud';
import { showBanner } from '../../ui/banner';
import { kind } from '../../data/kinds';
import { INLET, WX, WZ, cellAtWorld, tickGrid } from './grid';
import type { Dir } from './grid';
import { schedule, strikeGlitch, tap } from './glitch';
import { TRAY_ORDER, machine } from './machines';
import { cycleLampAt, isBelt, placeMachine, removeMachine, rotateAt } from './build';
import { award, isCorrect, isOver, strike } from './score';
import { spawnTick } from './spawner';
import { UNLOCK_LABEL, WAVE_MS, waveConfig } from './waves';
import { addCrates, burst, grantTray, newRun } from './state';
import type { LineRun } from './state';

export class LineScene implements Scene {
  tickMs = 600;
  readonly pickY = 0.2;
  private run: LineRun;
  private readonly model = newHudModel();
  private readonly trayModel: TraySlot[] = TRAY_ORDER.map((id) => ({
    id, label: machine(id).label, count: 0, infinite: machine(id).infinite,
  }));

  constructor(private readonly app: SceneCtx, private readonly view: LineView, private readonly seed: () => number) {
    this.run = newRun(seed());
  }

  enter(): void {
    this.run = newRun(this.seed());
    this.tickMs = this.run.cfg.tickMs;
    this.view.show();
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
      if (strikeGlitch(run.grid, run.rng) >= 0) this.app.audio.play('whirr');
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
        this.punish(WX(INLET), WZ(INLET));
      } else if (e.t === 'resolve') {
        const ok = isCorrect(e.parcel, e.dest);
        award(run.score, ok);
        if (ok) {
          this.app.audio.play('chime', 1 + run.score.combo * 0.04);
          burst(run, WX(e.cell), WZ(e.cell), kind(e.parcel.kind).colour(), 6);
        } else {
          this.punish(WX(e.cell), WZ(e.cell));
        }
      }
    }
  }

  private punish(x: number, z: number): void {
    const run = this.run;
    this.app.audio.play('buzz');
    run.shake = 180;
    run.vignette = 400;
    burst(run, x, z, kind('complaint').colour(), 7);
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
    run.newBest = run.score.score > this.app.save.best.line;
    this.app.store.recordRun('line', run.score.score, Date.now());
    this.app.audio.play('buzz');
  }

  render(alpha: number): void {
    this.view.sync(this.run, alpha, this.app.reducedMotion());
  }

  hud(): HudModel {
    const run = this.run;
    const m = this.model;
    m.score = run.score.score;
    m.best = Math.max(this.app.save.best.line, run.score.score);
    m.wave = run.wave;
    m.combo = run.score.combo;
    m.strikes = run.score.strikes;
    m.waveProgress = run.waveMs / WAVE_MS;
    m.queue = run.sp.queue;
    for (const slot of this.trayModel) slot.count = run.counts[slot.id] ?? 0;
    m.tray = this.trayModel;
    m.selected = run.selected;
    m.banner = run.banner;
    m.tip = run.tip;
    m.over.show = run.phase === 'over';
    m.over.title = 'LINE DOWN';
    m.over.fresh = run.newBest;
    m.hint = '';
    m.cornerLeft = 'ESC · TOWN';
    m.cornerRight = 'R ROTATE · C LAMP · X REMOVE';
    m.ticket = null;
    m.timer = -1;
    m.showStats = true;
    m.flash = run.vignette / 400;
    m.action = null;
    return m;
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
    else if (i.t === 'ROTATE') rotateAt(run, this.app);
    else if (i.t === 'CYCLE') cycleLampAt(run, this.app);
    else if (i.t === 'REMOVE') removeMachine(run, this.app, run.cursor);
    else if (i.t === 'POINTER_MOVE') this.move(i.x, i.y, i.down);
    else if (i.t === 'POINTER_UP') run.painting = false;
    else if (i.t === 'POINTER_DOWN') this.press(i.x, i.y, i.right);
  }

  private select(slot: number): void {
    const id = TRAY_ORDER[slot];
    if (!id) return;
    this.run.selected = id;
    this.app.audio.play('click');
  }

  /** Pointer coordinates arrive as world x/z on the board plane. */
  private move(wx: number, wz: number, down: boolean): void {
    const run = this.run;
    const at = cellAtWorld(wx, wz);
    run.cursor = at;
    if (!down || !run.painting || run.selected !== 'belt' || at < 0 || at === run.paintFrom) return;
    const from = run.paintFrom;
    const dx = WX(at) - WX(from);
    const dz = WZ(at) - WZ(from);
    if (Math.abs(dx) + Math.abs(dz) !== 1) {
      run.paintFrom = at;
      return;
    }
    const dir = (dx === 1 ? 0 : dx === -1 ? 2 : dz === 1 ? 1 : 3) as Dir;
    placeMachine(run, this.app, from, 'belt', dir);
    placeMachine(run, this.app, at, 'belt', dir);
    run.paintFrom = at;
  }

  private press(wx: number, wz: number, right: boolean): void {
    const run = this.run;
    const at = cellAtWorld(wx, wz);
    if (at < 0) return;
    if (right) {
      removeMachine(run, this.app, at);
      return;
    }
    const cell = run.grid.cells[at];
    if (cell.fault !== null) {
      this.app.audio.play(tap(run.grid, at) === 'fixed' ? 'chime' : 'click');
      return;
    }
    if (cell.kind === 'empty' || isBelt(run, at)) {
      run.painting = run.selected === 'belt';
      run.paintFrom = at;
      placeMachine(run, this.app, at, run.selected, cell.dir);
    }
  }
}
