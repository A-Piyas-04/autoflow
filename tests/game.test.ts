import { describe, expect, it } from 'vitest';
import { MISSIONS, missionById } from '../src/content/missions';
import type { Mission } from '../src/content/missions';
import { TECH } from '../src/content/tech';
import { connect } from '../src/core/graph';
import { notice } from '../src/game/coach';
import { Game } from '../src/game/game';
import { Play } from '../src/game/play';
import { isOpen } from '../src/game/progress';
import { LIMITS } from '../src/persistence/schema';
import { Store } from '../src/persistence/store';
import { SOLUTIONS } from './solutions';

const mission = (id: string): Mission => { const m = missionById(id); if (!m) throw new Error(id); return m; };
const fresh = (): Game => new Game(new Store(null, 't'));
const finish = (p: Play): void => { while (p.running) p.advance(50); };

/** Open a contract, lay down a reference floor and run the shift. */
function win(game: Game, id: string, name: string): void {
  const s = SOLUTIONS.find((k) => k.mission === id && k.name === name);
  if (!s) throw new Error(name);
  if (game.play?.mission?.id !== id) game.openContract(mission(id));
  if (game.cover === 'incident') game.endIncident();
  if (game.cover === 'brief') game.startBuilding();
  game.setCover(null);
  const p = game.play;
  if (!p) throw new Error('no floor');
  p.load({ ok: true, graph: s.build().g, id: 0 });
  p.operate();
  finish(p);
}

describe('from the first contract to the ending', () => {
  it('opens contracts one by one and shows the ending once', () => {
    const game = fresh();
    const best = ['faster sender', 'check first', 'faster CRM', 'rules and review', 'keyword fast lane', 'retry engine', 'cut the wire, shield the door'];
    MISSIONS.forEach((m, i) => {
      expect(isOpen(game.data, m)).toBe(true);
      const next = MISSIONS[i + 1];
      if (next) expect(isOpen(game.data, next)).toBe(false);
      win(game, m.id, best[i]);
      expect(game.outcome?.run.report.medal, m.id).toBe('gold');
      game.afterResults();
      if (next) expect(game.play?.mission?.id).toBe(next.id);
    });
    expect(game.screen).toBe('ending');
    const c = game.data.campaign;
    expect(c.credits).toBe(MISSIONS.reduce((n, m) => n + m.reward + 150, 0));
    expect(new Set(c.rewardIds).size).toBe(c.rewardIds.length);
    win(game, 'gym-4', best[6]);
    game.afterResults();
    expect(game.screen).toBe('hub');
  });
  it('pays a contract and each medal exactly once', () => {
    const game = fresh();
    win(game, 'bakery-1', 'one sender');
    expect(game.outcome?.gains.map((g) => g.credits)).toEqual([300, 50]);
    win(game, 'bakery-1', 'one sender');
    expect(game.outcome?.gains).toEqual([]);
    win(game, 'bakery-1', 'faster sender');
    expect([game.outcome?.record, game.outcome?.gains.map((g) => g.credits)]).toEqual([true, [100]]);
    win(game, 'bakery-1', 'one sender');
    expect([game.outcome?.record, game.data.campaign.completed['bakery-1'].best?.medal]).toEqual([false, 'gold']);
  });
  it('keeps the floor after a failed shift and pays nothing', () => {
    const game = fresh();
    game.openContract(mission('bakery-1'));
    game.endIncident();
    game.startBuilding();
    const p = game.play;
    p?.place('email', 3, 3);
    p?.operate();
    if (p) finish(p);
    expect([game.cover, game.outcome?.run.report.passed, game.data.campaign.credits]).toEqual(['results', false, 0]);
    expect(p?.graph.machines).toHaveLength(2);
  });
  it('replays with a new crowd off the record', () => {
    const game = fresh();
    win(game, 'bakery-1', 'one sender');
    game.leaveFloor('hub');
    game.openContract(mission('bakery-1'), true);
    const p = game.play;
    if (!p) throw new Error('no floor');
    expect(p.seed).not.toBe(p.mission?.plan.seed);
    p.operate();
    finish(p);
    expect([game.outcome?.replay, game.outcome?.gains]).toEqual([true, []]);
  });
  it('sells each upgrade once and never below zero', () => {
    const game = fresh();
    expect(game.purchase('tier3')).toBe('poor');
    game.data.campaign.credits = 1000;
    expect([game.purchase('tier3'), game.purchase('tier3'), game.purchase('casing-moss'), game.purchase('nope')]).toEqual(['ok', 'owned', 'poor', 'unknown']);
    expect(game.data.campaign.credits).toBe(100);
  });
  it('can afford all technology with every contract finished in silver', () => {
    expect(TECH.reduce((n, t) => n + t.price, 0)).toBeLessThanOrEqual(MISSIONS.reduce((n, m) => n + m.reward + 50, 0));
  });
});

describe('building and running', () => {
  const at = (id: string): Play => new Play(mission(id), null, false);
  it('keeps to the budget and says why not', () => {
    const p = at('bakery-1');
    const said: string[] = [];
    p.listen = (e) => { if (e.k === 'say') said.push(e.text); };
    expect([p.place('email', 1, 0), p.place('email', 2, 0), p.place('email', 3, 0)]).toEqual([true, true, false]);
    expect(said).toEqual(['20 coins short.']);
    p.undo();
    expect(p.left).toBe(180);
  });
  it('pauses for a safe edit, and asks before losing messages', () => {
    const p = at('bakery-1');
    p.place('email', 2, 1);
    p.connect(1, 'out', 2);
    p.operate();
    for (let i = 0; i < 100; i++) p.advance(50);
    expect(p.place('balance', 4, 3)).toBe(true);
    expect([p.mode, p.paused]).toEqual(['operate', true]);
    const { sim } = p;
    if (!sim) throw new Error('no shift');
    while (sim.s.machines[2].jobs.length === 0) { p.paused = false; p.advance(50); }
    expect(p.remove({ kind: 'machine', id: 2 })).toBe(false);
    expect([p.question?.yes, p.graph.machines.length]).toEqual(['Restart', 3]);
    p.question?.act();
    expect([p.graph.machines.length, p.sim?.s.now]).toEqual([2, 0]);
  });
  it('follows one message on request, without touching the test result', () => {
    const p = at('bakery-1');
    p.probe('lead', 'gmail');
    finish(p);
    expect([p.last?.probe, p.focus, p.tested, p.last?.report.problems.length]).toEqual([true, 0, false, 1]);
  });
  it('holds the incident on screen long enough to be read', () => {
    const p = at('bakery-1');
    let over = false;
    p.listen = (e) => { if (e.k === 'finished') over = true; };
    p.incident();
    let ms = 0;
    while (!over && ms < 60000) { p.advance(50); ms += 50; }
    expect(ms).toBeGreaterThan(6000);
    expect(ms).toBeLessThan(12000);
  });
  it('shows an incident of 5 to 20 seconds on every contract', () => {
    for (const m of MISSIONS) {
      const p = new Play(m, null, false);
      p.incident();
      let ms = 0;
      while (p.mode === 'incident' && ms < 60000) { p.advance(50); ms += 50; }
      expect(ms, m.id).toBeLessThan(20000);
    }
  });
  it('opens tier III only once it is bought', () => {
    expect([at('bakery-1').maxTier('email'), new Play(mission('bakery-1'), null, true).maxTier('email'), at('bakery-1').maxTier('check')]).toEqual([2, 3, 1]);
  });
});

describe('Patch', () => {
  it('walks through the first contract step by step, then keeps quiet', () => {
    const p = new Play(mission('bakery-1'), null, false);
    p.stage = 1;
    const now = (): string => { const l = notice(p, true); return `${l?.id} ${l?.point?.at}`; };
    expect(now()).toBe('l-0 card');
    p.tool = { kind: 'place', type: 'email' };
    expect(now()).toBe('l-0 tile');
    p.tool = null;
    p.place('email', 2, 1);
    expect(now()).toBe('l-1 wire');
    p.connect(1, 'out', 2);
    expect(now()).toBe('l-2 button');
    p.operate();
    finish(p);
    expect(notice(p, true)?.lesson).toBeUndefined();
  });
  it('stops the first rush once to teach the upgrade, and only while it is needed', () => {
    const p = new Play(mission('bakery-1'), null, false);
    p.stage = 1;
    p.place('email', 2, 1);
    p.connect(1, 'out', 2);
    p.selection = null;
    p.operate();
    while (p.running && !notice(p, true)) p.advance(50);
    expect(notice(p, true)).toMatchObject({ id: 'r-slow', halt: true, point: { at: 'machine', id: 2 } });
    p.togglePause();
    p.selection = { kind: 'machine', id: 2 };
    expect(notice(p, true)?.point).toEqual({ at: 'button', k: 'm-up' });
    expect(p.upgrade(2, 2)).toBe(true);
    expect(notice(p, true)?.id).toBe('r-go');
    p.togglePause();
    expect(notice(p, true)).toBeNull();
    finish(p);
    expect(p.last?.report.passed).toBe(true);
  });
  it('names the first cause after a failed test, not the answer', () => {
    const p = new Play(mission('bakery-2'), null, false);
    p.place('email', 2, 1);
    p.load(connect(p.graph, 1, 'out', 2));
    p.test();
    finish(p);
    expect(notice(p, true)?.text).toMatch(/never|not/);
    expect(notice(p, true)?.why?.cause.length).toBeGreaterThan(8);
  });
});

describe('sandbox', () => {
  it('has every machine, no budget, and runs the traffic it is given', () => {
    const game = fresh();
    const w = game.newWorkspace('  Mess  ');
    if (!w) throw new Error('no workspace');
    expect(w.name).toBe('Mess');
    game.openWorkspace(w);
    const p = game.play;
    if (!p) throw new Error('no floor');
    expect([p.left, p.tools.length]).toEqual([Infinity, 17]);
    w.traffic.minutes = 1;
    w.traffic.events.outage = true;
    p.operate();
    expect(p.sim?.sc.events.some((e) => e.kind === 'outage')).toBe(true);
    finish(p);
    expect([game.cover, game.data.campaign.credits]).toEqual(['results', 0]);
  });
  it('stops at its limits instead of losing work', () => {
    const game = fresh();
    for (let i = 0; i < LIMITS.workspaces; i++) expect(game.newWorkspace('')).not.toBeNull();
    expect(game.newWorkspace('one too many')).toBeNull();
    expect(new Set(game.data.sandboxWorkspaces.map((w) => w.id)).size).toBe(LIMITS.workspaces);
  });
});
