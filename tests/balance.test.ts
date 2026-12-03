import { describe, expect, it } from 'vitest';
import { play } from './sim';
import type { Build } from './sim';

const BELTS: Build[] = [];
for (let c = 1; c <= 7; c++) BELTS.push({ tick: 0, col: c, row: 2, id: 'belt', dir: 0 });

/** What a first-time player does: drop one Agent on the line that is already laid. */
const FIRST_RUN: Build[] = [...BELTS, { tick: 0, col: 2, row: 2, id: 'agent', dir: 0 }];

/** What a player who reads the parcels does: add the rest of the chain at wave 2. */
const UPGRADED: Build[] = [
  ...FIRST_RUN,
  { tick: 51, col: 4, row: 2, id: 'cabinet', dir: 0 },
  { tick: 51, col: 6, row: 2, id: 'dispatcher', dir: 0 },
];

/** A routed line: Agent, then a Gate splitting Orders up and everything else down. */
const SPLIT: Build[] = [
  ...BELTS,
  { tick: 0, col: 1, row: 2, id: 'agent', dir: 0 },
  { tick: 51, col: 2, row: 2, id: 'gate', dir: 0 },
  { tick: 51, col: 2, row: 1, id: 'belt', dir: 0 },
  { tick: 51, col: 3, row: 1, id: 'cabinet', dir: 0 },
  { tick: 51, col: 4, row: 1, id: 'belt', dir: 1 },
  { tick: 51, col: 2, row: 3, id: 'belt', dir: 0 },
  { tick: 51, col: 3, row: 3, id: 'library', dir: 0 },
  { tick: 51, col: 4, row: 3, id: 'belt', dir: 3 },
  { tick: 51, col: 5, row: 2, id: 'dispatcher', dir: 0 },
];

const SEEDS = [1, 2, 3, 4, 5];
const median = (xs: number[]): number => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];

describe('difficulty curve', () => {
  it('kills a player who builds nothing inside the first wave', () => {
    for (const s of SEEDS) {
      const r = play(s, [], 4000);
      expect(r.over).toBe(true);
      expect(r.wave).toBe(1);
    }
  });

  it('lets one Agent clear wave 1 cleanly, and only punishes a player who stops adapting', () => {
    const runs = SEEDS.map((s) => play(s, FIRST_RUN, 4000));
    console.log('first run: waves', runs.map((r) => r.wave).join(','), 'scores', runs.map((r) => r.score).join(','));
    for (const r of runs) {
      expect(r.wave).toBeGreaterThanOrEqual(2);
      expect(r.score).toBeGreaterThan(300);
    }
  });

  it('carries a routed line through the mixed traffic of waves 3 and 4', () => {
    const runs = SEEDS.map((s) => play(s, SPLIT, 8000));
    console.log('split: waves', runs.map((r) => r.wave).join(','), 'scores', runs.map((r) => r.score).join(','));
    expect(median(runs.map((r) => r.wave))).toBeGreaterThanOrEqual(4);
    expect(median(runs.map((r) => r.score))).toBeGreaterThan(1500);
  });

  it('rewards finishing the chain with a higher-scoring run', () => {
    const basic = SEEDS.map((s) => play(s, FIRST_RUN, 6000));
    const better = SEEDS.map((s) => play(s, UPGRADED, 6000));
    console.log('upgraded: waves', better.map((r) => r.wave).join(','), 'scores', better.map((r) => r.score).join(','));
    expect(median(better.map((r) => r.score))).toBeGreaterThan(median(basic.map((r) => r.score)));
  });
});
