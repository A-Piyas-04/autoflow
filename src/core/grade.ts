import { tally } from './judge';
import type { Problem } from './judge';
import type { Effect, Graph, Scenario, SimState } from './types';

export type Medal = 'bronze' | 'silver' | 'gold';
export const MEDALS: readonly Medal[] = ['bronze', 'silver', 'gold'];

export type Targets = {
  /** p95 response time that scores 100 for speed, in ms. */
  readonly p95: number;
  /** Equipment plus running cost that scores 100 for efficiency. */
  readonly cost: number;
  /** Share of customers answered in time that a pass needs, 0 to 100. */
  readonly onTime: number;
  /** One kind of answer that has its own, stricter gate. */
  readonly urgent?: { readonly effect: Effect; readonly pct: number };
};
export const MEDAL_RULES = {
  silver: { speed: 70, efficiency: 70, satisfaction: 0 },
  gold: { speed: 90, efficiency: 85, satisfaction: 95 },
} as const;

export type Ratio = { ok: number; of: number };
export type Report = {
  passed: boolean;
  medal: Medal | null;
  drained: boolean;
  seconds: number;
  handled: Ratio;
  /** Null when no customer needed an answer. */
  onTime: Ratio | null;
  urgent: Ratio | null;
  satisfaction: number | null;
  speed: number;
  efficiency: number;
  p95: number;
  mean: number;
  capital: number;
  running: number;
  byEffect: { effect: Effect; p95: number; onTime: Ratio }[];
  problems: Problem[];
};

export function percentile(values: readonly number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)];
}

type Lat = { effect: Effect; ms: number; ok: boolean };

/** Every required answer: how long the customer waited, and whether that was soon enough. */
export function latencies(sc: Scenario, s: SimState): { list: Lat[]; due: number } {
  const list: Lat[] = [];
  let due = 0;
  for (const d of sc.cases) {
    for (const n of d.needs) {
      due++;
      const at = s.cases[d.root].first[n.effect];
      const from = s.times[n.msg];
      if (at >= 0 && from >= 0) list.push({ effect: n.effect, ms: at - from, ok: at - from <= n.within });
    }
  }
  return { list, due };
}

export const runningCost = (s: SimState): number => Math.round(Object.values(s.machines).reduce((n, m) => n + m.cost, 0));

export function gradeRun(g: Graph, sc: Scenario, s: SimState, t: Targets): Report {
  const score = tally(g, sc, s);
  const { list, due } = latencies(sc, s);
  const ms = list.map((l) => l.ms);
  const p95 = percentile(ms, 0.95);
  const running = runningCost(s);
  const total = s.peakCapital + running;
  const speed = Math.min(100, (100 * t.p95) / Math.max(p95, t.p95));
  const efficiency = Math.min(100, (100 * t.cost) / Math.max(total, t.cost));
  const okCount = list.filter((l) => l.ok).length;
  const satisfaction = due > 0 ? (100 * okCount) / due : null;
  const urgent = t.urgent ? share(list.filter((l) => l.effect === t.urgent?.effect)) : null;
  const inTime = (satisfaction ?? 100) >= t.onTime && (!urgent || urgent.of === 0 || (100 * urgent.ok) / urgent.of >= (t.urgent?.pct ?? 0));
  const passed = s.over === 'drained' && score.wrong === 0 && score.right === score.total && inTime;
  const effects = [...new Set(list.map((l) => l.effect))];
  return {
    passed, medal: passed ? medalFor(speed, efficiency, satisfaction ?? 100) : null, drained: s.over === 'drained', seconds: s.now / 1000,
    handled: { ok: score.right, of: score.total }, onTime: due > 0 ? { ok: okCount, of: due } : null, urgent, satisfaction, speed, efficiency, p95,
    mean: ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0, capital: s.peakCapital, running,
    byEffect: effects.map((effect) => {
      const own = list.filter((l) => l.effect === effect);
      return { effect, p95: percentile(own.map((l) => l.ms), 0.95), onTime: share(own) };
    }),
    problems: score.list,
  };
}

const share = (list: readonly Lat[]): Ratio => ({ ok: list.filter((l) => l.ok).length, of: list.length });

function medalFor(speed: number, efficiency: number, satisfaction: number): Medal {
  const { gold, silver } = MEDAL_RULES;
  if (speed >= gold.speed && efficiency >= gold.efficiency && satisfaction >= gold.satisfaction) return 'gold';
  return speed >= silver.speed && efficiency >= silver.efficiency ? 'silver' : 'bronze';
}
