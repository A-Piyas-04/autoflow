import { Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { Intent, Packet } from '../core/types';
import { Shape, finishMaterial } from './shape';

const MAX = 420;

function solid(s: Shape): BufferGeometry {
  const g = s.geometry('matte');
  if (!g) throw new Error('AUTOFLOW: empty token');
  return g;
}

/** Shape and colour both say what the workflow knows: letter, ball, wedge or crystal. */
const SHAPES: Record<Intent | 'unknown' | 'tag', () => BufferGeometry> = {
  unknown: () => solid(new Shape().envelope(0.24, 'paper', { turn: [-Math.PI / 2, 0, 0], at: [0, 0.03, 0] })),
  lead: () => solid(new Shape().ball(0.105, 'success', { at: [0, 0.08, 0] })),
  support: () => solid(new Shape().cone(0.14, 0.2, 'info', { at: [0, 0.09, 0] }, 3)),
  spam: () => solid(new Shape().gem(0.12, 'clay', { at: [0, 0.1, 0] })),
  tag: () => solid(new Shape().cyl(0.055, 0.055, 0.03, 'brass', { at: [0, 0.22, 0] }, 14)),
};
type Kind = keyof typeof SHAPES;

/** All messages in sight, drawn as five instanced meshes. A brass tag means "has an address". */
export class Tokens {
  readonly group = new Group();
  private readonly mesh: Record<Kind, InstancedMesh>;
  private readonly n: Record<Kind, number> = { unknown: 0, lead: 0, support: 0, spam: 0, tag: 0 };
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly s = new Vector3();

  constructor() {
    const make = (k: Kind): InstancedMesh => {
      const mesh = new InstancedMesh(SHAPES[k](), finishMaterial('matte'), MAX);
      mesh.castShadow = k !== 'tag';
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    this.mesh = { unknown: make('unknown'), lead: make('lead'), support: make('support'), spam: make('spam'), tag: make('tag') };
  }

  begin(): void { for (const k of Object.keys(this.n) as Kind[]) this.n[k] = 0; }

  private put(k: Kind, at: Vector3, scale: number): void {
    if (this.n[k] >= MAX) return;
    this.m.compose(at, this.q, this.s.setScalar(scale));
    this.mesh[k].setMatrixAt(this.n[k]++, this.m);
  }

  add(p: Packet, at: Vector3, scale = 1): void {
    this.put(p.label ?? 'unknown', at, scale);
    if (p.email) this.put('tag', at, scale);
  }

  end(): void {
    for (const k of Object.keys(this.n) as Kind[]) {
      const mesh = this.mesh[k];
      if (mesh.count === 0 && this.n[k] === 0) continue;
      mesh.count = this.n[k];
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
