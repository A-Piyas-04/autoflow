import type { ChipId } from '../../data/kinds';

export type MachineId =
  | 'belt' | 'agent' | 'cabinet' | 'gate' | 'library' | 'clock' | 'desk' | 'dispatcher' | 'bin';

export type Outputs = 'facing' | 'split' | 'none';
export type Terminal = 'send' | 'discard' | null;

export type MachineDef = {
  readonly id: MachineId;
  readonly label: string;
  /** Glossary / tooltip id in data/terms.ts, or null for the belt. */
  readonly term: string | null;
  readonly holdTicks: number;
  readonly stamp: ChipId | null;
  readonly outputs: Outputs;
  readonly terminal: Terminal;
  readonly rotatable: boolean;
  readonly glitchable: boolean;
  /** A parcel passing through clears the BACKLOG fault anywhere on the grid. */
  readonly clearsBacklog: boolean;
  /** Unlimited supply (belts only). */
  readonly infinite: boolean;
};

/** The behaviour table. Adding a machine is a row here plus a draw function. */
export const MACHINE_LIST: readonly MachineDef[] = [
  { id: 'belt', label: 'BELT', term: null, holdTicks: 0, stamp: null, outputs: 'facing', terminal: null, rotatable: true, glitchable: false, clearsBacklog: false, infinite: true },
  { id: 'agent', label: 'AGENT', term: 'agent', holdTicks: 1, stamp: 'EXTRACT', outputs: 'facing', terminal: null, rotatable: true, glitchable: true, clearsBacklog: false, infinite: false },
  { id: 'cabinet', label: 'CABINET', term: 'cabinet', holdTicks: 1, stamp: 'RECORD', outputs: 'facing', terminal: null, rotatable: true, glitchable: true, clearsBacklog: false, infinite: false },
  { id: 'dispatcher', label: 'DISPATCH', term: 'dispatcher', holdTicks: 0, stamp: 'REPLY', outputs: 'none', terminal: 'send', rotatable: false, glitchable: true, clearsBacklog: false, infinite: false },
  { id: 'library', label: 'LIBRARY', term: 'library', holdTicks: 2, stamp: 'LOOKUP', outputs: 'facing', terminal: null, rotatable: true, glitchable: true, clearsBacklog: false, infinite: false },
  { id: 'gate', label: 'GATE', term: 'gate', holdTicks: 0, stamp: null, outputs: 'split', terminal: null, rotatable: true, glitchable: true, clearsBacklog: false, infinite: false },
  { id: 'clock', label: 'CLOCK', term: 'clock', holdTicks: 3, stamp: 'CHECK', outputs: 'facing', terminal: null, rotatable: true, glitchable: true, clearsBacklog: true, infinite: false },
  { id: 'desk', label: 'DESK', term: 'desk', holdTicks: 2, stamp: 'REVIEW', outputs: 'facing', terminal: null, rotatable: true, glitchable: true, clearsBacklog: false, infinite: false },
  { id: 'bin', label: 'BIN', term: 'bin', holdTicks: 0, stamp: null, outputs: 'none', terminal: 'discard', rotatable: false, glitchable: false, clearsBacklog: false, infinite: false },
];

/** Tray order, which is also the 1-9 key order. */
export const TRAY_ORDER: readonly MachineId[] = MACHINE_LIST.map((m) => m.id);

const BY_ID = new Map<MachineId, MachineDef>(MACHINE_LIST.map((m) => [m.id, m]));

export function machine(id: MachineId): MachineDef {
  const m = BY_ID.get(id);
  if (!m) throw new Error('unknown machine ' + id);
  return m;
}
