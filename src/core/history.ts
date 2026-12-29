import type { Graph } from './types';

const LIMIT = 50;

/** Undo and redo over whole graphs. Edits never mutate a graph, so keeping one is cheap. */
export class History {
  private past: Graph[] = [];
  private future: Graph[] = [];

  record(before: Graph): void {
    this.past.push(before);
    if (this.past.length > LIMIT) this.past.shift();
    this.future = [];
  }

  /** The graph an undo would restore, without doing it. */
  peekUndo(): Graph | null {
    return this.past[this.past.length - 1] ?? null;
  }

  peekRedo(): Graph | null {
    return this.future[this.future.length - 1] ?? null;
  }

  undo(now: Graph): Graph | null {
    const g = this.past.pop();
    if (!g) return null;
    this.future.push(now);
    return g;
  }

  redo(now: Graph): Graph | null {
    const g = this.future.pop();
    if (!g) return null;
    this.past.push(now);
    return g;
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}
