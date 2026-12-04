import { DoubleSide, Material, MeshPhysicalMaterial, Texture } from 'three';
import { col } from './colors';

const cache = new Map<string, MeshPhysicalMaterial>();

export const FINISHES = ['plastic', 'gloss', 'matte', 'rubber', 'glass', 'metal'] as const;
export type Finish = (typeof FINISHES)[number];

const FINISH: Record<Finish, { roughness: number; clearcoat: number; metalness: number; transmission: number }> = {
  plastic: { roughness: 0.42, clearcoat: 0.7, metalness: 0, transmission: 0 },
  gloss: { roughness: 0.14, clearcoat: 1, metalness: 0, transmission: 0 },
  matte: { roughness: 0.85, clearcoat: 0.08, metalness: 0, transmission: 0 },
  rubber: { roughness: 0.95, clearcoat: 0, metalness: 0, transmission: 0 },
  glass: { roughness: 0.06, clearcoat: 1, metalness: 0, transmission: 0.85 },
  metal: { roughness: 0.28, clearcoat: 0.4, metalness: 0.9, transmission: 0 },
};

/** Cached toy-plastic material. Everything in the game is moulded from one of six finishes. */
export function mat(hex: string, finish: Finish = 'plastic', emissive = 0): MeshPhysicalMaterial {
  const key = hex + finish + emissive;
  const hit = cache.get(key);
  if (hit) return hit;
  const f = FINISH[finish];
  const m = new MeshPhysicalMaterial({
    color: col(hex),
    roughness: f.roughness,
    metalness: f.metalness,
    clearcoat: f.clearcoat,
    clearcoatRoughness: 0.18,
    transmission: f.transmission,
    thickness: f.transmission > 0 ? 0.4 : 0,
    emissive: col(hex),
    emissiveIntensity: emissive,
    envMapIntensity: 0.9,
  });
  cache.set(key, m);
  return m;
}

/** A label printed on a surface: unlit enough to stay readable at any angle. */
export function printed(map: Texture): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({
    map,
    transparent: true,
    roughness: 0.5,
    clearcoat: 0.5,
    side: DoubleSide,
    depthWrite: false,
  });
  return m;
}

export function disposeMaterials(): void {
  for (const m of cache.values()) (m as Material).dispose();
  cache.clear();
}
