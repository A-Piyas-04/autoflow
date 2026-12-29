import type { MachineType, SimEvent } from '../core/types';
import type { Mixer } from './mixer';

export type Cue =
  | 'hover' | 'click' | 'pick' | 'place' | 'wire' | 'cut' | 'undo' | 'refuse' | 'upgrade' | 'run' | 'pause' | 'open' | 'close'
  | 'deliver' | 'fail' | 'crowd' | 'event' | 'victory' | 'medal' | 'short' | 'coin';

type Play = (m: Mixer, t: number) => void;
const note = (n: number): number => 220 * 2 ** (n / 12);

/** Every effect is made here from tones and brushed noise: no sound files. */
const CUES: Record<Cue, { gap: number; dur: number; important?: boolean; play: Play }> = {
  hover: { gap: 70, dur: 0.04, play: (m, t) => m.brush(t, { f: 2600, dur: 0.018, gain: 0.05 }) },
  click: { gap: 40, dur: 0.06, important: true, play: (m, t) => { m.brush(t, { f: 1700, dur: 0.03, gain: 0.2 }); m.tone(t, { f: 420, to: 300, dur: 0.05, gain: 0.1, type: 'triangle' }); } },
  pick: { gap: 40, dur: 0.08, important: true, play: (m, t) => { m.tone(t, { f: 340, to: 460, dur: 0.07, gain: 0.16, type: 'triangle' }); m.brush(t, { f: 2100, dur: 0.02, gain: 0.12 }); } },
  place: { gap: 60, dur: 0.24, important: true, play: (m, t) => { m.tone(t, { f: 128, to: 58, dur: 0.2, gain: 0.55 }); m.brush(t, { f: 420, dur: 0.09, gain: 0.4, q: 0.8 }); m.brush(t + 0.045, { f: 1900, dur: 0.03, gain: 0.1 }); } },
  wire: { gap: 60, dur: 0.2, important: true, play: (m, t) => { m.brush(t, { f: 2500, dur: 0.02, gain: 0.32 }); m.tone(t + 0.02, { f: 180, to: 120, dur: 0.1, gain: 0.35, type: 'triangle' }); m.tone(t + 0.05, { f: note(19), dur: 0.14, gain: 0.07 }); } },
  cut: { gap: 60, dur: 0.16, important: true, play: (m, t) => { m.brush(t, { f: 1500, dur: 0.05, gain: 0.25 }); m.tone(t, { f: 300, to: 130, dur: 0.12, gain: 0.18, type: 'triangle' }); } },
  undo: { gap: 60, dur: 0.12, important: true, play: (m, t) => { m.tone(t, { f: 420, to: 280, dur: 0.1, gain: 0.16, type: 'triangle' }); m.brush(t, { f: 900, dur: 0.05, gain: 0.1 }); } },
  refuse: { gap: 180, dur: 0.18, important: true, play: (m, t) => { m.tone(t, { f: 170, to: 150, dur: 0.08, gain: 0.24, type: 'triangle' }); m.tone(t + 0.09, { f: 140, to: 125, dur: 0.09, gain: 0.22, type: 'triangle' }); } },
  upgrade: { gap: 100, dur: 0.6, important: true, play: (m, t) => { [0, 5, 9, 12].forEach((n, i) => m.tone(t + i * 0.07, { f: note(n), dur: 0.26, gain: 0.13, type: 'triangle' })); m.brush(t, { f: 700, dur: 0.24, gain: 0.16 }); m.tone(t + 0.3, { f: 110, to: 70, dur: 0.18, gain: 0.34 }); } },
  run: { gap: 100, dur: 0.6, important: true, play: (m, t) => { m.tone(t, { f: 82, to: 165, dur: 0.5, gain: 0.26, type: 'triangle', attack: 0.12 }); m.brush(t + 0.05, { f: 500, dur: 0.3, gain: 0.1 }); m.tone(t + 0.34, { f: note(12), dur: 0.24, gain: 0.09 }); } },
  pause: { gap: 100, dur: 0.3, important: true, play: (m, t) => m.tone(t, { f: 180, to: 90, dur: 0.24, gain: 0.22, type: 'triangle' }) },
  open: { gap: 60, dur: 0.14, important: true, play: (m, t) => { m.brush(t, { f: 800, dur: 0.09, gain: 0.13 }); m.tone(t, { f: 260, to: 360, dur: 0.1, gain: 0.08, type: 'triangle' }); } },
  close: { gap: 60, dur: 0.12, important: true, play: (m, t) => { m.brush(t, { f: 600, dur: 0.07, gain: 0.11 }); m.tone(t, { f: 340, to: 240, dur: 0.09, gain: 0.08, type: 'triangle' }); } },
  deliver: { gap: 130, dur: 0.24, play: (m, t) => { m.tone(t, { f: note(12 + [0, 3, 7, 10][Math.floor(t * 3) % 4]), dur: 0.2, gain: 0.075 }); m.brush(t, { f: 3000, dur: 0.02, gain: 0.05 }); } },
  fail: { gap: 700, dur: 0.24, important: true, play: (m, t) => { m.tone(t, { f: 208, to: 165, dur: 0.18, gain: 0.17, type: 'triangle' }); m.brush(t, { f: 380, dur: 0.1, gain: 0.16, q: 4 }); } },
  crowd: { gap: 5000, dur: 0.5, important: true, play: (m, t) => { m.tone(t, { f: note(3), dur: 0.14, gain: 0.1, type: 'triangle' }); m.tone(t + 0.22, { f: note(3), dur: 0.14, gain: 0.08, type: 'triangle' }); } },
  event: { gap: 600, dur: 0.6, important: true, play: (m, t) => { m.tone(t, { f: note(7), dur: 0.32, gain: 0.13 }); m.tone(t + 0.16, { f: note(2), dur: 0.4, gain: 0.12 }); } },
  victory: { gap: 1000, dur: 2.4, important: true, play: (m, t) => { [[0, 0], [0.12, 4], [0.24, 7], [0.4, 12], [0.4, 16], [0.4, 7]].forEach(([d, n]) => m.tone(t + d, { f: note(n), dur: d < 0.3 ? 0.5 : 1.8, gain: 0.12, type: 'triangle', attack: 0.02, cut: 2200 })); m.tone(t + 0.4, { f: note(-12), dur: 1.6, gain: 0.2, attack: 0.03 }); } },
  medal: { gap: 100, dur: 0.6, important: true, play: (m, t) => { m.tone(t, { f: note(19), dur: 0.5, gain: 0.1 }); m.tone(t + 0.05, { f: note(24), dur: 0.5, gain: 0.07 }); m.brush(t, { f: 4000, dur: 0.05, gain: 0.08 }); } },
  short: { gap: 1000, dur: 0.9, important: true, play: (m, t) => { m.tone(t, { f: note(3), dur: 0.36, gain: 0.14, type: 'triangle' }); m.tone(t + 0.22, { f: note(-2), dur: 0.6, gain: 0.14, type: 'triangle' }); } },
  coin: { gap: 60, dur: 0.2, important: true, play: (m, t) => { m.tone(t, { f: 1250, dur: 0.12, gain: 0.05 }); m.tone(t + 0.06, { f: 1680, dur: 0.14, gain: 0.05 }); } },
};

/** The small sound each machine makes when it finishes a job. */
const VOICE: Partial<Record<MachineType, Play>> = {
  crm: (m, t) => { m.brush(t, { f: 900, dur: 0.05, gain: 0.13 }); m.tone(t + 0.04, { f: 190, to: 140, dur: 0.07, gain: 0.14, type: 'triangle' }); },
  email: (m, t) => m.brush(t, { f: 2200, dur: 0.09, gain: 0.08, q: 0.7 }),
  classify: (m, t) => m.tone(t, { f: 380, to: 520, dur: 0.12, gain: 0.05 }),
  extract: (m, t) => m.tone(t, { f: 700, to: 900, dur: 0.05, gain: 0.035 }),
  alert: (m, t) => { m.tone(t, { f: 1046, dur: 0.34, gain: 0.05 }); m.tone(t, { f: 2100, dur: 0.18, gain: 0.02 }); },
  reply: (m, t) => m.tone(t, { f: 460, to: 640, dur: 0.08, gain: 0.07 }),
  review: (m, t) => m.brush(t, { f: 300, dur: 0.07, gain: 0.26, q: 0.8 }),
  check: (m, t) => m.brush(t, { f: 1300, dur: 0.02, gain: 0.07 }),
  filter: (m, t) => m.brush(t, { f: 1600, dur: 0.03, gain: 0.07 }),
  dedup: (m, t) => m.tone(t, { f: 300, to: 260, dur: 0.05, gain: 0.07, type: 'triangle' }),
};
const MACHINE_GAP = 150;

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

  /** Turns what the simulation did into sound, at most one per machine every 150 ms. */
  react(e: SimEvent, typeOf: (id: number) => MachineType | null): void {
    if (e.k === 'effect') this.play(e.wanted ? 'deliver' : 'fail');
    else if (e.k === 'fail' || e.k === 'lost') this.play('fail');
    else if (e.k === 'service') this.play('event');
    else if (e.k === 'done') {
      const type = typeOf(e.machine);
      const voice = type ? VOICE[type] : undefined;
      const ctx = this.mixer.ctx;
      if (voice && ctx && this.mixer.live && this.due('m' + e.machine, MACHINE_GAP) && this.mixer.claim(false, 0.12)) voice(this.mixer, ctx.currentTime + 0.004);
    }
  }
}
