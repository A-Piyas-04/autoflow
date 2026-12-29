import { TIERS, def, isSource } from '../content/machines';
import { machineOf, tierPrice } from '../core/graph';
import type { Machine } from '../core/types';
import type { Play } from '../game/play';
import { button } from './button';
import type { ButtonOpt } from './button';
import { Part, h } from './dom';
import type { Shell } from './shell';

export type Anchor = { x: number; y: number };
const EDGE = 10;

/** What you can do with the chosen machine or wire, right where it stands. */
export class Popup extends Part {
  constructor(private readonly sh: Shell) { super('popup'); }

  protected signature(): string {
    const p = this.sh.game.play;
    if (!p?.selection || p.tool || this.sh.game.cover || p.mode === 'incident') return '';
    return [p.selection.kind, p.selection.id, p.rev, p.left, p.stage, this.sh.rail.open].join('|');
  }

  protected render(): (Node | null)[] {
    const p = this.sh.game.play;
    const sel = p?.selection;
    if (!p || !sel || this.signature() === '') return [];
    if (sel.kind === 'wire') return [h('b', {}, 'Wire'), h('div', { class: 'pop-row' }, this.act({ icon: 'trash', label: 'Cut', k: 'w-cut', cls: 'danger', act: () => { p.remove(sel); } }))];
    const m = machineOf(p.graph, sel.id);
    if (!m) return [];
    const d = def(m.type);
    return [
      h('b', {}, d.name, d.tiers > 1 ? h('span', { class: 'pips', role: 'img', aria: { label: `speed ${m.tier} of ${d.tiers}` } }, ...TIERS.slice(0, d.tiers).map((_, i) => h('i', { class: i < m.tier ? 'on' : '' }))) : null),
      p.stage > 1 && !this.sh.rail.open ? h('small', {}, d.about) : null, h('div', { class: 'pop-row' }, ...this.machine(p, m)),
    ];
  }

  private act(o: ButtonOpt): HTMLElement { return button({ ...o, cls: 'pop ' + (o.cls ?? '') }); }

  private machine(p: Play, m: Machine): (Node | null)[] {
    const own = !m.fixed;
    const more = def(m.type).fields.length > 0 || this.sh.shows('details');
    return [
      this.upgrade(p, m),
      more ? this.act({ icon: 'gear', label: 'Set up', k: 'm-set', act: () => { this.sh.cue('open'); this.sh.showRail('machine'); } }) : null,
      own || this.sh.shows('turn') ? this.act({ icon: 'move', label: 'Move', k: 'a-mov', act: () => { p.tool = { kind: 'move', id: m.id }; this.sh.cue('pick'); this.sh.refresh(); } }) : null,
      this.sh.shows('turn') ? this.act({ icon: 'rotate', label: 'Turn', k: 'a-rot', title: 'Turn (R)', act: () => { p.rotate(m.id); } }) : null,
      own && this.sh.shows('turn') ? this.act({ icon: 'copy', label: 'Copy', k: 'a-dup', act: () => { p.duplicate(m.id); } }) : null,
      own ? this.act({ icon: 'trash', label: 'Remove', k: 'a-del', cls: 'danger', title: 'Remove (Delete)', act: () => { p.remove({ kind: 'machine', id: m.id }); } }) : null,
    ];
  }

  private upgrade(p: Play, m: Machine): HTMLElement | null {
    const next = m.tier + 1;
    if (isSource(m.type) || next > p.maxTier(m.type)) return null;
    const price = tierPrice(m.type, next) - tierPrice(m.type, m.tier);
    return this.act({ icon: 'bolt', label: `Faster · ${price}`, k: 'm-up', cls: 'primary', off: price > p.left ? `${price - p.left} coins short` : false, act: () => { p.upgrade(m.id, next); } });
  }

  /** Keeps the menu beside its machine, inside the window, every frame. */
  place(at: Anchor | null, top: number, floor: number): void {
    const on = at !== null && this.el.firstChild !== null;
    this.el.hidden = !on;
    if (!on) return;
    const w = this.el.offsetWidth;
    const hgt = this.el.offsetHeight;
    const x = Math.min(window.innerWidth - w - EDGE, Math.max(EDGE, at.x - w / 2));
    const above = at.y - hgt - 18;
    const y = above >= top ? above : Math.min(floor - hgt - EDGE, at.y + 74);
    this.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(top, y))}px)`;
  }
}
