import { describe, expect, it } from 'vitest';
import { isCorrect } from '../src/scenes/line/score';
import { idx } from '../src/scenes/line/grid';
import { grid, put, resolutions, run, spawn } from './helpers';
import { makeParcel } from '../src/scenes/line/parcel';

describe('spam', () => {
  it('counts as correct only in the bin', () => {
    const s = grid();
    put(s, 1, 2, 'bin', 0);
    spawn(s, 'spam', 9);
    const { events } = run(s, 4, (e) => resolutions(e).length > 0);
    const r = resolutions(events)[0];
    expect(r.dest).toBe('discard');
    expect(r.cell).toBe(idx(1, 2));
    expect(isCorrect(r.parcel, r.dest)).toBe(true);
  });

  it('is a strike at the outlet', () => {
    const s = grid();
    for (let c = 1; c <= 7; c++) put(s, c, 2, 'belt', 0);
    spawn(s, 'spam', 9);
    const { events } = run(s, 12, (e) => resolutions(e).length > 0);
    const r = resolutions(events)[0];
    expect(r.dest).toBe('send');
    expect(isCorrect(r.parcel, r.dest)).toBe(false);
  });

  it('is a strike at a dispatcher', () => {
    const s = grid();
    put(s, 1, 2, 'dispatcher', 0);
    spawn(s, 'spam', 9);
    const { events } = run(s, 4, (e) => resolutions(e).length > 0);
    const r = resolutions(events)[0];
    expect(r.dest).toBe('send');
    expect(r.parcel.stamps).toEqual(['REPLY']);
    expect(isCorrect(r.parcel, r.dest)).toBe(false);
  });

  it('never wants chips', () => {
    expect(makeParcel(1, 'spam', [], 0).required.length).toBe(0);
  });
});
