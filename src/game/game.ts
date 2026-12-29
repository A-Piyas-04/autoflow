import { CASINGS } from '../art/palette';
import type { Token } from '../art/palette';
import { MISSIONS, missionById } from '../content/missions';
import type { Mission } from '../content/missions';
import { sandboxGraph } from '../content/sandbox';
import { applyPlan } from '../core/fit';
import { gradeRun } from '../core/grade';
import type { Report } from '../core/grade';
import { shiftFor, startGraph } from '../core/setup';
import { freshState } from '../core/rates';
import { Sim } from '../core/sim';
import type { Graph } from '../core/types';
import { cleanName } from '../persistence/backup';
import { LIMITS, defaultTraffic } from '../persistence/schema';
import type { Blueprint, CameraPrefs, SaveData, Workspace } from '../persistence/schema';
import type { Store } from '../persistence/store';
import { Play } from './play';
import type { Finished, PlayEvent } from './play';
import { allDone, bank, buy, isDone, isOpen, nextMission, owns, stageOf } from './progress';
import type { Gain, Purchase } from './progress';

export type Screen = 'title' | 'hub' | 'play' | 'sandbox' | 'blueprints' | 'tech' | 'ending';
/** What covers the floor on the play screen. */
export type Cover = 'incident' | 'brief' | 'results' | null;
export type Outcome = { run: Finished; gains: Gain[]; record: boolean; replay: boolean; firstFinish: boolean };

/** The whole game above one floor: screens, contracts, rewards and when to save. */
export class Game {
  screen: Screen = 'title';
  cover: Cover = null;
  play: Play | null = null;
  outcome: Outcome | null = null;
  camera: CameraPrefs | null = null;
  /** Wall clock in ms from the frame loop; only saving uses it. */
  now = 0;
  onScreen: () => void = () => undefined;
  onPlay: (e: PlayEvent) => void = () => undefined;
  onSay: (text: string, tone: 'info' | 'bad' | 'good') => void = () => undefined;

  constructor(readonly store: Store) {
    store.gather = () => this.gather();
  }

  get data(): SaveData { return this.store.data; }
  get casing(): Token { return CASINGS[this.data.settings.casing] ?? 'stone'; }

  // ---- saving -----------------------------------------------------------------------

  touch(): void { this.store.touch(this.now); }
  saveNow(): void { this.store.flush(this.now, true); }

  /** Copy the live floor into the save, between two ticks. */
  private gather(): void {
    const p = this.play;
    if (!p) return;
    if (p.mission) {
      this.data.activeContract = p.checkpoint(this.camera, this.cover === 'brief' || this.cover === 'incident' ? 'brief' : 'build');
      this.data.drafts[p.mission.id] = p.graph;
    } else if (p.workspace) {
      p.workspace.graph = p.graph;
      p.workspace.savedAt = new Date().toISOString();
    }
  }

  // ---- moving between screens ----------------------------------------------------------

  go(screen: Screen): void {
    this.screen = screen;
    this.onScreen();
  }

  private open(p: Play, cover: Cover): void {
    this.play = p;
    this.cover = cover;
    this.outcome = null;
    p.listen = (e) => this.hear(e);
    this.go('play');
  }

  private hear(e: PlayEvent): void {
    if (e.k === 'edit') this.touch();
    if (e.k === 'say') this.onSay(e.text, e.tone);
    if (e.k === 'finished') this.finished(e.run);
    this.onPlay(e);
  }

  /** What the main button on the title and the hub does. */
  resumeTarget(): { label: string; detail: string; act: () => void } {
    const c = this.data.activeContract;
    const m = c ? missionById(c.missionId) : undefined;
    if (this.play?.mission) {
      const live = this.play.mission;
      return { label: 'Continue', detail: live.title, act: () => this.go('play') };
    }
    if (c && m) return { label: 'Continue', detail: m.title, act: () => this.openContract(m) };
    const next = nextMission(this.data);
    if (next) return { label: this.fresh ? 'Play' : 'Next level', detail: next.title, act: () => this.openContract(next) };
    return { label: 'Levels', detail: 'All seven finished', act: () => this.go('hub') };
  }
  /** Nothing done, nothing begun. */
  get fresh(): boolean {
    const d = this.data;
    return !d.activeContract && Object.keys(d.campaign.completed).length === 0 && d.sandboxWorkspaces.length === 0;
  }

  /** Saved floor and shift if there is one, else the client's floor and the opening incident. */
  openContract(m: Mission, replay = false): void {
    if (!isOpen(this.data, m)) return;
    if (this.play?.mission === m && !replay) {
      this.go('play');
      return;
    }
    if (this.play) this.gather();
    const c = this.data.activeContract?.missionId === m.id ? this.data.activeContract : null;
    const p = new Play(m, null, owns(this.data, 'tier3'), c?.graph ?? this.data.drafts[m.id]);
    p.stage = Math.max(m.number, stageOf(this.data));
    p.schooled = this.data.tutorials['taught:' + m.id] ?? false;
    this.camera = c?.camera ?? null;
    const met = this.data.tutorials['met:' + m.id] ?? false;
    if (replay) p.seed = 1000 + ((this.data.campaign.completed[m.id]?.shifts ?? 0) * 7919) % 90000;
    else if (c && !p.resume(c)) this.onSay('This level was updated. Your floor is kept.', 'info');
    this.open(p, met ? null : 'incident');
    if (!met) p.incident();
    this.touch();
  }

  /** Watching is optional: skipping lands on the same brief. */
  endIncident(): void {
    this.play?.stop();
    if (this.play) this.play.last = null;
    this.setCover('brief');
  }
  setCover(c: Cover): void {
    this.cover = c;
    this.onScreen();
  }
  startBuilding(): void {
    const m = this.play?.mission;
    if (m) this.data.tutorials['met:' + m.id] = true;
    this.setCover(null);
    this.saveNow();
  }

  leaveFloor(to: Screen): void {
    if (this.play) {
      if (this.cover === 'incident') this.play.stop();
      this.saveNow();
    }
    this.play = null;
    this.cover = null;
    this.go(to);
  }

  /** How the client's own floor copes with the same shift, measured once by running it. */
  beforeOf(m: Mission): Report {
    const known = this.before.get(m.id);
    if (known) return known;
    const g = startGraph(m);
    const sc = shiftFor(m);
    const sim = new Sim(g, sc, freshState(g, sc));
    while (!sim.s.over) sim.step();
    const r = gradeRun(g, sc, sim.s, m.targets);
    this.before.set(m.id, r);
    return r;
  }
  private readonly before = new Map<string, Report>();

  // ---- results -------------------------------------------------------------------------

  private finished(run: Finished): void {
    const m = this.play?.mission ?? null;
    if (run.mode === 'incident') {
      this.endIncident();
      return;
    }
    if (run.mode !== 'operate') return;
    if (m) this.data.tutorials['taught:' + m.id] = true;
    const replay = m !== null && this.play?.seed !== m.plan.seed;
    const was = m ? isDone(this.data, m.id) && (this.data.campaign.completed[m.id]?.shifts ?? 0) > 0 : true;
    const { gains, record } = m && !replay ? bank(this.data, m, run.report) : { gains: [], record: false };
    this.outcome = { run, gains, record, replay, firstFinish: m !== null && !replay && !was && run.report.passed };
    this.cover = 'results';
    this.saveNow();
    this.onScreen();
  }

  /** After a passed shift: the ending once, then on to the next contract's desk. */
  afterResults(): void {
    const c = this.data.campaign;
    if (allDone(this.data) && !c.ending) {
      c.ending = true;
      this.leaveFloor('ending');
      this.saveNow();
      return;
    }
    const m = this.play?.mission;
    const next = m ? MISSIONS[MISSIONS.indexOf(m) + 1] : undefined;
    if (next && isOpen(this.data, next) && !isDone(this.data, next.id)) {
      this.gather();
      this.play = null;
      this.openContract(next);
    } else this.leaveFloor('hub');
  }

  // ---- sandbox and blueprints --------------------------------------------------------------

  private id(prefix: string): string {
    const used = new Set([...this.data.blueprints, ...this.data.sandboxWorkspaces].map((b) => b.id));
    let n = 1;
    while (used.has(prefix + n)) n++;
    return prefix + n;
  }

  newWorkspace(name: string, from?: Blueprint): Workspace | null {
    if (this.data.sandboxWorkspaces.length >= LIMITS.workspaces) {
      this.onSay(`The sandbox holds ${LIMITS.workspaces} workspaces. Delete one first.`, 'bad');
      return null;
    }
    const w: Workspace = { id: this.id('ws-'), name: cleanName(name, `Workspace ${this.data.sandboxWorkspaces.length + 1}`), savedAt: new Date().toISOString(), graph: sandboxGraph(), traffic: defaultTraffic() };
    if (from) {
      const fit = applyPlan(w.graph, from.graph, new Play(null, w, true).tools);
      if (fit.ok) w.graph = fit.graph;
      else this.onSay(fit.why, 'bad');
    }
    this.data.sandboxWorkspaces.push(w);
    return w;
  }
  openWorkspace(w: Workspace): void {
    if (this.play?.workspace === w) {
      this.go('play');
      return;
    }
    if (this.play) this.gather();
    this.camera = null;
    this.open(new Play(null, w, true, w.graph), null);
    this.saveNow();
  }
  deleteWorkspace(id: string): void {
    if (this.play?.workspace?.id === id) this.play = null;
    this.data.sandboxWorkspaces = this.data.sandboxWorkspaces.filter((w) => w.id !== id);
    this.saveNow();
  }

  saveBlueprint(name: string, graph: Graph, from: string): Blueprint | null {
    if (this.data.blueprints.length >= LIMITS.blueprints) {
      this.onSay(`There is room for ${LIMITS.blueprints} blueprints. Delete one first.`, 'bad');
      return null;
    }
    const b: Blueprint = { id: this.id('bp-'), name: cleanName(name, 'Untitled plan'), savedAt: new Date().toISOString(), graph, from };
    this.data.blueprints.push(b);
    this.saveNow();
    return b;
  }
  addBlueprint(b: Blueprint): boolean {
    return this.saveBlueprint(b.name, b.graph, b.from) !== null;
  }
  deleteBlueprint(id: string): void {
    this.data.blueprints = this.data.blueprints.filter((b) => b.id !== id);
    this.saveNow();
  }
  /** Lay a blueprint onto the open floor. One undo brings the old floor back. */
  useBlueprint(b: Blueprint): boolean {
    const p = this.play;
    return p ? p.load(applyPlan(p.graph, b.graph, p.tools)) : false;
  }

  purchase(id: string): Purchase {
    const got = buy(this.data, id);
    if (got === 'ok') {
      if (id.startsWith('casing-')) this.data.settings.casing = id;
      if (id.startsWith('light-')) this.data.settings.light = id;
      this.saveNow();
    }
    return got;
  }

  // ---- whole saves ---------------------------------------------------------------------------

  /** Everything the player has is replaced: drop the open floor and start from the hub. */
  private restart(to: Screen): void {
    this.play = null;
    this.cover = null;
    this.outcome = null;
    this.camera = null;
    this.go(to);
  }
  importSave(data: SaveData): boolean {
    const ok = this.store.replace(data, this.now);
    if (ok) this.restart('hub');
    return ok;
  }
  playUnsaved(data: SaveData): void {
    this.store.adopt(data);
    this.restart('hub');
  }
  newGame(): void {
    this.play = null;
    this.store.reset(true, this.now);
    this.restart('title');
  }
}
