import type { Intent, Scene, SceneCtx } from '../../core/scene';
import type { ShopView } from '../../core/views';
import { showBanner } from '../../ui/banner';
import { newHudModel } from '../../ui/hud';
import type { HudModel } from '../../ui/hud';
import { award, isOver, strike } from '../line/score';
import { WAVE_MS } from '../line/waves';
import { BENCH_Y, SLOT_STEP, loadCase, newShop, slotX } from './state';
import type { ShopState } from './state';

const INSPECT_COST = 1500;

/** Short deduction bursts: read the symptom, inspect, accuse. Never require a guess. */
export class PatchShopScene implements Scene {
  tickMs = 100;
  readonly pickY = BENCH_Y;
  private s: ShopState;
  private readonly model = newHudModel();

  constructor(private readonly app: SceneCtx, private readonly view: ShopView, private readonly seed: () => number) {
    this.s = newShop(seed());
  }

  enter(): void {
    this.s = newShop(this.seed());
    showBanner(this.s.banner, 'PATCH SHOP', 'INSPECT, THEN ACCUSE');
    this.view.show();
  }

  exit(): void {
    this.app.store.flush();
  }

  update(): void {
    const s = this.s;
    const dt = this.tickMs;
    s.banner.left = Math.max(0, s.banner.left - dt);
    if (s.phase === 'over') return;
    s.clockMs += dt;
    s.waveMs += dt;
    s.left -= dt;
    if (s.left <= 0) {
      strike(s.score);
      this.app.audio.play('buzz');
      loadCase(s);
    }
    if (s.waveMs >= WAVE_MS) {
      s.wave++;
      s.waveMs = 0;
      showBanner(s.banner, 'WAVE ' + s.wave, 'LESS TIME ON THE CLOCK');
      this.app.audio.play('riser');
    }
    if (isOver(s.score)) {
      s.phase = 'over';
      s.newBest = s.score.score > this.app.save.best.patchshop;
      this.app.store.recordRun('patchshop', s.score.score, Date.now());
      this.app.audio.play('buzz');
    }
  }

  render(alpha: number): void {
    this.view.sync(this.s, alpha, this.app.reducedMotion());
  }

  hud(): HudModel {
    const s = this.s;
    const m = this.model;
    m.score = s.score.score;
    m.best = Math.max(this.app.save.best.patchshop, s.score.score);
    m.wave = s.wave;
    m.combo = s.score.combo;
    m.strikes = s.score.strikes;
    m.waveProgress = s.waveMs / WAVE_MS;
    m.queue = [];
    m.tray = null;
    m.banner = s.banner;
    m.over.show = s.phase === 'over';
    m.over.title = 'SHOP SHUT';
    m.over.fresh = s.newBest;
    m.hint = 'CLICK A MACHINE TO INSPECT · COSTS 1.5s';
    m.cornerLeft = 'ESC · TOWN';
    m.cornerRight = 'W · WRENCH';
    m.ticket = s.row.symptom;
    m.timer = s.left / s.max;
    m.action = { label: s.armed ? 'ACCUSE' : 'WRENCH', armed: s.armed };
    m.showStats = true;
    return m;
  }

  private accuse(i: number): void {
    const ok = i === this.s.row.culprit;
    award(this.s.score, ok);
    this.app.audio.play(ok ? 'chime' : 'buzz');
    if (ok) loadCase(this.s);
    else this.s.armed = false;
  }

  onInput(i: Intent): void {
    const s = this.s;
    if (i.t === 'BACK') {
      this.app.goto('hub');
      return;
    }
    if (i.t === 'RESTART') {
      if (s.phase === 'over') this.enter();
      return;
    }
    if (i.t === 'MUTE') {
      this.app.audio.muted = !this.app.audio.muted;
      return;
    }
    if (s.phase === 'over') return;
    if (i.t === 'ACTION') {
      s.armed = !s.armed;
      this.app.audio.play('click');
      return;
    }
    if (i.t === 'POINTER_MOVE') {
      s.hover = this.machineAt(i.x, i.y);
      return;
    }
    if (i.t !== 'POINTER_DOWN') return;
    const at = this.machineAt(i.x, i.y);
    if (at < 0) return;
    if (s.armed) {
      this.accuse(at);
      return;
    }
    if (!s.revealed[at]) {
      s.revealed[at] = true;
      s.left -= INSPECT_COST;
      this.app.audio.play('whirr');
    }
  }

  private machineAt(wx: number, wz: number): number {
    if (Math.abs(wz) > 1.3) return -1;
    for (let i = 0; i < 5; i++) if (Math.abs(wx - slotX(i)) < SLOT_STEP / 2) return i;
    return -1;
  }
}
