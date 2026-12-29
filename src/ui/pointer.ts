import { TILE, inputSpot, outputSpot, portPoint, tileCentre } from '../core/layout';
import { machineOf } from '../core/graph';
import type { Point } from '../game/coach';
import type { Play } from '../game/play';
import type { Stage } from '../render/stage';
import { h, s } from './dom';

/** A place on the screen. `above`: the hand must come from above, there is no room below. */
type Px = { x: number; y: number; above?: boolean };
const LOOP = 1900;
/** Room the hand needs below its fingertip, in pixels, with its bounce. */
const REACH = 72;
const ease = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** The hand that shows a lesson instead of explaining it: it drags, taps and points. */
export class Pointer {
  readonly el = h('div', { class: 'guide', aria: { hidden: true } });
  private readonly hand = glove();
  private readonly tile = s('polygon', { class: 'guide-tile' });
  private readonly line = s('line', { class: 'guide-line' });
  private readonly v = { x: 0, y: 0 };
  private since = 0;
  private key = '';

  constructor() {
    this.el.append(s('svg', { class: 'guide-draw' }, this.tile, this.line), this.hand);
  }

  sync(p: Play | null, point: Point | undefined, stage: Stage, now: number, reduced: boolean): void {
    this.el.hidden = !p || !point;
    if (!p || !point) return;
    const key = JSON.stringify(point);
    if (key !== this.key) {
      this.key = key;
      this.since = now;
    }
    const t = reduced ? 0.99 : ((now - this.since) % LOOP) / LOOP;
    const [from, to] = this.ends(p, point, stage);
    this.el.classList.toggle('off', !to);
    if (!to) return;
    const go = from ? ease(Math.min(1, Math.max(0, (t - 0.15) / 0.55))) : 1;
    const tap = from ? 0 : Math.abs(Math.sin(t * Math.PI * 2)) * 10;
    // Near the bottom edge the hand comes from above, so it is never cut off.
    const down = to.above === true || Math.max(to.y, from?.y ?? 0) + REACH > window.innerHeight;
    const x = from ? from.x + (to.x - from.x) * go : to.x;
    const y = (from ? from.y + (to.y - from.y) * go : to.y) + (down ? -tap : tap);
    this.hand.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${down ? ' rotate(180deg)' : ''}`;
    this.hand.style.opacity = from && !reduced ? String(Math.min(1, t / 0.1, (1 - t) / 0.12)) : '1';
    this.lead(from, point.at === 'wire' ? { x, y } : null);
  }

  private lead(a: Px | null, b: Px | null): void {
    this.line.setAttribute('visibility', a && b ? 'visible' : 'hidden');
    if (!a || !b) return;
    for (const [k, v] of [['x1', a.x], ['y1', a.y], ['x2', b.x], ['y2', b.y]] as const) this.line.setAttribute(k, v.toFixed(1));
  }

  /** Where the hand starts, if it drags something, and where it ends up. */
  private ends(p: Play, point: Point, stage: Stage): [Px | null, Px | null] {
    const g = p.graph;
    this.tile.setAttribute('visibility', point.at === 'card' || point.at === 'tile' ? 'visible' : 'hidden');
    if (point.at === 'button') return [null, press(`[data-k="${point.k}"]`)];
    if (point.at === 'card' || point.at === 'tile') {
      const c = tileCentre(g, point.x, point.y);
      this.outline(c, stage);
      return [point.at === 'card' ? inside(`[data-k="card-${point.type}"]`, 0.4) : null, this.at(stage, c.x, c.z)];
    }
    const m = machineOf(g, point.at === 'wire' ? point.to : point.id);
    if (!m) return [null, null];
    if (point.at === 'machine') {
      const c = tileCentre(g, m.x, m.y);
      return [null, this.at(stage, c.x, c.z, 0.5)];
    }
    const a = machineOf(g, point.from);
    if (!a) return [null, null];
    const from = portPoint(g, a, outputSpot(a, point.port));
    const to = portPoint(g, m, inputSpot(m));
    return [this.at(stage, from.x, from.z), this.at(stage, to.x, to.z)];
  }

  private at(stage: Stage, x: number, z: number, y = 0.1): Px {
    stage.project(x, y, z, this.v);
    return { x: this.v.x, y: this.v.y };
  }
  private outline(c: { x: number; z: number }, stage: Stage): void {
    const r = TILE / 2 - 0.14;
    this.tile.setAttribute('points', [[-r, -r], [r, -r], [r, r], [-r, r]].map(([dx, dz]) => { const q = this.at(stage, c.x + dx, c.z + dz, 0.02); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(' '));
  }
}

/** A spot in the middle of an element, some way down it. */
function inside(sel: string, part: number): Px | null {
  const r = document.querySelector(sel)?.getBoundingClientRect();
  return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height * part } : null;
}

/** Where to press a button without hiding its name: its lower edge, or its upper edge when it sits at the bottom of the window. */
function press(sel: string): Px | null {
  const low = inside(sel, 0.78);
  if (!low || low.y + REACH <= window.innerHeight) return low;
  const high = inside(sel, 0.12);
  return high && { ...high, above: true };
}

/** A work glove, pointing. The fingertip is its top left corner. */
function glove(): HTMLElement {
  const part = (a: Record<string, string | number>): SVGElement => s('rect', { fill: 'var(--paper)', stroke: 'var(--ink)', 'stroke-width': 2.5, ...a });
  return h('div', { class: 'glove' }, s('svg', { viewBox: '0 0 48 54', width: 48, height: 54 },
    part({ x: 3, y: 23, width: 11, height: 18, rx: 5.5, transform: 'rotate(-24 8 32)' }), part({ x: 10, y: 18, width: 30, height: 25, rx: 9 }), part({ x: 10, y: 2, width: 11, height: 28, rx: 5.5 }),
    part({ x: 20, y: 15, width: 10, height: 15, rx: 5 }), part({ x: 29, y: 16, width: 10, height: 14, rx: 5 }), s('rect', { x: 12, y: 24, width: 26, height: 14, fill: 'var(--paper)' }),
    part({ x: 12, y: 41, width: 26, height: 10, rx: 4, fill: 'var(--clay)' })));
}
