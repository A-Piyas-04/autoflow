import type { Intent } from '../../core/scene';
import type { FlowScene } from './scene';

/**
 * The keyboard, phase by phase. Space runs and stops the workflow, and like Enter moves
 * the story on (skip the replay, start building, next request); Esc steps back one
 * layer at a time (a node's menu, a picked part, then the pause menu); P only pauses.
 */
export function key(s: FlowScene, i: Intent): void {
  const p = s.run.phase;
  if (s.inFront() && (i.t === 'ACTION' || i.t === 'RESTART')) {
    s.launch(s.firstOpen());
  } else if (i.t === 'ACTION' && (p === 'build' || p === 'run')) {
    if (p === 'run') s.stop();
    else s.play();
  } else if (i.t === 'ACTION' || i.t === 'RESTART') {
    if (p === 'intro') s.skipIntro();
    else if (p === 'brief') s.closeBrief();
    else if (p === 'result') {
      if (s.run.result?.pass) s.next();
      else s.stop();
    }
  } else if (i.t === 'BACK' || i.t === 'PAUSE') {
    back(s, i.t === 'PAUSE');
  } else if (i.t === 'MUTE') {
    s.toggleMute();
  }
}

function back(s: FlowScene, pauseKey: boolean): void {
  const r = s.run;
  if (r.phase === 'map') return s.toHome();
  if (s.inFront()) return;
  if (s.paused) return s.resume();
  if (!pauseKey && r.inspect !== null) return s.board.inspect(null);
  if (!pauseKey && r.selected) return s.board.select(null);
  s.pause();
}
