import { Shape } from '../shape';
import { PLINTH } from './pose';
import type { Builder } from './pose';

const Y = PLINTH;

/** A signpost that swings to "yes" or "no". */
export const check: Builder = (casing) => {
  const still = new Shape()
    .box(0.84, 0.18, 0.84, casing, { at: [0, Y + 0.09, 0] })
    .cyl(0.1, 0.14, 0.12, 'steel', { at: [0, Y + 0.24, 0], finish: 'metal' })
    .cyl(0.045, 0.045, 0.72, 'steel', { at: [0, Y + 0.54, 0], finish: 'metal' }, 12)
    .ball(0.08, 'brass', { at: [0, Y + 0.95, 0], finish: 'metal' })
    .box(0.2, 0.03, 0.2, 'success', { at: [0.26, Y + 0.19, -0.26] }, 0.01).box(0.2, 0.03, 0.2, 'error', { at: [0.26, Y + 0.19, 0.26] }, 0.01);
  const sign = new Shape().box(0.62, 0.22, 0.07, 'cream', { at: [0.2, 0, 0] }, 0.03).cone(0.155, 0.2, 'cream', { at: [0.6, 0, 0], turn: [0, 0, -Math.PI / 2], scale: [1, 1, 0.32] }, 4)
    .envelope(0.2, 'sand', { at: [0.1, 0, 0.035] }, 'clay').build();
  sign.position.y = Y + 0.72;
  return {
    still, parts: [sign],
    pose: (p) => {
      const want = p.exit === 0 ? 0 : -p.exit * 0.62;
      sign.rotation.y += (want - sign.rotation.y) * (p.reduced ? 1 : 0.18);
    },
  };
};

/** A turntable that hands one message to each side in turn. */
export const balance: Builder = (casing) => {
  const still = new Shape()
    .cyl(0.56, 0.6, 0.2, casing, { at: [0, Y + 0.1, 0] }, 36)
    .ring(0.46, 0.03, 'brass', { at: [0, Y + 0.21, 0], turn: [Math.PI / 2, 0, 0], finish: 'metal' })
    .cyl(0.16, 0.2, 0.26, 'steel', { at: [0, Y + 0.32, 0], finish: 'metal' });
  for (let i = -1; i <= 1; i++) still.box(0.2, 0.08, 0.16, 'slate', { at: [Math.cos(i * 0.75) * 0.46, Y + 0.25, Math.sin(i * 0.75) * 0.46], turn: [0, -i * 0.75, 0] }, 0.03);
  const arm = new Shape().box(0.56, 0.07, 0.2, 'cream', { at: [0.2, 0, 0], turn: [0, 0, -0.16] }, 0.03).box(0.56, 0.08, 0.03, 'metal', { at: [0.2, 0.05, 0.1], turn: [0, 0, -0.16], finish: 'metal' }, 0.01)
    .box(0.56, 0.08, 0.03, 'metal', { at: [0.2, 0.05, -0.1], turn: [0, 0, -0.16], finish: 'metal' }, 0.01).cyl(0.13, 0.13, 0.12, casing, { at: [0, 0.02, 0] }).ball(0.07, 'brass', { at: [0, 0.1, 0], finish: 'metal' }).build();
  arm.position.y = Y + 0.5;
  return {
    still, parts: [arm],
    pose: (p) => { arm.rotation.y += (-p.exit * 0.75 - arm.rotation.y) * (p.reduced ? 1 : 0.35); },
  };
};

/** Two lanes: a long low one, and a raised express lane that goes over it. */
export const priority: Builder = (casing) => {
  const still = new Shape()
    .box(1.1, 0.14, 0.9, casing, { at: [0, Y + 0.07, 0] })
    .box(1.0, 0.05, 0.3, 'soot', { at: [0, Y + 0.16, 0.24] }, 0.02)
    .box(1.0, 0.06, 0.32, 'slate', { at: [0, Y + 0.46, -0.2] }, 0.02)
    .slab(0.07, 0.3, 0.26, 'steel', { at: [-0.4, Y + 0.28, -0.2], finish: 'metal' }).slab(0.07, 0.3, 0.26, 'steel', { at: [0.4, Y + 0.28, -0.2], finish: 'metal' });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) still.slab(0.16, 0.012, 0.04, 'cream', { at: [-0.28 + i * 0.28, Y + 0.496, -0.2 + s * 0.05], turn: [0, s * 0.7, 0] });
  const flag = new Shape().cyl(0.02, 0.02, 0.5, 'steel', { at: [0, 0.25, 0], finish: 'metal' }, 8).box(0.24, 0.15, 0.02, 'amber', { at: [0.12, 0.42, 0] }, 0.01).build();
  flag.position.set(-0.44, Y + 0.48, -0.32);
  const runner = new Shape().box(0.18, 0.1, 0.18, 'amber', {}, 0.03).build();
  return {
    still, parts: [flag, runner],
    pose: (p) => {
      flag.rotation.y = p.reduced ? 0 : Math.sin(p.t * 2) * 0.12;
      runner.visible = p.pop > 0;
      runner.position.set(-0.42 + (1 - p.pop) * 0.84, Y + 0.55, -0.2);
    },
  };
};

/** A metronome gate: one message per beat. */
export const limiter: Builder = (casing) => {
  const still = new Shape()
    .box(0.86, 0.2, 0.7, casing, { at: [0, Y + 0.1, 0] })
    .cone(0.46, 0.86, 'wood', { at: [0, Y + 0.62, 0], turn: [0, Math.PI / 4, 0] }, 4)
    .box(0.3, 0.44, 0.02, 'paper', { at: [0, Y + 0.5, 0.24], turn: [-0.36, 0, 0] }, 0.01);
  for (let i = 0; i < 4; i++) still.slab(0.14, 0.014, 0.01, 'soot', { at: [0, Y + 0.36 + i * 0.09, 0.305 - i * 0.034], turn: [-0.36, 0, 0] });
  const needle = new Shape().slab(0.025, 0.66, 0.02, 'metal', { at: [0, 0.33, 0], finish: 'metal' }).box(0.12, 0.08, 0.05, 'brass', { at: [0, 0.44, 0], finish: 'metal' }, 0.02).build();
  needle.position.set(0, Y + 0.26, 0.36);
  return {
    still, parts: [needle],
    pose: (p) => { needle.rotation.set(-0.3, 0, p.load > 0 || p.pop > 0 ? (p.reduced ? 0.2 : Math.sin(p.t * 3.4) * 0.42) : 0); },
  };
};
