import { LAYOUT } from '../art/palette';
import type { Intent, Scene, SceneCtx } from '../core/scene';
import type { HubView } from '../core/views';
import { newHudModel } from '../ui/hud';
import type { HudModel } from '../ui/hud';

/** Static, non-navigable. Click a shop, the mode starts. No walking, no camera. */
export class HubScene implements Scene {
  tickMs = 250;
  readonly pickY = LAYOUT.floorY;
  private t = 0;
  private hover = -1;
  private readonly model = newHudModel();
  private readonly view3: { save: SceneCtx['save']; t: number; hover: number };

  constructor(
    private readonly app: SceneCtx,
    private readonly view: HubView,
    private readonly spotAt: (wx: number, wz: number) => number,
    private readonly enterMode: (index: number) => void,
  ) {
    this.view3 = { save: app.save, t: 0, hover: -1 };
  }

  enter(): void {
    this.t = 0;
    this.view.show();
  }
  exit(): void {}

  update(): void {
    this.t += this.tickMs / 1000;
  }

  render(alpha: number): void {
    this.view3.t = this.t + (alpha * this.tickMs) / 1000;
    this.view3.hover = this.hover;
    this.view.sync(this.view3, alpha, this.app.reducedMotion());
  }

  hud(): HudModel {
    const m = this.model;
    m.showStats = false;
    m.tray = null;
    m.over.show = false;
    m.ticket = null;
    m.timer = -1;
    m.hint = '';
    m.cornerLeft = '';
    m.cornerRight = '';
    m.banner.left = 0;
    m.tip.left = 0;
    return m;
  }

  onInput(i: Intent): void {
    if (i.t === 'RESTART') {
      this.enterMode(0);
      return;
    }
    if (i.t === 'POINTER_MOVE') {
      this.hover = this.spotAt(i.x, i.y);
      return;
    }
    if (i.t !== 'POINTER_DOWN') return;
    const hit = this.spotAt(i.x, i.y);
    if (hit >= 0) this.enterMode(hit);
  }
}
