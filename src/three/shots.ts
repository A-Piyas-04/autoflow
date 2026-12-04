import { HALF_D, HALF_W } from '../scenes/flow/layout';
import type { Shot } from './stage';

/**
 * The console is filmed from high and in front. The target sits right of the board's
 * centre because the tools and the "what happened" feed cover the right of the screen;
 * the half extents pad for the top bar.
 */
/**
 * The title screen looks almost level across the machine room, so the city stands on the
 * horizon behind the core. The fog is pushed back to keep the skyline as a silhouette.
 */
export const HOME_SHOT: Shot = {
  dir: [0, 0.3, 1],
  target: [0, 3.1, 0],
  halfW: 9.8,
  halfH: 4.3,
  fog: [22, 62],
};

export const FLOW_SHOT: Shot = {
  dir: [0, 1.7, 1],
  // Forward of the board's centre, so the board rides up clear of Patch and the parts tray.
  target: [1.6, 0, 0.75],
  halfW: HALF_W + 1.3,
  halfH: HALF_D * 0.95 + 1.25,
};
