import { MeshPhysicalMaterial } from 'three';
import { P } from '../art/palette';
import { col } from './colors';
import { rbox, sph } from './geom';
import { mat } from './materials';
import { group, solid } from './kit';
import { staged } from './models';
import type { Built } from './machines3d';

/**
 * The board's furniture: the two ends of the line, the crates that get in the way and
 * the mark that floats over a broken machine. Not machines, so not in the builder table.
 */

/** The mailbox the work arrives from: the flag pops up and a letter peeks out. */
export function buildInlet(): Built {
  const m = staged('inlet');
  const flag = m.part('flag');
  const letter = m.part('letter');
  const lampMat = m.own('lamp');
  const lx = letter.position.x;
  return {
    group: m.group,
    update: (c) => {
      flag.rotation.z = c.holding ? 0 : -1.2;
      letter.position.x = lx + (c.holding ? 0.06 + Math.sin(c.t * 8) * 0.02 : 0);
      lampMat.color.copy(col(c.holding ? P.amber : P.green));
      lampMat.emissive.copy(lampMat.color);
      lampMat.emissiveIntensity = 0.7 + Math.sin(c.t * 4) * 0.2;
    },
  };
}

/** The delivery van the finished work leaves in. */
export function buildOutlet(): Built {
  const m = staged('outlet');
  const lights = [0, 1, 2].map((i) => m.own(`light${i}`));
  return {
    group: m.group,
    update: (c) => {
      const on = Math.floor(c.t * 3) % 3;
      for (let i = 0; i < lights.length; i++) lights[i].emissiveIntensity = i === on ? 1.2 : 0.15;
    },
  };
}

/** A crate in the way. */
export function buildCrate(): Built {
  return { group: staged('crate').group, update: () => undefined };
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
