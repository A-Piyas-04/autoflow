import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/**
 * Painted surfaces for the room itself. Everything here is drawn into a canvas once at
 * start-up: the repository holds no image files, so the floor has to be made, not loaded.
 */

/** A checkerboard with a hairline grout, which is what stops it reading as flat colour. */
export function checkerTexture(a: string, b: string, repeat: number): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = b;
    g.fillRect(0, 0, 64, 64);
    g.fillRect(64, 64, 64, 64);
    g.strokeStyle = 'rgba(59,49,80,0.09)';
    g.lineWidth = 2;
    g.strokeRect(0, 0, 64, 64);
    g.strokeRect(64, 64, 64, 64);
    g.strokeRect(64, 0, 64, 64);
    g.strokeRect(0, 64, 64, 64);
  }
  const t = new CanvasTexture(c);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The vertical gradient behind everything, standing in for a sky. */
export function skyTexture(top: string, bottom: string): CanvasTexture {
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
