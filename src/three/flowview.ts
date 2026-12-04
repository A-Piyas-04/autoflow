import { Group, Mesh, MeshBasicMaterial } from 'three';
import { P } from '../art/palette';
import type { View } from '../core/views';
import { app, PORT_COLOUR } from '../scenes/flow/apps';
import type { Effect } from '../scenes/flow/apps';
import { at, blank, COLS, curve, HALF_D, HALF_W, outPort, ROWS, slotAt, slotX, slotZ } from '../scenes/flow/layout';
import { FX_TICKS, SPEED, TICK_MS } from '../scenes/flow/sim';
import type { FlowRun } from '../scenes/flow/state';
import { col } from './colors';
import { plane, rbox, sph } from './geom';
import { buildFlash, buildItem, buildNode, buildWire, ICON_Y, WIRE_Y } from './flowparts';
import type { ItemView, NodeView } from './flowparts';
import { flat } from './kit';
import { gridTexture, pulseTexture, slotTexture } from './textures';

const ITEM_POOL = 40;
const FLASH_POOL = 16;
const GHOST_DOTS = 18;
const FX_COLOUR: Record<Effect | 'error' | 'link' | 'place', () => string> = {
  email: () => P.blue, crm: () => P.violet, team: () => P.amber, reply: () => P.green, error: () => P.red,
  link: () => P.cyan, place: () => P.sky,
};
/** Ticks a new wire's spark takes to run from one end to the other. */
const SPARK_TICKS = 6;
/** Ticks a placed node takes to fall into its slot, then to settle from the bump. */
const DROP_TICKS = 6;
const SQUASH_TICKS = 6;
const SPARKS = 4;
const INTENT_COLOUR = { lead: () => P.green, support: () => P.blue, spam: () => P.grey };

/** The console canvas: grid, nodes, glowing wires and the messages racing along them. */
export class FlowView3D implements View<FlowRun> {
  readonly group = new Group();
  private readonly nodes = new Map<number, NodeView>();
  private readonly wires = new Map<number, Mesh>();
  private readonly items: ItemView[] = [];
  private readonly flashes: Mesh[] = [];
  private readonly slots: Mesh[] = [];
  private readonly ghost: Mesh[] = [];
  private readonly sparks: Mesh[] = [];
  private readonly dyn = new Group();
  private readonly p = { x: 0, z: 0 };
  private readonly ghostCurve = blank();
  private readonly tip: [number, number] = [0, 0];
  private run: FlowRun | null = null;
  private rev = -1;

  constructor() {
    const floor = flat(plane(90, 90), new MeshBasicMaterial({ map: gridTexture(22), toneMapped: false }), 0, 0, 0);
    floor.rotation.x = -Math.PI / 2;
    const board = flat(rbox(HALF_W * 2 + 0.3, 0.03, HALF_D * 2 + 0.3, 0.3),
      new MeshBasicMaterial({ color: col(P.bgHigh), transparent: true, opacity: 0.7, toneMapped: false }), 0, 0.01, 0);
    const edge = flat(rbox(HALF_W * 2 + 0.42, 0.02, HALF_D * 2 + 0.42, 0.34),
      new MeshBasicMaterial({ color: col(P.cyan), transparent: true, opacity: 0.35, toneMapped: false }), 0, 0.0, 0);
    this.group.add(floor, edge, board, this.dyn);
    const slotMat = (): MeshBasicMaterial => new MeshBasicMaterial({
      map: slotTexture(), transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false,
    });
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const s = flat(plane(1.5, 1.1), slotMat(), slotX(c), 0.05, slotZ(r));
      s.rotation.x = -Math.PI / 2;
      s.visible = false;
      this.slots.push(s);
      this.group.add(s);
    }
    for (let i = 0; i < ITEM_POOL; i++) {
      const v = buildItem();
      v.group.visible = false;
      this.group.add(v.group);
      this.items.push(v);
    }
    for (let i = 0; i < FLASH_POOL; i++) this.flashes.push(this.add(buildFlash()));
    const dotMat = new MeshBasicMaterial({ color: col(P.cyan), toneMapped: false });
    for (let i = 0; i < GHOST_DOTS; i++) this.ghost.push(this.add(new Mesh(sph(0.045, 8), dotMat)));
    const sparkMat = new MeshBasicMaterial({ color: col(P.white), toneMapped: false });
    for (let i = 0; i < SPARKS; i++) this.sparks.push(this.add(new Mesh(sph(0.11, 12), sparkMat)));
  }

  private add<T extends Mesh>(m: T): T {
    m.visible = false;
    this.group.add(m);
    return m;
  }

  show(): void {
    this.group.visible = true;
  }

  sync(r: FlowRun, alpha: number, reduced: boolean): void {
    if (r !== this.run || r.rev !== this.rev) this.rebuild(r);
    const t = ((r.tick + alpha) * TICK_MS) / 1000;
    pulseTexture().offset.x = -t * 1.6;
    this.syncNodes(r, t, alpha, reduced);
    this.syncItems(r, alpha);
    this.syncFlashes(r, alpha, reduced);
    this.syncSparks(r, alpha, reduced);
    this.syncSlots(r);
    this.syncGhost(r);
  }

  private rebuild(r: FlowRun): void {
    if (r !== this.run) {
      this.dyn.clear();
      for (const w of this.wires.values()) w.geometry.dispose();
      this.nodes.clear();
      this.wires.clear();
      this.run = r;
    }
    this.rev = r.rev;
    for (const [id, v] of this.nodes) if (!r.nodes.some((n) => n.id === id)) {
      this.dyn.remove(v.group);
      this.nodes.delete(id);
    }
    for (const n of r.nodes) if (!this.nodes.has(n.id)) {
      const v = buildNode(n.app, n.col, n.row);
      v.group.position.set(slotX(n.col), 0, slotZ(n.row));
      this.nodes.set(n.id, v);
      this.dyn.add(v.group);
    }
    for (const [id, m] of this.wires) if (!r.wires.some((w) => w.id === id)) {
      this.dyn.remove(m);
      m.geometry.dispose();
      this.wires.delete(id);
    }
    for (const w of r.wires) if (!this.wires.has(w.id)) {
      const m = buildWire(w.curve, w.len, PORT_COLOUR[w.port]());
      this.wires.set(w.id, m);
      this.dyn.add(m);
    }
  }

  private syncNodes(r: FlowRun, t: number, alpha: number, reduced: boolean): void {
    for (const n of r.nodes) {
      const v = this.nodes.get(n.id);
      if (!v) continue;
      this.land(v.group, r.tick + alpha - n.born, reduced);
      const broken = n.fail > 0;
      const caught = r.drag?.snap === n.id || r.inspect === n.id;
      v.rim.color.copy(col(broken ? P.red : caught ? P.white : app(n.app).colour()));
      v.rim.opacity = broken ? (reduced || n.fail % 6 < 3 ? 1 : 0.4) : caught ? 1 : 0.55 + n.flash * 0.045;
      v.icon.position.y = ICON_Y + (reduced ? 0 : Math.sin(t * 2 + n.id) * 0.04) + n.flash * 0.012;
      v.icon.scale.setScalar(0.95 * (1 + n.flash * 0.02) * (caught ? 1.15 : 1));
      v.glow.material.opacity = 0.3 + n.flash * 0.05;
    }
  }

  /** A placed node falls into its slot, bumps down on landing and springs back. */
  private land(g: Group, age: number, reduced: boolean): void {
    if (reduced || age >= DROP_TICKS + SQUASH_TICKS) {
      g.position.y = 0;
      g.scale.set(1, 1, 1);
      return;
    }
    const fall = Math.min(1, age / DROP_TICKS);
    g.position.y = (1 - fall * fall) * 1.6;
    const s = age > DROP_TICKS ? Math.sin(((age - DROP_TICKS) / SQUASH_TICKS) * Math.PI) * 0.09 : 0;
    g.scale.set(1 + s, 1 - s * 1.8, 1 + s);
  }

  /** A spark runs along a wire the moment it is made: the connection travelling home. */
  private syncSparks(r: FlowRun, alpha: number, reduced: boolean): void {
    let k = 0;
    for (let i = r.fx.length - 1; i >= 0 && k < SPARKS; i--) {
      const f = r.fx[i];
      const age = r.tick - f.at + alpha;
      const w = f.kind === 'link' && age < SPARK_TICKS && !reduced ? r.wires.find((x) => x.id === f.wire) : undefined;
      if (!w) continue;
      at(w.curve, Math.min(1, age / SPARK_TICKS), this.p);
      this.sparks[k].position.set(this.p.x, WIRE_Y + 0.06, this.p.z);
      this.sparks[k++].visible = true;
    }
    for (; k < SPARKS; k++) this.sparks[k].visible = false;
  }

  private syncItems(r: FlowRun, alpha: number): void {
    for (let i = 0; i < ITEM_POOL; i++) {
      const v = this.items[i];
      const it = r.items[i];
      v.group.visible = Boolean(it);
      if (!it) continue;
      const msg = r.outcomes[it.msg]?.msg;
      if (it.node >= 0) {
        const n = r.nodes.find((x) => x.id === it.node);
        if (n) v.group.position.set(slotX(n.col) + ((it.id % 3) - 1) * 0.12, 0.42, slotZ(n.row) + 0.15);
      } else {
        const w = r.wires.find((x) => x.id === it.wire);
        if (w) {
          at(w.curve, Math.min(1, it.t + (alpha * SPEED) / w.len), this.p);
          v.group.position.set(this.p.x, WIRE_Y + 0.12, this.p.z);
        }
      }
      const hex = it.packet.intent ? INTENT_COLOUR[it.packet.intent]() : msg ? app(msg.channel).colour() : P.white;
      v.chipMat.color.copy(col(hex));
      v.halo.material.color.copy(col(hex));
      v.badge.visible = it.packet.email !== null;
    }
  }

  private syncFlashes(r: FlowRun, alpha: number, reduced: boolean): void {
    for (let i = 0; i < FLASH_POOL; i++) {
      const m = this.flashes[i];
      const f = r.fx[r.fx.length - 1 - i];
      const n = f ? r.nodes.find((x) => x.id === f.node) : undefined;
      m.visible = Boolean(f && n) && !reduced;
      if (!f || !n || reduced) continue;
      // A link's burst waits for its spark to arrive at the socket.
      const age = r.tick - f.at + alpha - (f.kind === 'link' ? SPARK_TICKS : 0);
      if (age < 0) {
        m.visible = false;
        continue;
      }
      const k = Math.min(1, age / FX_TICKS);
      m.position.set(slotX(n.col), 0.06 + k * 0.5, slotZ(n.row));
      m.scale.set(1 + k * 0.35, 1, 1 + k * 0.35);
      const mm = m.material as MeshBasicMaterial;
      mm.color.copy(col(FX_COLOUR[f.kind]()));
      mm.opacity = (1 - k) * (f.kind === 'link' || f.kind === 'place' ? 0.95 : 0.55);
    }
  }

  private syncSlots(r: FlowRun): void {
    const hover = slotAt(r.hover.x, r.hover.z);
    let k = 0;
    for (let c = 0; c < COLS; c++) for (let row = 0; row < ROWS; row++) {
      const s = this.slots[k++];
      const empty = !r.nodes.some((n) => n.col === c && n.row === row);
      s.visible = r.selected !== null && empty;
      const hot = hover !== null && hover.col === c && hover.row === row;
      (s.material as MeshBasicMaterial).opacity = hot ? 0.95 : 0.3;
    }
  }

  private syncGhost(r: FlowRun): void {
    const d = r.drag;
    const from = d ? r.nodes.find((n) => n.id === d.from) : undefined;
    for (let i = 0; i < GHOST_DOTS; i++) this.ghost[i].visible = Boolean(d && from);
    if (!d || !from) return;
    const outs = app(from.app).outs;
    this.tip[0] = d.x;
    this.tip[1] = d.z;
    curve(outPort(from.col, from.row, outs.indexOf(d.port), outs.length), this.tip, this.ghostCurve);
    for (let i = 0; i < GHOST_DOTS; i++) {
      at(this.ghostCurve, i / (GHOST_DOTS - 1), this.p);
      this.ghost[i].position.set(this.p.x, WIRE_Y + 0.05, this.p.z);
    }
  }

  dispose(): void {
    this.group.clear();
  }
}
