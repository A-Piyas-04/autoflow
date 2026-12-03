export const SAVE_KEY = 'autoflow.save.v1';

export type ModeScores = { line: number; frontdesk: number; patchshop: number };

export type Save = {
  v: 1;
  best: ModeScores;
  runs: ModeScores;
  terms: string[];
  seen: { tooltips: string[]; tutorial: boolean };
  options: { sound: boolean; reducedMotion: boolean; cbPalette: boolean };
  lastPlayed: number;
};

export function defaultSave(): Save {
  return {
    v: 1,
    best: { line: 0, frontdesk: 0, patchshop: 0 },
    runs: { line: 0, frontdesk: 0, patchshop: 0 },
    terms: [],
    seen: { tooltips: [], tutorial: false },
    options: { sound: true, reducedMotion: false, cbPalette: false },
    lastPlayed: 0,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}
function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, 64) : [];
}
function scores(v: unknown, d: ModeScores): ModeScores {
  const o = isObj(v) ? v : {};
  return { line: num(o.line, d.line), frontdesk: num(o.frontdesk, d.frontdesk), patchshop: num(o.patchshop, d.patchshop) };
}

/** Every load routes through here. Unknown or absent versions fall back to defaults. */
export function migrate(raw: unknown): Save {
  const d = defaultSave();
  if (!isObj(raw)) return d;
  const opt = isObj(raw.options) ? raw.options : {};
  const seen = isObj(raw.seen) ? raw.seen : {};
  return {
    v: 1,
    best: scores(raw.best, d.best),
    runs: scores(raw.runs, d.runs),
    terms: strings(raw.terms),
    seen: { tooltips: strings(seen.tooltips), tutorial: bool(seen.tutorial, false) },
    options: {
      sound: bool(opt.sound, d.options.sound),
      reducedMotion: bool(opt.reducedMotion, d.options.reducedMotion),
      cbPalette: bool(opt.cbPalette, d.options.cbPalette),
    },
    lastPlayed: num(raw.lastPlayed, 0),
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

  recordRun(mode: keyof ModeScores, score: number, now: number): void {
    const s = this.memory;
    s.runs[mode] += 1;
    if (score > s.best[mode]) s.best[mode] = score;
    s.lastPlayed = now;
    this.flush();
  }

  markTerm(id: string): void {
    if (!this.memory.terms.includes(id)) {
      this.memory.terms.push(id);
      this.flush();
    }
  }

  /** True the first time ever; records the sighting so tooltips fire once. */
  firstSighting(id: string): boolean {
    if (this.memory.seen.tooltips.includes(id)) return false;
    this.memory.seen.tooltips.push(id);
    this.flush();
    return true;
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
