import { Group, Mesh, MeshPhysicalMaterial, Texture } from 'three';
import { LAYOUT, P } from '../art/palette';
import type { DeskView } from '../core/views';
import { COUNTER_Y, SLOTS, SLOT_Z, TYPES } from '../scenes/frontdesk/state';
import type { DeskState } from '../scenes/frontdesk/state';
import { col } from './colors';
import { cyl, disc, plane, rbox } from './geom';
import { flat, group, solid } from './kit';
import { cardLabel, signLabel } from './label';
import { mat } from './materials';
import { crates, plant, rug, wallClock, wallSign } from './props';

const POOL = 10;
const TILT = -0.52;
const CARD_W = 1.25;
const CARD_H = 1.5;

type CardMesh = {
  host: Group; face: Mesh; faceMat: MeshPhysicalMaterial;
  bar: Mesh; barMat: MeshPhysicalMaterial; map: Texture | null;
};

function makeCard(): CardMesh {
  const bodyMat = mat(P.white, 'gloss').clone();
  const body = solid(rbox(CARD_W, CARD_H, 0.1, 0.1), bodyMat, 0, 0, 0);
  const faceMat = new MeshPhysicalMaterial({ transparent: true, roughness: 0.3, clearcoat: 0.8, depthWrite: false });
  const face = new Mesh(plane(CARD_W - 0.1, CARD_H - 0.1), faceMat);
  face.position.z = 0.056;
  const barMat = mat(P.green, 'gloss').clone();
  const bar = solid(rbox(CARD_W - 0.2, 0.14, 0.08, 0.05), barMat, 0, -CARD_H / 2 + 0.18, 0.07);
  const host = group(body, face, bar);
  host.rotation.x = TILT;
  return { host, face, faceMat, bar, barMat, map: null };
}

/** The counter, the four destinations and the queue of people waiting. */
export class DeskView3D implements DeskView {
  readonly group = new Group();
  private readonly cards: CardMesh[] = [];
  private readonly slotGlow: Mesh[] = [];

  constructor() {
    const top = solid(rbox(14, 0.34, 3.0, 0.16), mat(P.board, 'plastic'), 0, COUNTER_Y - 0.17, -0.3);
    // The counter front is a wall down to the floor, not a plank hanging in the air.
    const faceTop = COUNTER_Y - 0.34;
    const faceH = faceTop - LAYOUT.floorY;
    const front = solid(rbox(14, faceH, 0.5, 0.14), mat(P.boardEdge, 'plastic'), 0, LAYOUT.floorY + faceH / 2, 0.95);
    const kick = solid(rbox(13.4, 0.22, 0.8, 0.07), mat(P.boardDeep, 'matte'), 0, LAYOUT.floorY + 0.11, 0.8);
    this.group.add(top, front, kick);

    for (const s of SLOTS) {
      const tray = solid(rbox(2.6, 0.5, 1.7, 0.2), mat(P.slate700, 'plastic'), s.x, 0.25, SLOT_Z);
      const stand = solid(rbox(1.4, 0.25 - LAYOUT.floorY, 1.0, 0.1), mat(P.slate900, 'matte'),
        s.x, LAYOUT.floorY / 2, SLOT_Z);
      const inner = flat(rbox(2.2, 0.2, 1.3, 0.1), mat(P.slate900, 'matte'));
      inner.position.set(s.x, 0.44, SLOT_Z);
      const type = TYPES.find((t) => t.slot === s.id);
      const disc_ = flat(disc(0.45, 28), mat(type ? type.colour() : P.grey, 'gloss'));
      disc_.rotation.x = -Math.PI / 2;
      disc_.position.set(s.x, 0.56, SLOT_Z - 0.1);
      const sign = new Mesh(plane(2.2, 0.62), new MeshPhysicalMaterial({
        map: signLabel(s.label, '', type ? type.colour() : P.grey, P.white, 540, 150),
        transparent: true, roughness: 0.4, clearcoat: 0.6,
      }));
      sign.position.set(s.x, 0.95, SLOT_Z + 0.75);
      sign.rotation.x = -0.45;
      const glow = flat(disc(1.2, 30), new MeshPhysicalMaterial({
        color: col(P.amber), emissive: col(P.amber), emissiveIntensity: 1, transparent: true, opacity: 0,
      }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(s.x, 0.52, SLOT_Z);
      this.slotGlow.push(glow);
      this.group.add(stand, tray, inner, disc_, sign, glow);
    }

    const posts = [-6.4, 6.4].map((x) =>
      solid(cyl(0.12, 0.14, 1.2 - LAYOUT.floorY, 14), mat(P.grey, 'metal'), x, (1.2 + LAYOUT.floorY) / 2, -0.3));
    this.group.add(...posts, this.lobby());

    for (let i = 0; i < POOL; i++) {
      const c = makeCard();
      c.host.visible = false;
      this.cards.push(c);
      this.group.add(c.host);
    }
  }

  /** The room behind the counter, so the desk is in a building and not in a void. */
  private lobby(): Group {
    const sign = wallSign('FRONT DESK', 'TRIAGE THE INBOX', P.blue, 3.6);
    sign.position.set(0, 3.2, -5.2);
    const clock = wallClock();
    clock.position.set(4.6, 3.3, -5.2);
    const left = plant(1.3);
    left.position.set(-7.6, LAYOUT.floorY, 1.2);
    const right = plant(1.0);
    right.position.set(7.5, LAYOUT.floorY, 1.6);
    const stack = crates();
    stack.position.set(-7.4, LAYOUT.floorY, -2.2);
    return group(sign, clock, left, right, stack, rug(17, 8, P.skyLow));
  }

  show(): void {
    this.group.visible = true;
  }

  sync(d: DeskState, alpha: number): void {
    for (let i = 0; i < SLOTS.length; i++) {
      const type = TYPES.find((t) => t.slot === SLOTS[i].id);
      const live = type ? d.autos.has(type.id) : false;
      const m = this.slotGlow[i].material as MeshPhysicalMaterial;
      m.opacity += ((live ? 0.55 : 0) - m.opacity) * 0.2;
      if (type) m.color.copy(col(type.colour()));
    }
    for (let i = 0; i < POOL; i++) {
      const view = this.cards[i];
      const c = d.cards[i];
      if (!c) {
        view.host.visible = false;
        continue;
      }
      view.host.visible = true;
      let x = c.x;
      let z = c.z;
      let y = COUNTER_Y + CARD_H / 2 - 0.1;
      if (c.held) {
        x = d.px;
        z = d.pz;
        y += 0.5;
      } else if (c.flying !== null) {
        const k = Math.min(1, c.fly + alpha * 0.2);
        const target = SLOTS.find((s) => s.id === c.flying);
        x = c.x + ((target?.x ?? 0) - c.x) * k;
        z = c.z + (SLOT_Z - c.z) * k;
        y = COUNTER_Y + CARD_H / 2 - 0.1 + Math.sin(k * Math.PI) * 1.1 - k * 0.7;
      }
      view.host.position.set(x, y, z);
      view.host.rotation.z = c.held ? 0.08 : 0;
      const map = cardLabel(c.type.label, c.type.glyph, c.type.colour(), c.badge);
      if (view.map !== map) {
        view.map = map;
        view.faceMat.map = map;
        view.faceMat.needsUpdate = true;
      }
      const left = Math.max(0, Math.min(1, (c.patience - alpha * 90) / c.max));
      view.bar.scale.x = Math.max(0.02, left);
      view.barMat.color.copy(col(left > 0.4 ? P.green : left > 0.18 ? P.amber : P.red));
      view.barMat.emissive.copy(view.barMat.color);
      view.barMat.emissiveIntensity = left < 0.2 ? 0.6 : 0.1;
    }
  }

  dispose(): void {
    this.group.clear();
  }
}
