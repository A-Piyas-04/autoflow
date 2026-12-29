import type { MachineType } from '../core/types';
import { step } from './coach';
import type { Play } from './play';

/** Pieces of the screen that join one after another, so there is never much to learn at once. */
export type Piece = 'coins' | 'open' | 'day' | 'undo' | 'test' | 'speed' | 'turn' | 'view' | 'details' | 'step';

/** The contract each piece first appears on. Everything is there in the sandbox. */
const SINCE: Record<Piece, number> = { open: 1, day: 1, coins: 1, undo: 2, test: 2, speed: 2, turn: 3, view: 3, details: 3, step: 5 };

export function shows(p: Play, piece: Piece, guided: boolean): boolean {
  if (p.stage < SINCE[piece]) return false;
  const now = guided ? step(p) : null;
  if (piece === 'coins') return p.stage > 1 || p.spent > 0;
  // While a floor is being built hand in hand, running it is not on offer until it can work.
  if (piece === 'open') return !now || now.do === 'open';
  if (piece === 'test') return !now || now.do === 'open' || now.do === 'test';
  return true;
}

/** The machines on the shelf right now, in order. */
export function shelf(p: Play, guided: boolean): readonly MachineType[] {
  const { mission } = p;
  if (!mission) return p.tools;
  const kept = p.stage > mission.number ? p.tools : p.tools.filter((t) => !mission.later?.includes(t));
  const now = guided ? step(p) : null;
  return now ? kept.filter((t) => now.met.has(t)) : kept;
}
