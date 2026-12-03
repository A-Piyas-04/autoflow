import type { Ctx } from '../art/shapes';
import type { Scene } from './scene';

const DT_CLAMP = 100;
const MAX_CATCHUP = 5;
const COUNT_IN_MS = 3000;

/**
 * Fixed-tick accumulator with interpolated rendering. The accumulator carries across a
 * tickMs change unchanged, so a wave speed-up neither drops nor doubles a tick.
 */
export class Loop {
  private acc = 0;
  private last = 0;
  private raf = 0;
  private countIn = 0;
  private running = false;
  private fps = 60;
  private frames = 0;
  private fpsAt = 0;

  constructor(
    private readonly ctx: Ctx,
    private readonly getScene: () => Scene,
    private readonly beginFrame: (ctx: Ctx) => void,
    private readonly overlay: (ctx: Ctx, countInSeconds: number, fps: number) => void,
  ) {}

  start(now: number): void {
    if (this.running) return;
    this.running = true;
    this.last = now;
    this.acc = 0;
    this.fpsAt = now;
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  stop(): void {
    this.running = false;
    this.acc = 0;
    cancelAnimationFrame(this.raf);
  }

  /** Called on return from a hidden tab: resume with a 3-2-1 count-in. */
  resumeWithCountIn(now: number): void {
    this.countIn = COUNT_IN_MS;
    this.start(now);
  }

  /** Skip the count-in (used when nothing is at stake, e.g. the hub). */
  resumeNow(now: number): void {
    this.countIn = 0;
    this.start(now);
  }

  private frame(now: number): void {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(Math.max(now - this.last, 0), DT_CLAMP);
    this.last = now;
    this.frames++;
    if (now - this.fpsAt >= 500) {
      this.fps = Math.round((this.frames * 1000) / (now - this.fpsAt));
      this.frames = 0;
      this.fpsAt = now;
    }

    const scene = this.getScene();
    if (this.countIn > 0) {
      this.countIn -= dt;
      this.acc = 0;
    } else {
      this.acc += dt;
      let steps = 0;
      while (this.acc >= scene.tickMs && steps < MAX_CATCHUP) {
        scene.update();
        this.acc -= scene.tickMs;
        steps++;
      }
      if (steps === MAX_CATCHUP) this.acc = 0;
    }

    this.beginFrame(this.ctx);
    scene.render(this.ctx, this.countIn > 0 ? 0 : this.acc / scene.tickMs);
    this.overlay(this.ctx, this.countIn > 0 ? Math.ceil(this.countIn / 1000) : 0, this.fps);
    this.ctx.restore();
  }
}
