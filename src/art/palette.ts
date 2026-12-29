/**
 * The single source of truth for colour. No hex literal may appear anywhere else in `src`.
 *
 * The look is a miniature workshop under soft light: warm charcoal surroundings, matte
 * painted machines in stone and metal, and a few desaturated accents that carry meaning.
 * Around 80% neutral, 15% accent, 5% signal.
 */
const SIGNAL = { accent: '#80AFA3', amber: '#D1AA72', error: '#D59790', success: '#9DB995', info: '#8FAEC4' } as const;

/** Same roles, wider apart in hue and lightness for colour-vision deficiency. */
const SIGNAL_CB = { accent: '#7FB8D6', amber: '#E3B04B', error: '#E08A5B', success: '#6FC3AE', info: '#A6B4E0' } as const;

const RAW = {
  // Interface
  canvas: '#171C1E', surface: '#222A2B', raised: '#303938', border: '#414B48', text: '#E2E5DF', secondary: '#B1BCB5',
  // Materials
  metal: '#949F98', steel: '#6C7773', iron: '#454F4D', soot: '#2C3534', stone: '#CBC8BB', cream: '#DDD9CB', sand: '#B9AE98',
  clay: '#B98572', moss: '#8A9E7C', slate: '#7A909F', plum: '#93808F', brass: '#BFA06A', wood: '#8D7560', woodDark: '#665448', paper: '#EAE6DA',
  // The room
  desk: '#4A3E37', ground: '#232B2B', floor: '#3A4544', tile: '#4B5755', tileAlt: '#465250', wall: '#5D6965', wallWarm: '#6E7069', sun: '#FFE9CB', sky: '#AFC4C6', dusk: '#E8A777',
  ...SIGNAL,
};

export type Palette = { -readonly [K in keyof typeof RAW]: string };
export type Token = keyof Palette;
export const P: Palette = RAW;

export function setColourBlind(on: boolean): void {
  Object.assign(P, on ? SIGNAL_CB : SIGNAL);
}

/** Paint a player can buy for the casings. */
export const CASINGS: Record<string, Token> = { stone: 'stone', 'casing-moss': 'moss', 'casing-clay': 'clay', 'casing-slate': 'slate' };

export const FONT = 'Inter, "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Roboto, sans-serif';

/** Headings, buttons and numbers: the lettering found on machines and signs. */
const DISPLAY = 'Bahnschrift, "DIN Alternate", "Avenir Next", "Segoe UI Variable Display", Roboto, "Segoe UI", system-ui, sans-serif';

/** Hands every token to the stylesheets as `--token`. */
export function applyCssPalette(): void {
  const style = document.documentElement.style;
  for (const [k, v] of Object.entries(P)) style.setProperty('--' + k, v);
  style.setProperty('--font', FONT);
  style.setProperty('--display', DISPLAY);
}
