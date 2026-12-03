import { LAYOUT, P } from '../art/palette';
import type { Ctx } from '../art/shapes';
import { circle, outline, roundRect, text } from '../art/shapes';
import { drawBuilding, drawGround, drawSignPost } from '../art/town';
import type { Building } from '../art/town';
import type { Intent, ModeId, Scene, SceneCtx } from '../core/scene';

const HORIZON = 540;

const BUILDINGS: readonly (Building & { mode: ModeId })[] = [
  { mode: 'line', x: 110, y: HORIZON, w: 260, h: 190, label: 'THE LINE', hint: 'BUILD THE FLOW' },
  { mode: 'frontdesk', x: 510, y: HORIZON, w: 260, h: 170, label: 'FRONT DESK', hint: 'TRIAGE THE INBOX' },
  { mode: 'patchshop', x: 910, y: HORIZON, w: 260, h: 180, label: 'PATCH SHOP', hint: 'FIND THE FAULT' },
];

type Toggle = { id: 'sound' | 'reducedMotion' | 'cbPalette'; glyph: string; label: string };
const TOGGLES: readonly Toggle[] = [
  { id: 'sound', glyph: '♪', label: 'SOUND' },
  { id: 'reducedMotion', glyph: '◎', label: 'MOTION' },
  { id: 'cbPalette', glyph: '◑', label: 'COLOUR' },
];

const toggleX = (i: number): number => 36 + i * 56;
const TOGGLE_Y = LAYOUT.height - 52;
const GLOSS = { x: LAYOUT.width - 170, y: LAYOUT.height - 72, w: 134, h: 40 };

/** Static, non-navigable. Click a building, the mode starts. No walking, no camera. */
export class HubScene implements Scene {
  tickMs = 250;
  private t = 0;
  private hover = -1;

  constructor(private readonly app: SceneCtx, private readonly onPalette: () => void) {}

  enter(): void {
    this.t = 0;
  }
  exit(): void {}

  update(): void {
    this.t += this.tickMs / 1000;
  }

  render(ctx: Ctx, alpha: number): void {
    const t = this.t + (alpha * this.tickMs) / 1000;
    ctx.fillStyle = P.slate900;
    ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
    drawGround(ctx, LAYOUT.width, HORIZON);
    text(ctx, 'AUTOFLOW', LAYOUT.width / 2, 72, 56, P.amber, 'center', 800, 6);
    text(ctx, 'Wire it up. Keep it flowing.', LAYOUT.width / 2, 116, 18, P.cream, 'center', 700, 0.4);
    text(ctx, 'SPACE TO START · THE LINE', LAYOUT.width / 2, 152, 14, P.grey, 'center', 800, 2);

    const best = this.app.save.best;
    for (let i = 0; i < BUILDINGS.length; i++) {
      const b = BUILDINGS[i];
      drawBuilding(ctx, b, best[b.mode], t, this.hover === i);
    }
    drawSignPost(ctx, 450, HORIZON - 96);

    for (let i = 0; i < TOGGLES.length; i++) {
      const tg = TOGGLES[i];
      const on = this.app.save.options[tg.id];
      circle(ctx, toggleX(i), TOGGLE_Y, 20, on ? P.amber : P.slate700);
      ctx.beginPath();
      ctx.arc(toggleX(i), TOGGLE_Y, 20, 0, Math.PI * 2);
      outline(ctx);
      text(ctx, tg.glyph, toggleX(i), TOGGLE_Y + 1, 18, on ? P.ink : P.grey, 'center', 800);
      text(ctx, tg.label, toggleX(i), TOGGLE_Y + 32, 10, P.grey, 'center', 800, 0.6);
    }

    roundRect(ctx, GLOSS.x, GLOSS.y, GLOSS.w, GLOSS.h, 10);
    ctx.fillStyle = P.slate700;
    ctx.fill();
    outline(ctx);
    text(ctx, 'GLOSSARY', GLOSS.x + GLOSS.w / 2, GLOSS.y + GLOSS.h / 2, 13, P.cream, 'center', 800, 1.4);
  }

  onInput(i: Intent): void {
    if (i.t === 'RESTART') {
      this.app.goto('line');
      return;
    }
    if (i.t === 'MUTE') {
      this.flip('sound');
      return;
    }
    if (i.t === 'POINTER_MOVE') {
      this.hover = this.buildingAt(i.x, i.y);
      return;
    }
    if (i.t !== 'POINTER_DOWN') return;
    for (let k = 0; k < TOGGLES.length; k++) {
      const dx = i.x - toggleX(k);
      const dy = i.y - TOGGLE_Y;
      if (dx * dx + dy * dy <= 26 * 26) {
        this.flip(TOGGLES[k].id);
        return;
      }
    }
    if (i.x >= GLOSS.x && i.x <= GLOSS.x + GLOSS.w && i.y >= GLOSS.y && i.y <= GLOSS.y + GLOSS.h) {
      this.app.openGlossary();
      return;
    }
    const hit = this.buildingAt(i.x, i.y);
    if (hit >= 0) this.app.goto(BUILDINGS[hit].mode);
  }

  private flip(id: Toggle['id']): void {
    const o = this.app.save.options;
    o[id] = !o[id];
    if (id === 'sound') this.app.audio.muted = !o.sound;
    if (id === 'cbPalette') this.onPalette();
    this.app.store.flush();
    this.app.audio.play('click');
  }

  private buildingAt(x: number, y: number): number {
    for (let i = 0; i < BUILDINGS.length; i++) {
      const b = BUILDINGS[i];
      if (x >= b.x - 10 && x <= b.x + b.w + 10 && y >= b.y - b.h - 110 && y <= b.y + 20) return i;
    }
    return -1;
  }
}
