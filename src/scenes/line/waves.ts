import type { KindId } from '../../data/kinds';
import { kindsAtWave } from '../../data/kinds';
import type { MachineId } from './machines';

export type WaveConfig = {
  wave: number;
  tickMs: number;
  spawnEvery: number;
  kinds: readonly KindId[];
  blockedTiles: number;
  /** Glitch interval window in ms; zero-length means no glitches yet. */
  glitchLo: number;
  glitchHi: number;
  rushChance: number;
};

const TICKS = [600, 560, 520, 480, 450, 420, 390, 360, 330, 300];
const SPAWNS = [6, 5, 5, 4, 4, 4, 3, 3, 3, 3];

/**
 * Tray grants are additive and persist for the run; machines are never taken away.
 *
 * Deviation from spec 4.6, deliberate: the spec grants the first Gates at wave 4, one wave
 * after Inquiries start mixing into the traffic, and never grants a third. A single line
 * cannot stamp two different chains, so between waves 3 and 4 every second parcel is a
 * forced strike, and from wave 7 four chains need four splits. Each Gate therefore lands
 * on the wave that creates the kind it has to sort.
 */
export const TRAY_GRANTS: Readonly<Record<number, Partial<Record<MachineId, number>>>> = {
  1: { agent: 4 },
  2: { cabinet: 3, dispatcher: 2 },
  3: { library: 2, gate: 2 },
  5: { clock: 2, gate: 1 },
  7: { desk: 2, gate: 1 },
  9: { bin: 2, gate: 1 },
};

/** Second banner line, e.g. "NEW . GATE". */
export const UNLOCK_LABEL: Readonly<Record<number, string>> = {
  2: 'NEW · CABINET + DISPATCH',
  3: 'NEW · INQUIRY + LIBRARY + GATE',
  4: 'THINGS START BREAKING',
  5: 'NEW · BOOKING + CLOCK',
  6: 'CRATES IN THE WAY',
  7: 'NEW · COMPLAINT + DESK',
  9: 'NEW · SPAM + BIN',
  10: 'RUSH HOUR',
};

function glitchWindow(wave: number): { lo: number; hi: number } {
  if (wave < 4) return { lo: 0, hi: 0 };
  let scale = 1;
  if (wave >= 8) scale = 1 / 1.5;
  if (wave >= 11) scale = 1 / (1.5 * Math.pow(1.1, Math.min(wave, 40) - 10));
  const lo = Math.max(6000, 9000 * scale);
  return { lo, hi: Math.max(lo + 1000, 14000 * scale) };
}

function blockedTiles(wave: number): number {
  if (wave < 6) return 0;
  if (wave < 11) return 2;
  return Math.min(8, 3 + Math.floor((wave - 11) / 2));
}

export function waveConfig(wave: number): WaveConfig {
  const n = Math.max(1, Math.floor(wave));
  const tickMs = n <= 10 ? TICKS[n - 1] : Math.max(220, 300 - 15 * (n - 10));
  const spawnEvery = n <= 10 ? SPAWNS[n - 1] : Math.max(2, 3 - Math.floor((n - 10) / 3));
  const g = glitchWindow(n);
  return {
    wave: n,
    tickMs,
    spawnEvery,
    kinds: kindsAtWave(n),
    blockedTiles: blockedTiles(n),
    glitchLo: g.lo,
    glitchHi: g.hi,
    rushChance: n >= 10 ? 0.2 : 0,
  };
}

export const WAVE_MS = 30_000;
