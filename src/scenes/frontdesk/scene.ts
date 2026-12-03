import type { Intent, Scene, SceneCtx } from '../../core/scene';
import type { DeskView } from '../../core/views';
import { showBanner } from '../../ui/banner';
import { newHudModel } from '../../ui/hud';
import type { HudModel } from '../../ui/hud';
import { award, isOver, strike } from '../line/score';
import { WAVE_MS } from '../line/waves';
import { AUTOMATION_MS, COUNTER_Y, MAX_QUEUE, QUEUE_Z, SLOTS, SLOT_Z, TYPES, newDesk, queueX } from './state';
import type { Card, DeskState, SlotId } from './state';

const CARD_W = 1.3;
const SLOT_W = 3.0;

/** Triage the inbox. The skill ceiling is chaining automations until the queue eases. */
export class FrontDeskScene implements Scene {
  tickMs = 90;
  readonly pickY = COUNTER_Y;
  private d: DeskState;
  private readonly model = newHudModel();

  constructor(private readonly app: SceneCtx, private readonly view: DeskView, private readonly seed: () => number) {
    this.d = newDesk(seed());
  }

  enter(): void {
    this.d = newDesk(this.seed());
    showBanner(this.d.banner, 'FRONT DESK', 'DRAG EACH CARD TO ITS SLOT');
    this.view.show();
  }

  exit(): void {
    this.app.store.flush();
  }

  private patienceMs(): number {
    return Math.max(3500, 9000 - (this.d.wave - 1) * 610);
  }
  private spawnMs(): number {
    return Math.max(700, 2600 - (this.d.wave - 1) * 190);
  }

  update(): void {
    const d = this.d;
    const dt = this.tickMs;
    d.banner.left = Math.max(0, d.banner.left - dt);
    if (d.phase === 'over') return;
    d.clockMs += dt;
    d.waveMs += dt;
    d.since += dt;

    for (const [k, v] of d.autos) {
      if (v - dt <= 0) d.autos.delete(k);
      else d.autos.set(k, v - dt);
    }
    if (d.since >= this.spawnMs() && d.cards.length < MAX_QUEUE) {
      d.since = 0;
      const type = d.rng.pick(TYPES);
      const badge = d.wave >= 3 && d.rng.chance(0.22) && !d.autos.has(type.id);
      const max = this.patienceMs();
      d.cards.push({ type, patience: max, max, x: 9, z: QUEUE_Z, badge, flying: null, fly: 0, held: false });
    }

    for (let i = d.cards.length - 1; i >= 0; i--) {
      const c = d.cards[i];
      c.x += (queueX(i) - c.x) * 0.22;
      if (c.flying !== null) {
        c.fly = Math.min(1, c.fly + dt / 420);
        if (c.fly >= 1) {
          d.cards.splice(i, 1);
          this.resolve(c, c.flying, true);
        }
        continue;
      }
      if (c.held) continue;
      if (d.autos.has(c.type.id) && !c.badge) {
        c.flying = c.type.slot;
        continue;
      }
      c.patience -= dt;
      if (c.patience <= 0) {
        d.cards.splice(i, 1);
        strike(d.score);
        this.app.audio.play('buzz');
      }
    }
    if (d.waveMs >= WAVE_MS) {
      d.wave++;
      d.waveMs = 0;
      showBanner(d.banner, 'WAVE ' + d.wave, d.wave === 3 ? 'NEW · AUTOMATE BADGE' : '');
      this.app.audio.play('riser');
    }
    if (isOver(d.score)) {
      d.phase = 'over';
      d.newBest = d.score.score > this.app.save.best.frontdesk;
      this.app.store.recordRun('frontdesk', d.score.score, Date.now());
      this.app.audio.play('buzz');
    }
  }

  private resolve(c: Card, into: SlotId, auto: boolean): void {
    const ok = c.type.slot === into;
    award(this.d.score, ok);
    this.app.audio.play(ok ? 'chime' : 'buzz');
    if (ok && c.badge && !auto) {
      this.d.autos.set(c.type.id, AUTOMATION_MS);
      this.app.audio.play('riser');
    }
  }

  render(alpha: number): void {
    this.view.sync(this.d, alpha, this.app.reducedMotion());
  }

  hud(): HudModel {
    const d = this.d;
    const m = this.model;
    m.score = d.score.score;
    m.best = Math.max(this.app.save.best.frontdesk, d.score.score);
    m.wave = d.wave;
    m.combo = d.score.combo;
    m.strikes = d.score.strikes;
    m.waveProgress = d.waveMs / WAVE_MS;
    m.queue = [];
    m.tray = null;
    m.banner = d.banner;
    m.over.show = d.phase === 'over';
    m.over.title = 'DESK CLOSED';
    m.over.fresh = d.newBest;
    m.hint = d.wave < 2 ? 'DRAG A CARD ONTO THE RIGHT SLOT' : '';
    m.cornerLeft = 'ESC · TOWN';
    m.cornerRight = 'AUTOMATE BADGES CLEAR A WHOLE TYPE';
    m.ticket = null;
    m.timer = -1;
    m.action = null;
    m.showStats = true;
    return m;
  }

  onInput(i: Intent): void {
    const d = this.d;
    if (i.t === 'BACK') {
      this.app.goto('hub');
      return;
    }
    if (i.t === 'RESTART') {
      if (d.phase === 'over') this.enter();
      return;
    }
    if (i.t === 'MUTE') {
      this.app.audio.muted = !this.app.audio.muted;
      return;
    }
    if (d.phase === 'over') return;
    if (i.t === 'POINTER_DOWN') this.grab(i.x, i.y);
    else if (i.t === 'POINTER_MOVE') {
      d.px = i.x;
      d.pz = i.y;
    } else if (i.t === 'POINTER_UP') this.drop(i.x, i.y);
  }

  private grab(wx: number, wz: number): void {
    const d = this.d;
    d.px = wx;
    d.pz = wz;
    for (let k = d.cards.length - 1; k >= 0; k--) {
      const c = d.cards[k];
      if (c.flying === null && Math.abs(wx - c.x) < CARD_W / 2 && Math.abs(wz - c.z) < 1.4) {
        c.held = true;
        d.held = c;
        this.app.audio.play('click');
        return;
      }
    }
  }

  private drop(wx: number, wz: number): void {
    const d = this.d;
    const held = d.held;
    d.held = null;
    if (!held) return;
    held.held = false;
    if (Math.abs(wz - SLOT_Z) < 1.5) {
      for (const s of SLOTS) {
        if (Math.abs(wx - s.x) < SLOT_W / 2) {
          d.cards.splice(d.cards.indexOf(held), 1);
          this.resolve(held, s.id, false);
          return;
        }
      }
    }
  }
}
