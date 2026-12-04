export const SAVE_KEY = 'autoflow.save.v2';

export type Save = {
  v: 2;
  /** Ids of the levels the player has solved. */
  done: string[];
  options: { sound: boolean; reducedMotion: boolean; cbPalette: boolean };
};

export function defaultSave(): Save {
  return { v: 2, done: [], options: { sound: true, reducedMotion: false, cbPalette: false } };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}
function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, 64) : [];
}

/** Every load routes through here. Anything malformed falls back to defaults. */
export function migrate(raw: unknown): Save {
  const d = defaultSave();
  if (!isObj(raw)) return d;
  const opt = isObj(raw.options) ? raw.options : {};
  return {
    v: 2,
    done: strings(raw.done),
    options: {
      sound: bool(opt.sound, d.options.sound),
      reducedMotion: bool(opt.reducedMotion, d.options.reducedMotion),
      cbPalette: bool(opt.cbPalette, d.options.cbPalette),
    },
  };
}

/** Minimal shape of what we need from localStorage, so tests can pass a throwing stub. */
export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/**
 * Reads and writes the one save key. Any storage failure degrades to memory-only,
 * silently: the game stays fully playable with localStorage throwing on every call.
 */
export class Store {
  private memory: Save;
  private ok = true;

  constructor(private readonly backing: StorageLike | null) {
    this.memory = this.read();
  }

  private read(): Save {
    try {
      const raw = this.backing?.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return migrate(JSON.parse(raw));
    } catch {
      this.ok = false;
      return defaultSave();
    }
  }

  get data(): Save {
    return this.memory;
  }

  flush(): void {
    if (!this.ok || !this.backing) return;
    try {
      this.backing.setItem(SAVE_KEY, JSON.stringify(this.memory));
    } catch {
      this.ok = false;
    }
  }

  markDone(id: string): void {
    if (this.memory.done.includes(id)) return;
    this.memory.done.push(id);
    this.flush();
  }
}

export function browserStorage(): StorageLike | null {
  try {
    const ls = window.localStorage;
    ls.getItem(SAVE_KEY);
    return ls;
  } catch {
    return null;
  }
}
