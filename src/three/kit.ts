import {
  BufferGeometry, CanvasTexture, Group, Material, Mesh, MeshBasicMaterial, Object3D,
  RepeatWrapping, SRGBColorSpace,
} from 'three';
import { P } from '../art/palette';
import { mat } from './materials';
import { disc, rbox } from './geom';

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

let blobMat: MeshBasicMaterial | null = null;

/**
 * A painted contact shadow. The key light already casts a real one, but a toy sitting on
 * a pale table needs the dark pool right under it or it reads as floating; this is the
 * cheapest way to buy that, and it survives on machines that cast no shadow at all.
 */
export function contactShadow(r = 0.72, y = 0.012): Mesh {
  if (!blobMat) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      grad.addColorStop(0, 'rgba(59,49,80,0.42)');
      grad.addColorStop(0.55, 'rgba(59,49,80,0.20)');
      grad.addColorStop(1, 'rgba(59,49,80,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    blobMat = new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  }
  const m = new Mesh(disc(r, 24), blobMat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.renderOrder = -1;
  return m;
}

/** The moulded pad every machine stands on, so the set reads as one toy system. */
export function basePlate(colour = P.cream): Group {
  const pad = solid(rbox(0.88, 0.12, 0.88, 0.055), mat(colour, 'plastic'), 0, 0.06, 0);
  return group(contactShadow(0.74, 0.004), pad);
}

export const CELL = 1;

/** A scrolling chevron strip: the belt's speed is the game's difficulty signal. */
export function beltTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = P.slate700;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = P.cream;
    g.lineWidth = 14;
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
