import { Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Object3D } from 'three';
import { P } from '../art/palette';
import { app, PORT_COLOUR } from '../scenes/flow/apps';
import type { AppId } from '../scenes/flow/apps';
import { col } from './colors';
import { rbox, sph } from './geom';
import { mat } from './materials';
import { model } from './models';

/**
 * The 3D pieces the heads-up display shows: a node as it stands on the board (a glass
 * slab, its sockets and its Blender icon), Patch the guide, and the result screen's star.
 * Each is built in model units and scaled to a screen box by the props view.
 */
export type MiniNode = { group: Group; tilt: Group; icon: Object3D; rim: MeshBasicMaterial };

/** Model units across a mini node, with its icon: the props view fits this to the box. */
export const NODE_SPAN = 2.1;
export const GUIDE_SPAN = 0.74;
export const STAR_SPAN = 0.72;

const unlit = (hex: string, opacity = 1): MeshBasicMaterial =>
  new MeshBasicMaterial({ color: col(hex), transparent: opacity < 1, opacity, toneMapped: false });

export function miniNode(id: AppId): MiniNode {
  const def = app(id);
  const tilt = new Group();
  const body = new Mesh(rbox(1.6, 0.24, 1.2, 0.1), mat(P.panel, 'gloss'));
  const rim = unlit(def.colour(), 0.9);
  const under = new Mesh(rbox(1.72, 0.08, 1.32, 0.1), rim);
  under.position.y = -0.1;
  const top = new Mesh(rbox(1.3, 0.04, 0.9, 0.08), mat(P.glass, 'gloss'));
  top.position.y = 0.13;
  tilt.add(under, body, top);
  if (def.kind !== 'trigger') {
    const stud = new Mesh(sph(0.09, 12), unlit(P.textDim));
    stud.position.set(-0.86, 0, 0);
    tilt.add(stud);
  }
  def.outs.forEach((p, k) => {
    const stud = new Mesh(sph(0.1, 12), unlit(PORT_COLOUR[p]()));
    stud.position.set(0.86, 0, (k - (def.outs.length - 1) / 2) * 0.36);
    tilt.add(stud);
  });
  const icon = model(`icon_${id}`).group;
  icon.position.set(0, 0.72, 0);
  icon.scale.setScalar(1.25);
  tilt.add(icon);
  tilt.rotation.x = 0.62;
  icon.rotation.x = -0.62;
  const group = new Group();
  group.add(tilt);
  return { group, tilt, icon, rim };
}

export type GuideBot = {
  group: Group;
  body: Object3D;
  eyes: Object3D[];
  mouth: Object3D;
  ring: Object3D;
  /** Shared by the eyes and the mouth: their colour is the mood. */
  light: MeshPhysicalMaterial;
  tip: MeshPhysicalMaterial;
};

export function guideBot(): GuideBot {
  const m = model('guide');
  const body = new Group();
  body.add(m.group);
  const group = new Group();
  group.add(body);
  return {
    group, body, eyes: [m.part('eyeL'), m.part('eyeR')], mouth: m.part('mouth'), ring: m.part('ring'),
    light: m.own('eyeL', 'eyeR', 'mouth'), tip: m.own('tip'),
  };
}

export type StarPiece = { group: Group; spin: Object3D; body: MeshPhysicalMaterial; face: MeshPhysicalMaterial };

export function starPiece(): StarPiece {
  const m = model('star');
  const spin = new Group();
  spin.add(m.group);
  const group = new Group();
  group.add(spin);
  return { group, spin, body: m.own('body'), face: m.own('face') };
}
