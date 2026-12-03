import { Group, Mesh } from 'three';
import { LAYOUT, P } from '../art/palette';
import { cone, cyl, disc, plane, rbox, sph, torus } from './geom';
import { signLabel } from './label';
import { mat, printed } from './materials';
import { contactShadow, flat, group, solid } from './kit';

/**
 * Set dressing. None of it is interactive and none of it is read by the simulation: it
 * exists so the room has a floor, a wall and a sense of scale behind the toys.
 */

/** A soft mat under a table, so the furniture sits on something. */
export function rug(w: number, d: number, colour = P.skyLow, y = LAYOUT.floorY + 0.04): Group {
  const base = flat(rbox(w, 0.06, d, 0.3), mat(colour, 'matte'), 0, y, 0);
  const inner = flat(rbox(w - 0.9, 0.07, d - 0.9, 0.26), mat(P.floorAlt, 'matte'), 0, y + 0.012, 0);
  return group(base, inner);
}

/** A potted plant: three leaf clusters on a tapered pot. */
export function plant(scale = 1): Group {
  const pot = solid(cyl(0.34, 0.26, 0.5, 20), mat(P.amberDark, 'plastic'), 0, 0.25, 0);
  const lip = solid(torus(0.34, 0.05, 20), mat(P.red, 'gloss'), 0, 0.48, 0);
  lip.rotation.x = Math.PI / 2;
  const soil = flat(disc(0.3, 18), mat(P.ink, 'matte'), 0, 0.5, 0);
  soil.rotation.x = -Math.PI / 2;
  const leaves = [
    solid(sph(0.3, 16), mat(P.green, 'gloss'), 0, 0.84, 0),
    solid(sph(0.22, 14), mat(P.teal, 'gloss'), 0.24, 0.66, 0.1),
    solid(sph(0.2, 14), mat(P.green, 'gloss'), -0.22, 0.7, -0.08),
  ];
  const g = group(contactShadow(0.5, 0.006), pot, lip, soil, ...leaves);
  g.scale.setScalar(scale);
  return g;
}

/** A pegboard with tools on it: what a workshop has behind the bench. */
export function pegboard(w = 7, h = 2.6): Group {
  const panel = solid(rbox(w, h, 0.18, 0.1), mat(P.cream, 'matte'), 0, 0, 0);
  const frame = solid(rbox(w + 0.22, h + 0.22, 0.1, 0.06), mat(P.amberDark, 'plastic'), 0, 0, -0.06);
  // Shelf rails rather than a grid of peg holes: a hundred sub-pixel discs would be a
  // hundred draw calls for something nobody can see from the camera.
  const rails = [-0.7, 0.5].map((y) =>
    solid(rbox(w - 0.6, 0.1, 0.26, 0.04), mat(P.tileAlt, 'plastic'), 0, y, 0.16));
  return group(frame, panel, ...rails, ...hangingTools(w));
}

function hangingTools(w: number): Group[] {
  const left = -w / 2 + 0.9;
  const spanner = group(
    solid(rbox(0.1, 0.9, 0.1, 0.04), mat(P.grey, 'metal'), 0, 0, 0.16),
    solid(torus(0.15, 0.05, 14), mat(P.grey, 'metal'), 0, 0.5, 0.16),
  );
  spanner.position.set(left, 0.1, 0);
  const screwdriver = group(
    solid(cyl(0.05, 0.05, 0.6, 12), mat(P.grey, 'metal'), 0, 0, 0.16),
    solid(rbox(0.14, 0.34, 0.14, 0.06), mat(P.red, 'gloss'), 0, 0.42, 0.16),
  );
  screwdriver.position.set(left + 0.9, 0, 0);
  const coil = group(solid(torus(0.34, 0.07, 20), mat(P.violet, 'rubber'), 0, 0, 0.16));
  coil.position.set(w / 2 - 1.0, 0.2, 0);
  const board = group(solid(rbox(1.3, 0.9, 0.1, 0.07), mat(P.blue, 'gloss'), 0, 0, 0.16));
  board.position.set(w / 2 - 2.6, -0.1, 0);
  return [spanner, screwdriver, coil, board];
}

/** A wall clock, because every workshop has one and it sells the back wall. */
export function wallClock(): Group {
  const case_ = solid(cyl(0.52, 0.52, 0.16, 28), mat(P.pink, 'gloss'), 0, 0, 0);
  case_.rotation.x = Math.PI / 2;
  const face = flat(disc(0.44, 28), mat(P.white, 'gloss'), 0, 0, 0.09);
  const hands = group(
    solid(rbox(0.05, 0.3, 0.03, 0.02), mat(P.ink, 'plastic'), 0, 0.14, 0.11),
    solid(rbox(0.04, 0.22, 0.03, 0.02), mat(P.red, 'plastic'), 0.1, 0.08, 0.12),
  );
  return group(case_, face, hands);
}

/** A stack of two crates, for a corner that would otherwise be bare floor. */
export function crates(): Group {
  const big = solid(rbox(0.9, 0.8, 0.9, 0.07), mat(P.amberDark, 'matte'), 0, 0.4, 0);
  const lid = solid(rbox(0.96, 0.1, 0.96, 0.04), mat(P.cream, 'matte'), 0, 0.82, 0);
  const small = solid(rbox(0.66, 0.58, 0.66, 0.06), mat(P.amber, 'matte'), 0.1, 1.17, -0.08);
  small.rotation.y = 0.4;
  return group(contactShadow(0.78, 0.006), big, lid, small);
}

/** A framed sign hung on the wall. */
export function wallSign(title: string, sub: string, tint: string, w = 2.6): Group {
  const h = w * 0.36;
  const frame = solid(rbox(w + 0.16, h + 0.16, 0.12, 0.06), mat(P.white, 'plastic'), 0, 0, 0);
  const face = new Mesh(plane(w, h), printed(signLabel(title, sub, tint, P.white, 512, 184)));
  face.position.z = 0.07;
  return group(frame, face);
}

/** A mug and a clipboard: the small stuff that makes a bench look used. */
export function benchClutter(): Group {
  const mug = solid(cyl(0.16, 0.14, 0.3, 18), mat(P.teal, 'gloss'), 0, 0.15, 0);
  const handle = solid(torus(0.1, 0.035, 14), mat(P.teal, 'gloss'), 0.2, 0.16, 0);
  const board = solid(rbox(0.7, 0.04, 0.9, 0.02), mat(P.amberDark, 'matte'), 1.0, 0.02, 0.1);
  board.rotation.y = -0.3;
  const paper = solid(rbox(0.58, 0.02, 0.76, 0.01), mat(P.white, 'matte'), 1.0, 0.05, 0.12);
  paper.rotation.y = -0.3;
  const clip = solid(rbox(0.24, 0.05, 0.1, 0.02), mat(P.grey, 'metal'), 1.12, 0.07, 0.48);
  clip.rotation.y = -0.3;
  return group(contactShadow(0.9, 0.004), mug, handle, board, paper, clip);
}

/** A standing lamp that leans over the set, matching the key light's direction. */
export function studioLamp(): Group {
  const foot = solid(cyl(0.42, 0.46, 0.14, 20), mat(P.slate800, 'plastic'), 0, 0.07, 0);
  const pole = solid(cyl(0.07, 0.07, 3.0, 12), mat(P.grey, 'metal'), 0, 1.6, 0);
  const arm = solid(cyl(0.06, 0.06, 1.4, 12), mat(P.grey, 'metal'), -0.55, 3.0, 0);
  arm.rotation.z = Math.PI / 2;
  const shade = solid(cone(0.62, 0.72, 22), mat(P.amber, 'gloss'), -1.2, 2.84, 0);
  shade.rotation.z = Math.PI;
  const bulb = solid(sph(0.22, 14), mat(P.cream, 'gloss', 0.9), -1.2, 2.56, 0);
  return group(contactShadow(0.62, 0.006), foot, pole, arm, shade, bulb);
}
