import { describe, expect, it } from 'vitest';
import { nullView } from '../src/core/views';
import { stubApp } from './stub';
import { HubScene } from '../src/scenes/hub';
import { LineScene } from '../src/scenes/line/scene';
import { FrontDeskScene } from '../src/scenes/frontdesk/scene';
import { PatchShopScene } from '../src/scenes/patchshop/scene';
import type { LineRun } from '../src/scenes/line/state';
import type { DeskState } from '../src/scenes/frontdesk/state';
import type { ShopState } from '../src/scenes/patchshop/state';
import type { Save } from '../src/core/storage';

const seeds = () => 20_260_101;

/** The board plane in world units: cell centres are whole numbers from the origin. */
const cellPoint = (col: number, row: number) => ({ x: col - 4, y: row - 2 });

describe('scenes drive their views and their heads-up model', () => {
  it('runs THE LINE through several waves of placement, repair and scoring', () => {
    const { app, store } = stubApp();
    const scene = new LineScene(app, nullView<LineRun>(), seeds);
    scene.enter();
    scene.onInput({ t: 'SELECT_TRAY', slot: 1 });
    const agent = cellPoint(2, 2);
    scene.onInput({ t: 'POINTER_MOVE', x: agent.x, y: agent.y, down: false });
    scene.onInput({ t: 'POINTER_DOWN', x: agent.x, y: agent.y, right: false });
    scene.onInput({ t: 'ROTATE' });
    scene.onInput({ t: 'SELECT_TRAY', slot: 0 });
    for (let c = 3; c <= 6; c++) {
      const a = cellPoint(c, 2);
      const b = cellPoint(c + 1, 2);
      scene.onInput({ t: 'POINTER_DOWN', x: a.x, y: a.y, right: false });
      scene.onInput({ t: 'POINTER_MOVE', x: b.x, y: b.y, down: true });
      scene.onInput({ t: 'POINTER_UP', x: b.x, y: b.y });
    }
    for (let t = 0; t < 600; t++) {
      scene.update();
      scene.render(0.5);
      scene.hud();
      if (t % 97 === 0) scene.onInput({ t: 'POINTER_DOWN', x: agent.x, y: agent.y, right: false });
    }
    const m = scene.hud();
    expect(m.tray?.length).toBe(9);
    expect(m.over.show).toBe(true);
    scene.onInput({ t: 'RESTART' });
    expect(scene.hud().over.show).toBe(false);
    scene.onInput({ t: 'BACK' });
    expect(store.data.runs.line).toBeGreaterThan(0);
    expect(store.data.terms).toContain('agent');
  });

  it('runs FRONT DESK including a drag into a slot', () => {
    const { app, store } = stubApp();
    const scene = new FrontDeskScene(app, nullView<DeskState>(), seeds);
    scene.enter();
    for (let t = 0; t < 900; t++) {
      scene.update();
      scene.render(0.25);
      scene.hud();
      if (t % 40 === 0) {
        scene.onInput({ t: 'POINTER_DOWN', x: -5.6, y: -0.75, right: false });
        scene.onInput({ t: 'POINTER_MOVE', x: -5.1, y: 2.3, down: true });
        scene.onInput({ t: 'POINTER_UP', x: -5.1, y: 2.3 });
      }
    }
    expect(store.data.runs.frontdesk).toBeGreaterThan(0);
    expect(scene.hud().over.title).toBe('DESK CLOSED');
  });

  it('runs PATCH SHOP including inspection and an accusation', () => {
    const { app, store } = stubApp();
    const scene = new PatchShopScene(app, nullView<ShopState>(), seeds);
    scene.enter();
    for (let t = 0; t < 900; t++) {
      scene.update();
      scene.render(0.75);
      scene.hud();
      if (t % 30 === 0) {
        scene.onInput({ t: 'POINTER_MOVE', x: -4.3, y: 0, down: false });
        scene.onInput({ t: 'POINTER_DOWN', x: -4.3, y: 0, right: false });
        scene.onInput({ t: 'ACTION' });
        scene.onInput({ t: 'POINTER_DOWN', x: -4.3, y: 0, right: false });
      }
    }
    expect(store.data.runs.patchshop).toBeGreaterThan(0);
    expect(scene.hud().ticket).toBeTruthy();
  });

  it('runs the hub and starts a mode from it', () => {
    const s = stubApp();
    const started: number[] = [];
    const scene = new HubScene(s.app, nullView<{ save: Save; t: number; hover: number }>(),
      (wx) => (Math.abs(wx + 5.4) < 2 ? 0 : Math.abs(wx) < 2 ? 1 : -1), (i) => started.push(i));
    scene.enter();
    for (let t = 0; t < 20; t++) {
      scene.update();
      scene.render(0.5);
    }
    expect(scene.hud().showStats).toBe(false);
    scene.onInput({ t: 'POINTER_MOVE', x: -5.4, y: 0, down: false });
    scene.onInput({ t: 'POINTER_DOWN', x: -5.4, y: 0, right: false });
    scene.onInput({ t: 'POINTER_DOWN', x: 0, y: 0, right: false });
    scene.onInput({ t: 'RESTART' });
    expect(started).toEqual([0, 1, 0]);
  });
});
