import type { SfxName } from '../../core/audio';
import type { Intent, Scene, SceneCtx } from '../../core/scene';
import { nullView } from '../../core/views';
import type { View } from '../../core/views';
import { Board } from './board';
import { key } from './keys';
import { LEVELS } from './levels';
import { LEAVE_TICKS, newFront, rebootFront, stepFront } from './front';
import type { Front, MenuFocus } from './front';
import { allResolved, drop, settle, step, TICK_MS } from './sim';
import type { SimEvents } from './sim';
import { rate, starCount, starTick } from './stars';
import type { Star } from './stars';
import { newRun, resetTraffic } from './state';
import type { FlowRun, Item } from './state';

/**
 * The whole game: pick a client's problem, watch it hurt, build the workflow, run it.
 * Phases: home ⇄ map → intro (the problem, played out) → brief → build ⇄ run → result.
 */
export class FlowScene implements Scene {
  readonly tickMs = TICK_MS;
  readonly pickY = 0.12;
  run: FlowRun;
  /** The title screen and the request list, shown over the 3D machine room. */
  readonly front: Front = newFront();
  /** How many of the intro's messages went wrong: the number on the task card. */
  introBad = 0;
  /** Frozen behind the pause menu: no ticks, no board input. */
  paused = false;
  /** Runs on this visit that ended with a mistake. A clean first run earns a star. */
  failedRuns = 0;
  /** Ticks since the result screen opened: the stars land on it one by one. */
  resultAge = 0;
  stars: Star[] = [];
  private readonly events: SimEvents;
  private readonly dropItem = (i: Item): void => drop(this.run, i, this.events);
  /** Editing the workflow: parts, wires, a node's menu. */
  readonly board: Board;

  constructor(private readonly app: SceneCtx, private readonly view: View<FlowRun>, private readonly home: View<Front> = nullView()) {
    this.run = newRun(this.firstOpen());
    this.board = new Board(() => this.run, app.audio, this.dropItem);
    this.events = {
      onEffect: () => app.audio.play('pop'),
      onError: () => app.audio.play('buzz'),
      onResolve: (o) => app.audio.play(o.ok ? 'chime' : 'thunk', o.ok ? 1 : 0.8),
    };
  }

  /** The first level not yet solved, so a returning player lands where they left off. */
  firstOpen(): number {
    const i = LEVELS.findIndex((l) => !this.app.save.done.includes(l.id));
    return i < 0 ? 0 : i;
  }

  isOpen = (i: number): boolean => i === 0 || this.app.save.done.includes(LEVELS[i - 1].id) || this.isDone(i);
  isDone = (i: number): boolean => this.app.save.done.includes(LEVELS[i].id);
  bestStars = (i: number): number => this.app.save.stars[LEVELS[i].id] ?? 0;

  enter(): void {
    this.view.show();
    this.home.show();
    this.toHome();
  }

  /** True on the title screen and the request list: the machine room, not the board. */
  inFront = (): boolean => this.run.phase === 'home' || this.run.phase === 'map';

  exit(): void {}

  update(): void {
    if (this.paused) return;
    const r = this.run;
    if (this.inFront()) {
      if (stepFront(this.front)) this.openLevel(this.front.target);
      return;
    }
    if (r.phase === 'result') return this.celebrate();
    if (r.phase === 'build' || r.phase === 'brief') settle(r);
    if (r.phase !== 'intro' && r.phase !== 'run') return;
    step(r, this.events);
    if (!allResolved(r)) return;
    if (r.phase === 'intro') {
      this.introBad = r.outcomes.filter((o) => !o.ok).length;
      r.phase = 'brief';
      r.rev++;
      return;
    }
    this.finish();
  }

  /** The run is over: grade it, rate it, keep the best stars. */
  private finish(): void {
    const r = this.run;
    const ok = r.outcomes.filter((o) => o.ok).length;
    r.result = { pass: ok === r.outcomes.length, ok, total: r.outcomes.length };
    r.phase = 'result';
    r.rev++;
    this.resultAge = 0;
    this.stars = rate(r, this.failedRuns);
    if (r.result.pass) {
      this.app.store.markDone(r.level.id);
      this.app.store.award(r.level.id, starCount(this.stars));
    } else this.failedRuns++;
    this.app.audio.play(r.result.pass ? 'riser' : 'buzz');
  }

  /** On the result screen each earned star lands with a rising chime. */
  private celebrate(): void {
    settle(this.run);
    this.resultAge++;
    this.stars.forEach((s, k) => {
      if (s.got && this.resultAge === starTick(k)) this.app.audio.play('star', 1 + k * 0.125);
    });
  }

  render(alpha: number): void {
    if (this.inFront()) this.home.sync(this.front, alpha, this.app.reducedMotion());
    else this.view.sync(this.run, alpha, this.app.reducedMotion());
  }

  // ── actions the heads-up display calls ───────────────────────────────

  openLevel(i: number): void {
    if (!this.isOpen(i)) return;
    this.paused = false;
    this.failedRuns = 0;
    this.stars = [];
    this.run = newRun(i);
    this.run.phase = 'intro';
    resetTraffic(this.run, this.run.batch.length);
    this.app.audio.play('click');
  }

  /** Skip the rest of the problem replay. */
  skipIntro(): void {
    if (this.run.phase !== 'intro') return;
    // Play the rest of the replay silently, so the brief quotes the real damage.
    for (let t = 0; t < 6000 && !allResolved(this.run); t++) step(this.run);
    this.introBad = this.run.outcomes.filter((o) => !o.ok).length;
    this.run.phase = 'brief';
    this.run.rev++;
  }

  closeBrief(): void {
    if (this.run.phase !== 'brief') return;
    resetTraffic(this.run, 0);
    this.run.phase = 'build';
    this.app.audio.play('click');
  }

  play(): void {
    const r = this.run;
    if (r.phase !== 'build' && r.phase !== 'result') return;
    r.phase = 'run';
    r.runs++;
    r.inspect = null;
    resetTraffic(r, r.batch.length);
    this.app.audio.play('whirr');
  }

  /** Back to editing; the feed stays, so the player can read what went wrong. */
  stop(): void {
    const r = this.run;
    if (r.phase !== 'run' && r.phase !== 'result') return;
    r.items = [];
    r.phase = 'build';
    r.rev++;
  }

  next(): void {
    const n = this.run.index + 1;
    if (n < LEVELS.length) this.openLevel(n);
    else this.toMap();
  }

  toMap(): void {
    this.paused = false;
    if (!this.inFront()) rebootFront(this.front);
    this.run.phase = 'map';
    this.run.rev++;
  }

  toHome(): void {
    this.paused = false;
    if (!this.inFront()) rebootFront(this.front);
    this.run.phase = 'home';
    this.run.rev++;
  }

  /** The pointer moved onto a menu item: the machine spins up to match. */
  focusMenu(f: MenuFocus): void {
    if (f && f !== this.front.focus) this.app.audio.play('tick', f === 'level' ? 0.8 : 1);
    this.front.focus = f;
  }

  /** A sound the screens ask for: opening a panel, toggling a setting. */
  sound(n: SfxName, detune = 1): void {
    this.app.audio.play(n, detune);
  }

  look(x: number, y: number): void {
    this.front.look.x = x;
    this.front.look.y = y;
  }

  /** Wipe progress and fly into the first level, tutorial and all. */
  newGame(): void {
    this.app.store.resetProgress();
    this.launch(0);
  }

  /** Zoom into the machine, then open the level. Instant when motion is reduced. */
  launch(i: number): void {
    if (!this.isOpen(i) || this.front.leave > 0) return;
    this.app.audio.play('warp');
    if (this.app.reducedMotion()) return this.openLevel(i);
    this.front.target = i;
    this.front.leave = LEAVE_TICKS;
  }

  // ── the pause menu ───────────────────────────────────────────────────

  pause(): void {
    if (this.inFront() || this.paused) return;
    this.paused = true;
    this.run.drag = null;
    this.app.audio.play('open');
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.app.audio.play('shut');
  }

  /** Clear the board and play this request from its replay again. */
  restart(): void {
    this.openLevel(this.run.index);
  }

  // ── pointer and keys ─────────────────────────────────────────────────

  onInput(i: Intent): void {
    const r = this.run;
    if (this.paused && i.t !== 'BACK' && i.t !== 'PAUSE' && i.t !== 'MUTE') return;
    if (!this.board.pointer(i, r.phase === 'build' || r.phase === 'run')) key(this, i);
  }

  toggleMute(): void {
    this.app.audio.muted = !this.app.audio.muted;
  }
}
