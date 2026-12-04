import type { SfxName } from '../../core/audio';
import type { Intent, Scene, SceneCtx } from '../../core/scene';
import { nullView } from '../../core/views';
import type { View } from '../../core/views';
import { APP_LIST } from './apps';
import type { AppId } from './apps';
import { nodeAt, press, removeAt } from './controls';
import { LEVELS } from './levels';
import { LEAVE_TICKS, newFront, rebootFront, stepFront } from './front';
import type { Front, MenuFocus } from './front';
import { allResolved, drop, step, TICK_MS } from './sim';
import type { SimEvents } from './sim';
import { connect, newRun, resetTraffic } from './state';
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
  private readonly events: SimEvents;
  private readonly dropItem = (i: Item): void => drop(this.run, i, this.events);

  constructor(private readonly app: SceneCtx, private readonly view: View<FlowRun>, private readonly home: View<Front> = nullView()) {
    this.run = newRun(this.firstOpen());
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

  enter(): void {
    this.view.show();
    this.home.show();
    this.toHome();
  }

  /** True on the title screen and the request list: the machine room, not the board. */
  inFront = (): boolean => this.run.phase === 'home' || this.run.phase === 'map';

  exit(): void {}

  update(): void {
    const r = this.run;
    if (this.inFront()) {
      if (stepFront(this.front)) this.openLevel(this.front.target);
      return;
    }
    if (r.phase !== 'intro' && r.phase !== 'run') return;
    step(r, this.events);
    if (!allResolved(r)) return;
    if (r.phase === 'intro') {
      this.introBad = r.outcomes.filter((o) => !o.ok).length;
      r.phase = 'brief';
      r.rev++;
      return;
    }
    const ok = r.outcomes.filter((o) => o.ok).length;
    r.result = { pass: ok === r.outcomes.length, ok, total: r.outcomes.length };
    r.phase = 'result';
    r.rev++;
    if (r.result.pass) this.app.store.markDone(r.level.id);
    this.app.audio.play(r.result.pass ? 'riser' : 'buzz');
  }

  render(alpha: number): void {
    if (this.inFront()) this.home.sync(this.front, alpha, this.app.reducedMotion());
    else this.view.sync(this.run, alpha, this.app.reducedMotion());
  }

  // ── actions the heads-up display calls ───────────────────────────────

  openLevel(i: number): void {
    if (!this.isOpen(i)) return;
    this.run = newRun(i);
    this.run.phase = 'intro';
    resetTraffic(this.run, this.run.batch.length);
    this.app.audio.play('click');
  }

  /** Skip the rest of the problem replay. */
  skipIntro(): void {
    if (this.run.phase !== 'intro') return;
    this.introBad = Math.max(1, this.run.outcomes.filter((o) => o.done && !o.ok).length);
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
    if (!this.inFront()) rebootFront(this.front);
    this.run.phase = 'map';
    this.run.rev++;
  }

  toHome(): void {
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
  sound(n: SfxName): void {
    this.app.audio.play(n);
  }

  look(x: number, y: number): void {
    this.front.look.x = x;
    this.front.look.y = y;
  }

  /** Zoom into the machine, then open the level. Instant when motion is reduced. */
  launch(i: number): void {
    if (!this.isOpen(i) || this.front.leave > 0) return;
    this.app.audio.play('warp');
    if (this.app.reducedMotion()) return this.openLevel(i);
    this.front.target = i;
    this.front.leave = LEAVE_TICKS;
  }

  select(a: AppId): void {
    const r = this.run;
    r.selected = r.selected === a || (r.stock[a] ?? 0) <= 0 ? null : a;
    r.rev++;
    this.app.audio.play('click');
  }

  /** The palette in table order: everything the level offers, plus anything unlocked. */
  palette(): AppId[] {
    return APP_LIST.map((a) => a.id).filter((id) => this.run.stock[id] !== undefined);
  }

  // ── pointer and keys ─────────────────────────────────────────────────

  onInput(i: Intent): void {
    const r = this.run;
    const editing = r.phase === 'build' || r.phase === 'run';
    if (i.t === 'POINTER_MOVE') {
      r.hover.x = i.x;
      r.hover.z = i.y;
      if (r.drag) {
        r.drag.x = i.x;
        r.drag.z = i.y;
      }
    } else if (i.t === 'POINTER_DOWN' && editing) {
      if (i.right) removeAt(r, i.x, i.y, this.app.audio, this.dropItem);
      else press(r, i.x, i.y, this.app.audio);
    } else if (i.t === 'POINTER_UP' && r.drag) {
      const target = nodeAt(r, i.x, i.y);
      if (target && connect(r, r.drag.from, r.drag.port, target.id)) {
        r.wired = true;
        this.app.audio.play('pop', 1.3);
      }
      r.drag = null;
    } else if (i.t === 'REMOVE' && editing) {
      removeAt(r, r.hover.x, r.hover.z, this.app.audio, this.dropItem);
    } else if (i.t === 'SELECT_TRAY') {
      const id = this.palette()[i.slot];
      if (id && editing) this.select(id);
    } else this.key(i);
  }

  private key(i: Intent): void {
    const p = this.run.phase;
    if (this.inFront() && (i.t === 'ACTION' || i.t === 'RESTART')) {
      this.launch(this.firstOpen());
    } else if (i.t === 'ACTION') {
      if (p === 'run') this.stop();
      else this.play();
    } else if (i.t === 'RESTART') {
      if (p === 'intro') this.skipIntro();
      else if (p === 'brief') this.closeBrief();
      else if (p === 'result') {
        if (this.run.result?.pass) this.next();
        else this.stop();
      }
    } else if (i.t === 'BACK') {
      if (this.run.selected) this.run.selected = null;
      else if (p === 'map') this.toHome();
      else if (p !== 'home') this.toMap();
    } else if (i.t === 'MUTE') {
      this.app.audio.muted = !this.app.audio.muted;
    }
  }
}
