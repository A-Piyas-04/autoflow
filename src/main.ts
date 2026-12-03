import { P, setColourBlind } from './art/palette';
import { Audio } from './core/audio';
import { attachInput } from './core/input';
import { Loop } from './core/loop';
import type { Intent, Scene, SceneCtx, SceneId } from './core/scene';
import { Store, browserStorage } from './core/storage';
import { Hud, applyCssPalette } from './ui/hud';
import { Menu } from './ui/menu';
import { mountGlossary } from './ui/glossary';
import { Stage } from './three/stage';
import { LineView3D } from './three/lineview';
import { DeskView3D } from './three/deskview';
import { ShopView3D } from './three/shopview';
import { HUB_FOOTPRINT, HubView3D, SPOTS } from './three/hub3d';
import { HubScene } from './scenes/hub';
import { LineScene } from './scenes/line/scene';
import { FrontDeskScene } from './scenes/frontdesk/scene';
import { PatchShopScene } from './scenes/patchshop/scene';
import { WX, WZ } from './scenes/line/grid';
import { Vector3 } from 'three';

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error('AUTOFLOW: missing ' + what);
  return v;
}

const canvas = must(document.querySelector<HTMLCanvasElement>('#game'), 'canvas');
const uiHost = must(document.querySelector<HTMLElement>('#ui'), 'ui host');
const glossHost = must(document.querySelector<HTMLElement>('#glossary'), 'glossary host');

const store = new Store(browserStorage());
const audio = new Audio(0.35);
audio.muted = !store.data.options.sound;
setColourBlind(store.data.options.cbPalette);
applyCssPalette();

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const glossary = mountGlossary(glossHost, store);

function noWebGL(err: unknown): never {
  uiHost.innerHTML =
    '<div style="position:fixed;inset:0;display:grid;place-items:center;text-align:center;' +
    'font-family:system-ui;color:#3B3150;padding:32px">' +
    '<div><h1 style="font-size:40px;margin:0 0 12px">AUTOFLOW</h1>' +
    '<p style="font-size:18px;max-width:30em">This machine could not open a 3D canvas, so the ' +
    'workshop cannot start. Enabling hardware acceleration in your browser settings usually fixes it.</p></div></div>';
  throw err;
}

let stage: Stage;
try {
  stage = new Stage(canvas);
} catch (err) {
  noWebGL(err);
}

const CAMERAS: Record<SceneId, readonly number[]> = {
  hub: [0, 5.4, 12.4, 0, 1.3, 0],
  line: [0, 7.8, 8.4, 0, 0, -0.1],
  frontdesk: [0, 5.6, 9.0, 0, 0.9, 0.6],
  patchshop: [0, 5.0, 8.4, 0, 1.2, 0],
};

let current: SceneId = 'hub';
const app: SceneCtx = {
  audio,
  store,
  save: store.data,
  goto(id) {
    if (id === current) return;
    scenes[current].exit();
    current = id;
    const cam = CAMERAS[id];
    stage.setCamera(cam[0], cam[1], cam[2], cam[3], cam[4], cam[5]);
    stage.setView(views[id]);
    layout();
    menu.setVisible(id === 'hub');
    scenes[id].enter();
    loop.resumeNow(performance.now());
  },
  openGlossary: () => glossary.open(),
  reducedMotion: () => store.data.options.reducedMotion || motionQuery.matches,
};

const seed = (): number => (Date.now() ^ (performance.now() * 1000)) >>> 0;
const lineView = new LineView3D();
const deskView = new DeskView3D();
const shopView = new ShopView3D();
const hubView = new HubView3D();
const views = { hub: hubView.group, line: lineView.group, frontdesk: deskView.group, patchshop: shopView.group };

/** Which shop a point on the street belongs to, or -1. */
function spotAt(wx: number, wz: number): number {
  for (let i = 0; i < SPOTS.length; i++) {
    if (Math.abs(wx - SPOTS[i].x) <= HUB_FOOTPRINT.w && Math.abs(wz) <= HUB_FOOTPRINT.d) return i;
  }
  return -1;
}

const scenes: Record<SceneId, Scene> = {
  hub: new HubScene(app, hubView, spotAt, (i) => app.goto(SPOTS[i].mode)),
  line: new LineScene(app, lineView, seed),
  frontdesk: new FrontDeskScene(app, deskView, seed),
  patchshop: new PatchShopScene(app, shopView, seed),
};

const hud = new Hud(uiHost, (i) => scenes[current].onInput(i));
const menu = new Menu(uiHost, store.data, (id) => {
  const o = store.data.options;
  o[id] = !o[id];
  if (id === 'sound') audio.muted = !o.sound;
  store.flush();
  audio.play('click');
  // A palette swap re-moulds every material; a reload is the honest way to do it.
  if (id === 'cbPalette') window.location.reload();
}, () => glossary.open());

function layout(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  stage.resize(window.innerWidth, window.innerHeight, dpr);
}

const anchorV = new Vector3();
const anchorOut = { x: 0, y: 0 };
function anchorCell(cell: number): { x: number; y: number } {
  anchorV.set(WX(cell), 0.9, WZ(cell));
  return stage.project(anchorV, anchorOut);
}

const loop = new Loop(() => scenes[current], (alpha, countIn) => {
  hud.update(scenes[current].hud(), scenes[current].tickMs, alpha, anchorCell);
  hud.setCountIn(countIn);
  stage.render();
});

const pick = new Vector3();
function toWorld(cx: number, cy: number): { x: number; y: number } {
  const hit = stage.groundPoint(cx, cy, scenes[current].pickY, pick);
  return hit ? { x: hit.x, y: hit.z } : { x: 9999, y: 9999 };
}

attachInput(canvas, toWorld, (i: Intent) => scenes[current].onInput(i), () => audio.unlock());

/** A 32x32 amber parcel on a cream square, generated at runtime. No .ico file. */
function favicon(): void {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d');
  if (!g) return;
  g.fillStyle = P.wall;
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = P.amber;
  g.fillRect(5, 8, 22, 17);
  g.fillStyle = P.ink;
  g.fillRect(5, 14, 22, 3);
  g.fillRect(14, 8, 4, 17);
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

const startCam = CAMERAS.hub;
stage.setCamera(startCam[0], startCam[1], startCam[2], startCam[3], startCam[4], startCam[5]);
stage.setView(views.hub);
layout();
favicon();
menu.setVisible(true);
scenes.hub.enter();
loop.start(performance.now());
