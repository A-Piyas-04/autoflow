import { MISSIONS } from '../content/missions';
import { MACHINES, FLOOR_SIZES, cleanConfig, def, isSource } from '../content/machines';
import type { Medal } from '../core/grade';
import { emptyGraph, wireProblem } from '../core/graph';
import type { ConfigValue, Effect, Fault, Graph, Intent, MachineType, Packet, PortId, SimState } from '../core/types';
import { BadData, bool, int, list, maybe, num, obj, oneOf, or, record, text } from './check';
import type { Decoder } from './check';

export const SCHEMA_VERSION = 3;
export const GAME_VERSION = '2.0.0';

export type Settings = {
  mute: boolean; master: number; music: number; sfx: number; ambience: number; voice: number; quiet: boolean;
  motion: 'system' | 'reduced' | 'full'; colourBlind: boolean; quality: 'auto' | 'low' | 'high'; labels: 'auto' | 'always';
  hints: boolean; quips: boolean; casing: string; light: string;
};
export type Best = { medal: Medal; p95: number; cost: number; satisfaction: number; rev: number };
export type MissionResult = {
  /** Finished in the first AUTOFLOW: access is kept, but there is nothing to compare. */
  legacyStars: number;
  best: Best | null;
  shifts: number;
};
export type CameraPrefs = { x: number; z: number; zoom: number };
export type Checkpoint = {
  missionId: string; rev: number; seed: number; graph: Graph; phase: 'brief' | 'build' | 'operate';
  /** The whole simulation, saved between two ticks. Restored paused. */
  sim: SimState | null;
  camera: CameraPrefs | null;
};
export type SandboxTraffic = {
  rate: number; minutes: number; seed: number;
  mix: Record<'lead' | 'ask' | 'support' | 'spam' | 'dup', number>;
  channels: Record<'gmail' | 'whatsapp' | 'telegram' | 'form', boolean>;
  events: Record<'surge' | 'spamwave' | 'outage' | 'throttle', boolean>;
};
export type Workspace = { id: string; name: string; savedAt: string; graph: Graph; traffic: SandboxTraffic };
export type Blueprint = { id: string; name: string; savedAt: string; graph: Graph; from: string };
export type SaveData = {
  settings: Settings;
  campaign: { completed: Record<string, MissionResult>; unlocked: string[]; credits: number; reputation: number; rewardIds: string[]; ending: boolean };
  activeContract: Checkpoint | null;
  /** Floors left half-built when the player opened another contract. */
  drafts: Record<string, Graph>;
  blueprints: Blueprint[];
  sandboxWorkspaces: Workspace[];
  tutorials: Record<string, boolean>;
  lastExport: string | null;
};
export type SaveEnvelope = {
  format: 'autoflow-save'; schemaVersion: number; gameVersion: string; savedAt: string; revision: number; writer: string; data: SaveData;
};

export const LIMITS = { blueprints: 24, workspaces: 12, name: 40, machines: 80, edges: 240, traceSaved: 400 } as const;

export const defaultSettings = (): Settings => ({
  mute: false, master: 0.7, music: 0.35, sfx: 0.6, ambience: 0.4, voice: 0.9, quiet: false, motion: 'system', colourBlind: false,
  quality: 'auto', labels: 'auto', hints: true, quips: true, casing: 'stone', light: 'day',
});
export const defaultTraffic = (): SandboxTraffic => ({
  rate: 30, minutes: 2, seed: 1, mix: { lead: 5, ask: 2, support: 2, spam: 2, dup: 0 },
  channels: { gmail: true, whatsapp: true, telegram: false, form: false },
  events: { surge: false, spamwave: false, outage: false, throttle: false },
});
export const defaultData = (): SaveData => ({
  settings: defaultSettings(),
  campaign: { completed: {}, unlocked: [], credits: 0, reputation: 0, rewardIds: [], ending: false },
  activeContract: null, drafts: {}, blueprints: [], sandboxWorkspaces: [], tutorials: {}, lastExport: null,
});

const unit = num(0, 1);
const TIME = num(-1, 1e9);
const COUNT = int(0, 1e7);
const PORTS = [...new Set(MACHINES.flatMap((m) => m.ports))];
const port: Decoder<PortId> = oneOf(...PORTS);
const effect: Decoder<Effect> = oneOf('email', 'crm', 'alert', 'reply');
const intent: Decoder<Intent> = oneOf('lead', 'support', 'spam');
const machineType: Decoder<MachineType> = oneOf(...MACHINES.map((m) => m.type));

const configValue: Decoder<ConfigValue> = (v, p) =>
  typeof v === 'number' ? num(-1e6, 1e6)(v, p) : typeof v === 'string' ? text(40)(v, p) : list(text(40), 40)(v, p);

const rawGraph = obj<Graph>({
  nextId: int(1, 1e6), floor: int(0, FLOOR_SIZES.length - 1), baseFloor: int(0, FLOOR_SIZES.length - 1),
  machines: list(obj({
    id: int(1, 1e6), type: machineType, tier: int(1, 3), x: int(0, 9), y: int(0, 7), rot: int(0, 3),
    cfg: record(configValue, 12), fixed: bool, base: int(0, 3),
  }), LIMITS.machines),
  edges: list(obj({ id: int(1, 1e6), from: int(1, 1e6), port, to: int(1, 1e6) }), LIMITS.edges),
});

/** A graph that obeys every rule of the workshop: ids, tiles, tiers, ports, no loops. */
export const graph: Decoder<Graph> = (v, p) => {
  const g = rawGraph(v, p);
  const fail = (why: string): never => { throw new BadData(`${p}: ${why}`); };
  const [cols, rows] = FLOOR_SIZES[g.floor];
  const ids = new Set<number>();
  const tiles = new Set<string>();
  const clean: Graph = { ...emptyGraph(g.floor), baseFloor: Math.min(g.baseFloor, g.floor), nextId: g.nextId };
  for (const m of g.machines) {
    const tile = `${m.x},${m.y}`;
    if (ids.has(m.id) || tiles.has(tile) || m.x >= cols || m.y >= rows) fail('two machines collide, or one is off the floor');
    if (m.tier > def(m.type).tiers || m.base > m.tier) fail('a machine has an impossible tier');
    if (isSource(m.type) && g.machines.some((k) => k.type === m.type && k.id !== m.id)) fail('a source appears twice');
    ids.add(m.id);
    tiles.add(tile);
    clean.machines.push({ ...m, cfg: cleanConfig(m.type, m.cfg) });
  }
  for (const e of g.edges) {
    if (ids.has(e.id)) fail('an id is used twice');
    ids.add(e.id);
    const why = wireProblem(clean, e.from, e.port, e.to);
    if (why) fail(`a wire is not possible (${why})`);
    clean.edges.push(e);
  }
  clean.nextId = Math.max(g.nextId, ...[...ids].map((i) => i + 1), 1);
  return clean;
};

const fault = obj<Fault>({ kind: oneOf('transient', 'permanent'), action: effect, why: text(120) });
const packet = obj<Packet>({
  id: COUNT, msg: COUNT, parent: COUNT, email: maybe(text(80)), label: maybe(intent), conf: num(0, 100), hops: int(0, 100), err: maybe(fault),
});
const perEffect = (d: Decoder<number>): Decoder<Record<Effect, number>> => obj({ email: d, crm: d, alert: d, reply: d });

export const simState = obj<SimState>({
  now: TIME, rng: num(0, 4294967295), nextPacket: COUNT, nextMsg: COUNT,
  pending: list(obj({ msg: COUNT, at: TIME }), 2000),
  machines: record(obj({
    q: list(obj({ p: packet, at: TIME }), 200),
    jobs: list(obj({ p: packet, start: TIME, doneAt: TIME, tries: int(0, 100), out: maybe(list(obj({ edge: COUNT, p: packet }), 80)) }), 40),
    inbound: int(0, 500), gate: TIME, turn: COUNT, mem: record(obj({ at: TIME, email: maybe(text(80)) }), 2000),
    done: COUNT, failed: COUNT, busy: num(0, 1e9), waitSum: num(0, 1e12), peak: COUNT, cost: num(0, 1e7), recent: list(TIME, 2000), blocked: bool,
  }), LIMITS.machines),
  transit: list(obj({ edge: COUNT, p: packet, from: TIME, at: TIME }), 4000),
  cases: list(obj({
    live: COUNT, arrived: COUNT, counts: perEffect(COUNT), first: perEffect(TIME),
    ends: list(obj({ machine: COUNT, port: maybe(port), t: TIME, why: text(120) }), 6),
    split: maybe(obj({ machine: COUNT, port, t: TIME })), lost: maybe(text(120)), answered: bool,
  }), 4000),
  times: list(TIME, 8000),
  ledger: list(obj({ t: TIME, effect, root: COUNT, machine: COUNT, packet: COUNT, msg: COUNT, to: text(80), wanted: bool }), 20000),
  trace: list(obj({ t: TIME, packet: COUNT, parent: COUNT, root: COUNT, machine: COUNT, port: maybe(port), wait: TIME, note: text(160), bad: bool }), 3000),
  samples: list(obj({ t: TIME, queue: COUNT, done: COUNT, arrived: COUNT }), 500),
  calls: list(TIME, 400), peakCapital: num(0, 1e6), over: maybe(oneOf('drained', 'timeout')),
});

const d = defaultSettings();
export const settings: Decoder<Settings> = obj<Settings>({
  mute: or(bool, d.mute), master: or(unit, d.master), music: or(unit, d.music), sfx: or(unit, d.sfx), ambience: or(unit, d.ambience), voice: or(unit, d.voice), quiet: or(bool, d.quiet),
  motion: or(oneOf('system', 'reduced', 'full'), d.motion), colourBlind: or(bool, d.colourBlind), quality: or(oneOf('auto', 'low', 'high'), d.quality),
  labels: or(oneOf('auto', 'always'), d.labels), hints: or(bool, d.hints), quips: or(bool, d.quips), casing: or(text(20), d.casing), light: or(text(20), d.light),
});

const missionId = oneOf(...MISSIONS.map((m) => m.id));
const stamp = text(40);
const camera = maybe(obj<CameraPrefs>({ x: num(-100, 100), z: num(-100, 100), zoom: num(0.1, 10) }));
export const traffic = obj<SandboxTraffic>({
  rate: int(5, 120), minutes: int(1, 5), seed: int(0, 1e6),
  mix: obj({ lead: int(0, 10), ask: int(0, 10), support: int(0, 10), spam: int(0, 10), dup: int(0, 10) }),
  channels: obj({ gmail: bool, whatsapp: bool, telegram: bool, form: bool }),
  events: obj({ surge: bool, spamwave: bool, outage: bool, throttle: bool }),
});
export const blueprint = obj<Blueprint>({ id: text(40), name: text(LIMITS.name), savedAt: stamp, graph, from: text(60) });
const workspace = obj<Workspace>({ id: text(40), name: text(LIMITS.name), savedAt: stamp, graph, traffic });

const unique = <T extends { id: string }>(inner: Decoder<T[]>): Decoder<T[]> => (v, p) => {
  const items = inner(v, p);
  if (new Set(items.map((i) => i.id)).size !== items.length) throw new BadData(`${p}: an id appears twice`);
  return items;
};
const missionKeys = <T>(inner: Decoder<Record<string, T>>): Decoder<Record<string, T>> => (v, p) => {
  const r = inner(v, p);
  for (const k of Object.keys(r)) missionId(k, `${p}.${k}`);
  return r;
};
const rewards: Decoder<string[]> = (v, p) => {
  const ids = list(text(60), 200)(v, p);
  if (new Set(ids).size !== ids.length) throw new BadData(`${p}: a reward is listed twice`);
  return ids;
};

export const saveData = obj<SaveData>({
  settings,
  campaign: obj({
    completed: missionKeys(record(obj<MissionResult>({
      legacyStars: int(0, 3), shifts: COUNT,
      best: maybe(obj<Best>({ medal: oneOf('bronze', 'silver', 'gold'), p95: num(0, 1e9), cost: num(0, 1e7), satisfaction: num(0, 100), rev: COUNT })),
    }), 50)),
    unlocked: list(text(40), 100), credits: int(0, 1e7), reputation: int(0, 1e6), rewardIds: rewards, ending: or(bool, false),
  }),
  activeContract: maybe(obj<Checkpoint>({
    missionId, rev: COUNT, seed: COUNT, graph, phase: oneOf('brief', 'build', 'operate'), sim: maybe(simState), camera,
  })),
  drafts: missionKeys(record(graph, 20)),
  blueprints: unique(list(blueprint, LIMITS.blueprints)), sandboxWorkspaces: unique(list(workspace, LIMITS.workspaces)),
  tutorials: record(bool, 100), lastExport: or(maybe(stamp), null),
});
