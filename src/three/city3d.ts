import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, Points,
  PointsMaterial,
} from 'three';
import { P } from '../art/palette';
import { col } from './colors';
import { box, plane, sph } from './geom';
import { hash, neonGridTexture, windowTexture } from './hometextures';
import { glowTexture } from './textures';

const TOWERS = 150;
const BEACONS = 24;
const DUST = 420;
const STREAKS = 10;

const additive = (hex: string, opacity: number): MeshBasicMaterial => new MeshBasicMaterial({
  color: col(hex), transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
});

/**
 * The world around the machine: a neon floor rolling towards the camera, a city of server
 * towers on the horizon with blinking beacons, drifting dust and light streaks: data
 * crossing the city. All positions come from `hash`, so every boot looks the same.
 */
export class City3D {
  readonly group = new Group();
  private readonly floorMap = neonGridTexture();
  private readonly floorMat: MeshBasicMaterial;
  private readonly beaconMat = additive(P.red, 1);
  private readonly dust: Points;
  private readonly dustMat: PointsMaterial;
  private readonly streaks: Mesh[] = [];
  private readonly horizon = additive(P.pink, 0.35);

  constructor() {
    this.floorMat = new MeshBasicMaterial({ map: this.floorMap, toneMapped: false });
    const floor = new Mesh(plane(220, 220), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    const sky = new Mesh(plane(160, 30), this.horizon);
    this.horizon.map = glowTexture();
    sky.position.set(0, 4, -58);
    this.group.add(floor, sky, this.towers(), this.beacons());
    const pos = new Float32Array(DUST * 3);
    for (let i = 0; i < DUST; i++) {
      pos[i * 3] = (hash(i * 3) - 0.5) * 50;
      pos[i * 3 + 1] = hash(i * 3 + 1) * 14;
      pos[i * 3 + 2] = (hash(i * 3 + 2) - 0.5) * 40 - 6;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    this.dustMat = new PointsMaterial({
      map: glowTexture(), color: col(P.cyan), size: 0.22, transparent: true, opacity: 0.7,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    this.dust = new Points(geo, this.dustMat);
    this.group.add(this.dust);
    for (let i = 0; i < STREAKS; i++) {
      const s = new Mesh(box(4 + hash(i + 70) * 5, 0.04, 0.04), additive(i % 3 ? P.cyan : P.pink, 0.8));
      this.streaks.push(s);
      this.group.add(s);
    }
  }

  private towers(): InstancedMesh {
    const m = new MeshBasicMaterial({ map: windowTexture(), toneMapped: false });
    const city = new InstancedMesh(box(1, 1, 1), m, TOWERS);
    const d = new Object3D();
    for (let i = 0; i < TOWERS; i++) {
      const row = i % 3;
      const x = (hash(i * 5) - 0.5) * 110;
      const h = 2 + hash(i * 5 + 1) ** 2 * (row === 0 ? 6 : 16);
      const w = 1.4 + hash(i * 5 + 2) * 3;
      d.position.set(x, h / 2, -24 - row * 9 - hash(i * 5 + 3) * 6);
      d.scale.set(w, h, w);
      d.updateMatrix();
      city.setMatrixAt(i, d.matrix);
    }
    return city;
  }

  /** A red light on top of the tallest towers, blinking out of step. */
  private beacons(): InstancedMesh {
    const lights = new InstancedMesh(sph(0.18, 8), this.beaconMat, BEACONS);
    const d = new Object3D();
    for (let i = 0; i < BEACONS; i++) {
      const k = i * 6 + 2;
      const h = 2 + hash(k * 5 + 1) ** 2 * 16;
      d.position.set((hash(k * 5) - 0.5) * 110, h + 0.2, -42 - hash(k * 5 + 3) * 6);
      d.updateMatrix();
      lights.setMatrixAt(i, d.matrix);
    }
    return lights;
  }

  sync(t: number, energy: number, reduced: boolean): void {
    const boot = reduced ? 1 : Math.min(1, t / 20);
    this.floorMat.color.copy(col(P.white)).multiplyScalar(0.12 + boot * 0.3);
    if (!reduced) this.floorMap.offset.y = t * 0.012 * (0.6 + energy);
    this.beaconMat.opacity = reduced ? 0.8 : Math.floor(t / 14) % 2 ? 1 : 0.25;
    this.horizon.opacity = 0.25 + energy * 0.08;
    this.dust.rotation.y = reduced ? 0 : t * 0.0008;
    this.dust.position.y = reduced ? 0 : Math.sin(t * 0.01) * 0.4;
    this.dustMat.opacity = boot * 0.7;
    this.streaks.forEach((s, i) => {
      s.visible = !reduced;
      const v = 0.25 + hash(i + 40) * 0.5;
      const dir = i % 2 ? 1 : -1;
      s.position.set(dir * ((((t * v + hash(i) * 140) % 140) - 70)), 5 + hash(i + 10) * 12, -16 - hash(i + 20) * 20);
    });
  }
}
