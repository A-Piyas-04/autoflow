import { button, choices, slider, toggle } from './button';
import { h, when } from './dom';
import type { SettingsTab, Shell } from './shell';

const TABS: readonly (readonly [SettingsTab, string])[] = [['audio', 'Sound'], ['display', 'Picture'], ['controls', 'Controls'], ['access', 'Comfort'], ['save', 'Save']];
const pc = (v: number): string => `${Math.round(v * 100)}%`;

export const KEYS: readonly (readonly [string, string])[] = [
  ['Space', 'Open, pause, go on'], ['T', 'Test'], ['1 to 9', 'Pick a machine from the shelf'], ['Arrow keys', 'Move the tile cursor'], ['Enter', 'Place, choose or connect at the cursor'],
  ['C', 'Start a wire from the chosen machine; again for its next exit'], ['R', 'Rotate the chosen machine'], ['Delete', 'Remove the chosen machine or wire'], ['Ctrl Z, Ctrl Shift Z', 'Undo, redo'], ['F', 'Show the whole floor'],
  ['+ and -', 'Zoom'], ['M', 'Sound on or off'], ['P', 'Pause menu'], ['Escape', 'Let go, go back'],
];

/** The five settings pages, drawn into a dialog. */
export function settingsBody(sh: Shell, tab: SettingsTab, pick: (t: SettingsTab) => void): Node[] {
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, ...TABS.map(([id, name]) => h('button', { class: 'tab', role: 'tab', k: 'set-' + id, attr: { type: 'button' }, aria: { selected: id === tab }, click: () => pick(id) }, name)));
  const page = { audio, display, controls, access, save }[tab](sh, () => pick(tab));
  return [tabs, h('div', { class: 'page', role: 'tabpanel' }, ...page)];
}

type Page = (sh: Shell, redraw: () => void) => Node[];

const audio: Page = (sh, redraw) => {
  const s = sh.game.data.settings;
  const vol = (label: string, key: 'master' | 'voice' | 'music' | 'sfx' | 'ambience'): HTMLElement =>
    slider({ label, k: 'v-' + key, min: 0, max: 1, step: 0.05, value: s[key], show: pc, live: true, off: s.mute, set: (v) => { s[key] = v; sh.applySettings(); } });
  return [toggle({ label: 'Sound', k: 'mute', on: !s.mute, set: (on) => { s.mute = !on; sh.applySettings(); redraw(); } }), vol('Everything', 'master'), vol('Narrator', 'voice'), vol('Music', 'music'), vol('Buttons and alerts', 'sfx'), vol('Machines', 'ambience'),
    toggle({ label: 'Quiet mode', k: 'quiet', on: s.quiet, set: (on) => { s.quiet = on; sh.applySettings(); }, help: 'Softer and more even.' })];
};

const display: Page = (sh, redraw) => {
  const s = sh.game.data.settings;
  return [h('div', { class: 'field' }, h('span', { class: 'field-top' }, 'Picture quality'), choices('Picture quality', 'q', [['auto', 'Automatic'], ['low', 'Light'], ['high', 'Full']], s.quality, (v) => { s.quality = v; sh.applySettings(); redraw(); }), h('small', {}, 'Light has no shadows, for slower computers.')),
    h('div', { class: 'field' }, h('span', { class: 'field-top' }, 'Machine names'), choices('Machine names', 'lab', [['auto', 'When zoomed in'], ['always', 'Always']], s.labels, (v) => { s.labels = v; sh.applySettings(); redraw(); }))];
};

const controls: Page = () => [
  h('p', {}, 'Mouse: drag machines onto the floor and wires from exit to machine. Scroll to zoom.'),
  h('p', {}, 'Touch: drag, or tap one end and then the other. Two fingers move and zoom.'),
  h('dl', { class: 'keys' }, ...KEYS.flatMap(([k, what]) => [h('dt', {}, h('kbd', {}, k)), h('dd', {}, what)])),
];

const access: Page = (sh, redraw) => {
  const s = sh.game.data.settings;
  return [h('div', { class: 'field' }, h('span', { class: 'field-top' }, 'Motion'), choices('Motion', 'mo', [['system', 'Follow the device'], ['reduced', 'Reduced'], ['full', 'Full']], s.motion, (v) => { s.motion = v; sh.applySettings(); redraw(); })),
    toggle({ label: 'Colours that are easier to tell apart', k: 'cb', on: s.colourBlind, set: (on) => { s.colourBlind = on; sh.applySettings(); }, help: 'Every state also has its own shape or word.' }),
    toggle({ label: 'Patch points things out', k: 'hints', on: s.hints, set: (on) => { s.hints = on; sh.applySettings(); redraw(); }, help: 'Hints stay available when you ask.' }),
    toggle({ label: 'Patch makes remarks', k: 'quips', on: s.quips && s.hints, set: (on) => { s.quips = on; sh.applySettings(); } })];
};

const STATUS = { saved: 'Saved in this browser', saving: 'Saving', failed: 'Not saved', conflict: 'Paused: another tab saved newer progress', blocked: 'This browser does not store the game' } as const;

const save: Page = (sh) => {
  const { store, data } = sh.game;
  return [h('dl', { class: 'stats wide' }, h('div', {}, h('dt', {}, 'Status'), h('dd', {}, STATUS[store.status])), h('div', {}, h('dt', {}, 'Last saved'), h('dd', {}, when(store.savedAt))), h('div', {}, h('dt', {}, 'Last backup'), h('dd', {}, when(data.lastExport)))),
    store.problem ? h('p', { class: 'note' }, store.problem) : h('span'),
    h('p', {}, 'Your game is stored in this browser only. A backup file keeps it safe, or moves it to another device.'),
    h('div', { class: 'row' }, button({ icon: 'download', label: 'Export backup', k: 'exp', cls: 'primary', act: () => sh.exportSave() }), button({ icon: 'upload', label: 'Import backup', k: 'imp', act: () => sh.importSave() })),
    h('section', { class: 'danger-zone' }, h('h3', {}, 'Delete everything'), h('p', {}, 'Levels, coins, blueprints and free-play floors. Settings stay.'),
      button({ icon: 'trash', label: 'Delete my progress', k: 'wipe', cls: 'danger', act: () => sh.ask('Delete all progress?', 'This cannot be undone, except from a backup file.', 'Delete everything', () => sh.game.newGame(), true) }))];
};
