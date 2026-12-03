import { LAYOUT, P } from '../art/palette';
import type { Ctx } from '../art/shapes';
import { outline, roundRect, text } from '../art/shapes';
import { DRAW_MACHINE } from '../art/machines';
import type { Vis } from '../art/machines';
import { TRAY_ORDER, machine } from '../scenes/line/machines';
import type { MachineId } from '../scenes/line/machines';

export const TRAY_Y = LAYOUT.height - LAYOUT.trayH;
const SLOT_W = 104;
const SLOT_H = 84;
const GAP = 8;
const THUMB = 0.62;

export type TrayModel = {
  counts: Readonly<Partial<Record<MachineId, number>>>;
  selected: MachineId;
  /** Narrow viewports wrap the tray onto two rows. */
  twoRows: boolean;
};

export function trayRect(slot: number, twoRows: boolean): { x: number; y: number; w: number; h: number } {
  const perRow = twoRows ? Math.ceil(TRAY_ORDER.length / 2) : TRAY_ORDER.length;
  const row = twoRows ? Math.floor(slot / perRow) : 0;
  const col = twoRows ? slot % perRow : slot;
  const h = twoRows ? (SLOT_H - GAP) / 2 : SLOT_H;
  const total = perRow * SLOT_W + (perRow - 1) * GAP;
  const x0 = (LAYOUT.width - total) / 2;
  return { x: x0 + col * (SLOT_W + GAP), y: TRAY_Y + 14 + row * (h + GAP), w: SLOT_W, h };
}

export function trayHit(x: number, y: number, twoRows: boolean): MachineId | null {
  for (let i = 0; i < TRAY_ORDER.length; i++) {
    const r = trayRect(i, twoRows);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return TRAY_ORDER[i];
  }
  return null;
}

const vis: Vis = { dir: 0, holding: false, t: 0, lamp: P.amber };

export function drawTray(ctx: Ctx, m: TrayModel, t: number): void {
  ctx.fillStyle = P.slate800;
  ctx.fillRect(0, TRAY_Y, LAYOUT.width, LAYOUT.trayH);
  ctx.fillStyle = P.ink;
  ctx.fillRect(0, TRAY_Y, LAYOUT.width, 2);

  for (let i = 0; i < TRAY_ORDER.length; i++) {
    const id = TRAY_ORDER[i];
    const def = machine(id);
    const count = def.infinite ? Infinity : m.counts[id] ?? 0;
    const r = trayRect(i, m.twoRows);
    const on = m.selected === id;
    const empty = count <= 0;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fillStyle = on ? P.slate600 : P.slate700;
    ctx.globalAlpha = empty ? 0.45 : 1;
    ctx.fill();
    ctx.strokeStyle = on ? P.amber : P.ink;
    ctx.lineWidth = on ? 3 : 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(r.x + r.w / 2 - (LAYOUT.cell * THUMB) / 2, r.y + 2);
    ctx.scale(THUMB, THUMB);
    vis.t = t;
    DRAW_MACHINE[id](ctx, 0, 0, LAYOUT.cell, vis);
    ctx.restore();

    text(ctx, def.label, r.x + r.w / 2, r.y + r.h - 12, 12, on ? P.cream : P.grey, 'center', 800, 0.8);
    text(ctx, String(i + 1), r.x + 10, r.y + 12, 12, P.grey, 'left', 800);
    const label = def.infinite ? '∞' : String(count);
    text(ctx, label, r.x + r.w - 10, r.y + 12, 13, empty ? P.red : P.amber, 'right', 800);
    ctx.globalAlpha = 1;
  }
  ctx.lineWidth = 2;
}
