import { LAYOUT, P, setColourBlind } from './art/palette';
import type { Ctx } from './art/shapes';
import { Audio } from './core/audio';
import { attachInput } from './core/input';
import { Loop } from './core/loop';
import type { Intent, Scene, SceneCtx, SceneId } from './core/scene';
import { Store, browserStorage } from './core/storage';
import { VIEW } from './core/view';
import { HubScene } from './scenes/hub';
import { LineScene } from './scenes/line/scene';
import { FrontDeskScene } from './scenes/frontdesk/scene';
import { PatchShopScene } from './scenes/patchshop/scene';
import { drawCountIn } from './ui/gameover';
import { mountGlossary } from './ui/glossary';
import { text } from './art/shapes';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const host = document.querySelector<HTMLElement>('#glossary');
const ctx = canvas?.getContext('2d', { alpha: false }) ?? null;
if (!canvas || !ctx || !host) throw new Error('AUTOFLOW: canvas missing');

const store = new Store(browserStorage());
const audio = new Audio(0.35);
audio.muted = !store.data.options.sound;
setColourBlind(store.data.options.cbPalette);

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const glossary = mountGlossary(host, store);

let current: SceneId = 'hub';
const app: SceneCtx = {
  audio,
  store,
  save: store.data,
  goto(id) {
    scenes[current].exit();
    current = id;
    scenes[id].enter();
    loop.resumeNow(performance.now());
  },
  openGlossary: () => glossary.open(),
  reducedMotion: () => store.data.options.reducedMotion || motionQuery.matches,
};

const seed = (): number => (Date.now() ^ (performance.now() * 1000)) >>> 0;
const scenes: Record<SceneId, Scene> = {
  hub: new HubScene(app, () => setColourBlind(store.data.options.cbPalette)),
  line: new LineScene(app, seed),
  frontdesk: new FrontDeskScene(app, seed),
  patchshop: new PatchShopScene(app, seed),
};

function layout(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const fit = Math.min(window.innerWidth / LAYOUT.width, window.innerHeight / LAYOUT.height);
  VIEW.dpr = dpr;
  VIEW.fit = fit;
  VIEW.twoRows = window.innerWidth < 600;
  canvas.style.width = `${Math.round(LAYOUT.width * fit)}px`;
  canvas.style.height = `${Math.round(LAYOUT.height * fit)}px`;
  canvas.width = Math.round(LAYOUT.width * fit * dpr);
  canvas.height = Math.round(LAYOUT.height * fit * dpr);
}

function beginFrame(c: Ctx): void {
  const s = VIEW.fit * VIEW.dpr;
  c.save();
  c.setTransform(s, 0, 0, s, 0, 0);
  c.imageSmoothingEnabled = true;
  c.fillStyle = P.slate900;
  c.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
}

function overlay(c: Ctx, countIn: number, fps: number): void {
  if (countIn > 0) drawCountIn(c, countIn);
  if (import.meta.env.DEV) text(c, `${fps} fps`, LAYOUT.width - 8, 10, 10, P.grey, 'right', 700);
}

const loop = new Loop(ctx, () => scenes[current], beginFrame, overlay);

function toLogical(cx: number, cy: number): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  const sx = r.width === 0 ? 1 : LAYOUT.width / r.width;
  const sy = r.height === 0 ? 1 : LAYOUT.height / r.height;
  return { x: (cx - r.left) * sx, y: (cy - r.top) * sy };
}

const emit = (i: Intent): void => scenes[current].onInput(i);
attachInput(canvas, toLogical, emit, () => audio.unlock());

/** A 32x32 amber parcel on dark slate, generated at runtime. No .ico file. */
function favicon(): void {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d');
  if (!g) return;
  g.fillStyle = P.slate900;
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = P.amber;
  g.fillRect(6, 9, 20, 15);
  g.fillStyle = P.ink;
  g.fillRect(6, 14, 20, 3);
  g.fillRect(14, 9, 4, 15);
  const link = document.createElement('link');
  link.rel = 'icon';
  link.href = c.toDataURL('image/png');
  document.head.appendChild(link);
}

window.addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    loop.stop();
    store.flush();
  } else if (current === 'hub') {
    loop.resumeNow(performance.now());
  } else {
    loop.resumeWithCountIn(performance.now());
  }
});

layout();
favicon();
scenes.hub.enter();
loop.start(performance.now());
