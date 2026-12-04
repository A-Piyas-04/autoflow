import type { Audio } from '../../core/audio';
import { app } from './apps';
import { distance, ND, NW, outPort, slotAt, slotX, slotZ } from './layout';
import { cutWire, place, removeNode } from './state';
import type { FlowNode, FlowRun, Item } from './state';

/** Pointer editing on the board: grab an exit to start a wire, place a tool, remove things. */

export const nodeAt = (r: FlowRun, x: number, z: number): FlowNode | undefined =>
  r.nodes.find((n) => Math.abs(x - slotX(n.col)) < NW + 0.12 && Math.abs(z - slotZ(n.row)) < ND + 0.12);

/** Press on a node starts a wire from its nearest exit; press on an empty spot places the picked tool. */
export function press(r: FlowRun, x: number, z: number, audio: Audio): void {
  const n = nodeAt(r, x, z);
  if (n) {
    const outs = app(n.app).outs;
    if (outs.length === 0) return;
    let best = 0;
    for (let k = 1; k < outs.length; k++) {
      const dz = (k2: number): number => Math.abs(outPort(n.col, n.row, k2, outs.length)[1] - z);
      if (dz(k) < dz(best)) best = k;
    }
    r.drag = { from: n.id, port: outs[best], x, z };
    return;
  }
  const s = slotAt(x, z);
  if (r.selected && s && place(r, r.selected, s.col, s.row)) audio.play('thunk');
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
