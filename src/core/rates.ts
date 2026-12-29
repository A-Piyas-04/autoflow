import { TIERS, cfgNum, cfgStr, def } from '../content/machines';
import { capital } from './graph';
import type { CaseState, Graph, MState, Machine, Scenario, SimState } from './types';

export const freshMachine = (): MState => ({
  q: [], jobs: [], inbound: 0, gate: 0, turn: 0, mem: {}, done: 0, failed: 0, busy: 0, waitSum: 0, peak: 0, cost: 0, recent: [], blocked: false,
});
const freshCase = (): CaseState => ({
  live: 0, arrived: 0, counts: { email: 0, crm: 0, alert: 0, reply: 0 }, first: { email: -1, crm: -1, alert: -1, reply: -1 },
  ends: [], split: null, lost: null, answered: false,
});

export function freshState(g: Graph, sc: Scenario): SimState {
  const machines: Record<string, MState> = {};
  for (const m of g.machines) machines[m.id] = freshMachine();
  return {
    now: 0, rng: sc.seed, nextPacket: 1, nextMsg: 0, pending: [], machines, transit: [], cases: sc.cases.map(freshCase),
    times: sc.msgs.map(() => -1), ledger: [], trace: [], samples: [], calls: [], peakCapital: capital(g), over: null,
  };
}

/** Time a message spends on a wire: a base hop plus a little for every tile. */
export const travelMs = (a: Machine, b: Machine): number => 300 + 120 * (Math.abs(a.x - b.x) + Math.abs(a.y - b.y));

export const queueCap = (m: Machine): number => (m.type === 'buffer' ? cfgNum(m.cfg, 'size', 20) : def(m.type).queue);
export const tierOf = (m: Machine): (typeof TIERS)[number] => TIERS[m.tier - 1] ?? TIERS[0];
/** Rated capacity in messages per minute. */
export const ratePerMin = (m: Machine): number => {
  if (m.type === 'limiter') return cfgNum(m.cfg, 'perMin', 30);
  const extra = m.type === 'crm' && cfgStr(m.cfg, 'mode') === 'upsert' ? 1.3 : 1;
  return Math.round((def(m.type).workers * 60000 * tierOf(m).speed) / (def(m.type).serviceMs * extra));
};

/** Is anything inside this machine, on a wire touching it, or waiting to leave by that wire? */
export function machineBusy(g: Graph, s: SimState, id: number): boolean {
  const st = s.machines[id];
  if (st && (st.q.length > 0 || st.jobs.length > 0 || st.inbound > 0)) return true;
  return g.edges.some((e) => (e.from === id || e.to === id) && edgeBusy(s, e.id));
}
export function edgeBusy(s: SimState, edge: number): boolean {
  return s.transit.some((t) => t.edge === edge) || Object.values(s.machines).some((m) => m.jobs.some((j) => j.out?.some((o) => o.edge === edge)));
}
