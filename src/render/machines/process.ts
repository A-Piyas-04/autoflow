import { Shape } from '../shape';
import { PLINTH, ease, swing } from './pose';
import type { Builder } from './pose';

const Y = PLINTH;

/** A scanner: the bar passes over a letter and a brass address tag comes up. */
export const extract: Builder = (casing) => {
  const still = new Shape()
    .box(1.06, 0.26, 0.86, casing, { at: [0, Y + 0.13, 0] })
    .box(0.8, 0.03, 0.56, 'soot', { at: [0, Y + 0.27, 0] }, 0.01)
    .envelope(0.46, 'paper', { at: [0, Y + 0.31, 0], turn: [-Math.PI / 2, 0, 0] })
    .slab(0.98, 0.04, 0.05, 'steel', { at: [0, Y + 0.3, -0.36], finish: 'metal' })
    .slab(0.98, 0.04, 0.05, 'steel', { at: [0, Y + 0.3, 0.36], finish: 'metal' });
  const bar = new Shape()
    .box(0.12, 0.42, 0.08, 'metal', { at: [0, 0.2, -0.36], finish: 'metal' }, 0.02).box(0.12, 0.42, 0.08, 'metal', { at: [0, 0.2, 0.36], finish: 'metal' }, 0.02)
    .box(0.18, 0.12, 0.84, casing, { at: [0, 0.42, 0] }, 0.03).slab(0.05, 0.012, 0.6, 'accent', { at: [0, 0.35, 0], finish: 'glow' }).build();
  const tag = new Shape().ring(0.11, 0.026, 'brass', { finish: 'metal' }).ball(0.05, 'brass', { finish: 'metal' }).build();
  return {
    still, parts: [bar, tag],
    pose: (p) => {
      bar.position.set(p.work >= 0 ? -0.34 + ease(p.work) * 0.68 : -0.34, Y + 0.28, 0);
      const up = swing(1 - p.pop);
      tag.visible = up > 0.02;
      tag.position.set(0, Y + 0.45 + up * 0.35, 0);
      tag.rotation.y = Math.PI / 4;
      tag.scale.setScalar(0.4 + up * 0.8);
    },
  };
};

/** A thinking core under a dome, with a pointer that turns toward its verdict. */
export const classify: Builder = (casing) => {
  const still = new Shape()
    .cyl(0.56, 0.62, 0.3, casing, { at: [0, Y + 0.15, 0] }, 36)
    .cyl(0.47, 0.5, 0.1, 'steel', { at: [0, Y + 0.35, 0], finish: 'metal' }, 36)
    .cyl(0.3, 0.34, 0.08, 'soot', { at: [0, Y + 0.42, 0] }, 28)
    .ring(0.44, 0.03, 'metal', { at: [0, Y + 0.78, 0], turn: [0, Math.PI / 4, 0], finish: 'metal' }, Math.PI)
    .ring(0.44, 0.03, 'metal', { at: [0, Y + 0.78, 0], turn: [0, -Math.PI / 4, 0], finish: 'metal' }, Math.PI)
    .cyl(0.02, 0.02, 0.4, 'metal', { at: [-0.31, Y + 0.6, -0.31], finish: 'metal' }, 8).cyl(0.02, 0.02, 0.4, 'metal', { at: [0.31, Y + 0.6, 0.31], finish: 'metal' }, 8)
    .cyl(0.02, 0.02, 0.4, 'metal', { at: [-0.31, Y + 0.6, 0.31], finish: 'metal' }, 8).cyl(0.02, 0.02, 0.4, 'metal', { at: [0.31, Y + 0.6, -0.31], finish: 'metal' }, 8);
  const core = new Shape().gem(0.24, 'plum').gem(0.15, 'cream', { turn: [0, 0.8, 0.4], scale: 1.05 }).build();
  const gate = new Shape().box(0.3, 0.07, 0.1, 'brass', { at: [0.42, 0, 0], finish: 'metal' }, 0.02).cone(0.08, 0.14, 'brass', { at: [0.62, 0, 0], turn: [0, 0, -Math.PI / 2], finish: 'metal' }).build();
  let angle = 0;
  return {
    still, parts: [core, gate],
    pose: (p) => {
      if (p.work >= 0 && !p.reduced) angle += 0.045;
      core.position.y = Y + 0.8 + (p.reduced ? 0 : Math.sin(p.t * 1.4) * 0.02);
      core.rotation.set(0, angle + (p.reduced ? 0.6 : p.t * 0.25), 0);
      core.scale.setScalar(p.work >= 0 ? 1.12 : 1);
      gate.position.y = Y + 0.36;
      gate.rotation.y += (-p.exit * 0.75 - gate.rotation.y) * (p.reduced ? 1 : 0.2);
    },
  };
};

/** A sieve: a comb drops for a match and lifts to let the rest through. */
export const filter: Builder = (casing) => {
  const still = new Shape()
    .box(1.0, 0.2, 0.8, casing, { at: [0, Y + 0.1, 0] })
    .box(0.14, 0.78, 0.14, casing, { at: [0, Y + 0.55, -0.36] }, 0.03).box(0.14, 0.78, 0.14, casing, { at: [0, Y + 0.55, 0.36] }, 0.03)
    .box(0.2, 0.14, 0.9, 'moss', { at: [0, Y + 0.95, 0] }, 0.04)
    .lathe('hopper', [[0.12, 0], [0.34, 0.24], [0.36, 0.24], [0.14, -0.02]], 'steel', { at: [-0.3, Y + 0.34, 0], finish: 'metal' });
  const comb = new Shape().box(0.07, 0.08, 0.58, 'metal', { at: [0, 0.3, 0], finish: 'metal' }, 0.02);
  for (let i = -3; i <= 3; i++) comb.cyl(0.018, 0.018, 0.36, 'metal', { at: [0, 0.12, i * 0.085], finish: 'metal' }, 8);
  const gate = comb.build();
  return {
    still, parts: [gate],
    pose: (p) => {
      const want = p.work >= 0 || p.pop > 0.2 ? (p.exit < 0 ? 0 : 0.3) : 0.12;
      gate.position.y += (Y + 0.22 + want - gate.position.y) * (p.reduced ? 1 : 0.3);
    },
  };
};

/** A barrier with a striped arm. It only lifts for people who are not on the list. */
export const blacklist: Builder = (casing) => {
  const still = new Shape()
    .box(0.9, 0.14, 0.7, casing, { at: [0, Y + 0.07, 0] })
    .box(0.24, 0.66, 0.26, 'clay', { at: [0, Y + 0.42, -0.28] }, 0.05)
    .box(0.12, 0.44, 0.14, 'steel', { at: [0, Y + 0.32, 0.36], finish: 'metal' }, 0.03)
    .box(0.02, 0.26, 0.2, 'paper', { at: [0.13, Y + 0.5, -0.28] }, 0.01)
    .slab(0.012, 0.02, 0.13, 'soot', { at: [0.142, Y + 0.56, -0.28] }).slab(0.012, 0.02, 0.13, 'soot', { at: [0.142, Y + 0.5, -0.28] }).slab(0.012, 0.02, 0.09, 'soot', { at: [0.142, Y + 0.44, -0.3] });
  const armShape = new Shape().ball(0.08, 'brass', { finish: 'metal' });
  for (let i = 0; i < 5; i++) armShape.box(0.07, 0.07, 0.15, i % 2 ? 'cream' : 'clay', { at: [0, 0, 0.1 + i * 0.14] }, 0.02);
  const arm = armShape.build();
  arm.position.set(0, Y + 0.6, -0.26);
  return {
    still, parts: [arm],
    pose: (p) => {
      const open = p.pop > 0 && p.exit < 0 ? swing(1 - p.pop) : 0;
      arm.rotation.x = -open * 1.1;
    },
  };
};

/** A desk with a lamp and a very patient reviewer. */
export const review: Builder = (casing) => {
  const still = new Shape()
    .box(1.0, 0.08, 0.6, 'wood', { at: [0.02, Y + 0.44, 0.16] }, 0.03)
    .box(0.08, 0.42, 0.5, 'woodDark', { at: [-0.4, Y + 0.21, 0.16] }, 0.02).box(0.08, 0.42, 0.5, 'woodDark', { at: [0.44, Y + 0.21, 0.16] }, 0.02)
    .box(0.3, 0.02, 0.22, 'paper', { at: [0.02, Y + 0.49, 0.2] }, 0.01)
    .box(0.18, 0.1, 0.24, 'steel', { at: [-0.34, Y + 0.53, 0.14] }, 0.02)
    .cyl(0.02, 0.02, 0.4, 'steel', { at: [0.42, Y + 0.68, 0.04], finish: 'metal' }, 8).cone(0.12, 0.14, 'brass', { at: [0.34, Y + 0.9, 0.08], finish: 'metal' })
    .cyl(0.17, 0.2, 0.4, casing, { at: [0.02, Y + 0.44, -0.3] }).ball(0.17, casing, { at: [0.02, Y + 0.64, -0.3], scale: [1, 0.7, 1] });
  const head = new Shape().ball(0.16, 'cream').ball(0.165, 'woodDark', { at: [0, 0.03, -0.025], scale: [1, 0.85, 0.95] }).ball(0.02, 'soot', { at: [-0.055, 0, 0.155] }).ball(0.02, 'soot', { at: [0.055, 0, 0.155] }).build();
  const stamp = new Shape().box(0.12, 0.07, 0.1, 'clay', {}, 0.02).cyl(0.03, 0.03, 0.12, 'wood', { at: [0, 0.09, 0] }, 10).ball(0.045, 'wood', { at: [0, 0.16, 0] }).build();
  return {
    still, parts: [head, stamp],
    pose: (p) => {
      head.position.set(0.02, Y + 0.88, -0.28);
      head.rotation.set(p.work >= 0 ? 0.35 : 0.05, p.work >= 0 && !p.reduced ? Math.sin(p.t * 2.2) * 0.14 : 0, 0);
      const down = p.pop > 0 ? swing(1 - p.pop) : 0;
      stamp.position.set(0.24 - down * 0.18, Y + 0.54 + (down > 0 ? 0.12 * (1 - down) : 0), 0.22);
    },
  };
};
