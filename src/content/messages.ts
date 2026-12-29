import type { Intent } from '../core/types';

/** What a traffic schedule asks for. The generator turns each kind into one customer case. */
export type Kind =
  | 'lead'          // wants to buy, and can be reached by email
  | 'ask'           // wants to buy, gave no address, answers when asked
  | 'silent'        // gave no address and never answers
  | 'nudge'         // like 'ask', but writes twice before answering
  | 'support' | 'spam'
  | 'vagueLead' | 'vagueSpam'
  | 'dup' | 'dupSupport'   // the same webhook delivered twice
  | 'twin';         // one person, two separate requests

export type Trade = 'bakery' | 'gym';

export const INTENT: Record<Kind, Intent> = {
  lead: 'lead', ask: 'lead', silent: 'lead', nudge: 'lead', support: 'support', spam: 'spam',
  vagueLead: 'lead', vagueSpam: 'spam', dup: 'lead', dupSupport: 'support', twin: 'lead',
};
/** These only make sense where the channel does not hand over an address. */
export const CHAT_ONLY: readonly Kind[] = ['ask', 'silent', 'nudge'];

type Lines = { lead: readonly string[]; vague: readonly string[]; support: readonly string[]; second: string };

/** Fixtures per client, so a gym never gets asked about cakes. */
export const LINES: Record<Trade, Lines> = {
  bakery: {
    lead: [
      'How much is a birthday cake for twelve?', 'Do you deliver bread before eight?', 'Could I see the menu for this week?',
      'I would like to order two dozen rolls.', 'Do you bake gluten safe cakes?', 'Is pickup possible on Sunday morning?',
      'What is the price of a wedding cake?', 'Interested in catering for an office lunch.',
    ],
    vague: ['Is the free cake offer still on?'],
    support: ['My order arrived squashed, I want a refund.', 'The cake had the wrong name on it.'],
    second: 'One more thing: is pickup possible on Friday?',
  },
  gym: {
    lead: [
      'What does a membership cost?', 'Which yoga classes run on Monday?', 'I am interested in joining with a friend.',
      'Do you have a free trial class?', 'Can I book a personal trainer?', 'Is there a student membership?',
      'Could you send me the timetable?', 'Are yoga classes free with a membership?',
    ],
    vague: ['Is the free trial week a real offer?', 'Did I win the offer for a trial class?'],
    support: [
      'I was charged twice this month.', 'My locker is stuck and my bag is inside.', 'The shower is leaking again.',
      'The sauna has been cold all week and nobody answers.', 'I asked for a refund and was ignored.', 'The rowing machine is broken.',
    ],
    second: 'Also, could you add me to the yoga class?',
  },
};

export const ANSWER = 'Of course, my email is {email}';
export const TYPED = ' My email is {email}';
export const NUDGE = 'Hello? Is anyone there?';

/** Spam repeats its senders; two of the six are on nobody's list yet. */
export const SPAM: readonly { text: string; from: string }[] = [
  { text: 'CRYPTO prize inside, claim it today', from: 'win@prize-now.biz' },
  { text: 'SEO for your site, cheap and fast', from: 'seo@fast-rank.biz' },
  { text: 'You are a WINNER! Click to claim', from: 'gift@lucky-draw.biz' },
  { text: '10k followers, cheap, click here', from: 'deals@growth-hax.biz' },
  { text: 'Free crypto for early members', from: 'moon@token-moon.biz' },
  { text: 'Crypto doubles overnight, win big', from: 'go@coin-rocket.biz' },
];
export const VAGUE_SPAM: readonly { text: string; from: string }[] = [
  { text: 'Cheap partnership for your trainer and classes?', from: 'hello@fit-partners.biz' },
  { text: 'A free offer for everyone joining your classes', from: 'team@gym-boost.biz' },
];

export const NAMES: readonly string[] = [
  'Sara', 'Omar', 'Lina', 'Ravi', 'Mei', 'Jonas', 'Aisha', 'Tom', 'Nadia', 'Leo', 'Priya', 'Karim', 'Zoe', 'Diego',
  'Hana', 'Felix', 'Ines', 'Sam', 'Yara', 'Otto', 'Mina', 'Paul', 'Rosa', 'Idris', 'Elif', 'Noor', 'Theo', 'Vera',
];
