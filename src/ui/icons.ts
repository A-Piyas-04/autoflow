import type { Medal } from '../core/grade';
import { s } from './dom';

/** Line icons on a 20-unit grid, drawn for this game. */
const PATHS = {
  play: 'M6 4l10 6-10 6z', pause: 'M6 4v12M14 4v12', stop: 'M5 5h10v10H5z', step: 'M5 4l7 6-7 6zM15 4v12',
  menu: 'M3 6h14M3 10h14M3 14h14', back: 'M12 4l-6 6 6 6', next: 'M8 4l6 6-6 6', down: 'M4 7l6 6 6-6', up: 'M4 13l6-6 6 6', close: 'M5 5l10 10M15 5L5 15',
  undo: 'M7 4L3 8l4 4M3 8h8a5 5 0 010 9H8', redo: 'M13 4l4 4-4 4M17 8H9a5 5 0 000 9h3', plus: 'M10 4v12M4 10h12', minus: 'M4 10h12', frame: 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4',
  hand: 'M10 2v16M2 10h16M10 2L8 4M10 2l2 2M10 18l-2-2M10 18l2-2M2 10l2-2M2 10l2 2M18 10l-2-2M18 10l-2 2', check: 'M4 10.5l4 4 8-9', cross: 'M5 5l10 10M15 5L5 15', warn: 'M10 3l8 14H2zM10 8v4M10 14.4v.2',
  lock: 'M5 9h10v8H5zM7 9V6a3 3 0 016 0v3', trash: 'M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11', rotate: 'M16 10a6 6 0 11-2-4.5M14 2v4h-4', copy: 'M7 7h9v9H7zM4 13V4h9', move: 'M10 3v14M3 10h14',
  search: 'M9 4a5 5 0 100 10A5 5 0 009 4zM13 13l4 4', chart: 'M3 17h14M5 14V9M10 14V5M15 14v-3', wrench: 'M12 3a4 4 0 00-3 6l-6 6 2 2 6-6a4 4 0 006-4l-3 2-2-2 2-3a4 4 0 00-2-1z', bolt: 'M11 2L4 11h5l-1 7 8-10h-5z',
  save: 'M4 3h10l3 3v11H4zM7 3v5h6V3M7 17v-5h7v5', upload: 'M10 13V3M6 7l4-4 4 4M3 14v3h14v-3', download: 'M10 3v10M6 9l4 4 4-4M3 14v3h14v-3', sound: 'M3 8v4h3l4 3V5L6 8zM13 7a4 4 0 010 6M15.5 5a7 7 0 010 10', mute: 'M3 8v4h3l4 3V5L6 8zM13 8l4 4M17 8l-4 4',
  gear: 'M10 7a3 3 0 100 6 3 3 0 000-6zM10 2v2.4M10 15.6V18M2 10h2.4M15.6 10H18M4.3 4.3L6 6M14 14l1.7 1.7M15.7 4.3L14 6M6 14l-1.7 1.7', people: 'M7 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM2 16c0-3 2-5 5-5s5 2 5 5M13.5 9a2 2 0 100-4M14 11c2.500 0 4 2 4 4.500',
  clock: 'M10 3a7 7 0 100 14 7 7 0 000-14zM10 6v4l3 2', coin: 'M10 3a7 7 0 100 14 7 7 0 000-14zM12.500 7.500a3 3 0 100 5', plan: 'M3 4h14v12H3zM6 7h4v3H6zM13 12h1.500M10 8.500h3v3.500', flag: 'M5 17V3M5 4h10l-2 3 2 3H5', grow: 'M4 16V9h7v7zM8 5h8v8M12 9l4-4',
  mail: 'M3 5h14v10H3zM3 6l7 5 7-5', chat: 'M3 4h14v9H9l-4 4v-4H3z', plane: 'M2 10l16-7-5 14-3-6z', form: 'M5 3h10v14H5zM7 7h6M7 10h6M7 13h3', bell: 'M5 14V9a5 5 0 0110 0v5zM3 14h14M9 17h2', file: 'M4 5h12v11H4zM4 9h12M8 7h4',
  block: 'M10 3a7 7 0 100 14 7 7 0 000-14zM5.2 5.2l9.6 9.600', shield: 'M10 3l6 2v5c0 4-3 6-6 7-3-1-6-3-6-7V5zM7.500 10l2 2 3.500-4', home: 'M3 10l7-6 7 6M5 9v8h10V9', map: 'M4 15a2 2 0 100-4 2 2 0 000 4zM16 9a2 2 0 100-4 2 2 0 000 4zM6 13h5a3 3 0 003-3V9', note: 'M7 15V5l9-2v10M7 15a2 2 0 11-4 0 2 2 0 014 0zM16 13a2 2 0 11-4 0 2 2 0 014 0z', shop: 'M4 8h12l-1 9H5zM7 8V6a3 3 0 016 0v2',
  help: 'M10 3a7 7 0 100 14 7 7 0 000-14zM8 8a2 2 0 113 1.700c-.7.5-1 .8-1 1.800M10 13.800v.2',
} as const;
export type IconName = keyof typeof PATHS;

export function icon(name: IconName, size = 18): SVGElement {
  const solid = name === 'play' || name === 'stop';
  return s('svg', { viewBox: '0 0 20 20', width: size, height: size, class: 'ico', 'aria-hidden': 'true', focusable: 'false' },
    s('path', { d: PATHS[name], fill: solid ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
}

/** Medals differ in shape as well as tone: one, two or three notches under the disc. */
export function medal(m: Medal | null, size = 34): SVGElement {
  const tone = m === 'gold' ? 'var(--brass)' : m === 'silver' ? 'var(--metal)' : m === 'bronze' ? 'var(--clay)' : 'none';
  const n = m === 'gold' ? 3 : m === 'silver' ? 2 : m === 'bronze' ? 1 : 0;
  const svg = s('svg', { viewBox: '0 0 34 34', width: size, height: size, class: 'medal', role: 'img', 'aria-label': m ? `${m} medal` : 'no medal yet' },
    s('circle', { cx: 17, cy: 15, r: 11, fill: tone, stroke: m ? 'var(--canvas)' : 'var(--border)', 'stroke-width': m ? 0 : 1.6, 'stroke-dasharray': m ? 'none' : '3 3' }));
  if (m) svg.append(s('circle', { cx: 17, cy: 15, r: 7.6, fill: 'none', stroke: 'var(--canvas)', 'stroke-width': 1.2, opacity: 0.55 }), s('path', { d: 'M13 15.300l3 3 5.500-6', fill: 'none', stroke: 'var(--canvas)', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  for (let i = 0; i < n; i++) svg.append(s('rect', { x: 17 - n * 3.5 + i * 7 + 1, y: 28, width: 5, height: 3.4, rx: 1, fill: tone }));
  return svg;
}

const EYES = { calm: [5, 5], happy: [5, 2], worried: [4, 6], thinking: [5, 3] } as const;
/** Patch's face. The eyes change shape with the mood, so it never depends on colour. */
export function patchFace(mood: keyof typeof EYES, size = 52): SVGElement {
  const [w, hgt] = EYES[mood];
  const lamp = mood === 'worried' ? 'var(--error)' : mood === 'happy' ? 'var(--success)' : 'var(--amber)';
  const eye = (x: number): SVGElement => mood === 'happy'
    ? s('path', { d: `M${x - 3} 29q3-4 6 0`, fill: 'none', stroke: 'var(--sun)', 'stroke-width': 2.4, 'stroke-linecap': 'round' })
    : s('rect', { x: x - w / 2, y: 28 - hgt / 2, width: w, height: hgt, rx: 1.8, fill: 'var(--sun)' });
  return s('svg', { viewBox: '0 0 52 52', width: size, height: size, class: 'patch-face', 'aria-hidden': 'true' },
    s('path', { d: 'M32 14l2-7', stroke: 'var(--steel)', 'stroke-width': 2 }), s('circle', { cx: 34.5, cy: 6, r: 3, fill: lamp }),
    s('rect', { x: 2, y: 22, width: 6, height: 12, rx: 3, fill: 'var(--clay)' }), s('rect', { x: 44, y: 22, width: 6, height: 12, rx: 3, fill: 'var(--clay)' }),
    s('rect', { x: 5, y: 13, width: 42, height: 30, rx: 11, fill: 'var(--cream)' }), s('rect', { x: 10, y: 19, width: 32, height: 18, rx: 7, fill: 'var(--soot)' }), eye(20), eye(32),
    s('rect', { x: 18, y: 45, width: 16, height: 4, rx: 2, fill: 'var(--steel)' }));
}

/** Two small portraits, built from the same few shapes as the machines. */
export function portrait(who: 'crumb' | 'pulse', size = 64, upset = false): SVGElement {
  const baker = who === 'crumb';
  const skin = baker ? 'color-mix(in srgb, var(--clay) 42%, var(--cream))' : 'color-mix(in srgb, var(--clay) 55%, var(--woodDark))';
  const svg = s('svg', { viewBox: '0 0 64 64', width: size, height: size, class: 'portrait', 'aria-hidden': 'true' },
    s('rect', { width: 64, height: 64, rx: 12, fill: baker ? 'var(--clay)' : 'var(--slate)', opacity: 0.45 }),
    s('path', { d: 'M10 64c0-14 9-20 22-20s22 6 22 20z', fill: baker ? 'var(--paper)' : 'var(--moss)' }),
    s('rect', { x: 27, y: 38, width: 10, height: 10, rx: 4, fill: skin }), s('circle', { cx: 32, cy: 29, r: 12, fill: skin }));
  if (baker) svg.append(s('path', { d: 'M20 30c-2-10 4-15 12-15s14 5 12 15c-3-6-7-8-12-8s-9 2-12 8z', fill: 'var(--woodDark)' }), s('path', { d: 'M20 19c-4-8 3-12 7-10 2-5 9-5 11 0 5-1 10 4 6 10z', fill: 'var(--paper)' }), s('rect', { x: 26, y: 50, width: 12, height: 14, rx: 2, fill: 'var(--clay)' }));
  else svg.append(s('path', { d: 'M20 27c0-9 5-13 12-13s12 4 12 13l-3-5H23z', fill: 'var(--soot)' }), s('rect', { x: 19.5, y: 21, width: 25, height: 4, rx: 2, fill: 'var(--error)' }), s('path', { d: 'M24 46l8 8 8-8', fill: 'none', stroke: 'var(--cream)', 'stroke-width': 2.500 }));
  svg.append(s('circle', { cx: 28, cy: 30, r: 1.5, fill: 'var(--soot)' }), s('circle', { cx: 36, cy: 30, r: 1.5, fill: 'var(--soot)' }), s('path', { d: upset ? 'M28.500 36.500q3.500 -3 7 0' : 'M28.500 34.500q3.500 2.800 7 0', fill: 'none', stroke: 'var(--soot)', 'stroke-width': 1.500, 'stroke-linecap': 'round' }));
  return svg;
}

export const CHANNEL_ICON = { gmail: 'mail', whatsapp: 'chat', telegram: 'plane', form: 'form' } as const;
export const EFFECT_ICON = { email: 'mail', crm: 'file', alert: 'bell', reply: 'chat' } as const;
