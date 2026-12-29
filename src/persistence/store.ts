import { envelope, isLegacy, parseSave } from './migrate';
import { LIMITS, defaultData } from './schema';
import type { SaveData, SaveEnvelope } from './schema';

export const SAVE_KEY = 'autoflow.save.v2';
export const PREVIOUS_KEY = 'autoflow.save.previous';
/** The first game's save, kept word for word after it has been converted. */
export const LEGACY_KEY = 'autoflow.save.legacy';
const KEYS = [SAVE_KEY, PREVIOUS_KEY, LEGACY_KEY];

const DEBOUNCE = 600;
const PREVIOUS_EVERY = 30000;

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export type SaveStatus = 'saved' | 'saving' | 'failed' | 'conflict' | 'blocked';
export type Origin = 'new' | 'loaded' | 'migrated' | 'recovered' | 'lost';

/**
 * One envelope, one key. Edits are written shortly after they stop, important moments at
 * once. If storage fails the game carries on in memory and says so; a second tab that
 * writes a newer save is never overwritten without asking.
 */
export class Store {
  data: SaveData = defaultData();
  status: SaveStatus = 'saved';
  origin: Origin = 'new';
  /** Why the last save could not be read or written, in plain words. */
  problem = '';
  savedAt: string | null = null;
  private revision = 0;
  private dirtyAt = -1;
  private previousAt = -Infinity;
  /** Runs before each write so the caller can put the live game into `data`. */
  gather: () => void = () => undefined;
  onStatus: () => void = () => undefined;

  constructor(private readonly backing: StorageLike | null, readonly writer: string, private readonly clock: () => string = () => new Date().toISOString()) {
    this.load();
  }

  private read(key: string): string | null {
    try {
      return this.backing?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private load(): void {
    if (!this.backing) {
      this.status = 'blocked';
      this.problem = 'This browser does not let the game store anything.';
      return;
    }
    const raw = this.read(SAVE_KEY);
    if (raw === null) {
      const old = this.read(PREVIOUS_KEY);
      if (old !== null) this.adoptText(old, 'recovered');
      return;
    }
    if (this.adoptText(raw, 'loaded')) return;
    const old = this.read(PREVIOUS_KEY);
    if (old !== null && this.adoptText(old, 'recovered')) return;
    this.origin = 'lost';
    // Keep the unreadable text: a later version, or a person, may still rescue it.
    this.put(LEGACY_KEY + '.unreadable', raw);
  }

  private adoptText(raw: string, origin: Origin): boolean {
    const got = parseSave(raw);
    if (!got.ok) {
      this.problem = got.why;
      return false;
    }
    this.data = got.env.data;
    this.revision = got.env.revision;
    this.savedAt = got.env.savedAt;
    this.origin = origin === 'loaded' && got.migrated ? 'migrated' : origin;
    if (got.migrated && isLegacy(JSON.parse(raw))) {
      this.put(LEGACY_KEY, raw);
      this.savedAt = null;
    }
    return true;
  }

  private put(key: string, value: string): boolean {
    if (!this.backing) return false;
    try {
      this.backing.setItem(key, value);
      return true;
    } catch (err) {
      const full = err instanceof Error && /quota/i.test(err.name + err.message);
      this.problem = full ? 'The browser\'s storage is full.' : 'The browser refused to store the save.';
      return false;
    }
  }

  /** Something changed: save soon. */
  touch(now: number): void {
    this.dirtyAt = now;
    if (this.status === 'saved') this.set('saving');
  }

  /** Called every frame. Writes once edits have paused for a moment. */
  pump(now: number): void {
    if (this.dirtyAt >= 0 && now - this.dirtyAt >= DEBOUNCE) this.flush(now);
  }

  get dirty(): boolean {
    return this.dirtyAt >= 0;
  }

  private set(s: SaveStatus): void {
    if (this.status === s) return;
    this.status = s;
    this.onStatus();
  }

  /** The latest state as one validated document, whether or not storage works. */
  snapshot(): SaveEnvelope {
    this.gather();
    return envelope(this.trimmed(), this.revision, this.writer, this.clock());
  }

  private trimmed(): SaveData {
    const c = this.data.activeContract;
    if (!c?.sim || c.sim.trace.length <= LIMITS.traceSaved) return this.data;
    return { ...this.data, activeContract: { ...c, sim: { ...c.sim, trace: c.sim.trace.slice(-LIMITS.traceSaved) } } };
  }

  /** Another tab has written a newer save than the one this tab knows. */
  private overtaken(): boolean {
    const raw = this.read(SAVE_KEY);
    if (raw === null) return false;
    const got = /"revision":(\d+),"writer":"([^"]*)"/.exec(raw);
    return !!got && got[2] !== this.writer && Number(got[1]) > this.revision;
  }

  /** Write now. `important` also refreshes the fallback copy. */
  flush(now: number, important = false): boolean {
    this.dirtyAt = -1;
    if (!this.backing) {
      this.set('blocked');
      return false;
    }
    if (this.status === 'conflict' || this.overtaken()) {
      this.set('conflict');
      return false;
    }
    if (important || now - this.previousAt > PREVIOUS_EVERY) this.keepPrevious(now);
    const env = this.snapshot();
    env.revision = this.revision + 1;
    if (!this.put(SAVE_KEY, JSON.stringify(env))) {
      this.set('failed');
      return false;
    }
    this.revision = env.revision;
    this.savedAt = env.savedAt;
    this.problem = '';
    this.set('saved');
    return true;
  }

  private keepPrevious(now: number): void {
    const raw = this.read(SAVE_KEY);
    if (raw === null || !raw.startsWith('{"format":"autoflow-save"') || !parseSave(raw).ok) return;
    this.previousAt = now;
    try {
      this.backing?.setItem(PREVIOUS_KEY, raw);
    } catch {
      // Best effort: the main save matters more than its fallback.
    }
  }

  /** The other tab wrote while this one was open. */
  noticeExternalWrite(): void {
    if (this.overtaken()) this.set('conflict');
  }

  /** Keep this tab's progress and overwrite the other tab's. */
  takeOver(now: number): void {
    const raw = this.read(SAVE_KEY);
    const got = raw === null ? null : parseSave(raw);
    if (got?.ok) this.revision = Math.max(this.revision, got.env.revision);
    this.status = 'saving';
    this.flush(now, true);
  }

  /** Swap in an imported save. Storage first: if that fails, nothing changes. */
  replace(data: SaveData, now: number): boolean {
    const old = this.data;
    const gather = this.gather;
    this.gather = () => undefined;
    this.data = data;
    const ok = this.flush(now, true);
    this.gather = gather;
    if (!ok) this.data = old;
    return ok;
  }

  /** Imported data for this visit only, when the browser refuses to store it. */
  adopt(data: SaveData): void {
    this.data = data;
  }

  /** Start over. Removes only this game's keys, and keeps settings if asked. */
  reset(keepSettings: boolean, now: number): void {
    const fresh = defaultData();
    if (keepSettings) fresh.settings = this.data.settings;
    this.data = fresh;
    for (const k of KEYS) {
      try {
        this.backing?.removeItem(k);
      } catch {
        // Nothing stored means nothing to remove.
      }
    }
    if (this.status === 'conflict') this.status = 'saving';
    this.flush(now);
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
