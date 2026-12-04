import { describe, expect, it } from 'vitest';
import { coach } from '../src/scenes/flow/coach';
import { slotX, slotZ } from '../src/scenes/flow/layout';
import { FlowScene } from '../src/scenes/flow/scene';
import { allResolved, step } from '../src/scenes/flow/sim';
import { rate, starCount } from '../src/scenes/flow/stars';
import { addNode, connect, newRun, resetTraffic } from '../src/scenes/flow/state';
import { nullView } from '../src/core/views';
import { stubApp } from './stub';

/** Level 1 on its board, past the replay and the brief. */
function board(): { s: FlowScene; store: ReturnType<typeof stubApp>['store'] } {
  const { app, store } = stubApp();
  const s = new FlowScene(app, nullView());
  s.openLevel(0);
  s.skipIntro();
  s.closeBrief();
  return { s, store };
}

const at = (col: number, row: number): { x: number; y: number } => ({ x: slotX(col), y: slotZ(row) });
const tap = (s: FlowScene, p: { x: number; y: number }): void => {
  s.onInput({ t: 'POINTER_DOWN', ...p, right: false });
  s.onInput({ t: 'POINTER_UP', ...p });
};

/** Place Send Email at (3,1) and wire Gmail into it. */
function solve(s: FlowScene): void {
  s.board.select('sendEmail');
  tap(s, at(3, 1));
  const gmail = s.run.nodes[0];
  s.onInput({ t: 'POINTER_DOWN', ...at(gmail.col, gmail.row), right: false });
  s.onInput({ t: 'POINTER_MOVE', ...at(3, 1), down: true });
  s.onInput({ t: 'POINTER_UP', ...at(3, 1) });
}

function finish(s: FlowScene): void {
  s.play();
  for (let t = 0; t < 4000 && s.run.phase === 'run'; t++) s.update();
}

describe('the pause menu', () => {
  it('freezes the game, ignores the board, and Esc resumes', () => {
    const { s } = board();
    solve(s);
    s.play();
    for (let t = 0; t < 20; t++) s.update();
    s.onInput({ t: 'BACK' });
    expect(s.paused).toBe(true);
    const tick = s.run.tick;
    for (let t = 0; t < 50; t++) s.update();
    expect(s.run.tick).toBe(tick);
    s.onInput({ t: 'POINTER_DOWN', ...at(3, 1), right: true });
    expect(s.run.nodes.length).toBe(2);
    s.onInput({ t: 'BACK' });
    expect(s.paused).toBe(false);
    s.update();
    expect(s.run.tick).toBe(tick + 1);
  });

  it('Esc peels back one layer at a time: node menu, picked part, then pause', () => {
    const { s } = board();
    s.board.select('sendEmail');
    s.onInput({ t: 'BACK' });
    expect(s.run.selected).toBeNull();
    expect(s.paused).toBe(false);
    tap(s, at(0, 1));
    expect(s.run.inspect).toBe(s.run.nodes[0].id);
    s.onInput({ t: 'BACK' });
    expect(s.run.inspect).toBeNull();
    s.onInput({ t: 'BACK' });
    expect(s.paused).toBe(true);
  });

  it('restart clears the board and replays the request', () => {
    const { s } = board();
    solve(s);
    s.pause();
    s.restart();
    expect(s.paused).toBe(false);
    expect(s.run.phase).toBe('intro');
    expect(s.run.wires.length).toBe(0);
  });
});

describe('a node menu', () => {
  it('opens on a click, cuts wires, and sends a part back to the tray', () => {
    const { s } = board();
    solve(s);
    const send = s.run.nodes.find((n) => n.app === 'sendEmail');
    if (!send) throw new Error('no Send Email');
    tap(s, at(send.col, send.row));
    expect(s.run.inspect).toBe(send.id);
    s.board.disconnect(send.id);
    expect(s.run.wires.length).toBe(0);
    s.board.takeBack(send.id);
    expect(s.run.nodes.some((n) => n.id === send.id)).toBe(false);
    expect(s.run.stock.sendEmail).toBe(1);
    expect(s.run.inspect).toBeNull();
  });

  it('a client app cannot be taken off the board', () => {
    const { s } = board();
    s.board.takeBack(s.run.nodes[0].id);
    expect(s.run.nodes.length).toBe(1);
  });
});

describe('stars', () => {
  it('a clean first run earns all three, and the best is saved', () => {
    const { s, store } = board();
    solve(s);
    finish(s);
    expect(s.run.result?.pass).toBe(true);
    expect(starCount(s.stars)).toBe(3);
    expect(store.data.stars['bakery-1']).toBe(3);
  });

  it('a failed run first costs the first-run star, never the saved best', () => {
    const { s, store } = board();
    store.award('bakery-1', 3);
    finish(s);
    expect(s.run.result?.pass).toBe(false);
    s.stop();
    solve(s);
    finish(s);
    expect(s.stars.map((x) => x.got)).toEqual([true, false, true]);
    expect(store.data.stars['bakery-1']).toBe(3);
  });

  it('a part that never handled a message costs the no-idle-parts star', () => {
    const r = newRun(0);
    const send = addNode(r, 'sendEmail', 2, 1, false);
    addNode(r, 'alert', 4, 2, false);
    connect(r, r.nodes[0].id, 'out', send.id);
    r.phase = 'run';
    resetTraffic(r, r.batch.length);
    for (let t = 0; t < 8000 && !allResolved(r); t++) step(r);
    const ok = r.outcomes.filter((o) => o.ok).length;
    r.result = { pass: ok === r.outcomes.length, ok, total: r.outcomes.length };
    expect(rate(r, 0).map((x) => x.got)).toEqual([true, true, false]);
  });
});

describe('the guide', () => {
  it('walks the first request step by step, then goes quiet when tips are off', () => {
    const { s } = board();
    const say = (): string => coach(s.run, true)?.key.split(':')[1] ?? '';
    expect(say()).toBe('pick');
    expect(coach(s.run, true)?.point).toEqual({ t: 'tool', app: 'sendEmail' });
    s.board.select('sendEmail');
    expect(say()).toBe('place');
    tap(s, at(3, 1));
    expect(say()).toBe('wire');
    solve(s);
    expect(say()).toBe('go');
    expect(coach(s.run, true)?.point).toEqual({ t: 'run' });
    expect(coach(s.run, false)).toBeNull();
  });

  it('always explains a failed run, naming the customer it failed', () => {
    const { s } = board();
    finish(s);
    const line = coach(s.run, false);
    expect(line?.mood).toBe('bad');
    expect(line?.text).toContain(s.run.outcomes[0].msg.name);
  });
});

describe('keys', () => {
  it('Space skips the replay, starts building, then runs the workflow', () => {
    const { app } = stubApp();
    const s = new FlowScene(app, nullView());
    s.openLevel(0);
    s.onInput({ t: 'ACTION' });
    expect(s.run.phase).toBe('brief');
    expect(s.introBad).toBe(s.run.batch.length);
    s.onInput({ t: 'ACTION' });
    expect(s.run.phase).toBe('build');
    solve(s);
    s.onInput({ t: 'ACTION' });
    expect(s.run.phase).toBe('run');
  });
});
