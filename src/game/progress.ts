import { MISSIONS, opensAfter } from '../content/missions';
import type { Mission } from '../content/missions';
import { techById } from '../content/tech';
import { MEDALS } from '../core/grade';
import type { Medal, Report } from '../core/grade';
import { firstReward } from '../persistence/migrate';
import type { Best, SaveData } from '../persistence/schema';

export type Gain = { label: string; credits: number };
const BONUS: Partial<Record<Medal, number>> = { silver: 50, gold: 100 };

export const isDone = (d: SaveData, id: string): boolean => Object.hasOwn(d.campaign.completed, id);
export const isOpen = (d: SaveData, m: Mission): boolean => {
  const before = opensAfter(m);
  return isDone(d, m.id) || !before || isDone(d, before.id);
};
export const nextMission = (d: SaveData): Mission | null => MISSIONS.find((m) => !isDone(d, m.id)) ?? null;
/** The contract the player has reached, counting from one; past the last when all are done. */
export const stageOf = (d: SaveData): number => MISSIONS.filter((m) => isDone(d, m.id)).length + 1;
/** Side rooms open one by one, so the first visit to the map offers one thing: the next level. */
export type Extra = 'tech' | 'sandbox' | 'blueprints';
export function extraOpen(d: SaveData, id: Extra): boolean {
  const done = stageOf(d) - 1;
  if (id === 'tech') return done >= 1 || d.campaign.unlocked.length > 0;
  return done >= 3 || (id === 'sandbox' ? d.sandboxWorkspaces.length > 0 : d.blueprints.length > 0);
}
export const allDone = (d: SaveData): boolean => nextMission(d) === null;
export const rankOf = (m: Medal): number => MEDALS.indexOf(m);

function pay(d: SaveData, id: string, label: string, credits: number, out: Gain[]): void {
  if (d.campaign.rewardIds.includes(id)) return;
  d.campaign.rewardIds.push(id);
  d.campaign.credits += credits;
  out.push({ label, credits });
}

/** Better medal first, then faster answers, then lower cost. */
function better(a: Best, b: Best | null): boolean {
  if (!b || a.rev !== b.rev) return true;
  if (a.medal !== b.medal) return rankOf(a.medal) > rankOf(b.medal);
  return a.p95 !== b.p95 ? a.p95 < b.p95 : a.cost < b.cost;
}

/** Books a passed shift: record, reward and medal bonuses, each paid only once ever. */
export function bank(d: SaveData, m: Mission, r: Report): { gains: Gain[]; record: boolean } {
  const gains: Gain[] = [];
  if (!r.passed || !r.medal) return { gains, record: false };
  const best: Best = { medal: r.medal, p95: Math.round(r.p95), cost: r.capital + r.running, satisfaction: Math.round(r.satisfaction ?? 100), rev: m.rev };
  const old = d.campaign.completed[m.id];
  const record = better(best, old?.best ?? null);
  const stepUp = rankOf(r.medal) + 1 - (old?.best ? rankOf(old.best.medal) + 1 : 0);
  d.campaign.completed[m.id] = { legacyStars: old?.legacyStars ?? 0, shifts: (old?.shifts ?? 0) + 1, best: record ? best : old?.best ?? best };
  pay(d, firstReward(m.id), 'Contract finished', m.reward, gains);
  for (const medal of MEDALS) {
    const bonus = BONUS[medal];
    if (bonus && rankOf(r.medal) >= rankOf(medal)) pay(d, `${medal}:${m.id}`, `First ${medal} medal`, bonus, gains);
  }
  if (!old) d.campaign.reputation += 10;
  if (stepUp > 0) d.campaign.reputation += 5 * stepUp;
  return { gains, record };
}

export type Purchase = 'ok' | 'owned' | 'poor' | 'unknown';
export function buy(d: SaveData, id: string): Purchase {
  const t = techById(id);
  if (!t) return 'unknown';
  if (d.campaign.unlocked.includes(id)) return 'owned';
  if (d.campaign.credits < t.price) return 'poor';
  d.campaign.credits -= t.price;
  d.campaign.unlocked.push(id);
  return 'ok';
}
export const owns = (d: SaveData, id: string): boolean => d.campaign.unlocked.includes(id);
