import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/content/lessons';
import { MACHINES, def } from '../src/content/machines';
import { MISSIONS, missionById } from '../src/content/missions';
import type { Mission } from '../src/content/missions';
import { notice, step } from '../src/game/coach';
import { Game } from '../src/game/game';
import { countGoal } from '../src/game/goals';
import { Play } from '../src/game/play';
import { extraOpen, stageOf } from '../src/game/progress';
import { shelf, shows } from '../src/game/reveal';
import type { Piece } from '../src/game/reveal';
import { defaultData } from '../src/persistence/schema';
import { Store } from '../src/persistence/store';
import { freeLine } from '../src/ui/labels';
import { SOLUTIONS } from './solutions';

const mission = (id: string): Mission => { const m = missionById(id); if (!m) throw new Error(id); return m; };
const at = (id: string, stage = mission(id).number): Play => { const p = new Play(mission(id), null, false); p.stage = stage; return p; };
const PIECES: readonly Piece[] = ['coins', 'open', 'day', 'undo', 'test', 'speed', 'turn', 'view', 'details', 'step'];
const seen = (p: Play): Piece[] => PIECES.filter((x) => shows(p, x, true));
const finish = (p: Play): void => { while (p.running) p.advance(50); };

/** Do what the hand on the screen shows, in order, and nothing else. */
function obey(p: Play): string[] {
  const did: string[] = [];
  for (let i = 0; i < 40; i++) {
    const l = notice(p, false);
    if (!l?.lesson || !l.point) return did;
    did.push(l.point.at);
    if (l.point.at === 'card') {
      expect(shelf(p, true)).toContain(l.point.type);
      expect(p.place(l.point.type, l.point.x, l.point.y)).toBe(true);
    } else if (l.point.at === 'wire') expect(p.connect(l.point.from, l.point.port, l.point.to)).toBe(true);
    else if (l.point.at === 'button') {
      expect(shows(p, l.point.k === 'test' ? 'test' : 'open', true)).toBe(true);
      if (l.point.k === 'open') { p.operate(); return did; }
      p.test();
      finish(p);
    }
  }
  return did;
}

describe('one thing at a time', () => {
  it('starts with a menu, one card and a hand: nothing else', () => {
    const p = at('bakery-1');
    expect(seen(p).filter((x) => x !== 'day')).toEqual([]);
    expect(shelf(p, true)).toEqual(['email']);
    p.place('email', 2, 1);
    expect(seen(p)).toContain('coins');
    expect(shows(p, 'open', true)).toBe(false);
    p.connect(1, 'out', 2);
    expect(shows(p, 'open', true)).toBe(true);
  });
  it('only ever adds pieces from one level to the next', () => {
    let last: Piece[] = [];
    for (const m of MISSIONS) {
      const p = at(m.id);
      p.schooled = true;
      p.place(m.tools[0], 2, 1);
      const now = seen(p);
      for (const x of last) expect(now, `${x} on ${m.id}`).toContain(x);
      expect(now.length - last.length, m.id).toBeLessThanOrEqual(3);
      last = now;
    }
    expect(last).toEqual(PIECES);
  });
  it('brings the shelf of level two out piece by piece, and all of it once the lesson is over', () => {
    const p = at('bakery-2');
    const sizes: number[] = [shelf(p, true).length];
    for (const s of LESSONS['bakery-2']) if (s.do === 'place') { p.place(s.type, ...s.at); sizes.push(shelf(p, true).length); }
    expect(sizes[0]).toBe(1);
    p.schooled = true;
    expect(shelf(p, true)).toEqual(['extract', 'check', 'email', 'reply']);
    expect(shelf(at('bakery-2', 4), true)).toContain('balance');
  });
  it('hides nothing from a player who comes back, or in the sandbox', () => {
    expect(seen(at('bakery-1', 8))).toEqual(PIECES);
    expect(shelf(new Play(null, null, true), true)).toHaveLength(MACHINES.filter((m) => m.family !== 'source').length);
  });
  it('shows the way out of a lesson: skipping brings the buttons at once', () => {
    const p = at('bakery-2');
    p.schooled = true;
    expect([step(p), shows(p, 'open', true), shows(p, 'test', true)]).toEqual([null, true, true]);
  });
  it('opens the side rooms one by one', () => {
    const d = defaultData();
    const open = (): boolean[] => (['tech', 'sandbox', 'blueprints'] as const).map((x) => extraOpen(d, x));
    expect([stageOf(d), ...open()]).toEqual([1, false, false, false]);
    for (const m of MISSIONS.slice(0, 1)) d.campaign.completed[m.id] = { legacyStars: 0, shifts: 1, best: null };
    expect(open()).toEqual([true, false, false]);
    for (const m of MISSIONS.slice(0, 3)) d.campaign.completed[m.id] = { legacyStars: 0, shifts: 1, best: null };
    expect(open()).toEqual([true, true, true]);
  });
});

describe('lessons', () => {
  it.each(['bakery-1', 'bakery-2'])('%s: following the hand passes the level', (id) => {
    const p = at(id);
    const did = obey(p);
    expect(did.at(-1)).toBe('button');
    finish(p);
    expect([p.last?.mode, p.last?.report.passed]).toEqual(['operate', true]);
  });
  it('is over after the first shift, and stays over', () => {
    const g = new Game(new Store(null, 't'));
    g.openContract(MISSIONS[0]);
    g.endIncident();
    g.startBuilding();
    if (!g.play) throw new Error('no floor');
    expect([g.play.stage, step(g.play)?.do]).toEqual([1, 'place']);
    obey(g.play);
    finish(g.play);
    g.leaveFloor('hub');
    g.openContract(MISSIONS[0]);
    expect(g.play.schooled).toBe(true);
  });
  it('uses exits that exist, and speaks in a few words', () => {
    for (const s of Object.values(LESSONS).flat()) {
      expect(s.say.replaceAll('*', '').length, s.say).toBeLessThanOrEqual(44);
      expect(s.say.split('*').length % 2, s.say).toBe(1);
      if (s.do === 'wire') expect(def(s.from).ports).toContain(s.port);
    }
  });
});

describe('live goal counters', () => {
  it('end full on a passed shift, for every level', () => {
    for (const m of MISSIONS) {
      const s = SOLUTIONS.find((x) => x.mission === m.id);
      const p = at(m.id, 99);
      p.load({ ok: true, graph: s?.build().g ?? p.graph, id: 0 });
      p.operate();
      const before = m.goals.map((g) => countGoal(p, g));
      const { sim } = p;
      finish(p);
      p.sim = sim;
      m.goals.forEach((g, i) => {
        const c = countGoal(p, g);
        expect(c === null, g.text).toBe(!g.count);
        if (!c) return;
        expect(before[i]?.done, g.text).toBe(0);
        expect(c.total, g.text).toBeGreaterThan(0);
        expect([g.text, c.done, c.bad]).toEqual([g.text, c.total, 0]);
      });
    }
  });
});

describe('labels', () => {
  it('always finds a free line, whatever the zoom', () => {
    for (let k = 0; k < 4000; k++) {
      const y = 200 + k * 0.37719;
      const taken = [100, y, 110, y + 11.3, 90, y + 19.0000001, 100, y + 37.99999];
      const got = freeLine(taken, 100, y + (k % 40) - 20);
      for (let i = 1; i < taken.length; i += 2) expect(Math.abs(taken[i] - got)).toBeGreaterThan(17.9);
    }
  });
});
