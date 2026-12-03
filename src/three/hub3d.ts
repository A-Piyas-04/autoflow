import { Group, Mesh, MeshPhysicalMaterial } from 'three';
import { LAYOUT, P } from '../art/palette';
import type { HubView } from '../core/views';
import type { Save } from '../core/storage';

import { cone, cyl, plane, rbox, sph } from './geom';
import { flat, group, solid } from './kit';
import { signLabel } from './label';
import { mat } from './materials';
import { plant, studioLamp } from './props';

export const TIERS: readonly number[] = [100, 300, 600, 1000, 2000];
export type HubSpot = { mode: 'line' | 'frontdesk' | 'patchshop'; x: number; title: string; hint: string; tint: () => string };

export const SPOTS: readonly HubSpot[] = [
  { mode: 'line', x: -5.4, title: 'THE LINE', hint: 'BUILD THE FLOW', tint: () => P.amber },
  { mode: 'frontdesk', x: 0, title: 'FRONT DESK', hint: 'TRIAGE THE INBOX', tint: () => P.blue },
  { mode: 'patchshop', x: 5.4, title: 'PATCH SHOP', hint: 'FIND THE FAULT', tint: () => P.green },
];

/**
 * A shop's clickable area on the pavement. Pointer coordinates land on the floor plane,
 * but a shop is three units tall, so the roof draws over pavement well behind it: with
 * the camera looking down the hub's `dir`, a point `h` high covers the floor `h * dz/dy`
 * further back. `back` is that reach, so clicking any part of a shop picks that shop.
 */
export const HUB_FOOTPRINT = { w: 2.3, front: 1.3, back: 7.4 };

type Shop = {
  root: Group;
  sign: Mesh;
  plaque: Mesh;
  extras: { flowers: Group; swing: Group; antenna: Group; sweeper: Group; upper: Group };
  best: number;
};

function windowPane(x: number, y: number, z: number): Group {
  const glass = solid(rbox(0.62, 0.52, 0.1, 0.07), mat(P.sky, 'glass'), x, y, z);
  const bars = group(
    solid(rbox(0.07, 0.52, 0.12, 0.02), mat(P.white, 'plastic'), x, y, z + 0.02),
    solid(rbox(0.62, 0.07, 0.12, 0.02), mat(P.white, 'plastic'), x, y, z + 0.02),
  );
  return group(glass, bars);
}

function buildShop(spot: HubSpot): Shop {
  const body = solid(rbox(2.0, 1.7, 1.7, 0.16), mat(P.cream, 'plastic'), 0, 0.85, 0);
  const roof = solid(cone(1.62, 0.9, 4), mat(spot.tint(), 'gloss'), 0, 2.15, 0);
  roof.rotation.y = Math.PI / 4;
  const door = solid(rbox(0.6, 0.9, 0.12, 0.08), mat(P.amberDark, 'gloss'), 0, 0.45, 0.86);
  const knob = solid(sph(0.055, 12), mat(P.white, 'metal'), 0.19, 0.5, 0.94);
  const step = solid(rbox(0.9, 0.12, 0.4, 0.05), mat(P.tileAlt, 'matte'), 0, 0.06, 1.0);
  const windows = group(windowPane(-0.62, 1.15, 0.86), windowPane(0.62, 1.15, 0.86));

  const sign = new Mesh(plane(1.7, 0.62), new MeshPhysicalMaterial({
    map: signLabel(spot.title, '', spot.tint(), P.white, 512, 186), roughness: 0.4, clearcoat: 0.7, transparent: true,
  }));
  sign.position.set(0, 1.78, 0.9);
  const plaque = new Mesh(plane(1.0, 0.34), new MeshPhysicalMaterial({
    map: signLabel('BEST 0', '', P.ink, P.cream, 400, 136), roughness: 0.5, clearcoat: 0.5, transparent: true,
  }));
  plaque.position.set(0, 0.2, 1.22);
  plaque.rotation.x = -0.5;

  const flowers = group(...[-0.62, 0.62].map((x) => {
    const boxm = solid(rbox(0.7, 0.16, 0.2, 0.06), mat(P.teal, 'plastic'), x, 0.85, 0.94);
    const buds = [-0.2, 0, 0.2].map((o, i) => solid(sph(0.09, 12), mat(i % 2 ? P.red : P.pink, 'gloss'), x + o, 0.97, 0.94));
    return group(boxm, ...buds);
  }));
  const swing = group(
    solid(cyl(0.03, 0.03, 0.5, 8), mat(P.grey, 'metal'), 1.0, 1.7, 0.6),
    solid(rbox(0.6, 0.34, 0.06, 0.04), mat(P.green, 'gloss'), 1.0, 1.4, 0.6),
  );
  const antenna = group(
    solid(cyl(0.025, 0.025, 0.7, 8), mat(P.grey, 'metal'), 0, 2.85, 0),
    solid(sph(0.1, 14), mat(P.red, 'gloss', 0.8), 0, 3.22, 0),
  );
  const sweeper = group(
    solid(rbox(0.3, 0.34, 0.3, 0.12), mat(P.violet, 'gloss'), 0, 0.2, 0),
    solid(sph(0.07, 12), mat(P.white, 'gloss'), 0, 0.36, 0.14),
    solid(rbox(0.06, 0.3, 0.06, 0.02), mat(P.amberDark, 'matte'), 0.2, 0.18, 0.1),
  );
  const upper = group(
    solid(rbox(1.7, 0.9, 1.5, 0.14), mat(P.tileAlt, 'plastic'), 0, 2.2, 0),
    windowPane(0, 2.3, 0.78),
  );

  const root = group(body, roof, door, knob, step, windows, sign, plaque, flowers, swing, antenna, sweeper, upper);
  root.position.x = spot.x;
  return { root, sign, plaque, extras: { flowers, swing, antenna, sweeper, upper }, best: -1 };
}

/** The town: three shops on a street, each wearing what the player has earned. */
export class HubView3D implements HubView {
  readonly group = new Group();
  private readonly shops: Shop[] = [];

  constructor() {
    // The street is the floor, so the whole town drops onto it in one move and every
    // shop keeps its own local origin at pavement level.
    this.group.position.y = LAYOUT.floorY;
    const street = flat(rbox(22, 0.3, 5.6, 0.14), mat(P.floorAlt, 'matte'));
    street.position.set(0, -0.15, 1.7);
    const kerb = flat(rbox(22.6, 0.22, 6.2, 0.12), mat(P.boardEdge, 'matte'));
    kerb.position.set(0, -0.22, 1.7);
    this.group.add(kerb, street, this.greenery());
    for (const spot of SPOTS) {
      const shop = buildShop(spot);
      this.shops.push(shop);
      this.group.add(shop.root);
    }
    const post = group(
      solid(cyl(0.07, 0.09, 1.5, 12), mat(P.amberDark, 'matte'), 0, 0.75, 0),
      ...['INBOX', 'LINE', 'SHOP'].map((s, i) => {
        const m = new Mesh(plane(1.0, 0.3), new MeshPhysicalMaterial({
          map: signLabel(s, '', P.cream, P.ink, 340, 110), roughness: 0.6, transparent: true,
        }));
        m.position.set(i % 2 === 0 ? -0.5 : 0.5, 1.3 - i * 0.34, 0.06);
        return m;
      }),
    );
    post.position.set(-2.7, 0, 1.9);
    this.group.add(post);
  }

  /** Trees and lamps down the street: the town needs something that is not a shop. */
  private greenery(): Group {
    const kids: Group[] = [];
    for (const x of [-8.4, -2.7, 2.7, 8.4]) {
      const tree = plant(1.5);
      tree.position.set(x, 0, 3.6);
      kids.push(tree);
    }
    for (const x of [-7.9, 7.9]) {
      const lamp = studioLamp();
      lamp.scale.setScalar(0.8);
      lamp.position.set(x, 0, 0.4);
      lamp.rotation.y = x < 0 ? -0.5 : Math.PI + 0.5;
      kids.push(lamp);
    }
    return group(...kids);
  }

  show(): void {
    this.group.visible = true;
  }

  sync(model: { save: Save; t: number; hover: number }): void {
    for (let i = 0; i < this.shops.length; i++) {
      const shop = this.shops[i];
      const best = model.save.best[SPOTS[i].mode];
      if (best !== shop.best) {
        shop.best = best;
        const tier = TIERS.filter((v) => best >= v).length;
        shop.extras.flowers.visible = tier >= 1;
        shop.extras.swing.visible = tier >= 2;
        shop.extras.antenna.visible = tier >= 3;
        shop.extras.sweeper.visible = tier >= 4;
        shop.extras.upper.visible = tier >= 5;
        (shop.plaque.material as MeshPhysicalMaterial).map = signLabel('BEST ' + best, '', P.ink, P.cream, 400, 136);
        (shop.plaque.material as MeshPhysicalMaterial).needsUpdate = true;
      }
      const lift = model.hover === i ? 0.18 : 0;
      shop.root.position.y += (lift - shop.root.position.y) * 0.25;
      shop.root.rotation.y = Math.sin(model.t * 0.6 + i) * 0.03;
      shop.extras.swing.rotation.z = Math.sin(model.t * 1.6 + i) * 0.16;
      shop.extras.sweeper.position.x = Math.sin(model.t * 0.5 + i * 2) * 0.9;
      shop.extras.sweeper.position.z = 1.5;
      shop.extras.sweeper.rotation.y = Math.sin(model.t * 0.5 + i * 2) > 0 ? 0.4 : -0.4;
      const bulb = shop.extras.antenna.children[1] as Mesh;
      (bulb.material as MeshPhysicalMaterial).emissiveIntensity = Math.sin(model.t * 3 + i) > 0 ? 1.2 : 0.1;
    }
  }

  dispose(): void {
    this.group.clear();
  }
}
