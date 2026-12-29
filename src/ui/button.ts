import { h } from './dom';
import { icon } from './icons';
import type { IconName } from './icons';

export type ButtonOpt = {
  icon?: IconName; label?: string; aria?: string; cls?: string; act: () => void; k: string;
  /** Why it cannot be used right now. */
  off?: string | false;
  pressed?: boolean; title?: string; first?: boolean;
};

/** Every button in the game. A disabled one says why. */
export function button(o: ButtonOpt): HTMLButtonElement {
  return h('button', {
    class: 'btn ' + (o.cls ?? ''), k: o.k, title: o.off || o.title || (o.label ? undefined : o.aria), disabled: !!o.off, attr: { type: 'button', ...(o.first ? { 'data-first': '' } : {}) },
    aria: { label: o.aria ?? (o.label ? undefined : o.title), pressed: o.pressed }, click: () => o.act(),
  }, o.icon ? icon(o.icon) : null, o.label ? h('span', {}, o.label) : null);
}

/** A row of choices where one is on. */
export function choices<T extends string | number>(label: string, k: string, options: readonly (readonly [T, string])[], now: T, set: (v: T) => void): HTMLElement {
  return h('div', { class: 'seg', role: 'group', aria: { label } }, ...options.map(([v, text]) => button({ label: text, k: `${k}-${v}`, pressed: v === now, act: () => set(v) })));
}

export function slider(o: { label: string; k: string; min: number; max: number; step: number; value: number; show: (v: number) => string; set: (v: number) => void; live?: boolean; off?: boolean; help?: string }): HTMLElement {
  const out = h('output', {}, o.show(o.value));
  const input = h('input', { k: o.k, disabled: o.off, attr: { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step), value: String(o.value), 'aria-label': o.label } });
  input.addEventListener('input', () => {
    out.textContent = o.show(Number(input.value));
    if (o.live) o.set(Number(input.value));
  });
  if (!o.live) input.addEventListener('change', () => o.set(Number(input.value)));
  return h('label', { class: 'field' }, h('span', { class: 'field-top' }, h('span', {}, o.label), out), input, o.help ? h('small', {}, o.help) : null);
}

export function toggle(o: { label: string; k: string; on: boolean; set: (on: boolean) => void; help?: string }): HTMLElement {
  const input = h('input', { k: o.k, attr: { type: 'checkbox', role: 'switch' } });
  input.checked = o.on;
  input.addEventListener('change', () => o.set(input.checked));
  return h('label', { class: 'toggle' }, h('span', {}, h('span', {}, o.label), o.help ? h('small', {}, o.help) : null), input);
}
