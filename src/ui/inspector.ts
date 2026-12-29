import { FAMILY_NAME, PORT_NAME, TIERS, def, isSource } from '../content/machines';
import type { Field } from '../content/machines';
import { edgesFrom, machineOf, tierPrice, wireProblem } from '../core/graph';
import { queueCap, ratePerMin } from '../core/rates';
import type { ConfigValue, Machine, PortId } from '../core/types';
import type { Play } from '../game/play';
import { button, choices, slider } from './button';
import { cr, h, secs } from './dom';
import type { Shell } from './shell';

export type Live = { bind: (el: HTMLElement, read: () => string) => HTMLElement; follow: (f: () => void) => void };

/** A machine's name, with a number when there are several of the same kind. */
export function title(p: Play, m: Machine): string {
  const same = p.graph.machines.filter((k) => k.type === m.type);
  return def(m.type).name + (same.length > 1 ? ` ${same.indexOf(m) + 1}` : '');
}

export function inspector(sh: Shell, p: Play, live: Live): (Node | null)[] {
  const sel = p.selection;
  if (sel?.kind === 'wire') return wire(p, sel.id);
  const m = sel ? machineOf(p.graph, sel.id) : undefined;
  if (!m) return [h('p', { class: 'empty' }, 'Choose a machine or a wire on the floor. Its settings, load and connections show up here.'), list(sh, p, live)];
  const d = def(m.type);
  const img = sh.thumbs[m.type];
  return [
    h('div', { class: 'who' }, img ? h('img', { attr: { src: img, alt: '' } }) : null,
      h('div', {}, h('h3', {}, title(p, m)), h('span', {}, `${FAMILY_NAME[d.family]}, tier ${TIERS[m.tier - 1].name}`))),
    h('p', {}, d.about), h('p', { class: 'real' }, h('b', {}, 'In real tools: '), d.real),
    stats(p, m, live), d.fields.length ? h('section', { class: 'block' }, h('h4', {}, 'Settings'), ...d.fields.map((f) => field(p, m, f))) : null,
    exits(p, m), upgrade(p, m), actions(p, m),
  ];
}

function stats(p: Play, m: Machine, live: Live): HTMLElement {
  const st = (): NonNullable<Play['sim']>['s']['machines'][string] | undefined => p.shown?.sim.s.machines[m.id];
  const row = (label: string, read: () => string): HTMLElement => h('div', {}, h('dt', {}, label), live.bind(h('dd'), read));
  const cap = queueCap(m);
  return h('dl', { class: 'stats' },
    row('Now', () => {
      const s = p.sim ? st() : undefined;
      if (!s) return 'ready';
      if (s.blocked) return 'blocked: the next machine is full';
      return s.q.length >= cap ? 'line is full' : s.jobs.length > 0 ? 'working' : 'idle';
    }),
    row('In line', () => `${st()?.q.length ?? 0} of ${cap}`),
    row('Can finish', () => `${Math.round(ratePerMin(m))} a minute`),
    row('Finished', () => String(st()?.done ?? 0)),
    row('Failed', () => String(st()?.failed ?? 0)),
    row('Average wait', () => { const s = st(); return s && s.done > 0 ? secs(s.waitSum / s.done) : 'none yet'; }));
}

function field(p: Play, m: Machine, f: Field): HTMLElement {
  const now = m.cfg[f.key];
  const set = (v: ConfigValue): void => { p.configure(m.id, { ...m.cfg, [f.key]: v }); };
  if (f.kind === 'range') {
    return slider({ label: f.label, k: 'cfg-' + f.key, min: f.min, max: f.max, step: f.step, value: typeof now === 'number' ? now : f.def, show: (v) => `${v}${f.unit === 's' ? ' s' : f.unit}`, set, help: f.help });
  }
  if (f.kind === 'choice') {
    return h('div', { class: 'field' }, h('span', { class: 'field-top' }, f.label), choices(f.label, 'cfg-' + f.key, f.options, typeof now === 'string' ? now : f.def, set), h('small', {}, f.help));
  }
  const on = Array.isArray(now) ? now : [...f.def];
  return h('div', { class: 'field' }, h('span', { class: 'field-top' }, f.label),
    h('div', { class: 'chips', role: 'group', aria: { label: f.label } }, ...f.options.map((o) => button({ label: o, k: `cfg-${f.key}-${o}`, cls: 'chip', pressed: on.includes(o), act: () => set(on.includes(o) ? on.filter((x) => x !== o) : [...on, o]) }))),
    h('small', {}, f.help));
}

/** Every exit, what it feeds, and a list to connect it without a pointer. */
function exits(p: Play, m: Machine): HTMLElement {
  return h('section', { class: 'block' }, h('h4', {}, 'Exits'), ...def(m.type).ports.map((port) => exit(p, m, port)));
}
function exit(p: Play, m: Machine, port: PortId): HTMLElement {
  const out = edgesFrom(p.graph, m.id, port);
  const could = p.graph.machines.filter((k) => wireProblem(p.graph, m.id, port, k.id) === null);
  const pick = h('select', { k: 'to-' + port, aria: { label: `Connect exit ${PORT_NAME[port]} to` }, disabled: could.length === 0 },
    h('option', { attr: { value: '' } }, could.length ? 'Connect to…' : 'Nothing to connect to'), ...could.map((k) => h('option', { attr: { value: String(k.id) } }, title(p, k))));
  pick.addEventListener('change', () => { if (pick.value) p.connect(m.id, port, Number(pick.value)); });
  return h('div', { class: 'exit' + (out.length ? '' : isSource(m.type) ? ' open' : ' end') }, h('b', {}, PORT_NAME[port]),
    h('div', {}, ...out.map((e) => {
      const to = machineOf(p.graph, e.to);
      const name = to ? title(p, to) : 'nothing';
      return h('span', { class: 'link-row' }, name, button({ icon: 'close', aria: `Cut the wire to ${name}`, k: 'cut-' + e.id, cls: 'quiet small', act: () => { p.remove({ kind: 'wire', id: e.id }); } }));
    }), out.length === 0 ? h('small', {}, isSource(m.type) ? 'not connected' : 'messages stop here') : null), pick);
}

function upgrade(p: Play, m: Machine): HTMLElement | null {
  if (isSource(m.type) || def(m.type).tiers < 2) return null;
  const tier = (t: number): Machine => ({ ...m, tier: t });
  const next = m.tier + 1;
  const kids: (Node | null)[] = [h('h4', {}, 'Tier')];
  if (next <= def(m.type).tiers) {
    const price = tierPrice(m.type, next) - tierPrice(m.type, m.tier);
    const locked = next > p.maxTier(m.type);
    kids.push(h('p', { class: 'delta' }, `Tier ${TIERS[next - 1].name}: ${Math.round(ratePerMin(m))} → ${Math.round(ratePerMin(tier(next)))} a minute`, h('small', {}, `Running cost per job × ${(TIERS[next - 1].op / TIERS[m.tier - 1].op).toFixed(2).replace(/\.?0+$/, '')}`)),
      button({ icon: 'bolt', label: `Upgrade for ${cr(price)}`, k: 'up', cls: 'primary', off: locked ? 'Tier III is bought once in Technology' : price > p.left ? `Needs ${cr(price)}, ${cr(p.left)} left` : false, act: () => { p.upgrade(m.id, next); } }));
    if (locked) kids.push(h('small', {}, 'Tier III is bought once in Technology.'));
  } else kids.push(h('p', { class: 'delta' }, 'Already the fastest there is.'));
  if (m.tier > Math.max(1, m.base)) kids.push(button({ label: `Back to tier ${TIERS[m.tier - 2].name}`, k: 'down', cls: 'link', act: () => { p.upgrade(m.id, m.tier - 1); } }));
  return h('section', { class: 'block' }, ...kids);
}

function actions(p: Play, m: Machine): HTMLElement {
  const own = m.fixed ? 'This belongs to the client' : false;
  return h('section', { class: 'block acts' },
    button({ icon: 'rotate', label: 'Rotate', k: 'a-rot', title: 'Rotate (R)', act: () => { p.rotate(m.id); } }),
    button({ icon: 'move', label: 'Move', k: 'a-mov', title: 'Then choose a tile', act: () => { p.tool = { kind: 'move', id: m.id }; } }),
    button({ icon: 'copy', label: 'Copy', k: 'a-dup', off: own, title: 'Place another with the same settings', act: () => { p.duplicate(m.id); } }),
    button({ icon: 'trash', label: 'Remove', k: 'a-del', cls: 'danger', off: own, title: 'Remove (Delete)', act: () => { p.remove({ kind: 'machine', id: m.id }); } }));
}

function wire(p: Play, id: number): (Node | null)[] {
  const e = p.graph.edges.find((k) => k.id === id);
  const a = e ? machineOf(p.graph, e.from) : undefined;
  const b = e ? machineOf(p.graph, e.to) : undefined;
  if (!e || !a || !b) return [];
  const copies = edgesFrom(p.graph, a.id, e.port).length;
  return [
    h('div', { class: 'who' }, h('div', {}, h('h3', {}, 'Wire'), h('span', {}, `${title(p, a)}, exit "${PORT_NAME[e.port]}"`))),
    h('p', {}, `Everything that leaves ${title(p, a)} by "${PORT_NAME[e.port]}" goes to ${title(p, b)}.`),
    copies > 1 ? h('p', { class: 'note' }, `This exit feeds ${copies} machines. Each gets its own copy of every message.`) : null,
    h('section', { class: 'block acts' }, button({ icon: 'trash', label: 'Cut wire', k: 'w-cut', cls: 'danger', title: 'Cut (Delete)', act: () => { p.remove({ kind: 'wire', id }); } })),
  ];
}

/** The same floor as a plain list: for screen readers, keyboards and small screens. */
export function list(sh: Shell, p: Play, live: Live): HTMLElement {
  return h('section', { class: 'block' }, h('h4', {}, 'On the floor'), h('ul', { class: 'machines' }, ...p.graph.machines.map((m) => {
    const cap = queueCap(m);
    const st = (): number => p.shown?.sim.s.machines[m.id]?.q.length ?? 0;
    const bar = h('i');
    const n = live.bind(h('span', { class: 'n' }), () => (st() > 0 ? `${st()} of ${cap}` : ''));
    live.follow(() => {
      bar.style.width = `${Math.min(100, (st() / cap) * 100)}%`;
      bar.classList.toggle('full', st() >= cap);
    });
    const loose = def(m.type).ports.filter((x) => edgesFrom(p.graph, m.id, x).length === 0).length;
    const on = p.selection?.kind === 'machine' && p.selection.id === m.id;
    const note = isSource(m.type) && loose ? 'not connected' : '';
    return h('li', {}, h('button', { k: 'li-' + m.id, attr: { type: 'button' }, class: on ? 'on' : '', click: () => { p.selection = { kind: 'machine', id: m.id }; sh.showRail('machine'); } },
      h('span', {}, title(p, m), m.tier > 1 ? h('em', {}, ` ${TIERS[m.tier - 1].name}`) : null), note ? h('small', {}, note) : n, h('span', { class: 'load' }, bar)));
  })));
}
