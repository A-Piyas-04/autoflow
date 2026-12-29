import type { Mission, Policy, Wave } from './missionTypes';

const wave = (label: string, seconds: number, perMin: number, mix: Wave['mix'], channels?: Wave['channels']): Wave =>
  ({ label, ms: seconds * 1000, perMin, mix, channels });
const s = (n: number): number => n * 1000;
const within = (email: number, crm: number, reply: number, alert = 10): Policy['within'] => ({ email: s(email), crm: s(crm), reply: s(reply), alert: s(alert) });

const FRONT = { lead: 5, ask: 2, silent: 1 };

export const BAKERY: readonly Mission[] = [
  {
    id: 'bakery-1', rev: 1, number: 1, client: 'crumb', style: 'Construction', title: 'Nobody answers the mail',
    incident: 'Cake orders. And nobody answers.',
    ask: 'I can bake or I can type. Not both!',
    goals: [{ icon: 'mail', text: 'Answer every email', count: ['email'] }],
    budget: 280, reward: 300, floor: 0, maxFloor: 0,
    tools: ['email', 'balance'], introduces: ['email'], later: ['balance'],
    prebuilt: { machines: [{ type: 'gmail', x: 0, y: 1, fixed: true, base: 1 }], wires: [] },
    plan: {
      trade: 'bakery', seed: 11, channels: { gmail: 1 }, grace: s(40), events: [],
      policy: { welcome: true, crm: false, ask: false, alert: false, within: within(10, 10, 10) },
      waves: [wave('Quiet morning', 18, 20, { lead: 1 }), wave('Lunch rush', 10, 84, { lead: 1 })],
    },
    sample: [['lead', 'gmail'], ['lead', 'gmail'], ['lead', 'gmail'], ['lead', 'gmail']],
    targets: { p95: s(4), cost: 230, onTime: 50 },
    hints: [
      'Letters stop at Gmail.',
      'A wire carries letters from one machine to the next.',
      'Put Send Email next to Gmail and connect them. Upgrade it for the rush.',
    ],
    thanks: 'Somebody wrote back to say thank you. For an email!',
  },
  {
    id: 'bakery-2', rev: 1, number: 2, client: 'crumb', style: 'Expansion', title: 'Leads hiding in WhatsApp',
    incident: 'WhatsApp gives no email address.',
    ask: 'They tell me everything, except how to reach them.',
    goals: [{ icon: 'mail', text: 'Welcome everyone once', count: ['email'] }, { icon: 'chat', text: 'No address? Ask once', count: ['reply'] }],
    budget: 420, reward: 450, floor: 0, maxFloor: 1,
    tools: ['extract', 'check', 'email', 'reply', 'balance'], introduces: ['extract', 'check', 'reply'], later: ['balance'],
    prebuilt: { machines: [{ type: 'whatsapp', x: 0, y: 1, fixed: true, base: 1 }], wires: [] },
    plan: {
      trade: 'bakery', seed: 23, channels: { whatsapp: 1 }, grace: s(45), events: [],
      policy: { welcome: true, crm: false, ask: true, alert: false, within: within(12, 12, 10) },
      waves: [wave('Quiet morning', 21, 20, { lead: 4, ask: 2, silent: 1 }), wave('Weekend orders', 16, 75, { lead: 4, ask: 2, silent: 1 })],
    },
    sample: [['lead', 'whatsapp'], ['ask', 'whatsapp'], ['lead', 'whatsapp'], ['silent', 'whatsapp'], ['ask', 'whatsapp']],
    targets: { p95: s(4.5), cost: 400, onTime: 60 },
    hints: [
      'Send Email needs an address. WhatsApp does not give one.',
      'Look for an address first. Then split: has one, or has none.',
      'Find Email, then Has Email?. "Yes" goes to Send Email, "no" to Auto-Reply.',
    ],
    thanks: 'I got eleven addresses while the sourdough was proving.',
  },
  {
    id: 'bakery-3', rev: 1, number: 3, client: 'crumb', style: 'Construction', title: 'The Morning Rush',
    incident: 'Three apps. The rush starts at seven.',
    ask: 'Three phones ringing, and dough on all of them!',
    goals: [{ icon: 'mail', text: 'One welcome each', count: ['email'] }, { icon: 'file', text: 'One CRM entry each', count: ['crm'] }, { icon: 'chat', text: 'No address? Ask once', count: ['reply'] }],
    budget: 700, reward: 900, floor: 1, maxFloor: 2,
    tools: ['extract', 'check', 'email', 'crm', 'reply', 'buffer', 'balance'], introduces: ['crm', 'buffer', 'balance'],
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
      'Watch where the line grows in the rush.',
      'A Buffer only holds a line. More speed shortens it.',
      'Save to CRM is the slow one: upgrade it, or split it with a Load Balancer. Gmail can skip Find Email.',
    ],
    thanks: 'It is ten past eight and I am drinking coffee. Hot coffee!',
  },
];
