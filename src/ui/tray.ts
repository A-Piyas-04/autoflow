import { FAMILY_NAME, def } from '../content/machines';
import type { Family } from '../content/machines';
import type { MachineType } from '../core/types';
import { shelf } from '../game/reveal';
import { Part, h } from './dom';
import { icon } from './icons';
import type { Shell } from './shell';

type Tab = 'all' | Family;
/** Sorting drawers only appear once the shelf is too long to take in at a glance. */
const LONG = 9;

/** The shelf: photographs of the real machines. Drag one out, or tap it and then a tile. */
export class Tray extends Part {
  tab: Tab = 'all';
  private start: { x: number; y: number; type: MachineType; live: boolean } | null = null;
  private readonly tip = h('div', { class: 'tip', role: 'tooltip' });
  private floor = '';
  private readonly seen = new Set<MachineType>();

  constructor(private readonly sh: Shell) {
    super('tray', 'footer');
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', () => { this.start = null; });
    this.el.addEventListener('wheel', (e) => { this.el.querySelector('.cards')?.scrollBy({ left: e.deltaY }); }, { passive: true });
  }

  /** The machines on show, in order: number keys use the same list. */
  get shown(): readonly MachineType[] {
    const p = this.sh.game.play;
    const all = p ? shelf(p, this.sh.guided) : [];
    return this.tab === 'all' ? all : all.filter((t) => def(t).family === this.tab);
  }

  protected signature(): string {
    const p = this.sh.game.play;
    return p ? [p.mission?.id ?? 'box', this.tab, p.left, p.tool?.kind === 'place' ? p.tool.type : '', this.shown.join(), p.running && p.stage < 2].join('|') : '';
  }

  protected render(): (Node | null)[] {
    const p = this.sh.game.play;
    if (!p) return [];
    // On the first level the shelf steps back while the shop is open: one thing to watch at a time.
    this.el.classList.toggle('away', p.running && p.stage < 2);
    const all = shelf(p, this.sh.guided);
    const id = p.mission?.id ?? p.workspace?.id ?? '';
    if (id !== this.floor) {
      this.floor = id;
      this.tab = 'all';
      this.seen.clear();
    }
    const fresh = all.filter((t) => !this.seen.has(t));
    if (fresh.length > 0 && this.seen.size > 0) this.sh.cue('reveal');
    this.tip.classList.remove('on');
    const kids = [all.length > LONG ? this.tabs(all) : null, h('div', { class: 'cards', data: { scroll: 'cards' }, role: 'list' }, ...this.shown.map((t, i) => this.card(t, i, fresh.includes(t)))), this.tip];
    for (const t of fresh) this.seen.add(t);
    return kids;
  }

  private tabs(all: readonly MachineType[]): HTMLElement {
    const families = (Object.keys(FAMILY_NAME) as Family[]).filter((f) => all.some((t) => def(t).family === f));
    if (this.tab !== 'all' && !families.includes(this.tab)) this.tab = 'all';
    const tab = (t: Tab, label: string): HTMLElement => h('button', { class: 'tab', k: 'tab-' + t, role: 'tab', aria: { selected: this.tab === t }, attr: { type: 'button' }, click: () => { this.tab = t; this.sh.cue('click'); this.refresh(); } }, label);
    return h('div', { class: 'tray-tabs', role: 'tablist', aria: { label: 'Kinds of machine' } }, tab('all', 'All'), ...families.map((f) => tab(f, FAMILY_NAME[f])));
  }

  private card(type: MachineType, i: number, pop: boolean): HTMLElement {
    const p = this.sh.game.play;
    const d = def(type);
    const poor = p ? d.price > p.left : false;
    const held = p?.tool?.kind === 'place' && p.tool.type === type;
    const img = this.sh.thumbs[type];
    const isNew = p?.mission?.introduces.includes(type) && p.stage > 2;
    const card = h('button', {
      class: 'card' + (held ? ' held' : '') + (poor ? ' poor' : '') + (pop ? ' pop-in' : ''), k: 'card-' + type, attr: { type: 'button' },
      aria: { pressed: held, label: `${d.name}. ${d.about} ${d.price} coins.${poor ? ' Too expensive now.' : ''}` }, data: { type },
      on: {
        pointerdown: (e) => { if (e instanceof PointerEvent && e.button === 0) this.start = { x: e.clientX, y: e.clientY, type, live: false }; },
        pointerenter: (e) => { this.sh.cue('hover'); if (e instanceof PointerEvent && e.pointerType === 'mouse') this.explain(card, type); },
        pointerleave: () => this.tip.classList.remove('on'),
        focus: () => { if (card.matches(':focus-visible')) this.explain(card, type); },
        blur: () => this.tip.classList.remove('on'),
      },
      click: () => this.pick(type),
    },
    img ? h('img', { attr: { src: img, alt: '', draggable: 'false' } }) : null, h('b', {}, d.name),
    p?.mission ? h('span', { class: 'price' }, icon('coin', 14), String(d.price)) : null, i < 9 && (p?.stage ?? 0) > 2 ? h('kbd', {}, String(i + 1)) : null, isNew ? h('em', {}, 'New') : null);
    return card;
  }

  /** One line about a machine, above its card. */
  private explain(card: HTMLElement, type: MachineType): void {
    const [a, b] = [card.getBoundingClientRect(), this.el.getBoundingClientRect()];
    this.tip.textContent = def(type).about;
    this.tip.style.left = `${Math.min(window.innerWidth - 130, Math.max(130, a.left + a.width / 2)) - b.left}px`;
    this.tip.classList.add('on');
  }

  pick(type: MachineType): void {
    const p = this.sh.game.play;
    if (!p) return;
    if (def(type).price > p.left) {
      this.sh.say(`${def(type).price - p.left} coins short.`, 'bad');
      this.sh.cue('refuse');
      return;
    }
    p.tool = p.tool?.kind === 'place' && p.tool.type === type ? null : { kind: 'place', type };
    this.sh.cue('pick');
    this.sh.refresh();
  }

  /** Pulling a card up off the shelf picks the machine up in one movement. */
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
    this.sh.input.dropCarried(e.clientX, e.clientY, e.clientY < (this.el.querySelector('.cards')?.getBoundingClientRect().top ?? 0));
    this.sh.refresh();
  }
}
