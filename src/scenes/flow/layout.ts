/**
 * Where things are on the canvas, in world units (x across, z toward the camera). Pure
 * maths shared by the simulation (wire lengths, hit tests) and the 3D view (placement).
 */
export const COLS = 6;
export const ROWS = 4;
export const SX = 2.55;
export const SZ = 1.85;
/** Half the node footprint. */
export const NW = 0.8;
export const ND = 0.6;
/** The board's half extents, for the camera shot. */
export const HALF_W = ((COLS - 1) / 2) * SX + NW + 0.4;
export const HALF_D = ((ROWS - 1) / 2) * SZ + ND + 0.4;

export const slotX = (c: number): number => (c - (COLS - 1) / 2) * SX;
export const slotZ = (r: number): number => (r - (ROWS - 1) / 2) * SZ;

const PORT_Z: readonly (readonly number[])[] = [[0], [0], [-0.3, 0.3], [-0.4, 0, 0.4]];

/** Exit `k` of a node with `n` exits, on its right edge. */
export function outPort(col: number, row: number, k: number, n: number): [number, number] {
  return [slotX(col) + NW + 0.05, slotZ(row) + PORT_Z[n][k]];
}

export function inPort(col: number, row: number): [number, number] {
  return [slotX(col) - NW - 0.05, slotZ(row)];
}

export type Curve = { ax: number; az: number; bx: number; bz: number; cx: number; cz: number; dx: number; dz: number };

/** A wire is a cubic bezier that leaves to the right and arrives from the left. */
export function curve(a: [number, number], d: [number, number], out: Curve = blank()): Curve {
  const pull = Math.max(0.7, Math.abs(d[0] - a[0]) * 0.5);
  out.ax = a[0]; out.az = a[1];
  out.bx = a[0] + pull; out.bz = a[1];
  out.cx = d[0] - pull; out.cz = d[1];
  out.dx = d[0]; out.dz = d[1];
  return out;
}

export function blank(): Curve {
  return { ax: 0, az: 0, bx: 0, bz: 0, cx: 0, cz: 0, dx: 0, dz: 0 };
}

/** Point at `t` along a curve, written into `o`. */
export function at(c: Curve, t: number, o: { x: number; z: number }): { x: number; z: number } {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const k = 3 * u * t * t;
  const d = t * t * t;
  o.x = a * c.ax + b * c.bx + k * c.cx + d * c.dx;
  o.z = a * c.az + b * c.bz + k * c.cz + d * c.dz;
  return o;
}

const tmp = { x: 0, z: 0 };

export function length(c: Curve): number {
  let len = 0;
  let px = c.ax;
  let pz = c.az;
  for (let i = 1; i <= 16; i++) {
    at(c, i / 16, tmp);
    len += Math.hypot(tmp.x - px, tmp.z - pz);
    px = tmp.x;
    pz = tmp.z;
  }
  return len;
}

/** Closest distance from a point to a curve, for clicking a wire. */
export function distance(c: Curve, x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i <= 24; i++) {
    at(c, i / 24, tmp);
    best = Math.min(best, Math.hypot(tmp.x - x, tmp.z - z));
  }
  return best;
}

/** The slot under a point, or null. */
export function slotAt(x: number, z: number): { col: number; row: number } | null {
  const col = Math.round(x / SX + (COLS - 1) / 2);
  const row = Math.round(z / SZ + (ROWS - 1) / 2);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  if (Math.abs(x - slotX(col)) > SX / 2 || Math.abs(z - slotZ(row)) > SZ / 2) return null;
  return { col, row };
}
