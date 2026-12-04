import { beforeAll, describe, expect, it } from 'vitest';
import type { Object3D } from 'three';
import { loadTestModels, stubApp, stubDocument } from './stub';

beforeAll(async () => {
  stubDocument();
  await loadTestModels();
});

function hasNaN(o: Object3D): boolean {
  if ([o.position.x, o.position.y, o.position.z, o.scale.x].some((v) => !Number.isFinite(v))) return true;
  return o.children.some(hasNaN);
}

describe('the console view builds and animates off real game state, with no GPU', () => {
  it('plays every level: replay, brief, a placed node, a wire, a run', async () => {
    const { FlowView3D } = await import('../src/three/flowview');
    const { FlowScene } = await import('../src/scenes/flow/scene');
    const { LEVELS } = await import('../src/scenes/flow/levels');
    const { slotX, slotZ } = await import('../src/scenes/flow/layout');
    const { app, store } = stubApp();
    const view = new FlowView3D();
    const scene = new FlowScene(app, view);
    for (let i = 0; i < LEVELS.length; i++) {
      store.markDone(LEVELS[Math.max(0, i - 1)].id);
      scene.openLevel(i);
      for (let t = 0; t < 2000 && scene.run.phase === 'intro'; t++) {
        scene.update();
        scene.render(0.5);
      }
      expect(scene.run.phase).toBe('brief');
      scene.closeBrief();
      const pick = scene.board.palette()[0];
      if (pick) {
        scene.board.select(pick);
        scene.onInput({ t: 'POINTER_DOWN', x: slotX(2), y: slotZ(3), right: false });
      }
      const trigger = scene.run.nodes[0];
      scene.onInput({ t: 'POINTER_DOWN', x: slotX(trigger.col), y: slotZ(trigger.row), right: false });
      scene.onInput({ t: 'POINTER_MOVE', x: slotX(2), y: slotZ(3), down: true });
      scene.render(0.2);
      scene.onInput({ t: 'POINTER_UP', x: slotX(2), y: slotZ(3) });
      scene.play();
      for (let t = 0; t < 3000 && scene.run.phase === 'run'; t++) {
        scene.update();
        scene.render(t % 2 ? 0.25 : 0.75);
      }
      expect(scene.run.phase).toBe('result');
      expect(hasNaN(view.group)).toBe(false);
    }
  });
});

describe('the title screen boots, reacts and launches a level, with no GPU', () => {
  it('runs the boot sequence, a hover, the request list and the launch zoom', async () => {
    const { FlowView3D } = await import('../src/three/flowview');
    const { HomeView3D } = await import('../src/three/homeview');
    const { FlowScene } = await import('../src/scenes/flow/scene');
    const { app } = stubApp();
    const home = new HomeView3D();
    const scene = new FlowScene(app, new FlowView3D(), home);
    scene.enter();
    expect(scene.run.phase).toBe('home');
    for (let t = 0; t < 120; t++) {
      if (t === 70) scene.focusMenu('start');
      scene.update();
      scene.render(t % 2 ? 0.3 : 0.8);
    }
    expect(scene.front.energy).toBeGreaterThan(0.8);
    scene.toMap();
    expect(scene.inFront()).toBe(true);
    scene.launch(0);
    for (let t = 0; t < 40 && scene.inFront(); t++) {
      scene.update();
      scene.render(0.5);
    }
    expect(scene.run.phase).toBe('intro');
    expect(hasNaN(home.group)).toBe(false);
  });
});

describe('the HUD props build and animate from the Blender models, with no GPU', () => {
  it('draws tray nodes, Patch and the stars, and reuses them frame to frame', async () => {
    const { PropsView } = await import('../src/three/props3d');
    type Prop = import('../src/core/props').Prop;
    const view = new PropsView();
    view.resize(1280, 720);
    const frame = (t: number): Prop[] => [
      { kind: 'node', key: 'tool:sendEmail', app: 'sendEmail', x: 900, y: 650, size: 72, hot: t > 10, on: t > 20, dim: false },
      { kind: 'node', key: 'tool:aiSort', app: 'aiSort', x: 990, y: 650, size: 72, hot: false, on: false, dim: true },
      { kind: 'guide', key: 'guide', x: 60, y: 640, size: 96, mood: t > 30 ? 'bad' : 'talk', talking: t % 2 === 0 },
      ...[0, 1, 2].map((k): Prop => ({ kind: 'star', key: `star:${k}`, x: 500 + k * 100, y: 300, size: 88, lit: k < 2, age: t - k * 12 })),
    ];
    for (let t = 0; t < 60; t++) view.sync(frame(t), t * 0.05, false);
    expect(view.count).toBe(6);
    view.sync([], 3, true);
    view.sync(frame(70), 3.5, true);
    expect(view.count).toBe(6);
    expect(hasNaN(view.scene)).toBe(false);
  });
});
