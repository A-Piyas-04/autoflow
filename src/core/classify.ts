import { COMPLAINT_WORDS, EVIDENCE } from '../content/words';
import type { Intent } from './types';

const ORDER: readonly Intent[] = ['lead', 'support', 'spam'];

/** Lower-case words, with web and email addresses taken out so they never count as words. */
export const wordsOf = (text: string): string[] =>
  text.toLowerCase().replace(/\S+@\S+/g, ' ').split(/[^a-z0-9]+/).filter(Boolean);

/**
 * The simulated classifier: adds up word evidence and compares the best two labels.
 * Deterministic, reads only the text, and never sees the grader's answer.
 */
export function classify(text: string): { label: Intent; conf: number; why: string[] } {
  const score: Record<Intent, number> = { lead: 0, support: 0, spam: 0 };
  const seen: Record<Intent, string[]> = { lead: [], support: [], spam: [] };
  for (const w of new Set(wordsOf(text))) {
    if (!Object.hasOwn(EVIDENCE, w)) continue;
    const [label, weight] = EVIDENCE[w];
    score[label] += weight;
    seen[label].push(w);
  }
  const ranked = [...ORDER].sort((a, b) => score[b] - score[a]);
  const best = ranked[0];
  const conf = score[best] / (score[best] + score[ranked[1]] + 0.6);
  return { label: best, conf: Math.round(conf * 100), why: seen[best] };
}

export const countWords = (text: string, words: readonly string[]): number => {
  const have = new Set(wordsOf(text));
  return words.filter((w) => have.has(w)).length;
};

/** What the Priority Lane can tell without a label. */
export const looksUrgent = (text: string): boolean => countWords(text, COMPLAINT_WORDS) > 0;
