import { FLOOR_PRICE, FLOOR_SIZES, TIERS, cleanConfig, def, defaultConfig, isSource } from '../content/machines';
import type { Config, Edge, Graph, Machine, MachineType, PortId } from './types';

/** Every edit is a pure function: graph in, new graph or a plain-words refusal out. */
export type Edit = { ok: true; graph: Graph; id: number } | { ok: false; why: string };

const yes = (graph: Graph, id = 0): Edit => ({ ok: true, graph, id });
const no = (why: string): Edit => ({ ok: false, why });

export const emptyGraph = (floor = 0): Graph => ({ nextId: 1, floor, baseFloor: floor, machines: [], edges: [] });
export const floorSize = (g: Graph): readonly [number, number] => FLOOR_SIZES[g.floor] ?? FLOOR_SIZES[0];
export const machineOf = (g: Graph, id: number): Machine | undefined => g.machines.find((m) => m.id === id);
export const machineAt = (g: Graph, x: number, y: number): Machine | undefined => g.machines.find((m) => m.x === x && m.y === y);
export const edgesFrom = (g: Graph, id: number, port: PortId): Edge[] => g.edges.filter((e) => e.from === id && e.port === port);

export function tileFree(g: Graph, x: number, y: number, ignore = 0): boolean {
  const [cols, rows] = floorSize(g);
  if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
  const at = machineAt(g, x, y);
  return !at || at.id === ignore;
}

export const tierPrice = (type: MachineType, tier: number): number =>
  Math.round(def(type).price * (1 + (TIERS[tier - 1] ?? TIERS[0]).price));

/** What the player paid for one machine: client equipment is free up to the tier it came with. */
export const paidFor = (m: Machine): number => tierPrice(m.type, m.tier) - (m.base > 0 ? tierPrice(m.type, m.base) : 0);

export const capital = (g: Graph): number =>
  g.machines.reduce((sum, m) => sum + paidFor(m), 0) + Math.max(0, g.floor - g.baseFloor) * FLOOR_PRICE;

export type Placement = { type: MachineType; x: number; y: number; rot?: number; tier?: number; cfg?: Config; fixed?: boolean; base?: number };

export function place(g: Graph, p: Placement): Edit {
  if (!tileFree(g, p.x, p.y)) return no('That tile is taken.');
  const m: Machine = {
    id: g.nextId, type: p.type, tier: p.tier ?? 1, x: p.x, y: p.y, rot: p.rot ?? 0,
    cfg: p.cfg ? cleanConfig(p.type, p.cfg) : defaultConfig(p.type), fixed: p.fixed ?? false, base: p.base ?? 0,
  };
  return yes({ ...g, nextId: g.nextId + 1, machines: [...g.machines, m] }, m.id);
}

function patch(g: Graph, id: number, change: Partial<Machine>): Edit {
  if (!machineOf(g, id)) return no('That machine is gone.');
  return yes({ ...g, machines: g.machines.map((m) => (m.id === id ? { ...m, ...change } : m)) }, id);
}

export function move(g: Graph, id: number, x: number, y: number): Edit {
  return tileFree(g, x, y, id) ? patch(g, id, { x, y }) : no('That tile is taken.');
}

export function rotate(g: Graph, id: number): Edit {
  const m = machineOf(g, id);
  return m ? patch(g, id, { rot: (m.rot + 1) % 4 }) : no('Select a machine first.');
}

export const configure = (g: Graph, id: number, cfg: Config): Edit => {
  const m = machineOf(g, id);
  return m ? patch(g, id, { cfg: cleanConfig(m.type, { ...m.cfg, ...cfg }) }) : no('That machine is gone.');
};

export function setTier(g: Graph, id: number, tier: number): Edit {
  const m = machineOf(g, id);
  if (!m) return no('That machine is gone.');
  if (tier < Math.max(1, m.base) || tier > def(m.type).tiers) return no('No such tier for this machine.');
  return patch(g, id, { tier });
}

export function remove(g: Graph, id: number): Edit {
  const m = machineOf(g, id);
  if (!m) return no('That machine is gone.');
  if (m.fixed) return no(`${def(m.type).name} belongs to the client and stays.`);
  return yes({ ...g, machines: g.machines.filter((k) => k.id !== id), edges: g.edges.filter((e) => e.from !== id && e.to !== id) });
}

/** Can a message leaving `from` ever come back to `to`'s start? Walks forward from `start`. */
function reaches(g: Graph, start: number, goal: number): boolean {
  const seen = new Set<number>([start]);
  const stack = [start];
  while (stack.length) {
    const at = stack.pop();
    if (at === goal) return true;
    for (const e of g.edges) {
      if (e.from !== at || seen.has(e.to)) continue;
      seen.add(e.to);
      stack.push(e.to);
    }
  }
  return false;
}

/** Why a wire may not be drawn, or null when it may. */
export function wireProblem(g: Graph, from: number, port: PortId, to: number): string | null {
  const a = machineOf(g, from);
  const b = machineOf(g, to);
  if (!a || !b) return 'That machine is gone.';
  if (from === to) return 'A machine cannot feed itself.';
  if (!def(a.type).ports.includes(port)) return `${def(a.type).name} has no "${port}" exit.`;
  if (isSource(b.type)) return `${def(b.type).name} only sends messages out.`;
  if (g.edges.some((e) => e.from === from && e.port === port && e.to === to)) return 'Those two are already connected.';
  if (reaches(g, to, from)) return 'That would send messages round in a circle.';
  return null;
}

export function connect(g: Graph, from: number, port: PortId, to: number): Edit {
  const why = wireProblem(g, from, port, to);
  if (why) return no(why);
  const edge: Edge = { id: g.nextId, from, port, to };
  return yes({ ...g, nextId: g.nextId + 1, edges: [...g.edges, edge] }, edge.id);
}

export function disconnect(g: Graph, id: number): Edit {
  if (!g.edges.some((e) => e.id === id)) return no('That wire is gone.');
  return yes({ ...g, edges: g.edges.filter((e) => e.id !== id) });
}

export function expand(g: Graph, maxFloor: number): Edit {
  if (g.floor >= maxFloor) return no('The floor is as large as this contract allows.');
  return yes({ ...g, floor: g.floor + 1 });
}

/** The nearest free tile to a wanted one, for copies and keyboard placing. */
export function nearestFree(g: Graph, x: number, y: number): { x: number; y: number } | null {
  const [cols, rows] = floorSize(g);
  let best: { x: number; y: number } | null = null;
  let score = Infinity;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const d = Math.abs(i - x) + Math.abs(j - y) * 1.01;
      if (d < score && tileFree(g, i, j)) {
        score = d;
        best = { x: i, y: j };
      }
    }
  }
  return best;
}

export function duplicate(g: Graph, id: number): Edit {
  const m = machineOf(g, id);
  if (!m) return no('Select a machine first.');
  if (isSource(m.type)) return no('The client has only one of these.');
  const spot = nearestFree(g, m.x, m.y + 1);
  return spot ? place(g, { type: m.type, x: spot.x, y: spot.y, rot: m.rot, tier: m.tier, cfg: m.cfg }) : no('There is no free tile left.');
}

/** Things a player probably wants to know before running. Never blocks a run. */
export function openExits(g: Graph): { id: number; port: PortId }[] {
  const quiet: readonly PortId[] = ['ok', 'spam', 'blocked', 'match', 'again', 'dead'];
  const out: { id: number; port: PortId }[] = [];
  for (const m of g.machines) {
    if (def(m.type).ports.length > 0 && !isSource(m.type) && !g.edges.some((e) => e.to === m.id)) continue;
    const ports = m.type === 'balance' ? [] : def(m.type).ports;
    for (const port of ports) {
      if (!quiet.includes(port) && edgesFrom(g, m.id, port).length === 0) out.push({ id: m.id, port });
    }
  }
  return out;
}
