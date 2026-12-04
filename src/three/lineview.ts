import { Group, Mesh, MeshPhysicalMaterial, Texture } from 'three';
import { P } from '../art/palette';
import { glideEase, hop } from '../art/shapes';
import { kind } from '../data/kinds';
import type { LineView } from '../core/views';
import { CELLS, WX, WZ } from '../scenes/line/grid';
import type { LineRun } from '../scenes/line/state';
import { col } from './colors';
import { disc, plane, rbox } from './geom';
import { flat, group, solid } from './kit';
import { buildFocusMark, buildLineSet, buildTable, buildTile } from './lineset';
import { parcelLabel } from './label';
import { mat } from './materials';
import { model } from './models';
import { buildCrate, buildFaultMark, buildInlet, buildMachine, buildOutlet } from './machines3d';
import type { AnimCtx, Built } from './machines3d';

const PARCEL_POOL = 26;
const FAULT_POOL = 10;
const FX_POOL = 40;
const FACE: readonly number[] = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];

type Slot = { host: Group; built: Built | null; key: string };
type ParcelView = {
  host: Group; body: Group; label: Mesh;
  labelMat: MeshPhysicalMaterial; bodyMat: MeshPhysicalMaterial; map: Texture | null;
};

/** A message is an envelope tinted by its kind, with its to-do sticker on top. */
function makeParcelView(): ParcelView {
  const env = model('parcel');
  const bodyMat = env.own('body');
  const labelMat = new MeshPhysicalMaterial({ transparent: true, roughness: 0.35, clearcoat: 0.6, depthWrite: false });
  const label = new Mesh(plane(0.5, 0.56), labelMat);
  label.rotation.x = -Math.PI / 2;
  label.position.y = 0.11;
  return { host: group(env.group, label), body: env.group, label, labelMat, bodyMat, map: null };
}

/** The board, its machines, its parcels and its sparks: everything the player looks at. */
export class LineView3D implements LineView {
  readonly group = new Group();
  private readonly slots: Slot[] = [];
  private readonly parcels: ParcelView[] = [];
  private readonly faults: Built[] = [];
  private readonly fx: Mesh[] = [];
  private readonly cursor: Mesh;
  private readonly focus: { group: Group; pulse(t: number): void };
  private readonly anim: AnimCtx = { t: 0, holding: false, belt: 0, lamp: P.amber, faulty: false };

  constructor() {
    this.group.add(buildTable(), buildLineSet());
    for (let i = 0; i < CELLS; i++) {
      const tile = buildTile((WX(i) + WZ(i)) % 2 === 0);
      tile.position.set(WX(i), 0.035, WZ(i));
      this.group.add(tile);
      const host = new Group();
      host.position.set(WX(i), 0.07, WZ(i));
      this.group.add(host);
      this.slots.push({ host, built: null, key: '' });
    }
    for (let i = 0; i < PARCEL_POOL; i++) {
      const p = makeParcelView();
      p.host.visible = false;
      this.group.add(p.host);
      this.parcels.push(p);
    }
    for (let i = 0; i < FAULT_POOL; i++) {
      const f = buildFaultMark();
      f.group.visible = false;
      this.group.add(f.group);
      this.faults.push(f);
    }
    for (let i = 0; i < FX_POOL; i++) {
      const m = solid(rbox(0.1, 0.1, 0.1, 0.045), mat(P.amber, 'gloss', 0.4).clone());
      m.visible = false;
      m.castShadow = false;
      this.fx.push(m);
      this.group.add(m);
    }
    this.cursor = flat(disc(0.47, 28), new MeshPhysicalMaterial({
      color: col(P.amber), emissive: col(P.amber), emissiveIntensity: 0.8, transparent: true, opacity: 0.5,
    }));
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.visible = false;
    this.group.add(this.cursor);
    this.focus = buildFocusMark();
    this.focus.group.visible = false;
    this.group.add(this.focus.group);
  }

  show(): void {
    this.group.visible = true;
  }

  sync(run: LineRun, alpha: number, reduced: boolean): void {
    const now = run.clockMs + alpha * run.cfg.tickMs;
    const shake = reduced ? 0 : Math.max(0, run.shake - alpha * run.cfg.tickMs) / 180;
    this.group.position.set(Math.sin(now / 17) * shake * 0.14, Math.sin(now / 11) * shake * 0.05, Math.cos(now / 13) * shake * 0.1);
    this.anim.t = now / 1000;
    this.anim.belt = now / run.cfg.tickMs;
    let faultSlot = 0;

    for (let i = 0; i < CELLS; i++) {
      const cell = run.grid.cells[i];
      const key = cell.kind === 'machine' ? (cell.machine ?? '') : cell.kind;
      const slot = this.slots[i];
      if (slot.key !== key) {
        slot.host.clear();
        slot.built = key === 'empty' ? null
          : key === 'inlet' ? buildInlet()
          : key === 'outlet' ? buildOutlet()
          : key === 'blocked' ? buildCrate()
          : buildMachine(cell.machine ?? 'belt');
        slot.key = key;
        if (slot.built) slot.host.add(slot.built.group);
      }
      if (!slot.built) continue;
      slot.host.rotation.y = cell.kind === 'machine' ? FACE[cell.dir] : 0;
      this.anim.holding = cell.parcel !== null;
      this.anim.lamp = kind(cell.lamp).colour();
      this.anim.faulty = cell.fault !== null;
      slot.built.update(this.anim);
      if (cell.fault !== null && faultSlot < FAULT_POOL) {
        const f = this.faults[faultSlot++];
        f.group.visible = true;
        f.group.position.set(WX(i), 0, WZ(i));
        f.update(this.anim);
      }
    }
    for (let i = faultSlot; i < FAULT_POOL; i++) this.faults[i].group.visible = false;

    this.syncParcels(run, alpha);
    this.syncFx(run, now, reduced);

    const c = run.cursor;
    this.cursor.visible = c >= 0;
    if (c >= 0) {
      this.cursor.position.set(WX(c), 0.08, WZ(c));
      const pulse = 0.34 + Math.sin(this.anim.t * 6) * 0.12;
      (this.cursor.material as MeshPhysicalMaterial).opacity = reduced ? 0.4 : pulse;
    }

    const f = run.focus;
    this.focus.group.visible = f >= 0;
    if (f >= 0) {
      this.focus.group.position.set(WX(f), 0.04, WZ(f));
      this.focus.pulse(reduced ? 0 : this.anim.t);
    }
  }

  private syncParcels(run: LineRun, alpha: number): void {
    const t = glideEase(alpha);
    const list = run.grid.parcels;
    for (let i = 0; i < PARCEL_POOL; i++) {
      const view = this.parcels[i];
      if (i >= list.length) {
        view.host.visible = false;
        continue;
      }
      const p = list[i];
      const moving = p.from !== p.cell;
      const x = moving ? WX(p.from) + (WX(p.cell) - WX(p.from)) * t : WX(p.cell);
      const z = moving ? WZ(p.from) + (WZ(p.cell) - WZ(p.from)) * t : WZ(p.cell);
      const pop = Math.max(0, p.pop - alpha * 0.7);
      const lift = moving ? hop(t) * 0.07 : 0;
      view.host.visible = true;
      view.host.position.set(x, 0.33 + lift + pop * 0.12, z);
      view.host.scale.setScalar(1 + pop * 0.16);
      view.host.rotation.y = moving ? hop(t) * 0.06 : 0;
      view.host.rotation.z = moving ? Math.sin(t * Math.PI * 2) * 0.05 : 0;
      view.bodyMat.color.copy(col(kind(p.kind).colour()));
      // A texture swap is cheap; telling three the material changed is not, so only
      // do it on the frame where the sticker actually becomes a different picture.
      const map = parcelLabel(p.kind, p.required, p.stamps.length);
      if (view.map !== map) {
        view.map = map;
        view.labelMat.map = map;
        view.labelMat.needsUpdate = true;
      }
    }
  }

  private syncFx(run: LineRun, now: number, reduced: boolean): void {
    for (let i = 0; i < FX_POOL; i++) {
      const m = this.fx[i];
      const f = run.fx[i];
      if (reduced || !f || f.ttl <= 0) {
        m.visible = false;
        continue;
      }
      const age = now - f.at;
      if (age < 0 || age > f.ttl) {
        m.visible = false;
        continue;
      }
      const k = 1 - age / f.ttl;
      m.visible = true;
      m.position.set(f.x + f.vx * age, 0.4 + f.vy * age - 0.0000022 * age * age, f.z + f.vz * age);
      m.scale.setScalar(0.4 + k * 0.9);
      m.rotation.set(age * 0.01, age * 0.013, 0);
      const mm = m.material as MeshPhysicalMaterial;
      mm.color.copy(col(f.colour));
      mm.emissive.copy(mm.color);
    }
  }

  dispose(): void {
    this.group.clear();
  }
}
