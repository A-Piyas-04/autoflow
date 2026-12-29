/** Balance table: npx vite-node tests/tune.ts */
import { missionById } from '../src/content/missions';
import { sampleFor, shiftFor } from '../src/core/setup';
import { NAIVE, SOLUTIONS } from './solutions';
import { report } from './drive';

for (const s of [...SOLUTIONS, ...NAIVE]) {
  const m = missionById(s.mission);
  if (!m) continue;
  const b = s.build();
  const t = report(m, b.g, sampleFor(m));
  const r = report(m, b.g, shiftFor(m));
  const alt = [101, 202, 303, 404, 505].map((seed) => { const k = report(m, b.g, shiftFor(m, seed)); return k.medal ? k.medal[0] : 'x'; }).join('');
  console.log([s.mission, s.name.padEnd(30), `test ${t.passed}`, `pass ${r.passed}`, r.medal, `cap ${b.cost}/${m.budget} run ${r.running}`,
    `p95 ${r.p95} spd ${r.speed.toFixed(0)} eff ${r.efficiency.toFixed(0)} sat ${r.satisfaction?.toFixed(0)}`, `${r.handled.ok}/${r.handled.of}`, `${r.seconds}s`, r.drained ? '' : 'TIMEOUT', alt].join(' | '));
  for (const p of [...t.problems.slice(0, 2), ...r.problems.slice(0, 3)]) console.log('     -', p.text, '::', p.cause);
  console.log('     ', r.byEffect.map((e) => `${e.effect} p95 ${e.p95} ${e.onTime.ok}/${e.onTime.of}`).join('  '));
}
