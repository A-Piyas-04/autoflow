import { beforeAll, describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import type { Object3D } from 'three';
import { MACHINES } from '../src/content/machines';
import { MISSIONS, missionById } from '../src/content/missions';
import { Play } from '../src/game/play';
import { NAIVE, SOLUTIONS } from './solutions';
import { stubDocument } from './stub';

beforeAll(stubDocument);

const bad = (root: Object3D): string[] => {
  const out: string[] = [];
  root.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray(), o.quaternion.x].every(Number.isFinite)) out.push(o.name || o.type); });
  return out;
};
const size = (root: Object3D): number => { let n = 0; root.traverse(() => { n++; }); return n; };

describe('the 3D view, without a GPU', () => {
  it('builds every machine in every tier and direction', async () => {
    const { buildMachine, disposeModel } = await import('../src/render/machines');
    for (const d of MACHINES) {
      for (let tier = 1; tier <= d.tiers; tier++) {
        const m = buildMachine({ type: d.type, rot: tier % 4, tier }, 'stone');
        for (const reduced of [false, true]) m.pose({ t: 1234, work: 0.5, load: 9, cap: 10, pop: 0.5, bad: 0.5, exit: 1, reduced });
        expect(bad(m.group), d.type).toEqual([]);
        let tris = 0;
        m.group.traverse((o) => { if (o instanceof Mesh) tris += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3; });
        expect(tris, d.type).toBeLessThan(12000);
        disposeModel(m.group);
      }
    }
  });
  it.each([...SOLUTIONS, ...NAIVE].map((s) => [`${s.mission} ${s.name}`, s] as const))('plays "%s" to the end', async (_n, s) => {
    const { FloorView } = await import('../src/render/floor');
    const { idleHand } = await import('../src/render/handview');
    const m = missionById(s.mission);
    if (!m) throw new Error(s.mission);
    const p = new Play(m, null, false, s.build().g);
    const view = new FloorView('stone');
    p.listen = (e) => { if (e.k === 'sim') view.react(e.e); };
    view.attach(p, 'stone');
    p.operate();
    p.speed = 4;
    for (let i = 0; i < 4000 && p.running; i++) {
      view.sync(p, p.advance(50), idleHand(), 16, i % 2 === 0);
      if (i % 200 === 0) expect(bad(view.group)).toEqual([]);
    }
    expect(p.last?.mode).toBe('operate');
  });
  it('does not pile up objects over many edits', async () => {
    const { FloorView } = await import('../src/render/floor');
    const { idleHand } = await import('../src/render/handview');
    const p = new Play(MISSIONS[2], null, false);
    const view = new FloorView('stone');
    view.attach(p, 'stone');
    const cycle = (): void => {
      p.place('crm', 5, 2);
      const id = p.graph.nextId - 1;
      p.connect(p.graph.machines[0].id, 'out', id);
      for (const k of [100, 2000]) view.sync(p, 0, { ...idleHand(), machine: id }, k, false);
      p.remove({ kind: 'machine', id });
      for (const k of [100, 2000]) view.sync(p, 0, idleHand(), k, false);
    };
    cycle();
    const before = size(view.group);
    for (let i = 0; i < 25; i++) cycle();
    expect(size(view.group)).toBeLessThanOrEqual(before + 2);
  });
  it('dresses the workshop with a keepsake for each finished contract', async () => {
    const { WorkshopView } = await import('../src/render/workshop');
    const room = new WorkshopView();
    room.dress([], 'stone');
    const empty = size(room.group);
    room.dress(MISSIONS.map((m) => m.id), 'moss');
    expect(size(room.group)).toBeGreaterThan(empty);
    for (let t = 0; t < 40; t++) room.sync(100, t % 2 === 0, true);
    expect(bad(room.group)).toEqual([]);
  });
});
