import { def } from '../content/machines';
import { machineOf } from '../core/graph';
import type { Play } from '../game/play';
import type { FloorInput } from './floorInput';
import type { Modals } from './modal';
import type { Shell } from './shell';
import type { Tray } from './tray';

const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName));

/** One keyboard map. Shortcuts stay out of the way of text fields, lists and dialogs. */
export function bindKeys(sh: Shell, modals: Modals, input: FloorInput, tray: Tray): void {
  // Focus rings belong to people who use the keyboard: they appear with the first key.
  window.addEventListener('pointerdown', () => delete document.documentElement.dataset.keys, { capture: true });
  window.addEventListener('keydown', (e) => {
    document.documentElement.dataset.keys = '';
    if (e.key === 'Escape') {
      if (escape(sh, modals, input)) e.preventDefault();
      return;
    }
    if (modals.open || typing(e.target)) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (!mod && key === 'm') {
      const s = sh.game.data.settings;
      s.mute = !s.mute;
      sh.applySettings();
      sh.say(s.mute ? 'Sound off' : 'Sound on');
      return;
    }
    const p = sh.game.screen === 'play' && !sh.game.cover ? sh.game.play : null;
    if (!p) return;
    if (mod) {
      if (key === 'z') e.shiftKey ? p.redo() : p.undo();
      else if (key === 'y') p.redo();
      else return;
      e.preventDefault();
      sh.refresh();
      return;
    }
    if (floorKey(sh, p, input, tray, e)) {
      e.preventDefault();
      sh.refresh();
    }
  });
}

function escape(sh: Shell, modals: Modals, input: FloorInput): boolean {
  if (modals.escape()) return true;
  const g = sh.game;
  const p = g.play;
  if (g.screen === 'play' && p) {
    if (g.cover === 'incident') g.endIncident();
    else if (g.cover === 'results') g.setCover(null);
    else if (g.cover === 'brief') g.startBuilding();
    else if (p.tool) p.tool = null;
    else if (p.selection) p.selection = null;
    else if (input.hand.tile) input.hand = { ...input.hand, tile: null, machine: null };
    else sh.pause();
    sh.refresh();
    return true;
  }
  if (g.screen === 'title') return false;
  g.go(g.screen === 'hub' ? 'title' : 'hub');
  return true;
}

function floorKey(sh: Shell, p: Play, input: FloorInput, tray: Tray, e: KeyboardEvent): boolean {
  const onButton = e.target instanceof HTMLElement && e.target.closest('button, a, summary, [role="tab"]') !== null;
  const arrow = ARROWS[e.key];
  if (arrow) return input.step(...arrow), true;
  if (e.key === 'Enter' && !onButton) return input.confirm(), true;
  if (e.key === ' ' && !onButton) return p.running ? p.togglePause() : sh.shows('open') && p.operate(), true;
  if (/^[1-9]$/.test(e.key)) {
    const type = tray.shown[Number(e.key) - 1];
    if (type) tray.pick(type);
    return !!type;
  }
  const sel = p.selection?.kind === 'machine' ? p.selection.id : null;
  switch (e.key.toLowerCase()) {
    case 't': if (!p.running && sh.shows('test')) p.test(); return true;
    case 'p': sh.pause(); return true;
    case 'f': sh.frame(); return true;
    case 'r': if (sel !== null) p.rotate(sel); return true;
    case 'c': return startWire(sh, p, sel);
    case '+': case '=': sh.zoom(1.25); return true;
    case '-': sh.zoom(0.8); return true;
    case 'delete': case 'backspace': p.remove(p.selection); return true;
    default: return false;
  }
}

/** Take a wire from the chosen machine. Pressing again moves on to its next exit. */
function startWire(sh: Shell, p: Play, id: number | null): boolean {
  const m = id === null ? undefined : machineOf(p.graph, id);
  if (!m) {
    sh.say('Choose a machine first, then press C.', 'bad');
    return true;
  }
  const ports = def(m.type).ports;
  const at = p.tool?.kind === 'wire' && p.tool.from === m.id ? ports.indexOf(p.tool.port) + 1 : 0;
  p.tool = { kind: 'wire', from: m.id, port: ports[at % ports.length] };
  sh.cue('pick');
  return true;
}
