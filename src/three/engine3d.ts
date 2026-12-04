import {
  AdditiveBlending, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Object3D, PointLight, Sprite,
  SpriteMaterial,
} from 'three';
import type { Texture } from 'three';
import { P } from '../art/palette';
import { col } from './colors';
import { cyl, ico, plane, rbox, sph, torus } from './geom';
import { beamTexture, ringTexture } from './hometextures';
import { mat } from './materials';
import { glowTexture } from './textures';

/** Height of the orb's centre. */
export const CORE_Y = 3.1;
/** Streams plug into the orb's sides: inputs at -PORT_X, outputs at +PORT_X. */
export const PORT_X = 1.05;
const BLOCKS = 14;
const WAVES = 2;
const WAVE_TICKS = 80;

const additive = (hex: string, opacity: number, map: Texture | null = null): MeshBasicMaterial => new MeshBasicMaterial({
  color: col(hex), map, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
});
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Polished glass: the orb the gem floats in. Built once; transmission refracts the room. */
const glass = (): MeshPhysicalMaterial => new MeshPhysicalMaterial({
  color: col(P.white), roughness: 0.02, metalness: 0, transmission: 1, thickness: 0.35, ior: 1.3,
  clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.25, iridescenceIOR: 1.3, envMapIntensity: 1.4,
});

/**
 * The automation core: a stepped hexagonal plinth, a glass orb with a cut gem inside, two
 * steel gyroscope rings and a light shaft into the sky. Messages plug into the orb's left
 * side and leave from its right: what a workflow does, shown as a machine.
 */
export class Engine3D {
  readonly group = new Group();
  private readonly spin = new Group();
  private readonly gem: Mesh;
  private readonly rings: Mesh[] = [];
  private readonly blocks: InstancedMesh;
  private readonly beamMat = additive(P.sky, 0.2, beamTexture());
  private readonly heartGlow: SpriteMaterial;
  private readonly light = new PointLight(col(P.sky), 8, 10, 1.6);
  private readonly waves: Mesh[] = [];
  private readonly dummy = new Object3D();

  constructor() {
    this.base();
    const orb = new Mesh(sph(0.95, 64), glass());
    this.gem = new Mesh(ico(0.46, 0), new MeshPhysicalMaterial({
      color: col(P.violet), metalness: 0.2, roughness: 0.12, clearcoat: 1, flatShading: true,
      emissive: col(P.violet), emissiveIntensity: 0.35, envMapIntensity: 1.2,
    }));
    this.heartGlow = new SpriteMaterial({
      map: glowTexture(), color: col(P.violet), blending: AdditiveBlending, depthWrite: false, opacity: 0.2, toneMapped: false,
    });
    const glow = new Sprite(this.heartGlow);
    glow.scale.setScalar(1.3);
    this.light.position.set(0, 1.6, 1.2);
    this.spin.add(this.gem, glow, orb, this.light);
    this.spin.position.y = CORE_Y;
    [1.3, 1.55].forEach((r) => {
      const ring = new Mesh(torus(r, 0.032, 128), mat(P.textDim, 'metal'));
      this.rings.push(ring);
      this.spin.add(ring);
    });
    this.blocks = new InstancedMesh(rbox(0.1, 0.1, 0.1, 0.025), additive(P.sky, 0.45), BLOCKS);
    this.group.add(this.blocks);
    const beam = new Mesh(cyl(0.22, 0.22, 18, 32, true), this.beamMat);
    beam.position.y = CORE_Y + 9.6;
    this.group.add(this.spin, beam);
  }

  /** The plinth: stepped hexagonal tiers, three rounded pillars at the back, soft shadow. */
  private base(): void {
    const shade = new Mesh(plane(8, 8), new MeshBasicMaterial({
      map: glowTexture(), color: col(P.void), transparent: true, opacity: 0.9, depthWrite: false,
    }));
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.015;
    this.group.add(shade);
    const tiers: [number, number, number, number, string][] = [
      [2.3, 2.5, 0.3, 0.15, P.panel], [1.8, 1.95, 0.26, 0.43, P.panelHigh], [0.95, 1.1, 0.4, 0.76, P.edge],
    ];
    for (const [rt, rb, h, y, c] of tiers) {
      const tier = new Mesh(cyl(rt, rb, h, 6), mat(c, 'metal'));
      tier.position.y = y;
      this.group.add(tier);
    }
    const trim = new Mesh(torus(2.42, 0.02, 6), additive(P.sky, 0.35));
    trim.rotation.set(Math.PI / 2, 0, Math.PI / 6);
    trim.position.y = 0.31;
    this.group.add(trim);
    for (const a of [Math.PI - 1.15, Math.PI, Math.PI + 1.15]) {
      const pillar = new Group();
      pillar.add(new Mesh(rbox(0.26, 2.3, 0.26, 0.09, 4), mat(P.panelHigh, 'metal')));
      const strip = new Mesh(rbox(0.05, 1.9, 0.03, 0.015, 2), additive(P.sky, 0.3));
      strip.position.z = 0.135;
      pillar.add(strip);
      pillar.position.set(Math.sin(a) * 1.95, 1.7, Math.cos(a) * 1.95);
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
    this.gem.rotation.set(reduced ? 0.4 : t * 0.006, reduced ? 0.6 : t * 0.014 * (0.6 + s), 0);
    this.spin.position.y = CORE_Y + (reduced ? 0 : Math.sin(t * 0.05) * 0.06);
    // Gyroscope: each ring turns about its own axis, slowly, in step. Nothing tumbles.
    const k = reduced ? 0 : t * 0.01 * (0.5 + s);
    this.rings[0].rotation.set(Math.PI / 2 + 0.35, k, 0);
    this.rings[1].rotation.set(k * 0.8, 0.5, 0);
    this.light.intensity = boot * (5 + 4 * s);
    this.heartGlow.opacity = 0.1 + 0.06 * s;
    this.beamMat.opacity = boot * (0.07 + 0.06 * s);
    if (!reduced && this.beamMat.map) this.beamMat.map.offset.y = -t * 0.01 * (0.5 + s);
    this.orbit(t, s, boot, reduced);
    this.pulse(t, s, reduced);
  }

  /** A small, even ring of data blocks circling the plinth below the orb. */
  private orbit(t: number, s: number, boot: number, reduced: boolean): void {
    for (let i = 0; i < BLOCKS; i++) {
      const a = (i / BLOCKS) * Math.PI * 2 + (reduced ? 0 : t * 0.006 * (0.5 + s));
      this.dummy.position.set(Math.cos(a) * 2.75, 1.25, Math.sin(a) * 2.75);
      this.dummy.rotation.set(0, -a, 0);
      this.dummy.scale.setScalar(boot);
      this.dummy.updateMatrix();
      this.blocks.setMatrixAt(i, this.dummy.matrix);
    }
    this.blocks.instanceMatrix.needsUpdate = true;
  }

  /** Slow ripples across the floor, a little quicker when the machine works harder. */
  private pulse(t: number, s: number, reduced: boolean): void {
    this.waves.forEach((w, k) => {
      const m = w.material;
      if (!(m instanceof MeshBasicMaterial)) return;
      if (reduced) {
        m.opacity = 0;
        return;
      }
      const ph = ((t * (0.5 + s * 0.4) + (k * WAVE_TICKS) / WAVES) % WAVE_TICKS) / WAVE_TICKS;
      w.scale.setScalar(3 + ph * 14);
      m.opacity = (1 - ph) * 0.1 * clamp01((t - 30) / 20);
    });
  }
}
