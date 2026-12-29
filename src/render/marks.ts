import { Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { Shape, finishMaterial } from './shape';

const POOL = 28;
const LIFE = 1100;
type Tone = 'good' | 'bad';
type Mark = { tone: Tone; at: Vector3; age: number };

const glow = (s: Shape): BufferGeometry => {
  const g = s.geometry('glow');
  if (!g) throw new Error('AUTOFLOW: empty mark');
  return g;
};
const turnZ: [number, number, number] = [Math.PI / 2, 0, 0];
const SHAPES: Record<Tone, () => BufferGeometry> = {
  good: () => glow(new Shape().cyl(0.17, 0.17, 0.02, 'success', { turn: turnZ, finish: 'glow' }).slab(0.05, 0.1, 0.02, 'soot', { at: [-0.055, -0.015, 0.02], turn: [0, 0, 0.75], finish: 'glow' })
    .slab(0.05, 0.19, 0.02, 'soot', { at: [0.03, 0.015, 0.02], turn: [0, 0, -0.65], finish: 'glow' })),
  bad: () => glow(new Shape().box(0.3, 0.3, 0.02, 'error', { finish: 'glow' }, 0.05).slab(0.05, 0.24, 0.02, 'soot', { at: [0, 0, 0.02], turn: [0, 0, 0.785], finish: 'glow' })
    .slab(0.05, 0.24, 0.02, 'soot', { at: [0, 0, 0.02], turn: [0, 0, -0.785], finish: 'glow' })),
};

/** Small ticks and crosses that rise from a machine when the ledger records an effect. */
export class Marks {
  readonly group = new Group();
  private readonly mesh: Record<Tone, InstancedMesh>;
  private readonly live: Mark[] = [];
  private readonly m = new Matrix4();
  private readonly face = new Quaternion().setFromEuler(new Euler(-0.55, Math.PI / 4, 0, 'YXZ'));
  private readonly p = new Vector3();
  private readonly s = new Vector3();

  constructor() {
    const make = (t: Tone): InstancedMesh => {
      const mesh = new InstancedMesh(SHAPES[t](), finishMaterial('glow'), POOL);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    this.mesh = { good: make('good'), bad: make('bad') };
  }

  add(tone: Tone, x: number, y: number, z: number): void {
    if (this.live.length >= POOL) this.live.shift();
    this.live.push({ tone, at: new Vector3(x, y, z), age: 0 });
  }

  sync(dt: number, reduced: boolean): void {
    const n: Record<Tone, number> = { good: 0, bad: 0 };
    for (let i = this.live.length - 1; i >= 0; i--) {
      const k = this.live[i];
      k.age += dt;
      if (k.age > LIFE) {
        this.live.splice(i, 1);
        continue;
      }
      const f = k.age / LIFE;
      const size = Math.min(1, f * 8) * Math.min(1, (1 - f) * 4);
      this.p.copy(k.at).setY(k.at.y + (reduced ? 0.15 : (1 - (1 - f) ** 3) * 0.5));
      this.m.compose(this.p, this.face, this.s.setScalar(Math.max(0.001, size)));
      this.mesh[k.tone].setMatrixAt(n[k.tone]++, this.m);
    }
    for (const t of ['good', 'bad'] as const) {
      this.mesh[t].count = n[t];
      if (n[t] > 0) this.mesh[t].instanceMatrix.needsUpdate = true;
    }
  }

  clear(): void { this.live.length = 0; }
}
