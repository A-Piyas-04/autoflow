import type { Cue } from '../audio/cues';
import { PORT_NAME, def } from '../content/machines';
import { machineOf } from '../core/graph';
import type { MachineType } from '../core/types';
import type { Game } from '../game/game';
import type { Rect, Stage } from '../render/stage';
import { button } from './button';
import { CoachView } from './coachview';
import { Covers } from './covers';
import { Dialogs } from './dialogs';
import { Part, h } from './dom';
import type { FloorInput } from './floorInput';
import { Strip, ToolCluster, TopBar } from './hud';
import { bindKeys } from './keys';
import { Labels } from './labels';
import { Modals, Toasts } from './modal';
import { Rail } from './rail';
import { Screens } from './screens';
import type { RailTab, SettingsTab, Shell, Tone } from './shell';
import { Tray } from './tray';

const SAVE_TEXT = { saved: 'Saved', saving: 'Saving', failed: 'Not saved', conflict: 'Not saved', blocked: 'Not saved' } as const;

class SaveMark extends Part {
  constructor(private readonly sh: Shell) { super('savemark'); }
  protected signature(): string { return this.sh.game.store.status + this.sh.game.screen; }
  protected render(): Node[] {
    const { status } = this.sh.game.store;
    const bad = status !== 'saved' && status !== 'saving';
    return [button({ icon: bad ? 'warn' : 'save', label: SAVE_TEXT[status], k: 'save', cls: 'quiet small' + (bad ? ' bad' : ''), title: 'Save & backup', act: () => this.sh.settings('save') })];
  }
}

/** What the player is holding, and how to put it down. Also the cancel button for touch. */
class HandNote extends Part {
  constructor(private readonly sh: Shell) { super('handnote'); }
  protected signature(): string {
    const p = this.sh.game.play;
    return p?.tool && !this.sh.game.cover ? JSON.stringify(p.tool) : '';
  }
  protected render(): Node[] {
    const p = this.sh.game.play;
    const t = p?.tool;
    if (!p || !t || this.sh.game.cover) return [];
    const from = t.kind === 'wire' ? machineOf(p.graph, t.from) : undefined;
    const text = t.kind === 'place' ? `Choose a tile for ${def(t.type).name}` : t.kind === 'move' ? 'Choose a new tile' : `Choose where "${from ? PORT_NAME[t.port] : ''}" from ${from ? def(from.type).name : ''} goes`;
    return [h('span', {}, text), button({ icon: 'close', label: 'Cancel', k: 'cancel', cls: 'small', act: () => { p.tool = null; this.sh.refresh(); } })];
  }
}

/** The whole interface: builds every part, and is the shell they talk to. */
export class App implements Shell {
  thumbs: Partial<Record<MachineType, string>> = {};
  rail: { open: boolean; tab: RailTab } = { open: window.innerWidth >= 1400, tab: 'ops' };
  onCue: (name: Cue) => void = () => undefined;
  onSettings: () => void = () => undefined;
  readonly modals = new Modals();
  readonly toasts = new Toasts();
  readonly labels = new Labels();
  readonly coach: CoachView;
  private readonly tray: Tray;
  private readonly railPart: Rail;
  private readonly strip: Strip;
  private readonly top: TopBar;
  private readonly cluster: ToolCluster;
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
    this.strip = new Strip(this);
    this.top = new TopBar(this);
    this.cluster = new ToolCluster(this);
    this.screens = new Screens(this);
    this.covers = new Covers(this);
    const hand = new HandNote(this);
    const save = new SaveMark(this);
    this.parts = [this.top, this.strip, this.railPart, this.tray, this.cluster, this.coach, this.covers, hand, this.screens, save];
    this.play.append(this.labels.el, this.top.el, this.strip.el, this.railPart.el, this.coach.el, this.cluster.el, hand.el, this.tray.el);
    root.append(this.play, this.covers.el, this.screens.el, save.el, this.modals.el, this.toasts.el, this.alive);
    this.modals.onChange = () => this.shade();
    input.onSelect = () => {
      if (window.innerWidth >= 900 || this.rail.open) this.showRail('machine');
      else this.refresh();
    };
    bindKeys(this, this.modals, input, this.tray);
  }

  // ---- shell ---------------------------------------------------------------------------

  cue(name: Cue): void { this.onCue(name); }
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
    for (const p of this.parts) p.refresh();
    this.shade();
    const q = play?.question;
    if (play && q) {
      play.question = null;
      this.ask(q.title, q.body, q.yes, q.act);
    }
    if (this.game.store.status === 'conflict' && !this.conflictShown) this.dialogs.conflict();
    this.conflictShown = this.game.store.status === 'conflict';
    this.point();
  }

  /** Highlights the control the current lesson talks about. */
  private point(): void {
    this.play.dataset.point = this.coach.line()?.point ?? '';
  }

  private shade(): void {
    for (const el of [this.play, this.screens.el]) el.inert = this.modals.open || (el === this.play && this.game.cover !== null);
  }

  /** The part of the window the floor may use: whatever the panels leave. */
  free(): Rect {
    const w = window.innerWidth;
    const hgt = window.innerHeight;
    if (this.game.screen !== 'play') {
      const box = this.screens.el.querySelector('.screen')?.getBoundingClientRect();
      if (!box || w < 900) return { x: 0, y: 0, w, h: hgt * (this.game.screen === 'title' ? 0.5 : 1) };
      const x = Math.min(box.right, w * 0.72);
      return { x, y: 0, w: w - x, h: hgt };
    }
    if (this.game.cover) {
      const sheet = this.covers.el.querySelector('.sheet')?.getBoundingClientRect();
      if (!sheet) return { x: 0, y: 24, w, h: hgt - 150 };
      return w < 900 ? { x: 0, y: 0, w, h: Math.max(120, sheet.top) } : { x: sheet.right, y: 24, w: w - sheet.right - 24, h: hgt - 48 };
    }
    const top = Math.max(this.strip.el.getBoundingClientRect().bottom, this.top.el.getBoundingClientRect().bottom) + 4;
    const tray = this.tray.el.getBoundingClientRect();
    const rail = this.railPart.el.getBoundingClientRect();
    const side = this.rail.open && rail.left > w * 0.4 && rail.height > 0;
    const sheet = this.rail.open && !side && rail.height > 0;
    const floor = Math.min(tray.height > 0 ? tray.top : hgt, sheet ? rail.top : hgt);
    return { x: 8, y: top, w: Math.max(120, (side ? rail.left : w) - 16), h: Math.max(120, floor - top - 12) };
  }
}
