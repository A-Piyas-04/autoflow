import { P } from './palette';
import type { Ctx } from './shapes';
import { circle, isoBox, outline, roundRect, vGrad } from './shapes';

/** All a draw function may know. No state is mutated and no palette hex appears here. */
export type Vis = {
  /** 0 right, 1 down, 2 left, 3 up. */
  dir: number;
  holding: boolean;
  /** 0..1 looping phase, driven by the renderer clock. */
  t: number;
  lamp: string;
};

const BODY = 68;

function body(ctx: Ctx, x: number, y: number, s: number, face: string, top: string): number {
  const b = (s - BODY) / 2;
  isoBox(ctx, x + b, y + b + 4, BODY, BODY - 8, top, face);
  return b;
}

/** The output spout, drawn on the facing edge so rotation reads at a glance. */
function nozzle(ctx: Ctx, x: number, y: number, s: number, dir: number, colour = P.amber): void {
  ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  ctx.rotate((dir * Math.PI) / 2);
  roundRect(ctx, s / 2 - 16, -7, 14, 14, 4);
  ctx.fillStyle = colour;
  ctx.fill();
  outline(ctx);
  ctx.restore();
}

export function drawBelt(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  ctx.rotate((v.dir * Math.PI) / 2);
  roundRect(ctx, -s / 2 + 6, -26, s - 12, 52, 10);
  ctx.fillStyle = vGrad(ctx, -26, 52, P.slate600, P.slate700);
  ctx.fill();
  outline(ctx);
  ctx.save();
  roundRect(ctx, -s / 2 + 6, -26, s - 12, 52, 10);
  ctx.clip();
  ctx.strokeStyle = P.slate800;
  ctx.lineWidth = 6;
  const span = s - 12;
  const off = v.t * 24;
  for (let i = -2; i < 6; i++) {
    const gx = -s / 2 + 6 + ((i * 24 + off) % (span + 48));
    ctx.beginPath();
    ctx.moveTo(gx - 8, -16);
    ctx.lineTo(gx + 4, 0);
    ctx.lineTo(gx - 8, 16);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

export function drawAgent(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  const b = body(ctx, x, y, s, P.slate600, P.slate700);
  const cx = x + s / 2;
  const cy = y + b + 32;
  circle(ctx, cx, cy, 16, P.cream);
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  outline(ctx);
  const blink = v.holding ? Math.abs(Math.sin(v.t * Math.PI * 2)) : 1;
  circle(ctx, cx, cy, 7 * blink + 1, P.ink);
  circle(ctx, cx + 3, cy - 3 * blink, 2.5 * blink, P.white);
  roundRect(ctx, cx - 3, y + b + 2, 6, 10, 3);
  ctx.fillStyle = P.amber;
  ctx.fill();
  outline(ctx);
  nozzle(ctx, x, y, s, v.dir);
}

export function drawCabinet(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  const b = body(ctx, x, y, s, P.cream, P.grey);
  const slide = v.holding ? 10 : 0;
  for (let i = 0; i < 2; i++) {
    roundRect(ctx, x + b + 8 + slide * (1 - i), y + b + 12 + i * 24, BODY - 16, 18, 4);
    ctx.fillStyle = P.cream;
    ctx.fill();
    outline(ctx);
    roundRect(ctx, x + b + 26 + slide * (1 - i), y + b + 18 + i * 24, 20, 5, 2);
    ctx.fillStyle = P.ink;
    ctx.fill();
  }
  nozzle(ctx, x, y, s, v.dir);
}

export function drawGate(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  const b = body(ctx, x, y, s, P.slate600, P.slate800);
  ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  ctx.rotate((v.dir * Math.PI) / 2);
  ctx.strokeStyle = P.cream;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(4, -16);
  ctx.moveTo(-20, 0);
  ctx.lineTo(4, 16);
  ctx.stroke();
  ctx.restore();
  circle(ctx, x + s / 2, y + b + 14, 9, v.lamp);
  ctx.beginPath();
  ctx.arc(x + s / 2, y + b + 14, 9, 0, Math.PI * 2);
  outline(ctx);
  nozzle(ctx, x, y, s, (v.dir + 3) % 4, v.lamp);
  nozzle(ctx, x, y, s, (v.dir + 1) % 4, P.slate600);
}

export function drawLibrary(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  const b = body(ctx, x, y, s, P.slate600, P.slate700);
  const cols = [P.red, P.blue, P.green];
  for (let i = 0; i < 3; i++) {
    const lit = v.holding && i === Math.floor(v.t * 3) % 3;
    roundRect(ctx, x + b + 10 + i * 17, y + b + 14 + (lit ? -4 : 0), 13, 36, 3);
    ctx.fillStyle = cols[i];
    ctx.fill();
    outline(ctx);
  }
  roundRect(ctx, x + b + 6, y + b + 50, BODY - 12, 8, 3);
  ctx.fillStyle = P.cream;
  ctx.fill();
  outline(ctx);
  nozzle(ctx, x, y, s, v.dir);
}

export function drawClock(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  body(ctx, x, y, s, P.slate600, P.slate700);
  const cx = x + s / 2;
  const cy = y + s / 2;
  circle(ctx, cx, cy, 24, P.cream);
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  outline(ctx);
  const a = v.t * Math.PI * 2 - Math.PI / 2;
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
  ctx.stroke();
  circle(ctx, cx, cy, 3, P.amberDark);
  nozzle(ctx, x, y, s, v.dir);
}

export function drawDesk(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  const b = body(ctx, x, y, s, P.cream, P.amberDark);
  roundRect(ctx, x + b + 6, y + b + 30, BODY - 12, 12, 3);
  ctx.fillStyle = P.cream;
  ctx.fill();
  outline(ctx);
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + b + 48, y + b + 30);
  ctx.quadraticCurveTo(x + b + 54, y + b + 14, x + b + 42, y + b + 12);
  ctx.stroke();
  circle(ctx, x + b + 40, y + b + 12, 7, v.holding ? P.amber : P.slate600);
  nozzle(ctx, x, y, s, v.dir);
}

export function drawDispatcher(ctx: Ctx, x: number, y: number, s: number, v: Vis): void {
  const b = body(ctx, x, y, s, P.slate600, P.slate800);
  const cx = x + s / 2;
  const cy = y + b + 34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = P.cream;
  ctx.fill();
  outline(ctx);
  circle(ctx, 0, 0, 4, P.amberDark);
  ctx.restore();
  const pulse = 10 + ((v.t * 18) % 18);
  ctx.globalAlpha = 1 - ((v.t * 18) % 18) / 18;
  ctx.beginPath();
  ctx.arc(cx, cy - 10, pulse, 0, Math.PI * 2);
  ctx.strokeStyle = P.amber;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function drawBin(ctx: Ctx, x: number, y: number, s: number, _v: Vis): void {
  const b = (s - BODY) / 2;
  ctx.beginPath();
  ctx.moveTo(x + b + 10, y + b + 14);
  ctx.lineTo(x + b + BODY - 10, y + b + 14);
  ctx.lineTo(x + b + BODY - 18, y + b + BODY - 8);
  ctx.lineTo(x + b + 18, y + b + BODY - 8);
  ctx.closePath();
  ctx.fillStyle = P.slate600;
  ctx.fill();
  outline(ctx);
  roundRect(ctx, x + b + 4, y + b + 6, BODY - 8, 10, 4);
  ctx.fillStyle = P.grey;
  ctx.fill();
  outline(ctx);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + b + 22 + i * 12, y + b + 22);
    ctx.lineTo(x + b + 20 + i * 12, y + b + BODY - 14);
    ctx.strokeStyle = P.slate800;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

/** The draw table: machine id -> its one draw function. */
export const DRAW_MACHINE = {
  belt: drawBelt,
  agent: drawAgent,
  cabinet: drawCabinet,
  gate: drawGate,
  library: drawLibrary,
  clock: drawClock,
  desk: drawDesk,
  dispatcher: drawDispatcher,
  bin: drawBin,
} as const;
