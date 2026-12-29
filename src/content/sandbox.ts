import type { SandboxTraffic } from '../persistence/schema';
import { emptyGraph, place } from '../core/graph';
import { buildSample, buildShift } from '../core/traffic';
import type { TrafficPlan, Wave } from '../core/traffic';
import type { Channel, Graph, Scenario, ServiceEvent } from '../core/types';
import type { Kind } from './messages';

const CHANNELS: readonly Channel[] = ['gmail', 'whatsapp', 'telegram', 'form'];

/** Turns the generator's switches into the same kind of shift a contract runs. */
export function sandboxShift(t: SandboxTraffic): Scenario {
  const total = t.minutes * 60000;
  const at = (part: number): number => Math.round((total * part) / 1000) * 1000;
  const mix: Partial<Record<Kind, number>> = { lead: t.mix.lead, ask: t.mix.ask, support: t.mix.support, spam: t.mix.spam, dup: t.mix.dup };
  const channels: Partial<Record<Channel, number>> = {};
  for (const c of CHANNELS) if (t.channels[c]) channels[c] = 1;
  const wave = (label: string, ms: number, rate: number, m = mix): Wave => ({ label, ms, perMin: rate, mix: m });
  const waves = [
    wave('Warm-up', at(0.25), t.rate * 0.7), wave(t.events.surge ? 'Flash sale' : 'Steady', at(0.25), t.rate * (t.events.surge ? 2 : 1)),
    wave(t.events.spamwave ? 'Spam wave' : 'Steady', at(0.25), t.rate, t.events.spamwave ? { ...mix, spam: 12 } : mix), wave('Wind-down', at(0.25), t.rate * 0.7),
  ];
  const events: ServiceEvent[] = [];
  const add = (on: boolean, e: Omit<ServiceEvent, 'limit'>, limit = 0): void => { if (on) events.push({ ...e, limit }); };
  add(t.events.surge, { kind: 'surge', service: null, from: at(0.25), to: at(0.5), label: 'Flash sale' });
  add(t.events.spamwave, { kind: 'spamwave', service: null, from: at(0.5), to: at(0.75), label: 'Spam wave' });
  add(t.events.outage, { kind: 'outage', service: 'email', from: at(0.35), to: at(0.35) + 12000, label: 'Email service down' });
  add(t.events.throttle, { kind: 'throttle', service: 'email', from: at(0.6), to: at(0.85), label: 'Email limited to 20 a minute' }, 20);
  return buildShift({ ...SANDBOX_PLAN, seed: t.seed, channels, waves, events, grace: 60000 });
}

/** A new free floor: the four sources down the left side, everything else up to the player. */
export function sandboxGraph(): Graph {
  let g = emptyGraph(2);
  ([['gmail', 0], ['whatsapp', 2], ['telegram', 3], ['form', 5]] as const).forEach(([type, y]) => {
    const e = place(g, { type, x: 0, y, fixed: true, base: 1 });
    if (e.ok) g = e.graph;
  });
  return g;
}

/** What the sandbox counts as good service: everyone answered, filed and heard. */
export const SANDBOX_PLAN: TrafficPlan = {
  trade: 'gym', seed: 1, channels: {}, waves: [], events: [], grace: 45000,
  policy: { welcome: true, crm: true, ask: true, alert: true, within: { email: 30000, crm: 30000, reply: 30000, alert: 15000 } },
};
const SAMPLE: readonly (readonly [Kind, Channel])[] = [['lead', 'gmail'], ['ask', 'whatsapp'], ['support', 'telegram'], ['spam', 'form'], ['lead', 'whatsapp']];
export const sandboxSample = (seed: number): Scenario => buildSample({ ...SANDBOX_PLAN, seed }, SAMPLE);
