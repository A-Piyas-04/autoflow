import type { Note, Voice } from './tune';

export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

type Tone = readonly [ratio: number, level: number, ring: number];
type Timbre = { readonly tones: readonly Tone[]; readonly attack: number; readonly gain: number; readonly wide: number; readonly held?: boolean; readonly drop?: number };

/** Round, soft voices, each made of a few sine tones. Nothing here is made of noise. */
const TIMBRES: Record<Voice, Timbre> = {
  pad: { tones: [[1, 1, 1], [1.003, 0.8, 1], [2, 0.16, 1]], attack: 1.1, gain: 0.034, held: true, wide: 0.5 },
  low: { tones: [[1, 1, 1], [2, 0.22, 1]], attack: 0.03, gain: 0.12, held: true, wide: 0 },
  keys: { tones: [[1, 1, 0.62], [2, 0.2, 0.34], [3, 0.05, 0.17]], attack: 0.012, gain: 0.042, wide: 0.3 },
  bell: { tones: [[1, 1, 0.7], [2, 0.18, 0.38], [4, 0.06, 0.1]], attack: 0.006, gain: 0.085, wide: 0.15 },
  pluck: { tones: [[1, 1, 0.18], [3, 0.1, 0.05]], attack: 0.004, gain: 0.04, wide: 0.45 },
  thump: { tones: [[1, 1, 0.1]], attack: 0.006, gain: 0.2, wide: 0, drop: 1.9 },
  tock: { tones: [[1, 1, 0.03], [1.5, 0.3, 0.02]], attack: 0.002, gain: 0.03, wide: 0.2, drop: 1.12 },
  pulse: { tones: [[1, 1, 0.13], [2, 0.12, 0.06]], attack: 0.01, gain: 0.034, wide: 0.6 },
};

/**
 * Adds one note to a loop. What still rings at the end carries on at the beginning, so the
 * loop has no seam to hear.
 */
export function ring(left: Float32Array, right: Float32Array, rate: number, note: Note, beat: number): void {
  const k = TIMBRES[note.voice];
  const size = left.length;
  const from = Math.round(note.at * beat);
  const rise = Math.max(1, Math.round(k.attack * rate));
  const held = Math.round(note.beats * beat);
  const side = k.wide * Math.sin(note.midi * 1.7);
  const [gl, gr] = [Math.cos((side + 1) * (Math.PI / 4)), Math.sin((side + 1) * (Math.PI / 4))];
  for (const [ratio, level, life] of k.tones) {
    const f = (2 * Math.PI * hz(note.midi) * ratio) / rate;
    const fall = Math.exp(-1 / (life * rate));
    const hold = k.held ? Math.max(rise, Math.round(held * 0.7)) : rise;
    const out = Math.max(1, held - hold);
    const end = k.held ? held : Math.min(size, rise + Math.round(life * rate * 7));
    const amp = k.gain * note.vel * level;
    let phase = 0;
    let env = 1;
    for (let i = 0; i < end; i++) {
      phase += k.drop ? f * (1 + (k.drop - 1) * Math.exp(-i / (0.03 * rate))) : f;
      let e = i < rise ? 0.5 - 0.5 * Math.cos((Math.PI * i) / rise) : 1;
      if (k.held) e *= i > hold ? 0.5 + 0.5 * Math.cos((Math.PI * (i - hold)) / out) : 1;
      else if (i >= rise) e = env *= fall;
      const v = Math.sin(phase) * e * amp;
      const at = (from + i) % size;
      left[at] += v * gl;
      right[at] += v * gr;
    }
  }
}

/** How a small, soft room answers a click: it fades, and grows darker as it does. */
export function roomTail(rate: number, channel: number, seconds = 2.2): Float32Array<ArrayBuffer> {
  const n = Math.floor(rate * seconds);
  const d = new Float32Array(n);
  let seed = 9 + channel * 1000;
  let low = 0;
  for (let i = 0; i < n; i++) {
    seed = (seed * 16807) % 2147483647;
    const age = i / n;
    low += ((seed / 2147483647) * 2 - 1 - low) * (0.3 - 0.24 * age);
    d[i] = low * Math.min(1, i / (rate * 0.012)) * (1 - age) ** 3;
  }
  return d;
}
