export type Levels = { master: number; music: number; sfx: number; ambience: number; voice: number; mute: boolean; quiet: boolean };
export type Bus = 'music' | 'sfx' | 'ambience' | 'voice';

const MAX_VOICES = 8;
/** How far music and machines step back while the narrator speaks. */
const DUCK = 0.4;

/**
 * Web Audio plumbing: music, effects and machine sounds into one master. Only the effects pass
 * the limiter, so a loud click never pushes the music down. Silent if audio is blocked.
 */
export class Mixer {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly bus: Partial<Record<Bus, GainNode>> = {};
  private voices = 0;
  private hidden = false;
  private ducked = false;
  private levels: Levels = { master: 0.7, music: 0.35, sfx: 0.6, ambience: 0.4, voice: 0.9, mute: false, quiet: false };

  /** Only ever called from a real click, tap or key press. */
  unlock(): void {
    if (!this.ctx) this.build();
    if (this.ctx?.state === 'suspended' && !this.hidden) void this.ctx.resume();
  }

  private build(): void {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -12;
      limit.ratio.value = 6;
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      limit.connect(master);
      for (const b of ['music', 'sfx', 'ambience', 'voice'] as const) {
        const g = ctx.createGain();
        g.connect(b === 'music' || b === 'voice' ? master : limit);
        this.bus[b] = g;
      }
      this.ctx = ctx;
      this.master = master;
      this.set(this.levels);
    } catch {
      this.ctx = null;
    }
  }

  set(l: Levels): void {
    this.levels = l;
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const soft = l.quiet ? 0.45 : 1;
    this.master.gain.setTargetAtTime(l.mute ? 0 : l.master * soft, ctx.currentTime, 0.12);
    this.bus.voice?.gain.setTargetAtTime(l.voice, ctx.currentTime, 0.04);
    this.bus.sfx?.gain.setTargetAtTime(l.sfx, ctx.currentTime, 0.04);
    this.level(0.04);
  }

  private level(slow: number): void {
    const { ctx, levels } = this;
    if (!ctx) return;
    const back = this.ducked ? DUCK : 1;
    this.bus.music?.gain.setTargetAtTime(levels.music * back, ctx.currentTime, slow);
    this.bus.ambience?.gain.setTargetAtTime(levels.ambience * back, ctx.currentTime, slow);
  }

  /** Makes room for the narrator, and gives it back slowly. */
  duck(on: boolean): void {
    this.ducked = on;
    this.level(on ? 0.12 : 0.5);
  }
  /** Is anybody going to hear the narrator? */
  get talks(): boolean { return !this.levels.mute && this.levels.voice > 0 && this.levels.master > 0; }

  /** A hidden tab is silent, and fades back in when it returns. */
  hide(on: boolean): void {
    this.hidden = on;
    if (!this.ctx || !this.master) return;
    if (on) {
      void this.ctx.suspend();
      return;
    }
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setValueAtTime(0, this.ctx.currentTime);
    void this.ctx.resume();
    this.set(this.levels);
  }

  get live(): boolean { return this.ctx !== null && this.ctx.state === 'running'; }
  out(b: Bus): AudioNode | null { return this.bus[b] ?? null; }

  /** Room for another effect? Player actions and alerts may always play. */
  claim(important: boolean, seconds: number): boolean {
    if (!this.live || (this.voices >= MAX_VOICES && !important)) return false;
    this.voices++;
    window.setTimeout(() => { this.voices--; }, seconds * 1000);
    return true;
  }

  tone(at: number, o: { f: number; to?: number; dur: number; type?: OscillatorType; gain: number; attack?: number; bus?: Bus; cut?: number }): void {
    const ctx = this.ctx;
    const out = this.out(o.bus ?? 'sfx');
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = o.cut ?? 3200;
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f, at);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), at + o.dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(o.gain, at + (o.attack ?? 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
    osc.connect(lp).connect(g).connect(out);
    osc.start(at);
    osc.stop(at + o.dur + 0.03);
  }
}

declare global {
  interface Window { webkitAudioContext?: typeof AudioContext }
}
