import { AmbientLight, Color, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, SRGBColorSpace, WebGLRenderTarget } from 'three';
import type { WebGLRenderer } from 'three';
import { P } from '../art/palette';
import type { Token } from '../art/palette';
import { MACHINES } from '../content/machines';
import type { MachineType } from '../core/types';
import { buildMachine, disposeModel } from './machines';

const SIZE = 160;

/** Photographs every machine once, so the tray shows the real thing instead of an icon. */
export function photograph(renderer: WebGLRenderer, casing: Token): Partial<Record<MachineType, string>> {
  const out: Partial<Record<MachineType, string>> = {};
  const scene = new Scene();
  const key = new DirectionalLight(new Color(P.sun), 2.8);
  key.position.set(-4, 9, 5);
  scene.add(new HemisphereLight(new Color(P.sky), new Color(P.ground), 1.6), new AmbientLight(new Color(P.sand), 0.5), key);
  const cam = new OrthographicCamera(-1.02, 1.02, 1.02, -1.02, 0.1, 40);
  cam.position.set(8, 8.2, 8);
  cam.lookAt(0, 0.36, 0);
  const target = new WebGLRenderTarget(SIZE, SIZE, { samples: 4, colorSpace: SRGBColorSpace });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return out;
  const px = new Uint8Array(SIZE * SIZE * 4);
  const img = ctx.createImageData(SIZE, SIZE);
  renderer.setClearColor(new Color(P.canvas), 0);
  for (const d of MACHINES) {
    const m = buildMachine({ type: d.type, rot: 0, tier: 1 }, d.family === 'source' ? 'cream' : casing);
    m.pose({ t: 0, work: 0.45, load: 12, cap: 20, pop: 0, bad: 0, exit: 0, reduced: true });
    scene.add(m.group);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
    // WebGL rows run bottom to top.
    for (let y = 0; y < SIZE; y++) img.data.set(px.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
    ctx.putImageData(img, 0, 0);
    out[d.type] = canvas.toDataURL('image/png');
    scene.remove(m.group);
    disposeModel(m.group);
  }
  renderer.setRenderTarget(null);
  target.dispose();
  return out;
}
