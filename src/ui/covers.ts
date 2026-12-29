import { CLIENTS } from '../content/missions';
import type { Mission } from '../content/missions';
import { def } from '../content/machines';
import { MEDALS, MEDAL_RULES } from '../core/grade';
import type { Ratio, Report } from '../core/grade';
import type { Outcome } from '../game/game';
import type { Play } from '../game/play';
import { button } from './button';
import { forecast, queueCurve } from './chart';
import { Part, cr, h, pct, secs } from './dom';
import { icon, medal, portrait } from './icons';
import { grouped } from './rail';
import type { Shell } from './shell';

const EFFECT = { email: 'Welcome email', crm: 'CRM record', alert: 'Team alerted', reply: 'Asked for address' } as const;

const share = (x: Ratio | null): string => (x ? `${x.ok} of ${x.of}` : 'none due');
const slow = (r: Report): string => (r.p95 > 0 ? secs(r.p95) : 'no answers');

/** What stands between the player and the floor: the incident, the brief, the report. */
export class Covers extends Part {
  constructor(private readonly sh: Shell) { super('covers'); }

  protected signature(): string {
    const g = this.sh.game;
    return g.screen === 'play' ? [g.cover, g.play?.mission?.id, g.outcome?.run.sim.s.now].join('|') : '';
  }

  protected render(): Node[] {
    const g = this.sh.game;
    const p = g.play;
    if (g.screen !== 'play' || !p || !g.cover) return [];
    if (g.cover === 'results' && g.outcome) return [this.sheet('Shift report', 'results', this.results(p, g.outcome))];
    if (!p.mission) return [];
    return g.cover === 'incident' ? [this.incident(p, p.mission)] : [this.sheet(p.mission.title, 'brief', this.brief(p, p.mission))];
  }

  private sheet(label: string, cls: string, kids: (Node | null)[]): HTMLElement {
    const box = h('section', { class: 'sheet ' + cls, role: 'dialog', aria: { label }, attr: { tabindex: '-1' } });
    for (const k of kids) if (k) box.append(k);
    return box;
  }

  private incident(p: Play, m: Mission): HTMLElement {
    const hurt = h('b');
    this.follow(() => {
      const t = p.score();
      hurt.textContent = t && t.wrong > 0 ? `${t.wrong} of ${t.total} customers let down` : 'Watch what happens today';
    });
    return h('div', { class: 'incident' }, h('div', {}, h('p', {}, m.incident), hurt),
      button({ icon: 'next', label: 'Skip', k: 'skip', first: true, act: () => { this.sh.cue('click'); this.sh.game.endIncident(); } }));
  }

  private brief(p: Play, m: Mission): (Node | null)[] {
    const c = CLIENTS[m.client];
    const sc = p.scenario();
    const trouble = sc.events.filter((e) => e.kind !== 'surge');
    return [
      h('div', { class: 'client' }, portrait(m.client, 72), h('div', {}, h('h2', {}, m.title), h('span', {}, `${c.owner}, ${c.role.toLowerCase()} at ${c.name}`))),
      h('p', {}, m.brief), h('blockquote', {}, m.quote),
      h('h3', {}, 'What has to happen'), h('ul', { class: 'ticks' }, ...m.goals.map((g) => h('li', {}, icon('flag', 16), g)),
        m.targets.onTime > 0 ? h('li', {}, icon('clock', 16), `At least ${m.targets.onTime}% of answers arrive in time.`) : null,
        m.targets.urgent ? h('li', {}, icon('bell', 16), `${m.targets.urgent.pct}% of complaints reach the team in time.`) : null),
      h('div', { class: 'facts' }, h('div', {}, h('span', {}, 'Equipment budget'), h('b', {}, cr(m.budget))), h('div', {}, h('span', {}, 'Reward'), h('b', {}, cr(m.reward))),
        h('div', { class: 'wide' }, h('span', {}, 'Messages per minute'), forecast(sc.demand, null))),
      ...trouble.map((e) => h('p', { class: 'warnline' }, icon('warn', 16), `Expect trouble: ${e.label.toLowerCase()} for ${secs(e.to - e.from)}.`)),
      m.introduces.length ? h('p', { class: 'fresh' }, 'New on the shelf: ', h('b', {}, m.introduces.map((t) => def(t).name).join(', '))) : null,
      h('footer', {}, button({ icon: 'wrench', label: 'Start building', k: 'go', cls: 'primary big', first: true, act: () => { this.sh.cue('run'); this.sh.game.startBuilding(); this.sh.frame(); } })),
    ];
  }

  private results(p: Play, o: Outcome): (Node | null)[] {
    const r = o.run.report;
    const m = p.mission;
    const sim = o.run.sim;
    const passed = r.passed || !m;
    const head = !m ? 'Shift over' : r.passed ? (o.replay ? 'It holds up with a new crowd' : `${CLIENTS[m.client].name} runs by itself`) : 'Not there yet';
    return [
      h('div', { class: 'verdict ' + (passed ? 'pass' : 'fail') }, m ? medal(r.medal, 64) : null, h('div', {}, h('h2', {}, head), h('p', {}, this.line(r, m)))),
      m ? this.impact(r, this.sh.game.beforeOf(m)) : null, m && r.passed ? this.medals(r) : this.troubles(p, r),
      queueCurve(sim.s.samples, sim.sc.demand, Math.max(sim.s.now, 1)), this.effects(r),
      o.gains.length ? h('ul', { class: 'gains' }, ...o.gains.map((g) => h('li', {}, icon('coin', 16), g.label, h('b', {}, '+' + cr(g.credits))))) : null,
      o.record ? h('p', { class: 'fine' }, icon('flag', 16), 'Your best shift on this contract so far.') : null,
      this.choices(p, passed, m),
    ];
  }

  private line(r: Report, m: Mission | null): string {
    if (!m) return `${r.handled.ok} of ${r.handled.of} customers fully handled.`;
    if (r.passed) return m.thanks;
    if (r.problems.length > 0) return `${r.handled.of - r.handled.ok} of ${r.handled.of} customers did not get what they needed. Your floor is kept as it is.`;
    if (!r.drained) return 'Messages were still waiting when the day ended. Your floor is kept as it is.';
    const u = r.urgent;
    const need = m.targets.urgent;
    if (u && need && u.of > 0 && (100 * u.ok) / u.of < need.pct) return `Only ${u.ok} of ${u.of} complaints reached the team in time. ${need.pct}% have to.`;
    return `Everyone was handled, but only ${pct(r.satisfaction)} in time. ${m.targets.onTime}% have to be. Look for the longest line.`;
  }

  /** The client's day before, and with this system. */
  private impact(r: Report, b: Report): HTMLElement {
    const row = (label: string, before: string, after: string): HTMLElement => h('tr', {}, h('th', { attr: { scope: 'row' } }, label), h('td', {}, before), h('td', {}, after));
    return h('table', { class: 'impact' }, h('thead', {}, h('tr', {}, h('td'), h('th', { attr: { scope: 'col' } }, 'Before you came'), h('th', { attr: { scope: 'col' } }, 'This shift'))),
      h('tbody', {}, row('Customers handled', `${b.handled.ok} of ${b.handled.of}`, `${r.handled.ok} of ${r.handled.of}`),
        row('Answered in time', share(b.onTime), share(r.onTime)), row('Slowest answers', slow(b), slow(r))));
  }
  private medals(r: Report): HTMLElement {
    const bar = (label: string, v: number, silver: number, gold: number): HTMLElement => h('div', { class: 'gauge' }, h('span', {}, label), h('div', { class: 'gauge-bar' }, h('i', { style: `width:${v}%` }), silver ? h('u', { style: `left:${silver}%`, title: `Silver at ${silver}` }) : null, h('u', { class: 'g', style: `left:${gold}%`, title: `Gold at ${gold}` })), h('b', {}, String(Math.floor(v))));
    const { silver, gold } = MEDAL_RULES;
    const next = r.medal ? MEDALS[MEDALS.indexOf(r.medal) + 1] : undefined;
    const rule = next === 'gold' ? gold : silver;
    const short: string[] = [];
    if (next && r.speed < rule.speed) short.push('faster answers');
    if (next && r.efficiency < rule.efficiency) short.push('a cheaper system');
    if (next && (r.satisfaction ?? 100) < rule.satisfaction) short.push('more answers in time');
    return h('div', { class: 'gauges' }, bar('Speed', r.speed, silver.speed, gold.speed), bar('Efficiency', r.efficiency, silver.efficiency, gold.efficiency), bar('In time', r.satisfaction ?? 100, 0, gold.satisfaction),
      h('small', {}, next ? `For ${next}: ${short.join(' and ')}. ` : 'Nothing left to prove here. ', `Slowest answers ${secs(r.p95)}, equipment ${cr(r.capital)}, running cost ${cr(r.running)}.`));
  }

  private troubles(p: Play, r: Report): HTMLElement | null {
    const list = grouped(r.problems).slice(0, 3);
    if (list.length === 0) return null;
    return h('div', {}, ...list.map((g) => h('div', { class: 'trouble' }, h('b', {}, g.p.text + (g.n > 1 ? `, and ${g.n - 1} more like it` : '')), h('p', {}, g.p.cause), h('small', {}, `Look into: ${g.p.concept}`),
      button({ label: 'Follow this message', k: `rf-${g.p.root}-${g.p.kind}`, cls: 'link', act: () => { this.sh.game.setCover(null); p.focus = g.p.root; this.sh.showRail('trace'); } }))));
  }

  private effects(r: Report): HTMLElement | null {
    if (r.byEffect.length === 0) return null;
    return h('table', { class: 'impact slim' }, h('thead', {}, h('tr', {}, h('td'), h('th', { attr: { scope: 'col' } }, 'In time'), h('th', { attr: { scope: 'col' } }, '95% within'))),
      h('tbody', {}, ...r.byEffect.map((e) => h('tr', {}, h('th', { attr: { scope: 'row' } }, EFFECT[e.effect]), h('td', {}, `${e.onTime.ok} of ${e.onTime.of}`), h('td', {}, secs(e.p95))))));
  }

  private choices(p: Play, passed: boolean, m: Mission | null): HTMLElement {
    const g = this.sh.game;
    const again = (): void => { g.setCover(null); p.operate(); };
    const back = (): void => { this.sh.cue('click'); g.setCover(null); };
    if (passed && m) return h('footer', {}, button({ label: 'Improve it', k: 'r-back', act: back }), button({ icon: 'next', label: 'Continue', k: 'r-next', cls: 'primary big', first: true, act: () => { this.sh.cue('click'); g.afterResults(); } }));
    return h('footer', {}, button({ label: 'Run again', k: 'r-again', act: again }), button({ icon: 'wrench', label: m ? 'Fix the floor' : 'Back to the floor', k: 'r-back', cls: 'primary big', first: true, act: back }));
  }
}
