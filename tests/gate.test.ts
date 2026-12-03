import { describe, expect, it } from 'vitest';
import { KINDS } from '../src/data/kinds';
import { idx } from '../src/scenes/line/grid';
import { grid, put, run, spawn } from './helpers';

describe('gate', () => {
  for (const k of KINDS) {
    it(`sends a matching ${k.id} left and a mismatch right`, () => {
      const match = grid();
      put(match, 1, 2, 'gate', 0, k.id);
      put(match, 1, 1, 'belt', 3);
      put(match, 1, 3, 'belt', 1);
      const a = spawn(match, k.id);
      run(match, 2);
      expect(a.cell).toBe(idx(1, 1));

      const other = KINDS.find((x) => x.id !== k.id);
      if (!other) return;
      const miss = grid();
      put(miss, 1, 2, 'gate', 0, k.id);
      put(miss, 1, 1, 'belt', 3);
      put(miss, 1, 3, 'belt', 1);
      const b = spawn(miss, other.id);
      run(miss, 2);
      expect(b.cell).toBe(idx(1, 3));
    });
  }
});
