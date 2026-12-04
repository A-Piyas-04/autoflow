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
  it('round-trips solved levels through storage, once each', () => {
    const backing = new MemStore();
    const a = new Store(backing);
    a.markDone('bakery-1');
    a.markDone('bakery-1');
    expect(new Store(backing).data.done).toEqual(['bakery-1']);
  });

  it('keeps options from an old v1 save and drops what no longer exists', () => {
    const s = migrate({ v: 1, best: { line: 900 }, options: { sound: false } });
    expect(s).toEqual({ ...defaultSave(), options: { ...defaultSave().options, sound: false } });
  });

  it('survives unparseable JSON and throwing storage', () => {
    const backing = new MemStore();
    backing.setItem(SAVE_KEY, '{not json');
    expect(new Store(backing).data).toEqual(defaultSave());
    const t = new Store(throwing);
    t.markDone('gym-1');
    expect(t.data.done).toEqual(['gym-1']);
  });
});

describe('settings and stars in the save', () => {
  it('fills new settings on an old save, clamps volumes, and drops junk stars', () => {
    const s = migrate({ v: 2, done: ['bakery-1'], stars: { 'bakery-1': 2, x: 9, y: 'three' }, options: { volume: 4, sfx: -1 } });
    expect(s.options.volume).toBe(1);
    expect(s.options.sfx).toBe(0);
    expect(s.options.hints).toBe(true);
    expect(s.stars).toEqual({ 'bakery-1': 2 });
  });

  it('keeps the best stars, and New game clears them', () => {
    const t = new Store(new MemStore());
    t.award('gym-1', 2);
    t.award('gym-1', 1);
    expect(t.data.stars['gym-1']).toBe(2);
    t.resetProgress();
    expect(t.data.stars).toEqual({});
  });
});
