import type { Group } from 'three';
import type { Token } from '../../art/palette';
import type { Shape } from '../shape';

/** Everything a machine needs to move. All of it is read from the simulation. */
export type Pose = {
  /** Seconds, for slow idle motion. */
  t: number;
  /** Progress of the job inside, 0 to 1, or -1 when idle. */
  work: number;
  load: number;
  cap: number;
  /** Falls from 1 to 0 after a job finished, or failed. */
  pop: number;
  bad: number;
  /** Which exit was used last, -1 to 1 across the machine's exits. */
  exit: number;
  /** Real progress toward the next attempt, for the retry clock. */
  reduced: boolean;
};

export type Built = { still: Shape; parts: Group[]; pose(p: Pose): void };
export type Builder = (casing: Token) => Built;

export const ease = (t: number): number => t * t * (3 - 2 * t);
/** 0 at both ends, 1 in the middle: a movement out and back. */
export const swing = (t: number): number => (t < 0 ? 0 : Math.sin(Math.min(1, t) * Math.PI));
export const PLINTH = 0.16;
