import type { ChipId, KindId } from '../../data/kinds';

export type Parcel = {
  id: number;
  kind: KindId;
  /** Snapshotted at spawn: the chain this parcel must collect, in order. */
  required: readonly ChipId[];
  stamps: ChipId[];
  /** Cell index it occupies now, and the one it came from, for interpolation. */
  cell: number;
  from: number;
  /** 1 -> 0 stamp-pop animation, ticked down by the renderer's clock. */
  pop: number;
  /** A DUPLICATE clone, so a clone is never duplicated again. */
  clone: boolean;
  /** Ticks remaining inside the machine it sits in. */
  holdLeft: number;
  /** Resolved this tick; swept out of the live list at the end of the tick. */
  dead: boolean;
};

export function makeParcel(
  id: number,
  kind: KindId,
  required: readonly ChipId[],
  cell: number,
  clone = false,
): Parcel {
  return { id, kind, required, stamps: [], cell, from: cell, pop: 0, clone, holdLeft: 0, dead: false };
}

export function cloneParcel(p: Parcel, id: number): Parcel {
  return { ...p, id, stamps: p.stamps.slice(), clone: true, from: p.cell, pop: 0, holdLeft: 0, dead: false };
}

export function sameChips(a: readonly ChipId[], b: readonly ChipId[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
