import { cfgNum, cfgStr, def, isSource } from '../content/machines';
import { capital, machineOf } from './graph';
import { freshMachine, queueCap, tierOf, travelMs } from './rates';
import { Rng } from './rng';
import type {
  Effect, Graph, Job, MState, Machine, Msg, Packet, PortId, Queued, Scenario, ServiceEvent, SimEvent, SimState,
} from './types';
import { finishJob, rank, serviceTime } from './work';
import type { Bench, Work } from './work';

export const TICK = 50;
export const WINDOW = 20000;
const MAX_TRACE = 2500;
const MAX_HOPS = 40;
const MAX_LIVE = 1500;
const SAMPLE_EVERY = 1000;

/**
 * The living system: a fixed-tick simulation over plain state. The same graph, scenario
 * and edits give the same result at every playback speed. Nothing is ever dropped
 * silently: a message ends at an action, at an exit nobody wired, or in the trace as lost.
 */
export class Sim implements Bench {
  readonly events: SimEvent[] = [];
  private readonly rng: Rng;
  private readonly order: readonly Msg[];
  private machines: Machine[] = [];
  private byId = new Map<number, Machine>();
  private wires = new Map<string, { id: number; to: number }[]>();
  private edgeTo = new Map<number, number>();

  constructor(private g: Graph, readonly sc: Scenario, readonly s: SimState) {
    this.rng = new Rng(s.rng);
    this.order = sc.msgs.filter((m) => m.at !== null).sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || a.id - b.id);
    this.setGraph(g);
  }

  /** Swap the floor plan between ticks. Machines that stay keep their queue and jobs. */
  setGraph(g: Graph): void {
    this.g = g;
    this.machines = [...g.machines].sort((a, b) => a.id - b.id);
    this.byId = new Map(this.machines.map((m) => [m.id, m]));
    this.wires.clear();
    this.edgeTo.clear();
    for (const e of [...g.edges].sort((a, b) => a.id - b.id)) {
      const key = `${e.from}:${e.port}`;
      const list = this.wires.get(key) ?? [];
      list.push({ id: e.id, to: e.to });
      this.wires.set(key, list);
      this.edgeTo.set(e.id, e.to);
    }
    for (const m of this.machines) this.s.machines[m.id] = this.s.machines[m.id] ?? freshMachine();
    for (const id of Object.keys(this.s.machines)) if (!this.byId.has(Number(id))) delete this.s.machines[id];
    this.s.peakCapital = Math.max(this.s.peakCapital, capital(g));
  }

  get now(): number { return this.s.now; }
  random(): number { return this.rng.next(); }
  msg(p: Packet): Msg { return this.sc.msgs[p.msg]; }
  filed(event: string): boolean {
    return this.s.ledger.some((l) => l.effect === 'crm' && this.sc.msgs[l.msg].event === event);
  }

  active(kind: ServiceEvent['kind'], effect: Effect | null = null): ServiceEvent | null {
    const t = this.s.now;
    return this.sc.events.find((e) => e.kind === kind && (effect === null || e.service === effect) && t >= e.from && t < e.to) ?? null;
  }

  refusal(effect: Effect): string | null {
    if (this.active('outage', effect)) return 'the service is down';
    const lim = this.active('throttle', effect);
    if (!lim) return null;
    this.s.calls = this.s.calls.filter((t) => this.s.now - t < 10000);
    if (this.s.calls.length >= Math.max(1, Math.round(lim.limit / 6))) return `too many calls, the limit is ${lim.limit} a minute`;
    this.s.calls.push(this.s.now);
    return null;
  }

  record(effect: Effect, machine: number, p: Packet, to: string): void {
    const root = this.msg(p).root;
    const c = this.s.cases[root];
    const wanted = c.counts[effect] === 0 && this.sc.cases[root].needs.some((n) => n.effect === effect);
    if (c.counts[effect]++ === 0) c.first[effect] = this.s.now;
    this.s.ledger.push({ t: this.s.now, effect, root, machine, packet: p.id, msg: p.msg, to, wanted });
    this.events.push({ k: 'effect', machine, effect, wanted, root });
    if (effect !== 'reply' || c.answered) return;
    const answer = this.sc.cases[root].msgs.find((i) => this.sc.msgs[i].at === null);
    c.answered = true;
    if (answer !== undefined) this.s.pending.push({ msg: answer, at: this.s.now + this.sc.msgs[answer].delay });
  }

  /** One fixed step of simulated time. */
  step(): void {
    const s = this.s;
    if (s.over) return;
    this.services();
    s.now += TICK;
    this.arrivals();
    this.land();
    const n = this.machines.length;
    // The first machine served rotates, so no input is always first in line for a slot.
    for (let i = 0; i < n; i++) this.work(this.machines[(i + s.now / TICK) % n]);
    if (s.now % SAMPLE_EVERY === 0) this.sample();
    s.rng = this.rng.state;
    this.finish();
  }

  private services(): void {
    for (const e of this.sc.events) {
      if (e.from >= this.s.now && e.from < this.s.now + TICK) this.events.push({ k: 'service', on: true, label: e.label });
      if (e.to >= this.s.now && e.to < this.s.now + TICK) this.events.push({ k: 'service', on: false, label: e.label });
    }
  }

  private arrivals(): void {
    const s = this.s;
    while (s.nextMsg < this.order.length && (this.order[s.nextMsg].at ?? 0) <= s.now) this.deliver(this.order[s.nextMsg++]);
    for (let i = 0; i < s.pending.length; i++) {
      if (s.pending[i].at > s.now) continue;
      this.deliver(this.sc.msgs[s.pending[i].msg]);
      s.pending.splice(i--, 1);
    }
  }

  private deliver(msg: Msg): void {
    const s = this.s;
    const c = s.cases[msg.root];
    c.arrived++;
    s.times[msg.id] = s.now;
    const src = this.machines.find((m) => m.type === msg.channel);
    const q = src ? s.machines[src.id].q : null;
    if (!src || !q || q.length >= queueCap(src)) {
      c.lost = 'The inbox overflowed before anything picked the message up.';
      this.events.push({ k: 'lost', machine: src?.id ?? 0, root: msg.root });
      return;
    }
    c.live++;
    q.push({ p: { id: s.nextPacket++, msg: msg.id, parent: 0, email: null, label: null, conf: 0, hops: 0, err: null }, at: s.now });
    this.events.push({ k: 'arrive', machine: src.id, note: msg.name, port: null });
  }

  /** Messages that reach the end of their wire step into the queue slot kept for them. */
  private land(): void {
    const s = this.s;
    for (let i = 0; i < s.transit.length; i++) {
      const t = s.transit[i];
      if (t.at > s.now) continue;
      const to = s.machines[this.edgeTo.get(t.edge) ?? 0];
      if (to) {
        to.inbound--;
        to.q.push({ p: t.p, at: s.now });
        to.peak = Math.max(to.peak, to.q.length);
      }
      s.transit.splice(i--, 1);
    }
  }

  private work(m: Machine): void {
    const st = this.s.machines[m.id];
    const workers = def(m.type).workers;
    let working = 0;
    for (const job of st.jobs) {
      if (job.out === null && job.doneAt <= this.s.now) this.complete(m, st, job);
      if (job.out !== null) this.flush(job);
      else working++;
    }
    st.busy += (TICK * working) / workers;
    st.jobs = st.jobs.filter((j) => j.out === null || j.out.length > 0);
    st.blocked = st.jobs.some((j) => j.out !== null);
    while (st.jobs.length < workers && st.q.length > 0) if (!this.begin(m, st)) break;
    while (st.recent.length > 0 && this.s.now - st.recent[0] > WINDOW) st.recent.shift();
  }

  private begin(m: Machine, st: MState): boolean {
    const now = this.s.now;
    if (isSource(m.type) && !this.wires.has(`${m.id}:out`)) return false;
    if (m.type === 'limiter') {
      if (now < st.gate) return false;
      st.gate = now + 60000 / cfgNum(m.cfg, 'perMin', 30);
    }
    const [item] = st.q.splice(m.type === 'priority' ? this.urgent(m, st.q) : 0, 1);
    st.waitSum += now - item.at;
    const ms = serviceTime(this, m, item.p, tierOf(m).speed);
    st.jobs.push({ p: item.p, start: now, doneAt: now + ms, tries: 0, out: null });
    this.events.push({ k: 'start', machine: m.id, note: '', port: null });
    return true;
  }

  private urgent(m: Machine, q: readonly Queued[]): number {
    let best = 0;
    let top = -1;
    q.forEach((item, i) => {
      const r = rank(m.cfg, item.p, this.msg(item.p).text, this.s.now - item.at);
      if (r > top) [top, best] = [r, i];
    });
    return best;
  }

  private complete(m: Machine, st: MState, job: Job): void {
    const p = job.p;
    const w = finishJob(this, m, st, job);
    st.cost += def(m.type).opCost * tierOf(m).op;
    if (w.bad) st.failed++;
    if (w.wait) {
      this.log(m, p, w, job.start);
      this.events.push({ k: 'fail', machine: m.id, note: w.note, port: null });
      job.doneAt = this.s.now + w.wait;
      return;
    }
    if (m.type === 'balance') w.port = this.balance(m, st);
    st.done++;
    st.recent.push(this.s.now);
    this.log(m, p, w, job.start);
    this.events.push({ k: w.bad ? 'fail' : 'done', machine: m.id, note: w.note, port: w.port });
    job.out = this.route(m, p, w);
  }

  private balance(m: Machine, st: MState): PortId {
    const wired = def('balance').ports.filter((port) => this.wires.has(`${m.id}:${port}`));
    if (wired.length === 0) return 'a';
    if (cfgStr(m.cfg, 'mode') !== 'short') return wired[st.turn++ % wired.length];
    const load = (port: PortId): number => (this.wires.get(`${m.id}:${port}`) ?? []).reduce((sum, w) => {
      const t = this.s.machines[w.to];
      return sum + t.q.length + t.inbound + t.jobs.length;
    }, 0);
    return wired.reduce((a, b) => (load(b) < load(a) ? b : a));
  }

  /** Copies a finished packet onto every wire of its exit, or ends it there. */
  private route(m: Machine, p: Packet, w: Work): { edge: number; p: Packet }[] {
    const root = this.msg(p).root;
    const c = this.s.cases[root];
    const wires = w.port ? this.wires.get(`${m.id}:${w.port}`) ?? [] : [];
    p.hops++;
    const jam = p.hops > MAX_HOPS || this.s.transit.length > MAX_LIVE;
    if (wires.length === 0 || jam) {
      c.live--;
      if (c.ends.length < 6) c.ends.push({ machine: m.id, port: w.port, t: this.s.now, why: jam ? 'too many copies' : w.note });
      return [];
    }
    if (wires.length > 1 && w.port) {
      c.split = c.split ?? { machine: m.id, port: w.port, t: this.s.now };
      this.events.push({ k: 'split', machine: m.id, note: '', port: w.port });
    }
    c.live += wires.length - 1;
    return wires.map((wire, i) => ({
      edge: wire.id, p: i === 0 ? p : { ...p, id: this.s.nextPacket++, parent: p.id, err: p.err ? { ...p.err } : null },
    }));
  }

  /** Sends finished copies on while the next machine has room; the rest wait here. */
  private flush(job: Job): void {
    if (!job.out) return;
    job.out = job.out.filter((o) => {
      const id = this.edgeTo.get(o.edge);
      const to = id === undefined ? undefined : this.byId.get(id);
      const from = this.g.edges.find((e) => e.id === o.edge);
      const src = from ? machineOf(this.g, from.from) : undefined;
      if (!to || !src) return false;
      const st = this.s.machines[to.id];
      if (st.q.length + st.inbound >= queueCap(to)) return true;
      st.inbound++;
      this.s.transit.push({ edge: o.edge, p: o.p, from: this.s.now, at: this.s.now + travelMs(src, to) });
      return false;
    });
  }

  private log(m: Machine, p: Packet, w: Work, start: number): void {
    const { trace, now } = this.s;
    trace.push({ t: now, packet: p.id, parent: p.parent, root: this.msg(p).root, machine: m.id, port: w.port, wait: now - start, note: w.note, bad: w.bad ?? false });
    if (trace.length > MAX_TRACE) trace.splice(0, trace.length - MAX_TRACE);
  }

  private sample(): void {
    const s = this.s;
    s.samples.push({ t: s.now, queue: this.queued(), done: s.ledger.length, arrived: s.nextMsg });
    if (s.samples.length > 400) s.samples.shift();
  }

  /** Messages waiting anywhere on the floor. */
  queued(): number {
    return Object.values(this.s.machines).reduce((n, m) => n + m.q.length, 0);
  }

  private finish(): void {
    const s = this.s;
    let how: SimState['over'] = null;
    if (s.nextMsg >= this.order.length && s.pending.length === 0 && s.transit.length === 0 && this.idle()) how = 'drained';
    else if (s.now >= this.sc.hardStop) how = 'timeout';
    if (!how) return;
    s.over = how;
    this.sample();
    this.events.push({ k: 'over', how });
  }

  /** Nothing left to do. Messages in an inbox nobody connected will never move, so they do not count. */
  private idle(): boolean {
    return this.machines.every((m) => {
      const st = this.s.machines[m.id];
      return st.jobs.length === 0 && (st.q.length === 0 || (isSource(m.type) && !this.wires.has(`${m.id}:out`)));
    });
  }
}
