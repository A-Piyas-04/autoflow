import { CanvasTexture, RepeatWrapping } from 'three';
import { P } from '../art/palette';
import { cached, paint } from './textures';

/** A repeatable 0..1 noise from an integer: the view's only source of "random". */
export const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** The machine room floor: violet lines on black, a brighter cross at every major line. */
export const neonGridTexture = (): CanvasTexture => cached('neonGrid', () => {
  const t = paint(128, 128, (g) => {
    g.fillStyle = P.void;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = P.violet;
    g.globalAlpha = 0.25;
    g.lineWidth = 6;
    g.strokeRect(0, 0, 128, 128);
    g.globalAlpha = 1;
    g.lineWidth = 2;
    g.strokeRect(0, 0, 128, 128);
    g.fillStyle = P.pink;
    g.fillRect(0, 0, 6, 6);
  });
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(110, 110);
  return t;
});

const WINDOW_COLOURS = (): string[] => [P.cyan, P.amber, P.pink, P.sky];

/** Tower facades: rows of small lit windows, most dark, a few bright. */
export const windowTexture = (): CanvasTexture => cached('windows', () => paint(64, 256, (g) => {
  g.fillStyle = P.void;
  g.fillRect(0, 0, 64, 256);
  const colours = WINDOW_COLOURS();
  for (let y = 4; y < 252; y += 8) for (let x = 4; x < 60; x += 7) {
    const h = hash(x * 31 + y * 7);
    if (h < 0.7) continue;
    g.globalAlpha = 0.18 + (h - 0.62) * 1.1;
    g.fillStyle = colours[Math.floor(h * 97) % colours.length];
    g.fillRect(x, y, 4, 4);
  }
  g.globalAlpha = 1;
  g.fillStyle = P.cyan;
  g.fillRect(0, 0, 64, 2);
}));

/** A light shaft: bright in the middle, gone at both ends, with faint bands for motion. */
export const beamTexture = (): CanvasTexture => cached('beam', () => {
  const t = paint(16, 256, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 256);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 16, 6);
  });
  t.wrapT = RepeatWrapping;
  return t;
});

/** A ring that fades outwards: the shock wave the core sends across the floor. */
export const ringTexture = (): CanvasTexture => cached('ring', () => paint(128, 128, (g) => {
  const grad = g.createRadialGradient(64, 64, 40, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
}));
