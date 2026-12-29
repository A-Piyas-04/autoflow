import { describe, expect, it } from 'vitest';
import { ring } from '../src/audio/instruments';
import { BEAT, LOOP, MIX, RATE } from '../src/audio/score';
import type { Mood } from '../src/audio/score';
import { BEATS, compose } from '../src/audio/tune';
import type { Layer } from '../src/audio/tune';

const tune = compose();
const layers = Object.keys(tune) as Layer[];
const made = Object.fromEntries(layers.map((l) => {
  const [a, b] = [new Float32Array(LOOP), new Float32Array(LOOP)];
  for (const n of tune[l]) ring(a, b, RATE, n, BEAT);
  return [l, a.map((v, i) => (v + b[i]) / 2)];
}));
const mix = (m: Mood): Float32Array => new Float32Array(LOOP).map((_, i) => layers.reduce((n, l) => n + made[l][i] * MIX[m][l], 0));
/** Loudness of every tenth of a second, running on past the end into the beginning. */
const loudness = (x: Float32Array): number[] => {
  const w = RATE / 10;
  return Array.from({ length: Math.floor(LOOP / w) + 20 }, (_, k) => {
    let sum = 0;
    for (let i = 0; i < w; i++) sum += x[(k * w + i) % LOOP] ** 2;
    return Math.sqrt(sum / w);
  });
};

describe('music', () => {
  it.each(['calm', 'work', 'strain'] as const)('never drops out while %s, not even where the loop starts again', (m) => {
    const l = loudness(mix(m));
    const middle = [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
    expect(Math.min(...l) / middle).toBeGreaterThan(0.3);
    expect(Math.max(...l) / middle).toBeLessThan(3);
  });
  it.each(['calm', 'work', 'strain'] as const)('has no click at the seam and no hiss while %s', (m) => {
    const x = mix(m);
    let biggest = 0;
    let rough = 0;
    let power = 0;
    for (let i = 1; i < LOOP; i++) {
      const d = x[i] - x[i - 1];
      biggest = Math.max(biggest, Math.abs(d));
      rough += d * d;
      power += x[i] * x[i];
    }
    expect(Math.abs(x[0] - x[LOOP - 1])).toBeLessThanOrEqual(biggest);
    // White noise scores about 2 here, the old room tone's kind of hiss well above 0.02.
    expect(rough / power).toBeLessThan(0.02);
  });
  it('leaves headroom, and keeps every note inside the loop', () => {
    for (const m of ['calm', 'work', 'strain'] as const) expect(mix(m).reduce((n, v) => Math.max(n, Math.abs(v)), 0), m).toBeLessThan(0.95);
    for (const l of layers) for (const n of tune[l]) expect(n.at >= 0 && n.at < BEATS).toBe(true);
  });
});
