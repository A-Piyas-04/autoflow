import './settings.css';
import type { Options } from '../core/storage';
import { hit } from './dom';

/**
 * The settings panel, shared by the title screen and the pause menu: three volume
 * sliders, then toggles. Every change applies at once and is saved; a slider saves when
 * it is let go, not on every step of the drag.
 */
export type Toggle = 'sound' | 'hints' | 'reducedMotion' | 'cbPalette';
export type Slider = 'volume' | 'sfx' | 'ambience';

export interface SettingsPort {
  readonly options: Options;
  toggle(id: Toggle): void;
  /** `commit` is true when the slider is let go: save then, and play a sample. */
  set(id: Slider, value: number, commit: boolean): void;
}

const SLIDERS: readonly [Slider, string][] = [['volume', 'Master volume'], ['sfx', 'Effects'], ['ambience', 'Machine hum']];
const TOGGLES: readonly [Toggle, string, string, string][] = [
  ['sound', 'Sound', 'On', 'Off'],
  ['hints', 'Guide tips while building', 'On', 'Off'],
  ['reducedMotion', 'Motion', 'Reduced', 'Full'],
  ['cbPalette', 'Colour-blind colours', 'On', 'Off'],
];

const pct = (v: number): string => `${Math.round(v * 100)}%`;

/** `note` is added under the colour toggle where changing it reloads the game. */
export function settingsHtml(o: Options, note = ''): string {
  const sliders = SLIDERS.map(([id, label]) =>
    `<label class="sl"><span>${label}</span><output>${pct(o[id])}</output>` +
    `<input type="range" min="0" max="100" step="5" value="${Math.round(o[id] * 100)}" data-slider="${id}" style="--v:${pct(o[id])}"></label>`).join('');
  const toggles = TOGGLES.map(([id, label, on, off]) =>
    `<button class="tg" data-opt="${id}" aria-pressed="${o[id]}"><span>${label}${id === 'cbPalette' && note ? `<small>${note}</small>` : ''}</span>` +
    `<b class="${o[id] ? 'on' : ''}">${o[id] ? on : off}</b></button>`).join('');
  return `<div class="settings">${sliders}${toggles}</div>`;
}

const isToggle = (s: string | undefined): s is Toggle => TOGGLES.some(([id]) => id === s);
const isSlider = (s: string | undefined): s is Slider => SLIDERS.some(([id]) => id === s);

/** Wire a container that will hold `settingsHtml`. `changed` runs after a toggle, to redraw. */
export function bindSettings(root: HTMLElement, port: SettingsPort, changed: () => void): void {
  root.addEventListener('click', (e) => {
    const id = hit(e, '[data-opt]')?.dataset.opt;
    if (!isToggle(id)) return;
    port.toggle(id);
    changed();
  });
  const slide = (e: Event, commit: boolean): void => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || !isSlider(t.dataset.slider)) return;
    const v = Number(t.value) / 100;
    port.set(t.dataset.slider, v, commit);
    t.style.setProperty('--v', pct(v));
    const out = t.parentElement?.querySelector('output');
    if (out) out.textContent = pct(v);
  };
  root.addEventListener('input', (e) => slide(e, false));
  root.addEventListener('change', (e) => slide(e, true));
}
