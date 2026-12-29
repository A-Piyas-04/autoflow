import { PORT_NAME, def, isSource } from '../content/machines';
import type { Kind } from '../content/messages';
import { problems, settled } from '../core/judge';
import type { Problem } from '../core/judge';
import { machineOf } from '../core/graph';
import type { CaseDef, Channel } from '../core/types';
import type { Play } from '../game/play';
import { button, choices } from './button';
import { h, secs } from './dom';
import { CHANNEL_ICON, icon } from './icons';
import type { Shell } from './shell';

export type Filter = 'all' | 'bad' | 'open';
const KINDS: readonly (readonly [Kind, string])[] = [
  ['lead', 'Wants to buy, address in the message'], ['ask', 'Wants to buy, no address'], ['support', 'Complaint'], ['spam', 'Spam'], ['dup', 'Same event delivered twice'],
];
const NEED = { email: 'a welcome email', crm: 'a CRM record', alert: 'the team alerted', reply: 'to be asked for an address' } as const;
const SHOWN = 40;

/** Follow single customers through the machines: what happened, where, and why. */
export class TraceView {
  filter: Filter = 'all';
  private kind: Kind = 'lead';
  private channel: Channel = 'gmail';

  constructor(private readonly sh: Shell, private readonly redraw: () => void) {}

  signature(p: Play): string {
    const r = p.shown;
    const s = r?.sim.s;
    const beat = s ? `${s.trace.length > 0 ? s.trace[s.trace.length - 1].t : 0}:${s.trace.length}:${s.cases.reduce((n, c) => n + c.arrived, 0)}` : '';
    // While running, redraw the list at most twice a second of simulated time.
    const slow = p.running && !p.paused && s ? Math.floor(s.now / (500 * p.speed)) : beat;
    return [this.filter, this.kind, this.channel, p.focus, slow, p.mode, p.last ? 1 : 0].join('|');
  }

  render(p: Play): (Node | null)[] {
    const r = p.shown;
    if (!r) return [h('p', { class: 'empty' }, 'Run the test batch, or send one message of your own. Every step it takes is written down here.'), this.probe(p)];
    if (p.focus !== null && r.sim.sc.cases[p.focus]) return this.one(p, r.sim.sc.cases[p.focus]);
    return [this.many(p), p.mode === 'operate' ? null : this.probe(p)];
  }

  private many(p: Play): HTMLElement {
    const r = p.shown;
    const rows: Node[] = [];
    if (r) {
      const { sc, s } = r.sim;
      const seen = sc.cases.filter((d) => s.cases[d.root].arrived > 0 || s.over !== null);
      const list = seen.map((d) => ({ d, bad: problems(r.graph, sc, s, d), done: settled(sc, s, d) }))
        .filter((x) => this.filter === 'all' || (this.filter === 'bad' ? x.bad.length > 0 : !x.done));
      for (const x of list.slice(-SHOWN).reverse()) {
        const state = x.bad.length ? 'bad' : x.done ? 'ok' : 'wait';
        rows.push(h('li', {}, h('button', { class: 'case ' + state, k: 'case-' + x.d.root, attr: { type: 'button' }, click: () => this.follow(p, x.d.root) },
          icon(CHANNEL_ICON[x.d.channel], 16), h('span', {}, h('b', {}, x.d.name), h('small', {}, x.bad[0]?.text ?? (x.done ? 'handled' : 'on the way'))), icon(state === 'bad' ? 'warn' : state === 'ok' ? 'check' : 'clock', 16))));
      }
      if (rows.length === 0) rows.push(h('li', { class: 'empty' }, this.filter === 'bad' ? 'Nothing has gone wrong.' : 'Nobody here yet.'));
      if (list.length > SHOWN) rows.push(h('li', { class: 'empty' }, `The newest ${SHOWN} of ${list.length} are shown.`));
    }
    return h('div', {}, choices('Show', 'tf', [['all', 'Everyone'], ['bad', 'Problems'], ['open', 'On the way']], this.filter, (v) => { this.filter = v; this.sh.cue('click'); this.redraw(); }),
      h('ul', { class: 'cases' }, ...rows));
  }

  follow(p: Play, root: number | null): void {
    p.focus = root;
    this.sh.cue('pick');
    this.redraw();
  }

  private one(p: Play, d: CaseDef): (Node | null)[] {
    const r = p.shown;
    if (!r) return [];
    const { sc, s } = r.sim;
    const bad = problems(r.graph, sc, s, d);
    const said = d.msgs.map((i) => sc.msgs[i]).filter((m) => s.times[m.id] >= 0 || m.at !== null);
    const rows = s.trace.filter((t) => t.root === d.root);
    const start = Math.min(...said.map((m) => s.times[m.id]).filter((t) => t >= 0), rows[0]?.t ?? 0);
    return [
      button({ icon: 'back', label: 'Everyone', k: 'case-back', cls: 'link', act: () => this.follow(p, null) }),
      h('div', { class: 'who' }, h('div', {}, h('h3', {}, d.name), h('span', {}, def(d.channel).name))),
      ...said.map((m) => h('blockquote', {}, m.text)),
      h('p', { class: 'needs' }, d.needs.length ? `Needs ${d.needs.map((n) => NEED[n.effect]).join(' and ')}, once.` : 'Should be left alone.'),
      ...bad.map((b) => this.trouble(p, b)),
      rows.length === 0 ? h('p', { class: 'empty' }, 'No machine has touched this message.') : null,
      h('ol', { class: 'steps' }, ...rows.map((t) => {
        const m = machineOf(r.graph, t.machine);
        const name = m ? def(m.type).name : 'Removed machine';
        const wait = t.wait >= 500 ? `waited ${secs(t.wait)}` : '';
        return h('li', { class: t.bad ? 'bad' : '' }, h('time', {}, `+${secs(Math.max(0, t.t - start))}`), h('div', {},
          h('button', { k: `st-${t.t}-${t.packet}-${t.machine}`, class: 'link', attr: { type: 'button' }, click: () => { p.selection = { kind: 'machine', id: t.machine }; this.sh.cue('pick'); } }, name),
          t.port && m && def(m.type).ports.length > 1 ? h('span', { class: 'by' }, PORT_NAME[t.port]) : null, h('small', {}, [t.note, wait].filter(Boolean).join(', '))));
      })),
    ];
  }

  private trouble(p: Play, b: Problem): HTMLElement {
    const at = b.machine;
    return h('div', { class: 'trouble' }, h('b', {}, b.text), h('p', {}, b.cause), h('small', {}, `Look into: ${b.concept}`),
      at !== null && machineOf(p.graph, at) ? button({ label: 'Show the machine', k: 'show-' + b.kind, cls: 'link', act: () => { p.selection = { kind: 'machine', id: at }; this.sh.showRail('machine'); } }) : null);
  }

  /** One message on demand, free, to answer "what would happen if". */
  private probe(p: Play): HTMLElement {
    const sources = p.graph.machines.map((m) => m.type).filter(isSource);
    if (!sources.includes(this.channel)) this.channel = sources[0] ?? 'gmail';
    const chat = this.channel === 'whatsapp' || this.channel === 'telegram';
    const kinds = KINDS.filter(([k]) => chat || k !== 'ask');
    if (!kinds.some(([k]) => k === this.kind)) this.kind = 'lead';
    const kind = h('select', { k: 'pr-kind', aria: { label: 'Kind of message' } }, ...kinds.map(([k, t]) => h('option', { attr: { value: k, ...(k === this.kind ? { selected: '' } : {}) } }, t)));
    kind.addEventListener('change', () => { this.kind = kinds.find(([k]) => k === kind.value)?.[0] ?? 'lead'; this.redraw(); });
    return h('section', { class: 'block probe' }, h('h4', {}, 'Send one message'),
      sources.length > 1 ? choices('Channel', 'pr', sources.map((c) => [c, def(c).name] as const), this.channel, (v) => { this.channel = v; this.redraw(); }) : null, kind,
      button({ icon: 'search', label: 'Send and follow it', k: 'pr-go', cls: 'primary', act: () => p.probe(this.kind, this.channel) }));
  }
}
