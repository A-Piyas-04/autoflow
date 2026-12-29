import { def, isSource } from '../content/machines';
import type { Graph } from '../core/types';
import type { Play } from './play';

export type Mood = 'calm' | 'happy' | 'worried' | 'thinking';
export type Line = {
  /** Stable name, so a dismissed line stays dismissed. */
  id: string;
  text: string;
  mood: Mood;
  /** A tutorial step also points at something on screen. */
  point?: 'tray' | 'floor' | 'ports' | 'test' | 'open';
  quip?: boolean;
};

const wiredTo = (g: Graph, type: string): boolean => g.edges.some((e) => g.machines.some((m) => m.id === e.to && m.type === type));

/** First steps on the first contract. Each one goes away by being done. */
function lesson(p: Play): Line | null {
  if (p.mission?.id !== 'bakery-1' || p.mode !== 'build') return null;
  const g = p.graph;
  if (!g.machines.some((m) => m.type === 'email')) {
    return p.tool?.kind === 'place'
      ? { id: 'l-place', text: 'Now choose a tile to the right of Gmail.', mood: 'calm', point: 'floor' }
      : { id: 'l-pick', text: 'Mira needs someone to write back. Pick Send Email from the tray.', mood: 'calm', point: 'tray' };
  }
  if (!wiredTo(g, 'email')) {
    return { id: 'l-wire', text: p.tool?.kind === 'wire' ? 'Good. Now choose Send Email to finish the wire.' : 'Drag from Gmail\'s exit to Send Email. A tap on each works too.', mood: 'calm', point: 'ports' };
  }
  if (!p.tested && !p.last) return { id: 'l-test', text: 'Try it with four test letters. Tests are free and cost nothing if they fail.', mood: 'calm', point: 'test' };
  if (p.tested) return { id: 'l-open', text: 'All four got an answer. Open the shift and let the real customers in.', mood: 'happy', point: 'open' };
  return null;
}

function overBudgetWithIdle(p: Play): boolean {
  return p.mission !== null && p.spent > p.budget * 0.9 && p.graph.machines.filter((m) => !isSource(m.type)).length > 6;
}

/** What Patch notices. The first row that applies speaks, and never says more than one thing. */
export function notice(p: Play, quips: boolean): Line | null {
  const first = lesson(p);
  if (first) return first;
  const s = p.sim?.s;
  if (p.mode === 'operate' && s) {
    const long = p.graph.machines.map((m) => ({ m, n: s.machines[m.id]?.q.length ?? 0 })).sort((a, b) => b.n - a.n)[0];
    if (long && long.n >= 14 && quips) return { id: 'q-queue', text: 'The queue is now our largest employee.', mood: 'worried', quip: true };
    if (long && long.n >= 6) return { id: 'o-line' + long.m.id, text: `A line is forming at ${def(long.m.type).name}. You can pause at any time and change the floor.`, mood: 'thinking' };
    return null;
  }
  if (p.mode !== 'build') return null;
  if (p.last && !p.last.probe && p.last.report.problems.length > 0) {
    const x = p.last.report.problems[0];
    return { id: `b-${p.last.mode}-${x.root}-${x.kind}-${p.rev}`, text: `${x.text}. ${x.cause}`, mood: 'worried' };
  }
  if (overBudgetWithIdle(p) && quips) return { id: 'q-budget', text: p.mission?.client === 'crumb' ? 'The bakery may not need its own data centre.' : 'That is a lot of machinery for one gym.', mood: 'thinking', quip: true };
  if (p.mission && !p.last) return { id: 'h-first', text: p.mission.hints[0], mood: 'thinking' };
  return null;
}
