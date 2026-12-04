import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { FONT, P } from '../art/palette';
import { app, PORT_COLOUR, PORT_LABEL } from '../scenes/flow/apps';
import type { AppId } from '../scenes/flow/apps';

/**
 * Everything the console paints: the canvas grid, the light pulse that runs along wires,
 * the soft glow behind messages and the face of each node. Painted once and cached; the
 * repository holds no image files.
 */
export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const once = new Map<string, CanvasTexture>();
export function cached(key: string, make: () => CanvasTexture): CanvasTexture {
  const hit = once.get(key);
  if (hit) return hit;
  const t = make();
  once.set(key, t);
  return t;
}

/** The workflow canvas: a fine grid with brighter major lines and a dot at each crossing. */
export const gridTexture = (repeat: number): CanvasTexture => cached('grid', () => {
  const t = paint(256, 256, (g) => {
    g.fillStyle = P.bg;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = P.grid;
    g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
    g.fillStyle = P.gridHot;
    for (let x = 0; x <= 256; x += 64) for (let y = 0; y <= 256; y += 64) g.fillRect(x - 3, y - 3, 6, 6);
  });
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
});

/** The night behind the canvas. */
export const backdrop = (): CanvasTexture => cached('sky', () => paint(4, 256, (g) => {
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, P.void);
  grad.addColorStop(0.55, P.bg);
  grad.addColorStop(1, P.bgHigh);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
}));

/** Bright dashes on a dim line; scrolling it along a wire shows which way data flows. */
export const pulseTexture = (): CanvasTexture => cached('pulse', () => {
  const t = paint(128, 8, (g) => {
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(0, 0, 128, 8);
    const grad = g.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.35)');
    grad.addColorStop(0.7, 'rgba(255,255,255,1)');
    grad.addColorStop(0.78, 'rgba(255,255,255,0.35)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 8);
  });
  t.wrapS = RepeatWrapping;
  return t;
});

/** A soft round glow for additive sprites. */
export const glowTexture = (): CanvasTexture => cached('glow', () => paint(64, 64, (g) => {
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
}));

/** A dashed rounded square: an empty spot on the canvas where a node can go. */
export const slotTexture = (): CanvasTexture => cached('slot', () => paint(128, 96, (g) => {
  g.strokeStyle = P.cyan;
  g.lineWidth = 4;
  g.setLineDash([12, 9]);
  rounded(g, 6, 6, 116, 84, 16);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = P.cyan;
  g.font = `700 40px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('+', 64, 50);
}));

/** The top face of a node: its name, what kind of step it is, and its labelled exits. */
export const nodeFace = (id: AppId): CanvasTexture => cached('face:' + id, () => paint(512, 384, (g) => {
  const def = app(id);
  g.clearRect(0, 0, 512, 384);
  g.fillStyle = def.colour();
  g.globalAlpha = 0.16;
  rounded(g, 8, 8, 496, 368, 12);
  g.fill();
  g.globalAlpha = 1;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = P.textDim;
  g.font = `400 30px ${FONT}`;
  g.fillText(def.real, 34, 290);
  g.fillStyle = P.text;
  g.font = `700 58px ${FONT}`;
  g.fillText(def.label, 34, 350, 340);
  const outs = def.outs;
  outs.forEach((p, k) => {
    if (!PORT_LABEL[p]) return;
    const y = outs.length === 2 ? [110, 270][k] : [70, 192, 314][k];
    g.textAlign = 'right';
    g.font = `700 32px ${FONT}`;
    g.fillStyle = PORT_COLOUR[p]();
    g.fillText(PORT_LABEL[p], 488, y + 10);
  });
}));

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
