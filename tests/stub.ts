import { readFileSync } from 'node:fs';
import { Audio } from '../src/core/audio';
import { Store } from '../src/core/storage';
import type { SceneCtx } from '../src/core/scene';

/** A scene context with no browser behind it: storage in memory, audio silent. */
export function stubApp(): { app: SceneCtx; store: Store } {
  const store = new Store(null);
  const app: SceneCtx = { audio: new Audio(0), store, save: store.data, reducedMotion: () => false };
  return { app, store };
}

/**
 * A recording stand-in for Canvas2D plus a `document` that hands them out. Three.js only
 * needs the canvas object itself until a WebGL render, so every scene graph and every
 * procedural texture in src/three can be built and driven headlessly through this.
 */
export function stubDocument(): void {
  const make2d = (): CanvasRenderingContext2D => {
    const t: Record<string, unknown> = {
      measureText: () => ({ width: 9 }),
      createLinearGradient: () => ({ addColorStop: () => undefined }),
      createRadialGradient: () => ({ addColorStop: () => undefined }),
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      canvas: { width: 1, height: 1 },
    };
    return new Proxy(t, {
      get(o, k) {
        const key = String(k);
        if (key in o) return o[key];
        const fn = (): undefined => undefined;
        o[key] = fn;
        return fn;
      },
      set(o, k, v) {
        o[String(k)] = v;
        return true;
      },
    }) as unknown as CanvasRenderingContext2D;
  };
  const doc = {
    createElement: (tag: string) => {
      if (tag !== 'canvas') return { style: {}, appendChild: () => undefined, addEventListener: () => undefined };
      return { width: 0, height: 0, style: {}, getContext: () => make2d(), toDataURL: () => 'data:,' };
    },
    createElementNS: () => ({ width: 0, height: 0, style: {}, getContext: () => make2d() }),
  };
  Object.defineProperty(globalThis, 'document', { value: doc, writable: true, configurable: true });
}

/** Loads the real Blender model file from disk, as the browser does at startup. */
export async function loadTestModels(): Promise<void> {
  const { loadModels } = await import('../src/three/models');
  const buf = readFileSync(new URL('../public/models/autoflow.glb', import.meta.url));
  await loadModels(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
