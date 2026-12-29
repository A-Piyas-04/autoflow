import type { Cue } from '../audio/cues';
import type { MachineType } from '../core/types';
import type { Game } from '../game/game';
import type { Point } from '../game/coach';
import { shows } from '../game/reveal';
import type { Piece } from '../game/reveal';
import type { Rect, Stage } from '../render/stage';
import { button } from './button';
import { CoachView } from './coachview';
import { Covers } from './covers';
import { Dialogs } from './dialogs';
import { Part, h } from './dom';
import type { FloorInput } from './floorInput';
import { Actions, Corner, Day, Purse, Tools } from './hud';
import { bindKeys } from './keys';
import { Labels } from './labels';
import { Modals, Toasts } from './modal';
import { Pointer } from './pointer';
import { Popup } from './popup';
import { Rail } from './rail';
import { Screens } from './screens';
import type { RailTab, SettingsTab, Shell, Tone } from './shell';
import { Tray } from './tray';

/** Saving is silent. This only shows up when it does not work. */
class SaveMark extends Part {
  constructor(private readonly sh: Shell) { super('savemark'); }
  protected signature(): string { return this.sh.game.store.status + this.sh.game.screen; }
  protected render(): Node[] {
    const { status } = this.sh.game.store;
    if (status === 'saved' || status === 'saving') return [];
    return [button({ icon: 'warn', label: 'Not saved', k: 'save', cls: 'small bad', title: 'Save & backup', act: () => this.sh.settings('save') })];
  }
}

/** What the player is holding, and how to put it down. Also the cancel button for touch. */
class HandNote extends Part {
  /** `taught`: a lesson is already saying where it goes. */
  constructor(private readonly sh: Shell, private readonly taught: () => boolean) { super('handnote'); }
  protected signature(): string {
    const p = this.sh.game.play;
    return p?.tool && !this.sh.game.cover ? JSON.stringify(p.tool) + this.taught() : '';
  }
  protected render(): Node[] {
    const p = this.sh.game.play;
    const t = p?.tool;
    if (!p || !t || this.sh.game.cover || this.taught()) return [];
    const text = t.kind === 'wire' ? 'Tap a machine' : 'Tap a tile';
    return [h('span', {}, text), button({ icon: 'close', label: 'Cancel', k: 'cancel', cls: 'small', act: () => { p.tool = null; this.sh.refresh(); } })];
  }
}

/** The whole interface: builds every part, and is the shell they talk to. */
export class App implements Shell {
  thumbs: Partial<Record<MachineType, string>> = {};
  rail: { open: boolean; tab: RailTab } = { open: false, tab: 'ops' };
  onCue: (name: Cue) => void = () => undefined;
  onHush: () => void = () => undefined;
  onSettings: () => void = () => undefined;
  readonly modals = new Modals();
  readonly toasts = new Toasts();
  readonly labels = new Labels();
  readonly coach: CoachView;
  private readonly tray: Tray;
  private readonly railPart: Rail;
  readonly popup: Popup;
  readonly pointer = new Pointer();
  /** What the hand on the screen is showing right now. */
  aim: Point | undefined;
  private readonly day: Day;
  private readonly corner: Corner;
  private readonly actions: Actions;
  private readonly screens: Screens;
  private readonly covers: Covers;
  private readonly parts: Part[];
  private readonly play = h('div', { class: 'play' });
  private readonly alive = h('div', { class: 'sr', role: 'status', aria: { live: 'polite' } });
  private readonly dialogs: Dialogs;
  private conflictShown = false;

  constructor(readonly game: Game, readonly input: FloorInput, private readonly stage: Stage, private readonly root: HTMLElement) {
    this.dialogs = new Dialogs(this, this.modals);
    this.coach = new CoachView(this);
    this.tray = new Tray(this);
    this.railPart = new Rail(this);
    this.day = new Day(this);
    this.corner = new Corner(this);
    this.actions = new Actions(this);
    this.popup = new Popup(this);
    const purse = new Purse(this);
    const tools = new Tools(this);
    this.screens = new Screens(this);
    this.covers = new Covers(this);
    const hand = new HandNote(this, () => this.coach.line()?.lesson === true);
    const save = new SaveMark(this);
    this.parts = [this.corner, this.day, purse, tools, this.railPart, this.tray, this.actions, this.popup, this.coach, this.covers, hand, this.screens, save];
    this.play.append(this.labels.el, this.popup.el, this.corner.el, this.day.el, purse.el, tools.el, this.tray.el, this.coach.el, this.actions.el, hand.el, this.railPart.el, this.pointer.el);
    root.append(this.play, this.covers.el, this.screens.el, save.el, this.modals.el, this.toasts.el, this.alive);
    this.modals.onChange = () => this.shade();
    input.onSelect = (dropped) => {
      // A machine just put down is waiting for its wire, not for a menu on top of it.
      if (dropped && game.play) game.play.selection = null;
      if (this.rail.open && !dropped) this.rail.tab = 'machine';
      this.refresh();
    };
    bindKeys(this, this.modals, input, this.tray);
  }

  // ---- shell ---------------------------------------------------------------------------

  get guided(): boolean { return this.game.data.settings.hints; }
  shows(piece: Piece): boolean {
    const p = this.game.play;
    return p !== null && shows(p, piece, this.guided);
  }
  cue(name: Cue): void { this.onCue(name); }
  hush(): void { this.onHush(); }
  say(text: string, tone: Tone = 'info'): void { this.toasts.say(text, tone, this.game.now); }
  announce(text: string): void { this.alive.textContent = text; }
  settings(tab?: SettingsTab): void { this.dialogs.settings(tab); }
  pause(): void { this.dialogs.pause(); this.refresh(); }
  plans(): void { this.dialogs.plans(); }
  ask(title: string, body: string, yes: string, act: () => void, danger = false): void { this.dialogs.ask(title, body, yes, () => { act(); this.refresh(); }, danger); }
  name(title: string, initial: string, act: (name: string) => void): void { this.dialogs.name(title, initial, act); }
  exportSave(): void { this.dialogs.exportSave(); }
  importSave(): void { this.dialogs.importSave(); }
  showRail(tab: RailTab): void {
    this.rail.tab = tab;
    this.rail.open = true;
    this.refresh();
  }
  zoom(factor: number): void {
    const r = this.free();
    this.stage.zoomAt(factor, r.x + r.w / 2, r.y + r.h / 2);
  }
  frame(): void { this.stage.frame(); }
  applySettings(): void {
    this.onSettings();
    this.game.touch();
    this.refresh();
  }

  // ---- drawing ---------------------------------------------------------------------------

  /** Called when a screen or a cover changes: puts focus where the player's attention is. */
  arrive(): void {
    this.refresh();
    const first = this.root.querySelector<HTMLElement>('.covers [data-first], .screen [data-first]');
    first?.focus({ preventScroll: true });
  }

  refresh(): void {
    const { screen, cover, play } = this.game;
    const on = screen === 'play' && play !== null;
    this.root.dataset.screen = screen;
    this.root.dataset.cover = on ? cover ?? 'none' : 'none';
    this.root.dataset.rail = this.rail.open ? 'open' : 'shut';
    this.root.dataset.mode = play?.mode ?? 'build';
    this.play.hidden = !on;
    if (on && !cover) this.coach.halt();
    this.aim = on && !cover ? this.coach.line()?.point : undefined;
    for (const p of this.parts) p.refresh();
    this.shade();
    const q = play?.question;
    if (play && q) {
      play.question = null;
      this.ask(q.title, q.body, q.yes, q.act);
    }
    if (this.game.store.status === 'conflict' && !this.conflictShown) this.dialogs.conflict();
    this.conflictShown = this.game.store.status === 'conflict';
  }

  private shade(): void {
    for (const el of [this.play, this.screens.el]) el.inert = this.modals.open || (el === this.play && this.game.cover !== null);
  }

  /** The part of the window the floor may use: whatever the pieces around it leave. */
  free(): Rect {
    const w = window.innerWidth;
    const hgt = window.innerHeight;
    const box = (el: Element | null): DOMRect | null => {
      const r = el?.getBoundingClientRect();
      return r && r.height > 0 ? r : null;
    };
    if (this.game.screen !== 'play') {
      const top = box(this.screens.el.querySelector('.logo'))?.bottom ?? 0;
      const floor = box(this.screens.el.querySelector('.title-menu'))?.top ?? hgt;
      return this.game.screen === 'title' ? { x: 0, y: top, w, h: Math.max(160, floor - top) } : { x: 0, y: 0, w, h: hgt };
    }
    if (this.game.cover === 'incident') return { x: 0, y: 24, w, h: hgt - 190 };
    const small = w < 900 && hgt > w;
    const top = Math.max(small ? box(this.corner.el)?.bottom ?? 0 : 0, box(this.day.el)?.bottom ?? 0, 60) + 6;
    const rail = this.rail.open ? box(this.railPart.el) : null;
    const side = rail !== null && rail.left > w * 0.4;
    const floor = Math.min(box(this.tray.el)?.top ?? hgt, small ? box(this.actions.el)?.top ?? hgt : hgt, rail && !side ? rail.top : hgt);
    // Narrow desktop windows: move over a little, so the goals do not lie on the floor's corner.
    const left = !small && w < 1200 ? 118 : 8;
    return { x: left, y: top, w: Math.max(120, (side ? rail.left : w) - left - 8), h: Math.max(120, floor - top - 12) };
  }
}
