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
import { Overlay } from './three/overlay';
import { FLOW_SHOT, HOME_SHOT } from './three/shots';
import { Stage } from './three/stage';
import { FlowHud, applyCssPalette } from './ui/flowhud';
import type { Shell } from './ui/pause';
import type { SettingsPort } from './ui/settings';

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error('AUTOFLOW: missing ' + what);
  return v;
}

const canvas = must(document.querySelector<HTMLCanvasElement>('#game'), 'canvas');
const uiHost = must(document.querySelector<HTMLElement>('#ui'), 'ui host');
const propsCanvas = must(document.querySelector<HTMLCanvasElement>('#props'), 'props canvas');

const store = new Store(browserStorage());
const audio = new Audio(0.35);
audio.muted = !store.data.options.sound;
audio.mix(store.data.options);
setColourBlind(store.data.options.cbPalette);
applyCssPalette();
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

function fatal(text: string, err: unknown): never {
  document.querySelector('#boot')?.remove();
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

/** The props layer is a nicety: without a second 3D canvas the HUD still works, just flat. */
let overlay: Overlay | null = null;
try {
  overlay = new Overlay(propsCanvas);
} catch {
  propsCanvas.remove();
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
const settings: SettingsPort = {
  options: store.data.options,
  toggle(id) {
    const o = store.data.options;
    o[id] = !o[id];
    if (id === 'sound') audio.muted = !o.sound;
    store.flush();
    audio.play('click');
    // A palette swap re-colours every material; a reload is the honest way to do it.
    if (id === 'cbPalette') window.location.reload();
  },
  set(id, value, commit) {
    store.data.options[id] = value;
    audio.mix(store.data.options);
    if (!commit) return;
    store.flush();
    audio.play(id === 'ambience' ? 'seat' : 'ting');
  },
};
/** Quit saves and stops everything; the browser decides whether the tab may close. */
const shell: Shell = {
  quit() {
    store.flush();
    audio.hum(false);
    loop.stop();
    window.close();
  },
  wake() {
    loop.resumeNow(performance.now());
  },
};
const hud = new FlowHud(uiHost, scene, settings, (x, y, z) => stage.project(anchor.set(x, y, z), { x: 0, y: 0 }), shell);

function layout(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  stage.resize(window.innerWidth, window.innerHeight, dpr);
  overlay?.resize(window.innerWidth, window.innerHeight, dpr);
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
  const now = performance.now();
  const reduced = app.reducedMotion();
  frameMode();
  hud.update(now, reduced);
  stage.quality(fps);
  stage.render();
  overlay?.render(hud.props(), now / 1000, reduced);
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
    // Leaving the tab mid-request pauses the game, as a console would.
    scene.pause();
    loop.stop();
    store.flush();
  } else {
    loop.resumeNow(performance.now());
  }
});

/**
 * While the loading screen is still up, draw the board and one of each HUD prop once, off
 * screen, so their shaders compile now and the first request opens without a stall.
 */
function warm(): void {
  home.group.visible = false;
  view.sync(scene.run, 0, true);
  stage.setShot(FLOW_SHOT);
  stage.render();
  const off = { x: -900, y: -900, size: 64 };
  overlay?.render([
    { kind: 'node', key: 'warm:node', app: 'sendEmail', hot: false, on: false, dim: false, ...off },
    { kind: 'guide', key: 'warm:guide', mood: 'talk', talking: false, ...off },
    { kind: 'star', key: 'warm:star', lit: true, age: 20, ...off },
  ], 0, true);
  overlay?.render([], 0, true);
  home.group.visible = true;
}

stage.setView(new Group().add(home.group, view.group));
layout();
favicon();
warm();
document.querySelector('#boot')?.remove();
scene.enter();
loop.start(performance.now());
