import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { FOV, shotDistance } from '../src/three/stage';
import type { Shot } from '../src/three/stage';
import { SHOTS } from '../src/three/shots';
import { LAYOUT } from '../src/art/palette';
import { COLS, ROWS } from '../src/scenes/line/grid';
import { BENCH_Y, SLOT_STEP, slotX } from '../src/scenes/patchshop/state';
import { SLOTS, SLOT_Z } from '../src/scenes/frontdesk/state';
import { SPOTS } from '../src/three/hub3d';

/** The shapes a browser window actually comes in, from ultrawide to a phone held tall. */
const ASPECTS = [21 / 9, 16 / 9, 16 / 10, 4 / 3, 1, 3 / 4, 9 / 16];

/**
 * Normalised-device bounds the heads-up display leaves clear. The top bar and the tray
 * are fixed pixel heights, so the safe band is a little tighter than the viewport.
 */
const SAFE_X = 0.97;
const SAFE_Y = 0.78;

function camFor(shot: Shot, aspect: number): PerspectiveCamera {
  const cam = new PerspectiveCamera(FOV, aspect, 0.2, 140);
  const target = new Vector3(...shot.target);
  const dir = new Vector3(...shot.dir).normalize();
  cam.position.copy(target).addScaledVector(dir, shotDistance(shot, aspect));
  cam.lookAt(target);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

/** Every must-see point, in normalised device coordinates. */
function ndc(shot: Shot, aspect: number, pts: readonly Vector3[]): { x: number; y: number }[] {
  const cam = camFor(shot, aspect);
  return pts.map((p) => {
    const v = p.clone().project(cam);
    return { x: v.x, y: v.y };
  });
}

/** The corners and headroom of the board, which may never leave the screen. */
function linePoints(): Vector3[] {
  const hx = (COLS - 1) / 2 + 0.6;
  const hz = (ROWS - 1) / 2 + 0.6;
  const out: Vector3[] = [];
  for (const x of [-hx, hx]) {
    for (const z of [-hz, hz]) {
      out.push(new Vector3(x, 0, z));
      out.push(new Vector3(x, 1.1, z));
    }
  }
  return out;
}

function shopPoints(): Vector3[] {
  const out: Vector3[] = [];
  for (const i of [0, 4]) {
    for (const dx of [-SLOT_STEP / 2, SLOT_STEP / 2]) {
      out.push(new Vector3(slotX(i) + dx, BENCH_Y, 0));
      out.push(new Vector3(slotX(i) + dx, BENCH_Y + 1.0, 0));
    }
  }
  // The inspection card stands well above the bench and is the point of the mode.
  out.push(new Vector3(slotX(0), BENCH_Y + 2.0, 0.1));
  out.push(new Vector3(slotX(4), BENCH_Y + 2.0, 0.1));
  return out;
}

function deskPoints(): Vector3[] {
  const out: Vector3[] = [];
  for (const s of SLOTS) {
    out.push(new Vector3(s.x - 1.3, 0.2, SLOT_Z));
    out.push(new Vector3(s.x + 1.3, 1.6, SLOT_Z + 0.8));
  }
  // Where people queue, in front of the counter.
  out.push(new Vector3(-6.2, 1.0, -0.9));
  out.push(new Vector3(6.2, 2.4, -0.9));
  return out;
}

function hubPoints(): Vector3[] {
  const out: Vector3[] = [];
  const y = LAYOUT.floorY;
  for (const s of SPOTS) {
    for (const dx of [-2.1, 2.1]) {
      out.push(new Vector3(s.x + dx, y, 0));
      out.push(new Vector3(s.x + dx, y + 3.1, 0));
    }
  }
  return out;
}

const SETS: readonly { name: string; shot: Shot; pts: Vector3[] }[] = [
  { name: 'line', shot: SHOTS.line, pts: linePoints() },
  { name: 'tutorial', shot: SHOTS.tutorial, pts: linePoints() },
  { name: 'patchshop', shot: SHOTS.patchshop, pts: shopPoints() },
  { name: 'frontdesk', shot: SHOTS.frontdesk, pts: deskPoints() },
  { name: 'hub', shot: SHOTS.hub, pts: hubPoints() },
];

describe('every set fits the screen it is filmed on', () => {
  for (const set of SETS) {
    it(`keeps ${set.name} inside the frame at every aspect`, () => {
      for (const aspect of ASPECTS) {
        for (const p of ndc(set.shot, aspect, set.pts)) {
          expect(Math.abs(p.x), `${set.name} @ ${aspect.toFixed(2)} x`).toBeLessThan(SAFE_X);
          expect(Math.abs(p.y), `${set.name} @ ${aspect.toFixed(2)} y`).toBeLessThan(SAFE_Y);
        }
      }
    });

    it(`fills a useful part of a widescreen window in ${set.name}`, () => {
      const pts = ndc(set.shot, 16 / 9, set.pts);
      const w = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
      const h = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
      // Well under half the screen means the camera has been pulled too far back.
      expect(Math.max(w / 2, h / 2), `${set.name} fill`).toBeGreaterThan(0.45);
    });
  }
});
