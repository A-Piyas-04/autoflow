import {
  ACESFilmicToneMapping, DirectionalLight, Fog, Group, HemisphereLight, PCFSoftShadowMap, PMREMGenerator,
  PerspectiveCamera, Plane, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { P } from '../art/palette';
import { col } from './colors';
import { backdrop } from './textures';

const GROUND = new Plane(new Vector3(0, 1, 0), 0);

/**
 * Where a mode is filmed from. `halfW`/`halfH` are the world-space half-extents that must
 * stay on screen; the stage works the distance out from them, so nothing is ever cropped
 * on a wide monitor or a phone. `ty` is also the height the frame is centred on.
 */
export type Shot = {
  readonly dir: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly halfW: number;
  readonly halfH: number;
  /** Fog near and far. Defaults to the board's tight fog. */
  readonly fog?: readonly [number, number];
};

export const FOV = 36;
/** Margin kept around a shot: the heads-up display sits in it. */
const PAD_H = 1.16;
const PAD_W = 1.1;

/**
 * How far back the camera must stand for a shot to fit. Whichever of width or height is
 * tighter at this aspect decides it. Pure, and shared with the test that proves no set
 * is ever cropped.
 */
export function shotDistance(shot: Shot, aspect: number, fov = FOV): number {
  const half = Math.tan((fov * Math.PI) / 360);
  return Math.max((shot.halfH * PAD_H) / half, (shot.halfW * PAD_W) / (half * aspect));
}

/** One renderer, one camera, one lit night-time console the workflow is built on. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 16 / 9, 0.2, 140);
  readonly world = new Group();
  private readonly renderer: WebGLRenderer;
  private readonly ray = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly target = new Vector3(0, 0, 0);
  private readonly dir = new Vector3(0, 0.9, 1).normalize();
  private readonly scratch = new Vector3();
  private readonly rect = { left: 0, top: 0, width: 1, height: 1 };
  private shot: Shot | null = null;
  private aspect = 16 / 9;
  private dprWanted = 1.5;
  private dprNow = 1.5;
  private slow = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(col(P.bg), 1);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;

    this.scene.background = backdrop();
    this.scene.fog = new Fog(col(P.bg), 16, 38);
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;

    this.scene.add(this.world);
    this.lights();
    this.camera.position.set(0, 9, 10);
    this.camera.lookAt(this.target);
  }

  /** A cool key that casts the shadows, and two coloured rims that catch the glass edges. */
  private lights(): void {
    this.scene.add(new HemisphereLight(col(P.bgHigh), col(P.void), 1.2));
    const key = new DirectionalLight(col(P.white), 1.6);
    key.position.set(4, 12, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1536, 1536);
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    key.shadow.camera.far = 34;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.022;
    key.shadow.radius = 3;
    this.scene.add(key);
    const cyanRim = new DirectionalLight(col(P.cyan), 0.9);
    cyanRim.position.set(-8, 4, -6);
    const pinkRim = new DirectionalLight(col(P.pink), 0.6);
    pinkRim.position.set(9, 3, -4);
    this.scene.add(cyanRim, pinkRim);
  }

  /** Point the camera at a mode's set and fit that set inside the viewport. */
  setShot(shot: Shot): void {
    this.shot = shot;
    this.dir.set(shot.dir[0], shot.dir[1], shot.dir[2]).normalize();
    this.target.set(shot.target[0], shot.target[1], shot.target[2]);
    const fog = this.scene.fog;
    if (fog instanceof Fog) [fog.near, fog.far] = shot.fog ?? [16, 38];
    this.fit();
  }

  /** Distance is solved, not guessed. See `shotDistance`. */
  private fit(): void {
    const s = this.shot;
    if (!s) return;
    const dist = shotDistance(s, this.aspect, this.camera.fov);
    this.camera.position.copy(this.target).addScaledVector(this.dir, dist);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
  }

  setView(group: Group | null): void {
    this.world.clear();
    if (group) this.world.add(group);
  }

  resize(w: number, h: number, dpr: number): void {
    this.dprWanted = Math.min(1.75, dpr);
    this.dprNow = Math.min(this.dprNow, this.dprWanted);
    this.renderer.setPixelRatio(this.dprNow);
    this.renderer.setSize(w, h, false);
    this.aspect = w / Math.max(1, h);
    this.camera.aspect = this.aspect;
    const r = this.canvas.getBoundingClientRect();
    this.rect.left = r.left;
    this.rect.top = r.top;
    this.rect.width = r.width || w;
    this.rect.height = r.height || h;
    this.fit();
  }

  /**
   * Adaptive resolution. A sustained drop below 50 fps halves the shortfall out of the
   * pixel count rather than dropping frames; recovery is slower than the fall, so the
   * renderer never oscillates between two resolutions.
   */
  quality(fps: number): void {
    if (fps <= 0) return;
    if (fps < 50 && this.dprNow > 0.85) this.slow++;
    else if (fps > 58 && this.dprNow < this.dprWanted) this.slow--;
    else this.slow = 0;
    if (this.slow >= 6) {
      this.dprNow = Math.max(0.85, this.dprNow - 0.25);
      this.slow = 0;
      this.renderer.setPixelRatio(this.dprNow);
    } else if (this.slow <= -24) {
      this.dprNow = Math.min(this.dprWanted, this.dprNow + 0.25);
      this.slow = 0;
      this.renderer.setPixelRatio(this.dprNow);
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  /** Where a screen point lands on a horizontal plane, in world units. */
  groundPoint(x: number, y: number, height = 0, out = new Vector3()): Vector3 | null {
    const r = this.rect;
    if (r.width === 0 || r.height === 0) return null;
    this.ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    GROUND.constant = -height;
    return this.ray.ray.intersectPlane(GROUND, out);
  }

  /** World point -> CSS pixels, for pinning HUD elements onto objects. */
  project(v: Vector3, out: { x: number; y: number }): { x: number; y: number } {
    this.scratch.copy(v).project(this.camera);
    out.x = ((this.scratch.x + 1) / 2) * this.rect.width;
    out.y = ((1 - this.scratch.y) / 2) * this.rect.height;
    return out;
  }

  dispose(): void {
    this.renderer.dispose();
  }
}

