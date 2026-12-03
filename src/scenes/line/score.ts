import type { Dest } from './grid';
import type { Parcel } from './parcel';
import { sameChips } from './parcel';

export const COMBO_CAP = 8;
export const MAX_STRIKES = 3;
export const BASE_POINTS = 10;

export type ScoreState = { score: number; combo: number; strikes: number; resolved: number };

export const newScore = (): ScoreState => ({ score: 0, combo: 1, strikes: 0, resolved: 0 });

/**
 * The whole verdict, in one place: a parcel is correct only if it collected exactly its
 * chain, in order, and ended somewhere that chain is meant to end.
 */
export function isCorrect(p: Parcel, dest: Dest): boolean {
  if (dest === 'fall') return false;
  if (dest === 'discard') return p.kind === 'spam';
  return p.kind !== 'spam' && sameChips(p.required, p.stamps);
}

/** Mutates the score state and reports what the player earned. */
export function award(sc: ScoreState, ok: boolean): number {
  sc.resolved++;
  if (!ok) {
    sc.strikes++;
    sc.combo = 1;
    return 0;
  }
  const points = BASE_POINTS * sc.combo;
  sc.score += points;
  sc.combo = Math.min(COMBO_CAP, sc.combo + 1);
  return points;
}

/** A strike with no parcel attached (the inlet jam). */
export function strike(sc: ScoreState): void {
  sc.strikes++;
  sc.combo = 1;
}

export const isOver = (sc: ScoreState): boolean => sc.strikes >= MAX_STRIKES;
