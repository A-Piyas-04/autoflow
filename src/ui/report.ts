import type { Ratio, Report } from '../core/grade';
import type { Outcome } from '../game/game';
import { queueCurve } from './chart';
import { h, secs } from './dom';

const EFFECT = { email: 'Welcome email', crm: 'CRM entry', alert: 'Team alerted', reply: 'Asked for address' } as const;
const share = (x: Ratio | null): string => (x ? `${x.ok} of ${x.of}` : 'none due');
const slow = (r: Report): string => (r.p95 > 0 ? secs(r.p95) : 'no answers');

/** The numbers behind a result, for players who want them. Closed until asked for. */
export function reportDetails(o: Outcome, before: Report | null): HTMLElement {
  const r = o.run.report;
  const { sim } = o.run;
  const head = (...names: string[]): HTMLElement => h('thead', {}, h('tr', {}, h('td'), ...names.map((n) => h('th', { attr: { scope: 'col' } }, n))));
  const row = (label: string, ...cells: string[]): HTMLElement => h('tr', {}, h('th', { attr: { scope: 'row' } }, label), ...cells.map((c) => h('td', {}, c)));
  return h('details', { class: 'numbers' }, h('summary', { k: 'r-more' }, 'Numbers'),
    queueCurve(sim.s.samples, sim.sc.demand, Math.max(sim.s.now, 1)),
    before ? h('table', { class: 'impact' }, head('Before', 'Now'), h('tbody', {},
      row('Customers handled', share(before.handled), share(r.handled)), row('Answered in time', share(before.onTime), share(r.onTime)), row('Slowest answers', slow(before), slow(r)))) : null,
    r.byEffect.length ? h('table', { class: 'impact' }, head('In time', '95% within'), h('tbody', {}, ...r.byEffect.map((e) => row(EFFECT[e.effect], share(e.onTime), secs(e.p95))))) : null,
    h('p', { class: 'fine' }, `Machines ${r.capital}, running cost ${Math.round(r.running)}.`));
}
