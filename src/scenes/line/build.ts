import type { SceneCtx } from '../../core/scene';
import { TIP_MS } from '../../ui/banner';
import { kindsAtWave } from '../../data/kinds';
import { term } from '../../data/terms';
import type { Dir } from './grid';
import { machine } from './machines';
import type { MachineId } from './machines';
import type { LineRun } from './state';

/** One tooltip per machine type, the first time it is ever placed. Then silence. */
function teach(run: LineRun, app: SceneCtx, id: string | null, at: number): void {
  if (id === null) return;
  const t = term(id);
  if (!t) return;
  app.store.markTerm(id);
  if (app.store.firstSighting(id)) run.tip = { left: TIP_MS, text: t.tip, cell: at };
}

export const isBelt = (run: LineRun, at: number): boolean => {
  const cell = run.grid.cells[at];
  return cell.machine !== null && machine(cell.machine).infinite;
};

/**
 * Places a machine, paying for it from the tray. A machine may be dropped straight onto a
 * belt, because belts are unlimited; anything else needs an empty cell.
 */
export function placeMachine(run: LineRun, app: SceneCtx, at: number, id: MachineId, dir: Dir): void {
  const cell = run.grid.cells[at];
  const def = machine(id);
  if (cell.kind === 'machine' && cell.machine !== null) {
    if (cell.machine === id) {
      cell.dir = dir;
      return;
    }
    if (!isBelt(run, at) || cell.parcel !== null) return;
  } else if (cell.kind !== 'empty') {
    return;
  }
  if (!def.infinite) {
    const have = run.counts[id] ?? 0;
    if (have <= 0) return;
    run.counts[id] = have - 1;
  }
  cell.kind = 'machine';
  cell.machine = id;
  cell.dir = dir;
  cell.lamp = run.cfg.kinds[0] ?? 'order';
  run.chromeDirty = true;
  app.audio.play('click');
  teach(run, app, def.term, at);
}

/** Removal refunds to the tray, and is refused while a parcel is sitting on the cell. */
export function removeMachine(run: LineRun, app: SceneCtx, at: number): void {
  if (at < 0) return;
  const cell = run.grid.cells[at];
  if (cell.kind !== 'machine' || cell.machine === null || cell.parcel !== null) return;
  if (!machine(cell.machine).infinite) {
    run.counts[cell.machine] = (run.counts[cell.machine] ?? 0) + 1;
  }
  cell.kind = 'empty';
  cell.machine = null;
  cell.fault = null;
  cell.badStamp = null;
  cell.taps = 0;
  run.chromeDirty = true;
  app.audio.play('click');
}

/** Rotation changes the output facing only, never behaviour. */
export function rotateAt(run: LineRun, app: SceneCtx): void {
  if (run.cursor < 0) return;
  const cell = run.grid.cells[run.cursor];
  if (cell.machine === null || !machine(cell.machine).rotatable) return;
  cell.dir = ((cell.dir + 1) % 4) as Dir;
  app.audio.play('click');
}

export function cycleLampAt(run: LineRun, app: SceneCtx): void {
  if (run.cursor < 0) return;
  const cell = run.grid.cells[run.cursor];
  if (cell.machine !== 'gate') return;
  const kinds = kindsAtWave(run.wave);
  cell.lamp = kinds[(kinds.indexOf(cell.lamp) + 1) % kinds.length];
  app.audio.play('click');
}
