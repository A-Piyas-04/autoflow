import type { Audio } from '../../core/audio';
import { app } from './apps';
import type { PortId } from './apps';
import { distance, inPort, ND, NW, outPort, slotAt, slotX, slotZ } from './layout';
import { connect, cutWire, nodeById, place, removeNode } from './state';
import type { FlowNode, FlowRun, Item } from './state';

/**
 * Pointer editing on the board: grab a node to pull a wire out of it, drop the wire on
 * any other node, place a picked tool, remove things. A wire may be drawn either way
 * round: dragging from Send Email onto Gmail wires Gmail into Send Email.
 */

/** How close a dragged wire must come to a node before the magnet catches it. */
const SNAP = 1.35;

export const nodeAt = (r: FlowRun, x: number, z: number): FlowNode | undefined =>
  r.nodes.find((n) => Math.abs(x - slotX(n.col)) < NW + 0.12 && Math.abs(z - slotZ(n.row)) < ND + 0.12);

const wired = (r: FlowRun, from: number, port: PortId, to: number): boolean =>
  r.wires.some((w) => w.from === from && w.port === port && w.to === to);

/** Can `from`'s exit feed `to` directly? */
function forward(r: FlowRun, from: number, port: PortId, to: number): boolean {
  const t = nodeById(r, to);
  if (!t || from === to) return false;
  return app(t.app).kind !== 'trigger' && !wired(r, from, port, to);
}

/** If not, can `to` feed `from` instead? Returns the exit to use. */
function backward(r: FlowRun, from: number, to: number): PortId | null {
  const src = nodeById(r, from);
  const dst = nodeById(r, to);
  if (!src || !dst || from === to || app(src.app).kind === 'trigger') return null;
  return app(dst.app).outs.find((p) => !wired(r, to, p, from)) ?? null;
}

/** Press on a node starts a wire from its nearest exit; press on an empty spot places the picked tool. */
export function press(r: FlowRun, x: number, z: number, audio: Audio): void {
  const n = nodeAt(r, x, z);
  if (n) {
    const outs = app(n.app).outs;
    let best = 0;
    for (let k = 1; k < outs.length; k++) {
      const dz = (k2: number): number => Math.abs(outPort(n.col, n.row, k2, outs.length)[1] - z);
      if (dz(k) < dz(best)) best = k;
    }
    r.drag = { from: n.id, port: outs[best] ?? 'out', x, z, snap: null };
    audio.play('tick', 0.8);
    return;
  }
  const s = slotAt(x, z);
  if (!r.selected || !s || !place(r, r.selected, s.col, s.row)) return;
  const placed = r.nodes[r.nodes.length - 1];
  r.fx.push({ node: placed.id, kind: 'place', at: r.tick });
  audio.play('thud', 1, 0.09);
  audio.play('latch', 0.6, 0.1);
}

/**
 * Move the dragged wire's tip. Near a node it can connect to, the magnet catches it and
 * the tip jumps to that node's socket. Returns true when the magnet catches a new node.
 */
export function aim(r: FlowRun, x: number, z: number): boolean {
  const d = r.drag;
  if (!d) return false;
  let best: FlowNode | null = null;
  let bd = SNAP;
  for (const n of r.nodes) {
    const dist = Math.hypot(x - slotX(n.col), (z - slotZ(n.row)) * 1.3);
    if (dist < bd && (forward(r, d.from, d.port, n.id) || backward(r, d.from, n.id))) {
      bd = dist;
      best = n;
    }
  }
  const was = d.snap;
  d.snap = best ? best.id : null;
  [d.x, d.z] = best ? inPort(best.col, best.row) : [x, z];
  return d.snap !== null && d.snap !== was;
}

/** Let go of the wire: connect to the caught node, either way round. Feedback on success. */
export function release(r: FlowRun, x: number, z: number, audio: Audio): boolean {
  const d = r.drag;
  r.drag = null;
  if (!d) return false;
  const to = d.snap ?? nodeAt(r, x, z)?.id;
  if (to === undefined || to === d.from) return false;
  const back = forward(r, d.from, d.port, to) ? null : backward(r, d.from, to);
  const ok = back ? connect(r, to, back, d.from) : connect(r, d.from, d.port, to);
  if (!ok) {
    audio.play('thunk', 0.6);
    return false;
  }
  const w = r.wires[r.wires.length - 1];
  const target = nodeById(r, w.to);
  if (target) target.flash = 14;
  r.fx.push({ node: w.to, kind: 'link', at: r.tick, wire: w.id });
  r.wired = true;
  audio.play('latch');
  audio.play('seat', 1, 0.03);
  audio.play('ting', 1, 0.08);
  return true;
}

export function removeAt(r: FlowRun, x: number, z: number, audio: Audio, drop: (i: Item) => void): void {
  const n = nodeAt(r, x, z);
  if (n) {
    if (removeNode(r, n.id, drop)) audio.play('thunk', 0.7);
    return;
  }
  const w = r.wires.find((x2) => distance(x2.curve, x, z) < 0.24);
  if (w) {
    cutWire(r, w.id, drop);
    audio.play('click', 0.6);
  }
}
