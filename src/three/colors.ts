import { Color } from 'three';
import { P } from '../art/palette';

const cache = new Map<string, Color>();

/** Palette token -> THREE.Color, cached. Colours are authored in sRGB. */
export function col(hex: string): Color {
  const hit = cache.get(hex);
  if (hit) return hit;
  const c = new Color().setStyle(hex, 'srgb');
  cache.set(hex, c);
  return c;
}

export const pal = (): typeof P => P;
