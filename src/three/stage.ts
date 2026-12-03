import {
  ACESFilmicToneMapping, CanvasTexture, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshPhysicalMaterial, PCFSoftShadowMap, PMREMGenerator, PerspectiveCamera, Plane,
  RepeatWrapping, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { P } from '../art/palette';
import { col } from './colors';
import { plane } from './geom';

const GROUND = new Plane(new Vector3(0, 1, 0), 0);

function checkerTexture(a: string, b: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = a;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = b;
    g.fillRect(0, 0, 32, 32);
    g.fillRect(32, 32, 32, 32);
  }
  const t = new CanvasTexture(c);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(14, 14);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function skyTexture(top: string, bottom: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, top);
    grad.addColorStop(0.62, bottom);
    grad.addColorStop(1, bottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The studio: one renderer, one camera, one lit room that every mode is staged inside. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(38, 16 / 9, 0.2, 120);
  readonly world = new Group();
  private readonly renderer: WebGLRenderer;
  private readonly ray = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly target = new Vector3(0, 0, 0);
  private readonly scratch = new Vector3();
  private baseDist = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(col(P.sky), 1);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;

    this.scene.background = skyTexture(P.sky, P.wall);
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;

    this.scene.add(this.world);
    this.lights();
    this.room();
    this.camera.position.set(0, 8.4, 9.2);
    this.camera.lookAt(this.target);
    this.baseDist = this.camera.position.distanceTo(this.target);
  }

  private lights(): void {
    this.scene.add(new HemisphereLight(col(P.sky), col(P.floor), 1.15));
    const key = new DirectionalLight(col(P.white), 2.5);
    key.position.set(6, 11, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    key.shadow.camera.far = 40;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.022;
    key.shadow.radius = 3;
    this.scene.add(key);
    const fill = new DirectionalLight(col(P.sky), 0.8);
    fill.position.set(-7, 5, -3);
    this.scene.add(fill);
    const rim = new DirectionalLight(col(P.wall), 0.7);
    rim.position.set(0, 3, -9);
    this.scene.add(rim);
  }

  /** Checkerboard floor and a soft wall behind: the set is the same in every mode. */
  private room(): void {
    const floor = new Mesh(plane(80, 80), new MeshPhysicalMaterial({
      map: checkerTexture(P.floorAlt, P.floor), roughness: 0.55, clearcoat: 0.3, envMapIntensity: 0.5,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wall = new Mesh(plane(80, 34), new MeshPhysicalMaterial({
      color: col(P.wall), roughness: 0.9, clearcoat: 0.05, envMapIntensity: 0.4,
    }));
    wall.position.set(0, 15.8, -16);
    this.scene.add(wall);
  }

  /** Each mode frames its own stage; aspect pulls the camera back on narrow screens. */
  setCamera(x: number, y: number, z: number, tx: number, ty: number, tz: number): void {
    this.camera.position.set(x, y, z);
    this.target.set(tx, ty, tz);
    this.baseDist = this.camera.position.distanceTo(this.target);
    this.camera.lookAt(this.target);
  }

  setView(group: Group | null): void {
    this.world.clear();
    if (group) this.world.add(group);
  }

  resize(w: number, h: number, dpr: number): void {
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    const pull = aspect < 1.5 ? Math.min(1.9, 1.5 / Math.max(0.55, aspect)) : 1;
    const dir = this.camera.position.clone().sub(this.target).normalize();
    this.camera.position.copy(this.target).addScaledVector(dir, this.baseDist * pull);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  /** Where a screen point lands on a horizontal plane, in world units. */
  groundPoint(x: number, y: number, height = 0, out = new Vector3()): Vector3 | null {
    const r = this.canvas.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    this.ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    GROUND.constant = -height;
    return this.ray.ray.intersectPlane(GROUND, out);
  }

  /** World point -> CSS pixels, for pinning HUD elements onto objects. */
  project(v: Vector3, out: { x: number; y: number }): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    this.scratch.copy(v).project(this.camera);
    out.x = ((this.scratch.x + 1) / 2) * r.width;
    out.y = ((1 - this.scratch.y) / 2) * r.height;
    return out;
  }

  dispose(): void {
    this.renderer.dispose();
  }
}
