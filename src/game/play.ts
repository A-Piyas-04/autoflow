import { FLOOR_SIZES, MACHINES, def } from '../content/machines';
import type { Mission } from '../content/missions';
import { SANDBOX_PLAN, sandboxGraph, sandboxSample, sandboxShift } from '../content/sandbox';
import { fits } from '../core/fit';
import { gradeRun } from '../core/grade';
import * as G from '../core/graph';
import type { Edit } from '../core/graph';
import { History } from '../core/history';
import { tally } from '../core/judge';
import { incidentFor, sampleFor, shiftFor, startGraph } from '../core/setup';
import { edgeBusy, freshState, machineBusy } from '../core/rates';
import { Sim, TICK } from '../core/sim';
import { buildSample } from '../core/traffic';
import type { Channel, Graph, MachineType, PortId, Scenario } from '../core/types';
import type { Kind } from '../content/messages';
import type { Finished, Mode, PlayEvent, Question, Selection, Speed, Tool } from './playTypes';
import { defaultTraffic } from '../persistence/schema';
import type { Checkpoint, Workspace } from '../persistence/schema';

export type { Finished, Mode, PlayEvent, Question, Selection, Speed, Tool } from './playTypes';

const NO_TARGETS = { p95: 8000, cost: 1e9, onTime: 0 };
const MAX_STEPS = 24;
/** The opening incident stays on screen this long, and this long after its last message. */
const INCIDENT = { least: 6500, after: 2600 };

/** One floor being built and run: a contract, or a sandbox workspace. */
export class Play {
  graph: Graph;
  mode: Mode = 'build';
  sim: Sim | null = null;
  paused = false;
  speed: Speed = 1;
  selection: Selection = null;
  tool: Tool = null;
  question: Question | null = null;
  /** The newest finished test and shift, kept so their traces can be read. */
  last: Finished | null = null;
  tested = false;
  /** Raised by every change to the floor, so views know when to rebuild. */
  rev = 0;
  /** Which customer the trace view follows, by case number. */
  focus: number | null = null;
  seed: number;
  /** How far the player is in the campaign: decides which parts of the screen are shown yet. */
  stage = 99;
  /** The lesson on this floor is over: a shift has been run, or the player said no thanks. */
  schooled = false;
  probing = false;
  listen: (e: PlayEvent) => void = () => undefined;
  readonly history = new History();
  private acc = 0;
  private watched = 0;
  private hold = 0;

  constructor(readonly mission: Mission | null, readonly workspace: Workspace | null, readonly tier3: boolean, graph?: Graph) {
    this.graph = graph ?? (mission ? startGraph(mission) : workspace?.graph ?? sandboxGraph());
    this.seed = mission?.plan.seed ?? 1;
  }

  // ---- what the player has to work with -------------------------------------------

  get tools(): readonly MachineType[] {
    return this.mission?.tools ?? MACHINES.filter((m) => m.family !== 'source').map((m) => m.type);
  }
  get budget(): number { return this.mission?.budget ?? Infinity; }
  get spent(): number { return G.capital(this.graph); }
  get left(): number { return this.budget - this.spent; }
  get maxFloor(): number { return this.mission?.maxFloor ?? FLOOR_SIZES.length - 1; }
  get running(): boolean { return this.sim !== null && !this.sim.s.over; }
  maxTier(type: MachineType): number { return Math.min(def(type).tiers, this.tier3 || !this.mission ? 3 : 2); }

  /** The run on screen: the live one, or the last finished one whose trace is open. */
  get shown(): { sim: Sim; graph: Graph } | null {
    if (this.sim) return { sim: this.sim, graph: this.graph };
    return this.last ? { sim: this.last.sim, graph: this.last.graph } : null;
  }

  // ---- edits ----------------------------------------------------------------------

  private say(text: string, tone: 'info' | 'bad' = 'info'): void { this.listen({ k: 'say', text, tone }); }
  private refuse(why: string): false {
    this.listen({ k: 'cue', name: 'refuse' });
    this.say(why, 'bad');
    return false;
  }

  /** Every change to the floor passes through here: budget, running shifts, undo. */
  private apply(e: Edit, cue: Extract<PlayEvent, { k: 'cue' }>['name']): boolean {
    if (!e.ok) return this.refuse(e.why);
    const cost = G.capital(e.graph);
    if (cost > this.budget && cost > this.spent) return this.refuse(`${cost - this.budget} coins short.`);
    if (this.mode === 'test' || this.mode === 'incident') this.stop();
    if (this.mode === 'operate' && this.sim) {
      if (!this.paused) {
        this.paused = true;
        this.say('Paused. Change what you like.');
      }
      if (this.disturbs(e.graph)) {
        this.ask('Restart the shift?', 'There are letters inside. The shift starts over, for free.', 'Restart', () => {
          this.commit(e.graph, cue);
          this.operate();
        });
        return false;
      }
    }
    this.commit(e.graph, cue);
    return true;
  }

  private commit(next: Graph, cue: Extract<PlayEvent, { k: 'cue' }>['name'], record = true): void {
    if (record) this.history.record(this.graph);
    this.graph = next;
    this.sim?.setGraph(next);
    this.tested = false;
    this.rev++;
    const sel = this.selection;
    if (sel && !(sel.kind === 'machine' ? G.machineOf(next, sel.id) : next.edges.some((e) => e.id === sel.id))) this.selection = null;
    this.listen({ k: 'cue', name: cue });
    this.listen({ k: 'edit' });
  }

  /** Would this new floor remove something that has messages in it? */
  private disturbs(next: Graph): boolean {
    const s = this.sim?.s;
    if (!s) return false;
    const goneMachine = this.graph.machines.some((m) => !G.machineOf(next, m.id) && machineBusy(this.graph, s, m.id));
    return goneMachine || this.graph.edges.some((e) => !next.edges.some((k) => k.id === e.id) && edgeBusy(s, e.id));
  }

  ask(title: string, body: string, yes: string, act: () => void): void {
    this.question = { title, body, yes, act };
  }

  place(type: MachineType, x: number, y: number): boolean {
    const ok = this.apply(G.place(this.graph, { type, x, y }), 'place');
    if (ok) this.selection = { kind: 'machine', id: this.graph.nextId - 1 };
    return ok;
  }
  move(id: number, x: number, y: number): boolean { return this.apply(G.move(this.graph, id, x, y), 'place'); }
  rotate(id: number): boolean { return this.apply(G.rotate(this.graph, id), 'place'); }
  connect(from: number, port: PortId, to: number): boolean {
    const copies = G.edgesFrom(this.graph, from, port).length;
    const ok = this.apply(G.connect(this.graph, from, port, to), 'wire');
    if (ok && copies === 1) this.say('Two wires on one exit: each gets a copy.');
    return ok;
  }
  remove(sel: Selection): boolean {
    if (!sel) return this.refuse('Select a machine or a wire first.');
    return this.apply(sel.kind === 'machine' ? G.remove(this.graph, sel.id) : G.disconnect(this.graph, sel.id), 'cut');
  }
  duplicate(id: number): boolean {
    const ok = this.apply(G.duplicate(this.graph, id), 'place');
    if (ok) this.selection = { kind: 'machine', id: this.graph.nextId - 1 };
    return ok;
  }
  configure(id: number, cfg: Graph['machines'][number]['cfg']): boolean { return this.apply(G.configure(this.graph, id, cfg), 'pick'); }
  upgrade(id: number, tier: number): boolean { return this.apply(G.setTier(this.graph, id, tier), 'upgrade'); }
  expand(): boolean { return this.apply(G.expand(this.graph, this.maxFloor), 'place'); }
  load(next: Edit): boolean { return this.apply(next, 'place'); }

  undo(): void { this.step(this.history.peekUndo(), () => this.history.undo(this.graph)); }
  redo(): void { this.step(this.history.peekRedo(), () => this.history.redo(this.graph)); }
  private step(peek: Graph | null, take: () => Graph | null): void {
    if (!peek) {
      this.refuse('Nothing to go back to.');
      return;
    }
    if (this.mode === 'test' || this.mode === 'incident') this.stop();
    const go = (): void => {
      const g = take();
      if (g) this.commit(g, 'undo', false);
    };
    if (this.mode !== 'operate') go();
    else if (this.disturbs(peek)) this.ask('Restart the shift?', 'There are letters inside. The shift starts over, for free.', 'Restart', () => { go(); this.operate(); });
    else {
      this.paused = true;
      go();
    }
  }

  /** Back to the floor as the client handed it over. Can be undone. */
  clear(): void {
    this.stop();
    this.commit(this.mission ? startGraph(this.mission) : sandboxGraph(), 'cut');
  }

  // ---- running --------------------------------------------------------------------

  private start(mode: Mode, sc: Scenario, speed: Speed): void {
    this.sim = new Sim(this.graph, sc, freshState(this.graph, sc));
    this.mode = mode;
    this.speed = speed;
    this.paused = false;
    this.acc = 0;
    this.watched = 0;
    this.hold = 0;
    this.tool = null;
    this.focus = null;
    this.listen({ k: 'cue', name: 'run' });
  }

  incident(): void { if (this.mission) this.start('incident', incidentFor(this.mission), 1); }
  test(): void {
    this.probing = false;
    this.start('test', this.mission ? sampleFor(this.mission) : sandboxSample(this.workspace?.traffic.seed ?? 1), 4);
  }
  /** One hand-picked message, followed all the way through. */
  probe(kind: Kind, channel: Channel): void {
    this.start('test', buildSample(this.mission?.plan ?? SANDBOX_PLAN, [[kind, channel]]), 1);
    this.probing = true;
    this.focus = 0;
  }
  scenario(): Scenario {
    if (this.mission) return shiftFor(this.mission, this.seed);
    return sandboxShift(this.workspace?.traffic ?? defaultTraffic());
  }
  operate(): void {
    this.probing = false;
    this.start('operate', this.scenario(), 1);
  }

  /** Leave the current run and go back to building. The floor stays as it is. */
  stop(): void {
    this.sim = null;
    this.mode = 'build';
    this.paused = false;
    this.focus = null;
  }

  togglePause(): void {
    if (!this.running) return;
    this.paused = !this.paused;
    this.listen({ k: 'cue', name: this.paused ? 'pause' : 'run' });
  }

  /** Advance a quarter of a second while paused. */
  nudge(): void {
    if (!this.running) return;
    this.paused = true;
    for (let i = 0; i < 5; i++) this.tick();
  }

  private tick(): void {
    const sim = this.sim;
    if (!sim) return;
    sim.step();
    for (const e of sim.events) this.listen({ k: 'sim', e });
    sim.events.length = 0;
    if (sim.s.over && this.mode !== 'incident') this.finish(sim);
  }

  private finish(sim: Sim): void {
    const run: Finished = { mode: this.mode, graph: this.graph, sim, report: gradeRun(this.graph, sim.sc, sim.s, this.mission?.targets ?? NO_TARGETS), probe: this.probing };
    this.last = run;
    if (this.mode === 'operate') this.schooled = true;
    if (this.mode === 'test' && !this.probing) this.tested = run.report.handled.ok === run.report.handled.of;
    this.stop();
    if (run.probe) this.focus = 0;
    this.listen({ k: 'finished', run });
  }

  /** Real milliseconds in, simulated ticks out. Returns how far we are between two ticks. */
  advance(dt: number): number {
    if (!this.sim || this.paused) return 0;
    if (this.mode === 'incident') this.linger(this.sim, dt);
    if (!this.sim || this.sim.s.over) return 0;
    this.acc += dt * this.speed;
    for (let i = 0; i < MAX_STEPS && this.acc >= TICK && this.sim && !this.sim.s.over; i++) {
      this.acc -= TICK;
      this.tick();
    }
    if (this.acc > TICK) this.acc = 0;
    return this.sim ? this.acc / TICK : 0;
  }

  /** Nobody can read a failure that flashes by. */
  private linger(sim: Sim, dt: number): void {
    this.watched += dt;
    if (sim.s.over) this.hold += dt;
    if (this.hold > INCIDENT.after && this.watched > INCIDENT.least) this.finish(sim);
  }

  score(): ReturnType<typeof tally> | null {
    const s = this.shown;
    return s ? tally(s.graph, s.sim.sc, s.sim.s) : null;
  }

  // ---- checkpoints ----------------------------------------------------------------

  checkpoint(camera: Checkpoint['camera'], phase: Checkpoint['phase'] = 'build'): Checkpoint | null {
    const m = this.mission;
    if (!m) return null;
    const live = this.mode === 'operate' && this.sim && !this.sim.s.over ? this.sim.s : null;
    return { missionId: m.id, rev: m.rev, seed: this.seed, graph: this.graph, phase: live ? 'operate' : phase, sim: live, camera };
  }

  /** Continue a saved shift, paused. False when it no longer matches: the floor is kept. */
  resume(c: Checkpoint): boolean {
    this.seed = c.seed;
    if (!c.sim || !this.mission) return true;
    const sc = this.scenario();
    if (c.rev !== this.mission.rev || !fits(c.sim, c.graph, sc)) return false;
    this.sim = new Sim(this.graph, sc, structuredClone(c.sim));
    this.mode = 'operate';
    this.paused = true;
    return true;
  }
}
