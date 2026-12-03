import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { newSpawner, refill } from '../src/scenes/line/spawner';
import { waveConfig } from '../src/scenes/line/waves';
import { WAVE1_LINE, play } from './sim';

const queueFor = (seed: number): string => {
  const sp = newSpawner();
  const rng = new Rng(seed);
  const cfg = waveConfig(9);
  const out: string[] = [];
  for (let i = 0; i < 12; i++) {
    sp.queue.length = 0;
    refill(sp, cfg, rng);
    out.push(sp.queue.join(''));
  }
  return out.join('|');
};

describe('determinism', () => {
  it('gives the same result for the same seed and the same build script', () => {
    const a = play(12345, WAVE1_LINE, 120);
    const b = play(12345, WAVE1_LINE, 120);
    expect(b).toEqual(a);
  });

  it('reproduces the spawn sequence for a seed, and diverges for another', () => {
    expect(queueFor(4242)).toBe(queueFor(4242));
    const seen = new Set([1, 2, 3, 4, 5].map(queueFor));
    expect(seen.size).toBe(5);
  });

  it('scores a correct wave-1 line and ends the run eventually', () => {
    const early = play(99, WAVE1_LINE, 40);
    expect(early.score).toBeGreaterThan(0);
    expect(early.strikes).toBe(0);
    const long = play(99, WAVE1_LINE, 4000);
    expect(long.over).toBe(true);
    expect(long.wave).toBeGreaterThan(1);
  });

  it('an unbuilt grid dies quickly', () => {
    const bare = play(7, [], 400);
    expect(bare.over).toBe(true);
    expect(bare.ticks).toBeLessThan(60);
  });
});
