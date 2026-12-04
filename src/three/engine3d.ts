import {
  AdditiveBlending, EdgesGeometry, Group, InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial,
  Object3D, Sprite, SpriteMaterial,
} from 'three';
import type { Texture } from 'three';
import { P } from '../art/palette';
import { col } from './colors';
import { box, cyl, ico, plane, sph, torus } from './geom';
import { beamTexture, ringTexture } from './hometextures';
import { mat } from './materials';
import { glowTexture } from './textures';

/** Height of the crystal's centre: every message stream on the title screen meets here. */
export const CORE_Y = 3.1;
const BLOCKS = 42;
const WAVES = 3;
const WAVE_TICKS = 60;

const additive = (hex: string, opacity: number, map: Texture | null = null): MeshBasicMaterial => new MeshBasicMaterial({
  color: col(hex), map, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
});
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/**
 * The automation core: a hexagonal reactor with a crystal at its heart, gyroscope rings,
 * data blocks in orbit and a light shaft into the sky. It is what the player builds,
 * shown as a machine: messages go in on one side and come out answered on the other.
 */
export class Engine3D {
  readonly group = new Group();
  private readonly spin = new Group();
  private readonly crystal = new Group();
  private readonly shell: Mesh;
  private readonly rings: Mesh[] = [];
  private readonly blocks: InstancedMesh;
  private readonly beamMat = additive(P.sky, 0.2, beamTexture());
  private readonly beamOuter = additive(P.blue, 0.06, beamTexture());
  private readonly heartGlow: SpriteMaterial;
  private readonly waves: Mesh[] = [];
  private readonly dummy = new Object3D();

  constructor() {
    this.base();
    const body = new Mesh(ico(0.8, 0), mat(P.violet, 'metal', 0.08));
    const edges = new LineSegments(new EdgesGeometry(ico(0.8, 0)), new LineBasicMaterial({ color: col(P.sky), transparent: true, opacity: 0.55, toneMapped: false }));
    edges.scale.setScalar(1.01);
    this.shell = new Mesh(ico(1.25, 1), new MeshBasicMaterial({
      color: col(P.textDim), wireframe: true, transparent: true, opacity: 0.08, toneMapped: false,
    }));
    const heart = new Mesh(sph(0.16, 16), new MeshBasicMaterial({ color: col(P.sky), toneMapped: false }));
    this.heartGlow = new SpriteMaterial({ map: glowTexture(), color: col(P.cyan), blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const glow = new Sprite(this.heartGlow);
    glow.scale.setScalar(2.4);
    this.crystal.add(body, edges, heart, glow);
    this.spin.add(this.crystal, this.shell);
    this.spin.position.y = CORE_Y;
    [[1.55, P.sky], [1.9, P.textDim], [2.25, P.violet]].forEach(([r, c], i) => {
      const ring = new Mesh(torus(Number(r), 0.022 - i * 0.004, 96), additive(String(c), 0.32 - i * 0.06));
      this.rings.push(ring);
      this.spin.add(ring);
    });
    this.blocks = new InstancedMesh(box(0.1, 0.1, 0.1), additive(P.sky, 0.35), BLOCKS);
    this.spin.add(this.blocks);
    const beam = new Mesh(cyl(0.26, 0.26, 18, 20, true), this.beamMat);
    const outer = new Mesh(cyl(0.7, 0.7, 18, 20, true), this.beamOuter);
    beam.position.y = outer.position.y = CORE_Y + 8.5;
    this.group.add(this.spin, beam, outer);
  }

  /** The reactor's hexagonal base, its pillars and the neon rings around it. */
  private base(): void {
    const metal = mat(P.panel, 'metal');
    const tiers: [number, number, number, number][] = [[2.3, 2.6, 0.35, 0.175], [1.75, 2.05, 0.3, 0.5], [0.85, 1.15, 0.45, 0.85]];
    for (const [rt, rb, h, y] of tiers) {
      const tier = new Mesh(cyl(rt, rb, h, 6), metal);
      tier.position.y = y;
      this.group.add(tier);
    }
    for (const [r, y, c] of [[2.5, 0.36, P.sky], [1.95, 0.66, P.violet]] as const) {
      const ring = new Mesh(torus(r, 0.03, 6), additive(c, 0.4));
      ring.rotation.set(Math.PI / 2, 0, Math.PI / 6);
      ring.position.y = y;
      this.group.add(ring);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      const pillar = new Group();
      pillar.add(new Mesh(box(0.22, 2.1, 0.22), mat(P.panelHigh, 'metal')));
      const strip = new Mesh(box(0.04, 1.8, 0.04), additive(P.sky, k % 2 ? 0.12 : 0.28));
      strip.position.z = 0.12;
      const claw = new Mesh(box(0.16, 0.9, 0.16), metal);
      claw.position.set(0, 1.25, -0.28);
      claw.rotation.x = -0.7;
      pillar.add(strip, claw);
      pillar.position.set(Math.sin(a) * 2.05, 1.4, Math.cos(a) * 2.05);
      pillar.rotation.y = a;
      this.group.add(pillar);
    }
    for (let k = 0; k < WAVES; k++) {
      const w = new Mesh(plane(1, 1), additive(P.sky, 0, ringTexture()));
      w.rotation.x = -Math.PI / 2;
      w.position.y = 0.03;
      this.waves.push(w);
      this.group.add(w);
    }
  }

  sync(t: number, energy: number, reduced: boolean): void {
    const boot = reduced ? 1 : clamp01((t - 16) / 22);
    const s = reduced ? 1 : energy;
    this.spin.scale.setScalar(Math.max(0.001, boot));
    this.crystal.rotation.set(reduced ? 0.4 : t * 0.011, reduced ? 0.6 : t * 0.023 * (0.6 + s), 0);
    this.crystal.position.y = reduced ? 0 : Math.sin(t * 0.06) * 0.12;
    this.shell.rotation.set(reduced ? 0 : -t * 0.007, reduced ? 0 : -t * 0.013, 0);
    this.rings.forEach((r, i) => {
      const k = reduced ? 0 : t * (0.018 + i * 0.009) * (0.5 + s);
      r.rotation.set(Math.PI / 2 + Math.sin(k + i) * 0.9, k * (i % 2 ? -1 : 1), i * 1.1);
      r.visible = reduced || t > 22 + i * 5;
    });
    this.heartGlow.opacity = 0.2 + 0.1 * s + (reduced ? 0 : Math.sin(t * 0.25) * 0.04);
    this.beamMat.opacity = boot * (0.1 + 0.08 * s);
    this.beamOuter.opacity = boot * (0.03 + 0.03 * s);
    if (!reduced && this.beamMat.map) this.beamMat.map.offset.y = -t * 0.015 * (0.5 + s);
    this.orbit(t, s, reduced);
    this.pulse(t, s, reduced);
  }

  private orbit(t: number, s: number, reduced: boolean): void {
    for (let i = 0; i < BLOCKS; i++) {
      const a = (i / BLOCKS) * Math.PI * 2 + (reduced ? 0 : t * 0.012 * (0.4 + s));
      const r = 2.85 + (i % 3) * 0.18;
      this.dummy.position.set(Math.cos(a) * r, Math.sin(a * 3 + t * 0.02) * 0.18 + Math.sin(a) * 0.9, Math.sin(a) * r * 0.9);
      this.dummy.rotation.set(a * 2, a, 0);
      this.dummy.scale.setScalar(i % 7 === 0 ? 1.6 : 0.7 + (i % 3) * 0.2);
      this.dummy.updateMatrix();
      this.blocks.setMatrixAt(i, this.dummy.matrix);
    }
    this.blocks.instanceMatrix.needsUpdate = true;
  }

  /** Shock waves roll out across the floor; faster and brighter as the machine works harder. */
  private pulse(t: number, s: number, reduced: boolean): void {
    this.waves.forEach((w, k) => {
      const m = w.material;
      if (!(m instanceof MeshBasicMaterial)) return;
      if (reduced) {
        m.opacity = 0;
        return;
      }
      const ph = ((t * (0.6 + s * 0.6) + (k * WAVE_TICKS) / WAVES) % WAVE_TICKS) / WAVE_TICKS;
      w.scale.setScalar(2 + ph * 18);
      m.opacity = (1 - ph) * 0.14 * clamp01((t - 30) / 20);
    });
  }
}
