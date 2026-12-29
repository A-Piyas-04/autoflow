import { PORT_NAME, def, isSource } from '../content/machines';
import { machineOf } from './graph';
import type { CaseDef, Effect, Graph, Scenario, SimState } from './types';

/** One thing that went wrong for one customer, with the first cause we can point at. */
export type Problem = {
  kind: 'missing' | 'repeat' | 'unwanted' | 'lost';
  effect: Effect | null;
  root: number;
  text: string;
  cause: string;
  machine: number | null;
  /** The idea worth looking up, never the exact wiring. */
  concept: string;
};

const DID: Record<Effect, string> = { email: 'got the welcome email', crm: 'was filed in the CRM', alert: 'reached the team', reply: 'was asked for an address' };
const NOT: Record<Effect, string> = { email: 'never got the welcome email', crm: 'was never filed in the CRM', alert: 'never reached the team', reply: 'was never asked for an address' };
const EFFECTS: readonly Effect[] = ['reply', 'email', 'crm', 'alert'];

/** Everything that could still happen to this customer has happened. */
export function settled(sc: Scenario, s: SimState, d: CaseDef): boolean {
  const c = s.cases[d.root];
  if (s.over) return true;
  if (c.live > 0 || s.pending.some((p) => sc.msgs[p.msg].root === d.root)) return false;
  const due = d.msgs.filter((i) => sc.msgs[i].at !== null).length;
  return c.arrived >= due;
}

/** The machine a customer's message is still sitting in, if any. */
function waitingAt(g: Graph, sc: Scenario, s: SimState, root: number): { cause: string; machine: number } | null {
  for (const m of g.machines) {
    const st = s.machines[m.id];
    if (!st || ![...st.q, ...st.jobs].some((k) => sc.msgs[k.p.msg].root === root)) continue;
    const idle = isSource(m.type) && !g.edges.some((e) => e.from === m.id);
    const name = def(m.type).name;
    return { cause: idle ? `It is still sitting in ${name}, which is not connected to anything.` : `It was still waiting at ${name} when the shift ended.`, machine: m.id };
  }
  return null;
}

function why(g: Graph, sc: Scenario, s: SimState, d: CaseDef): { cause: string; machine: number | null } {
  const c = s.cases[d.root];
  if (c.lost) return { cause: c.lost, machine: null };
  const stuck = c.live > 0 ? waitingAt(g, sc, s, d.root) : null;
  if (stuck) return stuck;
  const failed = c.ends.find((e) => e.port === 'failed' || e.port === 'dead');
  const end = failed ?? c.ends[c.ends.length - 1];
  if (!end) return { cause: c.live > 0 ? 'The message was still on its way when the shift ended.' : 'It never entered the system.', machine: null };
  const m = machineOf(g, end.machine);
  const name = m ? def(m.type).name : 'a removed machine';
  if (!m || end.port === null) return { cause: `It stopped at ${name}: ${end.why}.`, machine: end.machine };
  const left = `${name} sent it out by "${PORT_NAME[end.port]}" (${end.why})`;
  return { cause: `${left}, and nothing is connected there.`, machine: end.machine };
}

function repeatCause(g: Graph, s: SimState, d: CaseDef, effect: Effect): { cause: string; machine: number | null; concept: string } {
  const hits = s.ledger.filter((l) => l.root === d.root && l.effect === effect);
  const [a, b] = hits;
  if (a && b && a.msg !== b.msg) {
    return { cause: 'The same customer came through more than once, and nothing recognised them.', machine: b.machine, concept: 'Remembering what has already passed' };
  }
  const split = s.cases[d.root].split;
  const m = split ? machineOf(g, split.machine) : undefined;
  if (m && split) return { cause: `${def(m.type).name} copied the message onto several wires, and two copies did the same job.`, machine: m.id, concept: 'One exit, many wires: each one carries a copy' };
  return { cause: 'The message passed two machines that do the same job.', machine: b?.machine ?? null, concept: 'One job, one machine per message' };
}

const CONCEPT: Record<Effect, string> = {
  email: 'Finding an address before using it', crm: 'Finding an address before using it',
  alert: 'Sorting messages by what they need', reply: 'Handling the "no" case',
};

/** Everything wrong with one customer's case so far. Missing things only count once settled. */
export function problems(g: Graph, sc: Scenario, s: SimState, d: CaseDef): Problem[] {
  const c = s.cases[d.root];
  const out: Problem[] = [];
  if (c.lost) {
    out.push({ kind: 'lost', effect: null, root: d.root, text: `${d.name}'s message was lost`, cause: c.lost, machine: null, concept: 'Capacity: arrivals against what each machine can finish' });
  }
  for (const effect of EFFECTS) {
    const needed = d.needs.some((n) => n.effect === effect);
    const n = c.counts[effect];
    if (!needed && n > 0) {
      const hit = s.ledger.find((l) => l.root === d.root && l.effect === effect);
      const who = d.intent === 'spam' ? 'A spammer' : d.name;
      const text = d.intent === 'spam' ? `${who} ${DID[effect]}` : `${who} ${DID[effect]}, which the brief does not ask for`;
      out.push({ kind: 'unwanted', effect, root: d.root, text, cause: `${hit ? nameOf(g, hit.machine) : 'A machine'} accepted a message it should never have received.`, machine: hit?.machine ?? null, concept: 'Sorting before acting' });
    } else if (needed && n > 1) {
      out.push({ kind: 'repeat', effect, root: d.root, text: `${d.name} ${DID[effect]} ${n === 2 ? 'twice' : n + ' times'}`, ...repeatCause(g, s, d, effect) });
    }
  }
  if (c.lost || !settled(sc, s, d)) return out;
  const missing = d.needs.filter((n) => c.counts[n.effect] === 0);
  // If we never asked, the rest could not happen: report the first cause only.
  const first = missing.find((n) => n.effect === 'reply') ?? missing[0];
  if (first) out.push({ kind: 'missing', effect: first.effect, root: d.root, text: `${d.name} ${NOT[first.effect]}`, ...why(g, sc, s, d), concept: CONCEPT[first.effect] });
  return out;
}

const nameOf = (g: Graph, id: number): string => {
  const m = machineOf(g, id);
  return m ? def(m.type).name : 'A machine';
};

/** Live score for the HUD: customers fully handled, and customers something went wrong for. */
export function tally(g: Graph, sc: Scenario, s: SimState): { right: number; wrong: number; total: number; list: Problem[] } {
  let right = 0;
  let wrong = 0;
  const list: Problem[] = [];
  for (const d of sc.cases) {
    const c = s.cases[d.root];
    if (c.arrived === 0 && !s.over) continue;
    const p = problems(g, sc, s, d);
    if (p.length > 0) {
      wrong++;
      list.push(...p);
    } else if (settled(sc, s, d)) right++;
  }
  return { right, wrong, total: sc.cases.length, list };
}
