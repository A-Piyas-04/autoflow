import { CanvasTexture, LinearFilter, SRGBColorSpace, Texture } from 'three';
import { P } from '../art/palette';
import { chip, roundRect, text } from '../art/shapes';
import { CHIP_GLYPH, kind } from '../data/kinds';
import type { ChipId, KindId } from '../data/kinds';

const cache = new Map<string, Texture>();

function canvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D | null } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d') };
}

function finish(c: HTMLCanvasElement): Texture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.minFilter = LinearFilter;
  return t;
}

/**
 * The sticker on top of a parcel: its kind, then its chain of chips, solid once stamped.
 * Cached per visual state, so a run paints a dozen textures and no more.
 */
export function parcelLabel(k: KindId, required: readonly ChipId[], stamped: number): Texture {
  const key = `${k}|${required.join(',')}|${stamped}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 320;
  const H = 360;
  const { c, g } = canvas(W, H);
  const def = kind(k);
  if (g) {
    g.clearRect(0, 0, W, H);
    roundRect(g, 6, 6, W - 12, H - 12, 34);
    g.fillStyle = P.white;
    g.fill();
    roundRect(g, 18, 18, W - 36, 86, 24);
    g.fillStyle = def.colour();
    g.fill();
    text(g, def.glyph, 62, 62, 54, P.white, 'center', 800);
    text(g, def.label, 186, 64, 30, P.white, 'center', 800, 2);
    const rows = required.length;
    for (let i = 0; i < rows; i++) {
      const done = i < stamped;
      chip(g, 24, 120 + i * 56, W - 48, 46, required[i], CHIP_GLYPH[required[i]], done, def.colour());
    }
    if (rows === 0) {
      text(g, 'JUNK', W / 2, 220, 44, P.grey, 'center', 800, 3);
      text(g, 'BIN IT', W / 2, 272, 24, P.grey, 'center', 800, 2);
    }
  }
  const t = finish(c);
  cache.set(key, t);
  return t;
}

/** A flat printed sign: hub plaques, slot labels, ticket cards. */
export function signLabel(title: string, sub: string, bg: string, fg: string, w = 512, h = 192): Texture {
  const key = `s|${title}|${sub}|${bg}|${fg}|${w}x${h}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const { c, g } = canvas(w, h);
  if (g) {
    roundRect(g, 4, 4, w - 8, h - 8, 28);
    g.fillStyle = bg;
    g.fill();
    text(g, title, w / 2, sub ? h / 2 - 20 : h / 2, 52, fg, 'center', 800, 3);
    if (sub) text(g, sub, w / 2, h / 2 + 36, 30, fg, 'center', 700, 1.5);
  }
  const t = finish(c);
  cache.set(key, t);
  return t;
}

export function disposeLabels(): void {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}

/** A customer card standing on the counter. */
export function cardLabel(name: string, glyph: string, colour: string, badge: boolean): Texture {
  const key = `c|${name}|${colour}|${badge}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 320;
  const H = 380;
  const { c, g } = canvas(W, H);
  if (g) {
    roundRect(g, 8, 8, W - 16, H - 16, 30);
    g.fillStyle = P.white;
    g.fill();
    roundRect(g, 22, 22, W - 44, 74, 22);
    g.fillStyle = colour;
    g.fill();
    text(g, name, W / 2, 60, 34, P.white, 'center', 800, 2);
    text(g, glyph, W / 2, 210, 120, colour, 'center', 800);
    if (badge) {
      roundRect(g, 30, 290, W - 60, 56, 18);
      g.fillStyle = P.violet;
      g.fill();
      text(g, 'AUTOMATE', W / 2, 318, 28, P.white, 'center', 800, 2);
    }
  }
  const t = finish(c);
  cache.set(key, t);
  return t;
}

/** What the last parcel through a machine carried, in and out. */
export function inspectLabel(into: readonly ChipId[], out: readonly ChipId[], starved: boolean): Texture {
  const key = `i|${into.join(',')}|${out.join(',')}|${starved}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 420;
  const H = 230;
  const { c, g } = canvas(W, H);
  if (g) {
    roundRect(g, 6, 6, W - 12, H - 12, 26);
    g.fillStyle = P.white;
    g.fill();
    if (starved) {
      text(g, 'NOTHING', W / 2, 90, 40, P.red, 'center', 800, 2);
      text(g, 'ARRIVED', W / 2, 140, 40, P.red, 'center', 800, 2);
    } else {
      const rows: readonly [string, readonly ChipId[]][] = [['IN', into], ['OUT', out]];
      for (let r = 0; r < 2; r++) {
        const [tag, list] = rows[r];
        text(g, tag, 28, 60 + r * 94, 26, P.inkSoft, 'left', 800, 1.4);
        if (list.length === 0) text(g, '— none —', 110, 60 + r * 94, 26, P.red, 'left', 800);
        for (let i = 0; i < list.length; i++) {
          chip(g, 96 + (i % 3) * 104, 32 + r * 94 + Math.floor(i / 3) * 34, 96, 40,
            list[i].slice(0, 3), CHIP_GLYPH[list[i]], true, r === 1 ? P.amber : P.teal);
        }
      }
    }
  }
  const t = finish(c);
  cache.set(key, t);
  return t;
}
