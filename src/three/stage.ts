import {
  ACESFilmicToneMapping, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshPhysicalMaterial, PCFSoftShadowMap, PMREMGenerator, PerspectiveCamera, Plane,
  Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LAYOUT, P } from '../art/palette';
import { col } from './colors';
import { plane, rbox } from './geom';
import { solid } from './kit';
import { checkerTexture, skyTexture } from './textures';

const GROUND = new Plane(new Vector3(0, 1, 0), 0);
const FLOOR_Y = LAYOUT.floorY;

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

/** The studio: one renderer, one camera, one lit room that every mode is staged inside. */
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
    this.renderer.setClearColor(col(P.sky), 1);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;

    this.scene.background = skyTexture(P.sky, P.wall);
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;

    this.scene.add(this.world);
    this.lights();
    this.room();
    this.camera.position.set(0, 9, 10);
    this.camera.lookAt(this.target);
  }

  private lights(): void {
    this.scene.add(new HemisphereLight(col(P.sky), col(P.floor), 1.0));
    const key = new DirectionalLight(col(P.white), 2.6);
    key.position.set(5.5, 12, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1536, 1536);
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    key.shadow.camera.far = 34;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.022;
    key.shadow.radius = 2.5;
    this.scene.add(key);
    const fill = new DirectionalLight(col(P.sky), 0.75);
    fill.position.set(-7, 5, -3);
    this.scene.add(fill);
    const rim = new DirectionalLight(col(P.wall), 0.85);
    rim.position.set(0, 3, -9);
    this.scene.add(rim);
  }

  /** Checkerboard floor, skirting and a soft wall: the set is the same in every mode. */
  private room(): void {
    const floor = new Mesh(plane(90, 90), new MeshPhysicalMaterial({
      map: checkerTexture(P.floorAlt, P.floor, 45), roughness: 0.5, clearcoat: 0.35, envMapIntensity: 0.45,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;

    const wall = new Mesh(plane(90, 40), new MeshPhysicalMaterial({
      color: col(P.wall), roughness: 0.92, clearcoat: 0.04, envMapIntensity: 0.35,
    }));
    wall.position.set(0, 18.2, -17);
    wall.receiveShadow = true;

    const skirt = solid(rbox(90, 0.9, 0.5, 0.1), mat0(P.cream), 0, FLOOR_Y + 0.45, -16.8);
    const dado = solid(rbox(90, 0.3, 0.7, 0.08), mat0(P.wallLow), 0, FLOOR_Y + 4.2, -16.8);
    this.scene.add(floor, wall, skirt, dado);
  }

  /** Point the camera at a mode's set and fit that set inside the viewport. */
  setShot(shot: Shot): void {
    this.shot = shot;
    this.dir.set(shot.dir[0], shot.dir[1], shot.dir[2]).normalize();
    this.target.set(shot.target[0], shot.target[1], shot.target[2]);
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

/** The room's own surfaces are the one place a plain matte material is built inline. */
function mat0(hex: string): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({ color: col(hex), roughness: 0.8, clearcoat: 0.05, envMapIntensity: 0.4 });
}
