import type { Mission } from '../content/missions';
import { connect, emptyGraph, place } from './graph';
import type { Edit } from './graph';
import { buildSample, buildShift } from './traffic';
import type { Graph, Scenario } from './types';

const need = (e: Edit): Graph => {
  if (!e.ok) throw new Error('bad mission data: ' + e.why);
  return e.graph;
};

/** The floor as the client hands it over. */
export function startGraph(m: Mission): Graph {
  let g = emptyGraph(m.floor);
  const ids: number[] = [];
  for (const p of m.prebuilt.machines) {
    const e = place(g, p);
    g = need(e);
    if (e.ok) ids.push(e.id);
  }
  for (const [from, port, to] of m.prebuilt.wires) g = need(connect(g, ids[from], port, ids[to]));
  return g;
}

export const shiftFor = (m: Mission, seed = m.plan.seed): Scenario => buildShift({ ...m.plan, seed });
export const sampleFor = (m: Mission): Scenario => buildSample(m.plan, m.sample);
/** The same labelled customers, faster: what the player watches go wrong before the brief. */
export const incidentFor = (m: Mission): Scenario => buildSample(m.plan, m.sample, 550);
