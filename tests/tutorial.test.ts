import { describe, expect, it } from 'vitest';
import { nullView } from '../src/core/views';
import { LineScene } from '../src/scenes/line/scene';
import { STEPS } from '../src/scenes/line/tutorial';
import { COLS, idx } from '../src/scenes/line/grid';
import type { LineRun } from '../src/scenes/line/state';
import { stubApp } from './stub';

/** The board plane in world units: cell centres are whole numbers from the origin. */
const at = (col: number, row: number) => ({ x: col - (COLS - 1) / 2, y: row - 2 });

function scene() {
  const s = stubApp();
  const sc = new LineScene(s.app, nullView<LineRun>(), () => 4242, 'tutorial');
  sc.enter();
  return { ...s, sc };
}

/** Plays frames until `ready` holds, then does `act`. Fails loudly if it never does. */
function until(sc: LineScene, ready: () => boolean, budget = 400): number {
  for (let t = 0; t < budget; t++) {
    if (ready()) return t;
    sc.update();
    sc.hud();
  }
  throw new Error('tutorial never reached the expected step');
}

const step = (sc: LineScene): number => sc.hud().coach?.step ?? 99;

describe('the guided first run', () => {
  it('opens on an empty board with belts in hand and nothing arriving', () => {
    const { sc } = scene();
    const m = sc.hud();
    expect(m.coach?.step).toBe(1);
    expect(m.coach?.total).toBe(STEPS.length);
    expect(m.selected).toBe('belt');
    // Nothing spawns while the first card is open: a new player cannot fail by reading.
    for (let t = 0; t < 40; t++) sc.update();
    expect(sc.hud().score).toBe(0);
    expect(sc.hud().strikes).toBe(0);
  });

  it('walks a player who does as they are told all the way to a real run', () => {
    const { sc, app, visited } = scene();

    // 1 - drag a belt from beside the mailbox to the dock.
    for (let c = 1; c <= COLS - 2; c++) {
      sc.onInput({ t: 'POINTER_DOWN', ...at(c, 2), right: false });
      sc.onInput({ t: 'POINTER_MOVE', ...at(c + 1, 2), down: true });
    }
    sc.onInput({ t: 'POINTER_UP', ...at(COLS - 1, 2) });
    until(sc, () => step(sc) === 2);

    // 2 - the first order runs the bare line and arrives unfinished, at no cost.
    until(sc, () => step(sc) === 3);
    expect(sc.hud().score).toBe(0);
    expect(sc.hud().strikes).toBe(0);

    // 3 - a card the player closes themselves.
    expect(sc.hud().coach?.next).toBe(true);
    sc.onInput({ t: 'ACTION' });
    expect(step(sc)).toBe(4);

    // 4 - drop an agent onto the belt.
    sc.onInput({ t: 'SELECT_TRAY', slot: 1 });
    sc.onInput({ t: 'POINTER_DOWN', ...at(2, 2), right: false });
    until(sc, () => step(sc) === 5);

    // 5 - now the same order scores.
    until(sc, () => step(sc) === 6);
    expect(sc.hud().score).toBeGreaterThan(0);

    // 6 - the chain step hands over the parts it asks for, and wants them in order.
    const m = sc.hud();
    expect(m.wave).toBe(2);
    expect(m.tray?.find((s) => s.id === 'cabinet')?.count).toBeGreaterThan(0);
    sc.onInput({ t: 'SELECT_TRAY', slot: 2 });
    sc.onInput({ t: 'POINTER_DOWN', ...at(4, 2), right: false });
    sc.onInput({ t: 'SELECT_TRAY', slot: 3 });
    sc.onInput({ t: 'POINTER_DOWN', ...at(6, 2), right: false });
    until(sc, () => step(sc) === 7);

    // 7 - the full chain scores on its own.
    until(sc, () => step(sc) === 8);

    // 8 - the repair step breaks a machine; two taps on it clear the fault.
    expect(idx(2, 2)).toBeGreaterThan(0);
    sc.onInput({ t: 'POINTER_DOWN', ...at(2, 2), right: false });
    sc.onInput({ t: 'POINTER_DOWN', ...at(2, 2), right: false });
    until(sc, () => step(sc) === 9);

    // 9 - the last card hands over to an unguided run, and never asks again.
    sc.onInput({ t: 'ACTION' });
    sc.update();
    expect(app.save.seen.tutorial).toBe(true);
    expect(visited).toContain('line');
  });

  it('can be skipped, and is not offered twice', () => {
    const { sc, app, visited } = scene();
    sc.onInput({ t: 'BACK' });
    expect(app.save.seen.tutorial).toBe(true);
    expect(visited).toEqual(['line']);
  });
});

describe('the coach points at what it is talking about', () => {
  it('rings the board cell and the tray button each step means', () => {
    const { sc } = scene();
    // Step one wants a belt laid beside the mailbox.
    expect(sc.hud().trayHint).toBe('belt');
    for (let c = 1; c <= COLS - 2; c++) {
      sc.onInput({ t: 'POINTER_DOWN', ...at(c, 2), right: false });
      sc.onInput({ t: 'POINTER_MOVE', ...at(c + 1, 2), down: true });
    }
    sc.onInput({ t: 'POINTER_UP', ...at(COLS - 1, 2) });
    until(sc, () => step(sc) === 3);
    sc.onInput({ t: 'ACTION' });
    // Step four wants the agent, and says so on the button as well as in the card.
    expect(step(sc)).toBe(4);
    expect(sc.hud().trayHint).toBe('agent');
    // A watching step points at nothing: there is nothing to press.
    sc.onInput({ t: 'SELECT_TRAY', slot: 1 });
    sc.onInput({ t: 'POINTER_DOWN', ...at(2, 2), right: false });
    until(sc, () => step(sc) === 5);
    expect(sc.hud().trayHint).toBe(null);
  });
});
