import type { KindId } from '../../data/kinds';
import { chipsFor } from '../../data/kinds';
import type { Rng } from '../../core/rng';
import type { LineState } from './grid';
import { INLET } from './grid';
import { makeParcel } from './parcel';
import type { WaveConfig } from './waves';

export const PREVIEW = 3;
const JAM_TICKS = 3;

export type SpawnState = { since: number; pending: number; queue: KindId[] };

export const newSpawner = (): SpawnState => ({ since: 0, pending: 0, queue: [] });

export function refill(sp: SpawnState, cfg: WaveConfig, rng: Rng): void {
  while (sp.queue.length < PREVIEW) sp.queue.push(rng.pick(cfg.kinds));
}

function emit(s: LineState, sp: SpawnState, cfg: WaveConfig, rng: Rng): boolean {
  if (s.cells[INLET].parcel !== null) return false;
  refill(sp, cfg, rng);
  const kind = sp.queue.shift() ?? 'order';
  refill(sp, cfg, rng);
  const p = makeParcel(s.nextId++, kind, chipsFor(kind, cfg.wave), INLET);
  s.cells[INLET].parcel = p;
  s.parcels.push(p);
  s.events.push({ t: 'spawn', cell: INLET });
  s.jamTicks = 0;
  s.jamStruck = false;
  return true;
}

/**
 * Runs after movement, so the inlet has had its chance to clear. A blocked inlet jams,
 * and three consecutive jammed ticks cost one strike per episode.
 */
export function spawnTick(s: LineState, sp: SpawnState, cfg: WaveConfig, rng: Rng): void {
  if (sp.pending > 0) {
    if (emit(s, sp, cfg, rng)) sp.pending--;
    return;
  }
  sp.since++;
  if (sp.since < cfg.spawnEvery) return;
  if (emit(s, sp, cfg, rng)) {
    sp.since = 0;
    if (cfg.rushChance > 0 && rng.chance(cfg.rushChance)) sp.pending = 1;
    return;
  }
  s.jamTicks++;
  if (s.jamTicks >= JAM_TICKS && !s.jamStruck) {
    s.jamStruck = true;
    s.events.push({ t: 'jam' });
  }
}
