import { gradeRun } from '../src/core/grade';
import type { Report } from '../src/core/grade';
import { freshState } from '../src/core/rates';
import { Sim } from '../src/core/sim';
import type { Mission } from '../src/content/missions';
import type { Graph, Scenario } from '../src/core/types';

export function run(g: Graph, sc: Scenario): Sim {
  const sim = new Sim(g, sc, freshState(g, sc));
  for (let i = 0; i < 20000 && !sim.s.over; i++) sim.step();
  return sim;
}
export function report(m: Mission, g: Graph, sc: Scenario): Report {
  return gradeRun(g, sc, run(g, sc).s, m.targets);
}
