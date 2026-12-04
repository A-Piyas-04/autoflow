import { LEVELS } from '../scenes/flow/levels';
import type { FlowScene } from '../scenes/flow/scene';
import type { FlowRun } from '../scenes/flow/state';
import { el, esc, hit } from './dom';
import { bindSettings, settingsHtml } from './settings';
import type { SettingsPort } from './settings';

/** What the page around the game can do: shut the session down, and start it again. */
export interface Shell {
  quit(): void;
  wake(): void;
}

type Side = 'none' | 'settings' | 'controls' | 'restart' | 'requests' | 'home' | 'quit' | 'bye';

const ITEMS: readonly [Side | 'resume', string, string][] = [
  ['resume', 'Resume', 'Esc'], ['restart', 'Restart request', ''], ['requests', 'Requests', ''],
  ['settings', 'Settings', ''], ['controls', 'Controls', ''], ['home', 'Main menu', ''], ['quit', 'Quit game', ''],
];

const CONTROLS: readonly [string, string][] = [
  ['<kbd>Click</kbd> a part, then an empty spot', 'Place it on the board'],
  ['<kbd>Drag</kbd> from a node onto another', 'Wire them, either way round'],
  ['<kbd>Click</kbd> a node', 'Open its menu'],
  ['<kbd>Right-click</kbd> or hold on touch', 'Remove a node or a wire'],
  ['<kbd>1</kbd> to <kbd>9</kbd>', 'Pick a part'],
  ['<kbd>Space</kbd>', 'Run or stop the workflow'],
  ['<kbd>Enter</kbd>', 'Skip the replay, carry on'],
  ['<kbd>Esc</kbd> or <kbd>P</kbd>', 'Pause'],
  ['<kbd>M</kbd>', 'Mute'],
];

/** True once the player has changed the board, so leaving would throw work away. */
function edited(r: FlowRun): boolean {
  return r.wired || r.runs > 0 || r.nodes.some((n) => n.born > 0) || r.wires.length !== (r.level.prebuilt?.wires.length ?? 0);
}

const confirm = (text: string, yes: string, no: string, act: string): string =>
  `<div class="ask"><p>${text}</p><button class="yes" data-pause="${act}!">${yes}</button><button class="no" data-pause="back">${no}</button></div>`;

/**
 * The pause menu: the game freezes behind a dimmed, blurred board. Anything that throws
 * the board away asks first. Quit saves, tries to close the tab, and if the browser will
 * not allow that, leaves a goodbye screen.
 */
export class PauseMenu {
  readonly root = el('pause');
  private side: Side = 'none';
  private seen = '';

  constructor(private readonly scene: FlowScene, private readonly port: SettingsPort, private readonly shell: Shell) {
    this.root.hidden = true;
    this.root.addEventListener('click', (e) => this.click(hit(e, '[data-pause]')?.dataset.pause ?? ''));
    bindSettings(this.root, port, () => {
      this.seen = '';
    });
  }

  private click(act: string): void {
    const s = this.scene;
    const go: Record<string, () => void> = {
      'resume': () => s.resume(), 'back': () => this.open('none'),
      'restart': () => this.ask('restart'), 'restart!': () => s.restart(),
      'requests': () => this.ask('requests'), 'requests!': () => s.toMap(),
      'home': () => this.ask('home'), 'home!': () => s.toHome(),
      'settings': () => this.open(this.side === 'settings' ? 'none' : 'settings'),
      'controls': () => this.open(this.side === 'controls' ? 'none' : 'controls'),
      'quit': () => this.open('quit'), 'quit!': () => this.quit(), 'wake': () => this.wake(),
    };
    go[act]?.();
  }

  /** Restart and leaving only ask when there is work on the board to lose. */
  private ask(side: 'restart' | 'requests' | 'home'): void {
    if (edited(this.scene.run)) this.open(side);
    else this.click(side + '!');
  }

  private open(side: Side): void {
    this.side = side;
    this.scene.sound(side === 'none' ? 'shut' : 'select', 1.1);
  }

  /** Draw the goodbye screen first: once the shell stops the loop, nothing redraws. */
  private quit(): void {
    this.side = 'bye';
    this.update();
    this.shell.quit();
  }

  private wake(): void {
    this.side = 'none';
    this.shell.wake();
    this.scene.toHome();
  }

  update(): void {
    const show = this.scene.paused || this.side === 'bye';
    this.root.hidden = !show;
    if (!show) {
      this.side = 'none';
      this.seen = '';
      return;
    }
    const sig = `${this.side}|${this.scene.run.index}`;
    if (sig === this.seen) return;
    this.seen = sig;
    this.root.dataset.side = this.side;
    this.root.innerHTML = this.side === 'bye' ? this.bye() : this.menu();
    this.root.querySelector<HTMLElement>(this.side === 'none' ? '[data-pause="resume"]' : '.side button, .side input')?.focus();
  }

  private menu(): string {
    const r = this.scene.run;
    const items = ITEMS.map(([id, label, key]) =>
      `<button class="pb${id === this.side ? ' on' : ''}${id === 'quit' ? ' end' : ''}" data-pause="${id}"><span>${label}</span>${key ? `<kbd>${key}</kbd>` : ''}</button>`).join('');
    return '<div class="dim" data-pause="resume"></div><div class="panel">' +
      `<header><h2>Paused</h2><p>${esc(r.level.client)}, request ${r.index + 1} of ${LEVELS.length}: ${esc(r.level.title)}</p></header>` +
      `<nav class="list">${items}</nav>${this.sidePanel()}</div>`;
  }

  private sidePanel(): string {
    const side: Record<Side, () => string> = {
      none: () => '',
      settings: () => `<h3>Settings</h3>${settingsHtml(this.port.options, 'Reloads the game. Solved requests are kept.')}`,
      controls: () => `<h3>Controls</h3><dl class="keys">${CONTROLS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`,
      restart: () => confirm('Restart this request? The board is cleared and the replay plays again.', 'Restart', 'Cancel', 'restart'),
      requests: () => confirm('Leave this request? Your workflow on the board is not kept.', 'Leave', 'Stay', 'requests'),
      home: () => confirm('Back to the main menu? Your workflow on the board is not kept.', 'Leave', 'Stay', 'home'),
      quit: () => confirm('Quit AUTOFLOW? Your solved requests, stars and settings are saved.', 'Quit', 'Keep playing', 'quit'),
      bye: () => '',
    };
    const html = side[this.side]();
    return html ? `<section class="side">${html}</section>` : '';
  }

  private bye(): string {
    const solved = LEVELS.filter((_, i) => this.scene.isDone(i)).length;
    return '<div class="bye"><h2>Shift over</h2>' +
      `<p>${solved} of ${LEVELS.length} requests solved. Everything is saved on this device, so you can close this tab.</p>` +
      '<button class="yes" data-pause="wake">Back to the title</button></div>';
  }
}
