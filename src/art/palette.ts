/**
 * The single source of truth for colour. No hex literal may appear anywhere else.
 * `P` is mutated only by `setColourBlind`, which swaps hues and nothing else.
 *
 * The look is an automation console at night: a deep navy canvas, glass nodes, and neon
 * signal colours that each mean one thing (a channel, an exit, a result).
 */
const NORMAL = {
  cyan: '#36E2FF',
  blue: '#4D8DFF',
  violet: '#9B6BFF',
  pink: '#FF4FD8',
  green: '#3DF5A0',
  amber: '#FFC247',
  red: '#FF4D6A',
} as const;

/** Okabe-Ito derived hues: same roles, distinguishable under all common CVD types. */
const COLOUR_BLIND = {
  cyan: '#56B4E9',
  blue: '#0072B2',
  violet: '#CC79A7',
  pink: '#F0A0D0',
  green: '#009E73',
  amber: '#E69F00',
  red: '#D55E00',
} as const;

const RAW = {
  void: '#04070F',
  bg: '#070B16',
  bgHigh: '#101A33',
  grid: '#16244A',
  gridHot: '#2A4590',
  panel: '#121A2E',
  panelHigh: '#1B2645',
  edge: '#2B3B66',
  glass: '#1A2440',
  text: '#E8F1FF',
  textDim: '#8EA0C4',
  grey: '#5B6B8C',
  white: '#FFFFFF',
  sky: '#9FD8FF',
  ...NORMAL,
};

/** Every token is a plain string: the colour-blind swap replaces values at runtime. */
export type Palette = { -readonly [K in keyof typeof RAW]: string };

export const P: Palette = RAW;

export function setColourBlind(on: boolean): void {
  Object.assign(P, on ? COLOUR_BLIND : NORMAL);
}

/** DIN, the typeface of road signs and machine plates: Bahnschrift on Windows, DIN on Apple. */
export const FONT = 'Bahnschrift, "DIN Alternate", "DIN Next", "Roboto Condensed", "Arial Narrow", sans-serif';
/** Only for real data: addresses and the text a node printed. */
export const MONO = '"Cascadia Mono", Consolas, "SF Mono", ui-monospace, monospace';
