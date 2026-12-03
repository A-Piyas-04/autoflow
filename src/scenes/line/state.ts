import { LAYOUT } from '../../art/palette';
import { Rng } from '../../core/rng';
import { newBanner, showBanner } from '../../ui/banner';
import type { BannerState, Tip } from '../../ui/banner';
import { CELLS, INLET, OUTLET, idx, makeGrid } from './grid';
import type { LineState } from './grid';
import { TRAY_ORDER } from './machines';
import type { MachineId } from './machines';
import { newGlitch, schedule } from './glitch';
import type { GlitchState } from './glitch';
import { newScore } from './score';
import type { ScoreState } from './score';
import { newSpawner, refill } from './spawner';
import type { SpawnState } from './spawner';
import { newTutorial } from './tutorial';
import type { TutorialState } from './tutorial';
import { TRAY_GRANTS, waveConfig } from './waves';
import type { WaveConfig } from './waves';

export type Particle = { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; ttl: number; colour: string };

const FX_POOL = 48;

export type LineRun = {
  grid: LineState;
  score: ScoreState;
  sp: SpawnState;
  glitch: GlitchState;
  rng: Rng;
  wave: number;
  cfg: WaveConfig;
  /** Simulated milliseconds since the run began; the only clock the scene uses. */
  clockMs: number;
  waveMs: number;
  counts: Partial<Record<MachineId, number>>;
  blocked: number;
  selected: MachineId;
  cursor: number;
  /** The cell the tutorial is pointing at, or -1. Never read by the simulation. */
  focus: number;
  /** Non-null only while the guided first run is open. */
  tutorial: TutorialState | null;
  px: number;
  py: number;
  phase: 'run' | 'over';
  banner: BannerState;
  tip: Tip;
  shake: number;
  vignette: number;
  fx: Particle[];
  fxNext: number;
  painting: boolean;
  paintFrom: number;
  chromeDirty: boolean;
  newBest: boolean;
};

function pool(): Particle[] {
  const out: Particle[] = [];
  for (let i = 0; i < FX_POOL; i++) out.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, at: 0, ttl: 0, colour: '' });
  return out;
}

export function newRun(seed: number, teaching = false): LineRun {
  const cfg = waveConfig(1);
  const run: LineRun = {
    grid: makeGrid(),
    score: newScore(),
    sp: newSpawner(),
    glitch: newGlitch(),
    rng: new Rng(seed),
    wave: 1,
    cfg,
    clockMs: 0,
    waveMs: 0,
    counts: {},
    blocked: 0,
    selected: teaching ? 'belt' : 'agent',
    cursor: -1,
    focus: -1,
    tutorial: teaching ? newTutorial() : null,
    px: 0,
    py: 0,
    phase: 'run',
    banner: newBanner(),
    tip: { left: 0, text: '', cell: -1 },
    shake: 0,
    vignette: 0,
    fx: pool(),
    fxNext: 0,
    painting: false,
    paintFrom: -1,
    chromeDirty: true,
    newBest: false,
  };
  // The tutorial has the player lay the first belt themselves, so it starts bare.
  if (!teaching) {
    layStartingBelts(run);
    showBanner(run.banner, 'WAVE 1', 'DROP AN AGENT ON THE LINE');
  }
  grantTray(run, 1);
  refill(run.sp, cfg, run.rng);
  schedule(run.glitch, cfg, run.rng, 0);
  return run;
}

/**
 * The line exists before the player does: belts are unlimited, so wave 1 asks exactly one
 * thing of a new player - drop an Agent on it. Everything after that is their routing.
 */
function layStartingBelts(run: LineRun): void {
  for (let col = 1; col < LAYOUT.cols - 1; col++) {
    const cell = run.grid.cells[idx(col, 2)];
    cell.kind = 'machine';
    cell.machine = 'belt';
    cell.dir = 0;
  }
}

export function grantTray(run: LineRun, wave: number): void {
  const grant = TRAY_GRANTS[wave];
  if (!grant) return;
  for (const id of TRAY_ORDER) {
    const n = grant[id];
    if (n) run.counts[id] = (run.counts[id] ?? 0) + n;
  }
}

/** Crates land only on empty cells, never on the inlet, outlet or a built machine. */
export function addCrates(run: LineRun, target: number): void {
  while (run.blocked < target) {
    const free: number[] = [];
    for (let i = 0; i < CELLS; i++) {
      if (i === INLET || i === OUTLET) continue;
      if (run.grid.cells[i].kind === 'empty' && run.grid.cells[i].parcel === null) free.push(i);
    }
    if (free.length === 0) return;
    run.grid.cells[run.rng.pick(free)].kind = 'blocked';
    run.blocked++;
    run.chromeDirty = true;
  }
}

/** A burst of confetti blocks at a board position, in world units. */
export function burst(run: LineRun, x: number, z: number, colour: string, n: number): void {
  for (let i = 0; i < n; i++) {
    const p = run.fx[run.fxNext];
    run.fxNext = (run.fxNext + 1) % run.fx.length;
    const a = run.rng.range(0, Math.PI * 2);
    const sp = run.rng.range(0.0006, 0.0018);
    p.x = x;
    p.z = z;
    p.y = 0;
    p.vx = Math.cos(a) * sp;
    p.vz = Math.sin(a) * sp;
    p.vy = run.rng.range(0.0016, 0.0032);
    p.at = run.clockMs;
    p.ttl = 620;
    p.colour = colour;
  }
}
