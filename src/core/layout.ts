import { def } from '../content/machines';
import { floorSize } from './graph';
import type { Graph, Machine, PortId } from './types';

/**
 * Where things are, in world units: x to the right, z toward the camera, floor centred on
 * the origin. Pure maths shared by cable routing, hit tests and the 3D view.
 */
export const TILE = 2.1;
/** Each tile is seven cells: a five-cell machine footprint with a cable lane on both sides. */
export const SUB = 7;
export const CELL = TILE / SUB;
export const FOOT = CELL * 5;

export type Pt = { x: number; z: number };
/** Outward direction of a side, per quarter turn of the exits. */
export const DIRS: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function tileCentre(g: Graph, x: number, y: number): Pt {
  const [cols, rows] = floorSize(g);
  return { x: (x - (cols - 1) / 2) * TILE, z: (y - (rows - 1) / 2) * TILE };
}
export function tileAt(g: Graph, p: Pt): { x: number; y: number } | null {
  const [cols, rows] = floorSize(g);
  const x = Math.round(p.x / TILE + (cols - 1) / 2);
  const y = Math.round(p.z / TILE + (rows - 1) / 2);
  return x >= 0 && y >= 0 && x < cols && y < rows ? { x, y } : null;
}

const SLOTS: readonly (readonly number[])[] = [[], [2], [1, 3], [0, 2, 4], [0, 1, 3, 4]];

export type PortSpot = { cx: number; cy: number; dir: number; at: { fx: number; fz: number } };

/** The cell just outside a port, the way it faces, and its offset from the machine centre. */
function spot(m: Machine, dir: number, slot: number): PortSpot {
  const [dx, dz] = DIRS[dir];
  const along = slot - 2;
  // Walk along the side in reading order: down for left/right sides, across for top/bottom.
  const sx = dx === 0 ? along : 0;
  const sz = dx === 0 ? 0 : along;
  return {
    cx: m.x * SUB + 3 + dx * 3 + sx, cy: m.y * SUB + 3 + dz * 3 + sz, dir,
    at: { fx: dx * (FOOT / 2) + sx * CELL, fz: dz * (FOOT / 2) + sz * CELL },
  };
}

export const inputSpot = (m: Machine): PortSpot => spot(m, (m.rot + 2) % 4, 2);
export function outputSpot(m: Machine, port: PortId): PortSpot {
  const ports = def(m.type).ports;
  const slots = SLOTS[ports.length] ?? SLOTS[1];
  return spot(m, m.rot, slots[Math.max(0, ports.indexOf(port))] ?? 2);
}

export function cellCentre(g: Graph, cx: number, cy: number): Pt {
  const o = tileCentre(g, 0, 0);
  return { x: o.x + (cx - 3) * CELL, z: o.z + (cy - 3) * CELL };
}
export function portPoint(g: Graph, m: Machine, s: PortSpot): Pt {
  const c = tileCentre(g, m.x, m.y);
  return { x: c.x + s.at.fx, z: c.z + s.at.fz };
}
