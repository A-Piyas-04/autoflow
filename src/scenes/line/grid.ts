import { LAYOUT } from '../../art/palette';
import type { ChipId, KindId } from '../../data/kinds';
import { machine } from './machines';
import type { MachineId } from './machines';
import type { Parcel } from './parcel';
import { cloneParcel } from './parcel';

export type Dir = 0 | 1 | 2 | 3; // right, down, left, up
export const DX: readonly number[] = [1, 0, -1, 0];
export const DY: readonly number[] = [0, 1, 0, -1];
export type Fault = 'DUPLICATE' | 'STALL' | 'MISSTAMP' | 'BACKLOG';
export type CellKind = 'empty' | 'inlet' | 'outlet' | 'blocked' | 'machine';
export type Dest = 'send' | 'discard' | 'fall';

export const COLS = LAYOUT.cols;
export const ROWS = LAYOUT.rows;
export const CELLS = COLS * ROWS;
export const INLET = 2 * COLS;
export const OUTLET = 2 * COLS + (COLS - 1);
export const GRID_X = (LAYOUT.width - COLS * LAYOUT.cell) / 2;
export const GRID_Y = LAYOUT.statusH + (LAYOUT.height - LAYOUT.statusH - LAYOUT.trayH - ROWS * LAYOUT.cell) / 2;

export const idx = (col: number, row: number): number => row * COLS + col;
export const colOf = (i: number): number => i % COLS;
export const rowOf = (i: number): number => (i - (i % COLS)) / COLS;
export const cellX = (i: number): number => GRID_X + colOf(i) * LAYOUT.cell;
export const cellY = (i: number): number => GRID_Y + rowOf(i) * LAYOUT.cell;
export const cellCX = (i: number): number => cellX(i) + LAYOUT.cell / 2;
export const cellCY = (i: number): number => cellY(i) + LAYOUT.cell / 2;

export function cellAt(x: number, y: number): number {
  const c = Math.floor((x - GRID_X) / LAYOUT.cell);
  const r = Math.floor((y - GRID_Y) / LAYOUT.cell);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return -1;
  return idx(c, r);
}

export type Cell = {
  kind: CellKind;
  machine: MachineId | null;
  dir: Dir;
  lamp: KindId;
  parcel: Parcel | null;
  fault: Fault | null;
  badStamp: ChipId | null;
  taps: number;
  /** 0..1 working animation, advanced by the renderer only. */
  anim: number;
};

export type SimEvent =
  | { t: 'stamp'; cell: number }
  | { t: 'resolve'; cell: number; dest: Dest; parcel: Parcel }
  | { t: 'spawn'; cell: number }
  | { t: 'jam' };

export type LineState = {
  cells: Cell[];
  parcels: Parcel[];
  nextId: number;
  tick: number;
  jamTicks: number;
  jamStruck: boolean;
  events: SimEvent[];
};

function blank(kind: CellKind): Cell {
  return { kind, machine: null, dir: 0, lamp: 'order', parcel: null, fault: null, badStamp: null, taps: 0, anim: 0 };
}

export function makeGrid(): LineState {
  const cells: Cell[] = [];
  for (let i = 0; i < CELLS; i++) cells.push(blank('empty'));
  cells[INLET] = blank('inlet');
  cells[OUTLET] = blank('outlet');
  return { cells, parcels: [], nextId: 1, tick: 0, jamTicks: 0, jamStruck: false, events: [] };
}

export function neighbour(i: number, dir: Dir): number {
  const c = colOf(i) + DX[dir];
  const r = rowOf(i) + DY[dir];
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return -1;
  return idx(c, r);
}

/** Where a parcel sitting in `i` wants to go. The Gate is the only two-output machine. */
export function targetOf(s: LineState, i: number, p: Parcel): number {
  const cell = s.cells[i];
  let dir = cell.dir;
  if (cell.machine !== null && machine(cell.machine).outputs === 'split') {
    dir = (p.kind === cell.lamp ? (cell.dir + 3) % 4 : (cell.dir + 1) % 4) as Dir;
  }
  return neighbour(i, dir);
}

function resolve(s: LineState, p: Parcel, dest: Dest, at: number): void {
  p.dead = true;
  s.events.push({ t: 'resolve', cell: at, dest, parcel: p });
}

function applyEntry(s: LineState, i: number, p: Parcel): void {
  const cell = s.cells[i];
  if (cell.machine === null) return;
  const def = machine(cell.machine);
  const stamp = cell.fault === 'MISSTAMP' ? (cell.badStamp ?? def.stamp) : def.stamp;
  if (stamp !== null) {
    p.stamps.push(stamp);
    p.pop = 1;
    s.events.push({ t: 'stamp', cell: i });
  }
  if (def.clearsBacklog) clearBacklog(s);
}

/** Routing a parcel through any Clock drains every BACKLOG fault on the grid. */
export function clearBacklog(s: LineState): void {
  for (const c of s.cells) {
    if (c.fault === 'BACKLOG') {
      c.fault = null;
      c.taps = 0;
    }
  }
}

function tryMove(s: LineState, p: Parcel, pendingClones: Parcel[]): boolean {
  const origin = p.cell;
  const t = targetOf(s, origin, p);
  if (t < 0) {
    s.cells[origin].parcel = null;
    resolve(s, p, 'fall', origin);
    return true;
  }
  const dst = s.cells[t];
  if (dst.kind === 'blocked' || dst.parcel !== null) return false;
  if (dst.kind === 'machine' && dst.fault === 'BACKLOG') return false;

  const originCell = s.cells[origin];
  originCell.parcel = null;
  p.from = origin;
  p.cell = t;
  if (originCell.fault === 'DUPLICATE' && !p.clone) {
    const twin = cloneParcel(p, s.nextId++);
    twin.cell = origin;
    twin.from = origin;
    pendingClones.push(twin);
  }

  if (dst.kind === 'outlet') {
    resolve(s, p, 'send', t);
    return true;
  }
  if (dst.kind === 'empty') {
    resolve(s, p, 'fall', t);
    return true;
  }
  dst.parcel = p;
  applyEntry(s, t, p);
  const def = dst.machine === null ? null : machine(dst.machine);
  if (def !== null && def.terminal !== null) {
    dst.parcel = null;
    resolve(s, p, def.terminal, t);
    return true;
  }
  p.holdLeft = (def?.holdTicks ?? 0) + (dst.fault === 'STALL' ? 3 : 0);
  return true;
}

/** One simulation step: holds drain, then parcels cascade forward as far as they can. */
export function tickGrid(s: LineState): void {
  s.tick++;
  for (const p of s.parcels) {
    p.from = p.cell;
    if (p.holdLeft > 0) p.holdLeft--;
  }
  const clones: Parcel[] = [];
  const moved = new Set<number>();
  let progress = true;
  while (progress) {
    progress = false;
    for (const p of s.parcels) {
      if (p.dead || p.holdLeft > 0 || moved.has(p.id)) continue;
      if (tryMove(s, p, clones)) {
        moved.add(p.id);
        progress = true;
      }
    }
  }
  for (const c of clones) {
    const home = s.cells[c.cell];
    if (home.parcel === null && home.kind === 'machine') {
      home.parcel = c;
      s.parcels.push(c);
    }
  }
  if (s.parcels.some((p) => p.dead)) s.parcels = s.parcels.filter((p) => !p.dead);
}
