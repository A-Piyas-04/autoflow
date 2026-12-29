import { Shape } from '../shape';
import { PLINTH, ease, swing } from './pose';
import type { Builder } from './pose';

const Y = PLINTH;

/** A post box: letters slide out of the chute as they arrive. */
export const gmail: Builder = (casing) => {
  const still = new Shape()
    .box(0.78, 0.5, 0.7, 'clay', { at: [-0.1, Y + 0.27, -0.05] }, 0.06)
    .cyl(0.35, 0.35, 0.78, 'clay', { at: [-0.1, Y + 0.52, -0.05], turn: [0, 0, Math.PI / 2] }, 28)
    .box(0.8, 0.06, 0.74, casing, { at: [-0.1, Y + 0.05, -0.05] }, 0.02)
    .box(0.5, 0.09, 0.04, 'soot', { at: [-0.1, Y + 0.56, 0.31] }, 0.02)
    .box(0.56, 0.05, 0.1, casing, { at: [-0.1, Y + 0.64, 0.32] }, 0.02)
    .envelope(0.26, 'paper', { at: [-0.1, Y + 0.28, 0.31] })
    .slab(0.03, 0.34, 0.03, 'steel', { at: [0.34, Y + 0.62, 0.1], finish: 'metal' })
    .box(0.02, 0.12, 0.17, 'brass', { at: [0.34, Y + 0.78, 0.17] }, 0.01);
  const letter = new Shape().envelope(0.34, 'paper', { turn: [-1.2, 0, 0] }).build();
  return {
    still, parts: [letter],
    pose: (p) => {
      const out = p.pop > 0 ? 1 - p.pop : p.work >= 0 ? 0 : 0;
      letter.visible = p.pop > 0;
      letter.position.set(-0.1, Y + 0.56 - ease(out) * 0.3, 0.36 + ease(out) * 0.26);
    },
  };
};

/** A handset with a speech bubble that nods at every message. */
export const whatsapp: Builder = (casing) => {
  const still = new Shape()
    .box(0.62, 0.12, 0.5, casing, { at: [0, Y + 0.06, 0] })
    .box(0.52, 0.92, 0.13, 'soot', { at: [0, Y + 0.52, 0], turn: [-0.14, 0, 0] }, 0.05)
    .box(0.43, 0.7, 0.02, 'moss', { at: [0, Y + 0.54, 0.07], turn: [-0.14, 0, 0] }, 0.01)
    .box(0.26, 0.1, 0.02, 'paper', { at: [-0.05, Y + 0.7, 0.062], turn: [-0.14, 0, 0] }, 0.01)
    .box(0.26, 0.1, 0.02, 'cream', { at: [0.05, Y + 0.55, 0.084], turn: [-0.14, 0, 0] }, 0.01)
    .box(0.2, 0.1, 0.02, 'paper', { at: [-0.08, Y + 0.4, 0.105], turn: [-0.14, 0, 0] }, 0.01);
  const bubble = new Shape().box(0.44, 0.28, 0.14, 'moss', {}, 0.1).cone(0.07, 0.14, 'moss', { at: [-0.12, -0.17, 0], turn: [0, 0, 2.7] })
    .ball(0.035, 'paper', { at: [-0.11, 0, 0.07] }).ball(0.035, 'paper', { at: [0, 0, 0.07] }).ball(0.035, 'paper', { at: [0.11, 0, 0.07] }).build();
  return {
    still, parts: [bubble],
    pose: (p) => {
      bubble.position.set(0.3, Y + 1.02 + (p.reduced ? 0 : Math.sin(p.t * 1.6) * 0.015) + swing(1 - p.pop) * 0.1, 0.06);
      bubble.scale.setScalar(1 + swing(1 - p.pop) * 0.12);
    },
  };
};

/** A paper plane on a launching ramp. */
export const telegram: Builder = (casing) => {
  const still = new Shape()
    .box(0.8, 0.14, 0.6, casing, { at: [0, Y + 0.07, 0] })
    .box(0.84, 0.06, 0.3, 'slate', { at: [0.02, Y + 0.34, 0], turn: [0, 0, 0.42] }, 0.02)
    .slab(0.06, 0.42, 0.24, 'steel', { at: [0.24, Y + 0.3, 0], finish: 'metal' })
    .slab(0.06, 0.18, 0.24, 'steel', { at: [-0.2, Y + 0.16, 0], finish: 'metal' })
    .cyl(0.02, 0.02, 0.5, 'steel', { at: [-0.3, Y + 0.38, -0.24], finish: 'metal' }, 10)
    .ball(0.05, 'brass', { at: [-0.3, Y + 0.64, -0.24] });
  const plane = new Shape()
    .cone(0.24, 0.62, 'paper', { turn: [0, 0, -Math.PI / 2], scale: [1, 1, 1] }, 3)
    .slab(0.44, 0.012, 0.42, 'cream', { at: [-0.08, 0.06, 0] })
    .slab(0.46, 0.1, 0.02, 'sand', { at: [-0.08, -0.04, 0] }).build();
  plane.scale.set(1, 0.6, 1);
  return {
    still, parts: [plane],
    pose: (p) => {
      const go = swing(1 - p.pop);
      plane.position.set(0.02 + go * 0.22, Y + 0.56 + go * 0.2 + (p.reduced ? 0 : Math.sin(p.t * 1.3) * 0.012), 0);
      plane.rotation.z = 0.42;
    },
  };
};

/** A sign-up stand: a slanted form, and a stylus that fills it in. */
export const form: Builder = (casing) => {
  const still = new Shape()
    .box(0.5, 0.1, 0.5, casing, { at: [0, Y + 0.05, 0] })
    .slab(0.1, 0.5, 0.1, 'steel', { at: [0, Y + 0.3, -0.08], finish: 'metal' })
    .box(0.78, 0.9, 0.07, 'plum', { at: [0, Y + 0.66, 0], turn: [-0.5, 0, 0] }, 0.04)
    .box(0.64, 0.74, 0.02, 'paper', { at: [0, Y + 0.67, 0.045], turn: [-0.5, 0, 0] }, 0.01)
    .box(0.24, 0.08, 0.08, 'metal', { at: [0, Y + 1.0, -0.16], turn: [-0.5, 0, 0], finish: 'metal' }, 0.02);
  for (let i = 0; i < 4; i++) {
    const v = 0.2 - i * 0.15;
    still.slab(0.07, 0.07, 0.01, 'plum', { at: [-0.22, Y + 0.69 + v * 0.88, 0.062 - v * 0.48], turn: [-0.5, 0, 0] });
    still.slab(0.32 - (i % 2) * 0.08, 0.03, 0.01, 'sand', { at: [0.05, Y + 0.69 + v * 0.88, 0.062 - v * 0.48], turn: [-0.5, 0, 0] });
  }
  const pen = new Shape().cyl(0.025, 0.025, 0.3, 'brass', { at: [0, 0.16, 0] }, 10).cone(0.025, 0.06, 'soot', { at: [0, -0.02, 0], turn: [Math.PI, 0, 0] }, 10).build();
  return {
    still, parts: [pen],
    pose: (p) => {
      const line = p.pop > 0 ? 1 - p.pop : 0;
      pen.position.set(-0.08 + line * 0.3, Y + 0.66, 0.14);
      pen.rotation.set(0.5, 0, -0.5);
    },
  };
};
