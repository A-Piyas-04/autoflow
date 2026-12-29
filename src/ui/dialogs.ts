import type { Game } from '../game/game';
import { MISSIONS } from '../content/missions';
import { capital } from '../core/graph';
import { backupName, download, pickFile, readBackup } from '../persistence/backup';
import type { SaveEnvelope } from '../persistence/schema';
import { button } from './button';
import { h, when } from './dom';
import type { Modals } from './modal';
import { settingsBody } from './settings';
import type { SettingsTab, Shell } from './shell';

/** The dialogs that more than one place opens. */
export class Dialogs {
  constructor(private readonly sh: Shell, private readonly modals: Modals) {}
  private get game(): Game { return this.sh.game; }

  settings(tab: SettingsTab = 'audio'): void {
    let now = tab;
    this.sh.cue('open');
    this.modals.show({ title: 'Settings', cls: 'wide', body: () => settingsBody(this.sh, now, (t) => { now = t; this.sh.cue('click'); this.modals.redraw(); }) });
  }

  /** The way out of a floor, and back in. Closing it carries on exactly where the shift was. */
  pause(): void {
    const p = this.game.play;
    if (!p) return;
    let resume = p.running && !p.paused;
    if (resume) p.togglePause();
    const leave = (act: () => void) => (): void => {
      resume = false;
      this.sh.cue('click');
      this.modals.closeAll();
      act();
    };
    const restart = p.mode === 'operate' ? leave(() => p.operate())
      : leave(() => this.sh.ask('Clear the floor?', 'You get all your coins back. Undo is possible.', 'Clear it', () => p.clear(), true));
    this.modals.show({
      title: 'Paused', cls: 'narrow pause', closed: () => { if (resume && p.running && p.paused) p.togglePause(); },
      body: () => {
        const s = this.game.data.settings;
        return [h('nav', { class: 'menu', aria: { label: 'Pause menu' } },
          button({ icon: 'play', label: 'Resume', k: 'p-go', cls: 'go', first: true, act: () => this.modals.close() }),
          button({ icon: 'undo', label: p.mode === 'operate' ? 'Restart the day' : 'Start over', k: 'p-re', cls: 'chunky', off: p.mode !== 'operate' && p.history.peekUndo() === null && p.spent === 0 ? 'Nothing to clear yet' : false, act: restart }),
          button({ icon: 'map', label: p.mission ? 'Levels' : 'My floors', k: 'p-hub', cls: 'chunky', act: leave(() => this.game.leaveFloor(p.mission ? 'hub' : 'sandbox')) }),
          button({ icon: 'home', label: 'Main menu', k: 'p-title', cls: 'chunky', act: leave(() => this.game.leaveFloor('title')) }),
          h('div', { class: 'row even' }, button({ icon: 'gear', label: 'Settings', k: 'p-set', cls: 'chunky', act: () => this.settings() }),
            button({ icon: s.mute ? 'mute' : 'sound', label: s.mute ? 'Sound: off' : 'Sound: on', k: 'p-mute', cls: 'chunky', act: () => { s.mute = !s.mute; this.sh.applySettings(); this.sh.cue('click'); this.modals.redraw(); } })),
          h('small', {}, 'Everything is saved by itself.'))];
      },
    });
  }

  ask(title: string, body: string, yes: string, act: () => void, danger = false): void {
    this.modals.show({
      title, cls: 'narrow', body: () => [h('p', {}, body)],
      foot: () => [button({ label: 'Cancel', k: 'no', first: true, act: () => this.modals.close() }), button({ label: yes, k: 'yes', cls: danger ? 'danger solid' : 'primary', act: () => { this.modals.close(); act(); } })],
    });
  }

  name(title: string, initial: string, act: (name: string) => void): void {
    const input = h('input', { k: 'name', attr: { type: 'text', maxlength: '40', value: initial, 'data-first': '', 'aria-label': 'Name' } });
    const ok = (): void => { this.modals.close(); act(input.value); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    this.modals.show({ title, cls: 'narrow', body: () => [h('label', { class: 'field' }, h('span', {}, 'Name'), input)], foot: () => [button({ label: 'Cancel', k: 'no', act: () => this.modals.close() }), button({ label: 'Save', k: 'yes', cls: 'primary', act: ok })] });
    input.select();
  }

  /** Blueprints, from the floor: keep this one, or lay down another. */
  plans(): void {
    const p = this.game.play;
    if (!p) return;
    this.modals.show({
      title: 'Blueprints', body: () => [
        button({ icon: 'save', label: 'Keep this floor as a blueprint', k: 'keep', cls: 'primary', off: p.graph.machines.every((m) => m.fixed) ? 'There is nothing of yours on the floor yet' : false, act: () => this.sh.name('Name this blueprint', p.mission?.title ?? p.workspace?.name ?? 'Plan', (name) => {
          if (this.game.saveBlueprint(name, p.graph, p.mission?.title ?? 'Free play')) this.sh.say('Blueprint saved.', 'good');
          this.modals.redraw();
        }) }),
        h('p', { class: 'note' }, 'Laying one down replaces your machines. You can undo it.'),
        h('ul', { class: 'cards-list' }, ...this.game.data.blueprints.map((b) => h('li', {}, h('div', {}, h('b', {}, b.name), h('span', {}, `${capital(b.graph)} coins, from ${b.from}`)),
          button({ label: 'Lay down', aria: `Lay down ${b.name}`, k: 'use-' + b.id, act: () => { this.modals.close(); if (this.game.useBlueprint(b)) this.sh.say(`"${b.name}" is on the floor.`, 'good'); } })))),
        this.game.data.blueprints.length ? null : h('p', { class: 'empty' }, 'No blueprints yet.'),
      ],
    });
  }

  // ---- backup files --------------------------------------------------------------------

  exportSave(): void {
    const at = new Date();
    this.game.data.lastExport = at.toISOString();
    download(backupName(at), JSON.stringify(this.game.store.snapshot(), null, 1));
    this.game.saveNow();
    this.sh.say('Backup handed to your browser\'s downloads.', 'good');
    this.modals.redraw();
  }

  importSave(): void {
    pickFile('.json,application/json', (size, text) => {
      const got = readBackup(size, text);
      if (got.ok) this.preview(got.env);
      else this.modals.show({ title: 'This backup cannot be used', cls: 'narrow', body: () => [h('p', {}, got.why), h('p', {}, 'Your current game has not been touched.')], foot: () => [button({ label: 'Close', k: 'no', first: true, act: () => this.modals.close() })] });
    }, () => this.sh.say('The file could not be read. Your current game has not been touched.', 'bad'));
  }

  /** Show what is inside before anything is replaced. */
  private preview(env: SaveEnvelope): void {
    const row = (d: SaveEnvelope['data']): string[] => [`${Object.keys(d.campaign.completed).length} of ${MISSIONS.length}`, String(d.campaign.credits), String(d.sandboxWorkspaces.length), String(d.blueprints.length)];
    const [a, b] = [row(this.game.data), row(env.data)];
    const names = ['Levels finished', 'Coins', 'Free-play floors', 'Blueprints'];
    this.modals.show({
      title: 'Replace your game with this backup?', body: () => [
        h('table', { class: 'impact' }, h('thead', {}, h('tr', {}, h('td'), h('th', { attr: { scope: 'col' } }, 'Now'), h('th', { attr: { scope: 'col' } }, 'Backup'))),
          h('tbody', {}, h('tr', {}, h('th', { attr: { scope: 'row' } }, 'Saved'), h('td', {}, when(this.game.store.savedAt)), h('td', {}, when(env.savedAt))), ...names.map((n, i) => h('tr', {}, h('th', { attr: { scope: 'row' } }, n), h('td', {}, a[i]), h('td', {}, b[i]))))),
        h('p', {}, 'Everything in this browser is replaced, settings included.'),
        button({ icon: 'download', label: 'Export the current game first', k: 'first-exp', act: () => this.exportSave() }),
      ],
      foot: () => [button({ label: 'Cancel', k: 'no', first: true, act: () => this.modals.close() }), button({ label: 'Replace my game', k: 'yes', cls: 'danger solid', act: () => this.restore(env) })],
    });
  }

  private restore(env: SaveEnvelope): void {
    this.modals.closeAll();
    if (this.game.importSave(env.data)) {
      this.sh.applySettings();
      this.sh.say('Backup restored.', 'good');
      return;
    }
    this.ask('The backup could not be stored', `${this.game.store.problem} Nothing was replaced. You can still play it for this visit; export again before you close the tab.`, 'Play without saving', () => { this.game.playUnsaved(env.data); this.sh.applySettings(); });
  }

  /** Two tabs, one save: the player chooses, and can keep a copy either way. */
  conflict(): void {
    this.modals.show({
      title: 'AUTOFLOW is open in another tab', escape: false, body: () => [h('p', {}, 'The other tab saved newer progress, so this one has stopped saving. Nothing is lost yet.'),
        button({ icon: 'download', label: 'Export this tab\'s game', k: 'c-exp', act: () => this.exportSave() })],
      foot: () => [button({ label: 'Keep this tab\'s game', k: 'c-mine', act: () => { this.modals.close(); this.game.store.takeOver(this.game.now); } }), button({ label: 'Load the newer game', k: 'c-new', cls: 'primary', first: true, act: () => window.location.reload() })],
    });
  }
}
