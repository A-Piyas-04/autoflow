import { LAYOUT, P } from '../../art/palette';
import type { Ctx } from '../../art/shapes';
import { circle, lerp, outline, panel, roundRect, text } from '../../art/shapes';
import { Rng } from '../../core/rng';
import type { Intent, Scene, SceneCtx } from '../../core/scene';
import { showBanner, newBanner, drawBanner } from '../../ui/banner';
import { drawGameOver } from '../../ui/gameover';
import { drawStatusBar } from '../../ui/statusbar';
import { award, isOver, newScore, strike } from '../../scenes/line/score';
import { WAVE_MS } from '../../scenes/line/waves';

type SlotId = 'cabinet' | 'calendar' | 'agent' | 'bin';
type CardType = { id: string; glyph: string; slot: SlotId; colour(): string };

const TYPES: readonly CardType[] = [
  { id: 'call', glyph: '☎', slot: 'cabinet', colour: () => P.amber },
  { id: 'mail', glyph: '✉', slot: 'agent', colour: () => P.blue },
  { id: 'booking', glyph: '▤', slot: 'calendar', colour: () => P.green },
  { id: 'junk', glyph: '×', slot: 'bin', colour: () => P.grey },
];
const SLOTS: readonly { id: SlotId; label: string }[] = [
  { id: 'cabinet', label: 'CABINET' },
  { id: 'calendar', label: 'CALENDAR' },
  { id: 'agent', label: 'AGENT' },
  { id: 'bin', label: 'BIN' },
];

const CARD_W = 118;
const CARD_H = 142;
const COUNTER_Y = 230;
const SLOT_Y = 520;
const SLOT_W = 280;
const SLOT_H = 140;
const MAX_QUEUE = 8;
const AUTOMATION_MS = 15_000;

type Card = {
  type: CardType;
  patience: number;
  max: number;
  x: number;
  y: number;
  badge: boolean;
  flying: SlotId | null;
  fly: number;
};

const slotX = (i: number): number => 44 + i * (SLOT_W + 24);
const slotIndex = (id: SlotId): number => SLOTS.findIndex((s) => s.id === id);

/** Triage the inbox. The skill ceiling is chaining automations until the queue eases. */
export class FrontDeskScene implements Scene {
  tickMs = 90;
  private rng = new Rng(1);
  private score = newScore();
  private cards: Card[] = [];
  private autos = new Map<string, number>();
  private wave = 1;
  private waveMs = 0;
  private since = 0;
  private clockMs = 0;
  private held: Card | null = null;
  private px = 0;
  private py = 0;
  private phase: 'run' | 'over' = 'run';
  private banner = newBanner();
  private newBest = false;

  constructor(private readonly app: SceneCtx, private readonly seed: () => number) {}

  enter(): void {
    this.rng = new Rng(this.seed());
    this.score = newScore();
    this.cards = [];
    this.autos.clear();
    this.wave = 1;
    this.waveMs = 0;
    this.since = 0;
    this.clockMs = 0;
    this.held = null;
    this.phase = 'run';
    this.newBest = false;
    this.banner = newBanner();
    showBanner(this.banner, 'FRONT DESK', 'DRAG EACH CARD TO ITS SLOT');
  }

  exit(): void {
    this.app.store.flush();
  }

  private patienceMs(): number {
    return Math.max(3500, 9000 - (this.wave - 1) * 610);
  }
  private spawnMs(): number {
    return Math.max(700, 2600 - (this.wave - 1) * 190);
  }

  update(): void {
    const dt = this.tickMs;
    this.banner.left = Math.max(0, this.banner.left - dt);
    if (this.phase === 'over') return;
    this.clockMs += dt;
    this.waveMs += dt;
    this.since += dt;

    for (const [k, v] of this.autos) {
      if (v - dt <= 0) this.autos.delete(k);
      else this.autos.set(k, v - dt);
    }
    if (this.since >= this.spawnMs() && this.cards.length < MAX_QUEUE) {
      this.since = 0;
      const type = this.rng.pick(TYPES);
      const badge = this.wave >= 3 && this.rng.chance(0.22) && !this.autos.has(type.id);
      this.cards.push({ type, patience: this.patienceMs(), max: this.patienceMs(), x: LAYOUT.width + 80, y: COUNTER_Y, badge, flying: null, fly: 0 });
    }

    for (let i = this.cards.length - 1; i >= 0; i--) {
      const c = this.cards[i];
      const target = 60 + i * (CARD_W + 14);
      c.x = lerp(c.x, target, 0.22);
      if (c.flying !== null) {
        c.fly = Math.min(1, c.fly + dt / 420);
        if (c.fly >= 1) {
          this.cards.splice(i, 1);
          this.resolve(c, c.flying, true);
        }
        continue;
      }
      if (c === this.held) continue;
      if (this.autos.has(c.type.id) && !c.badge) {
        c.flying = c.type.slot;
        continue;
      }
      c.patience -= dt;
      if (c.patience <= 0) {
        this.cards.splice(i, 1);
        strike(this.score);
        this.app.audio.play('buzz');
      }
    }
    if (this.waveMs >= WAVE_MS) {
      this.wave++;
      this.waveMs = 0;
      showBanner(this.banner, 'WAVE ' + this.wave, this.wave === 3 ? 'NEW · AUTOMATE BADGE' : '');
      this.app.audio.play('riser');
    }
    if (isOver(this.score)) {
      this.phase = 'over';
      this.newBest = this.score.score > this.app.save.best.frontdesk;
      this.app.store.recordRun('frontdesk', this.score.score, Date.now());
      this.app.audio.play('buzz');
    }
  }

  private resolve(c: Card, into: SlotId, auto: boolean): void {
    const ok = c.type.slot === into;
    award(this.score, ok);
    this.app.audio.play(ok ? 'chime' : 'buzz');
    if (ok && c.badge && !auto) {
      this.autos.set(c.type.id, AUTOMATION_MS);
      this.app.audio.play('riser');
    }
  }

  render(ctx: Ctx, alpha: number): void {
    ctx.fillStyle = P.slate900;
    ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
    drawStatusBar(ctx, {
      score: this.score.score, best: this.app.save.best.frontdesk, wave: this.wave,
      combo: this.score.combo, strikes: this.score.strikes, queue: [], waveProgress: this.waveMs / WAVE_MS,
    });
    ctx.fillStyle = P.slate800;
    ctx.fillRect(0, COUNTER_Y + CARD_H + 10, LAYOUT.width, 10);

    for (let i = 0; i < SLOTS.length; i++) {
      const s = SLOTS[i];
      const live = Array.from(this.autos.keys()).some((k) => TYPES.some((t) => t.id === k && t.slot === s.id));
      panel(ctx, slotX(i), SLOT_Y, SLOT_W, SLOT_H, live ? P.slate600 : P.slate800);
      text(ctx, s.label, slotX(i) + SLOT_W / 2, SLOT_Y + 34, 16, live ? P.amber : P.cream, 'center', 800, 2);
      const t = TYPES.find((ty) => ty.slot === s.id);
      if (t) {
        circle(ctx, slotX(i) + SLOT_W / 2, SLOT_Y + 84, 26, t.colour());
        ctx.beginPath();
        ctx.arc(slotX(i) + SLOT_W / 2, SLOT_Y + 84, 26, 0, Math.PI * 2);
        outline(ctx);
        text(ctx, t.glyph, slotX(i) + SLOT_W / 2, SLOT_Y + 85, 24, P.ink, 'center', 800);
      }
      if (live) text(ctx, 'AUTOMATED', slotX(i) + SLOT_W / 2, SLOT_Y + 122, 11, P.amber, 'center', 800, 1.4);
    }

    for (const c of this.cards) {
      let x = c.x;
      let y = c.y;
      if (c === this.held) {
        x = this.px - CARD_W / 2;
        y = this.py - CARD_H / 2;
      } else if (c.flying !== null) {
        const k = Math.min(1, c.fly + alpha * (this.tickMs / 420));
        x = lerp(c.x, slotX(slotIndex(c.flying)) + SLOT_W / 2 - CARD_W / 2, k);
        y = lerp(COUNTER_Y, SLOT_Y + 20, k);
      }
      this.card(ctx, c, x, y, alpha);
    }

    text(ctx, 'ESC · TOWN', 18, LAYOUT.height - 14, 12, P.grey, 'left', 800, 1.2);
    drawBanner(ctx, { left: this.banner.left - alpha * this.tickMs, title: this.banner.title, sub: this.banner.sub });
    if (this.phase === 'over') {
      drawGameOver(ctx, { title: 'DESK CLOSED', score: this.score.score, best: this.app.save.best.frontdesk, fresh: this.newBest });
    }
  }

  private card(ctx: Ctx, c: Card, x: number, y: number, alpha: number): void {
    roundRect(ctx, x, y, CARD_W, CARD_H, 10);
    ctx.fillStyle = P.cream;
    ctx.fill();
    outline(ctx);
    roundRect(ctx, x + 6, y + 6, CARD_W - 12, 30, 6);
    ctx.fillStyle = c.type.colour();
    ctx.fill();
    outline(ctx);
    text(ctx, c.type.id.toUpperCase(), x + CARD_W / 2, y + 21, 12, P.ink, 'center', 800, 1);
    text(ctx, c.type.glyph, x + CARD_W / 2, y + 74, 40, P.ink, 'center', 800);
    const left = Math.max(0, (c.patience - alpha * this.tickMs) / c.max);
    roundRect(ctx, x + 10, y + CARD_H - 26, CARD_W - 20, 12, 6);
    ctx.fillStyle = P.slate700;
    ctx.fill();
    roundRect(ctx, x + 10, y + CARD_H - 26, (CARD_W - 20) * left, 12, 6);
    ctx.fillStyle = left > 0.4 ? P.green : left > 0.18 ? P.amber : P.red;
    ctx.fill();
    roundRect(ctx, x + 10, y + CARD_H - 26, CARD_W - 20, 12, 6);
    outline(ctx);
    if (c.badge) {
      roundRect(ctx, x + 8, y + 40, CARD_W - 16, 20, 5);
      ctx.fillStyle = P.violet;
      ctx.fill();
      outline(ctx);
      text(ctx, 'AUTOMATE', x + CARD_W / 2, y + 50, 10, P.ink, 'center', 800, 1);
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
    if (i.t === 'POINTER_DOWN') {
      this.px = i.x;
      this.py = i.y;
      for (let k = this.cards.length - 1; k >= 0; k--) {
        const c = this.cards[k];
        if (c.flying === null && i.x >= c.x && i.x <= c.x + CARD_W && i.y >= c.y && i.y <= c.y + CARD_H) {
          this.held = c;
          this.app.audio.play('click');
          return;
        }
      }
    } else if (i.t === 'POINTER_MOVE') {
      this.px = i.x;
      this.py = i.y;
    } else if (i.t === 'POINTER_UP') {
      const held = this.held;
      this.held = null;
      if (!held) return;
      for (let k = 0; k < SLOTS.length; k++) {
        if (i.x >= slotX(k) && i.x <= slotX(k) + SLOT_W && i.y >= SLOT_Y && i.y <= SLOT_Y + SLOT_H) {
          this.cards.splice(this.cards.indexOf(held), 1);
          this.resolve(held, SLOTS[k].id, false);
          return;
        }
      }
    }
  }
}
