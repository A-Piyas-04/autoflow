import { CLIENTS } from '../content/missions';
import type { Play, Speed } from '../game/play';
import { forecast } from './chart';
import { button } from './button';
import { Part, clock, cr, h } from './dom';
import { icon } from './icons';
import type { Shell } from './shell';

/** Contract, budget, health and the run controls. Its shape never changes during a run. */
export class TopBar extends Part {
  constructor(private readonly sh: Shell) { super('topbar', 'header'); }
  private get p(): Play | null { return this.sh.game.play; }

  protected signature(): string {
    const p = this.p;
    return p ? [p.mission?.id ?? p.workspace?.name, p.mode, p.paused, p.speed, p.running, p.spent, p.tested, this.sh.game.cover].join('|') : '';
  }

  protected render(): (Node | null)[] {
    const p = this.p;
    if (!p) return [];
    const m = p.mission;
    return [
      h('div', { class: 'top-id' },
        button({ icon: 'back', aria: 'Leave the floor', k: 'leave', cls: 'quiet', act: () => this.sh.game.leaveFloor(m ? 'hub' : 'sandbox') }),
        h('div', { class: 'top-name' }, h('b', {}, m?.title ?? p.workspace?.name ?? 'Sandbox'), h('span', {}, m ? CLIENTS[m.client].name : 'Sandbox, nothing at stake'))),
      this.meters(p),
      this.controls(p),
      button({ icon: 'menu', aria: 'Pause and menu', k: 'menu', cls: 'quiet', act: () => this.sh.pause() }),
    ];
  }

  private meters(p: Play): HTMLElement {
    const meter = (label: string, value: HTMLElement, name: string): HTMLElement => h('div', { class: 'meter ' + name }, h('span', {}, label), value);
    const left = p.left;
    const wait = this.bind(h('b'), () => String(p.sim?.queued() ?? 0));
    this.follow(() => wait.classList.toggle('hot', (p.sim?.queued() ?? 0) >= 12));
    const score = h('b');
    this.follow(() => {
      const t = p.sim ? p.score() : null;
      score.textContent = t ? `${t.right} of ${t.total}` : 'ready';
      score.classList.toggle('bad', (t?.wrong ?? 0) > 0);
    });
    return h('div', { class: 'meters' },
      m(p) ? meter('Budget left', h('b', { class: left < 40 ? 'low' : '' }, cr(left)), 'budget') : meter('Equipment', h('b', {}, cr(p.spent)), 'budget'),
      meter('Answers / min', this.bind(h('b'), () => rate(p)), 'rate'), meter('Waiting', wait, 'wait'), meter('Handled', score, 'score'));
  }

  private controls(p: Play): HTMLElement {
    const box = h('div', { class: 'runbar', role: 'group', aria: { label: 'Run controls' } });
    if (!p.running) {
      box.append(button({ icon: 'check', label: 'Test', k: 'test', cls: 'test', title: 'Run the free test batch (T)', act: () => p.test() }),
        button({ icon: 'play', label: p.mission ? 'Open shift' : 'Run', k: 'open', cls: 'primary open', title: 'Let the real customers in (Space)', act: () => p.operate() }));
      return box;
    }
    box.append(button({ icon: p.paused ? 'play' : 'pause', aria: p.paused ? 'Resume' : 'Pause', k: 'pause', cls: 'primary', act: () => p.togglePause() }),
      button({ icon: 'step', aria: 'Step a quarter second', k: 'step', cls: 'step', act: () => p.nudge() }));
    const speeds = h('div', { class: 'seg', role: 'group', aria: { label: 'Speed' } });
    for (const v of [1, 2, 4] as Speed[]) speeds.append(button({ label: `${v}×`, aria: `Speed ${v} times`, k: 'x' + v, pressed: p.speed === v, act: () => { p.speed = v; this.refresh(); } }));
    box.append(speeds, button({ icon: 'stop', aria: p.mode === 'test' ? 'Stop the test' : 'Stop the shift and go back to building', k: 'stop', act: () => { p.stop(); this.sh.refresh(); } }));
    return box;
  }
}
const m = (p: Play): boolean => p.mission !== null;

/** Outside actions finished per minute, over the last twenty simulated seconds. */
export function rate(p: Play): string {
  const s = p.sim?.s;
  if (!s) return '–';
  const span = Math.min(s.now, 20000);
  if (span < 6000) return 'warming up';
  return String(Math.round((s.ledger.filter((l) => l.t > s.now - span).length * 60000) / span));
}

/** One line: what to achieve, and what is about to happen. */
export class Strip extends Part {
  private open = false;
  constructor(private readonly sh: Shell) { super('strip'); }

  protected signature(): string {
    const p = this.sh.game.play;
    return p ? [p.mission?.id, p.mode, this.open, p.workspace?.traffic.rate].join('|') : '';
  }

  protected render(): (Node | null)[] {
    const p = this.sh.game.play;
    if (!p) return [];
    const goals = p.mission?.goals ?? ['Build anything. Change the traffic in Operations.'];
    const more = goals.length > 1;
    return [
      h('div', { class: 'goals' + (this.open ? ' open' : '') }, icon('flag', 16),
        h('ul', {}, ...(this.open ? goals : goals.slice(0, 1)).map((g) => h('li', {}, g))),
        more ? button({ label: this.open ? 'Less' : `${goals.length - 1} more`, k: 'goals', cls: 'link', act: () => { this.open = !this.open; this.refresh(); this.sh.cue('click'); } }) : null),
      p.mode === 'build' ? null : this.next(p),
    ];
  }

  /** The current wave or event, with a countdown that comes from the simulated clock. */
  private next(p: Play): HTMLElement {
    const text = h('span');
    const box = h('div', { class: 'next' }, icon('clock', 16), text, forecastSlot(p, (f) => this.follow(f)));
    this.follow(() => {
      const sim = p.sim;
      if (!sim) return;
      const t = sim.s.now;
      const on = sim.sc.events.find((e) => t >= e.from && t < e.to);
      const soon = sim.sc.events.find((e) => e.from > t);
      box.classList.toggle('alarm', !!on && on.kind !== 'surge');
      if (p.mode === 'test') text.textContent = p.probing ? 'Following one message' : 'Test batch, free of charge';
      else if (on) text.textContent = `${on.label}, ${clock(on.to - t)} left`;
      else if (soon) text.textContent = `${soon.label} in ${clock(soon.from - t)}`;
      else text.textContent = wave(p);
    });
    return box;
  }
}

function wave(p: Play): string {
  const sim = p.sim;
  if (!sim) return '';
  let at = 0;
  for (const d of sim.sc.demand) {
    at += d.ms;
    if (sim.s.now < at) return `${d.label}, ${Math.round(d.perMin)} a minute`;
  }
  return `Last customers served by ${clock(sim.sc.hardStop)}, now ${clock(sim.s.now)}`;
}

function forecastSlot(p: Play, follow: (f: () => void) => void): HTMLElement {
  const slot = h('div', { class: 'next-fc' });
  let last = -1;
  follow(() => {
    const sim = p.sim;
    const beat = sim ? Math.floor(sim.s.now / 1000) : 0;
    if (!sim || beat === last) return;
    last = beat;
    slot.replaceChildren(forecast(sim.sc.demand, sim.s.now));
  });
  return slot;
}

/** Zoom, frame, undo, redo, and a pan switch for touch. */
export class ToolCluster extends Part {
  constructor(private readonly sh: Shell) { super('cluster'); }
  protected signature(): string {
    const p = this.sh.game.play;
    return p ? [p.rev, p.history.peekUndo() === null, p.history.peekRedo() === null, this.sh.input.panMode, this.sh.rail.open].join('|') : '';
  }
  protected render(): Node[] {
    const p = this.sh.game.play;
    if (!p) return [];
    return [
      button({ icon: 'undo', aria: 'Undo', k: 'undo', off: p.history.peekUndo() ? false : 'Nothing to undo', act: () => p.undo() }),
      button({ icon: 'redo', aria: 'Redo', k: 'redo', off: p.history.peekRedo() ? false : 'Nothing to redo', act: () => p.redo() }),
      button({ icon: 'minus', aria: 'Zoom out', k: 'zout', cls: 'wide', act: () => this.sh.zoom(1 / 1.25) }),
      button({ icon: 'plus', aria: 'Zoom in', k: 'zin', cls: 'wide', act: () => this.sh.zoom(1.25) }),
      button({ icon: 'frame', aria: 'Show the whole floor (F)', k: 'frame', act: () => this.sh.frame() }),
      button({ icon: 'hand', aria: 'Move the view with one finger', k: 'pan', cls: 'touch', pressed: this.sh.input.panMode, act: () => { this.sh.input.panMode = !this.sh.input.panMode; this.refresh(); } }),
      button({ icon: 'chart', label: 'Details', aria: this.sh.rail.open ? 'Close the details panel' : 'Open the details panel', k: 'rail', cls: 'railbtn', pressed: this.sh.rail.open, act: () => { this.sh.rail.open = !this.sh.rail.open; this.sh.cue(this.sh.rail.open ? 'open' : 'close'); this.sh.refresh(); } }),
    ];
  }
}
