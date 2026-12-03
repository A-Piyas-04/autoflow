import { ALL_CHIPS } from '../../data/kinds';
import type { Rng } from '../../core/rng';
import type { Fault, LineState } from './grid';
import { machine } from './machines';
import type { WaveConfig } from './waves';

export const FAULTS: readonly Fault[] = ['DUPLICATE', 'STALL', 'MISSTAMP', 'BACKLOG'];
const TAPS: Readonly<Record<Fault, number>> = { DUPLICATE: 2, STALL: 2, MISSTAMP: 2, BACKLOG: 3 };

export type GlitchState = { nextAt: number };

export const newGlitch = (): GlitchState => ({ nextAt: Number.POSITIVE_INFINITY });

export function schedule(g: GlitchState, cfg: WaveConfig, rng: Rng, nowMs: number): void {
  if (cfg.glitchHi <= 0) {
    g.nextAt = Number.POSITIVE_INFINITY;
    return;
  }
  g.nextAt = nowMs + rng.range(cfg.glitchLo, cfg.glitchHi);
}

/** Applies a fault to one random healthy, glitchable machine. Returns its cell, or -1. */
export function strikeGlitch(s: LineState, rng: Rng): number {
  const candidates: number[] = [];
  for (let i = 0; i < s.cells.length; i++) {
    const c = s.cells[i];
    if (c.kind === 'machine' && c.machine !== null && c.fault === null && machine(c.machine).glitchable) {
      candidates.push(i);
    }
  }
  if (candidates.length === 0) return -1;
  const at = rng.pick(candidates);
  const cell = s.cells[at];
  const fault = rng.pick(FAULTS);
  cell.fault = fault;
  cell.taps = 0;
  if (fault === 'MISSTAMP') {
    const own = cell.machine === null ? null : machine(cell.machine).stamp;
    const others = ALL_CHIPS.filter((c) => c !== own);
    cell.badStamp = rng.pick(others);
  }
  return at;
}

/** Two taps fixes most faults; BACKLOG wants three, or one parcel through any Clock. */
export function tap(s: LineState, i: number): 'fixed' | 'tapped' | 'none' {
  const cell = s.cells[i];
  if (cell.fault === null) return 'none';
  cell.taps++;
  if (cell.taps >= TAPS[cell.fault]) {
    cell.fault = null;
    cell.badStamp = null;
    cell.taps = 0;
    return 'fixed';
  }
  return 'tapped';
}
