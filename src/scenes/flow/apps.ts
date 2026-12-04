import { P } from '../../art/palette';
import type { Channel, Intent, Msg } from './messages';

export type AppId =
  | 'mail' | 'chat' | 'messenger' | 'form'
  | 'findEmail' | 'hasEmail' | 'aiSort' | 'sendEmail' | 'crm' | 'alert' | 'reply';

/** Where a node can send a message next. Most nodes have one exit; deciders have more. */
export type PortId = 'out' | 'yes' | 'no' | 'lead' | 'support' | 'spam';

/** Something that happened in the real world because of the workflow. */
export type Effect = 'email' | 'crm' | 'team' | 'reply';

/** What travels on the wires: one copy of a message plus what the workflow learned. */
export type Packet = { email: string | null; intent: Intent | null };

export type Step = {
  /** The exit the packet leaves by, or null when it stops here. */
  port: PortId | null;
  effect: Effect | null;
  /** What the node prints above itself. */
  note: string;
  /** A real automation error: the copy dies here and the message fails. */
  error: boolean;
};

export type AppDef = {
  readonly id: AppId;
  readonly label: string;
  /** One line, shown on the palette button: what this does, in plain words. */
  readonly does: string;
  /** The real-world name an automation engineer would use. */
  readonly real: string;
  readonly kind: 'trigger' | 'step' | 'action';
  readonly outs: readonly PortId[];
  /** Ticks a packet spends inside the node. */
  readonly hold: number;
  colour(): string;
  run(p: Packet, m: Msg): Step;
};

const step = (port: PortId | null, note: string, effect: Effect | null = null): Step =>
  ({ port, effect, note, error: false });
const fail = (note: string): Step => ({ port: null, effect: null, note, error: true });

export const CHANNEL_LABEL: Record<Channel, string> = {
  mail: 'Gmail', chat: 'WhatsApp', messenger: 'Telegram', form: 'Web form',
};

const trigger = (id: Channel, colour: () => string, does: string): AppDef => ({
  id, label: CHANNEL_LABEL[id], does, real: 'Trigger', kind: 'trigger', outs: ['out'], hold: 8, colour,
  run: (p, m) => {
    p.email = m.sender;
    return step('out', `New message from ${m.name}`);
  },
});

export const PORT_LABEL: Record<PortId, string> = {
  out: '', yes: 'yes', no: 'no', lead: 'lead', support: 'support', spam: 'spam',
};

export const PORT_COLOUR: Record<PortId, () => string> = {
  out: () => P.cyan, yes: () => P.green, no: () => P.red,
  lead: () => P.green, support: () => P.blue, spam: () => P.grey,
};

/** The node table. A new node is a row here plus an icon in blender/build_assets.py. */
export const APP_LIST: readonly AppDef[] = [
  trigger('mail', () => P.red, "New emails land here, each with the sender's address."),
  trigger('chat', () => P.green, 'WhatsApp messages land here. Text only, no email address.'),
  trigger('messenger', () => P.cyan, 'Telegram messages land here. Text only, no email address.'),
  trigger('form', () => P.violet, 'Sign-ups from the website form, with an email field.'),
  {
    id: 'findEmail', label: 'Find Email', real: 'Extract (regex)', kind: 'step', outs: ['out'], hold: 10,
    does: 'Pulls an email address out of the message text.', colour: () => P.amber,
    run: (p, m) => {
      p.email = m.textEmail ?? p.email;
      return step('out', m.textEmail ? `@ found ${m.textEmail}` : p.email ? `@ sender ${p.email}` : 'no email in the text');
    },
  },
  {
    id: 'hasEmail', label: 'Has Email?', real: 'IF condition', kind: 'step', outs: ['yes', 'no'], hold: 8,
    does: 'Sends messages with an address out of "yes", the rest out of "no".', colour: () => P.cyan,
    run: (p) => (p.email ? step('yes', 'yes: has an address') : step('no', 'no address')),
  },
  {
    id: 'aiSort', label: 'AI Sorter', real: 'AI text classifier', kind: 'step', outs: ['lead', 'support', 'spam'], hold: 14,
    does: 'Reads the message and sends it out as a lead, support or spam.', colour: () => P.pink,
    run: (p, m) => {
      p.intent = m.intent;
      return step(m.intent, `AI: this is ${m.intent === 'lead' ? 'a lead' : m.intent === 'support' ? 'support' : 'spam'}`);
    },
  },
  {
    id: 'sendEmail', label: 'Send Email', real: 'Email action', kind: 'action', outs: ['out'], hold: 10,
    does: 'Sends the welcome email. Fails if there is no address.', colour: () => P.blue,
    run: (p) => (p.email ? step('out', `✉ welcome email sent to ${p.email}`, 'email') : fail('✗ failed: no recipient address')),
  },
  {
    id: 'crm', label: 'Save to CRM', real: 'CRM: create contact', kind: 'action', outs: ['out'], hold: 10,
    does: 'Adds the person to the customer list. Needs an address.', colour: () => P.violet,
    run: (p) => (p.email ? step('out', `▤ contact saved: ${p.email}`, 'crm') : fail('✗ failed: a contact needs an email')),
  },
  {
    id: 'alert', label: 'Alert Team', real: 'Team chat message', kind: 'action', outs: ['out'], hold: 10,
    does: 'Posts the message in the team chat so a person picks it up.', colour: () => P.amber,
    run: () => step('out', '🔔 team alerted', 'team'),
  },
  {
    id: 'reply', label: 'Auto-Reply', real: 'Reply on channel', kind: 'action', outs: ['out'], hold: 10,
    does: 'Replies on the same app: "Thanks! What is your email?"', colour: () => P.green,
    run: (_p, m) => step('out', `↩ replied on ${CHANNEL_LABEL[m.channel]}`, 'reply'),
  },
];

const BY_ID = new Map<AppId, AppDef>(APP_LIST.map((a) => [a.id, a]));

export function app(id: AppId): AppDef {
  const a = BY_ID.get(id);
  if (!a) throw new Error('unknown app ' + id);
  return a;
}
