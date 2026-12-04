import { Rng } from '../../core/rng';
import { app } from './apps';
import type { AppId, Effect, Packet, PortId } from './apps';
import { curve, inPort, length, outPort } from './layout';
import type { Curve } from './layout';
import { LEVELS } from './levels';
import type { Level } from './levels';
import { makeBatch } from './messages';
import type { Msg } from './messages';

export type FlowNode = {
  id: number; app: AppId; col: number; row: number; fixed: boolean;
  /** Ticks left on the "just worked" glow and on the red error flash. */
  flash: number; fail: number;
  /** The tick it was put on the board: the view drops it into its slot from here. */
  born: number;
};
export type Wire = { id: number; from: number; port: PortId; to: number; len: number; curve: Curve };
export type Item = { id: number; msg: number; wire: number; node: number; t: number; hold: number; hops: number; packet: Packet };
export type Outcome = {
  msg: Msg; copies: number; effects: Effect[]; error: string | null; done: boolean; ok: boolean; line: string;
};
export type Pop = { node: number; text: string; tone: 'ok' | 'bad' | 'info'; at: number };
/** A burst at a node. A 'link' also names the new wire, so a spark can run along it first. */
export type Fx = { node: number; kind: Effect | 'error' | 'link' | 'place'; at: number; wire?: number };
export type Phase = 'home' | 'map' | 'intro' | 'brief' | 'build' | 'run' | 'result';

export type FlowRun = {
  level: Level;
  index: number;
  phase: Phase;
  tick: number;
  nodes: FlowNode[];
  wires: Wire[];
  items: Item[];
  outcomes: Outcome[];
  batch: Msg[];
  /** How many of the batch the current phase plays (the intro plays a few). */
  plays: number;
  spawned: number;
  nextSpawn: number;
  stock: Partial<Record<AppId, number>>;
  unlocked: AppId | null;
  selected: AppId | null;
  /** A wire being dragged. `snap` is the node the magnet has caught, if any. */
  drag: { from: number; port: PortId; x: number; z: number; snap: number | null } | null;
  hover: { x: number; z: number };
  pops: Pop[];
  fx: Fx[];
  /** Newest first, at most FEED_MAX. */
  feed: Outcome[];
  /** Bumped on every structural change, so views and the HUD rebuild only then. */
  rev: number;
  ids: number;
  wired: boolean;
  /** How many times Run was pressed on this visit. */
  runs: number;
  /** Nodes that handled at least one message in this run: an idle node costs a star. */
  busy: number[];
  /** The board node whose menu is open, if any. */
  inspect: number | null;
  result: { pass: boolean; ok: number; total: number } | null;
};

export const FEED_MAX = 7;

const TRIGGER_ROWS: readonly (readonly number[])[] = [[], [1], [0, 2], [0, 1, 2], [0, 1, 2, 3]];

export function newRun(index: number): FlowRun {
  const level = LEVELS[index];
  const r: FlowRun = {
    level, index, phase: 'map', tick: 0, nodes: [], wires: [], items: [], outcomes: [],
    batch: makeBatch(level.mix, level.channels, new Rng(level.seed)), plays: 0, spawned: 0, nextSpawn: 0,
    stock: { ...level.palette }, unlocked: null, selected: null, drag: null, hover: { x: 99, z: 99 },
    pops: [], fx: [], feed: [], rev: 0, ids: 1, wired: false, runs: 0, busy: [], inspect: null, result: null,
  };
  if (level.prebuilt) {
    const made = level.prebuilt.nodes.map(([a, c, row]) => addNode(r, a, c, row, app(a).kind === 'trigger'));
    for (const [f, port, t] of level.prebuilt.wires) connect(r, made[f].id, port, made[t].id);
  } else {
    const rows = TRIGGER_ROWS[level.channels.length];
    level.channels.forEach((ch, i) => addNode(r, ch, 0, rows[i], true));
  }
  return r;
}

export function addNode(r: FlowRun, a: AppId, col: number, row: number, fixed: boolean): FlowNode {
  const n: FlowNode = { id: r.ids++, app: a, col, row, fixed, flash: 0, fail: 0, born: r.tick };
  r.nodes.push(n);
  r.rev++;
  return n;
}

export const nodeById = (r: FlowRun, id: number): FlowNode | undefined => r.nodes.find((n) => n.id === id);
export const nodeAt = (r: FlowRun, col: number, row: number): FlowNode | undefined =>
  r.nodes.find((n) => n.col === col && n.row === row);

export function wireCurve(r: FlowRun, from: number, port: PortId, to: number): Curve | null {
  const a = nodeById(r, from);
  const b = nodeById(r, to);
  if (!a || !b) return null;
  const outs = app(a.app).outs;
  return curve(outPort(a.col, a.row, outs.indexOf(port), outs.length), inPort(b.col, b.row));
}

/** Wire an exit to a node. Refuses duplicates, self-wires and wires into a trigger. */
export function connect(r: FlowRun, from: number, port: PortId, to: number): boolean {
  const target = nodeById(r, to);
  if (from === to || !target || app(target.app).kind === 'trigger') return false;
  if (r.wires.some((w) => w.from === from && w.port === port && w.to === to)) return false;
  const c = wireCurve(r, from, port, to);
  if (!c) return false;
  r.wires.push({ id: r.ids++, from, port, to, len: Math.max(0.5, length(c)), curve: c });
  r.rev++;
  return true;
}

export function place(r: FlowRun, a: AppId, col: number, row: number): boolean {
  if ((r.stock[a] ?? 0) <= 0 || nodeAt(r, col, row)) return false;
  r.stock[a] = (r.stock[a] ?? 0) - 1;
  addNode(r, a, col, row, false);
  if ((r.stock[a] ?? 0) <= 0) r.selected = null;
  return true;
}

/** Items on removed wires or nodes are dropped; the copy simply ends. */
export function cutWire(r: FlowRun, id: number, drop: (i: Item) => void): void {
  for (const i of r.items) if (i.wire === id) drop(i);
  r.wires = r.wires.filter((w) => w.id !== id);
  r.rev++;
}

export function removeNode(r: FlowRun, id: number, drop: (i: Item) => void): boolean {
  const n = nodeById(r, id);
  if (!n || n.fixed) return false;
  for (const w of r.wires.filter((w) => w.from === id || w.to === id)) cutWire(r, w.id, drop);
  for (const i of r.items) if (i.node === id) drop(i);
  r.nodes = r.nodes.filter((x) => x.id !== id);
  if (r.inspect === id) r.inspect = null;
  r.stock[n.app] = (r.stock[n.app] ?? 0) + 1;
  r.rev++;
  return true;
}

/** Back to the start of the batch, keeping the workflow. */
export function resetTraffic(r: FlowRun, plays: number): void {
  r.items = [];
  r.outcomes = [];
  r.feed = [];
  r.pops = [];
  r.fx = [];
  r.spawned = 0;
  r.plays = plays;
  r.nextSpawn = r.tick + 6;
  r.result = null;
  r.busy = [];
  for (const n of r.nodes) {
    n.flash = 0;
    n.fail = 0;
  }
  r.rev++;
}
