import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { P } from '../art/palette';
import type { Token } from '../art/palette';
import { machineOf, tileFree, wireProblem } from '../core/graph';
import { DIRS, TILE, outputSpot, portPoint, tileCentre } from '../core/layout';
import type { Pt } from '../core/layout';
import { previewRoute } from '../core/route';
import type { Graph, MachineType } from '../core/types';
import type { Play } from '../game/play';
import { Cable, smooth } from './cables';
import { buildMachine, disposeModel } from './machines';
import { Shape } from './shape';

/** What the pointer is doing, in floor terms. Owned by the input layer. */
export type Hand = {
  tile: { x: number; y: number } | null;
  machine: number | null;
  edge: number | null;
  /** Where the loose end of a wire is. */
  point: Pt | null;
};
export const idleHand = (): Hand => ({ tile: null, machine: null, edge: null, point: null });

type Frame = Mesh<BufferGeometry, MeshBasicMaterial>;

/** Everything that follows the pointer: tile frames, the machine in hand, the loose wire. */
export class HandView {
  readonly group = new Group();
  private readonly ring = frameMesh();
  private readonly hover = frameMesh();
  private ghost: { key: string; group: Group } | null = null;
  private preview: { key: string; cable: Cable } | null = null;

  constructor(private casing: Token) { this.group.add(this.ring, this.hover); }

  /** Put everything down, for another floor or another coat of paint. */
  clear(casing: Token): void {
    this.casing = casing;
    this.clearPreview();
    this.showGhost(null, 0, { x: 0, z: 0 }, true);
  }

  sync(play: Play, hand: Hand): void {
    const g = play.graph;
    const sel = play.selection?.kind === 'machine' ? machineOf(g, play.selection.id) : undefined;
    this.frameAt(this.ring, sel ? tileCentre(g, sel.x, sel.y) : null, P.accent, 1);
    const tool = play.tool;
    let ghost: MachineType | null = null;
    if (tool && tool.kind !== 'wire' && hand.tile) {
      const moving = tool.kind === 'move' ? machineOf(g, tool.id) : undefined;
      ghost = tool.kind === 'place' ? tool.type : moving?.type ?? null;
      const free = tileFree(g, hand.tile.x, hand.tile.y, moving?.id ?? 0);
      this.frameAt(this.hover, tileCentre(g, hand.tile.x, hand.tile.y), free ? P.success : P.error, 1);
      this.showGhost(ghost, moving?.rot ?? 0, tileCentre(g, hand.tile.x, hand.tile.y), free);
    } else {
      this.showGhost(null, 0, { x: 0, z: 0 }, true);
      const target = hand.machine !== null ? machineOf(g, hand.machine) : undefined;
      const bad = tool?.kind === 'wire' && target && target.id !== tool.from ? wireProblem(g, tool.from, tool.port, target.id) : null;
      this.frameAt(this.hover, target && target !== sel ? tileCentre(g, target.x, target.y) : null, bad ? P.error : tool?.kind === 'wire' ? P.success : P.steel, tool ? 1 : 0.7);
    }
    this.wire(play, hand);
  }

  private frameAt(mesh: Frame, at: Pt | null, color: string, opacity: number): void {
    mesh.visible = at !== null;
    if (!at) return;
    mesh.position.set(at.x, 0.03, at.z);
    mesh.material.color.set(color);
    mesh.material.opacity = opacity;
  }

  private showGhost(type: MachineType | null, rot: number, at: Pt, free: boolean): void {
    const key = type ? `${type}${rot}` : '';
    if (this.ghost && this.ghost.key !== key) {
      this.group.remove(this.ghost.group);
      disposeModel(this.ghost.group);
      this.ghost = null;
    }
    if (!type) return;
    if (!this.ghost) {
      const group = buildMachine({ type, rot, tier: 1 }, this.casing).group;
      group.traverse(asGhost);
      this.ghost = { key, group };
      this.group.add(group);
    }
    this.ghost.group.position.set(at.x, free ? 0.12 : 0.25, at.z);
  }

  /** The wire in hand: a routed preview when it has a target, a straight lead when not. */
  private wire(play: Play, hand: Hand): void {
    const tool = play.tool;
    if (tool?.kind !== 'wire') {
      this.clearPreview();
      return;
    }
    const target = hand.machine !== null && hand.machine !== tool.from && !wireProblem(play.graph, tool.from, tool.port, hand.machine) ? hand.machine : null;
    const loose = hand.point ?? this.stub(play.graph, tool.from, tool.port);
    const key = target !== null ? `t${target}` : `${loose.x.toFixed(2)},${loose.z.toFixed(2)}`;
    if (this.preview?.key === key) return;
    this.clearPreview();
    const cable = new Cable('cream', smooth(previewRoute(play.graph, tool.from, tool.port, target ?? loose)), true);
    cable.setLook('picked');
    cable.mesh.position.y = 0.05;
    this.preview = { key, cable };
    this.group.add(cable.mesh);
  }

  private stub(g: Graph, from: number, port: Parameters<typeof outputSpot>[1]): Pt {
    const m = machineOf(g, from);
    if (!m) return { x: 0, z: 0 };
    const spot = outputSpot(m, port);
    const p = portPoint(g, m, spot);
    return { x: p.x + DIRS[spot.dir][0] * 0.45, z: p.z + DIRS[spot.dir][1] * 0.45 };
  }

  private clearPreview(): void {
    if (!this.preview) return;
    this.group.remove(this.preview.cable.mesh);
    this.preview.cable.dispose();
    this.preview = null;
  }
}

const GHOST = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.55, roughness: 0.8, depthWrite: true });
function asGhost(o: Object3D): void {
  if (!(o instanceof Mesh)) return;
  if (o.geometry.hasAttribute('color')) o.material = GHOST;
  o.castShadow = false;
}

function frameMesh(): Frame {
  const w = TILE - 0.16;
  const s = new Shape();
  for (const k of [-1, 1]) {
    s.box(w, 0.03, 0.06, 'paper', { at: [0, 0, k * (w / 2 - 0.03)], finish: 'glow' }, 0.012);
    s.box(0.06, 0.03, w, 'paper', { at: [k * (w / 2 - 0.03), 0, 0], finish: 'glow' }, 0.012);
  }
  const g = s.geometry('glow');
  if (!g) throw new Error('AUTOFLOW: empty frame');
  g.deleteAttribute('color');
  const mesh = new Mesh(g, new MeshBasicMaterial({ transparent: true }));
  mesh.visible = false;
  return mesh;
}
