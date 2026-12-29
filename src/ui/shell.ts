import type { Cue } from '../audio/cues';
import type { MachineType } from '../core/types';
import type { Game } from '../game/game';
import type { Piece } from '../game/reveal';
import type { FloorInput } from './floorInput';

export type SettingsTab = 'audio' | 'display' | 'controls' | 'access' | 'save';
export type RailTab = 'ops' | 'machine' | 'trace';
export type Tone = 'info' | 'bad' | 'good';

/** What the interface parts may ask of the application. */
export interface Shell {
  readonly game: Game;
  readonly input: FloorInput;
  readonly thumbs: Partial<Record<MachineType, string>>;
  rail: { open: boolean; tab: RailTab };
  /** Patch is allowed to teach and point. */
  readonly guided: boolean;
  /** Has this piece of the screen joined the game yet? */
  shows(piece: Piece): boolean;
  cue(name: Cue): void;
  /** The player moved on: the narrator stops. */
  hush(): void;
  say(text: string, tone?: Tone): void;
  settings(tab?: SettingsTab): void;
  pause(): void;
  ask(title: string, body: string, yes: string, act: () => void, danger?: boolean): void;
  name(title: string, initial: string, act: (name: string) => void): void;
  plans(): void;
  showRail(tab: RailTab): void;
  zoom(factor: number): void;
  frame(): void;
  exportSave(): void;
  importSave(): void;
  applySettings(): void;
  /** Redraw everything that shows game state. */
  refresh(): void;
}
