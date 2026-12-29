import './ui/base.css';
import './ui/hud.css';
import './ui/play.css';
import './ui/covers.css';
import './ui/screens.css';
import { Cues } from './audio/cues';
import { Mixer } from './audio/mixer';
import { Narrator } from './audio/narrator';
import { Score } from './audio/score';
import { applyCssPalette, setColourBlind } from './art/palette';
import { MISSIONS } from './content/missions';
import { machineOf } from './core/graph';
import { tileCentre } from './core/layout';
import { Game } from './game/game';
import { Narration } from './game/narration';
import type { Play, PlayEvent } from './game/play';
import { isDone } from './game/progress';
import { Store, browserStorage } from './persistence/store';
import { FloorView } from './render/floor';
import { Stage } from './render/stage';
import { photograph } from './render/thumbs';
import { WorkshopView } from './render/workshop';
import { App } from './ui/app';
import { FloorInput } from './ui/floorInput';
import type { Anchor } from './ui/popup';

const MAX_FRAME = 100;
const UI_EVERY = 125;
const CHECKPOINT_EVERY = 12000;

const must = <T extends Element>(sel: string, kind: new () => T): T => {
  const el = document.querySelector(sel);
  if (!(el instanceof kind)) throw new Error(`index.html has no ${sel}`);
  return el;
};

/** Puts the pieces together and drives them, one animation frame at a time. */
class Main {
  private readonly game = new Game(new Store(browserStorage(), `${Date.now().toString(36)}-${performance.now().toString(36)}`));
  private readonly stage: Stage;
  private readonly floor: FloorView;
  private readonly room = new WorkshopView();
  private readonly input: FloorInput;
  private readonly app: App;
  private readonly mixer = new Mixer();
  private readonly cues = new Cues(this.mixer);
  private readonly score = new Score(this.mixer);
  private readonly narrator = new Narrator(this.mixer);
  private readonly narration = new Narration();
  private told: unknown = null;
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)');
  private last = 0;
  private uiAt = 0;
  private savedAt = 0;
  private frames = 0;
  private fpsAt = 0;
  private shown: unknown = null;
  private look = '';
  private lost = false;
  private readonly anchor: Anchor = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.applyColours();
    this.stage = new Stage(canvas);
    this.floor = new FloorView(this.game.casing);
    this.input = new FloorInput(canvas, this.stage, this.floor, () => (this.game.screen === 'play' && !this.game.cover ? this.game.play : null));
    this.app = new App(this.game, this.input, this.stage, ui);
    this.app.onCue = (c) => this.cues.play(c);
    this.app.onHush = () => this.narrator.hush();
    this.app.onSettings = () => this.settings();
    this.game.onPlay = (e) => this.hear(e);
    this.game.onSay = (text, tone) => this.app.say(text, tone);
    this.game.onScreen = () => this.arrive();
    this.game.store.onStatus = () => this.app.refresh();
    this.settings();
    this.windowEvents(canvas);
    this.arrive();
    this.welcome();
  }

  /** For browser tests on the dev server. Not in the production build. */
  get debug(): { game: Game; stage: Stage; app: App; narrator: Narrator; mixer: Mixer } { return { game: this.game, stage: this.stage, app: this.app, narrator: this.narrator, mixer: this.mixer }; }

  get reduced(): boolean {
    const { motion } = this.game.data.settings;
    return motion === 'reduced' || (motion === 'system' && this.still.matches);
  }

  // ---- settings -------------------------------------------------------------------------

  private applyColours(): void {
    setColourBlind(this.game.data.settings.colourBlind);
    applyCssPalette();
  }

  private settings(): void {
    const s = this.game.data.settings;
    this.mixer.set(s);
    if (!this.mixer.talks) this.narrator.hush();
    document.documentElement.dataset.motion = this.reduced ? 'reduced' : 'full';
    const look = [s.casing, s.colourBlind, s.quality, s.light].join('|');
    if (look === this.look) return;
    this.look = look;
    this.applyColours();
    this.stage.light(s.light === 'light-dusk');
    this.stage.setQuality(s.quality);
    this.app.thumbs = photograph(this.stage.renderer, this.game.casing);
    this.dress();
    this.shown = null;
  }

  private dress(): void {
    this.room.dress(MISSIONS.filter((m) => isDone(this.game.data, m.id)).map((m) => m.id), this.game.casing);
  }

  // ---- what happened -----------------------------------------------------------------------

  private arrive(): void {
    if (this.game.screen !== 'play') this.dress();
    this.app.arrive();
    this.scene();
    this.narrate();
    const { cover, outcome } = this.game;
    if (cover === 'results' && outcome) {
      this.app.toasts.clear();
      const { passed, medal } = outcome.run.report;
      this.cues.play(passed ? 'victory' : 'short');
      if (medal === 'gold') this.cues.play('medal');
      this.app.announce(passed ? `Shift passed${medal ? `, ${medal} medal` : ''}` : 'Shift not passed');
    }
  }

  /** A new scene may have a line. Leaving a floor ends whatever was being said about it. */
  private narrate(): void {
    const here = this.game.screen === 'play' ? this.game.play : this.game.screen;
    if (here !== this.told) this.narrator.hush();
    this.told = here;
    const s = this.narration.scene(this.game);
    if (s) void this.narrator.say(s.id, s.wait);
  }

  private hear(e: PlayEvent): void {
    const p = this.game.play;
    if (e.k === 'sim') {
      this.floor.react(e.e);
      this.cues.react(e.e, (id) => (p ? machineOf(p.graph, id)?.type ?? null : null));
      if (e.e.k === 'service') {
        this.app.announce(e.e.on ? e.e.label : `${e.e.label}: over`);
      }
      return;
    }
    if (e.k === 'cue') this.cues.play(e.name);
    if (e.k === 'finished') this.finished(e.run.mode, e.run.probe);
    this.app.refresh();
  }

  private finished(mode: string, probe: boolean): void {
    const r = this.game.play?.last?.report;
    if (!r || mode !== 'test') return;
    if (probe) {
      this.app.showRail('trace');
      return;
    }
    const good = r.problems.length === 0 && r.drained;
    this.cues.play(good ? 'coin' : 'short');
    this.app.say(good ? `Test passed: ${r.handled.of} of ${r.handled.of}!` : `${r.handled.ok} of ${r.handled.of} handled.`, good ? 'good' : 'bad');
    if (!good && !this.app.guided && this.app.shows('details')) this.app.showRail('ops');
  }

  /** What the save system did while loading, if the player should know. */
  private welcome(): void {
    const { origin, problem, status } = this.game.store;
    const say = (t: string, tone: 'info' | 'bad' | 'good'): void => this.app.say(t, tone);
    if (origin === 'migrated') say('Your old progress came along.', 'good');
    else if (origin === 'recovered') say('The newest save was damaged. The one before it was loaded.', 'bad');
    else if (origin === 'lost') say(`The save could not be read (${problem}). It is kept aside.`, 'bad');
    else if (status === 'blocked') say('This browser does not store the game. Export a backup before you leave.', 'bad');
  }

  // ---- window -----------------------------------------------------------------------------------

  private windowEvents(canvas: HTMLCanvasElement): void {
    const size = (): void => {
      this.stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
      this.stage.setFree(this.app.free());
    };
    window.addEventListener('resize', size);
    size();
    for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, () => this.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => {
      this.mixer.hide(document.hidden);
      if (!document.hidden) return;
      const p = this.game.play;
      if (p?.mode === 'operate' && p.running && !p.paused) p.togglePause();
      this.game.saveNow();
    });
    window.addEventListener('pagehide', () => this.game.saveNow());
    window.addEventListener('storage', () => this.game.store.noticeExternalWrite());
    this.still.addEventListener('change', () => this.settings());
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      const p = this.game.play;
      if (p?.running && !p.paused) p.togglePause();
      this.game.saveNow();
      this.app.say('The picture was lost for a moment. Your floor is saved.', 'bad');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.stage.reflections();
      this.look = '';
      this.settings();
    });
  }

  private unlock(): void {
    this.mixer.unlock();
    void this.score.start();
  }

  // ---- frames ------------------------------------------------------------------------------------

  /** Puts the right diorama on the stage: the workshop, or the open floor. */
  private scene(): void {
    const p = this.game.screen === 'play' ? this.game.play : null;
    const want = p ?? this.room;
    if (this.shown === want) return;
    this.shown = want;
    this.stage.setFree(this.app.free());
    if (p) {
      this.floor.attach(p, this.game.casing);
      this.stage.show(this.floor.group, this.floor.extent);
      if (this.game.camera) this.stage.setView(this.game.camera);
    } else this.stage.show(this.room.group, this.room.extent);
  }

  private mood(): void {
    const p = this.game.screen === 'play' ? this.game.play : null;
    const waiting = p?.sim?.queued() ?? 0;
    this.score.want(!p?.running ? 'calm' : waiting > 14 ? 'strain' : 'work');
  }

  frame(now: number): void {
    const dt = Math.min(MAX_FRAME, Math.max(0, now - this.last));
    this.last = now;
    this.game.now = now;
    const p = this.game.screen === 'play' ? this.game.play : null;
    const alpha = p ? p.advance(this.app.modals.open ? 0 : dt) : 0;
    this.scene();
    if (this.game.play && p === this.game.play) this.drawFloor(alpha, dt);
    else this.room.sync(dt, this.reduced, this.game.screen === 'title' || this.game.screen === 'ending');
    this.pace(now);
    this.stage.update(dt, this.reduced);
    if (!this.lost) this.stage.render();
    this.slowWork(now);
  }

  private drawFloor(alpha: number, dt: number): void {
    const p = this.game.play;
    if (!p) return;
    this.floor.sync(p, alpha, this.input.hand, dt, this.reduced);
    this.stage.setExtent(this.floor.extent);
    this.app.labels.sync(this.game.cover === 'brief' || this.game.cover === 'results' ? null : p, this.stage, this.input.hand.machine, this.game.data.settings.labels === 'always');
    this.app.popup.place(this.beside(p), 64, window.innerHeight - 8);
    this.app.pointer.sync(p, this.app.aim, this.stage, this.game.now, this.reduced);
    this.stage.canvas.style.cursor = this.input.cursor;
  }

  /** Where the chosen machine or wire is on the screen, for the menu next to it. */
  private beside(p: Play): Anchor | null {
    const sel = p.selection;
    if (!sel) return null;
    if (sel.kind === 'machine') {
      const m = machineOf(p.graph, sel.id);
      if (!m) return null;
      const c = tileCentre(p.graph, m.x, m.y);
      this.stage.project(c.x, 1.1, c.z, this.anchor);
      return this.anchor;
    }
    const mid = this.floor.wireMiddle(sel.id);
    if (!mid) return null;
    this.stage.project(mid.x, mid.y, mid.z, this.anchor);
    return this.anchor;
  }

  /** Must run before drawing: a new resolution empties the canvas, and drawing first would show a black frame. */
  private pace(now: number): void {
    this.frames++;
    if (now - this.fpsAt < 1000) return;
    this.stage.adapt((this.frames * 1000) / (now - this.fpsAt));
    this.frames = 0;
    this.fpsAt = now;
  }

  /** Things that do not need sixty updates a second. */
  private slowWork(now: number): void {
    this.mood();
    this.game.store.pump(now);
    this.app.toasts.tick(now);
    if (now - this.uiAt < UI_EVERY) return;
    this.uiAt = now;
    this.app.refresh();
    const word = this.narration.coach(this.game, this.app.coach.line());
    if (word) void this.narrator.say(word);
    this.stage.setFree(this.app.free());
    const p = this.game.play;
    if (p) this.game.camera = this.stage.view;
    if (p?.mode === 'operate' && p.running && !p.paused && now - this.savedAt > CHECKPOINT_EVERY) {
      this.savedAt = now;
      this.game.store.flush(now);
    }
  }
}

/** Without WebGL there is no game, but there is still an explanation and a way to try again. */
function fatal(err: unknown): void {
  const boot = must('#boot', HTMLElement);
  boot.classList.add('failed');
  const note = boot.querySelector('span');
  if (note) note.textContent = 'AUTOFLOW needs WebGL 2 to draw the workshop, and this browser did not provide it. Turning on hardware acceleration usually helps. Your saved game is untouched.';
  const retry = boot.querySelector('button');
  retry?.addEventListener('click', () => window.location.reload());
  console.error(err);
}

function begin(): void {
  try {
    const main = new Main(must('#game', HTMLCanvasElement), must('#ui', HTMLElement));
    if (import.meta.env.DEV) Object.assign(window, { autoflow: main.debug });
    const loop = (now: number): void => {
      window.requestAnimationFrame(loop);
      main.frame(now);
    };
    window.requestAnimationFrame((now) => {
      loop(now);
      document.querySelector('#boot')?.remove();
    });
  } catch (err) {
    fatal(err);
  }
}
begin();
