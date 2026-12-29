import type { Mission, Policy, Prebuilt, Wave } from './missionTypes';

const wave = (label: string, seconds: number, perMin: number, mix: Wave['mix'], channels?: Wave['channels']): Wave =>
  ({ label, ms: seconds * 1000, perMin, mix, channels });
const s = (n: number): number => n * 1000;
const within = (email: number, crm: number, reply: number, alert: number): Policy['within'] => ({ email: s(email), crm: s(crm), reply: s(reply), alert: s(alert) });

/** What the gym's last contractor left behind: everyone is a customer. */
const WELCOME_ALL: Prebuilt = {
  machines: [
    { type: 'gmail', x: 0, y: 1, fixed: true, base: 1 }, { type: 'whatsapp', x: 0, y: 3, fixed: true, base: 1 },
    { type: 'extract', x: 4, y: 2, base: 1 }, { type: 'check', x: 5, y: 2, base: 1 }, { type: 'email', x: 7, y: 1, base: 1 }, { type: 'crm', x: 7, y: 3, tier: 2, base: 2 },
  ],
  wires: [[0, 'out', 2], [1, 'out', 2], [2, 'out', 3], [3, 'yes', 4], [3, 'yes', 5]],
};

/** The full gym system, with one wire too many: Sorter "lead" also skips straight to Has Email?. */
const DOUBLED: Prebuilt = {
  machines: [
    { type: 'gmail', x: 0, y: 0, fixed: true, base: 1 }, { type: 'whatsapp', x: 0, y: 2, fixed: true, base: 1 }, { type: 'form', x: 0, y: 4, fixed: true, base: 1 },
    { type: 'classify', x: 2, y: 2, tier: 2, base: 2 }, { type: 'extract', x: 4, y: 1, base: 1 }, { type: 'check', x: 5, y: 2, base: 1 },
    { type: 'email', x: 7, y: 1, base: 1 }, { type: 'crm', x: 7, y: 3, tier: 2, base: 2 }, { type: 'alert', x: 4, y: 4, base: 1 },
  ],
  wires: [[0, 'out', 3], [1, 'out', 3], [2, 'out', 3], [3, 'lead', 4], [4, 'out', 5], [5, 'yes', 6], [5, 'yes', 7], [3, 'support', 8], [3, 'lead', 5]],
};

const three = [
  { type: 'gmail', x: 0, y: 0, fixed: true, base: 1 }, { type: 'whatsapp', x: 0, y: 2, fixed: true, base: 1 }, { type: 'telegram', x: 0, y: 4, fixed: true, base: 1 },
] as const;

export const GYM: readonly Mission[] = [
  {
    id: 'gym-1', rev: 1, number: 4, client: 'pulse', style: 'Investigation', title: 'The spam flood',
    incident: 'The gym welcomes everyone. The spammers feel very welcome.',
    brief: 'The last contractor wired every message straight to the welcome email. Now the customer list is full of prize draws and followers for sale.',
    quote: 'Our newest member is called Crypto Rocket.',
    goals: ['Real leads: one welcome email and one CRM entry.', 'Spam: nothing at all.'],
    budget: 650, reward: 700, floor: 1, maxFloor: 2,
    tools: ['filter', 'blacklist', 'classify', 'review', 'extract', 'check', 'email', 'crm', 'buffer', 'balance'],
    introduces: ['filter', 'blacklist', 'classify', 'review'], prebuilt: WELCOME_ALL,
    plan: {
      trade: 'gym', seed: 41, channels: { gmail: 1, whatsapp: 1 }, grace: s(60), events: [
        { kind: 'spamwave', service: null, from: s(28), to: s(44), limit: 0, label: 'Spam wave' },
      ],
      policy: { welcome: true, crm: true, ask: false, alert: false, within: within(20, 20, 20, 20) },
      waves: [
        wave('Normal day', 27, 20, { lead: 5, spam: 4 }), wave('Spam wave', 16, 45, { lead: 3, spam: 7, vagueSpam: 1, vagueLead: 1 }),
        wave('Aftermath', 15, 24, { lead: 4, spam: 1, vagueLead: 1 }),
      ],
    },
    sample: [['lead', 'gmail'], ['spam', 'whatsapp'], ['lead', 'whatsapp'], ['spam', 'gmail'], ['vagueLead', 'gmail'], ['vagueSpam', 'whatsapp']],
    targets: { p95: s(16), cost: 480, onTime: 60 },
    hints: [
      'Open the trace of a spammer. Nothing between the inbox and the welcome email ever asks who is writing.',
      'You can sort by sender, by words, or by meaning. Each misses something, so think about what happens to the doubtful ones.',
      'Cut the two wires into Find Email and put a sorter in front. Send "unsure" or "maybe" to a Review Desk, and only real leads onward.',
    ],
    thanks: 'The list is all humans now. I checked. Twice.',
  },
  {
    id: 'gym-2', rev: 1, number: 5, client: 'pulse', style: 'Priority', title: 'Complaints into the void',
    incident: 'A member is locked out of their locker. The message is in line behind a prize draw.',
    brief: 'Members write about stuck lockers and double charges, and nobody on the team ever sees it. When it gets busy, complaints have to come first.',
    quote: 'A member stood here in a towel for an hour. A towel!',
    goals: ['Support: one team alert, at least 80% within 12 seconds.', 'Leads with an address: one welcome and one CRM entry.', 'Leads without one: the front desk calls them. Send nothing.', 'Spam: nothing at all.'],
    budget: 850, reward: 800, floor: 1, maxFloor: 2,
    tools: ['classify', 'filter', 'blacklist', 'review', 'extract', 'check', 'email', 'crm', 'alert', 'priority', 'buffer', 'balance'],
    introduces: ['alert', 'priority'], prebuilt: { machines: three, wires: [] },
    plan: {
      trade: 'gym', seed: 53, channels: { gmail: 1, whatsapp: 1, telegram: 1 }, grace: s(60), events: [
        { kind: 'surge', service: null, from: s(26), to: s(44), limit: 0, label: 'After-work crowd' },
      ],
      policy: { welcome: true, crm: true, ask: false, alert: true, within: within(30, 30, 30, 12) },
      waves: [
        wave('Afternoon', 25, 20, { lead: 3, silent: 2, support: 3, spam: 2 }), wave('After-work crowd', 18, 52, { lead: 4, support: 5, spam: 2, silent: 1 }),
        wave('Evening', 18, 20, { lead: 3, support: 2, spam: 1 }),
      ],
    },
    sample: [['support', 'whatsapp'], ['lead', 'gmail'], ['spam', 'telegram'], ['support', 'gmail'], ['lead', 'telegram'], ['silent', 'whatsapp'], ['support', 'telegram'], ['lead', 'whatsapp']],
    targets: { p95: s(16), cost: 830, onTime: 70, urgent: { effect: 'alert', pct: 80 } },
    hints: [
      'Look at how long complaints wait when the crowd arrives, and at who is standing in front of them.',
      'Everyone shares one line for the AI Sorter. Urgent messages need to overtake, or need a road of their own.',
      'Put a Priority Lane in front of the AI Sorter, or let a Keyword Filter with complaint words send the obvious ones straight to Alert Team.',
    ],
    thanks: 'Locker fixed in four minutes. They left us five stars.',
  },
  {
    id: 'gym-3', rev: 1, number: 6, client: 'pulse', style: 'Resilience', title: 'Silence loses leads',
    incident: 'The email service starts refusing calls, and every refused welcome is gone.',
    brief: 'The gym opens a website form and a summer campaign on the same day. The email service only accepts 20 messages a minute at the busiest moment.',
    quote: 'The email company says we are too popular. I did not know that was an option.',
    goals: ['An address: one welcome and one CRM entry.', 'No address: ask once, however often they write, then welcome them.', 'Support: one team alert. Spam: nothing.', 'Lose nobody while the email service is limited.'],
    budget: 1100, reward: 1000, floor: 2, maxFloor: 3,
    tools: ['classify', 'filter', 'blacklist', 'review', 'extract', 'check', 'email', 'crm', 'alert', 'reply', 'memory', 'retry', 'limiter', 'priority', 'buffer', 'balance'],
    introduces: ['memory', 'retry', 'limiter'], prebuilt: { machines: [
      { type: 'gmail', x: 0, y: 0, fixed: true, base: 1 }, { type: 'whatsapp', x: 0, y: 2, fixed: true, base: 1 },
      { type: 'telegram', x: 0, y: 3, fixed: true, base: 1 }, { type: 'form', x: 0, y: 5, fixed: true, base: 1 },
    ], wires: [] },
    plan: {
      trade: 'gym', seed: 67, channels: { gmail: 1, whatsapp: 2, telegram: 1 }, grace: s(75), events: [
        { kind: 'throttle', service: 'email', from: s(24), to: s(48), limit: 20, label: 'Email limited to 20 a minute' },
      ],
      policy: { welcome: true, crm: true, ask: true, alert: true, within: within(30, 30, 20, 20) },
      waves: [
        wave('Normal day', 22, 20, { lead: 4, ask: 1, nudge: 1, silent: 1, support: 2, spam: 1 }),
        wave('Summer campaign', 20, 36, { lead: 6, ask: 1, nudge: 1, support: 1, spam: 1 }, { gmail: 1, whatsapp: 1, telegram: 1, form: 2 }),
        wave('Winding down', 16, 18, { lead: 3, nudge: 1, support: 1 }),
      ],
    },
    sample: [['lead', 'gmail'], ['nudge', 'whatsapp'], ['support', 'telegram'], ['lead', 'form'], ['spam', 'gmail'], ['ask', 'telegram'], ['lead', 'whatsapp'], ['silent', 'whatsapp']],
    targets: { p95: s(23.5), cost: 1100, onTime: 70 },
    hints: [
      'Two things go wrong here: refused emails disappear, and impatient people get asked twice.',
      'A refused call is temporary, so it is worth trying again later, or sending more slowly. A missing address is permanent: waiting will not fix it.',
      'Wire Send Email "failed" into a Retry Engine, or put a Rate Limiter at 20 a minute in front. Put Memory before Auto-Reply and use only "first".',
    ],
    thanks: 'Forty new members and I did not refresh the inbox once.',
  },
  {
    id: 'gym-4', rev: 1, number: 7, client: 'pulse', style: 'Investigation', title: 'The double welcome',
    incident: 'Members are welcomed twice. One was welcomed four times.',
    brief: 'The system runs, mostly. Some people get everything twice, and the CRM is full of doubles. The email service will also go down for a moment during the shift.',
    quote: 'One man replied: "I am already a member. Please stop being glad about it."',
    goals: ['Every request: exactly one welcome and one CRM entry.', 'Every complaint: exactly one alert.', 'One person may ask for two things. Both count.', 'Lose nobody when the email service goes down.'],
    budget: 500, reward: 1200, floor: 2, maxFloor: 3,
    tools: ['dedup', 'retry', 'memory', 'limiter', 'priority', 'buffer', 'balance', 'extract', 'check', 'email', 'crm', 'alert', 'filter', 'review'],
    introduces: ['dedup'], prebuilt: DOUBLED,
    plan: {
      trade: 'gym', seed: 79, channels: { gmail: 2, whatsapp: 1, form: 1 }, grace: s(75), events: [
        { kind: 'outage', service: 'email', from: s(30), to: s(40), limit: 0, label: 'Email service down' },
      ],
      policy: { welcome: true, crm: true, ask: false, alert: true, within: within(30, 20, 20, 15) },
      waves: [
        wave('Normal day', 24, 22, { lead: 3, dup: 2, support: 2, twin: 1 }), wave('Webhook storm', 18, 34, { lead: 3, dup: 4, dupSupport: 1, twin: 1, spam: 1 }),
        wave('Closing time', 14, 20, { lead: 3, dup: 1, support: 1 }),
      ],
    },
    sample: [['lead', 'gmail'], ['dup', 'whatsapp'], ['support', 'form'], ['twin', 'gmail'], ['dupSupport', 'gmail'], ['lead', 'form'], ['spam', 'whatsapp'], ['lead', 'whatsapp']],
    targets: { p95: s(10), cost: 520, onTime: 80 },
    hints: [
      'Open the trace of someone who was welcomed twice. The two copies part ways somewhere.',
      'There are two separate causes: a wire that copies messages inside the system, and webhooks that arrive twice from outside.',
      'The AI Sorter "lead" exit has two wires; one skips Find Email. Then use a Duplicate Shield on "Same event", and a Retry Engine for the outage.',
    ],
    thanks: 'One welcome each. It feels almost rude. I love it.',
  },
];
