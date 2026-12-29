import { CylinderGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import type { Material } from 'three';
import { P } from '../../art/palette';
import type { Token } from '../../art/palette';
import { def } from '../../content/machines';
import { DIRS, FOOT, inputSpot, outputSpot } from '../../core/layout';
import type { Machine, MachineType, PortId } from '../../core/types';
import { isSource } from '../../content/machines';
import { Shape } from '../shape';
import * as action from './action';
import type { Builder, Pose } from './pose';
import * as process from './process';
import * as reliability from './reliability';
import * as route from './route';
import * as sources from './sources';

const BUILDERS: Record<MachineType, Builder> = {
  gmail: sources.gmail, whatsapp: sources.whatsapp, telegram: sources.telegram, form: sources.form,
  extract: process.extract, classify: process.classify, filter: process.filter, blacklist: process.blacklist, review: process.review,
  check: route.check, balance: route.balance, priority: route.priority, limiter: route.limiter,
  email: action.email, crm: action.crm, alert: action.alert, reply: action.reply,
  buffer: reliability.buffer, dedup: reliability.dedup, retry: reliability.retry, memory: reliability.memory,
};

export const PORT_TOKEN: Record<PortId, Token> = {
  out: 'accent', yes: 'success', ok: 'success', clear: 'success', lead: 'success', first: 'success', a: 'accent', b: 'accent', c: 'accent',
  no: 'error', failed: 'error', dead: 'error', match: 'amber', blocked: 'steel', spam: 'steel', again: 'steel', maybe: 'amber', unsure: 'amber', support: 'info',
};

export type Lamp = 'idle' | 'busy' | 'full' | 'bad';
const LAMP_TOKEN: Record<Lamp, Token> = { idle: 'steel', busy: 'accent', full: 'amber', bad: 'error' };
const lamps = new Map<Lamp, Material>();
function lampMaterial(l: Lamp): Material {
  const hit = lamps.get(l);
  if (hit) return hit;
  const m = new MeshBasicMaterial({ color: P[LAMP_TOKEN[l]] });
  lamps.set(l, m);
  return m;
}
const LAMP_SHAPE = new CylinderGeometry(0.05, 0.05, 0.05, 16);

/** The plinth every machine stands on, with its sockets, exit arrows and tier studs. */
function plinth(m: Pick<Machine, 'type' | 'rot' | 'tier'>, casing: Token): Shape {
  const s = new Shape().box(FOOT - 0.04, 0.16, FOOT - 0.04, 'iron', { at: [0, 0.08, 0] }, 0.06).box(FOOT - 0.16, 0.03, FOOT - 0.16, 'steel', { at: [0, 0.155, 0] }, 0.012);
  const full: Machine = { id: 0, x: 0, y: 0, cfg: {}, fixed: false, base: 0, ...m };
  for (const port of def(m.type).ports) {
    const { at, dir } = outputSpot(full, port);
    const [dx, dz] = DIRS[dir];
    s.box(dx ? 0.12 : 0.17, 0.13, dx ? 0.17 : 0.12, PORT_TOKEN[port], { at: [at.fx, 0.1, at.fz] }, 0.03);
    s.cone(0.07, 0.12, PORT_TOKEN[port], { at: [at.fx + dx * 0.1, 0.1, at.fz + dz * 0.1], turn: [dz * (Math.PI / 2), 0, -dx * (Math.PI / 2)] }, 12);
  }
  if (!isSource(m.type)) {
    const { at, dir } = inputSpot(full);
    s.ring(0.09, 0.035, 'cream', { at: [at.fx, 0.1, at.fz], turn: [0, DIRS[dir][0] ? Math.PI / 2 : 0, 0] });
  }
  for (let i = 0; i < m.tier; i++) s.box(0.1, 0.05, 0.05, m.tier > 1 ? 'brass' : casing, { at: [0.06 + i * 0.15, 0.17, FOOT / 2 - 0.09], finish: m.tier > 1 ? 'metal' : 'matte' }, 0.015);
  return s;
}

export type MachineModel = { group: Group; body: Group; pose(p: Pose): void; lamp(l: Lamp): void };

/** A ready-to-place machine: plinth and ports turn with it, the machine itself stays readable. */
export function buildMachine(m: Pick<Machine, 'type' | 'rot' | 'tier'>, casing: Token = 'stone'): MachineModel {
  const group = new Group();
  const body = new Group();
  const built = BUILDERS[m.type](casing);
  const still = built.still.build();
  body.add(still, ...built.parts);
  const scale = 1 + (m.tier - 1) * 0.05;
  body.scale.set(scale, scale, scale);
  const light = new Mesh(LAMP_SHAPE, lampMaterial('idle'));
  light.position.set(FOOT / 2 - 0.13, 0.18, FOOT / 2 - 0.13);
  group.add(plinth(m, casing).build(), body, light);
  built.pose({ t: 0, work: -1, load: 0, cap: 1, pop: 0, bad: 0, exit: 0, reduced: true });
  return { group, body, pose: built.pose, lamp: (l) => { light.material = lampMaterial(l); } };
}

/** Frees the merged geometry of a model that has left the floor. Materials are shared. */
export function disposeModel(group: Group): void {
  group.traverse((o) => {
    if (o instanceof Mesh && o.geometry !== LAMP_SHAPE) o.geometry.dispose();
  });
}
