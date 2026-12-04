import { Group, Mesh, MeshPhysicalMaterial } from 'three';
import { P } from '../art/palette';
import { col } from './colors';
import { cyl, plane, rbox } from './geom';
import { mat } from './materials';
import { beltTexture, contactShadow, group, solid } from './kit';
import { staged } from './models';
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
  top.position.y = 0.145;
  top.receiveShadow = true;
  const frame = solid(rbox(0.98, 0.14, 0.72, 0.06), mat(P.slate900, 'rubber'), 0, 0.07, 0);
  // Side rails run along the direction of travel, so a belt reads as a belt from above
  // even when it is standing still.
  const rails = [-0.35, 0.35].map((z) => solid(rbox(0.99, 0.1, 0.07, 0.03), mat(P.white, 'plastic'), 0, 0.14, z));
  const rollers = [-0.47, 0.47].map((x) => {
    const r = solid(cyl(0.09, 0.09, 0.74, 16), mat(P.grey, 'metal'), x, 0.12, 0);
    r.rotation.x = Math.PI / 2;
    return r;
  });
  // Built running along +x; turned so it runs along +z like every other machine, or the
  // chevrons point a quarter-turn away from where the parcels actually go.
  const body = group(frame, top, ...rails, ...rollers);
  body.rotation.y = -Math.PI / 2;
  const g = group(contactShadow(0.62, 0.004), body);
  return {
    group: g,
    update: (c) => {
      tex.offset.x = -c.belt * 0.5;
      // The rollers lie along z after their x tip; Euler XYZ applies y first, so a y
      // turn spins each one about its own axis instead of swinging it across the belt.
      rollers[0].rotation.y = -c.belt * TAU;
      rollers[1].rotation.y = -c.belt * TAU;
    },
  };
}

/** The robot that reads: eyes blink and the magnifier sweeps while it holds a message. */
function buildAgent(): Built {
  const m = staged('agent');
  const eyes = [m.part('eyeL'), m.part('eyeR')];
  const head = m.part('head');
  const lens = m.part('lens');
  const spark = m.part('spark');
  const headY = head.position.y;
  return {
    group: m.group,
    update: (c) => {
      const blink = c.holding ? 0.35 + 0.65 * Math.abs(Math.sin(c.t * 5)) : 1;
      for (const e of eyes) e.scale.y = blink;
      head.position.y = headY + (c.holding ? Math.sin(c.t * 7) * 0.015 : 0);
      head.rotation.y = c.holding ? Math.sin(c.t * 3) * 0.12 : 0;
      lens.rotation.z = c.holding ? Math.sin(c.t * 6) * 0.25 : 0;
      spark.scale.setScalar(c.holding ? 1.3 + Math.sin(c.t * 9) * 0.2 : 1);
    },
  };
}

/** The filing cabinet (CRM): both drawers slide out while it files a record. */
function buildCabinet(): Built {
  const m = staged('cabinet');
  const drawers = [m.part('drawer0'), m.part('drawer1')];
  return {
    group: m.group,
    update: (c) => {
      drawers[0].position.z = c.holding ? 0.18 : 0;
      drawers[1].position.z = c.holding ? 0.08 + Math.abs(Math.sin(c.t * 4)) * 0.04 : 0;
    },
  };
}

/** The sorting switch: the lamp and the right-hand arrow wear the colour it lets through. */
function buildGate(): Built {
  const m = staged('gate');
  const lampMat = m.own('lamp', 'arrowMatch');
  const flipper = m.part('flipper');
  return {
    group: m.group,
    update: (c) => {
      lampMat.color.copy(col(c.lamp));
      lampMat.emissive.copy(lampMat.color);
      lampMat.emissiveIntensity = 0.45 + (c.holding ? 0.5 : 0.15) * (0.6 + 0.4 * Math.sin(c.t * 6));
      flipper.rotation.y = c.holding ? Math.sin(c.t * 8) * 0.6 : 0;
    },
  };
}

/** The bookshelf (retrieval): books pop up in turn while it looks something up. */
function buildLibrary(): Built {
  const m = staged('library');
  const books = [m.part('book0'), m.part('book1'), m.part('book2')];
  const baseY = books.map((b) => b.position.y);
  const lens = m.part('lens');
  return {
    group: m.group,
    update: (c) => {
      for (let i = 0; i < books.length; i++) {
        const lit = c.holding && Math.floor(c.t * 4) % 3 === i;
        books[i].position.y = baseY[i] + (lit ? 0.08 : 0);
      }
      lens.rotation.y = c.holding ? Math.sin(c.t * 5) * 0.4 : 0;
    },
  };
}

/** The alarm clock (scheduler): the hand races and the bells ring while it waits. */
function buildClock(): Built {
  const m = staged('clock');
  const hand = m.part('hand');
  const bells = [m.part('bellL'), m.part('bellR')];
  return {
    group: m.group,
    update: (c) => {
      hand.rotation.z = -c.t * (c.holding ? 3.4 : 0.6);
      const ring = c.holding ? Math.sin(c.t * 40) * 0.18 : 0;
      bells[0].rotation.z = ring;
      bells[1].rotation.z = -ring;
    },
  };
}

/** The review desk (human in the loop): the rubber stamp thumps down on the page. */
function buildDesk(): Built {
  const m = staged('desk');
  const stamp = m.part('stamp');
  const inked = m.part('inked');
  const screen = m.own('screen');
  const stampY = stamp.position.y;
  return {
    group: m.group,
    update: (c) => {
      stamp.position.y = stampY + (c.holding ? Math.abs(Math.sin(c.t * 5)) * 0.12 : 0.04);
      inked.visible = c.holding;
      screen.emissiveIntensity = c.holding ? 0.7 + Math.sin(c.t * 8) * 0.2 : 0.4;
    },
  };
}

/** The launch pad (API call): the paper plane takes off with every message sent. */
function buildDispatcher(): Built {
  const m = staged('dispatcher');
  const plane = m.part('plane');
  const beacon = m.own('beacon');
  const dots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => m.own(`dot${i}`));
  const py = plane.position.y;
  const pz = plane.position.z;
  return {
    group: m.group,
    update: (c) => {
      const k = c.holding ? (c.t * 1.5) % 1 : 0;
      plane.position.y = py + k * 0.9 + (c.holding ? 0 : Math.sin(c.t * 2) * 0.015);
      plane.position.z = pz - k * 0.5;
      plane.rotation.x = k * 0.5;
      plane.visible = k < 0.9;
      beacon.emissiveIntensity = Math.sin(c.t * 6) > 0 ? 0.9 : 0.2;
      const lit = Math.floor(c.t * (c.holding ? 16 : 4)) % 8;
      for (let i = 0; i < dots.length; i++) dots[i].emissiveIntensity = i === lit ? 1.2 : 0.2;
    },
  };
}

/** The bin (discard): the lid flips open to swallow junk. */
function buildBin(): Built {
  const m = staged('bin');
  const lid = m.part('lid');
  const pedal = m.part('pedal');
  return {
    group: m.group,
    update: (c) => {
      lid.rotation.x = c.holding ? -0.9 : 0;
      pedal.rotation.x = c.holding ? 0.2 : 0;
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

export { buildCrate, buildFaultMark, buildInlet, buildOutlet } from './fixtures';
