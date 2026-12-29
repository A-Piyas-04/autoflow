import type { Mission, Policy, Wave } from './missionTypes';

const wave = (label: string, seconds: number, perMin: number, mix: Wave['mix'], channels?: Wave['channels']): Wave =>
  ({ label, ms: seconds * 1000, perMin, mix, channels });
const s = (n: number): number => n * 1000;
const within = (email: number, crm: number, reply: number, alert = 10): Policy['within'] => ({ email: s(email), crm: s(crm), reply: s(reply), alert: s(alert) });

const FRONT = { lead: 5, ask: 2, silent: 1 };

export const BAKERY: readonly Mission[] = [
  {
    id: 'bakery-1', rev: 1, number: 1, client: 'crumb', style: 'Construction', title: 'Nobody answers the mail',
    incident: 'Cake orders pile up in Gmail. Nobody has a free hand.',
    brief: 'Mira bakes from four in the morning and never reaches her inbox. Customers wait, then order somewhere else.',
    quote: 'I can bake or I can type. Not both.',
    goals: ['Everyone who writes gets the welcome email, once.'],
    budget: 280, reward: 300, floor: 0, maxFloor: 0,
    tools: ['email', 'balance'], introduces: ['email', 'balance'],
    prebuilt: { machines: [{ type: 'gmail', x: 0, y: 1, fixed: true, base: 1 }], wires: [] },
    plan: {
      trade: 'bakery', seed: 11, channels: { gmail: 1 }, grace: s(40), events: [],
      policy: { welcome: true, crm: false, ask: false, alert: false, within: within(10, 10, 10) },
      waves: [wave('Quiet morning', 18, 20, { lead: 1 }), wave('Lunch rush', 10, 84, { lead: 1 })],
    },
    sample: [['lead', 'gmail'], ['lead', 'gmail'], ['lead', 'gmail'], ['lead', 'gmail']],
    targets: { p95: s(4), cost: 230, onTime: 50 },
    hints: [
      'Messages stop at Gmail. Nothing carries them any further.',
      'A wire takes whatever leaves one machine and hands it to the next.',
      'Place Send Email to the right of Gmail and connect Gmail to it. During the rush, a faster tier keeps the line short.',
    ],
    thanks: 'Somebody wrote back to say thank you. For an email!',
  },
  {
    id: 'bakery-2', rev: 1, number: 2, client: 'crumb', style: 'Expansion', title: 'Leads hiding in WhatsApp',
    incident: 'WhatsApp gives no email address, so every welcome bounces.',
    brief: 'Half of Mira\'s customers write on WhatsApp. Some type their address in the message. The others would share it, if anybody asked.',
    quote: 'They tell me everything except how to reach them.',
    goals: ['An address in the text: welcome them once.', 'No address: ask once, then welcome them when they answer.'],
    budget: 420, reward: 450, floor: 0, maxFloor: 1,
    tools: ['extract', 'check', 'email', 'reply', 'balance'], introduces: ['extract', 'check', 'reply'],
    prebuilt: { machines: [{ type: 'whatsapp', x: 0, y: 1, fixed: true, base: 1 }], wires: [] },
    plan: {
      trade: 'bakery', seed: 23, channels: { whatsapp: 1 }, grace: s(45), events: [],
      policy: { welcome: true, crm: false, ask: true, alert: false, within: within(12, 12, 10) },
      waves: [wave('Quiet morning', 21, 20, { lead: 4, ask: 2, silent: 1 }), wave('Weekend orders', 16, 75, { lead: 4, ask: 2, silent: 1 })],
    },
    sample: [['lead', 'whatsapp'], ['ask', 'whatsapp'], ['lead', 'whatsapp'], ['silent', 'whatsapp'], ['ask', 'whatsapp']],
    targets: { p95: s(4.5), cost: 400, onTime: 60 },
    hints: [
      'Send Email fails when it has nobody to send to. Look at what WhatsApp hands over.',
      'Read the address first, and decide what happens when there is none. Every "no" needs somewhere to go.',
      'Find Email, then Has Email?: "yes" to Send Email, "no" to Auto-Reply. The "failed" exit of Send Email can also do the checking.',
    ],
    thanks: 'I got eleven addresses while the sourdough was proving.',
  },
  {
    id: 'bakery-3', rev: 1, number: 3, client: 'crumb', style: 'Construction', title: 'The Morning Rush',
    incident: 'Three apps, three piles, and the rush starts at seven.',
    brief: 'Gmail, WhatsApp and Telegram all fill up before the shop opens. Mira copies names into the customer list at midnight. The rush comes in one big wave.',
    quote: 'By seven o\'clock I have three phones ringing and dough on all of them.',
    goals: ['An address: one welcome email and one CRM entry.', 'No address: ask once, then the same when they answer.', 'Clear the floor before the shift ends.'],
    budget: 700, reward: 900, floor: 1, maxFloor: 2,
    tools: ['extract', 'check', 'email', 'crm', 'reply', 'buffer', 'balance'], introduces: ['crm', 'buffer'],
    prebuilt: {
      machines: [
        { type: 'gmail', x: 0, y: 0, fixed: true, base: 1 }, { type: 'whatsapp', x: 0, y: 2, fixed: true, base: 1 }, { type: 'telegram', x: 0, y: 4, fixed: true, base: 1 },
      ], wires: [],
    },
    plan: {
      trade: 'bakery', seed: 37, channels: { gmail: 2, whatsapp: 2, telegram: 1 }, grace: s(45), events: [],
      policy: { welcome: true, crm: true, ask: true, alert: false, within: within(12, 15, 12) },
      waves: [
        wave('Before dawn', 10, 12, FRONT), wave('First orders', 10, 20, FRONT), wave('Shop opens', 12, 30, FRONT),
        wave('Morning rush', 18, 78, FRONT), wave('Still busy', 14, 60, FRONT), wave('Calming down', 12, 25, FRONT),
      ],
    },
    sample: [['lead', 'gmail'], ['lead', 'whatsapp'], ['ask', 'telegram'], ['lead', 'telegram'], ['silent', 'whatsapp'], ['ask', 'whatsapp']],
    targets: { p95: s(8), cost: 800, onTime: 70 },
    hints: [
      'Watch which machine grows a line when the rush comes. That one sets the pace for everything behind it.',
      'A buffer holds a line. Only more capacity shortens it: a second machine behind a Load Balancer, or a faster tier.',
      'Save to CRM handles 40 a minute and the rush brings 60. Upgrade it, or split its work between two. Gmail always knows the address, so it can skip the reading.',
    ],
    thanks: 'It is ten past eight and I am drinking coffee. Hot coffee!',
  },
];
