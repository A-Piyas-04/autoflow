import type { SceneId } from '../core/scene';
import type { Shot } from './stage';

/**
 * Each mode says where it is filmed from and how much of the world has to stay in
 * frame; the stage solves the distance, so nothing is cropped on any screen shape.
 * The half-extents are padded for the heads-up display that sits over them.
 */
export const SHOTS: Record<SceneId, Shot> = {
  hub: { dir: [0, 0.5, 1], target: [0, -0.2, 0.6], halfW: 9.2, halfH: 4.3 },
  line: { dir: [0, 0.82, 1], target: [0, 0.1, 0], halfW: 6.0, halfH: 3.5 },
  tutorial: { dir: [0, 0.82, 1], target: [0, 0.1, 0], halfW: 6.0, halfH: 3.5 },
  frontdesk: { dir: [0, 0.66, 1], target: [0, 1.0, 0.3], halfW: 8.0, halfH: 3.8 },
  patchshop: { dir: [0, 0.62, 1], target: [0, 1.8, 0.2], halfW: 5.9, halfH: 3.2 },
};
