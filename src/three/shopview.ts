import { Group, Mesh, MeshPhysicalMaterial, Texture } from 'three';
import { LAYOUT, P } from '../art/palette';
import type { ShopView } from '../core/views';
import { BENCH_Y, slotX } from '../scenes/patchshop/state';
import type { ShopState } from '../scenes/patchshop/state';
import { col } from './colors';
import { disc, plane, rbox } from './geom';
import { flat, group, solid } from './kit';
import { inspectLabel } from './label';
import { mat } from './materials';
import { buildMachine } from './machines3d';
import type { AnimCtx, Built } from './machines3d';
import { benchClutter, pegboard, plant, rug, wallSign } from './props';

const TILT = -0.42;

type Bay = {
  host: Group; built: Built | null; key: string;
  card: Mesh; cardMat: MeshPhysicalMaterial; map: Texture | null; ring: Mesh;
};

/** A workbench with five machines on it, and whatever the last parcel left behind. */
export class ShopView3D implements ShopView {
  readonly group = new Group();
  private readonly bays: Bay[] = [];
  private readonly anim: AnimCtx = { t: 0, holding: false, belt: 0, lamp: P.amber, faulty: false };

  constructor() {
    const bench = solid(rbox(11.6, 0.44, 2.8, 0.18), mat(P.board, 'plastic'), 0, BENCH_Y - 0.22, 0);
    const lip = solid(rbox(11.9, 0.22, 3.1, 0.1), mat(P.boardEdge, 'plastic'), 0, BENCH_Y - 0.5, 0);
    // Legs run from the bench's underside down to the room floor.
    const under = BENCH_Y - 0.44;
    const legH = under - LAYOUT.floorY;
    const skirt = solid(rbox(11.2, 0.7, 0.4, 0.12), mat(P.boardDeep, 'matte'), 0, under - 0.35, 1.1);
    const legs = [-5.1, 5.1].map((x) =>
      solid(rbox(0.5, legH, 2.2, 0.16), mat(P.boardDeep, 'matte'), x, LAYOUT.floorY + legH / 2, 0));
    this.group.add(bench, lip, skirt, ...legs, this.workshop());

    for (let i = 0; i < 5; i++) {
      const host = new Group();
      host.position.set(slotX(i), BENCH_Y, 0);
      const pad = flat(disc(0.78, 28), mat(i % 2 === 0 ? P.tile : P.tileAlt, 'plastic'));
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.012;
      host.add(pad);
      const ring = flat(disc(0.78, 30), new MeshPhysicalMaterial({
        color: col(P.amber), emissive: col(P.amber), emissiveIntensity: 0.9, transparent: true, opacity: 0,
      }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.006;
      host.add(ring);
      const cardMat = new MeshPhysicalMaterial({ transparent: true, roughness: 0.35, clearcoat: 0.6, opacity: 0 });
      const card = new Mesh(plane(1.75, 0.96), cardMat);
      card.position.set(0, 1.5, 0.1);
      card.rotation.x = TILT;
      host.add(card);
      if (i < 4) {
        const link = solid(rbox(1.0, 0.12, 0.42, 0.06), mat(P.slate700, 'rubber'), 1.07, 0.07, 0);
        host.add(link);
      }
      this.group.add(host);
      this.bays.push({ host, built: null, key: '', card, cardMat, map: null, ring });
    }
  }

  /** The room the bench stands in: a board of tools, a sign, plants, a mat. */
  private workshop(): Group {
    const board = pegboard(7.4, 2.5);
    board.position.set(-1.6, 2.9, -4.2);
    const sign = wallSign('PATCH SHOP', 'FIND THE FAULT', P.green, 3.0);
    sign.position.set(4.0, 3.1, -4.2);
    const left = plant(1.2);
    left.position.set(-6.9, LAYOUT.floorY, 0.4);
    const right = plant(0.9);
    right.position.set(6.8, LAYOUT.floorY, 1.0);
    const clutter = benchClutter();
    clutter.position.set(-4.6, BENCH_Y, 1.0);
    return group(board, sign, left, right, clutter, rug(15, 7, P.skyLow));
  }

  show(): void {
    this.group.visible = true;
  }

  sync(s: ShopState, alpha: number): void {
    this.anim.t = (s.clockMs + alpha * 100) / 1000;
    this.anim.belt = this.anim.t;
    for (let i = 0; i < this.bays.length; i++) {
      const bay = this.bays[i];
      const rec = s.records[i];
      if (!rec) continue;
      if (bay.key !== rec.machine) {
        if (bay.built) bay.host.remove(bay.built.group);
        bay.built = buildMachine(rec.machine);
        bay.key = rec.machine;
        bay.host.add(bay.built.group);
      }
      this.anim.holding = s.revealed[i];
      this.anim.faulty = false;
      bay.built?.update(this.anim);
      const shown = s.revealed[i];
      bay.cardMat.opacity += ((shown ? 1 : 0) - bay.cardMat.opacity) * 0.25;
      bay.card.visible = bay.cardMat.opacity > 0.01;
      if (shown) {
        const map = inspectLabel(rec.into, rec.out, rec.starved);
        if (bay.map !== map) {
          bay.map = map;
          bay.cardMat.map = map;
          bay.cardMat.needsUpdate = true;
        }
      }
      const ringMat = bay.ring.material as MeshPhysicalMaterial;
      const want = s.hover === i ? (s.armed ? 0.75 : 0.45) : 0;
      ringMat.opacity += (want - ringMat.opacity) * 0.3;
      ringMat.color.copy(col(s.armed ? P.red : P.amber));
      ringMat.emissive.copy(ringMat.color);
      bay.host.position.y = BENCH_Y + (s.hover === i ? 0.06 : 0);
    }
  }

  dispose(): void {
    this.group.clear();
  }
}
