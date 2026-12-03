import { Rng } from '../src/core/rng';
import { tickGrid } from '../src/scenes/line/grid';
import type { Dir } from '../src/scenes/line/grid';
import { newGlitch, schedule, strikeGlitch } from '../src/scenes/line/glitch';
import type { MachineId } from '../src/scenes/line/machines';
import { award, isCorrect, isOver, newScore, strike } from '../src/scenes/line/score';
import { newSpawner, refill, spawnTick } from '../src/scenes/line/spawner';
import { WAVE_MS, waveConfig } from '../src/scenes/line/waves';
import { grid, put } from './helpers';

export type Build = { tick: number; col: number; row: number; id: MachineId; dir: Dir };

/**
 * A headless run: the same pieces the scene drives, with no canvas, no wall clock and no
 * Math.random. Identical seed plus identical build script gives an identical score.
 */
export function play(seed: number, script: readonly Build[], ticks: number) {
  const s = grid();
  const sc = newScore();
  const sp = newSpawner();
  const rng = new Rng(seed);
  const gl = newGlitch();
  let wave = 1;
  let cfg = waveConfig(wave);
  let clock = 0;
  let waveMs = 0;
  refill(sp, cfg, rng);
  schedule(gl, cfg, rng, 0);

  for (let t = 0; t <= ticks; t++) {
    for (const b of script) if (b.tick === t) put(s, b.col, b.row, b.id, b.dir);
    if (t === 0) continue;
    s.events.length = 0;
    tickGrid(s);
    spawnTick(s, sp, cfg, rng);
    for (const e of s.events) {
      if (e.t === 'resolve') award(sc, isCorrect(e.parcel, e.dest));
      else if (e.t === 'jam') strike(sc);
    }
    clock += cfg.tickMs;
    waveMs += cfg.tickMs;
    if (clock >= gl.nextAt) {
      strikeGlitch(s, rng);
      schedule(gl, cfg, rng, clock);
    }
    if (waveMs >= WAVE_MS) {
      wave++;
      waveMs = 0;
      cfg = waveConfig(wave);
      schedule(gl, cfg, rng, clock);
    }
    if (isOver(sc)) return { score: sc.score, strikes: sc.strikes, wave, ticks: t, over: true };
  }
  return { score: sc.score, strikes: sc.strikes, wave, ticks, over: false };
}

/** The wave-1 answer: one Agent, then straight to the dock. */
export const WAVE1_LINE: readonly Build[] = [
  { tick: 0, col: 1, row: 2, id: 'belt', dir: 0 },
  { tick: 0, col: 2, row: 2, id: 'agent', dir: 0 },
  { tick: 0, col: 3, row: 2, id: 'belt', dir: 0 },
  { tick: 0, col: 4, row: 2, id: 'belt', dir: 0 },
  { tick: 0, col: 5, row: 2, id: 'belt', dir: 0 },
  { tick: 0, col: 6, row: 2, id: 'belt', dir: 0 },
  { tick: 0, col: 7, row: 2, id: 'belt', dir: 0 },
];
