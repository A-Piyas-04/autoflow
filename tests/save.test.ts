import { describe, expect, it } from 'vitest';
import { SAVE_KEY, Store, defaultSave, migrate } from '../src/core/storage';
import type { StorageLike } from '../src/core/storage';

class MemStore implements StorageLike {
  map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
}

const throwing: StorageLike = {
  getItem() {
    throw new Error('denied');
  },
  setItem() {
    throw new Error('denied');
  },
};

describe('save', () => {
  it('round-trips through storage', () => {
    const backing = new MemStore();
    const a = new Store(backing);
    a.recordRun('line', 740, 1234);
    a.markTerm('agent');
    const b = new Store(backing);
    expect(b.data.best.line).toBe(740);
    expect(b.data.runs.line).toBe(1);
    expect(b.data.terms).toEqual(['agent']);
    expect(backing.getItem(SAVE_KEY)).toContain('740');
  });

  it('keeps the highest score only', () => {
    const backing = new MemStore();
    const s = new Store(backing);
    s.recordRun('line', 500, 1);
    s.recordRun('line', 200, 2);
    expect(s.data.best.line).toBe(500);
    expect(s.data.runs.line).toBe(2);
  });

  it('falls back field by field on corrupt, missing and wrong-typed data', () => {
    expect(migrate(null)).toEqual(defaultSave());
    expect(migrate('nonsense')).toEqual(defaultSave());
    expect(migrate({ best: 'oops', terms: 'nope', options: 5 })).toEqual(defaultSave());
    const partial = migrate({ v: 1, best: { line: 12.7, frontdesk: -4 }, options: { sound: 'yes' } });
    expect(partial.best.line).toBe(12);
    expect(partial.best.frontdesk).toBe(0);
    expect(partial.best.patchshop).toBe(0);
    expect(partial.options.sound).toBe(true);
    expect(partial.options.reducedMotion).toBe(false);
  });

  it('survives unparseable JSON in the key', () => {
    const backing = new MemStore();
    backing.setItem(SAVE_KEY, '{not json');
    const s = new Store(backing);
    expect(s.data).toEqual(defaultSave());
  });

  it('stays fully usable when every storage call throws', () => {
    const s = new Store(throwing);
    expect(s.data).toEqual(defaultSave());
    s.recordRun('patchshop', 90, 7);
    s.markTerm('gate');
    expect(s.data.terms).toEqual(['gate']);
    expect(s.firstSighting('clock')).toBe(true);
    expect(s.firstSighting('clock')).toBe(false);
    expect(s.data.best.patchshop).toBe(90);
    expect(() => s.flush()).not.toThrow();
  });

  it('works with no storage at all', () => {
    const s = new Store(null);
    s.recordRun('frontdesk', 42, 1);
    expect(s.data.best.frontdesk).toBe(42);
  });

  it('fires a tooltip once ever', () => {
    const s = new Store(new MemStore());
    expect(s.firstSighting('agent')).toBe(true);
    expect(s.firstSighting('agent')).toBe(false);
  });
});
