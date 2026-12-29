import type { Intent } from '../core/types';

/** Words the player can load into a Keyword Filter. */
export const SPAM_WORDS = ['free', 'win', 'winner', 'claim', 'crypto', 'prize', 'followers', 'seo', 'cheap', 'click'] as const;
export const COMPLAINT_WORDS = ['broken', 'charged', 'locker', 'refund', 'leaking', 'cancel', 'wrong', 'complaint'] as const;
export const FILTER_WORDS: readonly string[] = [...SPAM_WORDS, ...COMPLAINT_WORDS];

/** Senders a Blacklist can know about. Real spam also comes from people nobody has listed. */
export const KNOWN_SENDERS = ['prize-now.biz', 'fast-rank.biz', 'growth-hax.biz', 'coin-rocket.biz'] as const;

/**
 * The simulated classifier's whole "brain": evidence each word gives for each intent.
 * It only ever sees the message text, so it can be unsure, and it can be wrong when the
 * player lowers the confidence it needs.
 */
export const EVIDENCE: Record<string, readonly [Intent, number]> = {
  price: ['lead', 3], prices: ['lead', 3], cake: ['lead', 3], cakes: ['lead', 3], order: ['lead', 2], menu: ['lead', 3],
  wedding: ['lead', 2], birthday: ['lead', 2], catering: ['lead', 3], bread: ['lead', 2], gluten: ['lead', 2],
  pickup: ['lead', 2], deliver: ['lead', 2], interested: ['lead', 3], membership: ['lead', 3], join: ['lead', 3],
  joining: ['lead', 3], class: ['lead', 2], classes: ['lead', 3], trainer: ['lead', 2], training: ['lead', 2],
  yoga: ['lead', 2], timetable: ['lead', 3], trial: ['lead', 2], student: ['lead', 2], email: ['lead', 2],
  address: ['lead', 2], anyone: ['lead', 2], hello: ['lead', 1], opening: ['lead', 2], swim: ['lead', 2],
  broken: ['support', 3], charged: ['support', 4], locker: ['support', 3], refund: ['support', 4], leaking: ['support', 3],
  cancel: ['support', 3], wrong: ['support', 2], complaint: ['support', 4], stuck: ['support', 3], cold: ['support', 2],
  ignored: ['support', 3], lost: ['support', 2], nobody: ['support', 2],
  crypto: ['spam', 5], winner: ['spam', 5], prize: ['spam', 4], followers: ['spam', 4], seo: ['spam', 4], claim: ['spam', 3],
  cheap: ['spam', 3], free: ['spam', 1.5], win: ['spam', 2], click: ['spam', 3], offer: ['spam', 2], partnership: ['spam', 2],
};
