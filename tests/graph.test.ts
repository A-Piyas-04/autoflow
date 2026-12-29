import { describe, expect, it } from 'vitest';
import { MACHINES, cleanConfig, def, defaultConfig } from '../src/content/machines';
import { applyPlan } from '../src/core/fit';
import * as G from '../src/core/graph';
import type { Edit } from '../src/core/graph';
import { History } from '../src/core/history';
import { portPoint, outputSpot, tileAt, tileCentre } from '../src/core/layout';
import { routeAll } from '../src/core/route';
import type { Graph } from '../src/core/types';
import { SOLUTIONS } from './solutions';

const ok = (e: Edit): Graph => { if (!e.ok) throw new Error(e.why); return e.graph; };
const pair = (): Graph => ok(G.place(ok(G.place(G.emptyGraph(0), { type: 'gmail', x: 0, y: 1, fixed: true, base: 1 })), { type: 'email', x: 2, y: 1 }));

describe('floor edits', () => {
  it('refuses taken tiles, tiles off the floor and a second copy of a source', () => {
    const g = pair();
    expect(G.place(g, { type: 'crm', x: 2, y: 1 }).ok).toBe(false);
    expect(G.place(g, { type: 'crm', x: 6, y: 0 }).ok).toBe(false);
    expect(G.move(g, 2, 0, 1).ok).toBe(false);
    expect(ok(G.move(g, 2, 3, 3)).machines[1]).toMatchObject({ x: 3, y: 3 });
  });
  it('never mutates the graph it was given', () => {
    const g = pair();
    const before = JSON.stringify(g);
    G.connect(g, 1, 'out', 2); G.setTier(g, 2, 2); G.remove(g, 2); G.rotate(g, 2); G.move(g, 2, 4, 2); G.duplicate(g, 2);
    expect(JSON.stringify(g)).toBe(before);
  });
  it('refuses loops, repeated wires, wires into a source and exits a machine does not have', () => {
    let g = ok(G.connect(pair(), 1, 'out', 2));
    g = ok(G.place(g, { type: 'crm', x: 4, y: 1 }));
    g = ok(G.connect(g, 2, 'ok', 4));
    expect(G.wireProblem(g, 1, 'out', 2)).not.toBeNull();
    expect(G.wireProblem(g, 4, 'ok', 2)).not.toBeNull();
    expect(G.wireProblem(g, 2, 'ok', 1)).not.toBeNull();
    expect(G.wireProblem(g, 2, 'yes', 4)).not.toBeNull();
    expect(G.wireProblem(g, 2, 'ok', 2)).not.toBeNull();
  });
  it('removes the wires of a removed machine and keeps the client\'s equipment', () => {
    const g = ok(G.connect(pair(), 1, 'out', 2));
    expect(ok(G.remove(g, 2)).edges).toHaveLength(0);
    expect(G.remove(g, 1).ok).toBe(false);
  });
  it('counts equipment cost: price, tiers, refunds, and nothing for the client\'s own', () => {
    const g = pair();
    expect(G.capital(g)).toBe(100);
    const up = ok(G.setTier(g, 2, 2));
    expect(G.capital(up)).toBe(200);
    expect(G.capital(ok(G.setTier(up, 2, 1)))).toBe(100);
    expect(G.capital(ok(G.remove(g, 2)))).toBe(0);
    expect(G.setTier(g, 2, 4).ok).toBe(false);
  });
  it('grows the floor only as far as the contract allows', () => {
    const g = ok(G.expand(pair(), 1));
    expect(G.floorSize(g)).toEqual([8, 5]);
    expect(G.capital(g)).toBe(130);
    expect(G.expand(g, 1).ok).toBe(false);
  });
  it('undoes and redoes, and forgets the future after a new edit', () => {
    const h = new History();
    const [a, b, c] = [G.emptyGraph(0), pair(), ok(G.connect(pair(), 1, 'out', 2))];
    h.record(a); h.record(b);
    expect(h.undo(c)).toBe(b);
    expect(h.redo(b)).toBe(c);
    expect(h.undo(c)).toBe(b);
    h.record(a);
    expect(h.peekRedo()).toBeNull();
  });
});

describe('settings, layout and cables', () => {
  it('forces odd settings back into range for every machine', () => {
    for (const m of MACHINES) {
      const junk = Object.fromEntries(m.fields.map((f) => [f.key, f.kind === 'range' ? 1e9 : f.kind === 'choice' ? 'nope' : ['nope']]));
      const c = cleanConfig(m.type, junk);
      expect(Object.keys(c)).toEqual(Object.keys(defaultConfig(m.type)));
      for (const f of m.fields) if (f.kind === 'range') expect(c[f.key]).toBe(f.max);
    }
  });
  it('maps tiles to the world and back', () => {
    const g = G.emptyGraph(3);
    for (const [x, y] of [[0, 0], [9, 7], [4, 3]] as const) expect(tileAt(g, tileCentre(g, x, y))).toEqual({ x, y });
  });
  it('routes every wire of every reference floor from exit to entrance', () => {
    for (const s of SOLUTIONS) {
      const { g } = s.build();
      const routes = routeAll(g);
      for (const e of g.edges) {
        const r = routes.get(e.id);
        const from = G.machineOf(g, e.from);
        if (!r || !from) throw new Error(`${s.name}: wire ${e.id} has no route`);
        const p = portPoint(g, from, outputSpot(from, e.port));
        expect(Math.hypot(r.pts[0].x - p.x, r.pts[0].z - p.z), s.name).toBeLessThan(0.6);
        expect(r.pts.every((q) => Number.isFinite(q.x) && Number.isFinite(q.z))).toBe(true);
      }
    }
  });
  it('lays a blueprint down only with machines the contract offers', () => {
    const [plan] = SOLUTIONS.map((s) => s.build().g);
    expect(applyPlan(pair(), plan, ['email']).ok).toBe(true);
    const big = SOLUTIONS[9].build().g;
    expect(applyPlan(pair(), big, ['email']).ok).toBe(false);
  });
  it('gives every machine a name, a role and at least one exit', () => {
    for (const m of MACHINES) expect(def(m.type).name && m.role && m.real && m.ports.length > 0, m.type).toBeTruthy();
  });
});
