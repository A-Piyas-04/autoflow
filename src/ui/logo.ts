import { h, s } from './dom';

/** Letters bent out of one fat cable, on a 40 by 56 grid. */
const LETTERS: Readonly<Record<string, readonly [string, number]>> = {
  A: ['M4 52V20a16 16 0 0132 0v32M4 36h32', 52],
  U: ['M4 4v32a16 16 0 0032 0V4', 52],
  T: ['M2 4h34M19 4v48', 50],
  O: ['M20 4a16 16 0 0116 16v16a16 16 0 01-32 0V20A16 16 0 0120 4z', 54],
  F: ['M32 4H14A10 10 0 004 14v38M4 29h22', 46],
  L: ['M4 4v38a10 10 0 0010 10h16', 44],
  W: ['M4 4v34a13 13 0 0026 0V18M30 38a13 13 0 0026 0V4', 60],
};

function word(text: string, colour: string, dx: number, drop: number): { el: SVGElement; width: number } {
  let x = 0;
  const g = s('g', { transform: `translate(${dx} ${drop})`, fill: 'none', stroke: colour, 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  for (const c of text) {
    const [d, w] = LETTERS[c];
    g.append(s('path', { d, transform: `translate(${x} 0)` }));
    x += w;
  }
  return { el: g, width: x };
}

/** The name of the game, drawn: two words, a solid edge below, and a letter on its way through. */
export function logo(): HTMLElement {
  const a = word('AUTO', 'var(--cream)', 0, 0);
  const at = a.width + 14;
  const b = word('FLOW', 'var(--amber)', at, 0);
  const w = at + b.width;
  return h('h1', { class: 'logo', aria: { label: 'AUTOFLOW' } }, s('svg', { viewBox: `-8 -8 ${w + 12} 80`, 'aria-hidden': 'true' },
    word('AUTO', 'var(--canvas)', 0, 8).el, word('FLOW', 'var(--canvas)', at, 8).el, a.el, b.el,
    s('g', { class: 'logo-mail' }, s('rect', { x: at + 101, y: 21, width: 18, height: 13, rx: 2.5, fill: 'var(--paper)', stroke: 'var(--canvas)', 'stroke-width': 2 }), s('path', { d: `M${at + 103} 23.5l7 5 7-5`, fill: 'none', stroke: 'var(--canvas)', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))));
}
