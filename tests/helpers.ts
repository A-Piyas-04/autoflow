import { chipsFor } from '../src/data/kinds';
import type { KindId } from '../src/data/kinds';
import { INLET, idx, makeGrid, tickGrid } from '../src/scenes/line/grid';
import type { Dir, LineState, SimEvent } from '../src/scenes/line/grid';
import type { MachineId } from '../src/scenes/line/machines';
import { makeParcel } from '../src/scenes/line/parcel';
import type { Parcel } from '../src/scenes/line/parcel';

export function grid(): LineState {
  return makeGrid();
}

export function put(s: LineState, col: number, row: number, id: MachineId, dir: Dir = 0, lamp?: KindId): number {
  const i = idx(col, row);
  const c = s.cells[i];
  c.kind = 'machine';
  c.machine = id;
  c.dir = dir;
  if (lamp) c.lamp = lamp;
  return i;
}

export function belts(s: LineState, row: number, fromCol: number, toCol: number): void {
  for (let c = fromCol; c <= toCol; c++) put(s, c, row, 'belt', 0);
}

export function spawn(s: LineState, kind: KindId, wave = 2, at = INLET): Parcel {
  const p = makeParcel(s.nextId++, kind, chipsFor(kind, wave), at);
  s.cells[at].parcel = p;
  s.parcels.push(p);
  return p;
}

/** Runs ticks, collecting every event, and stops early once `until` is satisfied. */
export function run(s: LineState, ticks: number, until?: (e: SimEvent[]) => boolean): { ticks: number; events: SimEvent[] } {
  const all: SimEvent[] = [];
  for (let t = 1; t <= ticks; t++) {
    s.events.length = 0;
    tickGrid(s);
    all.push(...s.events);
    if (until ? until(all) : false) return { ticks: t, events: all };
  }
  return { ticks, events: all };
}

export const resolutions = (events: SimEvent[]): Extract<SimEvent, { t: 'resolve' }>[] =>
  events.filter((e): e is Extract<SimEvent, { t: 'resolve' }> => e.t === 'resolve');
