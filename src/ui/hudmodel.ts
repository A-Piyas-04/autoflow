/**
 * What every scene hands the heads-up display, and nothing else. Scenes fill one of
 * these in place each frame; the DOM layer in hud.ts is the only thing that reads it.
 */
import { FONT, P } from '../art/palette';
import type { KindId } from '../data/kinds';
import type { MachineId } from '../scenes/line/machines';

export type TraySlot = { id: MachineId; label: string; count: number; infinite: boolean };

export type HudModel = {
  score: number;
  best: number;
  wave: number;
  combo: number;
  strikes: number;
  waveProgress: number;
  queue: readonly KindId[];
  tray: readonly TraySlot[] | null;
  selected: MachineId | null;
  banner: { left: number; title: string; sub: string };
  tip: { left: number; text: string; cell: number };
  over: { show: boolean; title: string; fresh: boolean };
  hint: string;
  cornerLeft: string;
  cornerRight: string;
  ticket: string | null;
  /** 0..1 remaining, or -1 when the mode has no timer. */
  timer: number;
  showStats: boolean;
  /** A single context button, used by Patch Shop's wrench. */
  action: { label: string; armed: boolean } | null;
  /** 0..1 red pulse when the player is punished. */
  flash: number;
  /** The tutorial's open step, or null outside the guided run. */
  coach: Coach | null;
  /** A tray button the tutorial is pointing at. */
  trayHint: MachineId | null;
};

export type Coach = {
  cue: string;
  title: string;
  body: string;
  step: number;
  total: number;
  /** The step waits for the player to close it. */
  next: boolean;
  /** The step is done and showing its tick mark. */
  ok: boolean;
};

export function newHudModel(): HudModel {
  return {
    score: 0, best: 0, wave: 1, combo: 1, strikes: 0, waveProgress: 0,
    queue: [], tray: null, selected: null,
    banner: { left: 0, title: '', sub: '' },
    tip: { left: 0, text: '', cell: -1 },
    over: { show: false, title: '', fresh: false },
    hint: '', cornerLeft: '', cornerRight: '', ticket: null, timer: -1, showStats: true, action: null,
    flash: 0, coach: null, trayHint: null,
  };
}

export const MACHINE_ICON: Record<MachineId, { glyph: string; tint: () => string }> = {
  belt: { glyph: '⇉', tint: () => P.slate600 },
  agent: { glyph: '◉', tint: () => P.blue },
  cabinet: { glyph: '▤', tint: () => P.teal },
  dispatcher: { glyph: '◈', tint: () => P.red },
  library: { glyph: '▥', tint: () => P.violet },
  gate: { glyph: '⋔', tint: () => P.slate700 },
  clock: { glyph: '◷', tint: () => P.pink },
  desk: { glyph: '✎', tint: () => P.green },
  bin: { glyph: '⌧', tint: () => P.grey },
};

/** Pushes every palette token into CSS custom properties, so there is one source. */
export function applyCssPalette(): void {
  const s = document.documentElement.style;
  for (const [k, v] of Object.entries(P)) s.setProperty('--' + k, v);
  s.setProperty('--font', FONT);
}

