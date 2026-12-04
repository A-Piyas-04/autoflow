import { AdditiveBlending, Group, Mesh, MeshBasicMaterial } from 'three';
import type { Material } from 'three';
import { P } from '../art/palette';
import { col } from './colors';
import { box, cyl, plane } from './geom';
import { hash } from './hometextures';
import { mat } from './materials';
import { glowTexture } from './textures';

/**
 * The AUTOFLOW title as solid 3D letters. The typeface is drawn here as stroke centre
 * lines on a 2-unit-high grid: hard angles and one chamfered corner per letter, like a
 * stencil cut by a machine. Each letter is chrome with a neon line inlaid in its face.
 */
type Pt = readonly [number, number];
type Glyph = { readonly w: number; readonly strokes: readonly (readonly Pt[])[] };

const GLYPHS: Record<string, Glyph> = {
  A: { w: 1.5, strokes: [[[0, 0], [0, 1.45], [0.45, 2], [1.05, 2], [1.5, 1.45], [1.5, 0]], [[0, 0.9], [1.5, 0.9]]] },
  U: { w: 1.5, strokes: [[[0, 2], [0, 0.45], [0.45, 0], [1.5, 0], [1.5, 2]]] },
  T: { w: 1.5, strokes: [[[0, 2], [1.5, 2]], [[0.75, 2], [0.75, 0]]] },
  O: { w: 1.5, strokes: [[[0.45, 0], [1.5, 0], [1.5, 1.55], [1.05, 2], [0, 2], [0, 0.45], [0.45, 0]]] },
  F: { w: 1.3, strokes: [[[1.3, 2], [0, 2], [0, 0]], [[0, 1.05], [1.05, 1.05]]] },
  L: { w: 1.3, strokes: [[[0, 2], [0, 0], [1.3, 0]]] },
  W: { w: 1.9, strokes: [[[0, 2], [0, 0], [0.95, 0.8], [1.9, 0], [1.9, 2]]] },
};
const WORD = 'AUTOFLOW';
const STROKE = 0.34;
const DEPTH = 0.42;
const GAP = 0.42;
const SCALE = 0.62;

/** Width of the whole title in world units, at its display scale. */
export const LOGO_W = ([...WORD].reduce((s, c) => s + GLYPHS[c].w, 0) + GAP * (WORD.length - 1)) * SCALE;
export const LOGO_H = 2 * SCALE;

/** Lay a stroke out as boxes between its points, with an octagonal joint at each bend. */
function strokes(g: Glyph, m: Material, w: number, d: number, z: number): Group {
  const out = new Group();
  for (const s of g.strokes) {
    const closed = s[0][0] === s[s.length - 1][0] && s[0][1] === s[s.length - 1][1];
    s.forEach(([x, y], k) => {
      if (k > 0) {
        const [px, py] = s[k - 1];
        const len = Math.hypot(x - px, y - py);
        const seg = new Mesh(box(+len.toFixed(3), w, d), m);
        seg.position.set((x + px) / 2, (y + py) / 2, z);
        seg.rotation.z = Math.atan2(y - py, x - px);
        out.add(seg);
      }
      if ((k > 0 && k < s.length - 1) || (closed && k === 0)) {
        const joint = new Mesh(cyl(w / 2 / Math.cos(Math.PI / 8), w / 2 / Math.cos(Math.PI / 8), d, 8), m);
        joint.position.set(x, y, z);
        joint.rotation.set(Math.PI / 2, Math.PI / 8, 0);
        out.add(joint);
      }
    });
  }
  return out;
}

type Letter = { root: Group; neon: MeshBasicMaterial; ghosts: Group; x: number; w: number };

const glow = (hex: string): MeshBasicMaterial =>
  new MeshBasicMaterial({ color: col(hex), transparent: true, toneMapped: false });
const additive = (hex: string, opacity: number): MeshBasicMaterial => new MeshBasicMaterial({
  color: col(hex), transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
});

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const backOut = (p: number): number => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;

export class Logo3D {
  readonly group = new Group();
  private readonly letters: Letter[] = [];
  private readonly halo = additive(P.pink, 0.22);
  private readonly underline: Mesh;
  private readonly ghostA = additive(P.pink, 0.9);
  private readonly ghostB = additive(P.cyan, 0.9);

  constructor() {
    const body = mat(P.edge, 'metal');
    const back = glow(P.pink);
    let x = 0;
    for (const c of WORD) {
      const g = GLYPHS[c];
      const neon = glow(P.cyan);
      const root = new Group();
      const face = strokes(g, neon, 0.1, 0.02, DEPTH / 2 + 0.012);
      const ghosts = new Group();
      for (const m of [this.ghostA, this.ghostB]) ghosts.add(strokes(g, m, 0.09, 0.02, DEPTH / 2 + 0.03));
      ghosts.visible = false;
      root.add(strokes(g, body, STROKE, DEPTH, 0), face, strokes(g, back, 0.06, 0.02, -DEPTH / 2 - 0.012), ghosts);
      this.letters.push({ root, neon, ghosts, x, w: g.w });
      x += g.w + GAP;
    }
    const inner = new Group();
    for (const l of this.letters) inner.add(l.root);
    inner.scale.setScalar(SCALE);
    const haloMesh = new Mesh(plane(LOGO_W * 1.5, LOGO_H * 4), this.halo);
    haloMesh.position.set(LOGO_W / 2, LOGO_H / 2, -0.8);
    this.halo.map = glowTexture();
    this.underline = new Mesh(box(LOGO_W, 0.035, 0.035), glow(P.pink));
    this.underline.position.set(LOGO_W / 2, -0.38, 0);
    this.group.add(inner, haloMesh, this.underline);
  }

  /** `t` is ticks since the title screen opened (fractional); `energy` is 0.3..1.8. */
  sync(t: number, energy: number, reduced: boolean): void {
    const cycle = Math.floor(t / (energy > 0.8 ? 26 : 52));
    const g0 = 8 + Math.floor(hash(cycle) * 14);
    const glitching = !reduced && t > 70 && t % (energy > 0.8 ? 26 : 52) >= g0 && t % (energy > 0.8 ? 26 : 52) < g0 + 3;
    this.letters.forEach((l, i) => this.letter(l, i, t, energy, reduced, glitching && hash(cycle * 9 + i) < 0.5));
    const u = reduced ? 1 : clamp01((t - 34) / 14);
    this.underline.scale.x = Math.max(0.001, u);
    this.underline.position.x = (LOGO_W * u) / 2;
    this.halo.opacity = (reduced ? 1 : clamp01((t - 20) / 20)) * (0.16 + energy * 0.1);
    this.ghostA.opacity = 0.55 + hash(Math.floor(t)) * 0.4;
    this.ghostB.opacity = 1.4 - this.ghostA.opacity;
  }

  private letter(l: Letter, i: number, t: number, energy: number, reduced: boolean, glitch: boolean): void {
    const start = 4 + i * 3;
    const p = reduced ? 1 : clamp01((t - start) / 16);
    const e = backOut(p);
    const wave = reduced ? 0 : Math.sin(t * 0.07 + i * 0.7) * 0.05 * (0.5 + energy);
    const jx = glitch ? (hash(t * 3 + i) - 0.5) * 0.3 : 0;
    l.root.visible = p > 0;
    l.root.position.set(l.x + jx, (1 - e) * 4 + wave, (1 - e) * 9);
    l.root.rotation.set((1 - p) * -1.6, (1 - p) * 1.3 + (reduced ? 0 : Math.sin(t * 0.03 + i) * 0.06), 0);
    l.ghosts.visible = glitch;
    if (glitch) {
      l.ghosts.children[0].position.x = -0.09;
      l.ghosts.children[1].position.x = 0.09;
    }
    const lit = t - start - 12;
    const flicker = lit < 10 ? (hash(i * 13 + Math.floor(t)) > 0.45 ? 1 : 0.12) : 1;
    l.neon.opacity = reduced ? 1 : lit < 0 ? 0.05 : flicker * (glitch ? 0.4 : 1);
  }
}
