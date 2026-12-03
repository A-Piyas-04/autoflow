/**
 * The single source of truth for colour. No hex literal may appear anywhere else.
 * `P` is mutated only by `setColourBlind`, which swaps hues and nothing else.
 *
 * The palette is "toy plastic": saturated candy hues under warm studio light, read as
 * moulded objects rather than flat shapes once the 3D materials give them gloss.
 */
const NORMAL = {
  amber: '#FFB02E',
  amberDark: '#E07B1A',
  blue: '#3BA9F5',
  green: '#45D06A',
  red: '#FF5E55',
  grey: '#A3B3C6',
  violet: '#B06BE8',
  pink: '#FF6FA5',
  teal: '#2FC6B6',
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
  pink: '#CC79A7',
  teal: '#56B4E9',
} as const;

const RAW = {
  ink: '#3B3150',
  inkSoft: '#6B6180',
  slate900: '#243a63',
  slate800: '#33508A',
  slate700: '#4E6FB0',
  slate600: '#7E9BD4',
  cream: '#FFF7EA',
  white: '#FFFFFF',

  // Studio set dressing.
  sky: '#CFEBFF',
  skyLow: '#FFE2CE',
  wall: '#FFBFAE',
  floor: '#F3D9C8',
  floorAlt: '#FFF4EA',
  board: '#FFF1DF',
  boardEdge: '#E9A772',
  tile: '#EAF1FA',
  tileAlt: '#DCE7F5',

  shadow: 'rgba(59,49,80,0.26)',
  vignette: 'rgba(255,94,85,0.30)',
  scrim: 'rgba(40,32,56,0.55)',
  ...NORMAL,
};

/** Every token is a plain string: the colour-blind swap replaces values at runtime. */
export type Palette = { -readonly [K in keyof typeof RAW]: string };

export const P: Palette = RAW;

export function setColourBlind(on: boolean): void {
  Object.assign(P, on ? COLOUR_BLIND : NORMAL);
}

export const FONT = 'ui-rounded, "Nunito", "Baloo 2", "Segoe UI", system-ui, sans-serif';

export const LAYOUT = {
  width: 1280,
  height: 720,
  cell: 96,
  cols: 9,
  rows: 5,
  statusH: 72,
  trayH: 112,
} as const;
