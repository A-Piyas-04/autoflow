import { Group, Vector3 } from 'three';
import type { Token } from '../art/palette';
import { def, isSource } from '../content/machines';
import type { ClientId } from '../content/missions';
import { floorSize, machineOf } from '../core/graph';
import { outputSpot, tileCentre } from '../core/layout';
import type { Pt } from '../core/layout';
import { routeAll } from '../core/route';
import type { Route } from '../core/route';
import { queueCap } from '../core/rates';
import { TICK } from '../core/sim';
import type { Graph, Machine, SimEvent, SimState } from '../core/types';
import type { Play } from '../game/play';
import { buildFloor, clientProps, floorExtent } from './board';
import { Cables } from './cables';
import type { CableLook } from './cables';
import { HandView } from './handview';
import type { Hand } from './handview';
import { buildMachine, disposeModel } from './machines';
import type { MachineModel } from './machines';
import { Marks } from './marks';
import { Tokens } from './tokens';

type Placed = { model: MachineModel; key: string; at: Vector3; drop: number; pop: number; bad: number; exit: number };

const DROP_MS = 200;
const POP_MS = 520;
/** Queue stacks stand on the plinth corner nearest the viewer's left, so growth is visible. */
const STACKS: readonly (readonly [number, number])[] = [[-0.6, 0.6], [-0.6, 0.36], [-0.36, 0.6], [-0.6, 0.12], [-0.12, 0.6]];
const STACK_HIGH = 6;

export class FloorView {
  readonly group = new Group();
  private readonly cables = new Cables();
  private readonly tokens = new Tokens();
  private readonly marks = new Marks();
  private readonly placed = new Map<number, Placed>();
  private base: Group | null = null;
  private baseKey = '';
  private rev = -1;
  private play: Play | null = null;
  private routes = new Map<number, Route>();
  private readonly hand: HandView;
  private readonly v = new Vector3();
  private time = 0;

  constructor(private casing: Token) {
    this.hand = new HandView(casing);
    this.group.add(this.cables.group, this.tokens.group, this.marks.group, this.hand.group);
  }

  get extent(): { hx: number; hz: number; top: number } {
    const [c, r] = this.play ? floorSize(this.play.graph) : [6, 4];
    return floorExtent(c, r);
  }

  /** Point the view at another floor, or repaint this one. */
  attach(play: Play, casing: Token): void {
    this.play = play;
    this.casing = casing;
    this.rev = -1;
    for (const id of [...this.placed.keys()]) this.drop(id);
    this.cables.clear();
    this.marks.clear();
    this.hand.clear(casing);
    this.rebuild(play, true);
  }

  private drop(id: number): void {
    const p = this.placed.get(id);
    if (!p) return;
    this.group.remove(p.model.group);
    disposeModel(p.model.group);
    this.placed.delete(id);
  }

  private rebuild(play: Play, instant: boolean): void {
    this.rev = play.rev;
    const g = play.graph;
    const [cols, rows] = floorSize(g);
    const client: ClientId | null = play.mission?.client ?? null;
    const baseKey = `${cols}x${rows}${client}`;
    if (baseKey !== this.baseKey) {
      if (this.base) {
        this.group.remove(this.base);
        disposeModel(this.base);
      }
      this.base = new Group();
      this.base.add(buildFloor(cols, rows), clientProps(client, cols, rows));
      this.group.add(this.base);
      this.baseKey = baseKey;
    }
    for (const id of [...this.placed.keys()]) if (!machineOf(g, id)) this.drop(id);
    for (const m of g.machines) this.sit(g, m, instant);
    this.routes = routeAll(g);
    this.cables.sync(g, this.routes, instant);
  }

  private sit(g: Graph, m: Machine, instant: boolean): void {
    const key = `${m.type}${m.rot}${m.tier}`;
    const c = tileCentre(g, m.x, m.y);
    let p = this.placed.get(m.id);
    if (p && p.key !== key) {
      this.drop(m.id);
      p = undefined;
      instant = false;
    }
    if (!p) {
      p = { model: buildMachine(m, isSource(m.type) ? 'cream' : this.casing), key, at: new Vector3(c.x, 0, c.z), drop: instant ? 1 : 0, pop: 0, bad: 0, exit: 0 };
      this.placed.set(m.id, p);
      this.group.add(p.model.group);
    } else if (p.at.x !== c.x || p.at.z !== c.z) p.drop = 0;
    p.at.set(c.x, 0, c.z);
  }

  /** The simulation reported something: start the matching movement. */
  react(e: SimEvent): void {
    if (e.k === 'service' || e.k === 'over') return;
    const p = this.placed.get(e.machine);
    if (!p) return;
    if (e.k === 'done' || e.k === 'fail') {
      p.pop = 1;
      const m = this.play ? machineOf(this.play.graph, e.machine) : undefined;
      if (m && e.port) {
        const ports = def(m.type).ports;
        p.exit = ports.length > 1 ? (ports.indexOf(e.port) / (ports.length - 1)) * 2 - 1 : 0;
      }
      if (e.k === 'fail') {
        p.bad = 1;
        this.marks.add('bad', p.at.x, 1.35, p.at.z);
      }
    } else if (e.k === 'arrive') p.pop = 1;
    else if (e.k === 'effect') this.marks.add(e.wanted ? 'good' : 'bad', p.at.x, 1.35, p.at.z);
    else if (e.k === 'lost') this.marks.add('bad', p.at.x, 1.5, p.at.z);
  }

  sync(play: Play, alpha: number, hand: Hand, dt: number, reduced: boolean): void {
    if (play !== this.play) this.attach(play, this.casing);
    else if (play.rev !== this.rev) this.rebuild(play, reduced);
    this.time += play.paused && play.mode !== 'build' ? 0 : dt / 1000;
    const s = play.sim?.s ?? null;
    this.machines(play, s, alpha, dt, reduced);
    this.flow(play, s, alpha);
    this.cables.animate(dt, reduced, this.looks(play));
    this.marks.sync(play.paused ? 0 : dt * Math.min(2, play.speed), reduced);
    this.hand.sync(play, hand);
  }

  private machines(play: Play, s: SimState | null, alpha: number, dt: number, reduced: boolean): void {
    const now = (s?.now ?? 0) + alpha * TICK;
    const step = play.paused ? 0 : (dt * play.speed) / POP_MS;
    for (const m of play.graph.machines) {
      const p = this.placed.get(m.id);
      if (!p) continue;
      p.drop = reduced ? 1 : Math.min(1, p.drop + dt / DROP_MS);
      p.pop = Math.max(0, p.pop - step);
      p.bad = Math.max(0, p.bad - step * 0.6);
      const st = s?.machines[m.id];
      const job = st?.jobs.find((j) => j.out === null);
      const work = job ? Math.min(1, Math.max(0, (now - job.start) / Math.max(1, job.doneAt - job.start))) : -1;
      const picked = play.selection?.kind === 'machine' && play.selection.id === m.id;
      // Falls the last bit, lands, and settles with a slight squash.
      const fall = (1 - p.drop) ** 2 * 0.7;
      const squash = p.drop > 0.75 && p.drop < 1 ? 1 - Math.sin(((p.drop - 0.75) / 0.25) * Math.PI) * 0.05 : 1;
      p.model.group.position.set(p.at.x, fall + (picked ? 0.05 : 0), p.at.z);
      p.model.group.scale.set(1, squash, 1);
      p.model.pose({ t: this.time, work, load: st?.q.length ?? 0, cap: queueCap(m), pop: p.pop, bad: p.bad, exit: p.exit, reduced });
      p.model.lamp(p.bad > 0.05 ? 'bad' : st?.blocked || (st && st.q.length >= queueCap(m)) ? 'full' : job ? 'busy' : 'idle');
    }
  }

  /** Messages on wires, in queues, and held at a blocked exit. */
  private flow(play: Play, s: SimState | null, alpha: number): void {
    const t = this.tokens;
    t.begin();
    if (s) {
      const now = s.now + (s.over ? 0 : alpha * TICK);
      for (const k of s.transit) {
        const c = this.cables.byEdge.get(k.edge);
        if (!c) continue;
        c.at((now - k.from) / Math.max(1, k.at - k.from), this.v);
        this.v.y += 0.06;
        t.add(k.p, this.v);
      }
      for (const m of play.graph.machines) this.waiting(m, s, t);
    }
    t.end();
  }

  private waiting(m: Machine, s: SimState, t: Tokens): void {
    const p = this.placed.get(m.id);
    const st = s.machines[m.id];
    if (!p || !st) return;
    if (m.type !== 'buffer') {
      const shown = Math.min(st.q.length, STACKS.length * STACK_HIGH);
      for (let i = 0; i < shown; i++) {
        const [dx, dz] = STACKS[Math.floor(i / STACK_HIGH)];
        t.add(st.q[i].p, this.v.set(p.at.x + dx, 0.17 + (i % STACK_HIGH) * 0.13, p.at.z + dz), 0.86);
      }
    }
    for (const j of st.jobs) {
      const held = j.out?.[0];
      const edge = held ? this.play?.graph.edges.find((e) => e.id === held.edge) : undefined;
      if (!held || !edge) continue;
      const o = outputSpot(m, edge.port);
      t.add(held.p, this.v.set(p.at.x + o.at.fx * 0.92, 0.2, p.at.z + o.at.fz * 0.92), 0.9);
    }
  }

  /** Wires on the followed customer's path stand out; the rest step back. */
  private looks(play: Play): (e: number) => CableLook {
    const picked = play.selection?.kind === 'wire' ? play.selection.id : -1;
    const path = play.focus === null ? null : this.path(play, play.focus);
    return (e) => (e === picked ? 'picked' : path ? (path.has(e) ? 'path' : 'dim') : 'normal');
  }

  private path(play: Play, root: number): Set<number> {
    const out = new Set<number>();
    const shown = play.shown;
    if (!shown) return out;
    const rows = shown.sim.s.trace.filter((r) => r.root === root);
    const met = new Set(rows.map((r) => r.machine));
    for (const r of rows) for (const e of play.graph.edges) if (e.from === r.machine && e.port === r.port && met.has(e.to)) out.add(e.id);
    return out;
  }

  /** Halfway along a wire, for what is shown next to it. */
  wireMiddle(id: number): Vector3 | null {
    const c = this.cables.byEdge.get(id);
    return c?.points[Math.floor(c.points.length / 2)] ?? null;
  }

  /** The nearest cable to a floor point, for selecting wires. */
  wireNear(at: Pt, within: number): number | null {
    let best: number | null = null;
    let d = within * within;
    for (const [id, c] of this.cables.byEdge) {
      for (const q of c.points) {
        const k = (q.x - at.x) ** 2 + (q.z - at.z) ** 2;
        if (k < d) [d, best] = [k, id];
      }
    }
    return best;
  }
}
