import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { INLET, idx } from '../src/scenes/line/grid';
import { FAULTS, strikeGlitch, tap } from '../src/scenes/line/glitch';
import { grid, put, run, spawn } from './helpers';

describe('glitch faults', () => {
  it('DUPLICATE emits a second copy of every parcel passing through', () => {
    const s = grid();
    const at = put(s, 1, 2, 'agent', 0);
    put(s, 2, 2, 'belt', 0);
    s.cells[at].fault = 'DUPLICATE';
    spawn(s, 'order');
    run(s, 2);
    expect(s.parcels.length).toBe(2);
    expect(s.parcels.every((p) => p.stamps.length === 1)).toBe(true);
    expect(s.parcels.filter((p) => p.clone).length).toBe(1);
  });

  it('STALL holds a parcel three extra ticks', () => {
    const clean = grid();
    put(clean, 1, 2, 'agent', 0);
    put(clean, 2, 2, 'belt', 0);
    const a = spawn(clean, 'order');
    run(clean, 2);
    expect(a.cell).toBe(idx(2, 2));

    const slow = grid();
    const at = put(slow, 1, 2, 'agent', 0);
    put(slow, 2, 2, 'belt', 0);
    slow.cells[at].fault = 'STALL';
    const b = spawn(slow, 'order');
    run(slow, 2);
    expect(b.cell).toBe(idx(1, 2));
    run(slow, 2);
    expect(b.cell).toBe(idx(1, 2));
    run(slow, 1);
    expect(b.cell).toBe(idx(2, 2));
  });

  it('MISSTAMP applies the wrong chip', () => {
    const s = grid();
    const at = put(s, 1, 2, 'agent', 0);
    put(s, 2, 2, 'belt', 0);
    s.cells[at].fault = 'MISSTAMP';
    s.cells[at].badStamp = 'REVIEW';
    const p = spawn(s, 'order');
    run(s, 2);
    expect(p.stamps).toEqual(['REVIEW']);
  });

  it('BACKLOG refuses parcels until it is cleared', () => {
    const s = grid();
    const at = put(s, 1, 2, 'cabinet', 0);
    s.cells[at].fault = 'BACKLOG';
    const p = spawn(s, 'order');
    run(s, 3);
    expect(p.cell).toBe(INLET);
    expect(tap(s, at)).toBe('tapped');
    expect(tap(s, at)).toBe('tapped');
    expect(tap(s, at)).toBe('fixed');
    run(s, 1);
    expect(p.cell).toBe(at);
  });

  it('a parcel through any Clock drains BACKLOG anywhere on the grid', () => {
    const s = grid();
    put(s, 1, 2, 'clock', 0);
    const jammed = put(s, 4, 4, 'cabinet', 0);
    s.cells[jammed].fault = 'BACKLOG';
    spawn(s, 'order');
    run(s, 2);
    expect(s.cells[jammed].fault).toBe(null);
  });

  it('two taps fix every other fault, and tapping a healthy machine does nothing', () => {
    for (const fault of FAULTS.filter((f) => f !== 'BACKLOG')) {
      const s = grid();
      const at = put(s, 1, 2, 'agent', 0);
      s.cells[at].fault = fault;
      expect(tap(s, at)).toBe('tapped');
      expect(tap(s, at)).toBe('fixed');
      expect(s.cells[at].fault).toBe(null);
      expect(tap(s, at)).toBe('none');
    }
  });

  it('only ever glitches a placed, glitchable machine', () => {
    const empty = grid();
    expect(strikeGlitch(empty, new Rng(7))).toBe(-1);
    const s = grid();
    put(s, 1, 2, 'belt', 0);
    expect(strikeGlitch(s, new Rng(7))).toBe(-1);
    const at = put(s, 2, 2, 'agent', 0);
    expect(strikeGlitch(s, new Rng(7))).toBe(at);
    expect(s.cells[at].fault).not.toBe(null);
  });
});
