import { describe, expect, it } from 'vitest';
import { INLET, idx } from '../src/scenes/line/grid';
import { grid, put, run, spawn } from './helpers';

describe('blocking', () => {
  it('makes a parcel wait on an occupied machine without losing or duplicating it', () => {
    const s = grid();
    put(s, 1, 2, 'library', 0); // holds 2 ticks
    put(s, 2, 2, 'belt', 0);
    const first = spawn(s, 'order');
    run(s, 1);
    expect(first.cell).toBe(idx(1, 2));
    const second = spawn(s, 'order');
    run(s, 1);
    expect(second.cell).toBe(INLET);
    expect(s.parcels.length).toBe(2);
    expect(first.stamps).toEqual(['LOOKUP']);
    expect(second.stamps).toEqual([]);
    run(s, 2);
    expect(second.cell).toBe(idx(1, 2));
    expect(second.stamps).toEqual(['LOOKUP']);
    expect(s.parcels.filter((p) => p.id === second.id).length).toBe(1);
  });

  it('stamps each machine exactly once per parcel', () => {
    const s = grid();
    put(s, 1, 2, 'agent', 0);
    put(s, 2, 2, 'cabinet', 0);
    put(s, 3, 2, 'belt', 0);
    const p = spawn(s, 'order');
    run(s, 8);
    expect(p.stamps).toEqual(['EXTRACT', 'RECORD']);
  });
});
