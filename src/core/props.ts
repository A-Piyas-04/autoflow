import type { AppId } from '../scenes/flow/apps';
import type { Mood } from '../scenes/flow/coach';

/**
 * A 3D model drawn inside the heads-up display: a node in the parts tray, the guide,
 * a star on the result screen. The HUD says where (a screen box, in CSS pixels) and in
 * what state; the props view in src/three draws it. `key` is stable from frame to frame,
 * so the same key keeps the same 3D object.
 */
type Box = { key: string; x: number; y: number; size: number };

export type Prop =
  | (Box & { kind: 'node'; app: AppId; hot: boolean; on: boolean; dim: boolean })
  | (Box & { kind: 'guide'; mood: Mood; talking: boolean })
  | (Box & { kind: 'star'; lit: boolean; age: number });
