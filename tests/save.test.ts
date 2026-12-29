import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/content/missions';
import { Game } from '../src/game/game';
import { MAX_FILE, backupName, blueprintFile, readBackup, readBlueprint } from '../src/persistence/backup';
import { envelope, parseSave } from '../src/persistence/migrate';
import { LIMITS, SCHEMA_VERSION, defaultData } from '../src/persistence/schema';
import type { SaveData } from '../src/persistence/schema';
import { LEGACY_KEY, PREVIOUS_KEY, SAVE_KEY, Store } from '../src/persistence/store';
import type { StorageLike } from '../src/persistence/store';
import { SOLUTIONS } from './solutions';

class Memory implements StorageLike {
  readonly map = new Map<string, string>();
  full = false;
  getItem(k: string): string | null { return this.map.get(k) ?? null; }
  setItem(k: string, v: string): void {
    if (this.full) throw new DOMException('no room', 'QuotaExceededError');
    this.map.set(k, v);
  }
  removeItem(k: string): void { this.map.delete(k); }
}
const m1 = MISSIONS[0];

/** A game with a finished contract, a running shift, a blueprint and a sandbox floor. */
function busy(mem = new Memory()): { mem: Memory; game: Game } {
  const game = new Game(new Store(mem, 'tab-a'));
  game.openContract(m1);
  game.endIncident();
  game.startBuilding();
  const g = SOLUTIONS[1].build().g;
  game.play?.load({ ok: true, graph: g, id: 0 });
  game.play?.operate();
  while (game.play?.running) game.play.advance(50);
  game.setCover(null);
  game.saveBlueprint('One sender', g, 'test');
  game.newWorkspace('Playground');
  game.play?.operate();
  for (let i = 0; i < 300; i++) game.play?.advance(50);
  game.saveNow();
  return { mem, game };
}
const text = (d: SaveData): string => JSON.stringify(envelope(d, 1, 'x', '2026-01-01T00:00:00.000Z'));

describe('saving in the browser', () => {
  it('starts fresh, then comes back with everything', () => {
    const { mem, game } = busy();
    expect(new Store(new Memory(), 'n').origin).toBe('new');
    const back = new Store(mem, 'tab-b');
    expect(back.origin).toBe('loaded');
    expect(back.data).toEqual(game.data);
    expect(back.data.campaign.completed['bakery-1'].best?.medal).toBe('gold');
    expect(back.data.blueprints).toHaveLength(1);
    expect(back.data.sandboxWorkspaces).toHaveLength(1);
  });
  it('restores a running shift paused, and it ends the same way', () => {
    const { mem, game } = busy();
    const again = new Game(new Store(mem, 'tab-b'));
    again.openContract(m1);
    const [a, b] = [game.play, again.play];
    if (!a || !b) throw new Error('no floor');
    expect([b.mode, b.paused, b.sim?.s.now]).toEqual(['operate', true, a.sim?.s.now]);
    b.togglePause();
    while (a.running) a.advance(50);
    while (b.running) b.advance(50);
    expect(JSON.stringify(b.last?.sim.s.ledger)).toBe(JSON.stringify(a.last?.sim.s.ledger));
  });
  it('keeps the floor but not the shift when a contract was retuned', () => {
    const { mem } = busy();
    const raw = JSON.parse(mem.getItem(SAVE_KEY) ?? '');
    raw.data.activeContract.rev = 0;
    mem.setItem(SAVE_KEY, JSON.stringify(raw));
    const game = new Game(new Store(mem, 'b'));
    game.openContract(m1);
    expect(game.play?.mode).toBe('build');
    expect(game.play?.graph.machines).toHaveLength(2);
  });
  it('waits for a pause in editing before it writes', () => {
    const mem = new Memory();
    const s = new Store(mem, 'a');
    s.touch(1000);
    s.pump(1300);
    expect(mem.getItem(SAVE_KEY)).toBeNull();
    s.touch(1400);
    s.pump(2100);
    expect([mem.getItem(SAVE_KEY) !== null, s.status]).toEqual([true, 'saved']);
  });
  it('falls back to the previous save when the newest is damaged', () => {
    const { mem, game } = busy();
    game.saveNow();
    expect(mem.getItem(PREVIOUS_KEY)).not.toBeNull();
    mem.setItem(SAVE_KEY, (mem.getItem(SAVE_KEY) ?? '').slice(0, 400));
    const back = new Store(mem, 'b');
    expect(back.origin).toBe('recovered');
    expect(back.data.campaign.credits).toBe(game.data.campaign.credits);
  });
  it('keeps an unreadable save aside instead of deleting it', () => {
    const mem = new Memory();
    mem.setItem(SAVE_KEY, '{broken');
    const s = new Store(mem, 'a');
    expect(s.origin).toBe('lost');
    s.flush(0, true);
    expect([...mem.map.values()]).toContain('{broken');
  });
  it('says so when storage is full or forbidden, and still exports', () => {
    const { mem, game } = busy();
    mem.full = true;
    expect(game.store.flush(0)).toBe(false);
    expect([game.store.status, game.store.problem]).toEqual(['failed', 'The browser\'s storage is full.']);
    expect(parseSave(JSON.stringify(game.store.snapshot())).ok).toBe(true);
    mem.full = false;
    expect(game.store.flush(1)).toBe(true);
    const none = new Store(null, 'x');
    expect([none.status, none.flush(0), parseSave(JSON.stringify(none.snapshot())).ok]).toEqual(['blocked', false, true]);
  });
  it('never overwrites a newer save from another tab without asking', () => {
    const { mem, game } = busy();
    const other = new Game(new Store(mem, 'tab-b'));
    other.data.campaign.credits = 4321;
    other.saveNow();
    game.store.noticeExternalWrite();
    expect(game.store.status).toBe('conflict');
    expect(game.store.flush(5)).toBe(false);
    expect(new Store(mem, 'c').data.campaign.credits).toBe(4321);
    game.store.takeOver(6);
    expect([game.store.status, new Store(mem, 'c').data.campaign.credits]).toEqual(['saved', game.data.campaign.credits]);
  });
  it('starts over without touching anything that is not its own', () => {
    const { mem, game } = busy();
    mem.setItem('someone.else', 'keep');
    game.data.settings.music = 0.1;
    game.newGame();
    const back = new Store(mem, 'b');
    expect(mem.getItem('someone.else')).toBe('keep');
    expect(back.data).toEqual({ ...defaultData(), settings: { ...defaultData().settings, music: 0.1 } });
  });
});

describe('progress from the first AUTOFLOW', () => {
  const old = { v: 2, done: ['bakery-1', 'bakery-2', 'nonsense'], stars: { 'bakery-1': 3 }, options: { sound: false, cbPalette: true, volume: 0.2 } };
  it('keeps access and stars, pays each reward once, and keeps the old text', () => {
    const mem = new Memory();
    mem.setItem(SAVE_KEY, JSON.stringify(old));
    const s = new Store(mem, 'a');
    expect(s.origin).toBe('migrated');
    expect(Object.keys(s.data.campaign.completed)).toEqual(['bakery-1', 'bakery-2']);
    expect(s.data.campaign.completed['bakery-1']).toEqual({ legacyStars: 3, best: null, shifts: 0 });
    expect([s.data.campaign.credits, s.data.settings.mute, s.data.settings.colourBlind, s.data.settings.master]).toEqual([750, true, true, 0.2]);
    s.flush(0, true);
    expect(mem.getItem(LEGACY_KEY)).toBe(JSON.stringify(old));
    const again = new Store(mem, 'b');
    expect([again.origin, again.data.campaign.credits]).toEqual(['loaded', 750]);
  });
});

describe('backup files', () => {
  it('has a dated name and survives a round trip word for word', () => {
    expect(backupName(new Date(2026, 0, 5, 9, 7))).toBe('AUTOFLOW-save-2026-01-05-0907.autoflow.json');
    const { game } = busy();
    const file = JSON.stringify(game.store.snapshot(), null, 1);
    const got = readBackup(file.length, file);
    if (!got.ok) throw new Error(got.why);
    expect(got.env.data).toEqual(JSON.parse(file).data);
    const other = new Game(new Store(new Memory(), 'z'));
    expect(other.importSave(got.env.data)).toBe(true);
    expect([other.screen, other.data.campaign.credits]).toEqual(['hub', game.data.campaign.credits]);
  });
  it('refuses the wrong file, a newer version, a cut file and a huge one, in plain words', () => {
    const say = (t: string, size = t.length): string => { const r = readBackup(size, t); return r.ok ? 'ok' : r.why; };
    expect(say('{"hello":1}')).toMatch(/not an AUTOFLOW save/);
    expect(say(text(defaultData()).replace(`"schemaVersion":${SCHEMA_VERSION}`, '"schemaVersion":99'))).toMatch(/newer version/);
    expect(say(text(defaultData()).slice(0, 200))).toMatch(/not valid JSON/);
    expect(say('{}', MAX_FILE + 1)).toMatch(/2 MB/);
  });
  it('refuses impossible content and leaves the current game alone', () => {
    const { mem, game } = busy();
    const before = mem.getItem(SAVE_KEY);
    const spoil: ((d: SaveData) => void)[] = [
      (d) => { d.campaign.credits = -5; }, (d) => { d.campaign.credits = Number.NaN; }, (d) => { d.campaign.rewardIds.push('x', 'x'); },
      (d) => { d.blueprints[0].graph.machines[1].x = 77; }, (d) => { d.blueprints[0].graph.edges[0].to = 999; }, (d) => { d.blueprints[0].graph.machines[1].tier = 9; },
      (d) => { d.sandboxWorkspaces.push(d.sandboxWorkspaces[0]); }, (d) => { d.blueprints[0].name = 'x'.repeat(LIMITS.name + 1); },
      (d) => { if (d.activeContract) d.activeContract.missionId = 'nope'; }, (d) => { d.blueprints = Array.from({ length: LIMITS.blueprints + 1 }, (_, i) => ({ ...d.blueprints[0], id: 'b' + i })); },
    ];
    for (const f of spoil) {
      const d = structuredClone(game.data);
      f(d);
      expect(readBackup(10, text(d)).ok, f.toString()).toBe(false);
    }
    expect(mem.getItem(SAVE_KEY)).toBe(before);
  });
  it('ignores prototype tricks', () => {
    const evil = text(defaultData()).replace('"completed":{}', '"completed":{"__proto__":{"polluted":true}}');
    readBackup(10, evil);
    expect(Object.prototype).not.toHaveProperty('polluted');
  });
  it('keeps the old game when the imported one cannot be stored', () => {
    const { mem, game } = busy();
    const credits = game.data.campaign.credits;
    mem.full = true;
    expect(game.importSave({ ...defaultData() })).toBe(false);
    expect(game.data.campaign.credits).toBe(credits);
  });
  it('shares blueprints as their own kind of file', () => {
    const { game } = busy();
    const file = blueprintFile(game.data.blueprints[0]);
    const got = readBlueprint(file.length, file);
    expect(got.ok && got.blueprint.graph).toEqual(game.data.blueprints[0].graph);
    const asSave = readBackup(file.length, file);
    expect(asSave.ok ? '' : asSave.why).toMatch(/blueprint/);
    const asPlan = readBlueprint(10, text(defaultData()));
    expect(asPlan.ok ? '' : asPlan.why).toMatch(/full save/);
  });
});
