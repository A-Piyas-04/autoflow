import type { Placement } from '../core/graph';
import type { Targets } from '../core/grade';
import type { Wave, Policy, TrafficPlan } from '../core/traffic';
import type { Channel, MachineType, PortId, ServiceEvent } from '../core/types';
import type { Kind } from './messages';

export type ClientId = 'crumb' | 'pulse';

export type Prebuilt = {
  readonly machines: readonly Placement[];
  /** [from machine index, exit, to machine index] */
  readonly wires: readonly (readonly [number, PortId, number])[];
};

export type Mission = {
  /** Ids match the first AUTOFLOW, so old progress still counts. */
  readonly id: string;
  /** Raise this when tuning changes: older checkpoints and records are then not compared. */
  readonly rev: number;
  readonly number: number;
  readonly client: ClientId;
  readonly style: 'Construction' | 'Expansion' | 'Investigation' | 'Priority' | 'Resilience';
  readonly title: string;
  /** What the player sees go wrong before the brief, in one line. */
  readonly incident: string;
  readonly brief: string;
  readonly quote: string;
  readonly goals: readonly string[];
  readonly budget: number;
  readonly reward: number;
  readonly floor: number;
  readonly maxFloor: number;
  readonly tools: readonly MachineType[];
  /** Tools that appear for the first time here. */
  readonly introduces: readonly MachineType[];
  readonly prebuilt: Prebuilt;
  readonly plan: TrafficPlan;
  readonly sample: readonly (readonly [Kind, Channel])[];
  readonly targets: Targets;
  /** Observe, then concept, then an explicit suggestion the player asks for. */
  readonly hints: readonly [string, string, string];
  readonly thanks: string;
};

export type { Kind, Policy, ServiceEvent, Wave };
