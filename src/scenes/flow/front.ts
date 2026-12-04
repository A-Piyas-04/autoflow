/**
 * The title screen's state. It lives in the simulation so the 3D view can animate off
 * ticks alone: no wall clock, no randomness, the same boot sequence every time.
 */
export type MenuFocus = 'start' | 'requests' | 'settings' | 'level' | null;

export type Front = {
  /** Ticks since the title screen opened. Drives the boot sequence and every idle motion. */
  tick: number;
  /** What the pointer is over. The machine in the background reacts to it. */
  focus: MenuFocus;
  /** Pointer position across the screen, -1..1, for parallax. */
  look: { x: number; y: number };
  /** How hard the machine is working, eased towards what the focus asks for. */
  energy: number;
  prevEnergy: number;
  /** Ticks left in the launch zoom; 0 when not launching. */
  leave: number;
  /** The level that opens when the zoom ends. */
  target: number;
  /** Bumped when the title screen opens again, so the boot sequence replays. */
  boot: number;
};

export const LEAVE_TICKS = 18;
/** The boot sequence: logo, then machine, then menu. After this the screen idles. */
export const BOOT_TICKS = 60;

export const newFront = (): Front => ({
  tick: 0, focus: null, look: { x: 0, y: 0 }, energy: 0.3, prevEnergy: 0.3, leave: 0, target: 0, boot: 0,
});

const WANT: Record<string, number> = { start: 1, requests: 0.6, settings: 0.45, level: 0.8, none: 0.3 };

/** One tick. Returns true on the tick the launch zoom finishes. */
export function stepFront(f: Front): boolean {
  f.tick++;
  f.prevEnergy = f.energy;
  const want = f.leave > 0 ? 1.8 : WANT[f.focus ?? 'none'];
  f.energy += (want - f.energy) * 0.12;
  if (f.leave <= 0) return false;
  f.leave--;
  return f.leave === 0;
}

export function rebootFront(f: Front): void {
  f.tick = 0;
  f.leave = 0;
  f.focus = null;
  f.boot++;
}
