import { Group, Mesh, MeshPhysicalMaterial } from 'three';
import { P } from '../art/palette';
import { col } from './colors';
import { cone, cyl, disc, plane, rbox, sph, torus } from './geom';
import { mat } from './materials';
import { basePlate, beltTexture, group, solid } from './kit';
import type { MachineId } from '../scenes/line/machines';

export type AnimCtx = { t: number; holding: boolean; belt: number; lamp: string; faulty: boolean };
export type Built = { group: Group; update(c: AnimCtx): void };

const TAU = Math.PI * 2;

let beltTex: ReturnType<typeof beltTexture> | null = null;
let beltMat: MeshPhysicalMaterial | null = null;

function buildBelt(): Built {
  if (!beltTex || !beltMat) {
    beltTex = beltTexture();
    beltMat = new MeshPhysicalMaterial({ map: beltTex, roughness: 0.75, clearcoat: 0.2 });
  }
  const tex = beltTex;
  const top = new Mesh(plane(0.96, 0.66), beltMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.13;
  top.receiveShadow = true;
  const frame = solid(rbox(0.98, 0.13, 0.7, 0.06), mat(P.slate900, 'rubber'), 0, 0.065, 0);
  const rollers = [-0.47, 0.47].map((x) => {
    const r = solid(cyl(0.085, 0.085, 0.72, 16), mat(P.grey, 'metal'), x, 0.11, 0);
    r.rotation.x = Math.PI / 2;
    return r;
  });
  const g = group(frame, top, ...rollers);
  return {
    group: g,
    update: (c) => {
      tex.offset.x = -c.belt * 0.5;
      rollers[0].rotation.z = -c.belt * TAU;
      rollers[1].rotation.z = -c.belt * TAU;
    },
  };
}

function buildAgent(): Built {
  const body = solid(rbox(0.6, 0.46, 0.5, 0.17), mat(P.blue, 'gloss'), 0, 0.35, 0);
  const visor = solid(rbox(0.46, 0.3, 0.1, 0.12), mat(P.ink, 'gloss'), 0, 0.37, 0.24);
  const eye = solid(sph(0.1, 20), mat(P.white, 'gloss'), 0, 0.37, 0.3);
  const pupil = solid(sph(0.055, 16), mat(P.ink, 'gloss'), 0, 0.37, 0.36);
  const spark = solid(sph(0.055, 14), mat(P.amber, 'gloss', 0.5), 0, 0.66, 0);
  const stalk = solid(cyl(0.02, 0.02, 0.14, 8), mat(P.grey, 'metal'), 0, 0.59, 0);
  const g = group(basePlate(), body, visor, eye, pupil, stalk, spark);
  return {
    group: g,
    update: (c) => {
      const blink = c.holding ? 0.35 + 0.65 * Math.abs(Math.sin(c.t * 5)) : 1;
      eye.scale.y = blink;
      pupil.scale.y = blink;
      spark.scale.setScalar(c.holding ? 1.25 + Math.sin(c.t * 9) * 0.2 : 1);
      body.position.y = 0.35 + (c.holding ? Math.sin(c.t * 7) * 0.012 : 0);
    },
  };
}

function buildCabinet(): Built {
  const shell = solid(rbox(0.66, 0.56, 0.6, 0.08), mat(P.cream, 'plastic'), 0, 0.4, 0);
  const drawers = [0, 1].map((i) => {
    const d = group(
      solid(rbox(0.58, 0.2, 0.08, 0.04), mat(P.teal, 'gloss'), 0, 0, 0.3),
      solid(cyl(0.025, 0.025, 0.18, 10), mat(P.white, 'metal'), 0, 0, 0.35),
    );
    const handle = d.children[1];
    handle.rotation.z = Math.PI / 2;
    d.position.y = 0.27 + i * 0.25;
    return d;
  });
  const g = group(basePlate(), shell, ...drawers);
  return {
    group: g,
    update: (c) => {
      const open = c.holding ? 0.16 : 0;
      drawers[0].position.z = open;
      drawers[1].position.z = open * 0.45;
    },
  };
}

function buildGate(): Built {
  const wedge = solid(cone(0.34, 0.46, 4), mat(P.slate700, 'gloss'), 0, 0.33, 0);
  wedge.rotation.y = Math.PI / 4;
  const lamp = solid(sph(0.13, 18), mat(P.amber, 'gloss', 0.65), 0, 0.64, 0);
  const collar = solid(torus(0.14, 0.03, 18), mat(P.white, 'plastic'), 0, 0.6, 0);
  collar.rotation.x = Math.PI / 2;
  const g = group(basePlate(), wedge, collar, lamp);
  const lampMat = (lamp.material as MeshPhysicalMaterial);
  return {
    group: g,
    update: (c) => {
      lampMat.color.copy(col(c.lamp));
      lampMat.emissive.copy(col(c.lamp));
      lampMat.emissiveIntensity = 0.45 + (c.holding ? 0.5 : 0.15) * (0.6 + 0.4 * Math.sin(c.t * 6));
      wedge.rotation.y = Math.PI / 4 + (c.holding ? Math.sin(c.t * 8) * 0.08 : 0);
    },
  };
}

function buildLibrary(): Built {
  const shell = solid(rbox(0.68, 0.54, 0.46, 0.06), mat(P.violet, 'plastic'), 0, 0.39, 0);
  const shelf = solid(rbox(0.6, 0.04, 0.4, 0.02), mat(P.cream, 'matte'), 0, 0.3, 0.02);
  const hues = [P.red, P.amber, P.green];
  const books = hues.map((h, i) =>
    solid(rbox(0.12, 0.36, 0.26, 0.03), mat(h, 'gloss'), -0.19 + i * 0.19, 0.5, 0.04));
  const g = group(basePlate(), shell, shelf, ...books);
  return {
    group: g,
    update: (c) => {
      for (let i = 0; i < books.length; i++) {
        const lit = c.holding && Math.floor(c.t * 4) % 3 === i;
        books[i].position.y = 0.5 + (lit ? 0.1 : 0);
        (books[i].material as MeshPhysicalMaterial).emissiveIntensity = lit ? 0.4 : 0;
      }
    },
  };
}

function buildClock(): Built {
  const case_ = solid(cyl(0.3, 0.3, 0.14, 30), mat(P.pink, 'gloss'), 0, 0.42, 0);
  case_.rotation.x = Math.PI / 2.6;
  const face = solid(disc(0.25, 30), mat(P.cream, 'gloss'), 0, 0.47, 0.085);
  face.rotation.x = -Math.PI / 2 + Math.PI / 2.6;
  const hand = solid(rbox(0.035, 0.2, 0.02, 0.012), mat(P.ink, 'plastic'), 0, 0.1, 0);
  const pivot = group(hand);
  pivot.position.copy(face.position);
  pivot.rotation.copy(face.rotation);
  pivot.rotateX(Math.PI / 2);
  const bells = [-0.22, 0.22].map((x) => solid(sph(0.09, 16), mat(P.white, 'metal'), x, 0.66, -0.04));
  const feet = [-0.18, 0.18].map((x) => solid(cyl(0.05, 0.06, 0.12, 12), mat(P.grey, 'metal'), x, 0.14, 0.08));
  const g = group(basePlate(), ...feet, case_, face, pivot, ...bells);
  return {
    group: g,
    update: (c) => {
      pivot.children[0].position.set(0, 0.1, 0);
      pivot.rotation.z = -c.t * (c.holding ? 3.4 : 1.1);
      for (const b of bells) b.position.y = 0.66 + (c.holding ? Math.abs(Math.sin(c.t * 14)) * 0.02 : 0);
    },
  };
}

function buildDesk(): Built {
  const top = solid(rbox(0.8, 0.08, 0.52, 0.03), mat(P.amberDark, 'plastic'), 0, 0.44, 0);
  const legs = [-0.32, 0.32].map((x) => solid(rbox(0.07, 0.4, 0.44, 0.03), mat(P.cream, 'matte'), x, 0.24, 0));
  const papers = solid(rbox(0.26, 0.03, 0.2, 0.01), mat(P.white, 'matte'), -0.16, 0.49, 0.06);
  const arm = solid(cyl(0.022, 0.022, 0.34, 10), mat(P.grey, 'metal'), 0.24, 0.62, -0.08);
  arm.rotation.z = 0.5;
  const shade = solid(cone(0.13, 0.16, 18), mat(P.green, 'gloss'), 0.16, 0.77, -0.08);
  shade.rotation.z = Math.PI + 0.35;
  const bulb = solid(sph(0.055, 14), mat(P.amber, 'gloss', 0.9), 0.17, 0.71, -0.08);
  const g = group(basePlate(), ...legs, top, papers, arm, shade, bulb);
  const bulbMat = bulb.material as MeshPhysicalMaterial;
  return {
    group: g,
    update: (c) => {
      bulbMat.emissiveIntensity = c.holding ? 1.1 + Math.sin(c.t * 10) * 0.25 : 0.25;
      papers.rotation.y = c.holding ? Math.sin(c.t * 6) * 0.25 : 0;
    },
  };
}

function buildDispatcher(): Built {
  const mast = solid(cyl(0.07, 0.1, 0.4, 14), mat(P.grey, 'metal'), 0, 0.3, 0);
  const dish = solid(cyl(0.34, 0.1, 0.12, 26, true), mat(P.white, 'gloss'), 0, 0.58, 0.02);
  dish.rotation.x = -0.75;
  const feed = solid(sph(0.06, 14), mat(P.red, 'gloss', 0.5), 0, 0.72, 0.16);
  const ring = solid(torus(0.3, 0.025, 24), mat(P.amber, 'gloss', 0.8), 0, 0.6, 0.04);
  ring.rotation.x = -0.75;
  ring.castShadow = false;
  const ringMat = ring.material as MeshPhysicalMaterial;
  ringMat.transparent = true;
  const g = group(basePlate(P.slate800), mast, dish, feed, ring);
  return {
    group: g,
    update: (c) => {
      const k = (c.t * 1.6) % 1;
      ring.scale.setScalar(0.6 + k * 1.1);
      ringMat.opacity = 1 - k;
      dish.rotation.y = Math.sin(c.t * 0.9) * 0.25;
    },
  };
}

function buildBin(): Built {
  const body = solid(cyl(0.3, 0.22, 0.5, 22, true), mat(P.slate700, 'plastic'), 0, 0.33, 0);
  const rim = solid(torus(0.3, 0.035, 24), mat(P.teal, 'gloss'), 0, 0.57, 0);
  rim.rotation.x = Math.PI / 2;
  const inner = solid(disc(0.26, 22), mat(P.ink, 'matte'), 0, 0.2, 0);
  inner.rotation.x = -Math.PI / 2;
  const pedal = solid(rbox(0.22, 0.06, 0.12, 0.03), mat(P.red, 'gloss'), 0, 0.12, 0.3);
  const g = group(basePlate(P.slate800), body, inner, rim, pedal);
  return {
    group: g,
    update: (c) => {
      rim.position.y = 0.57 + (c.holding ? 0.06 : 0);
      rim.rotation.z = c.holding ? 0.18 : 0;
      pedal.position.y = 0.12 - (c.holding ? 0.02 : 0);
    },
  };
}

const BUILDERS: Record<MachineId, () => Built> = {
  belt: buildBelt,
  agent: buildAgent,
  cabinet: buildCabinet,
  gate: buildGate,
  library: buildLibrary,
  clock: buildClock,
  desk: buildDesk,
  dispatcher: buildDispatcher,
  bin: buildBin,
};

export const buildMachine = (id: MachineId): Built => BUILDERS[id]();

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
  return { group: group(box, ...braces, lid), update: () => undefined };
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
