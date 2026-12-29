import { capital, configure, connect, disconnect, place, remove, setTier } from '../src/core/graph';
import type { Edit } from '../src/core/graph';
import { startGraph } from '../src/core/setup';
import { missionById } from '../src/content/missions';
import type { Mission } from '../src/content/missions';
import type { Config, Graph, MachineType, PortId } from '../src/core/types';

/** A small builder so a workflow reads like a recipe. */
export class Build {
  g: Graph;
  constructor(readonly m: Mission) { this.g = startGraph(m); }
  private take(e: Edit): number {
    if (!e.ok) throw new Error(e.why);
    this.g = e.graph;
    return e.id;
  }
  id(type: MachineType, nth = 0): number {
    const found = this.g.machines.filter((m) => m.type === type)[nth];
    if (!found) throw new Error('no ' + type);
    return found.id;
  }
  add(type: MachineType, x: number, y: number, opt: { tier?: number; cfg?: Config } = {}): number { return this.take(place(this.g, { type, x, y, ...opt })); }
  wire(from: number, port: PortId, ...to: number[]): this { for (const t of to) this.take(connect(this.g, from, port, t)); return this; }
  cut(from: number, to: number): this {
    const e = this.g.edges.find((k) => k.from === from && k.to === to);
    if (!e) throw new Error('no such wire');
    this.take(disconnect(this.g, e.id));
    return this;
  }
  tier(id: number, t: number): this { this.take(setTier(this.g, id, t)); return this; }
  drop(id: number): this { this.take(remove(this.g, id)); return this; }
  cfg(id: number, c: Config): this { this.take(configure(this.g, id, c)); return this; }
  get cost(): number { return capital(this.g); }
}

const start = (id: string): Build => {
  const m = missionById(id);
  if (!m) throw new Error(id);
  return new Build(m);
};

export type Solution = { mission: string; name: string; build: () => Build };
const COMPLAINTS = ['broken', 'charged', 'locker', 'refund', 'leaking', 'cancel', 'wrong', 'complaint'];

/** mission 3 front half: chats are read and checked, Gmail skips the reading */
function rushFront(b: Build): { check: number; mail: number } {
  const x = b.add('extract', 2, 3);
  const c = b.add('check', 3, 3);
  const r = b.add('reply', 4, 4);
  b.wire(b.id('whatsapp'), 'out', x).wire(b.id('telegram'), 'out', x).wire(x, 'out', c).wire(c, 'no', r);
  return { check: c, mail: b.id('gmail') };
}

function supportFloor(b: Build, sorter: number): { check: number } {
  const x = b.add('extract', 4, 1);
  const c = b.add('check', 5, 1);
  b.wire(sorter, 'lead', x).wire(x, 'out', c);
  return { check: c };
}

function resilient(b: Build, tier = 1): { check: number; email: number; crm: number } {
  const ai = b.add('classify', 2, 2, { tier });
  for (const t of ['gmail', 'whatsapp', 'telegram', 'form'] as const) b.wire(b.id(t), 'out', ai);
  const { check } = supportFloor(b, ai);
  const al = b.add('alert', 4, 4);
  const mem = b.add('memory', 6, 3);
  const r = b.add('reply', 7, 3);
  const crm = b.add('crm', 7, 2);
  const email = b.add('email', 8, 0);
  b.wire(ai, 'support', al).wire(check, 'no', mem).wire(mem, 'first', r).wire(check, 'yes', crm);
  return { check, email, crm };
}

export const SOLUTIONS: readonly Solution[] = [
  { mission: 'bakery-1', name: 'one sender', build: () => { const b = start('bakery-1'); return b.wire(b.id('gmail'), 'out', b.add('email', 2, 1)); } },
  { mission: 'bakery-1', name: 'faster sender', build: () => { const b = start('bakery-1'); return b.wire(b.id('gmail'), 'out', b.add('email', 1, 1, { tier: 2 })); } },
  { mission: 'bakery-1', name: 'two senders', build: () => {
    const b = start('bakery-1'); const lb = b.add('balance', 1, 1); const p = b.add('email', 2, 0); const q = b.add('email', 2, 2);
    return b.wire(b.id('gmail'), 'out', lb).wire(lb, 'a', p).wire(lb, 'b', q);
  } },
  { mission: 'bakery-2', name: 'check first', build: () => {
    const b = start('bakery-2'); const x = b.add('extract', 1, 1); const c = b.add('check', 2, 1); const e = b.add('email', 3, 0); const r = b.add('reply', 3, 2);
    return b.wire(b.id('whatsapp'), 'out', x).wire(x, 'out', c).wire(c, 'yes', e).wire(c, 'no', r);
  } },
  { mission: 'bakery-2', name: 'check first, faster sender', build: () => {
    const b = start('bakery-2'); const x = b.add('extract', 1, 1); const c = b.add('check', 2, 1); const e = b.add('email', 3, 0, { tier: 2 }); const r = b.add('reply', 3, 2);
    return b.wire(b.id('whatsapp'), 'out', x).wire(x, 'out', c).wire(c, 'yes', e).wire(c, 'no', r);
  } },
  { mission: 'bakery-2', name: 'let it fail', build: () => {
    const b = start('bakery-2'); const x = b.add('extract', 1, 1); const e = b.add('email', 2, 1); const r = b.add('reply', 3, 2);
    return b.wire(b.id('whatsapp'), 'out', x).wire(x, 'out', e).wire(e, 'failed', r);
  } },
  { mission: 'bakery-3', name: 'plain', build: () => {
    const b = start('bakery-3'); const { check, mail } = rushFront(b); const e = b.add('email', 5, 1); const k = b.add('crm', 5, 2);
    return b.wire(mail, 'out', e, k).wire(check, 'yes', e, k);
  } },
  { mission: 'bakery-3', name: 'faster CRM', build: () => {
    const b = start('bakery-3'); const { check, mail } = rushFront(b); const e = b.add('email', 4, 1); const k = b.add('crm', 4, 2, { tier: 2 });
    return b.wire(mail, 'out', e, k).wire(check, 'yes', e, k);
  } },
  { mission: 'bakery-3', name: 'two CRMs, balanced', build: () => {
    const b = start('bakery-3'); const { check, mail } = rushFront(b); const e = b.add('email', 4, 1); const lb = b.add('balance', 4, 2, { cfg: { mode: 'short' } });
    const k = b.add('crm', 5, 2); const k2 = b.add('crm', 5, 3);
    return b.wire(mail, 'out', e, lb).wire(check, 'yes', e, lb).wire(lb, 'a', k).wire(lb, 'b', k2);
  } },
  { mission: 'gym-1', name: 'AI and review', build: () => {
    const b = start('gym-1'); const ai = b.add('classify', 2, 2); const r = b.add('review', 3, 3); const x = b.id('extract');
    return b.cut(b.id('gmail'), x).cut(b.id('whatsapp'), x).wire(b.id('gmail'), 'out', ai).wire(b.id('whatsapp'), 'out', ai).wire(ai, 'lead', x).wire(ai, 'unsure', r).wire(r, 'lead', x);
  } },
  { mission: 'gym-1', name: 'rules and review', build: () => {
    const b = start('gym-1'); const f = b.add('filter', 2, 2); const r = b.add('review', 3, 3); const x = b.id('extract');
    return b.cut(b.id('gmail'), x).cut(b.id('whatsapp'), x).wire(b.id('gmail'), 'out', f).wire(b.id('whatsapp'), 'out', f).wire(f, 'clear', x).wire(f, 'maybe', r).wire(r, 'lead', x);
  } },
  { mission: 'gym-2', name: 'priority lane', build: () => {
    const b = start('gym-2'); const p = b.add('priority', 1, 2); const ai = b.add('classify', 2, 2);
    for (const t of ['gmail', 'whatsapp', 'telegram'] as const) b.wire(b.id(t), 'out', p);
    b.wire(p, 'out', ai); const { check } = supportFloor(b, ai); const al = b.add('alert', 4, 4); const e = b.add('email', 6, 0); const k = b.add('crm', 6, 2);
    return b.wire(ai, 'support', al).wire(check, 'yes', e, k);
  } },
  { mission: 'gym-2', name: 'keyword fast lane', build: () => {
    const b = start('gym-2'); const f = b.add('filter', 1, 2, { cfg: { words: COMPLAINTS, need: 'one' } }); const ai = b.add('classify', 2, 2);
    for (const t of ['gmail', 'whatsapp', 'telegram'] as const) b.wire(b.id(t), 'out', f);
    b.wire(f, 'clear', ai); const { check } = supportFloor(b, ai); const al = b.add('alert', 4, 4); const e = b.add('email', 6, 0); const k = b.add('crm', 6, 2);
    return b.wire(f, 'match', al).wire(ai, 'support', al).wire(check, 'yes', e, k);
  } },
  { mission: 'gym-3', name: 'retry engine', build: () => {
    const b = start('gym-3'); const { check, email } = resilient(b); const t = b.add('retry', 9, 1);
    return b.wire(check, 'yes', email).wire(email, 'failed', t);
  } },
  { mission: 'gym-3', name: 'rate limiter', build: () => {
    const b = start('gym-3'); const { check, email } = resilient(b); const bf = b.add('buffer', 6, 0); const l = b.add('limiter', 7, 0, { cfg: { perMin: 15 } });
    return b.wire(check, 'yes', bf).wire(bf, 'out', l).wire(l, 'out', email);
  } },
  { mission: 'gym-4', name: 'cut the wire, shield the door', build: () => {
    const b = start('gym-4'); const ai = b.id('classify'); const sh = b.add('dedup', 1, 2); const t = b.add('retry', 8, 0);
    b.cut(ai, b.id('check'));
    for (const c of ['gmail', 'whatsapp', 'form'] as const) b.cut(b.id(c), ai).wire(b.id(c), 'out', sh);
    return b.wire(sh, 'first', ai).wire(b.id('email'), 'failed', t);
  } },
  { mission: 'gym-4', name: 'shield each action', build: () => {
    const b = start('gym-4'); const ai = b.id('classify'); const c = b.id('check'); const e = b.id('email'); const k = b.id('crm'); const al = b.id('alert');
    const s1 = b.add('dedup', 6, 2); const s2 = b.add('dedup', 3, 4); const t = b.add('retry', 8, 0);
    b.cut(c, e).cut(c, k).cut(ai, al).wire(c, 'yes', s1).wire(s1, 'first', e, k).wire(ai, 'support', s2).wire(s2, 'first', al);
    return b.wire(e, 'failed', t);
  } },
];

/** Obvious first attempts that must NOT pass the shift, one or more per contract. */
export const NAIVE: readonly Solution[] = [
  { mission: 'bakery-1', name: 'nothing wired', build: () => start('bakery-1') },
  { mission: 'bakery-1', name: 'copies instead of sharing', build: () => { const b = start('bakery-1'); return b.wire(b.id('gmail'), 'out', b.add('email', 2, 0), b.add('email', 2, 2)); } },
  { mission: 'bakery-2', name: 'send blindly', build: () => { const b = start('bakery-2'); return b.wire(b.id('whatsapp'), 'out', b.add('email', 2, 1)); } },
  { mission: 'bakery-2', name: 'never ask', build: () => {
    const b = start('bakery-2'); const x = b.add('extract', 1, 1); const c = b.add('check', 2, 1); const e = b.add('email', 3, 0);
    return b.wire(b.id('whatsapp'), 'out', x).wire(x, 'out', c).wire(c, 'yes', e);
  } },
  { mission: 'bakery-3', name: 'Telegram forgotten', build: () => {
    const b = start('bakery-3'); const { check, mail } = rushFront(b); const e = b.add('email', 5, 1); const k = b.add('crm', 5, 2, { tier: 2 });
    return b.cut(b.id('telegram'), b.id('extract')).wire(mail, 'out', e, k).wire(check, 'yes', e, k);
  } },
  { mission: 'gym-1', name: 'as delivered', build: () => start('gym-1') },
  { mission: 'gym-1', name: 'blacklist only', build: () => {
    const b = start('gym-1'); const f = b.add('blacklist', 2, 2); const x = b.id('extract');
    return b.cut(b.id('gmail'), x).cut(b.id('whatsapp'), x).wire(b.id('gmail'), 'out', f).wire(b.id('whatsapp'), 'out', f).wire(f, 'clear', x);
  } },
  { mission: 'gym-2', name: 'one line for all', build: () => {
    const b = start('gym-2'); const ai = b.add('classify', 2, 2);
    for (const t of ['gmail', 'whatsapp', 'telegram'] as const) b.wire(b.id(t), 'out', ai);
    const { check } = supportFloor(b, ai); const al = b.add('alert', 4, 4); const e = b.add('email', 6, 0); const k = b.add('crm', 6, 2);
    return b.wire(ai, 'support', al).wire(check, 'yes', e, k);
  } },
  { mission: 'gym-3', name: 'refused emails dropped', build: () => { const b = start('gym-3'); const { check, email } = resilient(b); return b.wire(check, 'yes', email); } },
  { mission: 'gym-3', name: 'asks everyone twice', build: () => {
    const b = start('gym-3'); const { check, email } = resilient(b); const t = b.add('retry', 9, 1);
    return b.cut(b.id('memory'), b.id('reply')).cut(check, b.id('memory')).drop(b.id('memory')).wire(check, 'no', b.id('reply')).wire(check, 'yes', email).wire(email, 'failed', t);
  } },
  { mission: 'gym-4', name: 'as delivered', build: () => start('gym-4') },
  { mission: 'gym-4', name: 'only the wire', build: () => { const b = start('gym-4'); return b.cut(b.id('classify'), b.id('check')).wire(b.id('email'), 'failed', b.add('retry', 8, 0)); } },
  { mission: 'gym-4', name: 'shield by person', build: () => {
    const b = start('gym-4'); const ai = b.id('classify'); const sh = b.add('dedup', 1, 2, { cfg: { scope: 'person' } });
    b.cut(ai, b.id('check'));
    for (const c of ['gmail', 'whatsapp', 'form'] as const) b.cut(b.id(c), ai).wire(b.id(c), 'out', sh);
    return b.wire(sh, 'first', ai).wire(b.id('email'), 'failed', b.add('retry', 8, 0));
  } },
];
