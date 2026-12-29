import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Group, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, OctahedronGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import type { Material } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../art/palette';
import type { Token } from '../art/palette';

/**
 * A small modelling kit. Parts are added with a palette token, then merged into one mesh
 * per finish with the colour baked into the vertices: a machine is two or three draw
 * calls plus its moving parts, whatever its detail.
 */
export type Finish = 'matte' | 'metal' | 'glow';

const MATERIALS: Record<Finish, Material> = {
  matte: new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 }),
  metal: new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 }),
  glow: new MeshBasicMaterial({ vertexColors: true }),
};
export const finishMaterial = (f: Finish): Material => MATERIALS[f];

type V3 = readonly [number, number, number];
type Opt = { at?: V3; turn?: V3; scale?: V3 | number; finish?: Finish };

const primitives = new Map<string, BufferGeometry>();
function primitive(key: string, make: () => BufferGeometry): BufferGeometry {
  const hit = primitives.get(key);
  if (hit) return hit;
  const raw = make();
  const g = raw.index ? raw.toNonIndexed() : raw;
  g.deleteAttribute('uv');
  primitives.set(key, g);
  return g;
}

export class Shape {
  private readonly parts: Record<Finish, BufferGeometry[]> = { matte: [], metal: [], glow: [] };

  private add(key: string, make: () => BufferGeometry, token: Token, o: Opt): this {
    const g = primitive(key, make).clone();
    const s = o.scale ?? 1;
    const scale = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s);
    const turn = new Quaternion().setFromEuler(new Euler(...(o.turn ?? [0, 0, 0])));
    g.applyMatrix4(new Matrix4().compose(new Vector3(...(o.at ?? [0, 0, 0])), turn, scale));
    const c = new Color(P[token]);
    const n = g.getAttribute('position').count;
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(rgb, i * 3);
    g.setAttribute('color', new BufferAttribute(rgb, 3));
    this.parts[o.finish ?? 'matte'].push(g);
    return this;
  }

  /** A block with softly rounded edges. */
  box(w: number, h: number, d: number, token: Token, o: Opt = {}, r = 0.05): this {
    const radius = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    return this.add(`b${w},${h},${d},${radius}`, () => new RoundedBoxGeometry(w, h, d, radius > 0.04 ? 3 : radius > 0.025 ? 2 : 1, radius), token, o);
  }
  /** Hard edges, for parts too small to need rounding. */
  slab(w: number, h: number, d: number, token: Token, o: Opt = {}): this {
    return this.add(`x${w},${h},${d}`, () => new BoxGeometry(w, h, d), token, o);
  }
  cyl(rt: number, rb: number, h: number, token: Token, o: Opt = {}, seg = 24): this {
    return this.add(`c${rt},${rb},${h},${seg}`, () => new CylinderGeometry(rt, rb, h, seg), token, o);
  }
  ball(r: number, token: Token, o: Opt = {}): this { return this.add(`s${r}`, () => new SphereGeometry(r, 20, 14), token, o); }
  cone(r: number, h: number, token: Token, o: Opt = {}, seg = 20): this { return this.add(`n${r},${h},${seg}`, () => new ConeGeometry(r, h, seg), token, o); }
  ring(r: number, tube: number, token: Token, o: Opt = {}, arc = Math.PI * 2): this {
    return this.add(`t${r},${tube},${arc}`, () => new TorusGeometry(r, tube, 10, 28, arc), token, o);
  }
  gem(r: number, token: Token, o: Opt = {}): this { return this.add(`o${r}`, () => new OctahedronGeometry(r), token, o); }
  /** A turned profile: [radius, height] pairs from bottom to top. */
  lathe(id: string, profile: readonly (readonly [number, number])[], token: Token, o: Opt = {}): this {
    return this.add('l' + id, () => new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 28), token, o);
  }

  /** An envelope lying in the xy plane, facing +z. */
  envelope(w: number, token: Token, o: Opt = {}, flap: Token = 'sand'): this {
    const [x, y, z] = o.at ?? [0, 0, 0];
    this.box(w, w * 0.68, 0.05, token, o, 0.02);
    const g = o.turn ?? [0, 0, 0];
    const front = new Vector3(0, 0, 0.032).applyEuler(new Euler(...g));
    for (const s of [-1, 1]) {
      const off = new Vector3(s * w * 0.22, w * 0.12, 0).applyEuler(new Euler(...g)).add(front);
      this.slab(w * 0.56, 0.022, 0.012, flap, { at: [x + off.x, y + off.y, z + off.z], turn: [g[0], g[1], g[2] + s * 0.62] });
    }
    return this;
  }

  geometry(finish: Finish): BufferGeometry | null {
    const list = this.parts[finish];
    return list.length ? mergeGeometries(list) : null;
  }

  build(shadow = true): Group {
    const group = new Group();
    for (const f of ['matte', 'metal', 'glow'] as const) {
      const g = this.geometry(f);
      if (!g) continue;
      const mesh = new Mesh(g, MATERIALS[f]);
      mesh.castShadow = shadow && f !== 'glow';
      mesh.receiveShadow = f !== 'glow';
      group.add(mesh);
    }
    return group;
  }
}
