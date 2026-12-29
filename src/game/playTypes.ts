import type { Report } from '../core/grade';
import type { Sim } from '../core/sim';
import type { Graph, MachineType, PortId, SimEvent } from '../core/types';

export type Mode = 'incident' | 'build' | 'test' | 'operate';
export type Selection = { kind: 'machine' | 'wire'; id: number } | null;
export type Tool =
  | { kind: 'place'; type: MachineType }
  | { kind: 'move'; id: number }
  | { kind: 'wire'; from: number; port: PortId }
  | null;
export type Speed = 1 | 2 | 4;
export type Question = { title: string; body: string; yes: string; act: () => void };
export type Finished = { mode: Mode; graph: Graph; sim: Sim; report: Report; probe: boolean };

/** What the outside may want to react to. The rules never listen. */
export type PlayEvent =
  | { k: 'sim'; e: SimEvent }
  | { k: 'cue'; name: 'place' | 'wire' | 'cut' | 'pick' | 'refuse' | 'upgrade' | 'run' | 'pause' | 'undo' }
  | { k: 'say'; text: string; tone: 'info' | 'bad' }
  | { k: 'edit' }
  | { k: 'finished'; run: Finished };
