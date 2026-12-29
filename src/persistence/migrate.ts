import { MISSIONS } from '../content/missions';
import { BadData, field, isObject } from './check';
import { GAME_VERSION, SCHEMA_VERSION, defaultData, saveData } from './schema';
import type { SaveData, SaveEnvelope } from './schema';

export type Loaded =
  | { ok: true; env: SaveEnvelope; migrated: boolean }
  | { ok: false; code: 'format' | 'future' | 'damaged'; why: string };

export const firstReward = (id: string): string => `first:${id}`;

const unit = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback);
const flag = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

/**
 * The first AUTOFLOW saved `{ v: 2, done, stars, options }` under this same key. Solved
 * requests keep their access and pay their contract reward once; stars are kept as a
 * keepsake because there are no performance figures to go with them.
 */
export function isLegacy(raw: unknown): boolean {
  return isObject(raw) && raw.format === undefined && raw.v === 2 && Array.isArray(raw.done);
}

export function fromLegacy(raw: unknown): SaveData {
  const data = defaultData();
  const done = field(raw, 'done');
  const stars = field(raw, 'stars');
  const opt = field(raw, 'options');
  for (const m of MISSIONS) {
    if (!Array.isArray(done) || !done.includes(m.id)) continue;
    const n = field(stars, m.id);
    data.campaign.completed[m.id] = { legacyStars: typeof n === 'number' && n >= 1 && n <= 3 ? Math.floor(n) : 1, best: null, shifts: 0 };
    data.campaign.rewardIds.push(firstReward(m.id));
    data.campaign.credits += m.reward;
    data.campaign.reputation += 10;
  }
  const s = data.settings;
  s.mute = !flag(field(opt, 'sound'), true);
  s.motion = flag(field(opt, 'reducedMotion'), false) ? 'reduced' : 'system';
  s.colourBlind = flag(field(opt, 'cbPalette'), false);
  s.hints = flag(field(opt, 'hints'), true);
  s.master = unit(field(opt, 'volume'), s.master);
  s.sfx = unit(field(opt, 'sfx'), s.sfx);
  s.ambience = unit(field(opt, 'ambience'), s.ambience);
  return data;
}

/** Older envelopes step up one version at a time, then face the current validator. */
const STEPS: Record<number, (data: unknown) => unknown> = {};

export function envelope(data: SaveData, revision: number, writer: string, savedAt: string): SaveEnvelope {
  return { format: 'autoflow-save', schemaVersion: SCHEMA_VERSION, gameVersion: GAME_VERSION, savedAt, revision, writer, data };
}

/** Turns anything that claims to be a save into a validated one, or says plainly why not. */
export function readSave(raw: unknown): Loaded {
  if (isLegacy(raw)) return { ok: true, migrated: true, env: envelope(fromLegacy(raw), 0, 'legacy', new Date(0).toISOString()) };
  if (!isObject(raw) || raw.format !== 'autoflow-save') {
    const blue = isObject(raw) && raw.format === 'autoflow-blueprint';
    return { ok: false, code: 'format', why: blue ? 'This is a blueprint, not a save. Import it from the Blueprints page.' : 'This is not an AUTOFLOW save file.' };
  }
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return { ok: false, code: 'damaged', why: 'The save has no readable version number.' };
  if (version > SCHEMA_VERSION) return { ok: false, code: 'future', why: 'This save comes from a newer version of AUTOFLOW. Reload the page to update the game, then try again.' };
  try {
    let data: unknown = raw.data;
    for (let v = version; v < SCHEMA_VERSION; v++) {
      const step = STEPS[v];
      if (!step) return { ok: false, code: 'damaged', why: `Saves of version ${v} cannot be read any more.` };
      data = step(data);
    }
    const clean = saveData(data, 'data');
    const revision = typeof raw.revision === 'number' && Number.isFinite(raw.revision) ? Math.max(0, Math.floor(raw.revision)) : 0;
    const savedAt = typeof raw.savedAt === 'string' && !Number.isNaN(Date.parse(raw.savedAt)) ? raw.savedAt : new Date(0).toISOString();
    const writer = typeof raw.writer === 'string' ? raw.writer.slice(0, 40) : '';
    return { ok: true, migrated: version !== SCHEMA_VERSION, env: envelope(clean, revision, writer, savedAt) };
  } catch (err) {
    return { ok: false, code: 'damaged', why: err instanceof BadData ? `The save is damaged (${err.message}).` : 'The save could not be read.' };
  }
}

export function parseSave(text: string): Loaded {
  try {
    return readSave(JSON.parse(text));
  } catch {
    return { ok: false, code: 'damaged', why: 'The file is not valid JSON. It may be cut short.' };
  }
}
