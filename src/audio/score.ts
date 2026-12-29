import type { Mixer } from './mixer';

export type Mood = 'calm' | 'work' | 'strain' | 'off';

const BPM = 76;
const STEP = 60 / BPM / 2;
const BAR = 8;
const LOOKAHEAD = 0.35;
const HOLD = 2.5;
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Four warm chords, eight steps each. An original loop written for this game. */
const CHORDS: readonly (readonly number[])[] = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 53, 59]];
const BASS: readonly number[] = [36, 33, 29, 31];
const TUNE: readonly (readonly (number | null)[])[] = [
  [76, null, null, 74, null, 71, null, null], [72, null, null, null, 67, null, 69, null],
  [69, null, 72, null, null, null, 76, null], [74, null, null, 71, null, null, null, null],
];
const PLUCK: readonly number[] = [0, 2, 1, 3, 2, 1, 3, 2];

type Layer = 'pad' | 'tune' | 'pluck' | 'beat' | 'tense';
const MIX: Record<Mood, Record<Layer, number>> = {
  calm: { pad: 1, tune: 0.8, pluck: 0, beat: 0, tense: 0 },
  work: { pad: 0.75, tune: 0.35, pluck: 1, beat: 1, tense: 0 },
  strain: { pad: 0.7, tune: 0, pluck: 0.8, beat: 1, tense: 1 },
  off: { pad: 0, tune: 0, pluck: 0, beat: 0, tense: 0 },
};

/**
 * One loop, five layers on a shared clock. The mood fades layers in and out; nothing ever
 * restarts, so changes land on the beat. Notes are booked ahead on the audio clock.
 */
export class Score {
  private readonly gains: Partial<Record<Layer, GainNode>> = {};
  private step = 0;
  private nextAt = 0;
  private mood: Mood = 'off';
  private wanted: Mood = 'off';
  private wantedAt = 0;

  constructor(private readonly mixer: Mixer) {}

  /** Strain comes and goes with the queues, so a new mood must last before it is played. */
  want(m: Mood): void {
    if (m === this.wanted) return;
    this.wanted = m;
    this.wantedAt = this.mixer.ctx?.currentTime ?? 0;
  }

  private layer(l: Layer): GainNode | null {
    const have = this.gains[l];
    const ctx = this.mixer.ctx;
    const out = this.mixer.out('music');
    if (have || !ctx || !out) return have ?? null;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(out);
    this.gains[l] = g;
    return g;
  }

  /** Called every frame: books whatever falls inside the next third of a second. */
  pump(): void {
    const ctx = this.mixer.ctx;
    if (!ctx || !this.mixer.live) return;
    const now = ctx.currentTime;
    if (this.wanted !== this.mood && (this.mood === 'off' || this.wanted !== 'strain' && this.mood !== 'strain' || now - this.wantedAt > HOLD)) {
      this.mood = this.wanted;
      for (const l of Object.keys(MIX.calm) as Layer[]) this.layer(l)?.gain.setTargetAtTime(MIX[this.mood][l], now, 0.6);
    }
    if (this.nextAt < now) this.nextAt = now + 0.06;
    while (this.nextAt < now + LOOKAHEAD) {
      this.book(this.nextAt, this.step);
      this.nextAt += STEP;
      this.step = (this.step + 1) % (BAR * CHORDS.length * 2);
    }
  }

  private book(t: number, step: number): void {
    const bar = Math.floor(step / BAR) % CHORDS.length;
    const k = step % BAR;
    const chord = CHORDS[bar];
    const second = step >= BAR * CHORDS.length;
    if (k === 0) {
      chord.forEach((n, i) => this.voice('pad', t + i * 0.03, hz(n), STEP * BAR * 1.08, 0.05, 'triangle', 620, 0.7));
      this.voice('pad', t, hz(BASS[bar]), STEP * BAR, 0.11, 'sine', 400, 0.08);
    }
    const n = TUNE[bar][k];
    if (n !== null && (second || k < 4)) this.voice('tune', t, hz(n), 1.3, 0.035, 'sine', 2400, 0.02);
    this.voice('pluck', t, hz(chord[PLUCK[k]] + 12), 0.22, 0.03, 'triangle', 1500, 0.004);
    if (k % 4 === 0) this.voice('beat', t, 74, 0.16, 0.16, 'sine', 300, 0.004, 44);
    if (k % 4 === 2) this.tick(t);
    if (k % 2 === 0) this.voice('tense', t, hz(BASS[bar] + 13), 0.24, 0.035, 'sawtooth', 420, 0.02);
  }

  private voice(l: Layer, t: number, f: number, dur: number, gain: number, type: OscillatorType, cut: number, attack: number, to?: number): void {
    const ctx = this.mixer.ctx;
    const out = this.layer(l);
    if (!ctx || !out || (MIX[this.mood][l] === 0 && out.gain.value < 0.02)) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = cut;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private tick(t: number): void {
    if (MIX[this.mood].beat > 0) this.mixer.brush(t, { f: 5200, dur: 0.035, gain: 0.035, bus: 'music', type: 'highpass' });
  }
}

/** A very soft room tone under everything: air, and a distant motor. */
export class Room {
  private started = false;
  constructor(private readonly mixer: Mixer) {}

  start(): void {
    const ctx = this.mixer.ctx;
    const out = this.mixer.out('ambience');
    if (this.started || !ctx || !out) return;
    this.started = true;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 7;
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      seed = (seed * 16807) % 2147483647;
      low += ((seed / 2147483647) * 2 - 1 - low) * 0.02;
      // The ends fade so the loop has no seam.
      d[i] = low * 3 * Math.min(1, i / 8000, (d.length - i) / 8000);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0.16;
    src.connect(g).connect(out);
    src.start();
  }
}
