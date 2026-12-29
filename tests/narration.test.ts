import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/content/lessons';
import { MISSIONS } from '../src/content/missions';
import LINES from '../src/content/narration.json';
import type { Line } from '../src/game/coach';
import { Game } from '../src/game/game';
import { Narration } from '../src/game/narration';
import { settings } from '../src/persistence/schema';
import { Store } from '../src/persistence/store';

const dir = join(__dirname, '../src/audio/voice');
const files = readdirSync(dir);
const ids = Object.keys(LINES);
const line = (id: string): Line => ({ id, text: '', mood: 'calm' });

describe('the narrator', () => {
  it('has one recording for every line, and no leftovers', () => {
    expect(files.sort()).toEqual(ids.map((id) => id.replace(':', '.') + '.mp3').sort());
  });
  it('stays short and small', () => {
    for (const [id, text] of Object.entries(LINES)) expect(text.split(' ').length, id).toBeLessThanOrEqual(24);
    expect(files.reduce((n, f) => n + statSync(join(dir, f)).size, 0)).toBeLessThan(1_000_000);
  });
  it('introduces every level, and speaks only for lesson steps that exist', () => {
    for (const m of MISSIONS) expect(ids).toContain('in-' + m.id);
    for (const id of ids.filter((x) => x.includes(':l-'))) {
      const [level, n] = id.split(':l-');
      expect(LESSONS[level]?.[Number(n)], id).toBeDefined();
    }
  });
  it('tells the story when a level opens, then leaves the card alone', () => {
    const g = new Game(new Store(null, 't'));
    const n = new Narration();
    expect(n.scene(g)).toBeNull();
    g.openContract(MISSIONS[0]);
    expect(n.scene(g)?.id).toBe('in-bakery-1');
    g.endIncident();
    expect(n.scene(g)).toBeNull();
  });
  it('says a lesson line once, and is silent for the rest', () => {
    const g = new Game(new Store(null, 't'));
    const n = new Narration();
    g.openContract(MISSIONS[0]);
    expect(n.coach(g, line('l-0'))).toBe('bakery-1:l-0');
    expect(n.coach(g, line('l-0'))).toBeNull();
    expect(n.coach(g, line('h-first'))).toBeNull();
    expect(n.coach(g, null)).toBeNull();
  });
  it('gives old saves a narrator volume', () => {
    expect(settings({ mute: true, master: 0.5 }, 'settings')).toMatchObject({ mute: true, master: 0.5, voice: 0.9 });
  });
});
