import { MeshPhysicalMaterial } from 'three';
import { P } from '../art/palette';
import { col } from './colors';
import { cyl, rbox, sph } from './geom';
import { mat } from './materials';
import { basePlate, contactShadow, group, solid } from './kit';
import type { Built } from './machines3d';

/**
 * The board's furniture: the two ends of the line, the crates that get in the way and
 * the mark that floats over a broken machine. Not machines, so not in the builder table.
 */

/** The mailbox the work arrives from. */
export function buildInlet(): Built {
  const post = solid(cyl(0.08, 0.1, 0.5, 14), mat(P.amberDark, 'matte'), 0, 0.3, 0);
  const box = solid(rbox(0.5, 0.36, 0.62, 0.17), mat(P.amber, 'gloss'), 0, 0.72, 0);
  const mouth = solid(rbox(0.3, 0.16, 0.06, 0.05), mat(P.ink, 'matte'), 0, 0.7, 0.3);
  const flag = solid(rbox(0.16, 0.12, 0.03, 0.02), mat(P.red, 'gloss'), 0.3, 0.88, -0.1);
  const lamp = solid(sph(0.06, 14), mat(P.green, 'gloss', 0.9), 0, 0.95, 0);
  const g = group(basePlate(), post, box, mouth, flag, lamp);
  const lampMat = lamp.material as MeshPhysicalMaterial;
  return {
    group: g,
    update: (c) => {
      flag.rotation.z = c.holding ? -0.9 : 0;
      lampMat.color.copy(col(c.holding ? P.amber : P.green));
      lampMat.emissive.copy(lampMat.color);
      lampMat.emissiveIntensity = 0.7 + Math.sin(c.t * 4) * 0.2;
    },
  };
}

/** The loading dock the finished work leaves by. */
export function buildOutlet(): Built {
  const frame = solid(rbox(0.9, 0.9, 0.7, 0.1), mat(P.slate800, 'plastic'), 0, 0.5, 0);
  const mouth = solid(rbox(0.6, 0.56, 0.12, 0.06), mat(P.ink, 'matte'), 0, 0.46, 0.33);
  const lights = [-0.22, 0, 0.22].map((x) => solid(sph(0.06, 12), mat(P.green, 'gloss', 0.9), x, 0.92, 0.1));
  const g = group(basePlate(P.slate800), frame, mouth, ...lights);
  return {
    group: g,
    update: (c) => {
      for (let i = 0; i < lights.length; i++) {
        const on = Math.floor(c.t * 3) % 3 === i;
        (lights[i].material as MeshPhysicalMaterial).emissiveIntensity = on ? 1.2 : 0.15;
        lights[i].scale.setScalar(on ? 1.2 : 1);
      }
    },
  };
}

/** A crate in the way. */
export function buildCrate(): Built {
  const box = solid(rbox(0.78, 0.7, 0.78, 0.06), mat(P.amberDark, 'matte'), 0, 0.42, 0);
  const braces = [0, 1].map((i) => {
    const b = solid(rbox(0.9, 0.09, 0.06, 0.02), mat(P.cream, 'matte'), 0, 0.42, 0.4);
    b.rotation.z = i === 0 ? 0.72 : -0.72;
    return b;
  });
  const lid = solid(rbox(0.84, 0.08, 0.84, 0.03), mat(P.cream, 'matte'), 0, 0.78, 0);
  return { group: group(contactShadow(0.58, 0.004), box, ...braces, lid), update: () => undefined };
}

/** The floating exclamation over a glitched machine. */
export function buildFaultMark(): Built {
  const ball = solid(sph(0.17, 18), mat(P.violet, 'gloss', 0.5), 0, 0, 0);
  const bar = solid(rbox(0.06, 0.14, 0.06, 0.02), mat(P.white, 'gloss'), 0, 0.03, 0.14);
  const dot = solid(sph(0.035, 10), mat(P.white, 'gloss'), 0, -0.08, 0.15);
  const g = group(ball, bar, dot);
  return {
    group: g,
    update: (c) => {
      g.position.y = 1.35 + Math.sin(c.t * 4) * 0.08;
      g.rotation.y = Math.sin(c.t * 2) * 0.5;
      const flash = 0.4 + 0.6 * (Math.sin(c.t * 12) > 0 ? 1 : 0.3);
      (ball.material as MeshPhysicalMaterial).emissiveIntensity = flash;
    },
  };
}
