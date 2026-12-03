import { P } from '../art/palette';

export type ChipId = 'EXTRACT' | 'RECORD' | 'REPLY' | 'LOOKUP' | 'CHECK' | 'REVIEW';
export type KindId = 'order' | 'inquiry' | 'booking' | 'complaint' | 'spam';

/** Every chip carries a glyph, so colour never carries meaning alone. */
export const CHIP_GLYPH: Record<ChipId, string> = {
  EXTRACT: '◆ ',
  RECORD: '■ ',
  REPLY: '▲ ',
  LOOKUP: '● ',
  CHECK: '✓ ',
  REVIEW: '◐ ',
};

export const ALL_CHIPS: readonly ChipId[] = ['EXTRACT', 'RECORD', 'REPLY', 'LOOKUP', 'CHECK', 'REVIEW'];

export type KindDef = {
  readonly id: KindId;
  readonly label: string;
  readonly glyph: string;
  readonly chips: readonly ChipId[];
  readonly unlocksAt: number;
  colour(): string;
};

export const KINDS: readonly KindDef[] = [
  { id: 'order', label: 'ORDER', glyph: '▣', chips: ['EXTRACT', 'RECORD', 'REPLY'], unlocksAt: 1, colour: () => P.amber },
  { id: 'inquiry', label: 'INQUIRY', glyph: '?', chips: ['EXTRACT', 'LOOKUP', 'REPLY'], unlocksAt: 3, colour: () => P.blue },
  { id: 'booking', label: 'BOOKING', glyph: '▤', chips: ['EXTRACT', 'CHECK', 'RECORD', 'REPLY'], unlocksAt: 5, colour: () => P.green },
  { id: 'complaint', label: 'COMPLAINT', glyph: '!', chips: ['EXTRACT', 'REVIEW', 'REPLY'], unlocksAt: 7, colour: () => P.red },
  { id: 'spam', label: 'SPAM', glyph: '×', chips: [], unlocksAt: 9, colour: () => P.grey },
];

const BY_ID = new Map<KindId, KindDef>(KINDS.map((k) => [k.id, k]));

export function kind(id: KindId): KindDef {
  const k = BY_ID.get(id);
  if (!k) throw new Error('unknown kind ' + id);
  return k;
}

/** Wave 1 teaches one stamp only; from wave 2 Orders want the full chain. */
export function chipsFor(id: KindId, wave: number): readonly ChipId[] {
  if (id === 'order' && wave < 2) return ['EXTRACT'];
  return kind(id).chips;
}

export function kindsAtWave(wave: number): readonly KindId[] {
  return KINDS.filter((k) => wave >= k.unlocksAt).map((k) => k.id);
}
