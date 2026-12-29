import { Group, Vector3 } from 'three';
import type { Token } from '../art/palette';
import type { MachineType } from '../core/types';
import { groundPlane } from './board';
import { buildMachine, disposeModel } from './machines';
import type { MachineModel } from './machines';
import { Patch3D } from './patch3d';
import { Shape } from './shape';
import { Tokens } from './tokens';

/** The show line on the big table: what the job is, before a word is read. */
const LINE: readonly (readonly [MachineType, number, number])[] = [['gmail', -2.9, 0.9], ['classify', -0.6, 0.9], ['email', 1.75, 0.9]];
const LOOP = 5200;

function room(): Shape {
  const s = new Shape()
    .box(11.4, 0.4, 8.8, 'woodDark', { at: [0, -0.24, 0] }, 0.1).box(11.5, 0.12, 8.9, 'steel', { at: [0, -0.42, 0], finish: 'metal' }, 0.05)
    .box(11.4, 4.4, 0.25, 'wall', { at: [0, 2.1, -4.3] }, 0.05).box(0.25, 4.4, 8.8, 'wallWarm', { at: [-5.6, 2.1, 0] }, 0.05)
    .box(11.2, 0.22, 0.08, 'woodDark', { at: [0, 0.1, -4.14] }, 0.02).box(0.08, 0.22, 8.4, 'woodDark', { at: [-5.44, 0.1, 0] }, 0.02);
  for (let i = 0; i < 9; i++) s.slab(11.2, 0.012, 0.025, 'soot', { at: [0, -0.035, -3.9 + i * 0.98] });
  // Window over the bench
  s.box(3.4, 2.0, 0.1, 'woodDark', { at: [1.6, 2.65, -4.16] }, 0.03).box(3.14, 1.74, 0.06, 'sky', { at: [1.6, 2.65, -4.11], finish: 'glow' }, 0.02)
    .slab(0.09, 1.76, 0.08, 'woodDark', { at: [1.6, 2.65, -4.07] }).slab(3.16, 0.09, 0.08, 'woodDark', { at: [1.6, 2.65, -4.07] })
    .box(3.7, 0.1, 0.34, 'wood', { at: [1.6, 1.6, -4.02] }, 0.03);
  return s;
}

function bench(s: Shape): void {
  s.box(5.2, 0.14, 1.1, 'wood', { at: [1.7, 1.0, -3.55] }, 0.04);
  for (const x of [-0.7, 4.1]) s.box(0.2, 0.95, 0.9, 'woodDark', { at: [x, 0.47, -3.55] }, 0.03);
  s.box(1.3, 0.6, 0.8, 'steel', { at: [3.2, 0.42, -3.55] }, 0.04);
  for (let i = 0; i < 3; i++) s.box(0.4, 0.05, 0.03, 'brass', { at: [3.2, 0.24 + i * 0.18, -3.13], finish: 'metal' }, 0.01);
  // Laptop, mug, lamp
  s.box(0.8, 0.04, 0.54, 'metal', { at: [1.5, 1.09, -3.45], finish: 'metal' }, 0.02).box(0.8, 0.54, 0.04, 'iron', { at: [1.5, 1.35, -3.75], turn: [-0.22, 0, 0] }, 0.02)
    .box(0.7, 0.44, 0.01, 'accent', { at: [1.5, 1.355, -3.725], turn: [-0.22, 0, 0], finish: 'glow' }, 0.005);
  s.cyl(0.1, 0.09, 0.2, 'clay', { at: [2.3, 1.17, -3.3] }).ring(0.07, 0.018, 'clay', { at: [2.41, 1.17, -3.3] });
  s.cyl(0.16, 0.18, 0.05, 'soot', { at: [0.1, 1.09, -3.7] }).cyl(0.025, 0.025, 0.8, 'brass', { at: [0.1, 1.5, -3.7], turn: [0, 0, 0.18], finish: 'metal' }, 10).cone(0.22, 0.24, 'moss', { at: [0.02, 1.9, -3.64], turn: [0.3, 0, 0] });
  // Pegboard
  s.box(2.5, 1.5, 0.07, 'sand', { at: [-2.6, 2.4, -4.13] }, 0.03);
  s.slab(0.07, 0.75, 0.05, 'metal', { at: [-3.4, 2.35, -4.06], finish: 'metal' }).box(0.3, 0.14, 0.07, 'clay', { at: [-3.4, 2.75, -4.06] }, 0.03);
  s.ring(0.17, 0.045, 'metal', { at: [-2.85, 2.75, -4.05], finish: 'metal' }, 5).slab(0.07, 0.6, 0.04, 'metal', { at: [-2.85, 2.28, -4.06], finish: 'metal' });
  s.cyl(0.05, 0.05, 0.3, 'amber', { at: [-2.35, 2.5, -4.05] }, 10).cyl(0.02, 0.02, 0.4, 'metal', { at: [-2.35, 2.2, -4.05], finish: 'metal' }, 8);
  s.ring(0.22, 0.05, 'soot', { at: [-1.75, 2.45, -4.05] }).ring(0.16, 0.04, 'soot', { at: [-1.75, 2.45, -4.02] });
}

function furniture(s: Shape): void {
  // Shelves on the side wall, waiting for keepsakes
  for (const y of [1.35, 2.45]) {
    s.box(0.62, 0.1, 5.4, 'wood', { at: [-5.12, y, -0.7] }, 0.03);
    for (const z of [-3.1, -0.7, 1.7]) s.slab(0.4, 0.3, 0.06, 'woodDark', { at: [-5.24, y - 0.18, z] });
  }
  // The show table
  s.box(7.1, 0.22, 2.6, 'iron', { at: [-0.6, 0.62, 0.9] }, 0.07).box(6.8, 0.04, 2.3, 'tile', { at: [-0.6, 0.74, 0.9] }, 0.01);
  for (const x of [-3.7, 2.5]) for (const z of [-0.1, 1.9]) s.box(0.2, 0.6, 0.2, 'steel', { at: [x, 0.27, z], finish: 'metal' }, 0.03);
  for (const [a, b] of [[-2.15, -1.35], [0.15, 1.0]] as const) s.cyl(0.055, 0.055, b - a, 'accent', { at: [(a + b) / 2, 0.86, 0.9], turn: [0, 0, Math.PI / 2] }, 12);
  // Rug, stool, crates
  s.cyl(1.25, 1.25, 0.03, 'plum', { at: [3.7, -0.02, 2.2] }, 40).cyl(1.05, 1.05, 0.035, 'sand', { at: [3.7, -0.018, 2.2] }, 40);
  s.box(0.9, 0.7, 0.8, 'wood', { at: [4.7, 0.32, -1.3] }, 0.04).box(0.7, 0.5, 0.6, 'sand', { at: [4.6, 0.92, -1.35], turn: [0, 0.3, 0] }, 0.04).box(0.8, 0.12, 0.04, 'woodDark', { at: [4.7, 0.4, -0.89] }, 0.01);
}

type Keepsake = (s: Shape) => void;
/** One keepsake per finished contract: progress you can see in the room. */
const KEEPSAKES: Record<string, Keepsake> = {
  'bakery-1': (s) => { s.box(0.7, 0.55, 0.05, 'woodDark', { at: [-0.65, 2.75, -4.13] }, 0.02).box(0.58, 0.43, 0.03, 'paper', { at: [-0.65, 2.75, -4.1] }, 0.01).envelope(0.3, 'cream', { at: [-0.65, 2.75, -4.07] }, 'clay'); },
  'bakery-2': (s) => { s.box(0.12, 0.44, 0.26, 'soot', { at: [-5.1, 1.64, -2.6], turn: [0, 0.3, 0.12] }, 0.04).box(0.02, 0.34, 0.2, 'moss', { at: [-5.03, 1.65, -2.58], turn: [0, 0.3, 0.12] }, 0.01).box(0.3, 0.06, 0.34, 'wood', { at: [-5.1, 1.43, -2.6] }, 0.02); },
  'bakery-3': (s) => {
    s.cyl(0.3, 0.12, 0.12, 'cream', { at: [-5.05, 1.5, -1.6] }).cyl(0.26, 0.26, 0.2, 'clay', { at: [-5.05, 1.66, -1.6] }).cyl(0.27, 0.27, 0.06, 'paper', { at: [-5.05, 1.78, -1.6] }).cyl(0.17, 0.17, 0.16, 'clay', { at: [-5.05, 1.88, -1.6] })
      .cyl(0.18, 0.18, 0.05, 'paper', { at: [-5.05, 1.97, -1.6] }).ball(0.05, 'error', { at: [-5.05, 2.04, -1.6] });
  },
  'gym-1': (s) => { s.cyl(0.19, 0.17, 0.42, 'sky', { at: [-5.08, 1.62, -0.5] }).cyl(0.2, 0.2, 0.06, 'brass', { at: [-5.08, 1.86, -0.5], finish: 'metal' }).box(0.02, 0.16, 0.26, 'paper', { at: [-4.9, 1.62, -0.5] }, 0.01).gem(0.1, 'clay', { at: [-4.98, 2.0, -0.5] }); },
  'gym-2': (s) => { s.box(0.34, 0.08, 0.34, 'wood', { at: [-5.08, 2.54, -2.5] }, 0.02).lathe('deskbell', [[0.2, 0], [0.19, 0.1], [0.12, 0.18], [0.03, 0.21]], 'brass', { at: [-5.08, 2.6, -2.5], finish: 'metal' }).ball(0.04, 'steel', { at: [-5.08, 2.83, -2.5] }); },
  'gym-3': (s) => {
    s.box(0.4, 0.44, 0.7, 'iron', { at: [-5.08, 2.72, -1.2] }, 0.04).cyl(0.015, 0.015, 0.5, 'metal', { at: [-5.1, 3.18, -1.4], finish: 'metal' }, 8).ball(0.05, 'amber', { at: [-5.1, 3.44, -1.4] });
    for (let i = 0; i < 4; i++) s.box(0.02, 0.05, 0.05, i % 2 ? 'accent' : 'amber', { at: [-4.87, 2.82, -1.42 + i * 0.14], finish: 'glow' }, 0.01);
  },
  'gym-4': (s) => {
    s.box(0.4, 0.12, 0.4, 'woodDark', { at: [-5.05, 2.56, 0.3] }, 0.02).cyl(0.05, 0.1, 0.16, 'brass', { at: [-5.05, 2.7, 0.3], finish: 'metal' }).lathe('cup', [[0.06, 0], [0.17, 0.08], [0.22, 0.3], [0.19, 0.3], [0.14, 0.1]], 'brass', { at: [-5.05, 2.77, 0.3], finish: 'metal' })
      .ring(0.1, 0.02, 'brass', { at: [-5.05, 2.94, 0.53], turn: [0, Math.PI / 2, 0], finish: 'metal' }).ring(0.1, 0.02, 'brass', { at: [-5.05, 2.94, 0.07], turn: [0, Math.PI / 2, 0], finish: 'metal' });
  },
};

/** The agency's room: the title screen, the hub and the ending all look into it. */
export class WorkshopView {
  readonly group = new Group();
  readonly extent = { hx: 5.9, hz: 4.6, top: 6.2 };
  private readonly patch = new Patch3D();
  private readonly tokens = new Tokens();
  private machines: MachineModel[] = [];
  private things: Group | null = null;
  private casing: Token | null = null;
  private readonly v = new Vector3();
  private time = 0;

  constructor() {
    const s = room();
    bench(s);
    furniture(s);
    this.patch.group.position.set(3.7, 0, 2.2);
    this.patch.group.rotation.y = 0.75;
    this.patch.group.scale.setScalar(1.35);
    const ground = groundPlane(60);
    ground.position.y = 0.1;
    this.group.add(s.build(), this.patch.group, this.tokens.group, ground);
  }

  /** Dress the room for the player's progress and paint. */
  dress(done: readonly string[], casing: Token): void {
    if (this.things) {
      this.group.remove(this.things);
      disposeModel(this.things);
    }
    const s = new Shape();
    for (const id of done) KEEPSAKES[id]?.(s);
    this.things = s.build();
    this.group.add(this.things);
    if (casing === this.casing) return;
    this.casing = casing;
    for (const m of this.machines) {
      this.group.remove(m.group);
      disposeModel(m.group);
    }
    this.machines = LINE.map(([type, x, z]) => {
      const m = buildMachine({ type, rot: 0, tier: 1 }, type === 'gmail' ? 'cream' : casing);
      m.group.position.set(x, 0.76, z);
      this.group.add(m.group);
      return m;
    });
  }

  sync(dt: number, reduced: boolean, wave: boolean): void {
    this.time += dt;
    const t = this.time / 1000;
    this.patch.pose(t, wave, reduced);
    this.tokens.begin();
    for (let k = 0; k < 3; k++) this.traveller(k, reduced);
    this.tokens.end();
    this.machines.forEach((m, i) => {
      const f = reduced ? 0 : ((this.time + LOOP * 0.01) % (LOOP / 3)) / (LOOP / 3);
      m.pose({ t, work: i === 0 ? -1 : f, load: 0, cap: 1, pop: reduced ? 0 : Math.max(0, 1 - f * 2.4), bad: 0, exit: i === 1 ? -0.33 : 0, reduced });
    });
  }

  private traveller(k: number, reduced: boolean): void {
    const f = reduced ? 0.12 + k * 0.33 : ((this.time / LOOP + k / 3) % 1);
    const first = f < 0.33;
    const g = first ? f / 0.33 : (f - 0.5) / 0.33;
    if (g < 0 || g > 1) return;
    this.v.set(first ? -2.15 + g * 0.8 : 0.15 + g * 0.85, 0.93, 0.9);
    this.tokens.add({ id: 0, msg: 0, parent: 0, email: 'x', label: first ? null : 'lead', conf: 0, hops: 0, err: null }, this.v);
  }
}
