import type { Goal, Mission } from '../content/missions';
import { def } from '../content/machines';
import { MEDALS, MEDAL_RULES } from '../core/grade';
import type { Report } from '../core/grade';
import type { Problem } from '../core/judge';
import type { Outcome } from '../game/game';
import type { Play } from '../game/play';
import { button } from './button';
import { Part, h } from './dom';
import { icon, medal, portrait } from './icons';
import type { IconName } from './icons';
import { grouped } from './rail';
import { reportDetails } from './report';
import type { Shell } from './shell';

/** What stands between the player and the floor: the incident, the job card, the result. */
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
    if (g.cover === 'results' && g.outcome) return [this.sheet('Result', 'results', this.results(p, g.outcome))];
    if (!p.mission) return [];
    return g.cover === 'incident' ? [this.incident(p, p.mission)] : [this.sheet(p.mission.title, 'brief', this.brief(p, p.mission))];
  }

  private sheet(label: string, cls: string, kids: (Node | null)[]): HTMLElement {
    const box = h('section', { class: 'sheet ' + cls, role: 'dialog', aria: { label }, attr: { tabindex: '-1' }, data: { scroll: cls } });
    for (const k of kids) if (k) box.append(k);
    return box;
  }

  /** The client watches it go wrong. A face, one line, and a counter that climbs. */
  private incident(p: Play, m: Mission): HTMLElement {
    const hurt = h('b');
    const box = h('div', { class: 'hurt' }, icon('people', 22), hurt);
    this.follow(() => {
      const t = p.score();
      hurt.textContent = t ? `${t.wrong} of ${t.total} let down` : '';
      box.classList.toggle('bad', !!t && t.wrong > 0);
    });
    return h('div', { class: 'incident' }, portrait(m.client, 96, true), h('div', { class: 'speech' }, h('p', {}, m.incident), box),
      button({ icon: 'next', label: 'Skip', k: 'skip', first: true, cls: 'chunky', act: () => { this.sh.cue('click'); this.sh.hush(); this.sh.game.endIncident(); } }));
  }

  private brief(p: Play, m: Mission): (Node | null)[] {
    const trouble = p.scenario().events.filter((e) => e.kind !== 'surge');
    const chip = (i: IconName, text: string, cls = ''): HTMLElement => h('span', { class: 'chip-fact ' + cls }, icon(i, 20), h('b', {}, text));
    const goal = (i: Goal['icon'] | 'clock', text: string): HTMLElement => h('li', {}, h('i', {}, icon(i, 30)), h('span', {}, text));
    const extra = m.targets.urgent ? goal('clock', 'Complaints first') : m.targets.onTime > 0 && p.stage > 2 ? goal('clock', `${m.targets.onTime}% in time`) : null;
    return [
      h('header', {}, portrait(m.client, 104), h('div', {}, h('em', {}, `Level ${m.number}`), h('h2', {}, m.title))),
      h('p', { class: 'speech' }, m.ask),
      h('ul', { class: 'jobs' }, ...m.goals.map((g) => goal(g.icon, g.text)), extra),
      p.stage > 1 ? h('div', { class: 'chip-facts' }, chip('coin', `${m.budget} to spend`), ...trouble.map((e) => chip('warn', e.label, 'alarm'))) : null,
      m.introduces.length ? h('div', { class: 'fresh' }, h('em', {}, 'New'), ...m.introduces.map((t) => this.photo(t))) : null,
      h('footer', {}, button({ icon: 'play', label: 'Let\'s go', k: 'go', cls: 'go', first: true, act: () => { this.sh.cue('run'); this.sh.game.startBuilding(); this.sh.frame(); } })),
    ];
  }
  private photo(t: Mission['introduces'][number]): HTMLElement {
    const img = this.sh.thumbs[t];
    return h('figure', {}, img ? h('img', { attr: { src: img, alt: '' } }) : null, h('figcaption', {}, def(t).name));
  }

  private results(p: Play, o: Outcome): (Node | null)[] {
    const r = o.run.report;
    const m = p.mission;
    const passed = r.passed || !m;
    const more = p.stage > 2 || !m ? reportDetails(o, m ? this.sh.game.beforeOf(m) : null) : null;
    return passed ? [...this.won(p, o, m), more, this.choices(p, true, m)] : [...this.lost(p, r, m), more, this.choices(p, false, m)];
  }

  private won(p: Play, o: Outcome, m: Mission | null): (Node | null)[] {
    const r = o.run.report;
    if (!m) return [h('header', { class: 'won' }, h('div', {}, h('h2', {}, `${r.handled.ok} of ${r.handled.of} handled`)))];
    const coins = o.gains.reduce((n, g) => n + g.credits, 0);
    return [
      h('header', { class: 'won' }, medal(r.medal, 116), h('div', {}, h('em', {}, o.replay ? 'New crowd' : `Level ${m.number}`), h('h2', {}, o.replay ? 'It holds up!' : 'Done!'), o.record && !o.firstFinish ? h('span', { class: 'best' }, 'New best') : null)),
      h('div', { class: 'said' }, portrait(m.client, 64), h('p', { class: 'speech' }, m.thanks)),
      p.stage > 1 ? this.meters(r) : null,
      coins > 0 ? h('div', { class: 'coins-won', title: o.gains.map((g) => `${g.label}: ${g.credits}`).join(', ') }, icon('coin', 30), h('b', {}, `+${coins}`)) : null,
    ];
  }

  /** Speed, cost, punctuality: a bar each, with a notch where silver and gold begin. */
  private meters(r: Report): HTMLElement {
    const { silver, gold } = MEDAL_RULES;
    const next = r.medal ? MEDALS[MEDALS.indexOf(r.medal) + 1] : undefined;
    const rule = next === 'gold' ? gold : silver;
    const bar = (i: IconName, label: string, v: number, s: number, g: number, need: number): HTMLElement => h('div', { class: 'meter' + (next && v < need ? ' short' : ''), role: 'img', aria: { label: `${label} ${Math.floor(v)} of 100${s ? `, silver at ${s}` : ''}, gold at ${g}` } },
      icon(i, 22), h('span', {}, label), h('div', { class: 'gauge-bar' }, h('i', { style: `width:${v}%` }), s ? h('u', { style: `left:${s}%` }) : null, h('u', { class: 'g', style: `left:${g}%` })));
    return h('div', { class: 'meters' }, bar('bolt', 'Fast', r.speed, silver.speed, gold.speed, rule.speed), bar('coin', 'Thrifty', r.efficiency, silver.efficiency, gold.efficiency, rule.efficiency),
      bar('clock', 'In time', r.satisfaction ?? 100, 0, gold.satisfaction, rule.satisfaction));
  }

  private lost(p: Play, r: Report, m: Mission | null): (Node | null)[] {
    const worst = grouped(r.problems)[0];
    return [
      h('header', { class: 'lost' }, m ? portrait(m.client, 96, true) : null, h('div', {}, h('em', {}, 'Not yet'), h('h2', {}, `${r.handled.ok} of ${r.handled.of} happy`), h('div', { class: 'gauge-bar' }, h('i', { style: `width:${(100 * r.handled.ok) / Math.max(1, r.handled.of)}%` })))),
      worst ? h('div', { class: 'trouble' }, icon('warn', 24), h('div', {}, h('b', {}, worst.p.text), worst.n > 1 ? h('span', {}, `and ${worst.n - 1} more`) : null),
        button({ label: 'Show me', k: 'r-show', cls: 'small', act: () => this.show(p, worst.p) })) : h('div', { class: 'trouble' }, icon('clock', 24), h('div', {}, h('b', {}, this.slowness(r, m)))),
    ];
  }

  /** Everyone was handled, and it still was not enough: say which clock ran out. */
  private slowness(r: Report, m: Mission | null): string {
    const u = r.urgent;
    const need = m?.targets.urgent;
    if (!r.drained) return 'Letters were still waiting at closing time.';
    if (u && need && u.of > 0 && (100 * u.ok) / u.of < need.pct) return `Only ${u.ok} of ${u.of} complaints in time.`;
    return `Too slow: ${Math.round(r.satisfaction ?? 0)}% in time, ${m?.targets.onTime ?? 0}% needed.`;
  }

  /** From the report straight to the spot on the floor. Patch explains it there, if Patch is allowed to. */
  private show(p: Play, x: Problem): void {
    this.sh.cue('click');
    this.sh.game.setCover(null);
    if (this.sh.guided) return;
    p.focus = x.root;
    this.sh.showRail('trace');
  }

  private choices(p: Play, passed: boolean, m: Mission | null): HTMLElement {
    const g = this.sh.game;
    const back = (): void => { this.sh.cue('click'); g.setCover(null); };
    if (passed && m) return h('footer', {}, button({ icon: 'wrench', label: 'Improve', k: 'r-back', cls: 'chunky', act: back }), button({ icon: 'next', label: 'Next', k: 'r-next', cls: 'go', first: true, act: () => { this.sh.cue('click'); g.afterResults(); } }));
    return h('footer', {}, button({ icon: 'undo', label: 'Run again', k: 'r-again', cls: 'chunky', act: () => { g.setCover(null); p.operate(); } }), button({ icon: 'wrench', label: m ? 'Fix it' : 'Back', k: 'r-back', cls: 'go', first: true, act: back }));
  }
}
