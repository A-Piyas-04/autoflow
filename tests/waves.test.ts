import { describe, expect, it } from 'vitest';
import { TRAY_GRANTS, waveConfig } from '../src/scenes/line/waves';

describe('waves', () => {
  it('matches the authored table for waves 1-10', () => {
    expect(waveConfig(1).tickMs).toBe(600);
    expect(waveConfig(1).spawnEvery).toBe(6);
    expect(waveConfig(10).tickMs).toBe(300);
    expect(waveConfig(10).spawnEvery).toBe(3);
  });

  it('is monotonic in difficulty and never goes below the floors', () => {
    let prevTick = Infinity;
    let prevSpawn = Infinity;
    let prevBlocked = -1;
    for (let w = 1; w <= 80; w++) {
      const c = waveConfig(w);
      expect(c.tickMs).toBeLessThanOrEqual(prevTick);
      expect(c.spawnEvery).toBeLessThanOrEqual(prevSpawn);
      expect(c.blockedTiles).toBeGreaterThanOrEqual(prevBlocked);
      expect(c.tickMs).toBeGreaterThanOrEqual(220);
      expect(c.spawnEvery).toBeGreaterThanOrEqual(2);
      expect(c.blockedTiles).toBeLessThanOrEqual(8);
      prevTick = c.tickMs;
      prevSpawn = c.spawnEvery;
      prevBlocked = c.blockedTiles;
    }
  });

  it('unlocks kinds on schedule and never takes a machine away', () => {
    expect(waveConfig(1).kinds).toEqual(['order']);
    expect(waveConfig(3).kinds).toContain('inquiry');
    expect(waveConfig(9).kinds).toContain('spam');
    expect(TRAY_GRANTS[1].agent).toBe(4);
    expect(TRAY_GRANTS[9].bin).toBe(2);
  });

  it('holds glitches back until wave 4 and never faster than one per 6s', () => {
    expect(waveConfig(3).glitchHi).toBe(0);
    expect(waveConfig(4).glitchLo).toBe(9000);
    for (let w = 4; w <= 60; w++) {
      expect(waveConfig(w).glitchLo).toBeGreaterThanOrEqual(6000);
      expect(waveConfig(w).glitchHi).toBeGreaterThan(waveConfig(w).glitchLo);
    }
  });
});
