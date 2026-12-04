import { app } from './apps';
import type { FlowRun } from './state';

/**
 * Stars on the result screen. Solving earns the first; the other two reward doing it the
 * way a good automation engineer would: right first time, and with no part left idle.
 * Rows, not branches: a new star is a new row.
 */
export type StarId = 'solved' | 'first' | 'lean';
export type Star = { id: StarId; label: string; got: boolean };

type Rule = { id: StarId; label: string; test(r: FlowRun, failedRuns: number): boolean };

const RULES: readonly Rule[] = [
  { id: 'solved', label: 'Every message handled', test: (r) => Boolean(r.result?.pass) },
  { id: 'first', label: 'Right on the first run', test: (r, failed) => Boolean(r.result?.pass) && failed === 0 },
  {
    id: 'lean', label: 'No idle parts',
    test: (r) => Boolean(r.result?.pass) && r.nodes.every((n) => app(n.app).kind === 'trigger' || r.busy.includes(n.id)),
  },
];

/** Ticks before the first star lands, then between stars. */
export const STAR_AT = 16;
export const STAR_GAP = 12;

export function rate(r: FlowRun, failedRuns: number): Star[] {
  return RULES.map((s) => ({ id: s.id, label: s.label, got: s.test(r, failedRuns) }));
}

export const starCount = (stars: readonly Star[]): number => stars.filter((s) => s.got).length;

/** The tick at which star `k` lands on the result screen. */
export const starTick = (k: number): number => STAR_AT + k * STAR_GAP;
