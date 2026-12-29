import { def, isSource } from '../content/machines';
import { connect, move, nearestFree, place, tileFree } from './graph';
import type { Edit } from './graph';
import type { Graph, MachineType, Scenario, SimState } from './types';

/**
 * Lay a saved plan onto a floor. The client's own machines on the floor take the plan's
 * matching roles; everything else must be a tool this contract offers.
 */
export function applyPlan(floor: Graph, plan: Graph, tools: readonly MachineType[]): Edit {
  let g: Graph = { ...floor, floor: Math.max(floor.floor, plan.floor), edges: [] };
  const ids = new Map<number, number>();
  const spare = [...floor.machines];
  for (const m of [...plan.machines].sort((a, b) => Number(isSource(b.type)) - Number(isSource(a.type)))) {
    const at = spare.findIndex((k) => k.type === m.type && k.base > 0);
    const own = at >= 0 ? spare.splice(at, 1)[0] : null;
    if (own) {
      if (tileFree(g, m.x, m.y, own.id)) {
        const e = move(g, own.id, m.x, m.y);
        if (e.ok) g = e.graph;
      }
      ids.set(m.id, own.id);
      continue;
    }
    if (isSource(m.type)) continue;
    if (!tools.includes(m.type)) return { ok: false, why: `This contract does not offer ${def(m.type).name}.` };
    const spot = tileFree(g, m.x, m.y) ? m : nearestFree(g, m.x, m.y);
    if (!spot) return { ok: false, why: 'The plan does not fit on this floor.' };
    const e = place(g, { type: m.type, x: spot.x, y: spot.y, rot: m.rot, tier: m.tier, cfg: m.cfg });
    if (!e.ok) return e;
    g = e.graph;
    ids.set(m.id, e.id);
  }
  for (const w of plan.edges) {
    const from = ids.get(w.from);
    const to = ids.get(w.to);
    if (from === undefined || to === undefined) continue;
    const e = connect(g, from, w.port, to);
    if (e.ok) g = e.graph;
  }
  return { ok: true, graph: g, id: 0 };
}

/** Does a saved simulation really belong to this floor and this shift? */
export function fits(s: SimState, g: Graph, sc: Scenario): boolean {
  const machines = new Set(g.machines.map((m) => m.id));
  const edges = new Set(g.edges.map((e) => e.id));
  const msgs = sc.msgs.length;
  const okPacket = (p: { msg: number }): boolean => p.msg < msgs;
  if (s.cases.length !== sc.cases.length || s.times.length !== msgs || s.nextMsg > msgs || s.now > sc.hardStop) return false;
  if (Object.keys(s.machines).length !== machines.size) return false;
  for (const [id, m] of Object.entries(s.machines)) {
    if (!machines.has(Number(id)) || !m.q.every((q) => okPacket(q.p))) return false;
    if (!m.jobs.every((j) => okPacket(j.p) && (j.out ?? []).every((o) => edges.has(o.edge) && okPacket(o.p)))) return false;
  }
  return s.transit.every((t) => edges.has(t.edge) && okPacket(t.p)) && s.pending.every((p) => p.msg < msgs) && s.ledger.every((l) => l.root < sc.cases.length && l.msg < msgs);
}
