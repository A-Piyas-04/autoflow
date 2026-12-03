import { Group, Mesh, MeshPhysicalMaterial } from 'three';
import { LAYOUT, P } from '../art/palette';
import { COLS, ROWS } from '../scenes/line/grid';
import { col } from './colors';
import { cone, disc, rbox, torus } from './geom';
import { flat, group, solid } from './kit';
import { mat } from './materials';
import { crates, plant, rug, studioLamp, wallClock, wallSign } from './props';

/** The table the whole board is moulded into, with a deeper rim so it reads as furniture. */
export function buildTable(): Group {
  const top = solid(rbox(COLS + 1.1, 0.5, ROWS + 1.1, 0.22), mat(P.board, 'plastic'), 0, -0.25, 0);
  const rim = solid(rbox(COLS + 1.6, 0.34, ROWS + 1.6, 0.15), mat(P.boardEdge, 'plastic'), 0, -0.58, 0);
  const under = solid(rbox(COLS + 1.2, 0.3, ROWS + 1.2, 0.12), mat(P.boardDeep, 'matte'), 0, -0.82, 0);
  // The legs are sized from the floor up, so the table stands on the room rather than
  // hovering over it or sinking through it.
  const top0 = -0.97;
  const h = top0 - LAYOUT.floorY;
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) =>
    solid(rbox(0.5, h, 0.5, 0.16), mat(P.boardDeep, 'matte'),
      sx * (COLS / 2 - 0.35), LAYOUT.floorY + h / 2, sz * (ROWS / 2 - 0.35)));
  const feet = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) =>
    solid(rbox(0.66, 0.14, 0.66, 0.06), mat(P.ink, 'rubber'),
      sx * (COLS / 2 - 0.35), LAYOUT.floorY + 0.07, sz * (ROWS / 2 - 0.35)));
  return group(top, rim, under, ...legs, ...feet);
}

/**
 * What stands around the table. None of it moves and none of it is read by the game: it
 * is there so the board has a room around it instead of an empty plane.
 */
export function buildLineSet(): Group {
  const y = LAYOUT.floorY;
  const left = plant(1.15);
  left.position.set(-(COLS / 2 + 1.9), y, 1.4);
  const right = plant(0.95);
  right.position.set(COLS / 2 + 2.0, y, 1.0);
  const stack = crates();
  stack.position.set(COLS / 2 + 2.3, y, -2.4);
  const lamp = studioLamp();
  lamp.position.set(-(COLS / 2 + 2.6), y, -1.8);

  const clock = wallClock();
  clock.position.set(3.4, 3.6, -8.6);
  const sign = wallSign('THE LINE', 'KEEP IT FLOWING', P.amber, 3.4);
  sign.position.set(-2.4, 3.5, -8.6);

  return group(rug(COLS + 6, ROWS + 5), left, right, stack, lamp, clock, sign);
}

/** The ring and arrow the tutorial puts over the cell it is talking about. */
export function buildFocusMark(): { group: Group; pulse(t: number): void } {
  const ringMat = new MeshPhysicalMaterial({
    color: col(P.green), emissive: col(P.green), emissiveIntensity: 1.1, transparent: true, opacity: 0.85,
  });
  const ring = flat(torus(0.46, 0.055, 26), ringMat, 0, 0.1, 0);
  ring.rotation.x = -Math.PI / 2;
  const glow = flat(disc(0.46, 24), new MeshPhysicalMaterial({
    color: col(P.green), emissive: col(P.green), emissiveIntensity: 0.6, transparent: true, opacity: 0.2,
  }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.09;
  const arrow = solid(cone(0.21, 0.4, 18), mat(P.green, 'gloss', 0.45), 0, 1.3, 0);
  arrow.rotation.x = Math.PI;
  const g = group(ring, glow, arrow);
  return {
    group: g,
    pulse: (t: number) => {
      const k = 0.5 + 0.5 * Math.sin(t * 4);
      ring.scale.setScalar(1 + k * 0.1);
      ringMat.opacity = 0.6 + k * 0.4;
      arrow.position.y = 1.26 + k * 0.16;
    },
  };
}

/** A machine is one object; its tile is another. Both are keyed by the cell they fill. */
export function buildTile(even: boolean): Mesh {
  return flat(rbox(0.94, 0.08, 0.94, 0.07), mat(even ? P.tile : P.tileAlt, 'plastic'));
}
