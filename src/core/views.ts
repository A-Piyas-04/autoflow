import type { LineRun } from '../scenes/line/state';
import type { DeskState } from '../scenes/frontdesk/state';
import type { ShopState } from '../scenes/patchshop/state';
import type { Save } from './storage';

/**
 * A view owns everything visual for one mode. Scenes talk to this interface only, so the
 * simulation never imports a renderer and the logic tests run with the null views below.
 */
export interface View<T> {
  sync(model: T, alpha: number, reduced: boolean): void;
  /** Called when the scene becomes active, before the first sync. */
  show(): void;
  dispose(): void;
}

export type LineView = View<LineRun>;
export type DeskView = View<DeskState>;
export type ShopView = View<ShopState>;
export type HubView = View<{ save: Save; t: number; hover: number }>;

export function nullView<T>(): View<T> {
  return { sync: () => undefined, show: () => undefined, dispose: () => undefined };
}
