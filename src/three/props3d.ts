import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene } from 'three';
import { P } from '../art/palette';
import type { Prop } from '../core/props';
import type { Mood } from '../scenes/flow/coach';
import { col } from './colors';
import { GUIDE_SPAN, guideBot, miniNode, NODE_SPAN, STAR_SPAN, starPiece } from './propparts';
import type { GuideBot, MiniNode, StarPiece } from './propparts';

type Held =
  | { kind: 'node'; key: string; app: string; part: MiniNode; lift: number; seen: boolean }
  | { kind: 'guide'; key: string; part: GuideBot; lift: number; seen: boolean }
  | { kind: 'star'; key: string; part: StarPiece; lift: number; seen: boolean };

const MOOD: Record<Mood, () => string> = { talk: () => P.sky, ok: () => P.green, bad: () => P.red, think: () => P.amber };
/** Seconds between blinks, and how long one lasts. */
const BLINK_EVERY = 3.4;
const BLINK = 0.13;
const easeBack = (k: number): number => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);

/**
 * The 3D models inside the heads-up display, drawn by an orthographic camera measured in
 * CSS pixels, so a prop sits exactly in the screen box the HUD gave it. Objects are made
 * the first time their key appears and hidden, not freed, when it goes.
 */
export class PropsView {
  readonly scene = new Scene();
  readonly camera = new OrthographicCamera(0, 1, 0, -1, -4000, 4000);
  private readonly held: Held[] = [];
  private readonly byKey = new Map<string, Held>();

  constructor() {
    this.scene.add(new HemisphereLight(col(P.sky), col(P.void), 1.5));
    const key = new DirectionalLight(col(P.white), 2.4);
    key.position.set(-0.6, 1, 1.2);
    const rim = new DirectionalLight(col(P.cyan), 1.1);
    rim.position.set(1, 0.4, -1);
    this.scene.add(key, rim);
    this.camera.position.z = 1000;
  }

  resize(w: number, h: number): void {
    this.camera.right = w;
    this.camera.bottom = -h;
    this.camera.updateProjectionMatrix();
  }

  /** `t` in seconds, for idle motion only; a star's landing runs on its own tick age. */
  sync(props: readonly Prop[], t: number, reduced: boolean): void {
    for (let i = 0; i < this.held.length; i++) this.held[i].seen = false;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      const h = this.hold(p);
      h.seen = true;
      const g = h.part.group;
      g.visible = true;
      g.position.set(p.x, -p.y, 0);
      if (h.kind === 'node' && p.kind === 'node') this.node(h, p, t, reduced);
      else if (h.kind === 'guide' && p.kind === 'guide') this.guide(h.part, p, t, reduced);
      else if (h.kind === 'star' && p.kind === 'star') this.star(h.part, p, t, reduced);
    }
    for (let i = 0; i < this.held.length; i++) if (!this.held[i].seen) this.held[i].part.group.visible = false;
  }

  get count(): number {
    return this.held.length;
  }

  private hold(p: Prop): Held {
    const hit = this.byKey.get(p.key);
    if (hit && hit.kind === p.kind && (p.kind !== 'node' || (hit.kind === 'node' && hit.app === p.app))) return hit;
    if (hit) this.scene.remove(hit.part.group);
    const made: Held = p.kind === 'node' ? { kind: 'node', key: p.key, app: p.app, part: miniNode(p.app), lift: 0, seen: true }
      : p.kind === 'guide' ? { kind: 'guide', key: p.key, part: guideBot(), lift: 0, seen: true }
      : { kind: 'star', key: p.key, part: starPiece(), lift: 0, seen: true };
    this.scene.add(made.part.group);
    const at = this.held.indexOf(hit ?? made);
    if (at >= 0) this.held[at] = made;
    else this.held.push(made);
    this.byKey.set(p.key, made);
    return made;
  }

  /** Hover turns a node to show it off; the picked one floats and turns slowly. */
  private node(h: Held & { kind: 'node' }, p: Prop & { kind: 'node' }, t: number, reduced: boolean): void {
    const n = h.part;
    h.lift += ((p.on ? 1 : p.hot ? 0.5 : 0) - h.lift) * 0.18;
    const s = (p.size / NODE_SPAN) * (p.dim ? 0.84 : 1) * (1 + h.lift * 0.08);
    n.group.scale.setScalar(s);
    n.group.position.y += h.lift * p.size * 0.06;
    const sway = reduced ? 0 : p.on ? t * 1.4 : Math.sin(t * 0.9 + p.x * 0.01) * 0.16 + h.lift * Math.sin(t * 3) * 0.4;
    n.tilt.rotation.y = sway;
    n.icon.position.y = 0.72 + (reduced ? 0 : Math.sin(t * 2.4 + p.x * 0.02) * 0.05) + h.lift * 0.12;
    n.rim.opacity = p.dim ? 0.25 : 0.75 + h.lift * 0.25;
  }

  /** Patch bobs, blinks, turns toward what it is saying, and lights up in its mood. */
  private guide(g: GuideBot, p: Prop & { kind: 'guide' }, t: number, reduced: boolean): void {
    g.group.scale.setScalar(p.size / GUIDE_SPAN);
    g.body.position.y = reduced ? 0 : Math.sin(t * 1.8) * 0.035;
    g.body.rotation.set(reduced ? 0.1 : 0.1 + Math.sin(t * 0.7) * 0.05, 0.42 + (reduced ? 0 : Math.sin(t * 0.5) * 0.08), 0);
    const blink = !reduced && t % BLINK_EVERY < BLINK;
    for (const e of g.eyes) e.scale.y = blink ? 0.15 : 1;
    const talk = p.talking && !reduced ? Math.abs(Math.sin(t * 17)) : 0;
    g.mouth.scale.set(1 + talk * 0.6, 1 + talk * 2.2, 1);
    const c = col(MOOD[p.mood]());
    g.light.color.lerp(c, 0.15);
    g.light.emissive.lerp(c, 0.15);
    g.tip.emissiveIntensity = reduced ? 0.6 : 0.3 + 0.6 * (Math.sin(t * 4) > 0.6 ? 1 : 0);
    g.ring.rotation.y = reduced ? 0 : t * 1.2;
  }

  /** A star pops in on its tick and spins once; until then, and if not earned, a dark socket. */
  private star(s: StarPiece, p: Prop & { kind: 'star' }, t: number, reduced: boolean): void {
    const landed = p.lit && p.age >= 0;
    const k = reduced ? 1 : Math.min(1, Math.max(0, p.age) / 9);
    const scale = landed ? easeBack(k) : 0.82;
    s.group.scale.setScalar((p.size / STAR_SPAN) * Math.max(0.001, scale));
    s.spin.rotation.y = landed && !reduced ? (1 - Math.min(1, p.age / 14)) * Math.PI * 2 + Math.sin(t * 1.3) * 0.12 : 0;
    const hex = landed ? P.amber : P.panelHigh;
    s.body.color.copy(col(hex));
    s.body.emissive.copy(col(hex));
    s.body.emissiveIntensity = landed ? 0.35 : 0;
    s.face.color.copy(col(landed ? P.amber : P.edge));
    s.face.emissive.copy(col(landed ? P.amber : P.edge));
    s.face.emissiveIntensity = landed ? 0.9 : 0.05;
  }
}
