import type { ChipId } from '../../data/kinds';
import type { MachineId } from '../line/machines';
import { machine } from '../line/machines';

export type PatchFault = 'NO_STAMP' | 'DOUBLE' | 'WRONG_STAMP' | 'STALLED';

export type CaseRow = {
  readonly id: string;
  /** The human symptom, in plain words. Never technical. */
  readonly symptom: string;
  readonly chain: readonly MachineId[];
  readonly culprit: number;
  readonly fault: PatchFault;
};

/** Twelve authored symptom/fault pairs, shuffled per run. Solvable by inspection alone. */
export const CASES: readonly CaseRow[] = [
  { id: 'twice', symptom: 'The same confirmation went out twice.', chain: ['agent', 'cabinet', 'clock', 'desk', 'dispatcher'], culprit: 4, fault: 'DOUBLE' },
  { id: 'blank', symptom: 'Replies go out blank.', chain: ['agent', 'library', 'cabinet', 'desk', 'dispatcher'], culprit: 0, fault: 'NO_STAMP' },
  { id: 'wrongday', symptom: 'Bookings land on the wrong day.', chain: ['agent', 'clock', 'cabinet', 'desk', 'dispatcher'], culprit: 1, fault: 'WRONG_STAMP' },
  { id: 'silent', symptom: 'Nothing has gone out since this morning.', chain: ['agent', 'library', 'cabinet', 'desk', 'dispatcher'], culprit: 1, fault: 'STALLED' },
  { id: 'reask', symptom: 'Customers are asked for details they already gave.', chain: ['agent', 'cabinet', 'library', 'desk', 'dispatcher'], culprit: 1, fault: 'NO_STAMP' },
  { id: 'pricelist', symptom: 'Answers quote the wrong price list.', chain: ['agent', 'library', 'clock', 'desk', 'dispatcher'], culprit: 1, fault: 'WRONG_STAMP' },
  { id: 'dupe', symptom: 'Two records appear for every customer.', chain: ['agent', 'cabinet', 'clock', 'desk', 'dispatcher'], culprit: 1, fault: 'DOUBLE' },
  { id: 'unread', symptom: 'Complaints go out without anyone reading them.', chain: ['agent', 'library', 'cabinet', 'desk', 'dispatcher'], culprit: 3, fault: 'NO_STAMP' },
  { id: 'queue', symptom: 'Everything waits in the queue all day.', chain: ['agent', 'cabinet', 'clock', 'desk', 'dispatcher'], culprit: 2, fault: 'STALLED' },
  { id: 'doubleteam', symptom: 'The team gets each complaint twice.', chain: ['agent', 'library', 'desk', 'cabinet', 'dispatcher'], culprit: 2, fault: 'DOUBLE' },
  { id: 'nonsense', symptom: 'Confirmations say the wrong thing entirely.', chain: ['agent', 'cabinet', 'clock', 'desk', 'dispatcher'], culprit: 0, fault: 'WRONG_STAMP' },
  { id: 'untold', symptom: 'Orders are recorded but nobody is told.', chain: ['agent', 'cabinet', 'library', 'desk', 'dispatcher'], culprit: 4, fault: 'STALLED' },
];

export type Inspection = {
  machine: MachineId;
  into: readonly ChipId[];
  out: readonly ChipId[];
  /** True once the line past this point has nothing to show. */
  starved: boolean;
};

const WRONG: Readonly<Record<ChipId, ChipId>> = {
  EXTRACT: 'REVIEW', RECORD: 'LOOKUP', REPLY: 'CHECK',
  LOOKUP: 'RECORD', CHECK: 'RECORD', REVIEW: 'EXTRACT',
};

/**
 * Derives what each machine would show on inspection. The faulty machine is the only one
 * whose output does not equal its input plus its own stamp.
 */
export function buildCase(row: CaseRow): Inspection[] {
  const out: Inspection[] = [];
  let acc: ChipId[] = [];
  let starved = false;
  for (let i = 0; i < row.chain.length; i++) {
    const id = row.chain[i];
    const stamp = machine(id).stamp;
    if (starved) {
      out.push({ machine: id, into: [], out: [], starved: true });
      continue;
    }
    const into = acc.slice();
    let next = acc.slice();
    if (i === row.culprit) {
      if (row.fault === 'NO_STAMP') {
        // nothing added
      } else if (row.fault === 'DOUBLE' && stamp) {
        next.push(stamp, stamp);
      } else if (row.fault === 'WRONG_STAMP' && stamp) {
        next.push(WRONG[stamp]);
      } else if (row.fault === 'STALLED') {
        next = [];
        starved = true;
      }
    } else if (stamp) {
      next.push(stamp);
    }
    out.push({ machine: id, into, out: starved ? [] : next, starved: false });
    acc = starved ? [] : next;
  }
  return out;
}
