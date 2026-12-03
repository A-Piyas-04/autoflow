/**
 * The single source of truth for colour. No hex literal may appear anywhere else.
 * `P` is mutated only by `setColourBlind`, which swaps hues and nothing else.
 */
const NORMAL = {
  amber: '#F2A43A',
  amberDark: '#C97F1C',
  blue: '#4D9BE6',
  green: '#58B368',
  red: '#E2574C',
  grey: '#8A94A3',
  violet: '#9B7BD4',
} as const;

/** Okabe-Ito derived hues: same roles, distinguishable under all common CVD types. */
const COLOUR_BLIND = {
  amber: '#E69F00',
  amberDark: '#B37C00',
  blue: '#0072B2',
  green: '#009E73',
  red: '#D55E00',
  grey: '#9AA0A6',
  violet: '#CC79A7',
} as const;

export const P = {
  ink: '#1B2430',
  slate900: '#202B3A',
  slate800: '#2A384A',
  slate700: '#38485D',
  slate600: '#4A5D75',
  cream: '#F3EBDD',
  white: '#FFFFFF',
  shadow: 'rgba(27,36,48,0.22)',
  vignette: 'rgba(226,87,76,0.28)',
  scrim: 'rgba(27,36,48,0.72)',
  ...NORMAL,
};

export type Palette = typeof P;

export function setColourBlind(on: boolean): void {
  Object.assign(P, on ? COLOUR_BLIND : NORMAL);
}

export const FONT = 'ui-rounded, "Nunito", "Segoe UI", system-ui, sans-serif';

export const LAYOUT = {
  width: 1280,
  height: 720,
  cell: 96,
  cols: 9,
  rows: 5,
  statusH: 72,
  trayH: 112,
} as const;
