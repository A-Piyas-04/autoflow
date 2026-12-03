import type { Audio } from './audio';
import type { Save, Store } from './storage';
import type { HudModel } from '../ui/hud';

export type ModeId = 'line' | 'frontdesk' | 'patchshop';
/** `tutorial` is THE LINE under guidance: same scene class, same view, no scoring. */
export type SceneId = 'hub' | 'tutorial' | ModeId;

export type Intent =
  | { t: 'POINTER_DOWN'; x: number; y: number; right: boolean }
  | { t: 'POINTER_MOVE'; x: number; y: number; down: boolean }
  | { t: 'POINTER_UP'; x: number; y: number }
  | { t: 'SELECT_TRAY'; slot: number }
  | { t: 'ROTATE' }
  | { t: 'CYCLE' }
  | { t: 'REMOVE' }
  | { t: 'ACTION' }
  | { t: 'RESTART' }
  | { t: 'BACK' }
  | { t: 'MUTE' };

/** Everything a scene is allowed to reach outside itself. Passed explicitly. */
export interface SceneCtx {
  readonly audio: Audio;
  readonly store: Store;
  readonly save: Save;
  goto(id: SceneId): void;
  openGlossary(): void;
  /** True when motion must be reduced (toggle or prefers-reduced-motion). */
  reducedMotion(): boolean;
}

export interface Scene {
  /** Milliseconds per simulation tick. A scene may change this between ticks. */
  tickMs: number;
  /** Height of the plane that pointer coordinates are projected onto, in world units. */
  readonly pickY: number;
  enter(): void;
  exit(): void;
  update(): void;
  /** Pushes state into the scene's view. Mutates no simulation state. */
  render(alpha: number): void;
  /** The model the DOM heads-up display reads. Mutated in place, never reallocated. */
  hud(): HudModel;
  onInput(i: Intent): void;
}
