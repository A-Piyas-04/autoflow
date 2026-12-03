import { P } from '../../art/palette';
import { Rng } from '../../core/rng';
import { newBanner } from '../../ui/banner';
import type { BannerState } from '../../ui/banner';
import { newScore } from '../line/score';
import type { ScoreState } from '../line/score';

export type SlotId = 'cabinet' | 'calendar' | 'agent' | 'bin';
export type CardType = { id: string; label: string; glyph: string; slot: SlotId; colour(): string };

export const TYPES: readonly CardType[] = [
  { id: 'call', label: 'CALL', glyph: '☎', slot: 'cabinet', colour: () => P.amber },
  { id: 'mail', label: 'MAIL', glyph: '✉', slot: 'agent', colour: () => P.blue },
  { id: 'booking', label: 'BOOKING', glyph: '▤', slot: 'calendar', colour: () => P.green },
  { id: 'junk', label: 'JUNK', glyph: '×', slot: 'bin', colour: () => P.grey },
];

export const SLOTS: readonly { id: SlotId; label: string; x: number }[] = [
  { id: 'cabinet', label: 'CABINET', x: -5.1 },
  { id: 'calendar', label: 'CALENDAR', x: -1.7 },
  { id: 'agent', label: 'AGENT', x: 1.7 },
  { id: 'bin', label: 'BIN', x: 5.1 },
];

export const COUNTER_Y = 1.0;
export const QUEUE_Z = -0.75;
export const SLOT_Z = 2.3;
export const MAX_QUEUE = 8;
export const AUTOMATION_MS = 15_000;

export type Card = {
  type: CardType;
  patience: number;
  max: number;
  x: number;
  z: number;
  badge: boolean;
  flying: SlotId | null;
  fly: number;
  held: boolean;
};

export type DeskState = {
  cards: Card[];
  autos: Map<string, number>;
  score: ScoreState;
  rng: Rng;
  wave: number;
  waveMs: number;
  since: number;
  clockMs: number;
  held: Card | null;
  px: number;
  pz: number;
  phase: 'run' | 'over';
  banner: BannerState;
  newBest: boolean;
};

export function newDesk(seed: number): DeskState {
  return {
    cards: [], autos: new Map(), score: newScore(), rng: new Rng(seed),
    wave: 1, waveMs: 0, since: 0, clockMs: 0, held: null, px: 0, pz: 0,
    phase: 'run', banner: newBanner(), newBest: false,
  };
}

export const slotX = (id: SlotId): number => SLOTS.find((s) => s.id === id)?.x ?? 0;
export const queueX = (i: number): number => -5.6 + i * 1.46;
