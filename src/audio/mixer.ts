export type Levels = { master: number; music: number; sfx: number; ambience: number; mute: boolean; quiet: boolean };
export type Bus = 'music' | 'sfx' | 'ambience';

const MAX_VOICES = 8;

/** Web Audio plumbing: three buses into a master with a limiter. Silent if audio is blocked. */
export class Mixer {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly bus: Partial<Record<Bus, GainNode>> = {};
  private noise: AudioBuffer | null = null;
  private voices = 0;
  private hidden = false;
  private levels: Levels = { master: 0.7, music: 0.35, sfx: 0.6, ambience: 0.4, mute: false, quiet: false };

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
      limit.threshold.value = -14;
      limit.ratio.value = 8;
      limit.attack.value = 0.004;
      limit.release.value = 0.18;
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(limit).connect(ctx.destination);
      for (const b of ['music', 'sfx', 'ambience'] as const) {
        const g = ctx.createGain();
        g.connect(master);
        this.bus[b] = g;
      }
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let seed = 1;
      for (let i = 0; i < data.length; i++) {
        seed = (seed * 16807) % 2147483647;
        data[i] = (seed / 2147483647) * 2 - 1;
      }
      this.noise = buf;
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
    this.master.gain.setTargetAtTime(l.mute ? 0 : l.master * soft, ctx.currentTime, 0.04);
    this.bus.music?.gain.setTargetAtTime(l.music, ctx.currentTime, 0.04);
    this.bus.sfx?.gain.setTargetAtTime(l.sfx, ctx.currentTime, 0.04);
    this.bus.ambience?.gain.setTargetAtTime(l.ambience, ctx.currentTime, 0.04);
  }

  /** A hidden tab is silent, and comes back without a burst of queued sounds. */
  hide(on: boolean): void {
    this.hidden = on;
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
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

  /** A short burst of filtered noise: the wood, paper and metal in the sounds. */
  brush(at: number, o: { f: number; q?: number; dur: number; gain: number; type?: BiquadFilterType; bus?: Bus }): void {
    const ctx = this.ctx;
    const out = this.out(o.bus ?? 'sfx');
    if (!ctx || !out || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = o.type ?? 'bandpass';
    bp.frequency.value = o.f;
    bp.Q.value = o.q ?? 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
    src.connect(bp).connect(g).connect(out);
    src.start(at, (at * 7.3) % 0.6, o.dur + 0.02);
  }
}

declare global {
  interface Window { webkitAudioContext?: typeof AudioContext }
}
