import { describe, expect, it } from 'vitest';
import type { AppId, PortId } from '../src/scenes/flow/apps';
import { LEVELS } from '../src/scenes/flow/levels';
import { allResolved, step } from '../src/scenes/flow/sim';
import { addNode, connect, cutWire, newRun, resetTraffic } from '../src/scenes/flow/state';
import type { FlowRun } from '../src/scenes/flow/state';

function play(r: FlowRun): { ok: number; total: number; lines: string[] } {
  r.phase = 'run';
  resetTraffic(r, r.batch.length);
  for (let t = 0; t < 8000 && !allResolved(r); t++) step(r);
  expect(allResolved(r)).toBe(true);
  return { ok: r.outcomes.filter((o) => o.ok).length, total: r.outcomes.length, lines: r.outcomes.filter((o) => !o.ok).map((o) => o.line) };
}

const id = (r: FlowRun, a: AppId): number => {
  const n = r.nodes.find((x) => x.app === a);
  if (!n) throw new Error('no ' + a);
  return n.id;
};
const add = (r: FlowRun, a: AppId, c: number, row: number): number => addNode(r, a, c, row, false).id;
const wire = (r: FlowRun, from: number, port: PortId, to: number): void => {
  expect(connect(r, from, port, to)).toBe(true);
};
const triggers = (r: FlowRun): number[] => r.nodes.filter((n) => n.fixed).map((n) => n.id);
const level = (lid: string): FlowRun => newRun(LEVELS.findIndex((l) => l.id === lid));

/** The canonical funnel: Find Email → Has Email? → (Send Email + Save to CRM). */
function funnel(r: FlowRun, entry: number[], crm = true, port: PortId = 'out'): { has: number } {
  const find = add(r, 'findEmail', 2, 1);
  const has = add(r, 'hasEmail', 3, 1);
  const send = add(r, 'sendEmail', 4, 0);
  for (const e of entry) wire(r, e, port, find);
  wire(r, find, 'out', has);
  wire(r, has, 'yes', send);
  if (crm) wire(r, has, 'yes', add(r, 'crm', 4, 2));
  return { has };
}

describe('every level is solvable, and the obvious mistakes are caught', () => {
  it('bakery-1: one wire from Mail to Send Email welcomes everyone', () => {
    const r = level('bakery-1');
    wire(r, triggers(r)[0], 'out', add(r, 'sendEmail', 2, 1));
    expect(play(r)).toMatchObject({ ok: 6, total: 6 });
  });

  it('bakery-1: with nothing wired, every customer gives up', () => {
    expect(play(level('bakery-1')).ok).toBe(0);
  });

  it('bakery-2: sending without checking fails on messages with no address', () => {
    const r = level('bakery-2');
    const find = add(r, 'findEmail', 2, 1);
    wire(r, triggers(r)[0], 'out', find);
    wire(r, find, 'out', add(r, 'sendEmail', 3, 1));
    const res = play(r);
    expect(res.ok).toBeLessThan(res.total);
    expect(res.lines.some((l) => l.includes('no recipient'))).toBe(true);
    expect(r.stock.hasEmail).toBe(1);
  });

  it('bakery-2 and bakery-3: the checked funnel handles everything', () => {
    const a = level('bakery-2');
    funnel(a, triggers(a), false);
    expect(play(a).lines).toEqual([]);
    const b = level('bakery-3');
    funnel(b, triggers(b));
    expect(play(b).lines).toEqual([]);
  });

  it('gym-1: the inherited workflow lets spam in until the AI Sorter guards it', () => {
    const r = level('gym-1');
    expect(play(r).lines.some((l) => l.includes('spammer'))).toBe(true);
    const find = id(r, 'findEmail');
    for (const w of r.wires.filter((x) => x.to === find)) cutWire(r, w.id, () => undefined);
    const ai = add(r, 'aiSort', 1, 1);
    for (const t of triggers(r)) wire(r, t, 'out', ai);
    wire(r, ai, 'lead', find);
    expect(play(r).lines).toEqual([]);
  });

  it('gym-2 and gym-3: support to the team, address-less leads get asked', () => {
    for (const lid of ['gym-2', 'gym-3']) {
      const r = level(lid);
      const ai = add(r, 'aiSort', 1, 1);
      for (const t of triggers(r)) wire(r, t, 'out', ai);
      const { has } = funnel(r, [ai], true, 'lead');
      wire(r, ai, 'support', add(r, 'alert', 2, 3));
      if (lid === 'gym-3') wire(r, has, 'no', add(r, 'reply', 4, 3));
      expect(play(r).lines).toEqual([]);
    }
  });

  it('gym-4: the double welcome is one stray wire', () => {
    const r = level('gym-4');
    expect(play(r).lines.some((l) => l.includes('twice'))).toBe(true);
    const stray = r.wires.find((w) => w.from === id(r, 'mail') && w.to === id(r, 'hasEmail'));
    expect(stray).toBeDefined();
    if (stray) cutWire(r, stray.id, () => undefined);
    expect(play(r).lines).toEqual([]);
  });
});
