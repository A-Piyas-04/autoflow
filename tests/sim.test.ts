import { describe, expect, it } from 'vitest';
import type { Channel, Config, Graph, MachineType, PortId, Scenario } from '../src/core/types';
import { connect, emptyGraph, place } from '../src/core/graph';
import { missionById } from '../src/content/missions';
import type { Kind } from '../src/content/messages';
import { settled } from '../src/core/judge';
import { freshState, queueCap } from '../src/core/rates';
import { Sim, TICK } from '../src/core/sim';
import { shiftFor } from '../src/core/setup';
import { buildSample } from '../src/core/traffic';
import type { Policy, TrafficPlan } from '../src/core/traffic';
import { Play } from '../src/game/play';
import { run } from './drive';
import { SOLUTIONS } from './solutions';

const within = { email: 30000, crm: 30000, reply: 30000, alert: 30000 };
const ALL: Policy = { welcome: true, crm: true, ask: true, alert: true, within };
const plan = (policy: Partial<Policy> = {}): TrafficPlan => ({ trade: 'gym', seed: 7, channels: {}, waves: [], events: [], grace: 60000, policy: { ...ALL, ...policy } });
const send = (list: [Kind, Channel][], policy: Partial<Policy> = {}, gap?: number, events: Scenario['events'] = []): Scenario => ({ ...buildSample(plan(policy), list, gap), events });

type Row = [MachineType, Config?, number?];
/** Machines in a line of tiles; wires by index. */
function floor(rows: Row[], wires: [number, PortId, number][]): Graph {
  let g = emptyGraph(3);
  const ids = rows.map(([type, cfg, tier], i) => {
    const e = place(g, { type, x: i % 10, y: Math.floor(i / 10) * 2, cfg, tier });
    if (!e.ok) throw new Error(e.why);
    g = e.graph;
    return e.id;
  });
  for (const [a, port, b] of wires) { const e = connect(g, ids[a], port, ids[b]); if (!e.ok) throw new Error(e.why); g = e.graph; }
  return g;
}
const count = (s: Sim, effect: string): number => s.s.ledger.filter((l) => l.effect === effect).length;
const many = (n: number, kind: Kind = 'lead', c: Channel = 'gmail'): [Kind, Channel][] => Array.from({ length: n }, () => [kind, c]);

describe('determinism', () => {
  const m = missionById('gym-3');
  const s = SOLUTIONS.find((x) => x.name === 'retry engine');
  if (!m || !s) throw new Error('fixture missing');
  it('gives the same run twice, and different customers for another seed', () => {
    const { g } = s.build();
    expect(JSON.stringify(run(g, shiftFor(m)).s)).toBe(JSON.stringify(run(g, shiftFor(m)).s));
    expect(JSON.stringify(shiftFor(m, 5).msgs)).not.toBe(JSON.stringify(shiftFor(m).msgs));
  });
  it('does not depend on speed, frame rate or pauses', () => {
    const finish = (speed: 1 | 2 | 4, dt: number, pauses: boolean): string => {
      const p = new Play(m, null, false, s.build().g);
      p.operate();
      p.speed = speed;
      for (let i = 0; i < 40000 && p.running; i++) {
        if (pauses && i % 97 === 0) { p.togglePause(); p.advance(dt); p.nudge(); p.togglePause(); }
        p.advance(dt);
      }
      if (!p.last) throw new Error('never finished');
      return JSON.stringify(p.last.sim.s);
    };
    const plain = finish(1, 16.7, false);
    expect(finish(4, 16.7, false)).toBe(plain);
    expect(finish(2, 90, true)).toBe(plain);
  });
  it('continues from JSON exactly as if it had never stopped', () => {
    const { g } = s.build();
    const sc = shiftFor(m);
    const a = new Sim(g, sc, freshState(g, sc));
    for (let i = 0; i < 700; i++) a.step();
    const b = new Sim(g, sc, JSON.parse(JSON.stringify(a.s)));
    while (!a.s.over) a.step();
    while (!b.s.over) b.step();
    expect(JSON.stringify(b.s)).toBe(JSON.stringify(a.s));
  });
});

describe('queues and capacity', () => {
  it('never holds more than a machine has room for, and loses nobody to a full line inside', () => {
    const g = floor([['gmail'], ['extract'], ['crm']], [[0, 'out', 1], [1, 'out', 2]]);
    const sim = new Sim(g, send(many(20), {}, 200), freshState(g, send(many(20), {}, 200)));
    let blocked = false;
    while (!sim.s.over) {
      sim.step();
      for (const m of g.machines) {
        const st = sim.s.machines[m.id];
        expect(st.q.length).toBeLessThanOrEqual(queueCap(m));
        blocked ||= st.blocked;
      }
    }
    expect(blocked).toBe(true);
    expect(count(sim, 'crm')).toBe(20);
  });
  it('gets faster with a higher tier and with two machines behind a balancer', () => {
    const time = (g: Graph): number => run(g, send(many(16), { crm: false }, 200)).s.now;
    const one = time(floor([['gmail'], ['email']], [[0, 'out', 1]]));
    const fast = time(floor([['gmail'], ['email', undefined, 2]], [[0, 'out', 1]]));
    const two = time(floor([['gmail'], ['balance'], ['email'], ['email']], [[0, 'out', 1], [1, 'a', 2], [1, 'b', 3]]));
    expect(fast).toBeLessThan(one * 0.75);
    expect(two).toBeLessThan(one * 0.8);
  });
  it('shares through a balancer but copies through two wires on one exit', () => {
    const shared = run(floor([['gmail'], ['balance'], ['email'], ['email']], [[0, 'out', 1], [1, 'a', 2], [1, 'b', 3]]), send(many(6)));
    const copied = run(floor([['gmail'], ['email'], ['email']], [[0, 'out', 1], [0, 'out', 2]]), send(many(6)));
    expect(count(shared, 'email')).toBe(6);
    expect(count(copied, 'email')).toBe(12);
  });
  it('keeps the books straight: every message ends once, nothing is left alive', () => {
    for (const s of SOLUTIONS) {
      const m = missionById(s.mission);
      if (!m) throw new Error(s.mission);
      const sc = shiftFor(m);
      const sim = run(s.build().g, sc);
      expect(sim.s.over, s.name).toBe('drained');
      expect(sim.s.transit, s.name).toHaveLength(0);
      for (const d of sc.cases) {
        expect(sim.s.cases[d.root].live, s.name).toBe(0);
        expect(settled(sc, sim.s, d)).toBe(true);
      }
      for (const st of Object.values(sim.s.machines)) expect([st.q.length, st.jobs.length, st.inbound]).toEqual([0, 0, 0]);
    }
  });
  it('steps in fixed 50 ms ticks', () => {
    const g = floor([['gmail']], []);
    const sc = send(many(1));
    const sim = new Sim(g, sc, freshState(g, sc));
    sim.step();
    expect(sim.s.now).toBe(TICK);
  });
});

describe('machines', () => {
  it('needs an address to email, and finds one that was typed', () => {
    const blind = run(floor([['whatsapp'], ['email']], [[0, 'out', 1]]), send(many(3, 'lead', 'whatsapp')));
    expect(count(blind, 'email')).toBe(0);
    const read = run(floor([['whatsapp'], ['extract'], ['email']], [[0, 'out', 1], [1, 'out', 2]]), send(many(3, 'lead', 'whatsapp')));
    expect(count(read, 'email')).toBe(3);
  });
  it('gets an answer after asking, on the same conversation', () => {
    const g = floor([['whatsapp'], ['extract'], ['check'], ['email'], ['reply']], [[0, 'out', 1], [1, 'out', 2], [2, 'yes', 3], [2, 'no', 4]]);
    const sim = run(g, send(many(2, 'ask', 'whatsapp'), { crm: false }));
    expect([count(sim, 'reply'), count(sim, 'email')]).toEqual([2, 2]);
  });
  it('asks an impatient customer once when Memory guards the reply', () => {
    const base: Row[] = [['whatsapp'], ['extract'], ['check'], ['email'], ['reply']];
    const wires: [number, PortId, number][] = [[0, 'out', 1], [1, 'out', 2], [2, 'yes', 3]];
    expect(count(run(floor(base, [...wires, [2, 'no', 4]]), send([['nudge', 'whatsapp']])), 'reply')).toBe(2);
    expect(count(run(floor([...base, ['memory']], [...wires, [2, 'no', 5], [5, 'first', 4]]), send([['nudge', 'whatsapp']])), 'reply')).toBe(1);
  });
  it('drops a repeated event but keeps a second request, unless set to "same person"', () => {
    const f = (cfg: Config): Graph => floor([['gmail'], ['dedup', cfg], ['email']], [[0, 'out', 1], [1, 'first', 2]]);
    expect(count(run(f({ scope: 'event', ttl: 30 }), send([['dup', 'gmail']])), 'email')).toBe(1);
    expect(count(run(f({ scope: 'event', ttl: 30 }), send([['twin', 'gmail']])), 'email')).toBe(2);
    expect(count(run(f({ scope: 'person', ttl: 60 }), send([['twin', 'gmail']])), 'email')).toBe(1);
  });
  it('files the same event twice when set to save again, once when it checks first', () => {
    const f = (mode: string): number => run(floor([['gmail'], ['crm', { mode }]], [[0, 'out', 1]]), send([['dup', 'gmail']])).s.ledger.length;
    expect([f('create'), f('upsert')]).toEqual([2, 1]);
  });
  it('retries through an outage and gives up on a missing address', () => {
    const out = [{ kind: 'outage', service: 'email', from: 0, to: 6000, limit: 0, label: 'down' }] as const;
    const wires: [number, PortId, number][] = [[0, 'out', 1], [1, 'failed', 2]];
    expect(count(run(floor([['gmail'], ['email']], [[0, 'out', 1]]), send(many(2), {}, undefined, out)), 'email')).toBe(0);
    expect(count(run(floor([['gmail'], ['email'], ['retry']], wires), send(many(2), {}, undefined, out)), 'email')).toBe(2);
    const never = run(floor([['whatsapp'], ['email'], ['retry']], wires), send(many(1, 'silent', 'whatsapp')));
    expect(count(never, 'email')).toBe(0);
    expect(never.s.now).toBeLessThan(20000);
  });
  it('keeps a throttled service under its limit with a rate limiter', () => {
    const cap = [{ kind: 'throttle', service: 'email', from: 0, to: 60000, limit: 20, label: 'limited' }] as const;
    const plain = run(floor([['gmail'], ['email']], [[0, 'out', 1]]), send(many(12), {}, 300, cap));
    const slowed = run(floor([['gmail'], ['limiter', { perMin: 15 }], ['email']], [[0, 'out', 1], [1, 'out', 2]]), send(many(12), {}, 300, cap));
    expect(count(plain, 'email')).toBeLessThan(12);
    expect(count(slowed, 'email')).toBe(12);
  });
  it('lets complaints overtake in a priority lane without starving the rest', () => {
    const list: [Kind, Channel][] = [...many(6), ['support', 'gmail'], ...many(3)];
    const wires: [number, PortId, number][] = [[0, 'out', 1], [1, 'out', 2], [2, 'support', 3], [2, 'lead', 4]];
    const go = (second: Row): number => {
      const sim = run(floor([['gmail'], second, ['classify'], ['alert'], ['crm']], wires), send(list, {}, 200));
      expect(count(sim, 'crm')).toBe(9);
      return sim.s.ledger.find((l) => l.effect === 'alert')?.t ?? Infinity;
    };
    expect(go(['priority'])).toBeLessThan(go(['buffer']) - 3000);
  });
  it('writes down every step of every message', () => {
    const sim = run(floor([['gmail'], ['email']], [[0, 'out', 1]]), send(many(2)));
    for (const root of [0, 1]) expect(sim.s.trace.filter((t) => t.root === root).map((t) => t.machine)).toEqual([1, 2]);
  });
});
