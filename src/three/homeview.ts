import { Group } from 'three';
import type { View } from '../core/views';
import { LEAVE_TICKS } from '../scenes/flow/front';
import type { Front } from '../scenes/flow/front';
import { City3D } from './city3d';
import { CORE_Y, Engine3D } from './engine3d';
import { Logo3D } from './logo3d';
import { HOME_SHOT } from './shots';
import { Streams3D } from './streams3d';

/** The bottom-left corner of the title, in world units. The HUD hangs the menu under it. */
export const LOGO_AT = { x: -9.3, y: 5.75, z: 0.6 } as const;
const ENGINE_X = 4.7;
/**
 * The launch flies the core to a point on the camera's axis just in front of the lens, so
 * it swings to the centre of the screen as it fills it. The camera distance is the one a
 * wide screen gets; on a narrow one the core simply ends a little smaller.
 */
const CAM_DIST = 17;
const [DX, DY, DZ] = HOME_SHOT.dir;
const DN = Math.hypot(DX, DY, DZ);
const NEAR = 0.85;
const TO_CAM = [
  HOME_SHOT.target[0] + (DX / DN) * CAM_DIST * NEAR - ENGINE_X,
  HOME_SHOT.target[1] + (DY / DN) * CAM_DIST * NEAR - CORE_Y,
  HOME_SHOT.target[2] + (DZ / DN) * CAM_DIST * NEAR,
] as const;

/**
 * The title screen: the machine room. A 3D title, the automation core with the apps
 * feeding it, and the city it serves. Every motion is a function of the front's ticks, so
 * the boot sequence plays the same each time; the pointer only tilts the rig.
 */
export class HomeView3D implements View<Front> {
  readonly group = new Group();
  private readonly rig = new Group();
  private readonly logo = new Logo3D();
  private readonly engine = new Engine3D();
  private readonly streams = new Streams3D();
  private readonly city = new City3D();
  private lx = 0;
  private ly = 0;

  constructor() {
    this.logo.group.position.set(LOGO_AT.x, LOGO_AT.y, LOGO_AT.z);
    this.engine.group.position.x = ENGINE_X;
    this.engine.group.add(this.streams.group);
    this.rig.add(this.logo.group, this.engine.group);
    this.group.add(this.city.group, this.rig);
  }

  show(): void {
    this.group.visible = true;
  }

  sync(f: Front, alpha: number, reduced: boolean): void {
    const t = f.tick + alpha;
    const energy = f.prevEnergy + (f.energy - f.prevEnergy) * alpha;
    this.lx += (f.look.x - this.lx) * 0.06;
    this.ly += (f.look.y - this.ly) * 0.06;
    const tilt = reduced ? 0 : 1;
    this.rig.rotation.set(this.ly * 0.035 * tilt, this.lx * 0.07 * tilt, 0);
    // The launch: the rig rushes at the camera and centres the core, the title lifts away.
    const k = f.leave > 0 ? Math.min(1, 1 - (f.leave - alpha) / LEAVE_TICKS) : 0;
    const e = k * k * k;
    this.rig.position.set(TO_CAM[0] * e, TO_CAM[1] * e, TO_CAM[2] * e);
    this.logo.group.position.y = LOGO_AT.y + e * 6;
    this.logo.sync(t, energy, reduced);
    this.engine.sync(t, energy, reduced);
    this.streams.sync(t, energy, reduced);
    this.city.sync(t, energy, reduced);
  }

  dispose(): void {
    this.group.clear();
  }
}
