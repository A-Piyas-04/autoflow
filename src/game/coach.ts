import { LESSONS } from '../content/lessons';
import type { Step } from '../content/lessons';
import { def, isSource } from '../content/machines';
import { floorSize, tierPrice, tileFree } from '../core/graph';
import type { Graph, Machine, MachineType, PortId } from '../core/types';
import type { Play } from './play';

export type Mood = 'calm' | 'happy' | 'worried' | 'thinking';
/** What the hand on the screen shows. */
export type Point =
  | { at: 'card'; type: MachineType; x: number; y: number }
  | { at: 'tile'; x: number; y: number }
  | { at: 'wire'; from: number; port: PortId; to: number }
  | { at: 'machine'; id: number }
  | { at: 'button'; k: string };
export type Line = {
  /** Stable name, so a dismissed line stays dismissed. */
  id: string;
  /** A few words. Stars mark a name to stand out. */
  text: string;
  mood: Mood;
  point?: Point;
  /** A lesson cannot be waved away; it ends by being done. */
  lesson?: boolean;
  /** Worth stopping the shift for, once. */
  halt?: boolean;
  quip?: boolean;
  /** Behind a problem: what caused it, and which customer to follow. Told when asked. */
  why?: { cause: string; root: number };
};
type Now = Step & { readonly index: number; readonly met: ReadonlySet<MachineType> };

const first = (g: Graph, type: MachineType): Machine | undefined => g.machines.find((m) => m.type === type);

function done(p: Play, s: Step): boolean {
  const g = p.graph;
  if (s.do === 'place') return first(g, s.type) !== undefined;
  if (s.do === 'wire') {
    const [a, b] = [first(g, s.from), first(g, s.to)];
    return g.edges.some((e) => e.from === a?.id && e.port === s.port && e.to === b?.id);
  }
  return s.do === 'test' ? p.tested : false;
}

/** The step the player is on, or null when there is no lesson or it is over. */
export function step(p: Play): Now | null {
  const all = p.mission && p.stage === p.mission.number ? LESSONS[p.mission.id] : undefined;
  if (!all || p.schooled || p.mode !== 'build') return null;
  const index = all.findIndex((s) => !done(p, s));
  if (index < 0) return null;
  const met = new Set<MachineType>();
  all.slice(0, index + 1).forEach((s) => { if (s.do === 'place') met.add(s.type); });
  return { ...all[index], index, met };
}

/** The tile a step suggests, or the nearest free one if something already stands there. */
function spot(g: Graph, [x, y]: readonly [number, number]): { x: number; y: number } {
  const [cols, rows] = floorSize(g);
  let best = { x, y };
  let d = Infinity;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const k = Math.abs(i - x) + Math.abs(j - y);
      if (k < d && tileFree(g, i, j)) [d, best] = [k, { x: i, y: j }];
    }
  }
  return best;
}

function lesson(p: Play): Line | null {
  const s = step(p);
  if (!s) return null;
  const say = (text: string, point: Point, mood: Mood = 'calm'): Line => ({ id: `l-${s.index}`, text, mood, point, lesson: true });
  if (s.do === 'place') {
    const at = spot(p.graph, s.at);
    return p.tool?.kind === 'place' ? say('Drop it here.', { at: 'tile', ...at }) : say(s.say, { at: 'card', type: s.type, ...at });
  }
  if (s.do === 'wire') {
    const [a, b] = [first(p.graph, s.from), first(p.graph, s.to)];
    if (!a || !b) return null;
    return p.tool?.kind === 'wire' ? say(`Now *${def(b.type).name}*.`, { at: 'machine', id: b.id }) : say(s.say, { at: 'wire', from: a.id, port: s.port, to: b.id });
  }
  if (s.do === 'test' && p.last && p.last.report.problems.length > 0) return null;
  return say(s.say, { at: 'button', k: s.do }, 'happy');
}

/** The first rush on the first contract: the moment to learn what an upgrade is for. */
function rush(p: Play): Line | null {
  const s = p.sim?.s;
  const m = first(p.graph, 'email');
  if (p.mission?.id !== 'bakery-1' || p.stage !== 1 || !s || !m) return null;
  if (m.tier > 1) return p.paused ? { id: 'r-go', text: 'Twice as fast! Keep going.', mood: 'happy', point: { at: 'button', k: 'pause' }, lesson: true } : null;
  if ((s.machines[m.id]?.q.length ?? 0) < 3 || p.left < tierPrice('email', 2) - tierPrice('email', 1)) return null;
  const open = p.selection?.kind === 'machine' && p.selection.id === m.id;
  return open ? { id: 'r-slow', text: 'Make it faster!', mood: 'worried', point: { at: 'button', k: 'm-up' } }
    : { id: 'r-slow', text: 'Too many letters! Tap *Send Email*.', mood: 'worried', point: { at: 'machine', id: m.id }, halt: true };
}

function duringShift(p: Play, quips: boolean): Line | null {
  const s = p.sim?.s;
  if (!s) return null;
  const now = rush(p);
  if (now || p.stage === 1) return now;
  const long = p.graph.machines.map((m) => ({ m, n: s.machines[m.id]?.q.length ?? 0 })).sort((a, b) => b.n - a.n)[0];
  if (long && long.n >= 14 && quips) return { id: 'q-queue', text: 'That line is now our largest employee.', mood: 'worried', quip: true };
  if (long && long.n >= 6) return { id: 'o-line' + long.m.id, text: `*${def(long.m.type).name}* is falling behind.`, mood: 'thinking', point: { at: 'machine', id: long.m.id } };
  return null;
}

function overbuilt(p: Play): boolean {
  return p.mission !== null && p.spent > p.budget * 0.9 && p.graph.machines.filter((m) => !isSource(m.type)).length > 6;
}

/** What Patch notices. The first row that applies speaks, and never says more than one thing. */
export function notice(p: Play, quips: boolean): Line | null {
  if (p.mode === 'operate') return duringShift(p, quips);
  if (p.mode !== 'build') return null;
  const now = lesson(p);
  if (now) return now;
  if (p.last && !p.last.probe && p.last.report.problems.length > 0) {
    const x = p.last.report.problems[0];
    const here = x.machine !== null && p.graph.machines.some((m) => m.id === x.machine);
    return { id: `b-${p.last.mode}-${x.root}-${x.kind}-${p.rev}`, text: `${x.text}.`, mood: 'worried', why: { cause: x.cause, root: x.root }, ...(here && x.machine !== null ? { point: { at: 'machine', id: x.machine } } : {}) };
  }
  if (overbuilt(p) && quips) return { id: 'q-budget', text: p.mission?.client === 'crumb' ? 'Does a bakery need its own data centre?' : 'That is a lot of machinery for one gym.', mood: 'thinking', quip: true };
  if (p.mission && !p.last) return { id: 'h-first', text: p.mission.hints[0], mood: 'thinking' };
  return null;
}
