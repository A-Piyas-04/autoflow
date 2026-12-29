import type { MachineType, SimEvent } from '../core/types';
import type { Bus, Mixer } from './mixer';

export type Cue =
  | 'hover' | 'click' | 'pick' | 'place' | 'wire' | 'cut' | 'undo' | 'refuse' | 'upgrade' | 'run' | 'pause' | 'open' | 'close'
  | 'deliver' | 'fail' | 'crowd' | 'event' | 'victory' | 'medal' | 'short' | 'coin' | 'reveal';

type Play = (m: Mixer, t: number) => void;
/** Steps of the five-note scale the music is written in, from middle F. Every sound is in tune with it. */
const SCALE = [0, 2, 4, 7, 9] as const;
const step = (n: number): number => 349.23 * 2 ** (Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5] / 12);

/** A soft struck note, like a wooden bar. */
const bar = (m: Mixer, t: number, n: number, gain: number, ring = 0.32, bus: Bus = 'sfx'): void => {
  m.tone(t, { f: step(n), dur: ring, gain, bus });
  m.tone(t, { f: step(n) * 3, dur: ring * 0.3, gain: gain * 0.12, bus });
};
/** A dull knock: a thing being put down. */
const knock = (m: Mixer, t: number, f: number, gain: number, dur = 0.12, bus: Bus = 'sfx'): void => m.tone(t, { f, to: f * 0.55, dur, gain, bus });

/** Every effect is a few soft tones: no sound files, and no hiss. */
const CUES: Record<Cue, { gap: number; dur: number; important?: boolean; play: Play }> = {
  hover: { gap: 80, dur: 0.05, play: (m, t) => bar(m, t, 5, 0.018, 0.07) },
  click: { gap: 40, dur: 0.1, important: true, play: (m, t) => { knock(m, t, 300, 0.2, 0.06); bar(m, t, 3, 0.05, 0.1); } },
  pick: { gap: 40, dur: 0.12, important: true, play: (m, t) => { bar(m, t, 2, 0.1, 0.14); bar(m, t + 0.045, 4, 0.08, 0.16); } },
  place: { gap: 60, dur: 0.3, important: true, play: (m, t) => { knock(m, t, 150, 0.55, 0.2); knock(m, t, 420, 0.12, 0.05); bar(m, t + 0.05, 0, 0.09, 0.3); } },
  wire: { gap: 60, dur: 0.3, important: true, play: (m, t) => { knock(m, t, 520, 0.16, 0.05); bar(m, t + 0.02, 3, 0.12, 0.25); bar(m, t + 0.09, 5, 0.12, 0.35); } },
  cut: { gap: 60, dur: 0.2, important: true, play: (m, t) => { bar(m, t, 3, 0.1, 0.14); bar(m, t + 0.06, 1, 0.1, 0.2); } },
  undo: { gap: 60, dur: 0.16, important: true, play: (m, t) => { bar(m, t, 4, 0.08, 0.12); bar(m, t + 0.05, 2, 0.08, 0.14); } },
  refuse: { gap: 180, dur: 0.24, important: true, play: (m, t) => { knock(m, t, 190, 0.3, 0.1); knock(m, t + 0.1, 160, 0.3, 0.13); } },
  upgrade: { gap: 100, dur: 0.7, important: true, play: (m, t) => { [0, 2, 3, 5, 7].forEach((n, i) => bar(m, t + i * 0.065, n, 0.12, 0.4)); knock(m, t, 130, 0.3, 0.2); } },
  run: { gap: 100, dur: 0.6, important: true, play: (m, t) => { [0, 3, 5].forEach((n, i) => bar(m, t + i * 0.09, n, 0.13, 0.45)); knock(m, t, 120, 0.3, 0.22); } },
  pause: { gap: 100, dur: 0.3, important: true, play: (m, t) => { bar(m, t, 3, 0.1, 0.2); bar(m, t + 0.09, 0, 0.12, 0.35); } },
  open: { gap: 60, dur: 0.16, important: true, play: (m, t) => { bar(m, t, 1, 0.07, 0.12); bar(m, t + 0.05, 3, 0.07, 0.18); } },
  close: { gap: 60, dur: 0.16, important: true, play: (m, t) => { bar(m, t, 3, 0.07, 0.12); bar(m, t + 0.05, 1, 0.07, 0.16); } },
  reveal: { gap: 120, dur: 0.5, important: true, play: (m, t) => { [3, 5, 7].forEach((n, i) => bar(m, t + i * 0.08, n, 0.1, 0.4)); } },
  deliver: { gap: 150, dur: 0.3, play: (m, t) => bar(m, t, 5 + [0, 2, 3, 1][Math.floor(t * 3) % 4], 0.06, 0.35) },
  fail: { gap: 900, dur: 0.3, important: true, play: (m, t) => { knock(m, t, 260, 0.16, 0.14); knock(m, t + 0.12, 200, 0.16, 0.18); } },
  crowd: { gap: 5000, dur: 0.6, important: true, play: (m, t) => { [3, 3, 5].forEach((n, i) => bar(m, t + i * 0.14, n, 0.12, 0.3)); } },
  event: { gap: 600, dur: 0.7, important: true, play: (m, t) => { bar(m, t, 6, 0.12, 0.4); bar(m, t + 0.18, 4, 0.12, 0.5); } },
  victory: { gap: 1000, dur: 2.2, important: true, play: (m, t) => { [0, 2, 3, 5, 7, 8, 10].forEach((n, i) => bar(m, t + i * 0.085, n, 0.12, 0.6 + i * 0.12)); [0, 3, 5, 7].forEach((n) => bar(m, t + 0.72, n, 0.09, 1.5)); knock(m, t + 0.72, 110, 0.35, 0.4); } },
  medal: { gap: 100, dur: 0.9, important: true, play: (m, t) => { [10, 12, 15].forEach((n, i) => bar(m, t + 0.9 + i * 0.09, n, 0.06, 0.7)); } },
  short: { gap: 1000, dur: 0.9, important: true, play: (m, t) => { bar(m, t, 3, 0.12, 0.35); bar(m, t + 0.2, 1, 0.12, 0.35); bar(m, t + 0.4, 0, 0.12, 0.7); } },
  coin: { gap: 60, dur: 0.3, important: true, play: (m, t) => { bar(m, t, 8, 0.08, 0.14); bar(m, t + 0.07, 10, 0.08, 0.35); } },
};

/** Each kind of machine has its own note when it finishes a job, so a busy floor makes a pattern. */
const VOICE: Partial<Record<MachineType, number>> = { extract: 3, check: 4, filter: 2, blacklist: 1, classify: 6, review: -2, email: 5, crm: 0, alert: 8, reply: 7, dedup: 1, retry: -1, memory: 2 };
const MACHINE_GAP = 240;
const FLOOR_GAP = 90;

export class Cues {
  private readonly last = new Map<string, number>();
  constructor(private readonly mixer: Mixer) {}

  private due(key: string, gap: number): boolean {
    const now = (this.mixer.ctx?.currentTime ?? 0) * 1000;
    if (now - (this.last.get(key) ?? -1e9) < gap) return false;
    this.last.set(key, now);
    return true;
  }

  play(name: Cue): void {
    const c = CUES[name];
    const ctx = this.mixer.ctx;
    if (!ctx || !this.mixer.live || !this.due(name, c.gap) || !this.mixer.claim(c.important ?? false, c.dur)) return;
    c.play(this.mixer, ctx.currentTime + 0.004);
  }

  private machine(id: number, type: MachineType | null): void {
    const n = type ? VOICE[type] : undefined;
    const ctx = this.mixer.ctx;
    if (n === undefined || !ctx || !this.mixer.live || !this.due('m' + id, MACHINE_GAP) || !this.due('floor', FLOOR_GAP) || !this.mixer.claim(false, 0.2)) return;
    bar(this.mixer, ctx.currentTime + 0.004, n, 0.055, 0.2, 'ambience');
  }

  /** Turns what the simulation did into sound, sparingly. */
  react(e: SimEvent, typeOf: (id: number) => MachineType | null): void {
    if (e.k === 'effect') this.play(e.wanted ? 'deliver' : 'fail');
    else if (e.k === 'fail' || e.k === 'lost') this.play('fail');
    else if (e.k === 'service') this.play('event');
    else if (e.k === 'done') this.machine(e.machine, typeOf(e.machine));
  }
}
