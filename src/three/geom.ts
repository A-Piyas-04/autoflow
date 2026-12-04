import { BoxGeometry, BufferGeometry, CircleGeometry, IcosahedronGeometry, ConeGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const cache = new Map<string, BufferGeometry>();

function get<T extends BufferGeometry>(key: string, make: () => T): T {
  const hit = cache.get(key);
  if (hit) return hit as T;
  const g = make();
  cache.set(key, g);
  return g;
}

/** A moulded plastic block: generous corner radius, enough segments to catch a highlight. */
export const rbox = (w: number, h: number, d: number, r = 0.08, seg = 4): BufferGeometry =>
  get(`b${w},${h},${d},${r},${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, r));

/** A sharp-edged box, for the hard machined parts of the title screen. */
export const box = (w: number, h: number, d: number): BufferGeometry =>
  get(`x${w},${h},${d}`, () => new BoxGeometry(w, h, d));

export const ico = (r: number, detail = 0): BufferGeometry =>
  get(`i${r},${detail}`, () => new IcosahedronGeometry(r, detail));

export const cyl = (rt: number, rb: number, h: number, seg = 28, open = false): BufferGeometry =>
  get(`c${rt},${rb},${h},${seg},${open}`, () => new CylinderGeometry(rt, rb, h, seg, 1, open));

export const sph = (r: number, seg = 24): BufferGeometry =>
  get(`s${r},${seg}`, () => new SphereGeometry(r, seg, Math.max(8, seg / 2)));

export const cone = (r: number, h: number, seg = 24): BufferGeometry =>
  get(`n${r},${h},${seg}`, () => new ConeGeometry(r, h, seg));

export const torus = (r: number, tube: number, seg = 24): BufferGeometry =>
  get(`t${r},${tube},${seg}`, () => new TorusGeometry(r, tube, 10, seg));

export const plane = (w: number, h: number): BufferGeometry =>
  get(`p${w},${h}`, () => new PlaneGeometry(w, h));

export const disc = (r: number, seg = 32): BufferGeometry =>
  get(`d${r},${seg}`, () => new CircleGeometry(r, seg));

/** A rounded dome-topped peg, the shape half the toys in this set are made of. */
export const peg = (r: number, h: number): BufferGeometry =>
  get(`g${r},${h}`, () => {
    const pts: Vector2[] = [];
    pts.push(new Vector2(0, 0));
    pts.push(new Vector2(r, 0));
    pts.push(new Vector2(r, h - r * 0.9));
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 0.5;
      pts.push(new Vector2(r * Math.cos(a), h - r * 0.9 + Math.sin(a) * r * 0.9));
    }
    return new LatheGeometry(pts, 28);
  });

export function disposeGeometry(): void {
  for (const g of cache.values()) g.dispose();
  cache.clear();
}
