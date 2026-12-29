import { cfgList, cfgNum, cfgStr, def } from '../content/machines';
import { classify, countWords, looksUrgent } from './classify';
import type { Config, Effect, Fault, Job, MState, Machine, Msg, Packet, PortId } from './types';

/** What finishing one job led to. `wait` keeps the job in the machine for another try. */
export type Work = { port: PortId | null; note: string; bad?: boolean; wait?: number };

/** The parts of the simulation a machine may use while it works. */
export type Bench = {
  readonly now: number;
  random(): number;
  msg(p: Packet): Msg;
  /** Why the outside service refuses right now, or null when it accepts the call. */
  refusal(effect: Effect): string | null;
  record(effect: Effect, machine: number, p: Packet, to: string): void;
  filed(event: string): boolean;
};

const WELCOME_NEEDS = 'no email address';

/** Try an outside action. Permanent faults never heal; transient ones are worth a retry. */
function attempt(b: Bench, m: Machine, p: Packet, effect: Effect): Work {
  const msg = b.msg(p);
  const fail = (kind: Fault['kind'], why: string): Work => {
    p.err = { kind, action: effect, why };
    return { port: 'failed', note: why, bad: true };
  };
  if ((effect === 'email' || effect === 'crm') && !p.email) return fail('permanent', WELCOME_NEEDS);
  const no = b.refusal(effect);
  if (no) return fail('transient', no);
  p.err = null;
  if (effect === 'crm' && m.type === 'crm' && cfgStr(m.cfg, 'mode') === 'upsert' && b.filed(msg.event)) {
    return { port: 'ok', note: 'already on file, not saved twice' };
  }
  b.record(effect, m.id, p, p.email ?? msg.name);
  const said: Record<Effect, string> = {
    email: `welcomed ${p.email ?? ''}`, crm: `filed ${p.email ?? ''}`, alert: `team told about ${msg.name}`, reply: `asked ${msg.name} for an address`,
  };
  return { port: 'ok', note: said[effect] };
}

function retry(b: Bench, m: Machine, p: Packet, job: Job): Work {
  const err = p.err;
  if (!err) return { port: 'ok', note: 'nothing to retry' };
  if (err.kind === 'permanent') return { port: 'dead', note: `${err.why}: trying again cannot help`, bad: true };
  job.tries++;
  const w = attempt(b, m, p, err.action);
  if (!p.err) return { port: 'ok', note: `attempt ${job.tries} worked: ${w.note}` };
  if (job.tries >= cfgNum(m.cfg, 'tries', 5)) return { port: 'dead', note: `gave up after ${job.tries} attempts`, bad: true };
  return { port: null, note: `attempt ${job.tries} failed: ${w.note}`, wait: backoff(b, m, job.tries) };
}

const backoff = (b: Bench, m: Machine, tries: number): number =>
  Math.round((cfgNum(m.cfg, 'wait', 2) * 1000 * 2 ** tries + b.random() * 400) / 50) * 50;

function sort(b: Bench, m: Machine, p: Packet): Work {
  const c = classify(b.msg(p).text);
  p.conf = c.conf;
  const why = c.why.length ? ` from "${c.why.slice(0, 3).join('", "')}"` : '';
  if (c.conf < cfgNum(m.cfg, 'threshold', 60)) return { port: 'unsure', note: `only ${c.conf}% sure it is ${c.label}${why}` };
  p.label = c.label;
  return { port: c.label, note: `${c.label}, ${c.conf}% sure${why}` };
}

function filter(b: Bench, m: Machine, p: Packet): Work {
  const words = cfgList(m.cfg, 'words');
  const n = countWords(b.msg(p).text, words);
  const need = cfgStr(m.cfg, 'need') === 'one' ? 1 : 2;
  if (n >= need) return { port: 'match', note: `${n} listed word${n > 1 ? 's' : ''}` };
  return n > 0 ? { port: 'maybe', note: 'one listed word' } : { port: 'clear', note: 'no listed words' };
}

/** Look a key up in a machine's memory, forgetting anything older than its limit. */
function remembered(b: Bench, m: Machine, s: MState, key: string): boolean {
  const ttl = cfgNum(m.cfg, 'ttl', 30) * 1000;
  for (const [k, v] of Object.entries(s.mem)) if (b.now - v.at > ttl) delete s.mem[k];
  return Object.hasOwn(s.mem, key);
}

function shield(b: Bench, m: Machine, s: MState, p: Packet): Work {
  const msg = b.msg(p);
  const event = cfgStr(m.cfg, 'scope') !== 'person';
  const key = event ? msg.event : msg.corr;
  if (remembered(b, m, s, key)) return { port: 'again', note: event ? 'this event already passed' : 'this person already passed' };
  s.mem[key] = { at: b.now, email: null };
  return { port: 'first', note: 'first time seen' };
}

function memory(b: Bench, m: Machine, s: MState, p: Packet): Work {
  const msg = b.msg(p);
  const met = remembered(b, m, s, msg.corr);
  const old = met ? s.mem[msg.corr].email : null;
  p.email = p.email ?? old;
  s.mem[msg.corr] = { at: b.now, email: p.email };
  return met ? { port: 'again', note: `has met ${msg.name} before` } : { port: 'first', note: `new conversation with ${msg.name}` };
}

/** What happens when machine `m` finishes with packet `p`. */
export function finishJob(b: Bench, m: Machine, s: MState, job: Job): Work {
  const p = job.p;
  const msg = b.msg(p);
  switch (m.type) {
    case 'gmail': case 'whatsapp': case 'telegram': case 'form':
      p.email = msg.sender;
      return { port: 'out', note: `message from ${msg.name}` };
    case 'extract': {
      const had = p.email;
      p.email = msg.typed ?? p.email;
      return { port: 'out', note: msg.typed ? `found ${msg.typed}` : had ? `kept ${had}` : 'no address in the text' };
    }
    case 'check': return p.email ? { port: 'yes', note: 'has an address' } : { port: 'no', note: 'no address' };
    case 'classify': return sort(b, m, p);
    case 'filter': return filter(b, m, p);
    case 'blacklist': {
      const hit = cfgList(m.cfg, 'senders').some((d) => msg.from.endsWith(d));
      return hit ? { port: 'blocked', note: `${msg.from} is on the list` } : { port: 'clear', note: 'sender is not listed' };
    }
    case 'review':
      p.label = msg.intent;
      return { port: msg.intent, note: `a person read it: ${msg.intent}` };
    case 'email': case 'crm': case 'alert': case 'reply': return attempt(b, m, p, m.type);
    case 'retry': return retry(b, m, p, job);
    case 'dedup': return shield(b, m, s, p);
    case 'memory': return memory(b, m, s, p);
    case 'balance': return { port: 'a', note: 'passed on' };
    case 'buffer': case 'priority': case 'limiter': return { port: 'out', note: 'released' };
  }
}

/** How long a job takes to its first result. */
export function serviceTime(b: Bench, m: Machine, p: Packet, speed: number): number {
  const base = def(m.type).serviceMs / speed;
  if (m.type === 'crm' && cfgStr(m.cfg, 'mode') === 'upsert') return base * 1.3;
  if (m.type !== 'retry') return base;
  return p.err && p.err.kind === 'transient' ? backoff(b, m, 0) : 50;
}

/** Higher goes first. Waiting long enough makes anything urgent, so nobody starves. */
export function rank(cfg: Config, p: Packet, text: string, waited: number): number {
  const wanted = cfgStr(cfg, 'first');
  const urgent = p.label ? p.label === wanted : wanted === 'support' ? looksUrgent(text) : !looksUrgent(text);
  return urgent || waited > cfgNum(cfg, 'aging', 20) * 1000 ? 1 : 0;
}
