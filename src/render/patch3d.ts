import { Group } from 'three';
import { Shape } from './shape';

/** Patch, the workshop's small helper: a tin body, a lamp for a head, and one wheel. */
export class Patch3D {
  readonly group = new Group();
  private readonly head: Group;
  private readonly arm: Group;
  private readonly lids: Group;

  constructor() {
    const body = new Shape()
      .cyl(0.17, 0.17, 0.1, 'soot', { at: [0, 0.17, 0], turn: [0, 0, Math.PI / 2] }).cyl(0.07, 0.07, 0.13, 'metal', { at: [0, 0.17, 0], turn: [0, 0, Math.PI / 2], finish: 'metal' })
      .box(0.16, 0.16, 0.2, 'steel', { at: [0, 0.32, 0], finish: 'metal' }, 0.04)
      .lathe('patch', [[0.05, 0], [0.24, 0.03], [0.29, 0.14], [0.28, 0.34], [0.2, 0.44], [0.06, 0.46]], 'cream', { at: [0, 0.36, 0] })
      .box(0.22, 0.14, 0.03, 'accent', { at: [0, 0.56, 0.27] }, 0.03).ball(0.022, 'brass', { at: [-0.05, 0.56, 0.29] }).ball(0.022, 'paper', { at: [0.02, 0.56, 0.29] })
      .cyl(0.035, 0.035, 0.26, 'steel', { at: [-0.31, 0.56, 0.02], turn: [0.3, 0, -0.35], finish: 'metal' }, 10).ball(0.06, 'clay', { at: [-0.36, 0.44, 0.06] }).build();
    this.head = new Shape()
      .box(0.52, 0.36, 0.38, 'cream', { at: [0, 0.18, 0] }, 0.13).box(0.42, 0.24, 0.04, 'soot', { at: [0, 0.18, 0.185] }, 0.08)
      .cyl(0.014, 0.014, 0.18, 'steel', { at: [0.13, 0.44, 0], turn: [0, 0, -0.2], finish: 'metal' }, 8).ball(0.045, 'amber', { at: [0.15, 0.54, 0] })
      .cyl(0.06, 0.06, 0.05, 'clay', { at: [-0.28, 0.18, 0], turn: [0, 0, Math.PI / 2] }).cyl(0.06, 0.06, 0.05, 'clay', { at: [0.28, 0.18, 0], turn: [0, 0, Math.PI / 2] }).build();
    this.lids = new Shape().box(0.07, 0.1, 0.02, 'sun', { at: [-0.09, 0, 0], finish: 'glow' }, 0.03).box(0.07, 0.1, 0.02, 'sun', { at: [0.09, 0, 0], finish: 'glow' }, 0.03).build(false);
    this.lids.position.set(0, 0.19, 0.21);
    this.head.add(this.lids);
    this.head.position.y = 0.84;
    this.arm = new Shape().cyl(0.035, 0.035, 0.28, 'steel', { at: [0, 0.14, 0], finish: 'metal' }, 10).ball(0.065, 'clay', { at: [0, 0.3, 0] }).build();
    this.arm.position.set(0.28, 0.64, 0.02);
    this.group.add(body, this.head, this.arm);
  }

  pose(t: number, wave: boolean, reduced: boolean): void {
    const k = reduced ? 0 : t;
    this.group.position.y = Math.abs(Math.sin(k * 1.5)) * 0.015;
    this.head.rotation.set(Math.sin(k * 0.7) * 0.05, Math.sin(k * 0.45) * 0.22, 0);
    this.arm.rotation.z = wave ? -0.5 + Math.sin(k * 6) * 0.32 : -2.5 + Math.sin(k * 1.2) * 0.06;
    this.lids.scale.y = !reduced && k % 4.2 < 0.13 ? 0.12 : 1;
  }
}
