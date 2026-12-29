import { ANSWER, CHAT_ONLY, INTENT, LINES, NAMES, NUDGE, SPAM, TYPED, VAGUE_SPAM } from '../content/messages';
import type { Kind, Trade } from '../content/messages';
import { Rng } from './rng';
import type { CaseDef, Channel, Demand, Effect, Msg, Need, Scenario, ServiceEvent } from './types';

/** What the client wants done, and how quickly a customer expects each thing. */
export type Policy = {
  readonly welcome: boolean;
  readonly crm: boolean;
  readonly ask: boolean;
  readonly alert: boolean;
  readonly within: Record<Effect, number>;
};
export type Wave = {
  readonly label: string;
  readonly ms: number;
  readonly perMin: number;
  readonly mix: Partial<Record<Kind, number>>;
  /** Overrides the contract's channels for this wave. */
  readonly channels?: Partial<Record<Channel, number>>;
};
export type TrafficPlan = {
  readonly trade: Trade;
  readonly seed: number;
  readonly channels: Partial<Record<Channel, number>>;
  readonly policy: Policy;
  readonly waves: readonly Wave[];
  readonly events: readonly ServiceEvent[];
  /** Time allowed after the last arrival before the shift ends. */
  readonly grace: number;
};

const LEAD_IN = 1500;

/** Smooth weighted turns: over any stretch, each option comes up in proportion to its weight. */
class Dealer<K extends string> {
  private readonly credit = new Map<K, number>();

  next(weights: Partial<Record<K, number>>, allowed: (k: K) => boolean = () => true): K | null {
    const keys = (Object.keys(weights) as K[]).filter((k) => (weights[k] ?? 0) > 0 && allowed(k));
    let total = 0;
    let best: K | null = null;
    for (const k of keys) {
      const w = weights[k] ?? 0;
      total += w;
      this.credit.set(k, (this.credit.get(k) ?? 0) + w);
      if (best === null || (this.credit.get(k) ?? 0) > (this.credit.get(best) ?? 0)) best = k;
    }
    if (best !== null) this.credit.set(best, (this.credit.get(best) ?? 0) - total);
    return best;
  }
}

/** Builds customers one at a time: their messages, and what must happen for each. */
class Desk {
  readonly msgs: Msg[] = [];
  readonly cases: CaseDef[] = [];
  private spam = 0;
  private line = 0;

  constructor(private readonly plan: Pick<TrafficPlan, 'trade' | 'policy'>, private readonly rng: Rng) {
    this.line = rng.int(8);
  }

  private push(m: Omit<Msg, 'id' | 'delay'> & { delay?: number }): number {
    const id = this.msgs.length;
    this.msgs.push({ ...m, id, delay: m.delay ?? 0 });
    return id;
  }

  customer(kind: Kind, channel: Channel, at: number): void {
    if (INTENT[kind] === 'spam') this.junk(kind, channel, at);
    else if (INTENT[kind] === 'support') this.member(kind, channel, at);
    else this.lead(kind, channel, at, null);
  }

  private junk(kind: Kind, channel: Channel, at: number): void {
    const list = kind === 'vagueSpam' ? VAGUE_SPAM : SPAM;
    const s = list[this.spam++ % list.length];
    const root = this.cases.length;
    const own = channel === 'gmail' || channel === 'form';
    const msg = this.push({
      root, event: 'ev-' + root, corr: 'p-' + s.from, channel, name: 'Unknown sender', from: s.from,
      text: own ? s.text : `${s.text} ${s.from}`, sender: own ? s.from : null, typed: own ? null : s.from, intent: 'spam', at,
    });
    this.cases.push({ root, name: 'Unknown sender', channel, intent: 'spam', needs: [], msgs: [msg] });
  }

  private person(root: number): { name: string; email: string } {
    const name = NAMES[(root * 5 + 3) % NAMES.length];
    return { name, email: `${name.toLowerCase()}${10 + root}@mail.com` };
  }

  private member(kind: Kind, channel: Channel, at: number): void {
    const root = this.cases.length;
    const { name, email } = this.person(root);
    const own = channel === 'gmail' || channel === 'form';
    const lines = LINES[this.plan.trade].support;
    const base = {
      root, event: 'ev-' + root, corr: 'p-' + email, channel, name, from: own ? email : name, text: lines[this.line++ % lines.length],
      sender: own ? email : null, typed: null, intent: 'support' as const,
    };
    const msgs = [this.push({ ...base, at })];
    if (kind === 'dupSupport') msgs.push(this.push({ ...base, at: at + 1200 }));
    const { policy } = this.plan;
    const needs: Need[] = policy.alert ? [{ effect: 'alert', within: policy.within.alert, msg: msgs[0] }] : [];
    this.cases.push({ root, name, channel, intent: 'support', needs, msgs });
  }

  private lead(kind: Kind, channel: Channel, at: number, twinOf: { name: string; email: string } | null): void {
    const root = this.cases.length;
    const who = twinOf ?? this.person(root);
    const own = channel === 'gmail' || channel === 'form';
    const known = !CHAT_ONLY.includes(kind);
    const lines = kind === 'vagueLead' ? LINES[this.plan.trade].vague : LINES[this.plan.trade].lead;
    const said = twinOf ? LINES[this.plan.trade].second : lines[this.line++ % lines.length];
    const base = {
      root, event: 'ev-' + root, corr: 'p-' + who.email, channel, name: who.name, from: own ? who.email : who.name,
      text: said + (known && !own ? TYPED.replace('{email}', who.email) : ''),
      sender: own ? who.email : null, typed: known && !own ? who.email : null, intent: 'lead' as const,
    };
    const msgs = [this.push({ ...base, at })];
    if (kind === 'dup') msgs.push(this.push({ ...base, at: at + 1200 }));
    if (kind === 'nudge') msgs.push(this.push({ ...base, event: `ev-${root}b`, text: NUDGE, at: at + 3500 }));
    let from = msgs[0];
    if (kind === 'ask' || kind === 'nudge') {
      from = this.push({
        ...base, event: `ev-${root}c`, text: ANSWER.replace('{email}', who.email), typed: who.email, at: null, delay: 4000 + this.rng.int(3000),
      });
      msgs.push(from);
    }
    this.cases.push({ root, name: who.name, channel, intent: 'lead', needs: this.leadNeeds(known, kind, msgs[0], from), msgs });
    if (kind === 'twin') this.lead('lead', channel, at + 2600, who);
  }

  private leadNeeds(known: boolean, kind: Kind, first: number, from: number): Need[] {
    const { policy } = this.plan;
    const needs: Need[] = [];
    if (!known && policy.ask) needs.push({ effect: 'reply', within: policy.within.reply, msg: first });
    if (!known && (!policy.ask || kind === 'silent')) return needs;
    if (policy.welcome) needs.push({ effect: 'email', within: policy.within.email, msg: from });
    if (policy.crm) needs.push({ effect: 'crm', within: policy.within.crm, msg: from });
    return needs;
  }
}

function finish(desk: Desk, plan: TrafficPlan, demand: Demand[], end: number): Scenario {
  return { seed: plan.seed, msgs: desk.msgs, cases: desk.cases, events: plan.events, demand, hardStop: end + plan.grace };
}

/** The whole shift: every customer of every wave, decided by the seed before it starts. */
export function buildShift(plan: TrafficPlan): Scenario {
  const rng = new Rng(plan.seed);
  const desk = new Desk(plan, rng);
  const kinds = new Dealer<Kind>();
  const channels = new Dealer<Channel>();
  let start = LEAD_IN;
  for (const w of plan.waves) {
    const n = Math.max(0, Math.round((w.ms * w.perMin) / 60000));
    const gap = w.ms / Math.max(1, n);
    const drawn = rng.shuffle(Array.from({ length: n }, () => kinds.next(w.mix)));
    drawn.forEach((kind, i) => {
      if (!kind) return;
      const chat = CHAT_ONLY.includes(kind);
      const ch = channels.next(w.channels ?? plan.channels, (c) => !chat || c === 'whatsapp' || c === 'telegram');
      if (ch) desk.customer(kind, ch, Math.round((start + i * gap + rng.next() * gap * 0.6) / 50) * 50);
    });
    start += w.ms;
  }
  return finish(desk, plan, plan.waves.map((w) => ({ label: w.label, ms: w.ms, perMin: w.perMin })), start);
}

/** A short, fixed list of labelled customers: the fast check before opening for real. */
export function buildSample(plan: TrafficPlan, list: readonly (readonly [Kind, Channel])[], gap = 900): Scenario {
  const desk = new Desk(plan, new Rng(plan.seed ^ 0x5eed));
  list.forEach(([kind, ch], i) => desk.customer(kind, ch, 300 + i * gap));
  const ms = 300 + list.length * gap;
  return finish(desk, { ...plan, events: [], grace: 45000 }, [{ label: 'Test batch', ms, perMin: 60000 / gap }], ms);
}
