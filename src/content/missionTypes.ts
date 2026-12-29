import type { Placement } from '../core/graph';
import type { Targets } from '../core/grade';
import type { Wave, Policy, TrafficPlan } from '../core/traffic';
import type { Channel, Effect, MachineType, PortId, ServiceEvent } from '../core/types';
import type { Kind } from './messages';

export type ClientId = 'crumb' | 'pulse';

export type Prebuilt = {
  readonly machines: readonly Placement[];
  /** [from machine index, exit, to machine index] */
  readonly wires: readonly (readonly [number, PortId, number])[];
};

/** One thing the client wants, short enough to stay on screen, with what to count for it. */
export type Goal = {
  readonly icon: 'mail' | 'file' | 'bell' | 'chat' | 'people' | 'block' | 'shield';
  readonly text: string;
  /** Customers who need all of these exactly once, or spammers who should get nothing. */
  readonly count?: readonly Effect[] | 'spam';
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
  /** What goes wrong, in a few words, while the player watches it happen. */
  readonly incident: string;
  /** What the client says when handing over the job. One breath, no more. */
  readonly ask: string;
  readonly goals: readonly Goal[];
  readonly budget: number;
  readonly reward: number;
  readonly floor: number;
  readonly maxFloor: number;
  readonly tools: readonly MachineType[];
  /** Tools that appear for the first time here. */
  readonly introduces: readonly MachineType[];
  /** Allowed here, but kept off the shelf until the contract was finished once. */
  readonly later?: readonly MachineType[];
  readonly prebuilt: Prebuilt;
  readonly plan: TrafficPlan;
  readonly sample: readonly (readonly [Kind, Channel])[];
  readonly targets: Targets;
  /** Observe, then concept, then an explicit suggestion the player asks for. */
  readonly hints: readonly [string, string, string];
  readonly thanks: string;
};

export type { Kind, Policy, ServiceEvent, Wave };
