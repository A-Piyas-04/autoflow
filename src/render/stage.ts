import {
  ACESFilmicToneMapping, AmbientLight, Color, DirectionalLight, Group, HemisphereLight, OrthographicCamera, PCFShadowMap, PMREMGenerator, Plane, Raycaster,
  Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { P } from '../art/palette';

export type Rect = { x: number; y: number; w: number; h: number };
/** The part of the world a view must show: half-extents on the floor, and its height. */
export type Extent = { hx: number; hz: number; top: number };

const PITCH = (35 * Math.PI) / 180;
const PLANE = new Plane(new Vector3(0, 1, 0), 0);
const DISTANCE = 60;
export const ZOOM = { min: 0.75, max: 3.2 };

/** One renderer, one orthographic isometric camera, one warm key light. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, 1, 160);
  readonly world = new Group();
  readonly renderer: WebGLRenderer;
  /** Pixels not covered by panels: the camera centres on this. */
  private readonly free: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private want: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private extent: Extent = { hx: 6, hz: 4, top: 1.5 };
  private yaw = Math.PI / 4;
  private readonly goal = { x: 0, z: 0, zoom: 1 };
  private readonly now = { x: 0, z: 0, zoom: 1, unit: 0.01, cx: 0, cy: 0 };
  private readonly key = new DirectionalLight(new Color(P.sun), 2.5);
  private readonly hemi = new HemisphereLight(new Color(P.sky), new Color(P.ground), 1.15);
  private readonly ray = new Raycaster();
  private readonly v = new Vector3();
  private readonly ndc = new Vector2();
  private width = 1;
  private height = 1;
  private dpr = 1;
  private dprMax = 1.75;
  private slow = 0;
  private quality: 'auto' | 'low' | 'high' = 'auto';
  settled = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.background = new Color(P.canvas);
    this.reflections();
    this.scene.environmentIntensity = 0.32;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.radius = 5;
    this.scene.add(this.hemi, new AmbientLight(new Color(P.sand), 0.25), this.key, this.key.target, this.world);
  }

  /** Soft surroundings for the metal parts. Lives on the graphics card, so it is remade after a context loss. */
  reflections(): void {
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }

  light(dusk: boolean): void {
    this.key.color.set(dusk ? P.dusk : P.sun);
    this.key.intensity = dusk ? 2.3 : 2.5;
    this.hemi.intensity = dusk ? 0.85 : 1.15;
  }

  show(group: Group, extent: Extent, yaw = Math.PI / 4): void {
    this.world.clear();
    this.world.add(group);
    this.yaw = yaw;
    this.setExtent(extent);
    this.frame(true);
  }

  setExtent(extent: Extent): void {
    this.extent = extent;
    const r = Math.hypot(extent.hx, extent.hz) + 2;
    const cam = this.key.shadow.camera;
    cam.left = cam.bottom = -r;
    cam.right = cam.top = r;
    cam.near = 1;
    cam.far = 60;
    cam.updateProjectionMatrix();
    this.key.position.set(-9, 20, 7);
  }

  /** Show everything again. */
  frame(now = false): void {
    Object.assign(this.goal, { x: 0, z: 0, zoom: 1 });
    if (now) this.snap();
  }
  snap(): void {
    Object.assign(this.now, { x: this.goal.x, z: this.goal.z, zoom: this.goal.zoom });
    Object.assign(this.free, this.want);
    this.settled = false;
    this.place();
  }
  get view(): { x: number; z: number; zoom: number } { return { ...this.goal }; }
  setView(v: { x: number; z: number; zoom: number }): void {
    Object.assign(this.goal, { x: v.x, z: v.z, zoom: Math.min(ZOOM.max, Math.max(ZOOM.min, v.zoom)) });
    this.snap();
  }

  /** Panels opened or closed: the view glides over to what is left. */
  setFree(r: Rect): void { this.want = r; }

  resize(w: number, h: number, dpr: number): void {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this.dprMax = Math.min(w < 900 ? 1.5 : 1.75, dpr);
    this.dpr = this.quality === 'low' ? Math.min(1, this.dprMax) : this.dprMax;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.settled = false;
  }

  setQuality(q: 'auto' | 'low' | 'high'): void {
    this.quality = q;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.key.castShadow = q !== 'low';
    this.resize(this.width, this.height, window.devicePixelRatio || 1);
  }

  /** Trade resolution for smoothness when frames run long; the rules never notice. */
  adapt(fps: number): void {
    if (this.quality !== 'auto' || fps <= 0) return;
    this.slow = fps < 45 ? this.slow + 1 : fps > 57 ? this.slow - 1 : 0;
    const next = this.slow >= 4 ? this.dpr - 0.25 : this.slow <= -20 ? this.dpr + 0.25 : this.dpr;
    const dpr = Math.min(this.dprMax, Math.max(0.75, next));
    if (dpr === this.dpr) return;
    this.dpr = dpr;
    this.slow = 0;
    this.renderer.setPixelRatio(dpr);
  }

  /** World units per pixel that fit the whole extent into the free area. */
  private fitUnit(): number {
    const { hx, hz, top } = this.extent;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const w = 2 * (hx * Math.abs(c) + hz * Math.abs(s));
    const h = 2 * (hx * Math.abs(s) + hz * Math.abs(c)) * Math.sin(PITCH) + top * Math.cos(PITCH);
    return Math.max(w / Math.max(80, this.free.w), h / Math.max(80, this.free.h)) * 1.05;
  }

  private place(): void {
    const n = this.now;
    const u = this.fitUnit() / n.zoom;
    const cx = this.free.x + this.free.w / 2;
    const cy = this.free.y + this.free.h / 2;
    n.unit = u;
    n.cx = cx;
    n.cy = cy;
    const cam = this.camera;
    cam.left = -cx * u;
    cam.right = (this.width - cx) * u;
    cam.top = cy * u;
    cam.bottom = -(this.height - cy) * u;
    const flat = Math.cos(PITCH);
    cam.position.set(n.x + Math.sin(this.yaw) * flat * DISTANCE, Math.sin(PITCH) * DISTANCE + this.extent.top * 0.25, n.z + Math.cos(this.yaw) * flat * DISTANCE);
    cam.lookAt(n.x, this.extent.top * 0.25, n.z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** Ease toward the goal; `reduced` jumps there. Returns true while the view is moving. */
  update(dt: number, reduced: boolean): boolean {
    const n = this.now;
    const k = reduced ? 1 : 1 - Math.exp(-dt / 90);
    for (const side of ['x', 'y', 'w', 'h'] as const) {
      const gap = this.want[side] - this.free[side];
      this.free[side] = Math.abs(gap) < 0.5 ? this.want[side] : this.free[side] + gap * k;
    }
    const cx = this.free.x + this.free.w / 2;
    const cy = this.free.y + this.free.h / 2;
    const still = Math.abs(this.goal.x - n.x) + Math.abs(this.goal.z - n.z) + Math.abs(this.goal.zoom - n.zoom) < 0.0005;
    if (still && this.settled && cx === n.cx && cy === n.cy && Math.abs(this.fitUnit() / n.zoom - n.unit) < 1e-7) return false;
    n.x += (this.goal.x - n.x) * k;
    n.z += (this.goal.z - n.z) * k;
    n.zoom += (this.goal.zoom - n.zoom) * k;
    this.place();
    this.settled = still;
    return true;
  }

  pan(dxPx: number, dyPx: number): void {
    const u = this.now.unit;
    const right = -dxPx * u;
    const up = (dyPx * u) / Math.sin(PITCH);
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const { hx, hz } = this.extent;
    this.goal.x = Math.min(hx, Math.max(-hx, this.goal.x + right * c - up * s));
    this.goal.z = Math.min(hz, Math.max(-hz, this.goal.z - right * s - up * c));
    this.now.x = this.goal.x;
    this.now.z = this.goal.z;
    this.settled = false;
  }

  /** Zoom while keeping whatever is under the pointer where it is. */
  zoomAt(factor: number, px: number, py: number): void {
    const before = this.ground(px, py);
    const zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, this.goal.zoom * factor));
    const ratio = this.goal.zoom / zoom;
    if (before && zoom !== this.goal.zoom) {
      this.goal.x = before.x + (this.goal.x - before.x) * ratio;
      this.goal.z = before.z + (this.goal.z - before.z) * ratio;
    }
    this.goal.zoom = zoom;
  }

  /** The floor point under a pixel. */
  ground(px: number, py: number, height = 0): { x: number; z: number } | null {
    this.ndc.set((px / this.width) * 2 - 1, 1 - (py / this.height) * 2);
    this.ray.setFromCamera(this.ndc, this.camera);
    PLANE.constant = -height;
    const hit = this.ray.ray.intersectPlane(PLANE, this.v);
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  /** A world point in CSS pixels. */
  project(x: number, y: number, z: number, out: { x: number; y: number }): void {
    this.v.set(x, y, z).project(this.camera);
    out.x = ((this.v.x + 1) / 2) * this.width;
    out.y = ((1 - this.v.y) / 2) * this.height;
  }
  get pxPerUnit(): number { return 1 / this.now.unit; }

  render(): void { this.renderer.render(this.scene, this.camera); }
}
