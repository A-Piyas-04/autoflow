import { Shape } from '../shape';
import { PLINTH, ease, swing } from './pose';
import type { Builder } from './pose';

const Y = PLINTH;
const SHOWN = 20;

/** An open rack. The parcels on it are the real queue, one for one up to twenty. */
export const buffer: Builder = (casing) => {
  const still = new Shape().box(1.12, 0.12, 0.86, casing, { at: [0, Y + 0.06, 0] });
  for (const x of [-0.5, 0.5]) for (const z of [-0.36, 0.36]) still.slab(0.05, 0.98, 0.05, 'steel', { at: [x, Y + 0.6, z], finish: 'metal' });
  for (const y of [0.42, 0.72]) still.box(1.04, 0.03, 0.76, 'metal', { at: [0, Y + y, 0], finish: 'metal' }, 0.01);
  still.box(1.1, 0.05, 0.82, casing, { at: [0, Y + 1.08, 0] }, 0.02);
  const parcels = Array.from({ length: SHOWN }, (_, i) => {
    const shelf = Math.floor(i / 7);
    const k = i % 7;
    const g = new Shape().box(0.2, 0.15, 0.22, i % 3 === 0 ? 'cream' : i % 3 === 1 ? 'sand' : 'paper', {}, 0.03).build();
    g.position.set(-0.36 + (k % 4) * 0.24, Y + 0.21 + shelf * 0.305, k < 4 ? 0.2 : -0.12);
    return g;
  });
  const gauge = new Shape().slab(0.05, 1, 0.02, 'accent', { at: [0, 0.5, 0], finish: 'glow' }).build();
  gauge.position.set(0.5, Y + 0.12, 0.4);
  return {
    still, parts: [...parcels, gauge],
    pose: (p) => {
      parcels.forEach((g, i) => { g.visible = i < p.load; });
      gauge.scale.y = Math.max(0.01, 0.95 * Math.min(1, p.load / Math.max(1, p.cap)));
    },
  };
};

/** Two tokens go in, one comes out. */
export const dedup: Builder = (casing) => {
  const still = new Shape()
    .box(0.9, 0.2, 0.76, casing, { at: [0, Y + 0.1, 0] })
    .box(0.16, 0.5, 0.62, 'slate', { at: [-0.06, Y + 0.44, 0] }, 0.07)
    .cone(0.31, 0.3, 'slate', { at: [-0.06, Y + 0.76, 0], scale: [0.26, 1, 1] }, 24)
    .ring(0.17, 0.03, 'brass', { at: [0.04, Y + 0.5, 0], turn: [0, Math.PI / 2, 0], finish: 'metal' }).slab(0.02, 0.04, 0.2, 'brass', { at: [0.045, Y + 0.5, 0], turn: [0.8, 0, 0], finish: 'metal' });
  const token = (): ReturnType<Shape['build']> => new Shape().cyl(0.13, 0.13, 0.06, 'paper', { turn: [Math.PI / 2, 0, 0] }).build();
  const a = token();
  const b = token();
  return {
    still, parts: [a, b],
    pose: (p) => {
      const twin = p.exit > 0 && p.pop > 0;
      const join = twin ? ease(1 - p.pop) : 1;
      a.position.set(0.32, Y + 0.36, 0.05);
      b.position.set(0.32 + (1 - join) * 0.05, Y + 0.36 + (1 - join) * 0.34, 0.05);
      b.visible = twin;
      a.rotation.y = b.rotation.y = 0.6;
    },
  };
};

/** A holding loop with a clock hand: a ball circles until it is time to try again. */
export const retry: Builder = (casing) => {
  const still = new Shape()
    .box(0.94, 0.2, 0.8, casing, { at: [0, Y + 0.1, 0] })
    .ring(0.4, 0.045, 'metal', { at: [0, Y + 0.68, 0], turn: [0, 0.5, 0], finish: 'metal' })
    .cyl(0.27, 0.27, 0.05, 'paper', { at: [0, Y + 0.68, 0], turn: [Math.PI / 2, 0, -0.5] })
    .slab(0.08, 0.16, 0.08, 'steel', { at: [0, Y + 0.24, 0], finish: 'metal' })
    .cone(0.1, 0.16, 'brass', { at: [-0.35, Y + 0.7, 0.19], turn: [0.2, 0, 0.1], finish: 'metal' });
  const hand = new Shape().slab(0.03, 0.2, 0.02, 'soot', { at: [0, 0.09, 0] }).ball(0.03, 'clay').build();
  const ball = new Shape().ball(0.09, 'amber').build();
  hand.position.set(0.02, Y + 0.68, 0.045);
  let turn = 0;
  return {
    still, parts: [hand, ball],
    pose: (p) => {
      if (p.work >= 0 && !p.reduced) turn += 0.06;
      hand.rotation.set(0, 0.5, p.work >= 0 ? -p.work * Math.PI * 2 : 0);
      ball.visible = p.work >= 0;
      ball.position.set(Math.cos(turn) * 0.4 * Math.cos(0.5), Y + 0.68 + Math.sin(turn) * 0.4, -Math.cos(turn) * 0.4 * Math.sin(0.5));
    },
  };
};

/** A card drum that turns to the right conversation. */
export const memory: Builder = (casing) => {
  const still = new Shape()
    .box(0.96, 0.2, 0.82, casing, { at: [0, Y + 0.1, 0] })
    .box(0.1, 0.62, 0.3, casing, { at: [-0.4, Y + 0.48, 0] }, 0.04).box(0.1, 0.62, 0.3, casing, { at: [0.4, Y + 0.48, 0] }, 0.04)
    .cyl(0.05, 0.05, 0.94, 'brass', { at: [0, Y + 0.62, 0], turn: [0, 0, Math.PI / 2], finish: 'metal' });
  const drumShape = new Shape().cyl(0.16, 0.16, 0.64, 'plum', { turn: [0, 0, Math.PI / 2] });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    drumShape.slab(0.56, 0.2, 0.012, i % 4 === 0 ? 'brass' : 'paper', { at: [0, Math.cos(a) * 0.24, Math.sin(a) * 0.24], turn: [a, 0, 0] });
  }
  const drum = drumShape.build();
  drum.position.y = Y + 0.62;
  let a = 0;
  return {
    still, parts: [drum],
    pose: (p) => {
      if (!p.reduced) a += p.work >= 0 ? 0.12 : swing(1 - p.pop) * 0.03;
      drum.rotation.x = a;
    },
  };
};
