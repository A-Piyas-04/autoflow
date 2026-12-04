import {
  AdditiveBlending, CubicBezierCurve3, Group, Mesh, MeshBasicMaterial, Object3D, Sprite, SpriteMaterial,
  TubeGeometry, Vector3,
} from 'three';
import { P } from '../art/palette';
import { app, PORT_COLOUR } from '../scenes/flow/apps';
import type { AppId } from '../scenes/flow/apps';
import { inPort, ND, NW, outPort, slotX, slotZ } from '../scenes/flow/layout';
import type { Curve } from '../scenes/flow/layout';
import { col } from './colors';
import { plane, rbox, sph } from './geom';
import { flat, group, solid } from './kit';
import { mat } from './materials';
import { model } from './models';
import { glowTexture, nodeFace, pulseTexture } from './textures';

export const WIRE_Y = 0.1;
export const ICON_Y = 0.78;

export type NodeView = { group: Group; rim: MeshBasicMaterial; icon: Object3D; glow: Sprite };

const basic = (hex: string, opacity = 1): MeshBasicMaterial =>
  new MeshBasicMaterial({ color: col(hex), transparent: opacity < 1, opacity, toneMapped: false });

/**
 * A node: a dark glass slab on a neon underglow in its app's colour, its name printed on
 * top, its exits as lit studs, and its hologram icon floating above. Built once per node.
 */
export function buildNode(id: AppId, col0: number, row: number): NodeView {
  const def = app(id);
  const body = solid(rbox(NW * 2, 0.2, ND * 2, 0.09), mat(P.panel, 'gloss'), 0, 0.12, 0);
  const rim = basic(def.colour(), 0.85);
  const under = flat(rbox(NW * 2 + 0.1, 0.06, ND * 2 + 0.1, 0.08), rim, 0, 0.04, 0);
  const face = flat(plane(NW * 2 - 0.06, ND * 2 - 0.06), new MeshBasicMaterial({
    map: nodeFace(id), transparent: true, depthWrite: false, toneMapped: false,
  }), 0, 0.225, 0);
  face.rotation.x = -Math.PI / 2;
  // Studs sit where wires attach: the same points the simulation uses, made local.
  const studs: Mesh[] = [];
  const local = ([x, z]: [number, number]): [number, number] => [x - slotX(col0), z - slotZ(row)];
  if (def.kind !== 'trigger') {
    const [x, z] = local(inPort(col0, row));
    studs.push(flat(sph(0.075, 14), basic(P.textDim), x, WIRE_Y + 0.02, z));
  }
  def.outs.forEach((p, k) => {
    const [x, z] = local(outPort(col0, row, k, def.outs.length));
    studs.push(flat(sph(0.085, 14), basic(PORT_COLOUR[p]()), x, WIRE_Y + 0.02, z));
  });
  const icon = model(`icon_${id}`).group;
  icon.position.set(0, ICON_Y, -0.1);
  icon.rotation.x = -0.75;
  icon.scale.setScalar(0.95);
  const glow = new Sprite(new SpriteMaterial({
    map: glowTexture(), color: col(def.colour()), blending: AdditiveBlending, transparent: true,
    opacity: 0.35, depthWrite: false,
  }));
  glow.scale.set(1.5, 1.5, 1);
  glow.position.set(0, ICON_Y, -0.1);
  return { group: group(under, body, face, ...studs, glow, icon), rim, icon, glow };
}

const pulseMats = new Map<string, MeshBasicMaterial>();

/** One material per wire colour, all sharing the scrolling pulse texture. */
export function wireMaterial(hex: string): MeshBasicMaterial {
  const hit = pulseMats.get(hex);
  if (hit) return hit;
  const m = new MeshBasicMaterial({ map: pulseTexture(), color: col(hex), transparent: true, toneMapped: false });
  pulseMats.set(hex, m);
  return m;
}

/** A wire is a glowing tube along the same bezier the simulation moves messages on. */
export function buildWire(c: Curve, len: number, hex: string): Mesh {
  const bez = new CubicBezierCurve3(
    new Vector3(c.ax, WIRE_Y, c.az), new Vector3(c.bx, WIRE_Y, c.bz),
    new Vector3(c.cx, WIRE_Y, c.cz), new Vector3(c.dx, WIRE_Y, c.dz),
  );
  const geo = new TubeGeometry(bez, 40, 0.04, 8, false);
  // Stretch the pulse so its dashes keep the same spacing on short and long wires.
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len * 1.4);
  const m = new Mesh(geo, wireMaterial(hex));
  m.renderOrder = 1;
  return m;
}

export type ItemView = { group: Group; chip: Mesh; chipMat: MeshBasicMaterial; badge: Mesh; halo: Sprite };

/** A message in flight: a bright chip with a halo, and a white bead once an address is known. */
export function buildItem(): ItemView {
  const chipMat = basic(P.white);
  const chip = new Mesh(rbox(0.44, 0.16, 0.32, 0.07), chipMat);
  const badge = new Mesh(sph(0.075, 12), basic(P.white));
  badge.position.set(0.16, 0.17, -0.08);
  const halo = new Sprite(new SpriteMaterial({
    map: glowTexture(), blending: AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false,
  }));
  halo.scale.set(1.3, 1.3, 1);
  return { group: group(halo, chip, badge), chip, chipMat, badge, halo };
}

/** A flash plate that swells out of a node: something just happened there. */
export function buildFlash(): Mesh {
  const m = new Mesh(rbox(1.7, 0.02, 1.3, 0.1), new MeshBasicMaterial({
    transparent: true, opacity: 0, toneMapped: false, depthWrite: false,
  }));
  m.visible = false;
  return m;
}
