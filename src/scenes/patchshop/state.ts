import { Rng } from '../../core/rng';
import { newBanner } from '../../ui/banner';
import type { BannerState } from '../../ui/banner';
import { newScore } from '../line/score';
import type { ScoreState } from '../line/score';
import { CASES, buildCase } from './cases';
import type { CaseRow, Inspection } from './cases';

export const BENCH_Y = 1.0;
export const SLOT_STEP = 2.15;
export const slotX = (i: number): number => (i - 2) * SLOT_STEP;

export type ShopState = {
  row: CaseRow;
  records: Inspection[];
  deck: CaseRow[];
  revealed: boolean[];
  armed: boolean;
  left: number;
  max: number;
  score: ScoreState;
  rng: Rng;
  wave: number;
  waveMs: number;
  clockMs: number;
  hover: number;
  phase: 'run' | 'over';
  banner: BannerState;
  newBest: boolean;
};

export const timerMs = (wave: number): number => Math.max(9000, 20_000 - (wave - 1) * 1600);

export function newShop(seed: number): ShopState {
  const s: ShopState = {
    row: CASES[0], records: buildCase(CASES[0]), deck: [], revealed: [false, false, false, false, false],
    armed: false, left: timerMs(1), max: timerMs(1), score: newScore(), rng: new Rng(seed),
    wave: 1, waveMs: 0, clockMs: 0, hover: -1, phase: 'run', banner: newBanner(), newBest: false,
  };
  loadCase(s);
  return s;
}

/** Deals the next case, reshuffling the twelve when the deck runs out. */
export function loadCase(s: ShopState): void {
  if (s.deck.length === 0) s.deck = s.rng.shuffle(CASES.slice());
  const row = s.deck.pop();
  if (row) {
    s.row = row;
    s.records = buildCase(row);
  }
  s.revealed = [false, false, false, false, false];
  s.armed = false;
  s.max = timerMs(s.wave);
  s.left = s.max;
}
