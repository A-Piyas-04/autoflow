import { PORT_NAME, def } from '../content/machines';
import { outputSpot, portPoint, tileCentre } from '../core/layout';
import { queueCap } from '../core/rates';
import type { Machine } from '../core/types';
import type { Play } from '../game/play';
import type { Stage } from '../render/stage';
import { h } from './dom';

type Tag = { el: HTMLElement; name: HTMLElement; load: HTMLElement; ports: HTMLElement[]; key: string };

const LINE = 19;
/**
 * Zoomed out, exits sit closer together than their names are tall: move down to a free line.
 * `taken` holds x, y pairs. Every move goes down by at least one pixel, so this always ends,
 * also when `y + LINE - y` comes out a hair under LINE.
 */
export function freeLine(taken: readonly number[], x: number, from: number): number {
  let y = from;
  for (let i = 0; i < taken.length; i += 2) {
    if (Math.abs(taken[i] - x) > 64 || Math.abs(taken[i + 1] - y) >= LINE - 1) continue;
    y = taken[i + 1] + LINE;
    i = -2;
  }
  return y;
}

/** Names and exit labels pinned to the machines, in screen space so they stay readable. */
export class Labels {
  readonly el = h('div', { class: 'labels', aria: { hidden: true } });
  private readonly tags = new Map<number, Tag>();
  private readonly at = { x: 0, y: 0 };
  /** Where this machine's name and exit labels already sit: x, y, x, y. */
  private readonly taken: number[] = [];

  sync(play: Play | null, stage: Stage, hover: number | null, always: boolean): void {
    const g = play?.graph;
    for (const [id, t] of this.tags) {
      if (g?.machines.some((m) => m.id === id)) continue;
      t.el.remove();
      for (const p of t.ports) p.remove();
      this.tags.delete(id);
    }
    if (!play || !g) return;
    const scale = stage.pxPerUnit;
    const far = scale < 36 && !always;
    for (const m of g.machines) this.tag(play, m, stage, scale, hover, far);
  }

  private make(m: Machine): Tag {
    const name = h('b');
    const load = h('i');
    const el = h('div', { class: 'tag' }, name, load);
    const ports = def(m.type).ports.length > 1 ? def(m.type).ports.map((p) => h('span', { class: 'port' }, PORT_NAME[p])) : [];
    this.el.append(el, ...ports);
    const t = { el, name, load, ports, key: m.type };
    this.tags.set(m.id, t);
    return t;
  }

  private tag(play: Play, m: Machine, stage: Stage, scale: number, hover: number | null, far: boolean): void {
    const t = this.tags.get(m.id) ?? this.make(m);
    const c = tileCentre(play.graph, m.x, m.y);
    const picked = play.selection?.kind === 'machine' && play.selection.id === m.id;
    const near = picked || hover === m.id;
    stage.project(c.x + 0.75, 0, c.z + 0.75, this.at);
    t.el.style.transform = `translate(${Math.round(this.at.x)}px, ${Math.round(this.at.y + 3)}px) translate(-50%, 0)`;
    const st = play.sim?.s.machines[m.id];
    const n = st?.q.length ?? 0;
    const cap = queueCap(m);
    const label = def(m.type).name + (m.tier > 1 ? ` ${'I'.repeat(m.tier)}` : '');
    if (t.name.textContent !== label) t.name.textContent = label;
    const load = n > 0 ? `${n}${n >= cap ? ' full' : ''}` : '';
    if (t.load.textContent !== load) t.load.textContent = load;
    const cls = 'tag' + (near ? ' near' : '') + (far && !near ? ' far' : '') + (n >= cap ? ' full' : st?.blocked ? ' blocked' : '');
    if (t.el.className !== cls) t.el.className = cls;
    const wiring = play.tool?.kind === 'wire';
    const showPorts = near || (scale > 62 && !wiring);
    this.taken.length = 0;
    this.taken.push(this.at.x - 30, this.at.y + 13);
    t.ports.forEach((el, i) => {
      el.hidden = !showPorts;
      if (!showPorts) return;
      const s = outputSpot(m, def(m.type).ports[i]);
      const q = portPoint(play.graph, m, s);
      stage.project(q.x + (s.at.fx > 0.7 ? 0.2 : 0), 0.1, q.z + (s.at.fz > 0.7 ? 0.2 : 0), this.at);
      const y = freeLine(this.taken, this.at.x, this.at.y);
      this.taken.push(this.at.x, y);
      el.style.transform = `translate(${Math.round(this.at.x + 4)}px, ${Math.round(y)}px) translate(0, -50%)`;
    });
  }
}
