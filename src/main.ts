import { Group, Vector3 } from 'three';
import { P, setColourBlind } from './art/palette';
import { Audio } from './core/audio';
import { attachInput } from './core/input';
import { Loop } from './core/loop';
import type { SceneCtx } from './core/scene';
import { Store, browserStorage } from './core/storage';
import { FlowScene } from './scenes/flow/scene';
import { FlowView3D } from './three/flowview';
import { MODEL_URL, loadModels } from './three/models';
import { HomeView3D } from './three/homeview';
import { FLOW_SHOT, HOME_SHOT } from './three/shots';
import { Stage } from './three/stage';
import { FlowHud, applyCssPalette } from './ui/flowhud';

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error('AUTOFLOW: missing ' + what);
  return v;
}

const canvas = must(document.querySelector<HTMLCanvasElement>('#game'), 'canvas');
const uiHost = must(document.querySelector<HTMLElement>('#ui'), 'ui host');

const store = new Store(browserStorage());
const audio = new Audio(0.35);
audio.muted = !store.data.options.sound;
setColourBlind(store.data.options.cbPalette);
applyCssPalette();
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

function fatal(text: string, err: unknown): never {
  uiHost.innerHTML = `<div class="fatal">${text}</div>`;
  throw err;
}

let stage: Stage;
try {
  stage = new Stage(canvas);
} catch (err) {
  fatal('This browser could not open a 3D canvas. Turning on hardware acceleration usually fixes it.', err);
}

try {
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`${MODEL_URL}: HTTP ${res.status}`);
  await loadModels(await res.arrayBuffer());
} catch (err) {
  fatal('AUTOFLOW could not load its models. Reload the page to try again.', err);
}

const app: SceneCtx = {
  audio,
  store,
  save: store.data,
  reducedMotion: () => store.data.options.reducedMotion || motionQuery.matches,
};

const view = new FlowView3D();
const home = new HomeView3D();
const scene = new FlowScene(app, view, home);
const anchor = new Vector3();
const hud = new FlowHud(uiHost, scene, store.data, (x, y, z) => stage.project(anchor.set(x, y, z), { x: 0, y: 0 }), (id) => {
  const o = store.data.options;
  o[id] = !o[id];
  if (id === 'sound') audio.muted = !o.sound;
  store.flush();
  audio.play('click');
  // A palette swap re-colours every material; a reload is the honest way to do it.
  if (id === 'cbPalette') window.location.reload();
});

function layout(): void {
  stage.resize(window.innerWidth, window.innerHeight, Math.min(2, window.devicePixelRatio || 1));
}

/** The machine room and the board share the stage; only one is shown, each with its own shot. */
let front: boolean | null = null;
function frameMode(): void {
  const f = scene.inFront();
  audio.hum(f);
  if (f === front) return;
  front = f;
  home.group.visible = f;
  view.group.visible = !f;
  stage.setShot(f ? HOME_SHOT : FLOW_SHOT);
}

const loop = new Loop(() => scene, (_alpha, _countIn, fps) => {
  frameMode();
  hud.update();
  stage.quality(fps);
  stage.render();
});

const pick = new Vector3();
attachInput(canvas, (cx, cy) => {
  const hit = stage.groundPoint(cx, cy, scene.pickY, pick);
  return hit ? { x: hit.x, y: hit.z } : { x: 9999, y: 9999 };
}, (i) => scene.onInput(i), () => audio.unlock());

/** A 32x32 neon node icon, generated at runtime. No .ico file. */
function favicon(): void {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d');
  if (!g) return;
  g.fillStyle = P.bg;
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = P.cyan;
  g.fillRect(3, 11, 9, 10);
  g.fillRect(20, 11, 9, 10);
  g.fillRect(12, 15, 8, 2);
  const link = document.createElement('link');
  link.rel = 'icon';
  link.href = c.toDataURL('image/png');
  document.head.appendChild(link);
}

window.addEventListener('resize', layout);
// Buttons in the DOM count as the first gesture too, so the title screen can be heard.
window.addEventListener('pointerdown', () => audio.unlock());
window.addEventListener('keydown', () => audio.unlock());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    loop.stop();
    store.flush();
  } else {
    loop.resumeNow(performance.now());
  }
});

stage.setView(new Group().add(home.group, view.group));
layout();
favicon();
scene.enter();
loop.start(performance.now());
