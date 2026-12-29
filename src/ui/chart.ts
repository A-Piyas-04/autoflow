import type { Demand, Sample } from '../core/types';
import { clock, h, s } from './dom';

/** Expected arrivals, one bar per wave, with a marker for now. One hue: it is one series. */
export function forecast(demand: readonly Demand[], now: number | null): HTMLElement {
  const total = demand.reduce((n, d) => n + d.ms, 0) || 1;
  const top = Math.max(...demand.map((d) => d.perMin), 1);
  let at = 0;
  const bars = demand.map((d) => {
    const from = at;
    at += d.ms;
    const past = now !== null && now > at;
    const here = now !== null && now >= from && now <= at;
    return h('div', { class: 'fc-slot' + (past ? ' past' : '') + (here ? ' here' : ''), style: `flex:${d.ms}`, attr: { tabindex: '-1' }, title: `${d.label}: ${Math.round(d.perMin)} a minute for ${Math.round(d.ms / 1000)} s` },
      h('span', { class: 'fc-n' }, String(Math.round(d.perMin))), h('i', { style: `height:${Math.max(6, (d.perMin / top) * 100)}%` }));
  });
  const text = demand.map((d) => `${d.label} ${Math.round(d.perMin)} a minute`).join(', ');
  return h('div', { class: 'forecast', role: 'img', aria: { label: `Messages per minute over ${clock(total)}: ${text}` } }, ...bars);
}

const W = 520;
const H = 150;
const PAD = { l: 30, r: 10, t: 12, b: 22 };

/** Messages waiting over the shift, with the waves named under it and a readout on hover. */
export function queueCurve(samples: readonly Sample[], demand: readonly Demand[], end: number): HTMLElement {
  const top = Math.max(4, Math.ceil(Math.max(...samples.map((p) => p.queue), 0) / 4) * 4);
  const x = (t: number): number => PAD.l + (t / Math.max(1, end)) * (W - PAD.l - PAD.r);
  const y = (v: number): number => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'curve', role: 'img', 'aria-label': `Messages waiting during the shift. The longest line was ${Math.max(0, ...samples.map((p) => p.queue))}.` });
  for (const v of [0, top / 2, top]) {
    svg.append(s('line', { x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v), class: 'grid' }), s('text', { x: PAD.l - 6, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' }, String(Math.round(v))));
  }
  let at = 0;
  const peak = Math.max(...demand.map((d) => d.perMin), 0);
  for (const d of demand) {
    if (d.perMin === peak) {
      svg.append(s('rect', { x: x(at), y: PAD.t, width: Math.max(0, x(Math.min(end, at + d.ms)) - x(at)), height: H - PAD.t - PAD.b, class: 'band' }),
        s('text', { x: x(at + d.ms / 2), y: H - 6, class: 'tick', 'text-anchor': 'middle' }, d.label));
    }
    at += d.ms;
  }
  const pts = [{ t: 0, queue: 0 }, ...samples];
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.queue).toFixed(1)}`).join('');
  svg.append(s('path', { d: `${line}L${x(pts[pts.length - 1].t).toFixed(1)} ${y(0)}L${x(0)} ${y(0)}Z`, class: 'area' }), s('path', { d: line, class: 'line' }));
  const rule = s('line', { y1: PAD.t, y2: H - PAD.b, class: 'rule', visibility: 'hidden' });
  const dot = s('circle', { r: 4.5, class: 'dot', visibility: 'hidden' });
  svg.append(rule, dot);
  const tip = h('div', { class: 'curve-tip' }, 'Messages waiting');
  const read = (e: Event): void => {
    if (!(e instanceof PointerEvent)) return;
    const r = svg.getBoundingClientRect();
    const t = ((((e.clientX - r.left) / r.width) * W - PAD.l) / (W - PAD.l - PAD.r)) * end;
    const p = pts.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
    for (const el of [rule, dot]) el.setAttribute('visibility', 'visible');
    rule.setAttribute('x1', String(x(p.t)));
    rule.setAttribute('x2', String(x(p.t)));
    dot.setAttribute('cx', String(x(p.t)));
    dot.setAttribute('cy', String(y(p.queue)));
    tip.textContent = `${clock(p.t)}: ${p.queue} waiting`;
  };
  svg.addEventListener('pointermove', read);
  svg.addEventListener('pointerleave', () => {
    for (const el of [rule, dot]) el.setAttribute('visibility', 'hidden');
    tip.textContent = 'Messages waiting';
  });
  return h('figure', { class: 'curve-box' }, tip, svg);
}
