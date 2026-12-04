/**
 * A view owns everything visual for one mode. Scenes talk to this interface only, so the
 * simulation never imports a renderer and the logic tests run with the null view below.
 */
export interface View<T> {
  sync(model: T, alpha: number, reduced: boolean): void;
  /** Called when the scene becomes active, before the first sync. */
  show(): void;
  dispose(): void;
}

export function nullView<T>(): View<T> {
  return { sync: () => undefined, show: () => undefined, dispose: () => undefined };
}
