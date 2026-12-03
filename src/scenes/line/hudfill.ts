import type { Coach, HudModel, TraySlot } from '../../ui/hudmodel';
import type { MachineId } from './machines';
import { WAVE_MS } from './waves';
import type { LineRun } from './state';

/**
 * The one place THE LINE describes itself to the heads-up display. The model is mutated
 * in place and never reallocated, so a frame costs no garbage.
 */
export function fillHud(
  m: HudModel,
  run: LineRun,
  best: number,
  tray: readonly TraySlot[],
  coach: Coach | null,
  trayHint: MachineId | null,
): HudModel {
  m.score = run.score.score;
  m.best = Math.max(best, run.score.score);
  m.wave = run.wave;
  m.combo = run.score.combo;
  m.strikes = run.score.strikes;
  m.waveProgress = coach === null ? run.waveMs / WAVE_MS : 0;
  m.queue = run.sp.queue;
  m.tray = tray;
  m.selected = run.selected;
  m.banner = run.banner;
  m.tip = run.tip;
  m.over.show = run.phase === 'over';
  m.over.title = 'LINE DOWN';
  m.over.fresh = run.newBest;
  m.hint = '';
  m.cornerLeft = coach === null ? 'ESC · TOWN' : 'ESC · SKIP TUTORIAL';
  m.cornerRight = coach === null ? 'R ROTATE · C LAMP · X REMOVE' : 'R ROTATE · X REMOVE';
  m.ticket = null;
  m.timer = -1;
  m.showStats = true;
  m.flash = run.vignette / 400;
  m.action = null;
  m.coach = coach;
  m.trayHint = trayHint;
  return m;
}
