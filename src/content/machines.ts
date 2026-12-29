import type { Channel, Config, Effect, MachineType, PortId } from '../core/types';
import { COMPLAINT_WORDS, FILTER_WORDS, KNOWN_SENDERS, SPAM_WORDS } from './words';

export type Family = 'source' | 'process' | 'route' | 'action' | 'reliability';

/** One setting in the inspector. The save validator reads the same rows. */
export type Field =
  | { readonly key: string; readonly label: string; readonly help: string; readonly kind: 'range'; readonly min: number; readonly max: number; readonly step: number; readonly unit: string; readonly def: number }
  | { readonly key: string; readonly label: string; readonly help: string; readonly kind: 'choice'; readonly options: readonly (readonly [string, string])[]; readonly def: string }
  | { readonly key: string; readonly label: string; readonly help: string; readonly kind: 'chips'; readonly options: readonly string[]; readonly def: readonly string[] };

export type MachineDef = {
  readonly type: MachineType;
  readonly name: string;
  readonly family: Family;
  /** Short role for the tray card. */
  readonly role: string;
  readonly about: string;
  /** What this is in real automation software. */
  readonly real: string;
  readonly ports: readonly PortId[];
  readonly serviceMs: number;
  readonly workers: number;
  readonly queue: number;
  readonly price: number;
  /** Credits per completed job: a score input, never a wallet charge. */
  readonly opCost: number;
  readonly tiers: number;
  readonly effect?: Effect;
  readonly fields: readonly Field[];
};

const source = (type: Channel, name: string, about: string): MachineDef => ({
  type, name, about, family: 'source', role: 'Messages arrive', real: 'Trigger (webhook)', ports: ['out'],
  serviceMs: 150, workers: 1, queue: 30, price: 0, opCost: 0, tiers: 1, fields: [],
});

const range = (key: string, label: string, help: string, min: number, max: number, step: number, unit: string, def: number): Field =>
  ({ key, label, help, kind: 'range', min, max, step, unit, def });

/** The machine table. Every number the simulation uses about a machine is in its row. */
export const MACHINES: readonly MachineDef[] = [
  source('gmail', 'Gmail', 'New emails land here. Each one carries the sender\'s address.'),
  source('whatsapp', 'WhatsApp', 'WhatsApp messages land here. Text only: no email address unless they typed one.'),
  source('telegram', 'Telegram', 'Telegram messages land here. Text only: no email address unless they typed one.'),
  source('form', 'Web Form', 'Sign-ups from the website. The form always asks for an email address.'),
  {
    type: 'extract', name: 'Find Email', family: 'process', role: 'Reads an address', real: 'Extract with a pattern (regex)',
    about: 'Looks for an email address in the text and attaches it. Keeps an address it already has.',
    ports: ['out'], serviceMs: 500, workers: 1, queue: 8, price: 80, opCost: 1, tiers: 2, fields: [],
  },
  {
    type: 'classify', name: 'AI Sorter', family: 'process', role: 'Sorts by meaning', real: 'AI text classifier',
    about: 'Reads each message and labels it. Slow and costly, and it says so when it is not sure.',
    ports: ['lead', 'support', 'spam', 'unsure'], serviceMs: 2000, workers: 1, queue: 1, price: 250, opCost: 4, tiers: 3,
    fields: [range('threshold', 'Confidence needed', 'Below this, a message leaves by "unsure". Lower means more guesses.', 30, 90, 5, '%', 60)],
  },
  {
    type: 'filter', name: 'Keyword Filter', family: 'process', role: 'Matches words', real: 'Rule-based filter',
    about: 'Counts your chosen words in the text. Two or more is a match, one is a maybe, none is clear.',
    ports: ['match', 'maybe', 'clear'], serviceMs: 200, workers: 1, queue: 8, price: 50, opCost: 1, tiers: 1,
    fields: [
      { key: 'words', label: 'Words to look for', help: 'It knows only these words, not what the message means.', kind: 'chips', options: FILTER_WORDS, def: SPAM_WORDS },
      { key: 'need', label: 'A match needs', help: 'One word is stricter, and skips the "maybe" exit.', kind: 'choice', options: [['two', 'Two words'], ['one', 'One word']], def: 'two' },
    ],
  },
  {
    type: 'blacklist', name: 'Blacklist', family: 'process', role: 'Blocks known senders', real: 'Block list',
    about: 'Stops senders on the list. Very fast, but it cannot recognise anyone new.',
    ports: ['clear', 'blocked'], serviceMs: 100, workers: 1, queue: 8, price: 40, opCost: 1, tiers: 1,
    fields: [{ key: 'senders', label: 'Blocked senders', help: 'Anyone not listed here gets through.', kind: 'chips', options: KNOWN_SENDERS, def: KNOWN_SENDERS }],
  },
  {
    type: 'review', name: 'Review Desk', family: 'process', role: 'A person decides', real: 'Human in the loop',
    about: 'A person reads the message and decides. Always right, and very slow.',
    ports: ['lead', 'support', 'spam'], serviceMs: 5000, workers: 1, queue: 6, price: 150, opCost: 6, tiers: 2, fields: [],
  },
  {
    type: 'check', name: 'Has Email?', family: 'route', role: 'Yes or no', real: 'IF condition',
    about: 'Sends messages with an address out of "yes" and the rest out of "no".',
    ports: ['yes', 'no'], serviceMs: 200, workers: 1, queue: 8, price: 50, opCost: 1, tiers: 1, fields: [],
  },
  {
    type: 'balance', name: 'Load Balancer', family: 'route', role: 'Shares the work', real: 'Load balancer',
    about: 'Sends each message to just one of its exits, so two machines can split the work.',
    ports: ['a', 'b', 'c'], serviceMs: 50, workers: 1, queue: 4, price: 60, opCost: 0, tiers: 1,
    fields: [{ key: 'mode', label: 'Choose by', help: 'Shortest queue copes better with uneven work.', kind: 'choice', options: [['robin', 'Taking turns'], ['short', 'Shortest queue']], def: 'robin' }],
  },
  {
    type: 'priority', name: 'Priority Lane', family: 'route', role: 'Urgent goes first', real: 'Priority queue',
    about: 'Holds a line and lets urgent messages overtake. Ordinary ones gain rank as they wait.',
    ports: ['out'], serviceMs: 50, workers: 1, queue: 20, price: 70, opCost: 0, tiers: 1,
    fields: [
      { key: 'first', label: 'Goes first', help: 'Judged by its label, or by complaint words if it has none.', kind: 'choice', options: [['support', 'Support'], ['lead', 'Leads']], def: 'support' },
      range('aging', 'Patience', 'After this long, an ordinary message counts as urgent too.', 5, 60, 5, 's', 20),
    ],
  },
  {
    type: 'email', name: 'Send Email', family: 'action', role: 'Sends the welcome', real: 'Email action',
    about: 'Sends the welcome email. Without an address, or while the service is down, it leaves by "failed".',
    ports: ['ok', 'failed'], serviceMs: 1000, workers: 1, queue: 6, price: 100, opCost: 2, tiers: 3, effect: 'email', fields: [],
  },
  {
    type: 'crm', name: 'Save to CRM', family: 'action', role: 'Files the contact', real: 'CRM: create or update',
    about: 'Files the person in the customer list. It needs an email address.',
    ports: ['ok', 'failed'], serviceMs: 1500, workers: 1, queue: 6, price: 120, opCost: 2, tiers: 3, effect: 'crm',
    fields: [{ key: 'mode', label: 'If the same event comes again', help: 'Checking first is a little slower.', kind: 'choice', options: [['create', 'Save again'], ['upsert', 'Check first']], def: 'create' }],
  },
  {
    type: 'alert', name: 'Alert Team', family: 'action', role: 'Calls a person', real: 'Team chat message',
    about: 'Posts the message to the team so a person picks it up.',
    ports: ['ok'], serviceMs: 800, workers: 1, queue: 6, price: 80, opCost: 1, tiers: 2, effect: 'alert', fields: [],
  },
  {
    type: 'reply', name: 'Auto-Reply', family: 'action', role: 'Asks for an address', real: 'Reply on the same channel',
    about: 'Answers on the same app: "Thanks! What is your email?" Most people write back.',
    ports: ['ok'], serviceMs: 800, workers: 1, queue: 6, price: 80, opCost: 1, tiers: 2, effect: 'reply', fields: [],
  },
  {
    type: 'buffer', name: 'Buffer', family: 'reliability', role: 'Holds a queue', real: 'Message queue',
    about: 'A waiting room for bursts. It buys time. It does not make anything faster.',
    ports: ['out'], serviceMs: 50, workers: 1, queue: 20, price: 40, opCost: 0, tiers: 1,
    fields: [range('size', 'Places', 'How many messages can wait here.', 10, 40, 10, '', 20)],
  },
  {
    type: 'dedup', name: 'Duplicate Shield', family: 'reliability', role: 'Drops repeats', real: 'Idempotency check',
    about: 'Remembers what has passed. The first copy leaves by "first", any repeat by "again".',
    ports: ['first', 'again'], serviceMs: 100, workers: 1, queue: 8, price: 70, opCost: 1, tiers: 1,
    fields: [
      { key: 'scope', label: 'A repeat means', help: 'Too wide a rule also drops real, separate requests.', kind: 'choice', options: [['event', 'Same event'], ['person', 'Same person']], def: 'event' },
      range('ttl', 'Remembers for', 'Older entries are forgotten.', 5, 60, 5, 's', 30),
    ],
  },
  {
    type: 'retry', name: 'Retry Engine', family: 'reliability', role: 'Tries again later', real: 'Retry with backoff',
    about: 'Wire a "failed" exit into it. It waits, tries that action again, and waits longer each time.',
    ports: ['ok', 'dead'], serviceMs: 1000, workers: 12, queue: 12, price: 80, opCost: 1, tiers: 1,
    fields: [
      range('wait', 'First wait', 'Doubles after every attempt.', 1, 5, 1, 's', 2),
      range('tries', 'Attempts', 'Then it gives up and uses the "dead" exit.', 1, 6, 1, '', 5),
    ],
  },
  {
    type: 'limiter', name: 'Rate Limiter', family: 'reliability', role: 'Slows the flow', real: 'Rate limit',
    about: 'Lets messages through at a steady pace, so a limited service is never overrun.',
    ports: ['out'], serviceMs: 50, workers: 1, queue: 16, price: 50, opCost: 0, tiers: 1,
    fields: [range('perMin', 'Pace', 'Messages released per minute.', 10, 120, 5, '/min', 30)],
  },
  {
    type: 'memory', name: 'Memory', family: 'reliability', role: 'Knows who wrote before', real: 'Conversation state',
    about: 'Remembers each conversation. New people leave by "first", people it has met by "again".',
    ports: ['first', 'again'], serviceMs: 150, workers: 1, queue: 8, price: 90, opCost: 1, tiers: 1,
    fields: [range('ttl', 'Remembers for', 'After this, a person counts as new again.', 10, 120, 10, 's', 60)],
  },
];

const BY_TYPE = new Map<MachineType, MachineDef>(MACHINES.map((m) => [m.type, m]));

export function def(type: MachineType): MachineDef {
  const d = BY_TYPE.get(type);
  if (!d) throw new Error('unknown machine ' + type);
  return d;
}

export const isSource = (type: MachineType): type is Channel => def(type).family === 'source';

/** Tier table: speed, price and running cost against tier I. */
export const TIERS = [
  { name: 'I', speed: 1, price: 0, op: 1 },
  { name: 'II', speed: 2, price: 1, op: 1.5 },
  { name: 'III', speed: 4, price: 2.2, op: 2 },
] as const;

/** Floor sizes a contract can grow through, and what each step costs. */
export const FLOOR_SIZES: readonly (readonly [number, number])[] = [[6, 4], [8, 5], [10, 6], [10, 8]];
export const FLOOR_PRICE = 30;

export const PORT_NAME: Record<PortId, string> = {
  out: 'out', yes: 'yes', no: 'no', match: 'match', maybe: 'maybe', clear: 'clear', blocked: 'blocked',
  lead: 'lead', support: 'support', spam: 'spam', unsure: 'unsure', ok: 'done', failed: 'failed',
  a: 'A', b: 'B', c: 'C', first: 'first', again: 'again', dead: 'gave up',
};

export const FAMILY_NAME: Record<Family, string> = {
  source: 'Sources', process: 'Processing', route: 'Routing', action: 'Actions', reliability: 'Reliability',
};

/** A fresh set of settings for a new machine. */
export function defaultConfig(type: MachineType): Config {
  const cfg: Config = {};
  for (const f of def(type).fields) cfg[f.key] = f.kind === 'chips' ? [...f.def] : f.def;
  return cfg;
}

/** Forces any settings object into the shape the machine's fields allow. */
export function cleanConfig(type: MachineType, raw: Config): Config {
  const cfg = defaultConfig(type);
  for (const f of def(type).fields) {
    const v = raw[f.key];
    if (f.kind === 'range' && typeof v === 'number' && Number.isFinite(v)) {
      cfg[f.key] = Math.min(f.max, Math.max(f.min, Math.round((v - f.min) / f.step) * f.step + f.min));
    } else if (f.kind === 'choice' && typeof v === 'string' && f.options.some(([o]) => o === v)) {
      cfg[f.key] = v;
    } else if (f.kind === 'chips' && Array.isArray(v)) {
      cfg[f.key] = f.options.filter((o) => v.includes(o));
    }
  }
  return cfg;
}

export const cfgNum = (c: Config, key: string, fallback: number): number => {
  const v = c[key];
  return typeof v === 'number' ? v : fallback;
};
export const cfgStr = (c: Config, key: string): string => {
  const v = c[key];
  return typeof v === 'string' ? v : '';
};
export const cfgList = (c: Config, key: string): readonly string[] => {
  const v = c[key];
  return Array.isArray(v) ? v : [];
};

export { COMPLAINT_WORDS };
