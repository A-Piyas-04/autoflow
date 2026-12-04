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
import { SHOTS } from './three/shots';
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
import { MODEL_URL, loadModels } from './three/models';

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

let current: SceneId = 'hub';
const app: SceneCtx = {
  audio,
  store,
  save: store.data,
  goto(id) {
    if (id === current) return;
    scenes[current].exit();
    current = id;
    stage.setShot(SHOTS[id]);
    stage.setView(views[id]);
    layout();
    menu.setVisible(id === 'hub');
    scenes[id].enter();
    loop.resumeNow(performance.now());
  },
  openGlossary: () => glossary.open(),
  reducedMotion: () => store.data.options.reducedMotion || motionQuery.matches,
};

try {
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`${MODEL_URL}: HTTP ${res.status}`);
  await loadModels(await res.arrayBuffer());
} catch (err) {
  uiHost.textContent = 'AUTOFLOW could not load its models. Reload the page to try again.';
  throw err;
}

const seed = (): number => (Date.now() ^ (performance.now() * 1000)) >>> 0;
const lineView = new LineView3D();
const deskView = new DeskView3D();
const shopView = new ShopView3D();
const hubView = new HubView3D();
const views: Record<SceneId, typeof hubView.group> = {
  hub: hubView.group, line: lineView.group, tutorial: lineView.group,
  frontdesk: deskView.group, patchshop: shopView.group,
};

/** Which shop a point on the street belongs to, or -1. See HUB_FOOTPRINT. */
function spotAt(wx: number, wz: number): number {
  if (wz > HUB_FOOTPRINT.front || wz < -HUB_FOOTPRINT.back) return -1;
  for (let i = 0; i < SPOTS.length; i++) {
    if (Math.abs(wx - SPOTS[i].x) <= HUB_FOOTPRINT.w) return i;
  }
  return -1;
}

/** A player who has never finished the tutorial gets it instead of a cold first run. */
const routeTo = (mode: SceneId): SceneId =>
  mode === 'line' && !store.data.seen.tutorial ? 'tutorial' : mode;

const scenes: Record<SceneId, Scene> = {
  hub: new HubScene(app, hubView, spotAt, (i) => app.goto(routeTo(SPOTS[i].mode))),
  line: new LineScene(app, lineView, seed),
  tutorial: new LineScene(app, lineView, seed, 'tutorial'),
  frontdesk: new FrontDeskScene(app, deskView, seed),
  patchshop: new PatchShopScene(app, shopView, seed),
};

const hud = new Hud(uiHost, (i) => scenes[current].onInput(i));
const menu = new Menu(uiHost, store.data, () => app.goto(routeTo('line')), () => app.goto('tutorial'), (id) => {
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

const loop = new Loop(() => scenes[current], (alpha, countIn, fps) => {
  hud.update(scenes[current].hud(), scenes[current].tickMs, alpha, anchorCell);
  hud.setCountIn(countIn);
  stage.quality(fps);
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

stage.setShot(SHOTS.hub);
stage.setView(views.hub);
layout();
favicon();
menu.setVisible(true);
scenes.hub.enter();
loop.start(performance.now());
