import { describe, expect, it } from 'vitest';
import { KINDS, chipsFor } from '../src/data/kinds';
import type { ChipId } from '../src/data/kinds';
import { isCorrect } from '../src/scenes/line/score';
import { makeParcel } from '../src/scenes/line/parcel';

const parcel = (kindId: (typeof KINDS)[number]['id'], stamps: ChipId[]) => {
  const p = makeParcel(1, kindId, chipsFor(kindId, 9), 0);
  p.stamps = stamps;
  return p;
};

describe('validation', () => {
  for (const k of KINDS.filter((x) => x.id !== 'spam')) {
    const need = k.chips.slice();
    it(`${k.id}: complete chain is correct`, () => {
      expect(isCorrect(parcel(k.id, need.slice()), 'send')).toBe(true);
    });
    it(`${k.id}: incomplete chain is a strike`, () => {
      expect(isCorrect(parcel(k.id, need.slice(0, need.length - 1)), 'send')).toBe(false);
    });
    it(`${k.id}: out-of-order chain is a strike`, () => {
      const swapped = need.slice();
      const a = swapped[0];
      swapped[0] = swapped[1];
      swapped[1] = a;
      expect(isCorrect(parcel(k.id, swapped), 'send')).toBe(false);
    });
    it(`${k.id}: an extra stamp is a strike`, () => {
      expect(isCorrect(parcel(k.id, [...need, 'CHECK']), 'send')).toBe(false);
    });
    it(`${k.id}: binning real work is a strike`, () => {
      expect(isCorrect(parcel(k.id, need.slice()), 'discard')).toBe(false);
    });
    it(`${k.id}: falling through is a strike`, () => {
      expect(isCorrect(parcel(k.id, need.slice()), 'fall')).toBe(false);
    });
  }

  it('wave 1 orders only need EXTRACT', () => {
    const p = makeParcel(1, 'order', chipsFor('order', 1), 0);
    p.stamps = ['EXTRACT'];
    expect(isCorrect(p, 'send')).toBe(true);
    expect(chipsFor('order', 2).length).toBe(3);
  });
});
