import { FLOOR_PRICE, FLOOR_SIZES } from '../content/machines';
import type { Problem } from '../core/judge';
import type { Play } from '../game/play';
import type { SandboxTraffic } from '../persistence/schema';
import { button, choices, slider } from './button';
import { forecast } from './chart';
import { Part, h, secs } from './dom';
import { icon } from './icons';
import { inspector, list } from './inspector';
import type { Live } from './inspector';
import type { RailTab, Shell } from './shell';
import { TraceView } from './trace';

const TABS: readonly (readonly [RailTab, string])[] = [['ops', 'Operations'], ['machine', 'Machine'], ['trace', 'Trace']];

/** Groups the same trouble: "Omar never got the welcome email" and nine others like it. */
export function grouped(list: readonly Problem[]): { p: Problem; n: number }[] {
  const by = new Map<string, { p: Problem; n: number }>();
  for (const p of list) {
    const key = `${p.kind}|${p.effect}|${p.machine}|${p.concept}`;
    const g = by.get(key);
    if (g) g.n++;
    else by.set(key, { p, n: 1 });
  }
  return [...by.values()].sort((a, b) => b.n - a.n);
}

/** The one side panel. On a phone the same element is a sheet at the bottom. */
export class Rail extends Part {
  readonly trace: TraceView;
  constructor(private readonly sh: Shell) {
    super('rail', 'aside');
    this.el.setAttribute('aria-label', 'Details');
    this.trace = new TraceView(sh, () => this.refresh());
  }

  protected signature(): string {
    const p = this.sh.game.play;
    if (!p || !this.sh.rail.open) return 'shut';
    const tab = this.sh.rail.tab;
    const own = tab === 'trace' ? this.trace.signature(p) : tab === 'machine' ? `${p.selection?.kind}${p.selection?.id}|${p.maxTier('email')}` : JSON.stringify(p.workspace?.traffic ?? '') + (p.last?.report.problems.length ?? '') + (p.selection?.id ?? '');
    return [tab, p.rev, p.mode, p.last ? p.last.mode + p.last.sim.s.now : '', own].join('#');
  }

  protected render(): Node[] {
    const p = this.sh.game.play;
    if (!p || !this.sh.rail.open) return [];
    const { tab } = this.sh.rail;
    const tabs = h('div', { class: 'rail-tabs', role: 'tablist' }, ...TABS.map(([id, name]) => h('button', { class: 'tab', role: 'tab', k: 'rt-' + id, attr: { type: 'button' }, aria: { selected: tab === id }, click: () => { this.sh.cue('click'); this.sh.showRail(id); } }, name)),
      button({ icon: 'close', aria: 'Close the details panel', k: 'rail-x', cls: 'quiet', act: () => { this.sh.rail.open = false; this.sh.cue('close'); this.sh.refresh(); } }));
    const live: Live = { bind: (el, read) => this.bind(el, read), follow: (f) => this.follow(f) };
    const body = h('div', { class: 'rail-body', data: { scroll: tab }, role: 'tabpanel' });
    const kids = tab === 'ops' ? this.operations(p, live) : tab === 'machine' ? inspector(this.sh, p, live) : this.trace.render(p);
    for (const k of kids) if (k) body.append(k);
    return [tabs, body];
  }

  private operations(p: Play, live: Live): (Node | null)[] {
    return [
      p.workspace && !p.running ? this.generator(p.workspace.traffic) : p.mission && !p.sim ? this.expected(p) : null,
      this.verdict(p), list(this.sh, p, live), p.running ? null : this.site(p),
    ];
  }

  private expected(p: Play): HTMLElement | null {
    const m = p.mission;
    if (!m) return null;
    const sc = p.scenario();
    return h('section', { class: 'block' }, h('h4', {}, 'Expected messages per minute'), forecast(sc.demand, null),
      ...sc.events.filter((e) => e.kind !== 'surge').map((e) => h('p', { class: 'warnline' }, icon('warn', 16), `${e.label}, ${secs(e.to - e.from)}, starting at ${secs(e.from)}`)));
  }

  /** What the last run showed, worst first. */
  private verdict(p: Play): HTMLElement | null {
    const last = p.last;
    if (!last || last.probe || p.sim) return null;
    const { report } = last;
    const what = last.mode === 'test' ? 'Test batch' : 'Last shift';
    const groups = grouped(report.problems).slice(0, 4);
    return h('section', { class: 'block' }, h('h4', {}, `${what}: ${report.handled.ok} of ${report.handled.of} handled`),
      ...groups.map((g) => h('div', { class: 'trouble' }, h('b', {}, g.p.text + (g.n > 1 ? `, and ${g.n - 1} more` : '')), h('p', {}, g.p.cause),
        button({ label: 'Follow this message', k: `tr-${g.p.root}-${g.p.kind}`, cls: 'link', act: () => { p.focus = g.p.root; this.sh.showRail('trace'); } }))),
      groups.length === 0 ? h('p', { class: 'fine' }, icon('check', 16), 'Everyone got exactly what they needed.') : null,
      this.sh.game.outcome && last.mode === 'operate' ? button({ icon: 'chart', label: 'Open the shift report', k: 'rep', act: () => this.sh.game.setCover('results') }) : null);
  }

  private site(p: Play): HTMLElement {
    const next = FLOOR_SIZES[p.graph.floor + 1];
    const more = p.graph.floor < p.maxFloor && next;
    return h('section', { class: 'block acts' },
      more ? button({ icon: 'grow', label: `Bigger floor, ${FLOOR_PRICE} CR`, k: 'grow', title: `Grow to ${next[0]} by ${next[1]} tiles`, off: p.left < FLOOR_PRICE ? 'Not enough budget' : false, act: () => { p.expand(); } }) : null,
      button({ icon: 'plan', label: 'Blueprints', k: 'plans', act: () => this.sh.plans() }),
      button({ icon: 'trash', label: 'Clear floor', k: 'clear', cls: 'danger', act: () => this.sh.ask('Clear the floor?', 'Everything you placed goes back to the shelf at full price. Undo brings it back.', 'Clear floor', () => p.clear(), true) }));
  }

  /** The sandbox's own weather machine. */
  private generator(t: SandboxTraffic): HTMLElement {
    const done = (): void => { this.sh.game.touch(); this.refresh(); };
    const mix = ([['lead', 'Buyers with an address'], ['ask', 'Buyers without one'], ['support', 'Complaints'], ['spam', 'Spam'], ['dup', 'Double deliveries']] as const)
      .map(([k, label]) => slider({ label, k: 'mix-' + k, min: 0, max: 10, step: 1, value: t.mix[k], show: (v) => (v === 0 ? 'none' : String(v)), set: (v) => { t.mix[k] = v; done(); } }));
    const chip = <K extends string>(set: Record<K, boolean>, k: K, label: string, keepOne: boolean): HTMLElement => button({
      label, k: 'gen-' + k, cls: 'chip', pressed: set[k], act: () => {
        if (keepOne && set[k] && Object.values(set).filter(Boolean).length === 1) return this.sh.say('At least one channel has to stay open.', 'bad');
        set[k] = !set[k];
        done();
      },
    });
    const none = Object.values(t.mix).every((v) => v === 0);
    return h('section', { class: 'block' }, h('h4', {}, 'Traffic'),
      slider({ label: 'Messages per minute', k: 'g-rate', min: 5, max: 120, step: 5, value: t.rate, show: String, set: (v) => { t.rate = v; done(); } }),
      h('div', { class: 'field' }, h('span', { class: 'field-top' }, 'Length'), choices('Length', 'g-min', [[1, '1 min'], [2, '2 min'], [3, '3 min'], [5, '5 min']], t.minutes, (v) => { t.minutes = v; done(); })),
      h('div', { class: 'field' }, h('span', { class: 'field-top' }, 'Channels'), h('div', { class: 'chips' }, chip(t.channels, 'gmail', 'Gmail', true), chip(t.channels, 'whatsapp', 'WhatsApp', true), chip(t.channels, 'telegram', 'Telegram', true), chip(t.channels, 'form', 'Web Form', true))),
      h('div', { class: 'field' }, h('span', { class: 'field-top' }, 'Trouble'), h('div', { class: 'chips' }, chip(t.events, 'surge', 'Flash sale', false), chip(t.events, 'spamwave', 'Spam wave', false), chip(t.events, 'outage', 'Email outage', false), chip(t.events, 'throttle', 'Email limit', false))),
      h('details', { attr: { ...(this.mixOpen ? { open: '' } : {}) }, on: { toggle: (e) => { if (e.target instanceof HTMLDetailsElement) this.mixOpen = e.target.open; } } }, h('summary', {}, 'Who writes'), ...mix),
      none ? h('p', { class: 'warnline' }, icon('warn', 16), 'Nobody writes with this mix.') : null,
      h('div', { class: 'row' }, button({ label: 'Different crowd', k: 'g-seed', cls: 'link', title: 'Same traffic, new people', act: () => { t.seed = (t.seed * 48271 + 11) % 999983; this.sh.say('New customers next time.'); done(); } })));
  }
  private mixOpen = false;
}
