export const SAVE_KEY = 'autoflow.save.v2';

export type Options = {
  sound: boolean;
  reducedMotion: boolean;
  cbPalette: boolean;
  /** The guide's coaching bubbles while building. Briefs and results always show. */
  hints: boolean;
  /** Mixer levels, 0 to 1: everything, the one-shot effects, the machine-room hum. */
  volume: number;
  sfx: number;
  ambience: number;
};

export type Save = {
  v: 2;
  /** Ids of the levels the player has solved. */
  done: string[];
  /** Best star count per solved level id, 1 to 3. */
  stars: Record<string, number>;
  options: Options;
};

export function defaultSave(): Save {
  return {
    v: 2, done: [], stars: {},
    options: { sound: true, reducedMotion: false, cbPalette: false, hints: true, volume: 0.8, sfx: 0.8, ambience: 0.6 },
  };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}
function unit(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
}
function starMap(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v).slice(0, 64)) {
    if (typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 3) out[k] = n;
  }
  return out;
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
    stars: starMap(raw.stars),
    options: {
      sound: bool(opt.sound, d.options.sound),
      reducedMotion: bool(opt.reducedMotion, d.options.reducedMotion),
      cbPalette: bool(opt.cbPalette, d.options.cbPalette),
      hints: bool(opt.hints, d.options.hints),
      volume: unit(opt.volume, d.options.volume),
      sfx: unit(opt.sfx, d.options.sfx),
      ambience: unit(opt.ambience, d.options.ambience),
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

  /** Start over: every level unsolved again. Settings stay as they are. */
  resetProgress(): void {
    this.memory.done.length = 0;
    for (const k of Object.keys(this.memory.stars)) delete this.memory.stars[k];
    this.flush();
  }

  /** Keep the best star count a level has earned. */
  award(id: string, stars: number): void {
    if ((this.memory.stars[id] ?? 0) >= stars) return;
    this.memory.stars[id] = stars;
    this.flush();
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
