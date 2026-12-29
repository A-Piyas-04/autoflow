import { FAMILY_NAME, def, isSource } from '../content/machines';
import type { Family } from '../content/machines';
import type { MachineType } from '../core/types';
import { Part, cr, h } from './dom';
import type { Shell } from './shell';

type Tab = 'all' | Family;

/** The parts shelf: photographs of the real machines, with price and role. */
export class Tray extends Part {
  tab: Tab = 'all';
  private start: { x: number; y: number; type: MachineType; live: boolean } | null = null;

  constructor(private readonly sh: Shell) {
    super('tray', 'footer');
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', () => { this.start = null; });
  }

  /** The machines on show, in order: number keys use the same list. */
  get shown(): readonly MachineType[] {
    const all = this.sh.game.play?.tools ?? [];
    return this.tab === 'all' ? all : all.filter((t) => def(t).family === this.tab);
  }

  protected signature(): string {
    const p = this.sh.game.play;
    return p ? [p.mission?.id ?? 'box', this.tab, p.left, p.tool?.kind === 'place' ? p.tool.type : '', p.mission ? '' : p.rev].join('|') : '';
  }

  protected render(): Node[] {
    const p = this.sh.game.play;
    if (!p) return [];
    const families = (Object.keys(FAMILY_NAME) as Family[]).filter((f) => p.tools.some((t) => def(t).family === f));
    if (this.tab !== 'all' && !families.includes(this.tab)) this.tab = 'all';
    const tabs = h('div', { class: 'tray-tabs', role: 'tablist', aria: { label: 'Kinds of machine' } });
    const put = (t: Tab, label: string): void => tabs.append(h('button', { class: 'tab', k: 'tab-' + t, role: 'tab', aria: { selected: this.tab === t }, attr: { type: 'button' }, click: () => { this.tab = t; this.sh.cue('click'); this.refresh(); } }, label));
    put('all', 'All');
    for (const f of families) put(f, FAMILY_NAME[f]);
    const fixed = p.graph.machines.filter((m) => isSource(m.type)).map((m) => def(m.type).name).join(', ');
    return [
      h('div', { class: 'tray-head' }, tabs, h('span', { class: 'tray-note' }, `On site already: ${fixed}`)),
      h('div', { class: 'cards', data: { scroll: 'cards' }, role: 'list' }, ...this.shown.map((t, i) => this.card(t, i))),
    ];
  }

  private card(type: MachineType, i: number): HTMLElement {
    const p = this.sh.game.play;
    const d = def(type);
    const poor = p ? d.price > p.left : false;
    const held = p?.tool?.kind === 'place' && p.tool.type === type;
    const fresh = p?.mission?.introduces.includes(type) ?? false;
    const img = this.sh.thumbs[type];
    return h('button', {
      class: 'card' + (held ? ' held' : '') + (poor ? ' poor' : ''), k: 'card-' + type, attr: { type: 'button' }, title: poor ? `Not enough budget: needs ${d.price} CR` : d.about,
      aria: { pressed: held, label: `${d.name}. ${d.role}. ${d.price} credits.${poor ? ' Not enough budget.' : ''}` }, data: { type },
      on: {
        pointerdown: (e) => { if (e instanceof PointerEvent && e.button === 0) this.start = { x: e.clientX, y: e.clientY, type, live: false }; },
        pointerenter: () => this.sh.cue('hover'),
      },
      click: () => this.pick(type),
    },
    img ? h('img', { attr: { src: img, alt: '', draggable: 'false' } }) : null,
    h('span', { class: 'card-text' }, h('b', {}, d.name), h('small', {}, d.role), h('span', { class: 'price' }, cr(d.price))),
    i < 9 ? h('kbd', {}, String(i + 1)) : null, fresh ? h('em', {}, 'New') : null);
  }

  pick(type: MachineType): void {
    const p = this.sh.game.play;
    if (!p) return;
    if (def(type).price > p.left) {
      this.sh.say(`Not enough budget: ${def(type).name} costs ${cr(def(type).price)}.`, 'bad');
      this.sh.cue('refuse');
      return;
    }
    p.tool = p.tool?.kind === 'place' && p.tool.type === type ? null : { kind: 'place', type };
    this.sh.cue('pick');
    this.sh.refresh();
  }

  /** Pulling a card up out of the tray picks the machine up in one movement. */
  private move(e: PointerEvent): void {
    const s = this.start;
    const p = this.sh.game.play;
    if (!s || !p) return;
    if (!s.live && s.y - e.clientY > 14 && Math.abs(e.clientY - s.y) > Math.abs(e.clientX - s.x) * 0.7) {
      if (def(s.type).price > p.left) return;
      s.live = true;
      p.tool = { kind: 'place', type: s.type };
      this.sh.cue('pick');
      this.sh.refresh();
    }
    if (s.live) this.sh.input.carry(e.clientX, e.clientY);
  }
  private up(e: PointerEvent): void {
    const s = this.start;
    this.start = null;
    if (!s?.live) return;
    this.sh.input.dropCarried(e.clientX, e.clientY, e.clientY < this.el.getBoundingClientRect().top);
    this.sh.refresh();
  }
}
