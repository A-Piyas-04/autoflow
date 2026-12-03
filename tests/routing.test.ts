import { describe, expect, it } from 'vitest';
import { INLET, OUTLET, idx } from '../src/scenes/line/grid';
import { belts, grid, put, resolutions, run, spawn } from './helpers';

describe('routing', () => {
  it('crosses a straight belt run to the outlet in exactly N ticks', () => {
    const s = grid();
    belts(s, 2, 1, 7);
    spawn(s, 'order');
    const { ticks, events } = run(s, 20, (e) => resolutions(e).length > 0);
    expect(ticks).toBe(8);
    expect(resolutions(events)[0].dest).toBe('send');
    expect(resolutions(events)[0].cell).toBe(OUTLET);
  });

  it('kills a parcel that walks onto an empty cell', () => {
    const s = grid();
    put(s, 1, 2, 'belt', 0);
    spawn(s, 'order');
    const { events } = run(s, 6, (e) => resolutions(e).length > 0);
    expect(resolutions(events)[0].dest).toBe('fall');
  });

  it('kills a parcel routed off the edge of the grid', () => {
    const s = grid();
    put(s, 1, 2, 'belt', 3);
    put(s, 1, 1, 'belt', 3);
    put(s, 1, 0, 'belt', 3);
    spawn(s, 'order');
    const { events } = run(s, 8, (e) => resolutions(e).length > 0);
    expect(resolutions(events)[0].dest).toBe('fall');
  });

  it('waits on a crate instead of dying', () => {
    const s = grid();
    put(s, 1, 2, 'belt', 0);
    s.cells[idx(2, 2)].kind = 'blocked';
    const p = spawn(s, 'order');
    run(s, 6);
    expect(p.cell).toBe(idx(1, 2));
    expect(s.cells[INLET].parcel).toBe(null);
  });
});
