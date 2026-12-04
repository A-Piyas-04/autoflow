import type { Rng } from '../../core/rng';

export type Channel = 'mail' | 'chat' | 'messenger' | 'form';
export type Intent = 'lead' | 'support' | 'spam';
/** What a level asks the generator for. `leadNoEmail` only differs on chat channels. */
export type MsgKind = 'lead' | 'leadNoEmail' | 'support' | 'spam';

export type Msg = {
  readonly id: number;
  readonly channel: Channel;
  readonly name: string;
  readonly text: string;
  /** The address the channel itself provides (mail sender, form field). */
  readonly sender: string | null;
  /** An address typed inside the text, if any. */
  readonly textEmail: string | null;
  readonly intent: Intent;
};

/** The address this person can actually be reached at, whichever way it came. */
export const reachable = (m: Msg): string | null => m.textEmail ?? m.sender;

type Template = (name: string, email: string) => string;

const T: Record<MsgKind, readonly Template[]> = {
  lead: [
    (_n, e) => `Hi! Can I get your price list? I'm ${e}`,
    (_n, e) => `Interested in the weekend class, send details to ${e} 🙏`,
    (n, e) => `${n} here, please email me the menu: ${e}`,
    (_n, e) => `Do you deliver? Reach me at ${e}`,
  ],
  leadNoEmail: [
    () => 'How much is a birthday cake?? 🎂',
    () => 'Are you open on Sundays?',
    () => "interested!! how do I sign up?",
    () => 'Do you have a student discount?',
  ],
  support: [
    () => 'My order arrived squashed 😢',
    () => 'I was charged twice this month!',
    () => 'The locker code you sent does not work',
    () => 'Where is my order? It has been a week.',
  ],
  spam: [
    () => '🔥 CRYPTO GIVEAWAY 🔥 claim at win@prize-now.biz',
    () => 'Boost your SEO 1000%!!! contact seo@fast-rank.biz',
    () => 'You WON an iPhone. Claim: gift@lucky-draw.biz',
    () => 'Cheap followers, 10k for $5: deals@growth-hax.biz',
  ],
};

const NAMES = ['Sara', 'Omar', 'Lina', 'Ravi', 'Mei', 'Jonas', 'Aisha', 'Tom', 'Nadia', 'Leo', 'Priya', 'Karim', 'Zoe', 'Diego'];
const SPAM_FROM = /[\w.-]+@[\w.-]+\.biz/;

/** Gmail and forms always carry an address; WhatsApp and Telegram only have what was typed. */
function make(id: number, kind: MsgKind, channel: Channel, rng: Rng): Msg {
  const name = NAMES[(id * 5 + rng.int(NAMES.length)) % NAMES.length];
  const email = `${name.toLowerCase()}${10 + rng.int(89)}@mail.com`;
  const hasOwn = channel === 'mail' || channel === 'form';
  // On mail and forms the address is the sender, so the text itself never needs one.
  const text = rng.pick(T[hasOwn && kind === 'lead' ? 'leadNoEmail' : kind])(name, email);
  const intent: Intent = kind === 'support' ? 'support' : kind === 'spam' ? 'spam' : 'lead';
  const typed = kind === 'lead' && !hasOwn ? email : kind === 'spam' ? (SPAM_FROM.exec(text)?.[0] ?? null) : null;
  const sender = !hasOwn ? null : kind === 'spam' ? (typed ?? 'spam@junk.biz') : email;
  return { id, channel, name: kind === 'spam' ? 'Unknown' : name, text, sender, textEmail: typed, intent };
}

/** The level's batch, in a seeded order: a rerun meets the same messages. */
export function makeBatch(mix: readonly MsgKind[], channels: readonly Channel[], rng: Rng): Msg[] {
  const kinds = rng.shuffle([...mix]);
  return kinds.map((k, i) => make(i, k, channels[(i + rng.int(channels.length)) % channels.length], rng));
}
