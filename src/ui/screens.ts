import { CLIENTS, MISSIONS } from '../content/missions';
import type { ClientId } from '../content/missions';
import { TECH } from '../content/tech';
import type { Tech } from '../content/tech';
import { CASINGS } from '../art/palette';
import { MEDALS } from '../core/grade';
import { allDone, owns } from '../game/progress';
import type { Screen } from '../game/game';
import { blueprintFile, download, pickFile, readBlueprint } from '../persistence/backup';
import { LIMITS } from '../persistence/schema';
import type { Blueprint } from '../persistence/schema';
import { button } from './button';
import { Part, h, when } from './dom';
import { icon, medal, portrait } from './icons';
import { LevelMap } from './levelmap';
import { logo } from './logo';
import type { Shell } from './shell';

/** Everything outside a floor, always with the workshop behind it. */
export class Screens extends Part {
  private readonly map: LevelMap;
  private beat = 0;
  constructor(private readonly sh: Shell) {
    super('screens');
    this.map = new LevelMap(sh, () => this.poke());
  }
  poke(): void {
    this.beat++;
    this.refresh();
  }

  protected signature(): string {
    const g = this.sh.game;
    const d = g.data;
    if (g.screen === 'play') return 'play';
    return [g.screen, this.beat, this.map.key, d.campaign.credits, d.campaign.unlocked.length, d.blueprints.length, d.sandboxWorkspaces.length, Object.keys(d.campaign.completed).length, d.activeContract?.missionId, d.settings.casing, d.settings.light, d.settings.mute, g.play ? 1 : 0].join('|');
  }

  protected render(): Node[] {
    const views: Record<Screen, () => Node[]> = {
      play: () => [], title: () => this.title(), hub: () => this.hub(), sandbox: () => this.sandbox(), blueprints: () => this.blueprints(), tech: () => this.shop(), ending: () => this.ending(),
    };
    const { screen } = this.sh.game;
    const kids = views[screen]();
    return kids.length ? [h('main', { class: 'screen ' + screen, data: { scroll: screen } }, ...kids)] : [];
  }

  private go(to: Screen): void {
    this.sh.cue('click');
    this.sh.game.go(to);
  }
  private head(name: string, back: Screen = 'hub'): HTMLElement {
    const { credits } = this.sh.game.data.campaign;
    return h('header', { class: 'screen-head' }, button({ icon: back === 'title' ? 'home' : 'back', label: back === 'title' ? 'Main menu' : 'Back', k: 'back', cls: 'chunky', act: () => this.go(back) }),
      h('h1', {}, name), h('div', { class: 'coin-chip', title: 'Your coins', role: 'img', aria: { label: `${credits} coins` } }, icon('coin', 22), h('b', {}, credits.toLocaleString('en-GB'))));
  }

  private title(): Node[] {
    const g = this.sh.game;
    const next = g.resumeTarget();
    const { mute } = g.data.settings;
    return [logo(), h('nav', { class: 'title-menu', aria: { label: 'Main menu' } },
      button({ icon: 'play', label: next.label, aria: `${next.label}: ${next.detail}`, k: 'go', cls: 'go', first: true, act: () => { this.sh.cue('run'); next.act(); } }),
      h('div', { class: 'row' }, g.fresh ? null : button({ icon: 'map', label: 'Levels', k: 'hub', cls: 'chunky', act: () => this.go('hub') }),
        button({ icon: 'gear', label: 'Settings', k: 'settings', cls: 'chunky', act: () => this.sh.settings() }),
        button({ icon: mute ? 'mute' : 'sound', aria: mute ? 'Turn the sound on' : 'Turn the sound off', k: 'mute', cls: 'chunky', act: () => { g.data.settings.mute = !mute; this.sh.applySettings(); } })),
      g.fresh ? null : button({ label: 'New game', k: 'new', cls: 'link', act: () => this.fresh() }))].filter((x) => x !== null);
  }
  private fresh(): void {
    this.sh.ask('Start over?', 'Levels, coins, blueprints and free-play floors are deleted. Settings stay.', 'Delete and start over', () => this.sh.game.newGame(), true);
  }

  private hub(): Node[] {
    return [this.head('Levels', 'title'), ...this.map.render(), ...(allDone(this.sh.game.data) ? [button({ label: 'See the ending again', k: 'ending', cls: 'link', act: () => this.go('ending') })] : [])];
  }

  private sandbox(): Node[] {
    const g = this.sh.game;
    const list = g.data.sandboxWorkspaces;
    const make = (): void => this.sh.name('New floor', `Floor ${list.length + 1}`, (name) => { const w = g.newWorkspace(name); if (w) g.openWorkspace(w); });
    return [this.panel(this.head('Free play'), h('p', { class: 'one-line' }, 'Every machine is free. You make the weather.'),
      h('ul', { class: 'cards-list' }, ...list.map((w) => h('li', {}, icon('wrench', 24), h('div', {}, h('b', {}, w.name), h('span', {}, `${count(w.graph.machines.length, 'machine')}, ${when(w.savedAt)}`)),
        button({ icon: 'play', label: 'Open', aria: `Open ${w.name}`, k: 'o-' + w.id, cls: 'primary', act: () => { this.sh.cue('run'); g.openWorkspace(w); } }),
        button({ icon: 'trash', aria: `Delete ${w.name}`, k: 'd-' + w.id, cls: 'quiet', act: () => this.sh.ask(`Delete "${w.name}"?`, 'This cannot be undone.', 'Delete', () => { g.deleteWorkspace(w.id); this.poke(); }, true) })))),
      button({ icon: 'plus', label: 'New floor', k: 'new', cls: 'go', first: true, off: list.length >= LIMITS.workspaces ? `${LIMITS.workspaces} floors is the limit` : false, act: make }))];
  }

  private blueprints(): Node[] {
    const list = this.sh.game.data.blueprints;
    return [this.panel(this.head('Blueprints'), h('p', { class: 'one-line' }, 'Floors you kept, ready to lay down again.'),
      list.length ? h('ul', { class: 'cards-list' }, ...list.map((b) => this.plan(b))) : h('p', { class: 'empty' }, 'None yet. Keep one from the Details panel on any floor.'),
      button({ icon: 'upload', label: 'Import a file', k: 'import', cls: 'chunky', act: () => this.importPlan() }))];
  }
  private plan(b: Blueprint): HTMLElement {
    const g = this.sh.game;
    return h('li', {}, icon('plan', 24), h('div', {}, h('b', {}, b.name), h('span', {}, `${count(b.graph.machines.length, 'machine')}, from ${b.from}`)),
      button({ icon: 'play', label: 'Try it', aria: `Try ${b.name} in free play`, k: 'u-' + b.id, cls: 'primary', act: () => { const w = g.newWorkspace(b.name, b); if (w) g.openWorkspace(w); } }),
      button({ icon: 'download', aria: `Export ${b.name}`, k: 'e-' + b.id, cls: 'quiet', act: () => { download(`AUTOFLOW-blueprint-${b.name.replace(/[^\w-]+/g, '-').toLowerCase()}.autoflow-blueprint.json`, blueprintFile(b)); this.sh.say('Saved to your downloads.', 'good'); } }),
      button({ icon: 'trash', aria: `Delete ${b.name}`, k: 'd-' + b.id, cls: 'quiet', act: () => this.sh.ask(`Delete "${b.name}"?`, 'Floors built from it stay as they are.', 'Delete', () => g.deleteBlueprint(b.id), true) }));
  }
  private importPlan(): void {
    pickFile('.json,application/json', (size, text) => {
      const got = readBlueprint(size, text);
      if (!got.ok) return this.sh.say(got.why, 'bad');
      if (this.sh.game.addBlueprint(got.blueprint)) this.sh.say(`"${got.blueprint.name}" added.`, 'good');
      this.poke();
    }, () => this.sh.say('The file could not be read.', 'bad'));
  }

  private shop(): Node[] {
    return [this.panel(this.head('Shop'), h('ul', { class: 'wares' }, ...TECH.map((t) => this.ware(t))))];
  }
  private ware(t: Tech): HTMLElement {
    const d = this.sh.game.data;
    const mine = owns(d, t.id);
    const worn = d.settings.casing === t.id || d.settings.light === t.id;
    const short = t.price - d.campaign.credits;
    const paint = t.kind === 'casing' ? `background:var(--${CASINGS[t.id]})` : t.kind === 'light' ? 'background:var(--dusk)' : '';
    const act = !mine ? button({ icon: 'coin', label: String(t.price), aria: `Buy ${t.name} for ${t.price} coins`, k: 'b-' + t.id, cls: 'primary', off: short > 0 ? `${short} coins short` : false, act: () => this.buy(t.id, t.name) })
      : t.kind !== 'tool' ? button({ label: worn ? 'In use' : 'Use', aria: `${worn ? 'Stop using' : 'Use'} ${t.name}`, k: 'w-' + t.id, pressed: worn, act: () => this.wear(t.kind, worn ? null : t.id) }) : h('span', { class: 'fine' }, icon('check', 18), 'Yours');
    return h('li', { class: mine ? 'mine' : '' }, h('span', { class: 'swatch', style: paint }, t.kind === 'tool' ? icon(t.id === 'replay' ? 'people' : 'bolt', 34) : null), h('b', {}, t.name), h('span', {}, t.about), act);
  }
  private buy(id: string, name: string): void {
    if (this.sh.game.purchase(id) !== 'ok') return;
    this.sh.cue('upgrade');
    this.sh.say(`${name} is yours!`, 'good');
    this.sh.applySettings();
    this.poke();
  }
  private wear(kind: string, id: string | null): void {
    const s = this.sh.game.data.settings;
    if (kind === 'casing') s.casing = id ?? 'stone';
    else s.light = id ?? 'day';
    this.sh.cue('click');
    this.sh.applySettings();
    this.poke();
  }

  private ending(): Node[] {
    const d = this.sh.game.data;
    const all = MISSIONS.map((m) => d.campaign.completed[m.id]);
    const medals = MEDALS.map((name) => [name, all.filter((c) => c?.best?.medal === name).length] as const).reverse();
    return [this.panel(h('h1', {}, 'Both shops run by themselves!'),
      ...(Object.keys(CLIENTS) as ClientId[]).map((id) => h('div', { class: 'said' }, portrait(id, 72), h('p', { class: 'speech' }, [...MISSIONS].reverse().find((m) => m.client === id)?.thanks ?? ''))),
      h('div', { class: 'medal-row' }, ...medals.map(([name, n]) => h('div', {}, medal(name, 64), h('b', {}, `× ${n}`)))),
      h('div', { class: 'row' }, button({ icon: 'map', label: 'Levels', k: 'hub', cls: 'chunky', act: () => this.go('hub') }), button({ icon: 'wrench', label: 'Free play', k: 'sb', cls: 'go', first: true, act: () => this.go('sandbox') })))];
  }

  private panel(...kids: Node[]): HTMLElement { return h('section', { class: 'panel' }, ...kids); }
}

const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
