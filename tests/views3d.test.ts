import { beforeAll, describe, expect, it } from 'vitest';
import { Group, Object3D } from 'three';
import { loadTestModels, stubApp, stubDocument } from './stub';

beforeAll(async () => {
  stubDocument();
  await loadTestModels();
});

/** Counts everything in a scene graph, which is also a cheap "did it build" assertion. */
function count(o: Object3D): number {
  let n = 1;
  for (const c of o.children) n += count(c);
  return n;
}

function hasNaN(o: Object3D): boolean {
  if ([o.position.x, o.position.y, o.position.z, o.scale.x, o.rotation.y].some((v) => !Number.isFinite(v))) return true;
  return o.children.some(hasNaN);
}

describe('the 3D views build and animate off real game state', () => {
  it('stages the whole board, every machine, parcels and faults', async () => {
    const { LineView3D } = await import('../src/three/lineview');
    const { LineScene } = await import('../src/scenes/line/scene');
    const { MACHINE_LIST } = await import('../src/scenes/line/machines');
    const view = new LineView3D();
    expect(count(view.group)).toBeGreaterThan(100);

    const { app } = stubApp();
    const scene = new LineScene(app, view, () => 7);
    scene.enter();
    // Put one of every machine on the board, then let the run play out against the view.
    for (let i = 0; i < MACHINE_LIST.length; i++) {
      scene.onInput({ t: 'SELECT_TRAY', slot: i });
      const x = (i % 7) - 3;
      const y = i < 7 ? -2 : -1;
      scene.onInput({ t: 'POINTER_MOVE', x, y, down: false });
      scene.onInput({ t: 'POINTER_DOWN', x, y, right: false });
      scene.onInput({ t: 'ROTATE' });
      scene.onInput({ t: 'CYCLE' });
    }
    for (let t = 0; t < 400; t++) {
      scene.update();
      scene.render((t % 4) / 4);
    }
    expect(hasNaN(view.group)).toBe(false);
    expect(count(view.group)).toBeGreaterThan(100);
  });

  it('stages the front desk and moves cards through it', async () => {
    const { DeskView3D } = await import('../src/three/deskview');
    const { FrontDeskScene } = await import('../src/scenes/frontdesk/scene');
    const view = new DeskView3D();
    const { app } = stubApp();
    const scene = new FrontDeskScene(app, view, () => 3);
    scene.enter();
    for (let t = 0; t < 500; t++) {
      scene.update();
      scene.render(0.5);
      if (t % 37 === 0) {
        scene.onInput({ t: 'POINTER_DOWN', x: -5.6, y: -0.75, right: false });
        scene.onInput({ t: 'POINTER_MOVE', x: 1.7, y: 2.3, down: true });
        scene.onInput({ t: 'POINTER_UP', x: 1.7, y: 2.3 });
      }
    }
    expect(hasNaN(view.group)).toBe(false);
  });

  it('stages the patch shop and reveals inspections', async () => {
    const { ShopView3D } = await import('../src/three/shopview');
    const { PatchShopScene } = await import('../src/scenes/patchshop/scene');
    const view = new ShopView3D();
    const { app } = stubApp();
    const scene = new PatchShopScene(app, view, () => 11);
    scene.enter();
    for (let t = 0; t < 500; t++) {
      scene.update();
      scene.render(0.5);
      if (t % 23 === 0) {
        scene.onInput({ t: 'POINTER_MOVE', x: (t % 5) * 2 - 4.3, y: 0, down: false });
        scene.onInput({ t: 'POINTER_DOWN', x: (t % 5) * 2 - 4.3, y: 0, right: false });
      }
    }
    expect(hasNaN(view.group)).toBe(false);
  });

  it('stages the town and dresses each shop by its best score', async () => {
    const { HubView3D, SPOTS, TIERS } = await import('../src/three/hub3d');
    const view = new HubView3D();
    const { app } = stubApp();
    const model = { save: app.save, t: 0, hover: -1 };
    view.sync(model);
    const plain = count(view.group);
    app.save.best.line = TIERS[TIERS.length - 1];
    for (let t = 0; t < 60; t++) {
      model.t = t / 4;
      model.hover = t % SPOTS.length;
      view.sync(model);
    }
    expect(count(view.group)).toBe(plain);
    expect(hasNaN(view.group)).toBe(false);
    expect(view.group).toBeInstanceOf(Group);
  });
});
