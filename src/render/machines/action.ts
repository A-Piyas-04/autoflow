import { Shape } from '../shape';
import { PLINTH, ease, swing } from './pose';
import type { Builder } from './pose';

const Y = PLINTH;

/** A franking press: the roller stamps a letter, then it flies out of the tube. */
export const email: Builder = (casing) => {
  const still = new Shape()
    .box(1.02, 0.34, 0.8, casing, { at: [0, Y + 0.17, 0] })
    .box(0.5, 0.36, 0.72, casing, { at: [-0.24, Y + 0.5, 0] }, 0.07)
    .box(0.36, 0.03, 0.5, 'soot', { at: [-0.24, Y + 0.69, 0] }, 0.01)
    .box(0.44, 0.06, 0.44, 'steel', { at: [0.26, Y + 0.36, 0], turn: [0, 0, 0.2], finish: 'metal' }, 0.02)
    .box(0.3, 0.2, 0.02, 'accent', { at: [-0.24, Y + 0.5, 0.365] }, 0.01).envelope(0.18, 'paper', { at: [-0.24, Y + 0.5, 0.37] });
  const roller = new Shape().cyl(0.09, 0.09, 0.5, 'steel', { turn: [Math.PI / 2, 0, 0], finish: 'metal' }).slab(0.03, 0.03, 0.52, 'brass', { at: [0, 0.08, 0], finish: 'metal' }).build();
  const letter = new Shape().envelope(0.36, 'paper', { turn: [-Math.PI / 2, 0, 0] }).build();
  return {
    still, parts: [roller, letter],
    pose: (p) => {
      roller.position.set(-0.24, Y + 0.74 - swing(p.work) * 0.05, 0);
      roller.rotation.z = p.work >= 0 && !p.reduced ? p.work * 7 : 0;
      const out = 1 - p.pop;
      letter.visible = p.pop > 0 && p.bad <= 0;
      letter.position.set(0.1 + ease(out) * 0.5, Y + 0.44 + ease(out) * 0.42, 0);
      letter.rotation.z = 0.2 + out * 0.3;
      letter.scale.setScalar(1 - ease(out) * 0.4);
    },
  };
};

/** A filing cabinet. The drawer opens while a contact is being filed. */
export const crm: Builder = (casing) => {
  const still = new Shape().box(0.78, 1.0, 0.7, casing, { at: [0, Y + 0.5, -0.08] }, 0.05).box(0.84, 0.06, 0.76, 'steel', { at: [0, Y + 1.02, -0.08], finish: 'metal' }, 0.02);
  const face = (s: Shape, y: number): Shape => s.box(0.68, 0.27, 0.05, 'slate', { at: [0, y, 0] }, 0.02).box(0.2, 0.05, 0.03, 'brass', { at: [0, y - 0.03, 0.04], finish: 'metal' }, 0.01).box(0.22, 0.07, 0.01, 'paper', { at: [0, y + 0.06, 0.028] }, 0.004);
  const low = face(new Shape(), 0).build();
  const mid = face(new Shape(), 0).build();
  const drawer = face(new Shape(), 0).box(0.6, 0.18, 0.4, 'iron', { at: [0, -0.02, -0.2] }, 0.02)
    .box(0.5, 0.16, 0.02, 'paper', { at: [0, 0.06, -0.1] }, 0.005).box(0.5, 0.16, 0.02, 'cream', { at: [0, 0.05, -0.18] }, 0.005).box(0.5, 0.16, 0.02, 'paper', { at: [0, 0.06, -0.26] }, 0.005).build();
  low.position.set(0, Y + 0.19, 0.28);
  mid.position.set(0, Y + 0.5, 0.28);
  return {
    still, parts: [low, mid, drawer],
    pose: (p) => { drawer.position.set(0, Y + 0.81, 0.28 + (p.work >= 0 ? swing(p.work) * 0.32 : 0)); },
  };
};

/** The team bell. */
export const alert: Builder = (casing) => {
  const still = new Shape()
    .box(0.8, 0.16, 0.66, casing, { at: [0, Y + 0.08, 0] })
    .slab(0.08, 0.94, 0.08, 'wood', { at: [-0.32, Y + 0.6, 0] }).slab(0.08, 0.94, 0.08, 'wood', { at: [0.32, Y + 0.6, 0] })
    .box(0.84, 0.1, 0.12, 'wood', { at: [0, Y + 1.08, 0] }, 0.03);
  const bell = new Shape().lathe('bell', [[0.03, 0], [0.12, -0.03], [0.16, -0.18], [0.19, -0.32], [0.27, -0.4], [0.27, -0.43], [0.2, -0.41]], 'brass', { finish: 'metal' })
    .ball(0.06, 'soot', { at: [0, -0.45, 0] }).build();
  bell.position.set(0, Y + 1.02, 0);
  return {
    still, parts: [bell],
    pose: (p) => {
      const ring = Math.max(p.pop, p.work >= 0 ? 0.35 : 0);
      bell.rotation.x = p.reduced ? 0 : Math.sin(p.t * 16) * 0.42 * ring;
    },
  };
};

/** A little speaking booth: a bubble with an arrow back to the customer. */
export const reply: Builder = (casing) => {
  const still = new Shape()
    .box(0.86, 0.2, 0.7, casing, { at: [0, Y + 0.1, 0] })
    .box(0.6, 0.34, 0.3, 'steel', { at: [0, Y + 0.36, -0.12] }, 0.06)
    .cyl(0.035, 0.035, 0.3, 'metal', { at: [0.2, Y + 0.34, 0.18], turn: [0.5, 0, 0], finish: 'metal' }, 10).ball(0.08, 'soot', { at: [0.2, Y + 0.48, 0.26] });
  const bubble = new Shape().box(0.66, 0.4, 0.14, 'accent', {}, 0.12).cone(0.08, 0.18, 'accent', { at: [0.18, -0.23, 0], turn: [0, 0, -2.7] })
    .slab(0.28, 0.05, 0.02, 'paper', { at: [0.03, 0, 0.075] }).cone(0.08, 0.12, 'paper', { at: [-0.16, 0, 0.075], turn: [0, 0, Math.PI / 2], scale: [1, 1, 0.3] }, 3).build();
  return {
    still, parts: [bubble],
    pose: (p) => {
      const up = swing(1 - p.pop);
      bubble.position.set(0, Y + 0.84 + (p.work >= 0 ? 0.03 : 0) + up * 0.12, -0.06);
      bubble.scale.setScalar((p.work >= 0 ? 0.92 + p.work * 0.12 : 0.94) + up * 0.14);
    },
  };
};
