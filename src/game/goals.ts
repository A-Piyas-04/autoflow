import type { Goal } from '../content/missions';
import { settled } from '../core/judge';
import type { Play } from './play';

export type Count = { done: number; total: number; bad: number };

/** How far one goal is, for the counter next to it. Null when there is nothing to count. */
export function countGoal(p: Play, goal: Goal): Count | null {
  const run = p.sim;
  if (!goal.count || !run) return null;
  const { sc, s } = run;
  const out: Count = { done: 0, total: 0, bad: 0 };
  for (const d of sc.cases) {
    const { counts } = s.cases[d.root];
    if (goal.count === 'spam') {
      if (d.intent !== 'spam') continue;
      out.total++;
      if (Object.values(counts).some((n) => n > 0)) out.bad++;
      else if (settled(sc, s, d)) out.done++;
      continue;
    }
    const wants = goal.count;
    if (!wants.every((e) => d.needs.some((n) => n.effect === e))) continue;
    out.total++;
    if (wants.some((e) => counts[e] > 1)) out.bad++;
    else if (wants.every((e) => counts[e] === 1)) out.done++;
  }
  return out;
}
