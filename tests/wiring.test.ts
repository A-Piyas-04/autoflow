import { describe, expect, it } from 'vitest';
import { slotX, slotZ } from '../src/scenes/flow/layout';
import { FlowScene } from '../src/scenes/flow/scene';
import { nullView } from '../src/core/views';
import type { FlowRun } from '../src/scenes/flow/state';
import { stubApp } from './stub';

/** Open level 1 on its board, past the replay and the brief. */
function board(): { s: FlowScene; r: FlowRun } {
  const { app } = stubApp();
  const s = new FlowScene(app, nullView());
  s.openLevel(0);
  s.skipIntro();
  s.closeBrief();
  return { s, r: s.run };
}

const at = (col: number, row: number): { x: number; y: number } => ({ x: slotX(col), y: slotZ(row) });

/** A real drag: press, several moves on the way, release. */
function drag(s: FlowScene, from: { x: number; y: number }, to: { x: number; y: number }): void {
  s.onInput({ t: 'POINTER_DOWN', ...from, right: false });
  for (let k = 1; k <= 8; k++) {
    s.onInput({ t: 'POINTER_MOVE', x: from.x + ((to.x - from.x) * k) / 8, y: from.y + ((to.y - from.y) * k) / 8, down: true });
    s.update();
  }
  s.onInput({ t: 'POINTER_UP', ...to });
}

function placeSendEmail(s: FlowScene, col: number, row: number): number {
  s.board.select('sendEmail');
  s.onInput({ t: 'POINTER_DOWN', ...at(col, row), right: false });
  s.onInput({ t: 'POINTER_UP', ...at(col, row) });
  const n = s.run.nodes.find((x) => x.app === 'sendEmail');
  if (!n) throw new Error('Send Email was not placed');
  return n.id;
}

describe('wiring on the board works the way a player tries it', () => {
  it('Gmail to a Send Email placed anywhere', () => {
    const { s, r } = board();
    const gmail = r.nodes[0];
    const send = placeSendEmail(s, 4, 3);
    drag(s, at(gmail.col, gmail.row), at(4, 3));
    expect(r.wires).toMatchObject([{ from: gmail.id, to: send }]);
  });

  it('dragging backwards, from Send Email onto Gmail, wires Gmail into Send Email', () => {
    const { s, r } = board();
    const gmail = r.nodes[0];
    const send = placeSendEmail(s, 0, 3);
    drag(s, at(0, 3), at(gmail.col, gmail.row));
    expect(r.wires).toMatchObject([{ from: gmail.id, port: 'out', to: send }]);
  });

  it('letting go near a node, not on it, still connects: the magnet catches it', () => {
    const { s, r } = board();
    const gmail = r.nodes[0];
    placeSendEmail(s, 3, 1);
    drag(s, at(gmail.col, gmail.row), { x: slotX(3) - 1.0, y: slotZ(1) + 0.3 });
    expect(r.wires.length).toBe(1);
  });

  it('a slow drag is never mistaken for a delete', () => {
    const { s, r } = board();
    const gmail = r.nodes[0];
    placeSendEmail(s, 2, 1);
    s.onInput({ t: 'POINTER_DOWN', ...at(gmail.col, gmail.row), right: false });
    for (let t = 0; t < 40; t++) s.update();
    s.onInput({ t: 'POINTER_MOVE', ...at(2, 1), down: true });
    s.onInput({ t: 'POINTER_UP', ...at(2, 1) });
    expect(r.nodes.length).toBe(2);
    expect(r.wires.length).toBe(1);
  });

  it('a new wire and a placed node leave a burst the view can play while building', () => {
    const { s, r } = board();
    placeSendEmail(s, 2, 1);
    expect(r.fx.some((f) => f.kind === 'place')).toBe(true);
    drag(s, at(r.nodes[0].col, r.nodes[0].row), at(2, 1));
    expect(r.fx.some((f) => f.kind === 'link' && f.wire === r.wires[0].id)).toBe(true);
    const t0 = r.tick;
    s.update();
    expect(r.tick).toBe(t0 + 1);
  });
});

describe('New game', () => {
  it('clears solved requests, keeps settings, and opens the first request', () => {
    const { app, store } = stubApp();
    store.markDone('bakery-1');
    store.markDone('bakery-2');
    app.save.options.sound = false;
    const s = new FlowScene(app, nullView());
    s.enter();
    s.newGame();
    for (let t = 0; t < 40 && s.inFront(); t++) s.update();
    expect(app.save.done).toEqual([]);
    expect(app.save.options.sound).toBe(false);
    expect(s.run.index).toBe(0);
    expect(s.run.phase).toBe('intro');
  });
});
