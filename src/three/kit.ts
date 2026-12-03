import { BufferGeometry, CanvasTexture, Group, Material, Mesh, Object3D, RepeatWrapping, SRGBColorSpace } from 'three';
import { P } from '../art/palette';
import { mat } from './materials';
import { rbox } from './geom';

/** Every solid in the game is shadowed the same way; this is the only place that is set. */
export function solid(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function flat(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

export function group(...kids: Object3D[]): Group {
  const g = new Group();
  for (const k of kids) g.add(k);
  return g;
}

/** The moulded pad every machine stands on, so the set reads as one toy system. */
export const basePlate = (colour = P.cream): Mesh => solid(rbox(0.88, 0.12, 0.88, 0.055), mat(colour, 'plastic'), 0, 0.06, 0);

export const CELL = 1;

/** A scrolling chevron strip: the belt's speed is the game's difficulty signal. */
export function beltTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = P.slate800;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = P.slate600;
    g.lineWidth = 13;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = -1; i < 3; i++) {
      const x = i * 64 + 16;
      g.beginPath();
      g.moveTo(x, 22);
      g.lineTo(x + 30, 64);
      g.lineTo(x, 106);
      g.stroke();
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
