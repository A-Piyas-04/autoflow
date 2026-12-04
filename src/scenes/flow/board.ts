import type { Audio } from '../../core/audio';
import type { Intent } from '../../core/scene';
import { APP_LIST } from './apps';
import type { AppId } from './apps';
import { aim, nodeAt, press, release, removeAt } from './controls';
import { cutWire, removeNode } from './state';
import type { FlowRun, Item } from './state';

/**
 * Editing the workflow on the board: picking a part from the tray, placing it, wiring,
 * a node's menu, removing things. Reads and writes the scene's current run.
 */
export class Board {
  constructor(
    private readonly get: () => FlowRun,
    private readonly audio: Audio,
    private readonly drop: (i: Item) => void,
  ) {}

  /** The parts tray in table order: everything the level offers, plus anything unlocked. */
  palette(): AppId[] {
    const r = this.get();
    return APP_LIST.map((a) => a.id).filter((id) => r.stock[id] !== undefined);
  }

  /** Pick a part up from the tray, or put it back. */
  select(a: AppId | null): void {
    const r = this.get();
    r.selected = a === null || r.selected === a || (r.stock[a] ?? 0) <= 0 ? null : a;
    r.inspect = null;
    r.rev++;
    this.audio.play(r.selected ? 'select' : 'click');
  }

  /** Open a board node's menu, or close it with null. */
  inspect(id: number | null): void {
    const r = this.get();
    if (id === r.inspect) return;
    r.inspect = id;
    this.audio.play(id === null ? 'shut' : 'open', 1.3);
  }

  /** Cut every wire into and out of a node. */
  disconnect(id: number): void {
    const r = this.get();
    const cut = r.wires.filter((w) => w.from === id || w.to === id);
    for (const w of cut) cutWire(r, w.id, this.drop);
    if (cut.length) this.audio.play('click', 0.6);
  }

  /** Lift a placed node off the board, back into the parts tray. */
  takeBack(id: number): void {
    if (removeNode(this.get(), id, this.drop)) this.audio.play('thunk', 0.7);
  }

  /** Pointer and tray intents. Returns false for anything that is not about the board. */
  pointer(i: Intent, editing: boolean): boolean {
    const r = this.get();
    if (i.t === 'POINTER_MOVE') {
      r.hover.x = i.x;
      r.hover.z = i.y;
      if (aim(r, i.x, i.y)) this.audio.play('tick', 1.3);
    } else if (i.t === 'POINTER_DOWN') {
      if (!editing) return true;
      if (r.inspect !== null) this.inspect(null);
      if (i.right) removeAt(r, i.x, i.y, this.audio, this.drop);
      else press(r, i.x, i.y, this.audio);
    } else if (i.t === 'POINTER_UP') {
      if (!r.drag) return true;
      const from = r.drag.from;
      aim(r, i.x, i.y);
      // Pressed and let go on the same node without wiring anything: that is a click.
      if (!release(r, i.x, i.y, this.audio) && nodeAt(r, i.x, i.y)?.id === from) this.inspect(from);
    } else if (i.t === 'REMOVE') {
      if (!editing) return true;
      r.drag = null;
      removeAt(r, r.hover.x, r.hover.z, this.audio, this.drop);
    } else if (i.t === 'SELECT_TRAY') {
      const id = this.palette()[i.slot];
      if (id && editing) this.select(id);
    } else return false;
    return true;
  }
}
