import type { AppId, Effect, PortId } from './apps';
import { reachable } from './messages';
import type { Channel, Msg, MsgKind } from './messages';

export type Prebuilt = {
  readonly nodes: readonly (readonly [AppId, number, number])[];
  /** [from node index, exit, to node index] */
  readonly wires: readonly (readonly [number, PortId, number])[];
};

export type Level = {
  readonly id: string;
  readonly client: string;
  /** Short client tag for the map: what kind of business it is. */
  readonly trade: string;
  readonly title: string;
  /** What is going wrong, with a number the player can feel. */
  readonly problem: string;
  readonly task: string;
  /** 'build' starts from bare triggers; 'fix' starts from a live workflow that misbehaves. */
  readonly type: 'build' | 'fix';
  readonly channels: readonly Channel[];
  readonly palette: Partial<Record<AppId, number>>;
  readonly mix: readonly MsgKind[];
  /** What must happen for each message. Anything else is a mistake. */
  expect(m: Msg): readonly Effect[];
  readonly prebuilt?: Prebuilt;
  /** A node that appears in the palette the first time the workflow errors. */
  readonly unlockOnError?: AppId;
  /** One line on the board until the player has wired something. */
  readonly hint: string;
  readonly seed: number;
};

const rep = (k: MsgKind, n: number): MsgKind[] => Array.from({ length: n }, () => k);

/** A real lead with an address gets the welcome email and a CRM contact. */
const funnel = (m: Msg): readonly Effect[] => (m.intent === 'lead' && reachable(m) ? ['email', 'crm'] : []);

const GYM_FUNNEL: Prebuilt = {
  nodes: [['mail', 0, 0], ['chat', 0, 2], ['findEmail', 2, 1], ['hasEmail', 3, 1], ['sendEmail', 4, 0], ['crm', 4, 2]],
  wires: [[0, 'out', 2], [1, 'out', 2], [2, 'out', 3], [3, 'yes', 4], [3, 'yes', 5]],
};

export const LEVELS: readonly Level[] = [
  {
    id: 'bakery-1', client: 'Crumb & Co.', trade: 'Bakery', title: 'Nobody answers the mail', type: 'build',
    problem: 'Cake orders arrive in Gmail. Nobody has time to reply, so customers give up and order elsewhere.',
    task: 'Send the welcome email to everyone who writes in Gmail.',
    channels: ['mail'], palette: { sendEmail: 1 }, mix: rep('lead', 6),
    expect: () => ['email'],
    hint: 'Drag from the Gmail node to Send Email to connect them, then press Run.',
    seed: 11,
  },
  {
    id: 'bakery-2', client: 'Crumb & Co.', trade: 'Bakery', title: 'Leads hiding in WhatsApp', type: 'build',
    problem: 'Customers also write on WhatsApp. Some type their email in the message, and nobody follows up.',
    task: 'When a WhatsApp message contains an email, send that person the welcome email.',
    channels: ['chat'], palette: { findEmail: 1, sendEmail: 1 }, mix: [...rep('lead', 4), ...rep('leadNoEmail', 3)],
    expect: (m) => (m.textEmail ? ['email'] : []),
    unlockOnError: 'hasEmail',
    hint: 'WhatsApp gives you no email address. If there is one, it is in the text.',
    seed: 23,
  },
  {
    id: 'bakery-3', client: 'Crumb & Co.', trade: 'Bakery', title: 'One funnel for everything', type: 'build',
    problem: 'Gmail, WhatsApp and Telegram are three separate piles. The owner copies addresses into the CRM by hand at midnight.',
    task: 'From all three apps, everyone with an address gets the welcome email and is saved to the CRM.',
    channels: ['mail', 'chat', 'messenger'], palette: { findEmail: 1, hasEmail: 1, sendEmail: 1, crm: 1 },
    mix: [...rep('lead', 6), ...rep('leadNoEmail', 3)], expect: funnel,
    hint: 'Several wires can go into one node, and one exit can feed two nodes.',
    seed: 37,
  },
  {
    id: 'gym-1', client: 'Pulse Gym', trade: 'Gym', title: 'The spam flood', type: 'fix',
    problem: 'Their workflow welcomes everyone. Spammers now get welcome emails and fill the CRM with junk.',
    task: 'Keep spam out. Real leads must still get the email and the CRM entry.',
    channels: ['mail', 'chat'], palette: { aiSort: 1 }, prebuilt: GYM_FUNNEL,
    mix: [...rep('lead', 4), ...rep('spam', 4), 'leadNoEmail'], expect: funnel,
    hint: 'Right-click a wire to cut it. Put the AI Sorter in front and use only its lead exit.',
    seed: 41,
  },
  {
    id: 'gym-2', client: 'Pulse Gym', trade: 'Gym', title: 'Complaints into the void', type: 'build',
    problem: 'Members write about broken lockers and double charges. The workflow ignores them, so the team never sees them.',
    task: 'Support messages go to the team. Leads with an address get the email and a CRM entry. Spam goes nowhere.',
    channels: ['mail', 'chat', 'messenger'],
    palette: { aiSort: 1, findEmail: 1, hasEmail: 1, sendEmail: 1, crm: 1, alert: 1 },
    mix: [...rep('lead', 3), ...rep('leadNoEmail', 2), ...rep('support', 3), ...rep('spam', 2)],
    expect: (m) => (m.intent === 'support' ? ['team'] : funnel(m)),
    hint: 'Each exit of the AI Sorter can lead somewhere different. An unwired exit just stops.',
    seed: 53,
  },
  {
    id: 'gym-3', client: 'Pulse Gym', trade: 'Gym', title: 'Silence loses leads', type: 'build',
    problem: 'Half the WhatsApp leads never leave an email, so they hear nothing back and buy elsewhere.',
    task: 'Leads without an email get an Auto-Reply asking for it. Everything else as before.',
    channels: ['mail', 'chat', 'messenger'],
    palette: { aiSort: 1, findEmail: 1, hasEmail: 1, sendEmail: 1, crm: 1, alert: 1, reply: 1 },
    mix: [...rep('lead', 3), ...rep('leadNoEmail', 4), ...rep('support', 2), ...rep('spam', 1)],
    expect: (m) => (m.intent === 'support' ? ['team'] : m.intent === 'lead' && !reachable(m) ? ['reply'] : funnel(m)),
    hint: 'Leads without an address come out of the "no" exit of Has Email?.',
    seed: 67,
  },
  {
    id: 'gym-4', client: 'Pulse Gym', trade: 'Gym', title: 'The double welcome', type: 'fix',
    problem: 'Members are complaining that they got the welcome email twice, and the CRM has duplicates. Nobody knows why.',
    task: 'Find the bug. Every lead gets exactly one email and one CRM entry.',
    channels: ['mail', 'chat'], palette: {},
    prebuilt: { nodes: GYM_FUNNEL.nodes, wires: [...GYM_FUNNEL.wires, [0, 'out', 3]] },
    mix: [...rep('lead', 5), ...rep('leadNoEmail', 2)], expect: funnel,
    hint: 'Watch which app causes the double, then follow its wires. Right-click a wire to cut it.',
    seed: 79,
  },
];
