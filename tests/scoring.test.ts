import { describe, expect, it } from 'vitest';
import { COMBO_CAP, award, isOver, newScore, strike } from '../src/scenes/line/score';

describe('scoring', () => {
  it('climbs the combo and pays it out', () => {
    const sc = newScore();
    expect(award(sc, true)).toBe(10);
    expect(award(sc, true)).toBe(20);
    expect(award(sc, true)).toBe(30);
    expect(sc.score).toBe(60);
  });

  it('caps the combo at 8', () => {
    const sc = newScore();
    for (let i = 0; i < 40; i++) award(sc, true);
    expect(sc.combo).toBe(COMBO_CAP);
    expect(award(sc, true)).toBe(80);
  });

  it('resets the combo on a strike and pays nothing', () => {
    const sc = newScore();
    award(sc, true);
    award(sc, true);
    expect(award(sc, false)).toBe(0);
    expect(sc.combo).toBe(1);
    expect(sc.strikes).toBe(1);
  });

  it('ends the run on the third strike', () => {
    const sc = newScore();
    strike(sc);
    strike(sc);
    expect(isOver(sc)).toBe(false);
    strike(sc);
    expect(isOver(sc)).toBe(true);
  });

  it('never produces fractional scores', () => {
    const sc = newScore();
    for (let i = 0; i < 25; i++) award(sc, i % 7 !== 6);
    expect(Number.isInteger(sc.score)).toBe(true);
  });
});
