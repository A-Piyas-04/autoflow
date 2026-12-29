import { floorSize, machineOf } from './graph';
import { DIRS, SUB, cellCentre, inputSpot, outputSpot, portPoint } from './layout';
import type { PortSpot, Pt } from './layout';
import type { Graph, PortId } from './types';

/** A cable's path on the floor, and the points where it bridges over another cable. */
export type Route = { pts: Pt[]; hops: Pt[] };

/** Cells kept free around the floor so a cable can always go around. */
const MARGIN = 3;
const TURN = 0.9;
const SHARE = 2.6;
const CROSS = 0.9;

type Field = { w: number; h: number; blocked: Uint8Array; horizontal: Uint8Array; vertical: Uint8Array };

function fieldOf(g: Graph): Field {
  const [cols, rows] = floorSize(g);
  const w = cols * SUB + MARGIN * 2;
  const h = rows * SUB + MARGIN * 2;
  const f: Field = { w, h, blocked: new Uint8Array(w * h), horizontal: new Uint8Array(w * h), vertical: new Uint8Array(w * h) };
  for (const m of g.machines) {
    for (let j = 1; j <= 5; j++) for (let i = 1; i <= 5; i++) f.blocked[index(f, m.x * SUB + i, m.y * SUB + j)] = 1;
  }
  return f;
}

const index = (f: Field, cx: number, cy: number): number => (cy + MARGIN) * f.w + cx + MARGIN;

/** A binary heap of [priority, state] pairs held in two flat arrays. */
class Heap {
  private readonly key: number[] = [];
  private readonly val: number[] = [];
  get size(): number { return this.key.length; }

  push(k: number, v: number): void {
    let i = this.key.length;
    this.key.push(k);
    this.val.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.key[p] <= k) break;
      this.swap(i, p);
      i = p;
    }
  }

  pop(): number {
    const top = this.val[0];
    const last = this.key.length - 1;
    this.swap(0, last);
    this.key.pop();
    this.val.pop();
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      if (l >= last) break;
      const c = l + 1 < last && this.key[l + 1] < this.key[l] ? l + 1 : l;
      if (this.key[c] >= this.key[i]) break;
      this.swap(i, c);
      i = c;
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.key[a], this.key[b]] = [this.key[b], this.key[a]];
    [this.val[a], this.val[b]] = [this.val[b], this.val[a]];
  }
}

/** Shortest tidy path between two cells: few turns, own lane, right-angle crossings. */
function search(f: Field, from: PortSpot, to: PortSpot): number[] | null {
  const start = index(f, from.cx, from.cy);
  const goal = index(f, to.cx, to.cy);
  const gx = goal % f.w;
  const gy = Math.floor(goal / f.w);
  const best = new Float32Array(f.w * f.h * 4).fill(Infinity);
  const prev = new Int32Array(f.w * f.h * 4).fill(-1);
  const heap = new Heap();
  best[start * 4 + from.dir] = 0;
  heap.push(0, start * 4 + from.dir);
  const arrive = (to.dir + 2) % 4;
  while (heap.size > 0) {
    const state = heap.pop();
    const cell = state >> 2;
    const dir = state & 3;
    if (cell === goal) return unwind(prev, state);
    const cx = cell % f.w;
    const cy = Math.floor(cell / f.w);
    for (let d = 0; d < 4; d++) {
      if (d === (dir + 2) % 4) continue;
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h) continue;
      const n = ny * f.w + nx;
      if (f.blocked[n] && n !== goal) continue;
      const flat = d % 2 === 0;
      const along = flat ? f.horizontal[n] : f.vertical[n];
      const across = flat ? f.vertical[n] : f.horizontal[n];
      let cost = best[state] + 1 + (d === dir ? 0 : TURN) + (along ? SHARE : 0) + (across ? CROSS : 0);
      if (n === goal && d !== arrive) cost += TURN;
      const key = n * 4 + d;
      if (cost >= best[key]) continue;
      best[key] = cost;
      prev[key] = state;
      heap.push(cost + Math.abs(nx - gx) + Math.abs(ny - gy), key);
    }
  }
  return null;
}

function unwind(prev: Int32Array, end: number): number[] {
  const cells: number[] = [];
  for (let s = end; s >= 0; s = prev[s]) cells.push(s >> 2);
  return cells.reverse();
}

/** Marks a path as used and reports where it crosses an earlier one at a right angle. */
function claim(f: Field, cells: readonly number[]): number[] {
  const crossed: number[] = [];
  for (let i = 1; i < cells.length; i++) {
    const flat = Math.abs(cells[i] - cells[i - 1]) === 1;
    const straight = i + 1 >= cells.length || Math.abs(cells[i + 1] - cells[i]) === (flat ? 1 : f.w);
    const other = flat ? f.vertical : f.horizontal;
    if (other[cells[i]] && straight && i < cells.length - 1) crossed.push(cells[i]);
    for (const c of [cells[i - 1], cells[i]]) (flat ? f.horizontal : f.vertical)[c] = 1;
  }
  return crossed;
}

function toRoute(g: Graph, f: Field, cells: readonly number[], a: Pt, b: Pt): Route {
  const at = (c: number): Pt => cellCentre(g, (c % f.w) - MARGIN, Math.floor(c / f.w) - MARGIN);
  const all = [a, ...cells.map(at), b];
  const pts = all.filter((p, i) => {
    if (i === 0 || i === all.length - 1) return true;
    const u = all[i - 1];
    const v = all[i + 1];
    return Math.abs((p.x - u.x) * (v.z - p.z) - (p.z - u.z) * (v.x - p.x)) > 1e-6;
  });
  return { pts, hops: claim(f, cells).map(at) };
}

const direct = (a: Pt, b: Pt): Route => ({ pts: [a, b], hops: [] });

/** Routes every cable, oldest first, so adding one never moves the ones already laid. */
export function routeAll(g: Graph): Map<number, Route> {
  const f = fieldOf(g);
  const out = new Map<number, Route>();
  for (const e of [...g.edges].sort((p, q) => p.id - q.id)) {
    const from = machineOf(g, e.from);
    const to = machineOf(g, e.to);
    if (!from || !to) continue;
    const s = outputSpot(from, e.port);
    const t = inputSpot(to);
    const a = portPoint(g, from, s);
    const b = portPoint(g, to, t);
    const cells = search(f, s, t);
    out.set(e.id, cells ? toRoute(g, f, cells, a, b) : direct(a, b));
  }
  return out;
}

/** The path a cable would take, or a straight line to the pointer while it has no target. */
export function previewRoute(g: Graph, from: number, port: PortId, target: number | Pt): Route {
  const m = machineOf(g, from);
  if (!m) return { pts: [], hops: [] };
  const s = outputSpot(m, port);
  const a = portPoint(g, m, s);
  if (typeof target !== 'number') return direct(a, target);
  const to = machineOf(g, target);
  if (!to) return direct(a, a);
  const f = fieldOf(g);
  const t = inputSpot(to);
  const cells = search(f, s, t);
  return cells ? toRoute(g, f, cells, a, portPoint(g, to, t)) : direct(a, portPoint(g, to, t));
}
