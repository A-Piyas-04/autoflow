import { app } from './apps';
import { grade } from './grade';
import { FEED_MAX, nodeById } from './state';
import type { FlowRun, Item, Outcome } from './state';

export const TICK_MS = 50;
/** World units a message travels per tick along a wire. */
export const SPEED = 0.11;
const GAP_RUN = 34;
const GAP_INTRO = 24;
const MAX_HOPS = 24;
const POP_TICKS = 44;
export const FX_TICKS = 24;

export type SimEvents = {
  onEffect(kind: string): void;
  onError(): void;
  onResolve(o: Outcome): void;
};

const quiet: SimEvents = { onEffect: () => undefined, onError: () => undefined, onResolve: () => undefined };

/** One fixed step of traffic: spawn, travel, process, resolve. Pure state mutation. */
export function step(r: FlowRun, ev: SimEvents = quiet): void {
  r.tick++;
  spawn(r);
  for (const i of [...r.items]) advance(r, i, ev);
  r.items = r.items.filter((i) => i.hops >= 0);
  fade(r);
}

/**
 * A tick while the player builds: no traffic, but flashes, sparks and drops keep playing,
 * so placing a node or making a wire answers straight away.
 */
export function settle(r: FlowRun): void {
  r.tick++;
  fade(r);
}

function fade(r: FlowRun): void {
  for (const n of r.nodes) {
    if (n.flash > 0) n.flash--;
    if (n.fail > 0) n.fail--;
  }
  r.pops = r.pops.filter((p) => r.tick - p.at < POP_TICKS);
  r.fx = r.fx.filter((f) => r.tick - f.at < FX_TICKS);
}

export const allResolved = (r: FlowRun): boolean =>
  r.spawned >= r.plays && r.outcomes.every((o) => o.done);

function spawn(r: FlowRun): void {
  if (r.spawned >= r.plays || r.tick < r.nextSpawn) return;
  const msg = r.batch[r.spawned];
  r.spawned++;
  r.nextSpawn = r.tick + (r.phase === 'intro' ? GAP_INTRO : GAP_RUN);
  const o: Outcome = { msg, copies: 1, effects: [], error: null, done: false, ok: false, line: '' };
  r.outcomes.push(o);
  const trigger = r.nodes.find((n) => n.app === msg.channel);
  if (!trigger) {
    o.copies = 0;
    return;
  }
  r.items.push({
    id: r.ids++, msg: r.outcomes.length - 1, wire: -1, node: trigger.id, t: 0,
    hold: app(trigger.app).hold, hops: 0, packet: { email: null, intent: null },
  });
}

function advance(r: FlowRun, i: Item, ev: SimEvents): void {
  if (i.hops < 0) return;
  if (i.node >= 0) {
    if (--i.hold <= 0) process(r, i, ev);
    return;
  }
  const w = r.wires.find((x) => x.id === i.wire);
  if (!w) return drop(r, i, ev);
  i.t += SPEED / w.len;
  if (i.t < 1) return;
  const n = nodeById(r, w.to);
  if (!n) return drop(r, i, ev);
  i.node = n.id;
  i.wire = -1;
  i.t = 0;
  i.hold = app(n.app).hold;
}

function process(r: FlowRun, i: Item, ev: SimEvents): void {
  const n = nodeById(r, i.node);
  const o = r.outcomes[i.msg];
  if (!n) return drop(r, i, ev);
  const res = app(n.app).run(i.packet, o.msg);
  n.flash = 10;
  if (!r.busy.includes(n.id)) r.busy.push(n.id);
  r.pops.push({ node: n.id, text: res.note, tone: res.error ? 'bad' : res.effect ? 'ok' : 'info', at: r.tick });
  if (res.effect) {
    o.effects.push(res.effect);
    r.fx.push({ node: n.id, kind: res.effect, at: r.tick });
    ev.onEffect(res.effect);
  }
  if (res.error || ++i.hops > MAX_HOPS) {
    o.error = o.error ?? (res.error ? res.note : '✗ stuck in a loop');
    n.fail = 30;
    r.fx.push({ node: n.id, kind: 'error', at: r.tick });
    ev.onError();
    unlock(r);
    return drop(r, i, ev);
  }
  const outs = res.port === null ? [] : r.wires.filter((w) => w.from === n.id && w.port === res.port);
  if (outs.length === 0) {
    // A trigger with nothing behind it is the "before" picture: the message is ignored.
    if (app(n.app).kind === 'trigger') r.pops.push({ node: n.id, text: '✗ nothing connected, nobody answers', tone: 'bad', at: r.tick });
    return drop(r, i, ev);
  }
  o.copies += outs.length - 1;
  outs.forEach((w, k) => {
    const c = k === 0 ? i : { ...i, id: r.ids++, packet: { ...i.packet } };
    c.node = -1;
    c.wire = w.id;
    c.t = 0;
    if (k > 0) r.items.push(c);
  });
}

/** A copy ends here. When the last copy of a message ends, the message is graded. */
export function drop(r: FlowRun, i: Item, ev: SimEvents = quiet): void {
  if (i.hops < 0) return;
  i.hops = -1;
  const o = r.outcomes[i.msg];
  if (!o || o.done || --o.copies > 0) return;
  const g = grade(r.level, o.msg, o.effects, o.error);
  o.done = true;
  o.ok = g.ok;
  o.line = g.line;
  r.feed.unshift(o);
  if (r.feed.length > FEED_MAX) r.feed.length = FEED_MAX;
  ev.onResolve(o);
}

function unlock(r: FlowRun): void {
  const u = r.level.unlockOnError;
  if (!u || r.unlocked || r.phase !== 'run') return;
  r.unlocked = u;
  r.stock[u] = (r.stock[u] ?? 0) + 1;
  r.rev++;
}
