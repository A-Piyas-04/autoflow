import { CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { P } from '../art/palette';
import type { ClientId } from '../content/missions';
import { TILE } from '../core/layout';
import { Shape } from './shape';

let vignette: CanvasTexture | null = null;
/** A pool of light on the floor that fades into the page background. */
export function lightPool(): CanvasTexture {
  if (vignette) return vignette;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
    g.addColorStop(0, P.floor);
    g.addColorStop(0.45, P.ground);
    g.addColorStop(1, P.canvas);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  vignette = new CanvasTexture(c);
  vignette.colorSpace = SRGBColorSpace;
  return vignette;
}

export function groundPlane(size: number): Group {
  const g = new Group();
  const plane = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: lightPool(), toneMapped: false }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -0.62;
  g.add(plane);
  return g;
}

const TILE_SHAPE = new RoundedBoxGeometry(TILE - 0.24, 0.1, TILE - 0.24, 3, 0.05);

/** The workshop floor: a raised slab, inset tiles, and the channels cables run in. */
export function buildFloor(cols: number, rows: number): Group {
  const w = cols * TILE;
  const d = rows * TILE;
  const s = new Shape()
    .box(w + 0.9, 0.42, d + 0.9, 'soot', { at: [0, -0.27, 0] }, 0.14)
    .box(w + 1.0, 0.08, d + 1.0, 'steel', { at: [0, -0.4, 0], finish: 'metal' }, 0.04);
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.cyl(0.07, 0.07, 0.03, 'metal', { at: [x * (w / 2 + 0.27), -0.05, z * (d / 2 + 0.27)], finish: 'metal' }, 12);
  const g = s.build();
  const tiles = new InstancedMesh(TILE_SHAPE, new MeshStandardMaterial({ roughness: 0.92 }), cols * rows);
  tiles.receiveShadow = true;
  const m = new Matrix4();
  const a = new Color(P.tile);
  const b = new Color(P.tileAlt);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      tiles.setMatrixAt(i, m.makeTranslation((x - (cols - 1) / 2) * TILE, -0.05, (y - (rows - 1) / 2) * TILE));
      tiles.setColorAt(i, (x + y) % 2 ? a : b);
    }
  }
  g.add(tiles, groundPlane(Math.max(w, d) * 3.4));
  return g;
}

function bakery(s: Shape, x: number, z: number): void {
  s.box(1.7, 1.1, 1.3, 'clay', { at: [x, 0.05, z] }, 0.1).lathe('dome', [[0.85, 0], [0.8, 0.3], [0.55, 0.58], [0.2, 0.7], [0, 0.72]], 'clay', { at: [x, 0.55, z], scale: [1, 1, 0.76] })
    .cyl(0.13, 0.15, 0.6, 'wallWarm', { at: [x - 0.35, 1.35, z] }).box(0.7, 0.44, 0.05, 'soot', { at: [x, 0.22, z + 0.65] }, 0.1).slab(0.5, 0.12, 0.02, 'amber', { at: [x, 0.1, z + 0.68], finish: 'glow' });
  const crate = (cx: number, cz: number, n: number): void => {
    s.box(0.95, 0.3, 0.65, 'wood', { at: [cx, -0.3, cz] }, 0.03).box(0.83, 0.04, 0.53, 'woodDark', { at: [cx, -0.15, cz] }, 0.01);
    for (let i = 0; i < n; i++) s.ball(0.17, 'brass', { at: [cx - 0.26 + (i % 3) * 0.26, -0.08, cz - 0.12 + Math.floor(i / 3) * 0.26], scale: [1, 0.72, 0.85] });
  };
  crate(x + 1.75, z + 0.1, 6);
  crate(x + 2.95, z - 0.1, 5);
  s.box(0.6, 0.8, 0.5, 'cream', { at: [x - 1.4, -0.08, z + 0.1] }, 0.2).box(0.3, 0.16, 0.02, 'sand', { at: [x - 1.4, -0.02, z + 0.36] }, 0.02);
}

function gym(s: Shape, x: number, z: number): void {
  for (let i = 0; i < 5; i++) {
    s.box(0.58, 1.7, 0.56, i % 2 ? 'slate' : 'steel', { at: [x + i * 0.61, 0.38, z] }, 0.03);
    for (let k = 0; k < 3; k++) s.slab(0.28, 0.022, 0.01, 'soot', { at: [x + i * 0.61, 0.95 - k * 0.07, z + 0.285] });
    s.box(0.05, 0.14, 0.04, 'brass', { at: [x + i * 0.61 + 0.2, 0.36, z + 0.29], finish: 'metal' }, 0.01);
  }
  s.box(1.7, 0.08, 0.5, 'iron', { at: [x + 4.6, 0.0, z] }, 0.03).slab(0.08, 0.5, 0.4, 'iron', { at: [x + 3.9, -0.22, z] }).slab(0.08, 0.5, 0.4, 'iron', { at: [x + 5.3, -0.22, z] });
  for (let i = 0; i < 3; i++) {
    const cx = x + 4.1 + i * 0.5;
    s.cyl(0.035, 0.035, 0.4, 'metal', { at: [cx, 0.16, z], turn: [Math.PI / 2, 0, 0], finish: 'metal' }, 10);
    for (const e of [-1, 1]) s.cyl(0.13, 0.13, 0.12, 'clay', { at: [cx, 0.16, z + e * 0.19], turn: [Math.PI / 2, 0, 0] }, 8);
  }
  s.ball(0.22, 'iron', { at: [x - 0.9, -0.24, z + 0.2] }).ring(0.13, 0.035, 'metal', { at: [x - 0.9, 0, z + 0.2], finish: 'metal' }, Math.PI);
}

/** Things that belong to the client, standing behind the floor where they never get in the way. */
export function clientProps(client: ClientId | null, cols: number, rows: number): Group {
  const s = new Shape();
  const z = -(rows * TILE) / 2 - 1.75;
  const x = -(cols * TILE) / 2 + 1.6;
  if (client === 'crumb') bakery(s, x, z);
  else if (client === 'pulse') gym(s, x, z);
  else {
    s.box(1.1, 1, 0.9, 'wood', { at: [x, 0.02, z] }, 0.04).box(0.7, 0.6, 0.6, 'sand', { at: [x + 1.2, -0.16, z] }, 0.04).box(0.6, 0.44, 0.5, 'slate', { at: [x + 0.1, 0.74, z] }, 0.04);
  }
  return s.build();
}

export const floorExtent = (cols: number, rows: number): { hx: number; hz: number; top: number } => ({ hx: (cols * TILE) / 2 + 0.5, hz: (rows * TILE) / 2 + 0.5, top: 1.2 });
