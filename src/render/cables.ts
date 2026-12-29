import { CatmullRomCurve3, Color, Group, Mesh, MeshStandardMaterial, TubeGeometry, Vector3 } from 'three';
import { P } from '../art/palette';
import type { Token } from '../art/palette';
import type { Route } from '../core/route';
import type { Graph } from '../core/types';
import { PORT_TOKEN } from './machines';

export type CableLook = 'normal' | 'picked' | 'path' | 'dim';
const Y = 0.1;
const HOP = 0.17;
const CORNER = 0.26;
const STEP = 0.09;
const GROW_MS = 260;

const materials = new Map<string, MeshStandardMaterial>();
function material(token: Token, look: CableLook): MeshStandardMaterial {
  const key = token + look;
  const hit = materials.get(key);
  if (hit) return hit;
  const c = new Color(P[token]);
  const iron = new Color(P.iron);
  const color = look === 'dim' ? iron : look === 'normal' ? c.clone().lerp(iron, 0.25) : new Color(P.cream);
  const m = new MeshStandardMaterial({ color, roughness: 0.6, emissive: look === 'path' || look === 'picked' ? new Color(P.accent) : new Color(0), emissiveIntensity: 0.55 });
  materials.set(key, m);
  return m;
}

/** Rounds the corners of a floor route and lifts it where it bridges another cable. */
export function smooth(route: Route): Vector3[] {
  const { pts, hops } = route;
  const out: Vector3[] = [];
  const push = (x: number, z: number): void => { out.push(new Vector3(x, Y, z)); };
  const line = (ax: number, az: number, bx: number, bz: number): void => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / STEP));
    for (let i = 0; i < n; i++) push(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n);
  };
  let from = pts[0];
  if (!from) return out;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const next = pts[i + 1];
    const inLen = Math.hypot(p.x - from.x, p.z - from.z);
    const outLen = Math.hypot(next.x - p.x, next.z - p.z);
    const r = Math.min(CORNER, inLen / 2, outLen / 2);
    const a = { x: p.x - ((p.x - from.x) / (inLen || 1)) * r, z: p.z - ((p.z - from.z) / (inLen || 1)) * r };
    const b = { x: p.x + ((next.x - p.x) / (outLen || 1)) * r, z: p.z + ((next.z - p.z) / (outLen || 1)) * r };
    line(from.x, from.z, a.x, a.z);
    for (let k = 0; k < 5; k++) {
      const t = k / 5;
      push((1 - t) ** 2 * a.x + 2 * t * (1 - t) * p.x + t * t * b.x, (1 - t) ** 2 * a.z + 2 * t * (1 - t) * p.z + t * t * b.z);
    }
    from = b;
  }
  const last = pts[pts.length - 1];
  line(from.x, from.z, last.x, last.z);
  push(last.x, last.z);
  for (const v of out) {
    for (const h of hops) v.y = Math.max(v.y, Y + HOP * Math.exp(-(((v.x - h.x) ** 2 + (v.z - h.z) ** 2) / 0.07)));
  }
  return out;
}

export class Cable {
  readonly mesh: Mesh<TubeGeometry, MeshStandardMaterial>;
  private grown = 0;
  private look: CableLook = 'normal';

  constructor(readonly token: Token, readonly points: Vector3[], instant: boolean) {
    const pts = points.length >= 2 ? points : [new Vector3(), new Vector3(0, 0, 0.01)];
    const geometry = new TubeGeometry(new CatmullRomCurve3(pts), Math.max(2, pts.length), 0.05, 7, false);
    this.mesh = new Mesh(geometry, material(token, 'normal'));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.grown = instant ? 1 : 0;
    if (!instant) geometry.setDrawRange(0, 0);
  }

  /** A new cable runs out from its exit, then lies still. */
  animate(dt: number, reduced: boolean): void {
    if (this.grown >= 1) return;
    this.grown = reduced ? 1 : Math.min(1, this.grown + dt / GROW_MS);
    const g = this.mesh.geometry;
    const total = g.index?.count ?? 0;
    g.setDrawRange(0, Math.ceil((total * (1 - (1 - this.grown) ** 3)) / 42) * 42);
  }

  setLook(l: CableLook): void {
    if (l === this.look) return;
    this.look = l;
    this.mesh.material = material(this.token, l);
  }

  /** A point along the cable, by share of its length. */
  at(f: number, out: Vector3): Vector3 {
    const n = this.points.length - 1;
    if (n < 1) return out.set(0, Y, 0);
    const k = Math.min(n - 1e-6, Math.max(0, f * n));
    const i = Math.floor(k);
    return out.lerpVectors(this.points[i], this.points[i + 1], k - i);
  }

  dispose(): void { this.mesh.geometry.dispose(); }
}

const keyOf = (r: Route): string => r.pts.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).join(';') + '|' + r.hops.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).join(';');

/** Every cable on the floor, rebuilt only where its path changed. */
export class Cables {
  readonly group = new Group();
  readonly byEdge = new Map<number, Cable>();
  private readonly keys = new Map<number, string>();

  sync(g: Graph, routes: Map<number, Route>, instant: boolean): void {
    for (const id of [...this.byEdge.keys()]) if (!routes.has(id)) this.drop(id);
    for (const e of g.edges) {
      const r = routes.get(e.id);
      if (!r) continue;
      const key = e.port + keyOf(r);
      if (this.keys.get(e.id) === key) continue;
      const fresh = !this.byEdge.has(e.id);
      this.drop(e.id);
      const cable = new Cable(PORT_TOKEN[e.port], smooth(r), instant || !fresh);
      this.byEdge.set(e.id, cable);
      this.keys.set(e.id, key);
      this.group.add(cable.mesh);
    }
  }

  private drop(id: number): void {
    const c = this.byEdge.get(id);
    if (!c) return;
    this.group.remove(c.mesh);
    c.dispose();
    this.byEdge.delete(id);
    this.keys.delete(id);
  }

  animate(dt: number, reduced: boolean, look: (e: number) => CableLook): void {
    for (const [id, c] of this.byEdge) {
      c.animate(dt, reduced);
      c.setLook(look(id));
    }
  }

  clear(): void { for (const id of [...this.byEdge.keys()]) this.drop(id); }
}

