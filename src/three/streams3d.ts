import {
  AdditiveBlending, CubicBezierCurve3, Group, Mesh, MeshBasicMaterial, Sprite, SpriteMaterial, TubeGeometry, Vector3,
} from 'three';
import type { Object3D } from 'three';
import { P } from '../art/palette';
import { app } from '../scenes/flow/apps';
import type { AppId } from '../scenes/flow/apps';
import { col } from './colors';
import { cyl, rbox, sph, torus } from './geom';
import { hash } from './hometextures';
import { mat } from './materials';
import { model } from './models';
import { CORE_Y, PORT_X } from './engine3d';
import { glowTexture } from './textures';

/** Where each app floats, relative to the core. Inputs on the left, actions on the right. */
const STATIONS: readonly (readonly [AppId, number, number, number, 'in' | 'out'])[] = [
  ['mail', -4.1, 4.3, 0.9, 'in'], ['chat', -4.6, 2.9, 1.5, 'in'], ['messenger', -4.1, 1.5, 0.9, 'in'],
  ['sendEmail', 3.4, 4.4, 0.6, 'out'], ['crm', 3.9, 3.0, 1.2, 'out'], ['alert', 3.4, 1.6, 0.6, 'out'],
];
const PER_STREAM = 2;

type Station = { root: Group; icon: Object3D; ring: MeshBasicMaterial; dir: 'in' | 'out'; at: Vector3 };
type Stream = { curve: CubicBezierCurve3; wire: MeshBasicMaterial; packets: Group[]; dir: 'in' | 'out' };

const additive = (hex: string, opacity: number): MeshBasicMaterial => new MeshBasicMaterial({
  color: col(hex), transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
});
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/**
 * The apps around the core and the messages flowing between them: what a workflow does,
 * shown before the player has built one. Gmail, WhatsApp and Telegram feed the core; the
 * core sends emails, saves contacts and alerts the team.
 */
export class Streams3D {
  readonly group = new Group();
  private readonly stations: Station[] = [];
  private readonly streams: Stream[] = [];
  private readonly v = new Vector3();

  constructor() {
    const order = { in: 0, out: 0 };
    STATIONS.forEach(([id, x, y, z, dir]) => {
      const st = this.station(id, x, y, z, dir);
      // Each app has its own port on the orb, stacked in the same order as the apps, so
      // the wires fan in and out side by side and never cross.
      const k = order[dir]++;
      const port = new Vector3(dir === 'in' ? -PORT_X : PORT_X, CORE_Y + 0.42 - k * 0.42, 0.25);
      const a = dir === 'in' ? st.at : port;
      const b = dir === 'in' ? port : st.at;
      const mid = (a.x + b.x) / 2;
      const curve = new CubicBezierCurve3(a.clone(), new Vector3(mid, a.y, a.z), new Vector3(mid, b.y, b.z), b.clone());
      const wire = additive(app(id).colour(), 0.2);
      this.group.add(new Mesh(new TubeGeometry(curve, 64, 0.022, 10), wire));
      const plug = new Mesh(sph(0.06, 16), mat(app(id).colour(), 'gloss', 0.4));
      plug.position.copy(port);
      this.group.add(plug);
      const packets: Group[] = [];
      for (let k = 0; k < PER_STREAM; k++) packets.push(this.packet(app(id).colour()));
      this.streams.push({ curve, wire, packets, dir });
    });
  }

  private station(id: AppId, x: number, y: number, z: number, dir: 'in' | 'out'): Station {
    const root = new Group();
    const icon = model(`icon_${id}`).group;
    icon.scale.setScalar(1.35);
    const pad = new Mesh(cyl(0.46, 0.5, 0.07, 6), mat(P.panelHigh, 'metal'));
    pad.position.y = -0.55;
    const ring = additive(app(id).colour(), 0.4);
    const rim = new Mesh(torus(0.53, 0.022, 6), ring);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.52;
    const glow = new Sprite(new SpriteMaterial({
      map: glowTexture(), color: col(app(id).colour()), blending: AdditiveBlending, depthWrite: false, opacity: 0.1, toneMapped: false,
    }));
    glow.scale.setScalar(1.6);
    glow.position.z = -0.3;
    root.add(icon, pad, rim, glow);
    root.position.set(x, y, z);
    this.group.add(root);
    const s: Station = { root, icon, ring, dir, at: new Vector3(x, y - 0.1, z) };
    this.stations.push(s);
    return s;
  }

  /** A message in flight: a small glowing slab with a halo. */
  private packet(hex: string): Group {
    const g = new Group();
    g.add(new Mesh(rbox(0.22, 0.14, 0.04, 0.02), mat(hex, 'gloss', 0.25)));
    const halo = new Sprite(new SpriteMaterial({ map: glowTexture(), color: col(hex), blending: AdditiveBlending, depthWrite: false, opacity: 0.18, toneMapped: false }));
    halo.scale.setScalar(0.6);
    g.add(halo);
    g.visible = false;
    this.group.add(g);
    return g;
  }

  sync(t: number, energy: number, reduced: boolean): void {
    this.stations.forEach((s, i) => {
      const p = reduced ? 1 : clamp01((t - 24 - i * 3) / 12);
      s.root.scale.setScalar(Math.max(0.001, p));
      s.icon.position.y = reduced ? 0 : Math.sin(t * 0.08 + i * 1.3) * 0.1;
      s.icon.rotation.y = reduced ? 0 : Math.sin(t * 0.03 + i) * 0.5;
      s.ring.opacity = 0.3 + (reduced ? 0 : Math.sin(t * 0.2 + i) * 0.08);
    });
    const flow = reduced ? 0.35 : clamp01((t - 40) / 16);
    this.streams.forEach((st, si) => {
      st.wire.opacity = flow * (0.16 + energy * 0.08);
      st.packets.forEach((pk, k) => this.packetAt(pk, st, si, k, t, energy, flow, reduced));
    });
  }

  private packetAt(pk: Group, st: Stream, si: number, k: number, t: number, energy: number, flow: number, reduced: boolean): void {
    pk.visible = flow > 0.5;
    if (!pk.visible) return;
    const speed = 0.0045 * (0.6 + energy);
    const u = reduced ? (k + 0.5) / PER_STREAM : (t * speed + k / PER_STREAM + hash(si) + (st.dir === 'out' ? 0.5 : 0)) % 1;
    st.curve.getPoint(u, this.v);
    pk.position.copy(this.v);
    pk.scale.setScalar(Math.max(0.001, Math.min(1, Math.sin(u * Math.PI) * 3)));
    pk.rotation.set(0, 0, 0);
  }
}
