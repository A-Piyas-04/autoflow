import { describe, expect, it } from 'vitest';
import { LINES } from '../src/content/messages';
import { def, isSource } from '../src/content/machines';
import { MISSIONS, missionById } from '../src/content/missions';
import { capital, floorSize } from '../src/core/graph';
import { incidentFor, sampleFor, shiftFor, startGraph } from '../src/core/setup';
import { report } from './drive';
import { NAIVE, SOLUTIONS } from './solutions';

const mission = (id: string): (typeof MISSIONS)[number] => { const m = missionById(id); if (!m) throw new Error(id); return m; };
const ALT = [101, 202, 303];

describe('contracts', () => {
  it.each(SOLUTIONS.map((s) => [s.mission, s.name, s] as const))('%s: "%s" passes the test batch, the shift and other crowds', (id, _name, s) => {
    const m = mission(id);
    const b = s.build();
    expect(b.cost).toBeLessThanOrEqual(m.budget);
    for (const k of b.g.machines) expect(isSource(k.type) || m.tools.includes(k.type) || k.base > 0, k.type).toBe(true);
    expect(report(m, b.g, sampleFor(m)).problems).toEqual([]);
    expect(report(m, b.g, shiftFor(m)).passed).toBe(true);
    for (const seed of ALT) expect(report(m, b.g, shiftFor(m, seed)).problems, `seed ${seed}`).toEqual([]);
  });
  it.each(NAIVE.map((s) => [s.mission, s.name, s] as const))('%s: "%s" does not pass', (id, _name, s) => {
    const m = mission(id);
    expect(report(m, s.build().g, shiftFor(m)).passed).toBe(false);
  });
  it.each(MISSIONS.map((m) => [m.id, m] as const))('%s has two different ways through and a reachable gold', (id, m) => {
    const own = SOLUTIONS.filter((s) => s.mission === id).map((s) => s.build().g);
    const shapes = new Set(own.map((g) => g.machines.map((k) => k.type + k.tier).sort().join()));
    expect(shapes.size).toBeGreaterThanOrEqual(2);
    expect(own.map((g) => report(m, g, shiftFor(m)).medal)).toContain('gold');
  });
  it.each(MISSIONS.map((m) => [m.id, m] as const))('%s uses every channel, and each one needs something done', (_id, m) => {
    const sc = shiftFor(m);
    const channels = startGraph(m).machines.map((k) => k.type).filter(isSource);
    for (const c of channels) expect(sc.cases.some((d) => d.channel === c && d.needs.length > 0), c).toBe(true);
    expect(sc.cases.every((d) => channels.includes(d.channel))).toBe(true);
  });
  it.each(MISSIONS.map((m) => [m.id, m] as const))('%s shows damage before the brief, and starts free of charge', (_id, m) => {
    const g = startGraph(m);
    expect(report(m, g, incidentFor(m)).problems.length).toBeGreaterThan(0);
    expect(capital(g)).toBe(0);
    const [cols, rows] = floorSize(g);
    for (const k of g.machines) expect(k.x < cols && k.y < rows).toBe(true);
    for (const t of m.introduces) expect(m.tools.includes(t), t).toBe(true);
  });
  it('explains every failure with a cause and an idea, never a wiring recipe', () => {
    for (const s of NAIVE) {
      for (const p of report(mission(s.mission), s.build().g, shiftFor(mission(s.mission))).problems) {
        expect(p.text.length > 8 && p.cause.length > 8 && p.concept.length > 8, s.name).toBe(true);
      }
    }
  });
  it('never asks a gym about cakes, or a bakery about yoga', () => {
    const words = (t: keyof typeof LINES): string => JSON.stringify(LINES[t]).toLowerCase();
    expect(words('gym')).not.toMatch(/cake|bread|bak/);
    expect(words('bakery')).not.toMatch(/yoga|gym|locker|member/);
  });
  it('says everything in a line, and names only machines that exist', () => {
    for (const m of MISSIONS) {
      expect(m.hints).toHaveLength(3);
      expect(m.goals.length).toBeLessThanOrEqual(4);
      for (const g of m.goals) expect(g.text.length, g.text).toBeLessThanOrEqual(28);
      for (const t of [m.incident, m.ask, m.thanks]) expect(t.length, t).toBeLessThanOrEqual(64);
      for (const t of m.hints) expect(t.length, t).toBeLessThanOrEqual(120);
      for (const t of m.tools) expect(def(t).name).toBeTruthy();
    }
  });
});
