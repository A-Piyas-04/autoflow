import { CLIENTS } from '../content/missions';
import type { Goal } from '../content/missions';
import { countGoal } from '../game/goals';
import type { Play, Speed } from '../game/play';
import { button } from './button';
import { forecast } from './chart';
import { Part, clock, h } from './dom';
import { icon, portrait } from './icons';
import type { Shell } from './shell';

/** Top left: the way out, and what the client wants, with live counters. */
export class Corner extends Part {
  /** Null follows the window: open where there is room for the words. */
  private wide: boolean | null = null;
  constructor(private readonly sh: Shell) { super('corner', 'header'); }

  protected signature(): string {
    const p = this.sh.game.play;
    return p ? [p.mission?.id ?? p.workspace?.name, p.mode === 'build', p.stage, this.wide].join('|') : '';
  }
  protected render(): (Node | null)[] {
    const p = this.sh.game.play;
    if (!p) return [];
    return [button({ icon: 'menu', label: 'Menu', k: 'menu', cls: 'chunky', title: 'Menu (Escape)', act: () => this.sh.pause() }), p.mission ? this.quest(p) : null];
  }

  private quest(p: Play): HTMLElement | null {
    const m = p.mission;
    if (!m) return null;
    const onTime = p.stage > 2 && m.targets.onTime > 0;
    const open = this.wide ?? true;
    return h('button', {
      class: 'quest' + (this.wide === null ? ' auto' : open ? ' wide' : ' slim'), k: 'quest', attr: { type: 'button' }, title: 'Show or hide the words', aria: { label: `Goals from ${CLIENTS[m.client].owner}: ${m.goals.map((g) => g.text).join('. ')}`, expanded: open },
      click: () => { this.wide = !this.el.querySelector<HTMLElement>('.goal span')?.offsetParent; this.sh.cue(this.wide ? 'open' : 'close'); this.refresh(); },
    }, portrait(m.client, 48), h('ul', {}, ...m.goals.map((g) => this.goal(p, g)),
      onTime ? h('li', { class: 'goal' }, h('i', {}, icon('clock', 18)), h('span', {}, `${m.targets.onTime}% in time`)) : null));
  }

  private goal(p: Play, g: Goal): HTMLElement {
    const n = h('b');
    const row = h('li', { class: 'goal' }, h('i', {}, icon(g.icon, 18)), h('span', {}, g.text), n);
    this.follow(() => {
      const c = countGoal(p, g);
      n.textContent = c && p.mode !== 'incident' ? `${c.done}/${c.total}` : '';
      row.classList.toggle('ok', !!c && c.total > 0 && c.done === c.total);
      row.classList.toggle('bad', !!c && c.bad > 0);
    });
    return row;
  }
}

/** Top right: coins left to build with. */
export class Purse extends Part {
  constructor(private readonly sh: Shell) { super('coins'); }
  protected signature(): string {
    const p = this.sh.game.play;
    return p?.mission && this.sh.shows('coins') ? String(p.left) : '';
  }
  protected render(): Node[] {
    const p = this.sh.game.play;
    if (!p?.mission || !this.sh.shows('coins')) return [];
    return [h('div', { class: 'coin-chip' + (p.left < 40 ? ' low' : ''), title: 'Coins left to build with', role: 'img', aria: { label: `${p.left} coins left` } }, icon('coin', 22), h('b', {}, String(p.left)))];
  }
}

/** Top middle: the day going by, with the rush ahead drawn as a taller piece. */
export class Day extends Part {
  constructor(private readonly sh: Shell) { super('day'); }
  protected signature(): string {
    const p = this.sh.game.play;
    return p ? [p.mission?.id, p.mode, p.paused, p.probing, p.stage, JSON.stringify(p.workspace?.traffic ?? '')].join('|') : '';
  }
  protected render(): (Node | null)[] {
    const p = this.sh.game.play;
    if (!p || p.mode === 'incident') return [];
    if (p.mode === 'build') return p.stage > 2 ? [this.ahead(p)] : [];
    if (p.paused) return [h('div', { class: 'day-box frozen' }, icon('pause', 20), h('b', {}, 'Paused'))];
    if (p.mode === 'test') return [h('div', { class: 'day-box' }, icon('check', 18), h('b', {}, p.probing ? 'One letter' : 'Test'))];
    return [this.passing(p)];
  }

  /** Before opening: how busy the day will be, and what will go wrong in it. */
  private ahead(p: Play): HTMLElement {
    const sc = p.scenario();
    return h('div', { class: 'day-box', title: 'How busy the day will be' }, h('div', { class: 'day-bars' }, forecast(sc.demand, null)),
      ...sc.events.filter((e) => e.kind !== 'surge').map((e) => h('span', { class: 'trouble-chip' }, icon('warn', 16), e.label)));
  }

  private passing(p: Play): HTMLElement {
    const slot = h('div', { class: 'day-bars' });
    const text = h('b');
    const box = h('div', { class: 'day-box' }, slot, text);
    let last = -1;
    this.follow(() => {
      const sim = p.sim;
      if (!sim) return;
      const t = sim.s.now;
      const beat = Math.floor(t / 1000);
      if (beat === last) return;
      last = beat;
      slot.replaceChildren(forecast(sim.sc.demand, t));
      const on = sim.sc.events.find((e) => t >= e.from && t < e.to);
      box.classList.toggle('alarm', !!on && on.kind !== 'surge');
      text.textContent = on ? `${on.label} ${clock(on.to - t)}` : coming(p, t);
    });
    return box;
  }
}

/** What is coming next, in two or three words. */
function coming(p: Play, t: number): string {
  const sim = p.sim;
  if (!sim) return '';
  let at = 0;
  for (const [i, d] of sim.sc.demand.entries()) {
    const next = sim.sc.demand[i + 1];
    at += d.ms;
    if (t >= at) continue;
    return next && next.perMin > d.perMin ? `${next.label} in ${clock(at - t)}` : d.label;
  }
  return 'Last letters';
}

/** Bottom right: the one big button, and its small helpers. */
export class Actions extends Part {
  constructor(private readonly sh: Shell) { super('actions'); }
  protected signature(): string {
    const p = this.sh.game.play;
    return p ? [p.mode, p.paused, p.speed, p.mission?.id, this.sh.shows('open'), this.sh.shows('test'), this.sh.shows('speed'), this.sh.shows('step'), p.graph.edges.length > 0].join('|') : '';
  }
  protected render(): (Node | null)[] {
    const p = this.sh.game.play;
    if (!p || p.mode === 'incident') return [];
    return p.running ? this.during(p) : this.before(p);
  }

  private before(p: Play): (Node | null)[] {
    const word = !p.mission ? 'Run' : p.mission.client === 'crumb' ? 'Open shop' : 'Open gym';
    return [
      this.sh.shows('test') ? button({ icon: 'check', label: 'Test', k: 'test', cls: 'chunky test', title: 'A free try with a few letters (T)', act: () => p.test() }) : null,
      this.sh.shows('open') ? button({ icon: 'play', label: word, k: 'open', cls: 'go', title: 'Let the customers in (Space)', act: () => p.operate() }) : null,
    ];
  }

  private during(p: Play): (Node | null)[] {
    const faster = (): void => { p.speed = p.speed === 1 ? 2 : p.speed === 2 ? 4 : 1 as Speed; this.sh.cue('click'); this.refresh(); };
    return [
      button({ icon: 'stop', label: 'Stop', k: 'stop', cls: 'chunky', title: 'Stop, and go back to building', act: () => { p.stop(); this.sh.cue('close'); this.sh.refresh(); } }),
      this.sh.shows('step') && p.paused ? button({ icon: 'step', aria: 'A quarter second forward', k: 'step', cls: 'chunky', act: () => p.nudge() })
        : this.sh.shows('speed') ? button({ label: `${p.speed}×`, aria: `Speed ${p.speed} times. Change it`, k: 'speed', cls: 'chunky speed', act: faster }) : null,
      button({ icon: p.paused ? 'play' : 'pause', label: p.paused ? 'Go on' : 'Pause', k: 'pause', cls: 'go' + (p.paused ? ' nudge' : ''), title: 'Pause or go on (Space)', act: () => p.togglePause() }),
    ];
  }
}

/** Right edge: undo and the view, once there is enough on the floor to need them. */
export class Tools extends Part {
  constructor(private readonly sh: Shell) { super('tools'); }
  protected signature(): string {
    const p = this.sh.game.play;
    return p ? [p.rev, p.stage, p.history.peekUndo() === null, p.history.peekRedo() === null, this.sh.input.panMode, this.sh.rail.open].join('|') : '';
  }
  protected render(): (Node | null)[] {
    const p = this.sh.game.play;
    if (!p) return [];
    const undo = p.history.peekUndo() !== null;
    const redo = p.history.peekRedo() !== null;
    const view = this.sh.shows('view');
    return [
      this.sh.shows('undo') && undo ? button({ icon: 'undo', aria: 'Undo', k: 'undo', act: () => p.undo() }) : null,
      this.sh.shows('undo') && redo ? button({ icon: 'redo', aria: 'Redo', k: 'redo', act: () => p.redo() }) : null,
      view ? button({ icon: 'plus', aria: 'Zoom in', k: 'zin', cls: 'mouse', act: () => this.sh.zoom(1.25) }) : null,
      view ? button({ icon: 'minus', aria: 'Zoom out', k: 'zout', cls: 'mouse', act: () => this.sh.zoom(1 / 1.25) }) : null,
      view ? button({ icon: 'frame', aria: 'See the whole floor (F)', k: 'frame', act: () => this.sh.frame() }) : null,
      view ? button({ icon: 'hand', aria: 'Move the view with one finger', k: 'pan', cls: 'touch', pressed: this.sh.input.panMode, act: () => { this.sh.input.panMode = !this.sh.input.panMode; this.refresh(); } }) : null,
      this.sh.shows('details') ? button({ icon: 'chart', aria: this.sh.rail.open ? 'Close the details' : 'Details', k: 'rail', pressed: this.sh.rail.open, act: () => { this.sh.rail.open = !this.sh.rail.open; this.sh.cue(this.sh.rail.open ? 'open' : 'close'); this.sh.refresh(); } }) : null,
    ];
  }
}
