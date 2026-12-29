import { def } from '../content/machines';
import { floorSize, machineAt, machineOf } from '../core/graph';
import { outputSpot, portPoint, tileAt, tileCentre } from '../core/layout';
import type { Machine, PortId } from '../core/types';
import type { FloorView } from '../render/floor';
import { idleHand } from '../render/handview';
import type { Hand } from '../render/handview';
import type { Stage } from '../render/stage';
import type { Play } from '../game/play';

const TAP_PX = 7;
const PORT_PX = 24;

type Drag =
  | { kind: 'pan' }
  | { kind: 'wire'; tapped: boolean }
  | { kind: 'machine'; id: number }
  | null;
type Finger = { x: number; y: number };

/** Mouse, touch and pen on the floor. Speaks in the play session's commands only. */
export class FloorInput {
  hand: Hand = idleHand();
  /** Touch has no middle button: this makes one finger pan instead of build. */
  panMode = false;
  /** Tells the shell that the player touched a machine or wire, or has just put one down. */
  onSelect: (dropped: boolean) => void = () => undefined;
  private readonly fingers = new Map<number, Finger>();
  private drag: Drag = null;
  private from: Finger = { x: 0, y: 0 };
  private moved = false;
  private pinch = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly stage: Stage, private readonly view: FloorView, private readonly play: () => Play | null) {
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => this.cancel(e));
    canvas.addEventListener('pointerleave', () => { if (this.fingers.size === 0) this.hand = { ...this.hand, tile: null, machine: null, edge: null }; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      if (!this.play()) return;
      e.preventDefault();
      this.stage.zoomAt(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), e.clientX, e.clientY);
    }, { passive: false });
  }

  /** The machine whose body or floor tile is under a pixel. Tall machines are hit by their body too. */
  private machineUnder(p: Play, x: number, y: number): Machine | null {
    for (const h of [0.75, 0.35, 0]) {
      const at = this.stage.ground(x, y, h);
      const tile = at ? tileAt(p.graph, at) : null;
      const m = tile ? machineAt(p.graph, tile.x, tile.y) : undefined;
      if (m) {
        const c = tileCentre(p.graph, m.x, m.y);
        if (at && Math.abs(at.x - c.x) < 0.78 && Math.abs(at.z - c.z) < 0.78) return m;
      }
    }
    return null;
  }

  private portUnder(p: Play, x: number, y: number, reach: number): { m: Machine; port: PortId } | null {
    const at = { x: 0, y: 0 };
    let best: { m: Machine; port: PortId } | null = null;
    let d = reach * reach;
    for (const m of p.graph.machines) {
      for (const port of def(m.type).ports) {
        const q = portPoint(p.graph, m, outputSpot(m, port));
        this.stage.project(q.x, 0.12, q.z, at);
        const k = (at.x - x) ** 2 + (at.y - y) ** 2;
        if (k < d) [d, best] = [k, { m, port }];
      }
    }
    return best;
  }

  /** On a small screen an exit's reach covers the machine too: closer to the middle means the machine. */
  private onBody(p: Play, m: Machine, port: PortId, x: number, y: number): boolean {
    if (this.hand.machine !== m.id) return false;
    const at = { x: 0, y: 0 };
    const away = (wx: number, h: number, wz: number): number => {
      this.stage.project(wx, h, wz, at);
      return Math.hypot(at.x - x, at.y - y);
    };
    const c = tileCentre(p.graph, m.x, m.y);
    const q = portPoint(p.graph, m, outputSpot(m, port));
    return away(c.x, 0.3, c.z) < away(q.x, 0.12, q.z);
  }

  private look(p: Play, x: number, y: number): void {
    const at = this.stage.ground(x, y);
    const m = this.machineUnder(p, x, y);
    const tile = at ? tileAt(p.graph, at) : null;
    this.hand = { tile, machine: m?.id ?? null, edge: m || !at ? null : this.view.wireNear(at, 0.24), point: at };
  }

  private down(e: PointerEvent): void {
    const p = this.play();
    if (!p) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.from = { x: e.clientX, y: e.clientY };
    this.moved = false;
    if (this.fingers.size === 2) {
      this.drag = null;
      this.pinch = this.spread();
      if (p.tool?.kind === 'wire') p.tool = null;
      return;
    }
    if (e.button === 1 || e.button === 2 || this.panMode) {
      this.drag = { kind: 'pan' };
      return;
    }
    this.look(p, e.clientX, e.clientY);
    this.grab(p, e);
  }

  /** What a press takes hold of: a held tool first, then an exit, a machine, or the floor. */
  private grab(p: Play, e: PointerEvent): void {
    if (p.tool?.kind === 'place' || p.tool?.kind === 'move') {
      this.drag = null;
      return;
    }
    if (p.tool?.kind === 'wire' && this.hand.machine !== null && this.hand.machine !== p.tool.from) {
      this.drag = { kind: 'wire', tapped: true };
      return;
    }
    const port = this.portUnder(p, e.clientX, e.clientY, e.pointerType === 'mouse' ? PORT_PX * 0.62 : PORT_PX);
    if (port && !this.onBody(p, port.m, port.port, e.clientX, e.clientY)) {
      p.tool = { kind: 'wire', from: port.m.id, port: port.port };
      p.listen({ k: 'cue', name: 'pick' });
      this.drag = { kind: 'wire', tapped: false };
      return;
    }
    if (this.hand.machine !== null) this.drag = { kind: 'machine', id: this.hand.machine };
    else this.drag = { kind: 'pan' };
  }

  private spread(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private move(e: PointerEvent): void {
    const p = this.play();
    if (!p) return;
    const f = this.fingers.get(e.pointerId);
    if (!f) {
      this.look(p, e.clientX, e.clientY);
      return;
    }
    const dx = e.clientX - f.x;
    const dy = e.clientY - f.y;
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.fingers.size === 2) {
      const now = this.spread();
      const [a, b] = [...this.fingers.values()];
      if (this.pinch > 0 && now > 0) this.stage.zoomAt(now / this.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
      this.stage.pan(dx / 2, dy / 2);
      this.pinch = now;
      this.moved = true;
      return;
    }
    if (!this.moved && Math.hypot(e.clientX - this.from.x, e.clientY - this.from.y) < TAP_PX) return;
    this.moved = true;
    if (this.drag?.kind === 'pan') {
      this.stage.pan(dx, dy);
      return;
    }
    if (this.drag?.kind === 'machine' && p.tool === null) {
      const m = machineOf(p.graph, this.drag.id);
      if (m && p.mode !== 'incident') p.tool = { kind: 'move', id: m.id };
    }
    this.look(p, e.clientX, e.clientY);
  }

  private up(e: PointerEvent): void {
    const p = this.play();
    const many = this.fingers.size > 1;
    this.fingers.delete(e.pointerId);
    const drag = this.drag;
    this.drag = null;
    if (!p || many || this.panMode) return;
    if (drag?.kind === 'pan') {
      if (!this.moved && e.button !== 1) this.tap(p, e);
      return;
    }
    this.look(p, e.clientX, e.clientY);
    if (drag?.kind === 'wire') this.dropWire(p, drag.tapped);
    else if (p.tool?.kind === 'move') this.dropMachine(p);
    else if (p.tool?.kind === 'place') this.put(p, e.pointerType !== 'mouse' && this.moved, true);
    else this.tap(p, e);
    if (e.pointerType !== 'mouse') this.hand = { ...this.hand, tile: null, machine: null, edge: null };
  }

  private put(p: Play, dragged: boolean, byHand: boolean): void {
    const t = this.hand.tile;
    if (p.tool?.kind !== 'place') return;
    if (!t) {
      if (dragged) p.tool = null;
      return;
    }
    if (p.place(p.tool.type, t.x, t.y)) {
      p.tool = null;
      this.onSelect(byHand);
    }
  }

  private dropMachine(p: Play): void {
    const t = this.hand.tile;
    const tool = p.tool;
    p.tool = null;
    if (tool?.kind !== 'move' || !t) return;
    const m = machineOf(p.graph, tool.id);
    if (m && (m.x !== t.x || m.y !== t.y)) p.move(tool.id, t.x, t.y);
  }

  /** Release over a machine to connect. A tap on an exit keeps the wire in hand instead. */
  private dropWire(p: Play, tapped: boolean): void {
    const tool = p.tool;
    if (tool?.kind !== 'wire') return;
    const to = this.hand.machine;
    if (to !== null && to !== tool.from) {
      p.connect(tool.from, tool.port, to);
      p.tool = null;
    } else if (this.moved && !tapped) p.tool = null;
  }

  private tap(p: Play, e: PointerEvent): void {
    this.look(p, e.clientX, e.clientY);
    if (e.button === 2 || (p.tool && this.hand.machine === null)) {
      p.tool = null;
      return;
    }
    const { machine, edge } = this.hand;
    p.selection = machine !== null ? { kind: 'machine', id: machine } : edge !== null ? { kind: 'wire', id: edge } : null;
    if (p.selection) {
      p.listen({ k: 'cue', name: 'pick' });
      this.onSelect(false);
    }
  }

  private cancel(e: PointerEvent): void {
    this.fingers.delete(e.pointerId);
    this.drag = null;
    const p = this.play();
    if (p && p.tool?.kind !== 'place') p.tool = null;
  }

  // ---- a tray card dragged onto the floor ----------------------------------------------------

  /** Follow a pointer that started on the tray. */
  carry(x: number, y: number): void {
    const p = this.play();
    if (p) this.look(p, x, y);
  }
  dropCarried(x: number, y: number, overFloor: boolean): void {
    const p = this.play();
    if (!p || p.tool?.kind !== 'place') return;
    this.look(p, x, y);
    if (!overFloor || !this.hand.tile) p.tool = null;
    else this.put(p, true, true);
  }

  // ---- keyboard cursor --------------------------------------------------------------------------

  /** Arrow keys walk a tile cursor, so everything on the floor can be reached without a pointer. */
  step(dx: number, dy: number): void {
    const p = this.play();
    if (!p) return;
    const [cols, rows] = floorSize(p.graph);
    const sel = p.selection?.kind === 'machine' ? machineOf(p.graph, p.selection.id) : undefined;
    const t = this.hand.tile ?? sel ?? { x: Math.floor(cols / 2) - 1, y: Math.floor(rows / 2) };
    const next = this.hand.tile || sel ? { x: Math.min(cols - 1, Math.max(0, t.x + dx)), y: Math.min(rows - 1, Math.max(0, t.y + dy)) } : { x: t.x, y: t.y };
    const m = machineAt(p.graph, next.x, next.y);
    this.hand = { tile: next, machine: m?.id ?? null, edge: null, point: tileCentre(p.graph, next.x, next.y) };
  }
  /** Enter on the floor: place, connect, or select what the cursor is on. */
  confirm(): void {
    const p = this.play();
    if (!p) return;
    const t = this.hand.tile;
    // What stands there may have changed since the cursor arrived.
    if (t) this.hand = { ...this.hand, machine: machineAt(p.graph, t.x, t.y)?.id ?? null };
    if (p.tool?.kind === 'place') this.put(p, false, false);
    else if (p.tool?.kind === 'move') this.dropMachine(p);
    else if (p.tool?.kind === 'wire') this.dropWire(p, true);
    else if (this.hand.machine !== null) {
      p.selection = { kind: 'machine', id: this.hand.machine };
      this.onSelect(false);
    }
  }
  get cursor(): string {
    const p = this.play();
    if (this.drag?.kind === 'pan' && this.moved) return 'grabbing';
    if (p?.tool) return 'crosshair';
    return this.hand.machine !== null || this.hand.edge !== null ? 'pointer' : 'default';
  }
}
