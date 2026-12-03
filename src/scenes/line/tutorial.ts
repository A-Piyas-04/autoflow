import { CELLS, COLS, INLET, OUTLET, idx, neighbour, rowOf } from './grid';
import type { LineState } from './grid';
import type { MachineId } from './machines';
import type { LineRun } from './state';
import { waveConfig } from './waves';

/** How long a finished step holds, with its tick mark up, before the next one opens. */
const SETTLE_MS = 1100;

export type TutorialStep = {
  readonly id: string;
  /** One imperative word: what kind of thing this step wants. */
  readonly cue: string;
  readonly title: string;
  readonly body: string;
  /** Work only arrives when a step asks for it, so nobody fails while reading. */
  readonly flow: boolean;
  /** A step the player closes themselves, because the board cannot finish it for them. */
  readonly manual: boolean;
  focus(s: LineState): number;
  /** The tray button to call attention to while this step is open. */
  want?(run: LineRun): MachineId | null;
  done(run: LineRun, t: TutorialState): boolean;
  /** Set the board up for this step: a harder wave, a spare part, a planted fault. */
  prepare?(run: LineRun, t: TutorialState): void;
};

/** `mark` is whatever the open step needed to remember about the board when it opened. */
export type TutorialState = { step: number; opened: number; settle: number; mark: number };

export const newTutorial = (): TutorialState => ({ step: 0, opened: -1, settle: 0, mark: 0 });

/** The cells a parcel would actually visit, following each machine's facing. */
export function pathCells(s: LineState): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  let at = INLET;
  for (let n = 0; n < CELLS; n++) {
    if (seen.has(at)) break;
    seen.add(at);
    out.push(at);
    if (s.cells[at].kind === 'outlet') break;
    const next = neighbour(at, s.cells[at].dir);
    if (next < 0) break;
    const k = s.cells[next].kind;
    if (k !== 'machine' && k !== 'outlet') break;
    at = next;
  }
  return out;
}

export const pathReachesDock = (s: LineState): boolean => pathCells(s).includes(OUTLET);

export const pathHas = (s: LineState, id: MachineId): boolean =>
  pathCells(s).some((i) => s.cells[i].machine === id);

/** True when these machines sit on the path in this order, whatever lies between them. */
export function pathChain(s: LineState, ids: readonly MachineId[]): boolean {
  let k = 0;
  for (const i of pathCells(s)) {
    if (s.cells[i].machine === ids[k]) k++;
    if (k === ids.length) return true;
  }
  return false;
}

/** The first hole in the inlet's row: where the next belt wants to go. */
function firstGap(s: LineState): number {
  const row = rowOf(INLET);
  for (let c = 1; c < COLS; c++) {
    const i = idx(c, row);
    if (s.cells[i].kind === 'empty') return i;
  }
  return OUTLET;
}

/** Somewhere along the built line, for the ring to sit while they pick a machine. */
function midPath(s: LineState): number {
  const path = pathCells(s);
  return path.length > 2 ? path[Math.floor(path.length / 2)] : INLET;
}

const faultCell = (s: LineState): number =>
  s.cells.findIndex((c) => c.fault !== null);

const noFaults = (run: LineRun): boolean => !run.grid.cells.some((c) => c.fault !== null);

const markScore = (run: LineRun, t: TutorialState): void => {
  t.mark = run.score.score;
};

/**
 * Clears the line. A machine cannot be dropped on a cell a parcel is sitting on, so a
 * step that asks the player to build starts from an empty belt rather than letting them
 * click a tile that silently refuses them.
 */
function calm(run: LineRun): void {
  for (const c of run.grid.cells) c.parcel = null;
  run.grid.parcels.length = 0;
  run.grid.jamTicks = 0;
  run.grid.jamStruck = false;
  run.sp.since = 0;
  run.sp.pending = 0;
}

/** Wave 2 is where an order stops being one stamp and becomes a chain of three. */
function openChainStep(run: LineRun, t: TutorialState): void {
  t.mark = run.score.score;
  run.wave = 2;
  run.cfg = waveConfig(2);
  run.counts.cabinet = (run.counts.cabinet ?? 0) + 2;
  run.counts.dispatcher = (run.counts.dispatcher ?? 0) + 2;
}

/** Breaks the first machine that can break, so the repair step has something to repair. */
function plantFault(run: LineRun): void {
  const at = pathCells(run.grid).find((i) => {
    const c = run.grid.cells[i];
    return c.kind === 'machine' && c.machine !== null && c.machine !== 'belt';
  });
  if (at === undefined) return;
  run.grid.cells[at].fault = 'STALL';
  run.grid.cells[at].taps = 0;
}

/**
 * Eight beats, and six of them are something the player does. The order is deliberate:
 * they build before they are told why, they are shown a failure before it can cost them
 * anything, and every lesson lands on a board they built themselves.
 */
export const STEPS: readonly TutorialStep[] = [
  {
    id: 'belt', cue: 'DRAG', title: 'BUILD THE LINE',
    body: 'Work comes out of the mailbox and has to reach the dock. Press the tile next to the mailbox and drag all the way across.',
    flow: false, manual: false, focus: firstGap, want: () => 'belt',
    done: (run) => pathReachesDock(run.grid),
  },
  {
    id: 'watch', cue: 'WATCH', title: 'SEND THE FIRST ONE',
    body: 'An order is on its way. Follow it along the belt.',
    flow: true, manual: false, focus: () => OUTLET, done: (run) => run.score.resolved > 0,
  },
  {
    id: 'read', cue: 'READ', title: 'IT ARRIVED UNFINISHED',
    body: 'Look at the sticker: ◆ EXTRACT is still hollow. A belt moves work, it never does work — and unfinished work scores nothing.',
    flow: false, manual: true, focus: () => OUTLET, done: () => true,
  },
  {
    id: 'agent', cue: 'PLACE', title: 'PUT A MACHINE ON IT',
    body: 'The AGENT reads a message and stamps ◆ EXTRACT. Pick it from the tray below, then click any belt tile to drop it in.',
    flow: false, manual: false, focus: midPath, want: () => 'agent',
    done: (run) => pathHas(run.grid, 'agent'),
  },
  {
    id: 'score', cue: 'WATCH', title: 'NOW IT COUNTS',
    body: 'Same order, same line, one machine. Send it again.',
    flow: true, manual: false, focus: () => OUTLET, done: (run) => run.score.score > 0,
  },
  {
    id: 'chain', cue: 'BUILD', title: 'ORDERS GET LONGER',
    body: 'From here an order wants three chips, in order: ◆ EXTRACT, ■ RECORD, ▲ REPLY. Put a CABINET after the agent, then a DISPATCHER — it stamps ▲ REPLY and sends, so it ends the line.',
    flow: false, manual: false, focus: midPath, prepare: openChainStep,
    want: (run) => (pathHas(run.grid, 'cabinet') ? 'dispatcher' : 'cabinet'),
    done: (run) => pathChain(run.grid, ['agent', 'cabinet', 'dispatcher']),
  },
  {
    id: 'proof', cue: 'WATCH', title: 'THREE STAMPS, ONE PASS',
    body: 'Every chip fills in as it goes. That is the whole trick: one machine per step of the job, in the order the job wants them.',
    flow: true, manual: false, focus: () => OUTLET, prepare: markScore,
    done: (run, t) => run.score.score > t.mark,
  },
  {
    id: 'glitch', cue: 'FIX', title: 'MACHINES BREAK',
    body: 'That one has stalled, and the work behind it is backing up. Click it twice to clear the fault.',
    flow: true, manual: false, focus: faultCell, prepare: plantFault, done: noFaults,
  },
  {
    id: 'ready', cue: 'GO', title: 'THAT IS THE WHOLE JOB',
    body: 'R rotates, X removes. Three strikes ends a run: one for work that arrives unfinished, one if the mailbox jams. Every wave is faster and brings a new machine.',
    flow: true, manual: true, focus: () => -1, done: () => true,
  },
];

export const stepOf = (t: TutorialState): TutorialStep => STEPS[Math.min(t.step, STEPS.length - 1)];

export const tutorialOver = (t: TutorialState): boolean => t.step >= STEPS.length;

/** Does work arrive this tick? Only if the open step asked for it. */
export const flowing = (t: TutorialState): boolean => !tutorialOver(t) && stepOf(t).flow;

export const settled = (t: TutorialState): boolean => t.settle > 0;

/**
 * Opens a step, then watches for its condition. A finished step lingers for a beat with
 * its tick mark showing, which is the difference between "I did that" and "it flickered".
 */
export function teachTick(run: LineRun, t: TutorialState, dt: number): void {
  if (t.settle > 0) {
    t.settle -= dt;
    if (t.settle <= 0) t.step++;
  }
  if (tutorialOver(t)) {
    run.focus = -1;
    return;
  }
  // A step sets its board up the moment it opens, before anyone can look at the card:
  // the parts it asks for are already in the tray and its fault is already planted.
  const step = stepOf(t);
  if (t.opened !== t.step) {
    t.opened = t.step;
    if (!step.flow) calm(run);
    step.prepare?.(run, t);
  }
  run.focus = step.focus(run.grid);
  if (t.settle <= 0 && !step.manual && step.done(run, t)) t.settle = SETTLE_MS;
}

/** The NEXT button: the only way past a step the board cannot finish for you. */
export function teachNext(t: TutorialState): void {
  if (t.settle <= 0) t.step++;
}

/** Which tray button the open step is talking about, if any. */
export function wanted(run: LineRun, t: TutorialState): MachineId | null {
  if (tutorialOver(t) || settled(t)) return null;
  return stepOf(t).want?.(run) ?? null;
}
