import { CLIENTS, MISSIONS, opensAfter } from '../content/missions';
import type { ClientId, Mission } from '../content/missions';
import { def } from '../content/machines';
import { TECH } from '../content/tech';
import { capital } from '../core/graph';
import { MEDALS } from '../core/grade';
import { allDone, isDone, isOpen, owns } from '../game/progress';
import type { Screen } from '../game/game';
import { blueprintFile, download, pickFile, readBlueprint } from '../persistence/backup';
import { LIMITS } from '../persistence/schema';
import type { Blueprint } from '../persistence/schema';
import { button } from './button';
import { Part, cr, h, secs, when } from './dom';
import { icon, medal, portrait } from './icons';
import type { Shell } from './shell';

const STYLE: Record<Mission['style'], string> = {
  Construction: 'Build from nothing', Expansion: 'Grow a small system', Investigation: 'Find what is wrong', Priority: 'Put the urgent first', Resilience: 'Survive trouble',
};

/** Everything outside a floor. The workshop stays visible beside or behind each panel. */
export class Screens extends Part {
  constructor(private readonly sh: Shell) { super('screens'); }
  private beat = 0;
  poke(): void {
    this.beat++;
    this.refresh();
  }

  protected signature(): string {
    const g = this.sh.game;
    const d = g.data;
    if (g.screen === 'play') return 'play';
    return [g.screen, this.beat, d.campaign.credits, d.campaign.unlocked.length, d.blueprints.length, d.sandboxWorkspaces.length, Object.keys(d.campaign.completed).length, d.activeContract?.missionId, d.settings.casing, d.settings.light, g.play ? 1 : 0].join('|');
  }

  protected render(): Node[] {
    const views: Record<Screen, () => Node[]> = {
      play: () => [], title: () => this.title(), hub: () => this.hub(), contracts: () => this.contracts(), sandbox: () => this.sandbox(),
      blueprints: () => this.blueprints(), tech: () => this.tech(), ending: () => this.ending(),
    };
    const { screen } = this.sh.game;
    const kids = views[screen]();
    return kids.length ? [h('main', { class: 'screen ' + screen, data: { scroll: screen } }, ...kids)] : [];
  }

  private go(to: Screen): void {
    this.sh.cue('click');
    this.sh.game.go(to);
  }
  private head(title: string, note: string, back: Screen = 'hub'): HTMLElement {
    return h('header', { class: 'screen-head' }, button({ icon: 'back', aria: 'Back', k: 'back', cls: 'quiet', act: () => this.go(back) }),
      h('div', {}, h('h1', {}, title), h('p', {}, note)), h('div', { class: 'purse' }, icon('coin', 16), h('b', {}, cr(this.sh.game.data.campaign.credits))));
  }

  private title(): Node[] {
    const g = this.sh.game;
    const next = g.resumeTarget();
    return [
      h('h1', { class: 'logo' }, 'AUTOFLOW'), h('p', { class: 'tagline' }, 'Small businesses are drowning in messages. Build them the machines that answer.'),
      h('nav', { class: 'menu', aria: { label: 'Main menu' } },
        button({ icon: 'play', label: next.label, aria: `${next.label}: ${next.detail}`, k: 'go', cls: 'primary big', first: true, act: () => { this.sh.cue('run'); next.act(); } }),
        h('small', {}, next.detail),
        g.fresh ? null : button({ icon: 'wrench', label: 'Workshop', k: 'hub', act: () => this.go('hub') }),
        g.fresh ? button({ icon: 'plan', label: 'Sandbox', k: 'sandbox', act: () => this.go('sandbox') }) : button({ icon: 'flag', label: 'New game', k: 'new', act: () => this.fresh() }),
        button({ icon: 'gear', label: 'Settings', k: 'settings', act: () => this.sh.settings() }),
        button({ icon: 'save', label: 'Save & backup', k: 'backup', act: () => this.sh.settings('save') })),
    ];
  }
  private fresh(): void {
    this.sh.ask('Start a new game?', 'This removes your contracts, credits, blueprints and sandbox floors from this browser. Settings stay. Export a backup first if you may want them back.', 'Delete and start over', () => this.sh.game.newGame(), true);
  }

  private hub(): Node[] {
    const g = this.sh.game;
    const d = g.data;
    const next = g.resumeTarget();
    const done = MISSIONS.filter((m) => isDone(d, m.id)).length;
    const tile = (o: { k: string; name: string; note: string; icon: Parameters<typeof icon>[0]; act: () => void; main?: boolean }): HTMLElement =>
      h('button', { class: 'tile' + (o.main ? ' main' : ''), k: o.k, attr: { type: 'button', ...(o.main ? { 'data-first': '' } : {}) }, click: () => o.act(), on: { pointerenter: () => this.sh.cue('hover') } }, icon(o.icon, o.main ? 26 : 22), h('b', {}, o.name), h('span', {}, o.note));
    return [
      h('header', { class: 'screen-head' }, button({ icon: 'back', aria: 'Back to the title', k: 'back', cls: 'quiet', act: () => this.go('title') }), h('div', {}, h('h1', {}, 'Workshop'), h('p', {}, `Reputation ${d.campaign.reputation}. ${done} of ${MISSIONS.length} contracts finished.`)), h('div', { class: 'purse' }, icon('coin', 16), h('b', {}, cr(d.campaign.credits)))),
      h('div', { class: 'tiles' },
        tile({ k: 'go', name: next.label, note: next.detail, icon: 'play', main: true, act: () => { this.sh.cue('run'); next.act(); } }),
        tile({ k: 'contracts', name: 'Contracts', note: 'Two clients, seven jobs', icon: 'flag', act: () => this.go('contracts') }),
        tile({ k: 'sandbox', name: 'Sandbox', note: d.sandboxWorkspaces.length ? `${d.sandboxWorkspaces.length} saved floors` : 'Every machine, no budget', icon: 'wrench', act: () => this.go('sandbox') })),
      h('div', { class: 'tiles small' },
        tile({ k: 'blueprints', name: 'Blueprints', note: `${d.blueprints.length} of ${LIMITS.blueprints}`, icon: 'plan', act: () => this.go('blueprints') }),
        tile({ k: 'tech', name: 'Technology', note: `${d.campaign.unlocked.length} of ${TECH.length} bought`, icon: 'bolt', act: () => this.go('tech') }),
        tile({ k: 'settings', name: 'Settings', note: 'Sound, display, save', icon: 'gear', act: () => this.sh.settings() })),
      ...(allDone(d) ? [button({ label: 'See the ending again', k: 'ending', cls: 'link', act: () => this.go('ending') })] : []),
    ];
  }

  private contracts(): Node[] {
    const groups = (Object.keys(CLIENTS) as ClientId[]).map((id) => {
      const c = CLIENTS[id];
      return h('section', { class: 'client-group' }, h('div', { class: 'client' }, portrait(id, 56), h('div', {}, h('h2', {}, c.name), h('span', {}, `${c.owner}, ${c.role.toLowerCase()}`))),
        h('ol', { class: 'contracts-list' }, ...MISSIONS.filter((m) => m.client === id).map((m) => this.contract(m))));
    });
    return [this.head('Contracts', 'Finish one and the next one opens.'), h('div', { class: 'groups' }, ...groups)];
  }

  private contract(m: Mission): HTMLElement {
    const g = this.sh.game;
    const d = g.data;
    const open = isOpen(d, m);
    const got = d.campaign.completed[m.id];
    const before = opensAfter(m);
    const live = g.play?.mission === m || d.activeContract?.missionId === m.id;
    const best = got?.best;
    const status = !open ? `Opens after "${before?.title ?? ''}"` : live ? (d.activeContract?.sim ? 'Shift paused' : 'In progress') : best ? `Slowest answers ${secs(best.p95)}, cost ${cr(best.cost)}` : got ? 'Finished in the first AUTOFLOW' : `Reward ${cr(m.reward)}`;
    const tools = m.introduces.map((t) => def(t).name).join(', ');
    return h('li', { class: 'contract' + (open ? '' : ' locked') + (live ? ' live' : '') },
      open ? medal(best?.medal ?? null, 40) : h('span', { class: 'lock' }, icon('lock', 20)),
      h('div', {}, h('h3', {}, `${m.number}. ${m.title}`), h('p', {}, `${STYLE[m.style]}. ${status}.`), open && !got && tools ? h('p', { class: 'new' }, `New: ${tools}`) : null),
      h('div', { class: 'contract-acts' }, button({ label: live ? 'Continue' : got ? 'Improve' : 'Open', aria: `${live ? 'Continue' : 'Open'} ${m.title}`, k: 'c-' + m.id, cls: live || (!got && open) ? 'primary' : '', off: open ? false : status, act: () => { this.sh.cue('run'); g.openContract(m); } }),
        got && owns(d, 'replay') ? button({ label: 'New crowd', aria: `Run ${m.title} with a new crowd`, k: 'n-' + m.id, act: () => g.openContract(m, true) }) : null));
  }

  private sandbox(): Node[] {
    const g = this.sh.game;
    const list = g.data.sandboxWorkspaces;
    const make = (): void => this.sh.name('New sandbox floor', `Floor ${list.length + 1}`, (name) => { const w = g.newWorkspace(name); if (w) g.openWorkspace(w); });
    return [this.head('Sandbox', 'Every machine, no budget, and traffic you control.'),
      h('div', { class: 'row' }, button({ icon: 'plus', label: 'New floor', k: 'new', cls: 'primary', first: true, off: list.length >= LIMITS.workspaces ? `${LIMITS.workspaces} floors is the limit` : false, act: make })),
      list.length ? h('ul', { class: 'cards-list' }, ...list.map((w) => h('li', {}, icon('wrench', 22), h('div', {}, h('b', {}, w.name), h('span', {}, `${count(w.graph.machines.length, 'machine')}, saved ${when(w.savedAt)}`)),
        button({ label: 'Open', aria: `Open ${w.name}`, k: 'o-' + w.id, act: () => { this.sh.cue('run'); g.openWorkspace(w); } }),
        button({ icon: 'trash', aria: `Delete ${w.name}`, k: 'd-' + w.id, cls: 'quiet', act: () => this.sh.ask(`Delete "${w.name}"?`, 'The floor and its traffic settings are removed from this browser. This cannot be undone.', 'Delete floor', () => { g.deleteWorkspace(w.id); this.poke(); }, true) }))))
        : h('p', { class: 'empty' }, 'No floors yet. A new one starts with all four channels in place.')];
  }

  private blueprints(): Node[] {
    const list = this.sh.game.data.blueprints;
    return [this.head('Blueprints', 'Working layouts you can lay down again anywhere the machines are allowed.'),
      h('div', { class: 'row' }, button({ icon: 'upload', label: 'Import a blueprint', k: 'import', act: () => this.importPlan() })),
      list.length ? h('ul', { class: 'cards-list' }, ...list.map((b) => this.plan(b))) : h('p', { class: 'empty' }, 'Save one from any floor: open Operations, then Blueprints.')];
  }
  private plan(b: Blueprint): HTMLElement {
    const g = this.sh.game;
    return h('li', {}, icon('plan', 22), h('div', {}, h('b', {}, b.name), h('span', {}, `${count(b.graph.machines.length, 'machine')}, ${cr(capital(b.graph))}, from ${b.from}`)),
      button({ label: 'Try in sandbox', k: 'u-' + b.id, act: () => { const w = g.newWorkspace(b.name, b); if (w) g.openWorkspace(w); } }),
      button({ icon: 'download', aria: `Export ${b.name}`, k: 'e-' + b.id, cls: 'quiet', act: () => { download(`AUTOFLOW-blueprint-${b.name.replace(/[^\w-]+/g, '-').toLowerCase()}.autoflow-blueprint.json`, blueprintFile(b)); this.sh.say('Blueprint handed to your browser\'s downloads.', 'good'); } }),
      button({ icon: 'trash', aria: `Delete ${b.name}`, k: 'd-' + b.id, cls: 'quiet', act: () => this.sh.ask(`Delete "${b.name}"?`, 'Floors built from it stay as they are.', 'Delete blueprint', () => g.deleteBlueprint(b.id), true) }));
  }
  private importPlan(): void {
    pickFile('.json,application/json', (size, text) => {
      const got = readBlueprint(size, text);
      if (!got.ok) return this.sh.say(got.why, 'bad');
      if (this.sh.game.addBlueprint(got.blueprint)) this.sh.say(`"${got.blueprint.name}" added.`, 'good');
      this.poke();
    }, () => this.sh.say('The file could not be read.', 'bad'));
  }

  private tech(): Node[] {
    const g = this.sh.game;
    const d = g.data;
    const worn = (id: string): boolean => d.settings.casing === id || d.settings.light === id;
    return [this.head('Technology', 'All optional. No contract needs any of it.'), h('ul', { class: 'cards-list tech' }, ...TECH.map((t) => {
      const mine = owns(d, t.id);
      const wear = t.kind !== 'tool';
      const act = !mine ? button({ label: cr(t.price), aria: `Buy ${t.name} for ${t.price} credits`, k: 'b-' + t.id, cls: 'primary', off: d.campaign.credits < t.price ? `${cr(t.price - d.campaign.credits)} short` : false, act: () => this.buy(t.id, t.name) })
        : wear ? button({ label: worn(t.id) ? 'In use' : 'Use', k: 'w-' + t.id, pressed: worn(t.id), act: () => this.wear(t.kind, worn(t.id) ? null : t.id) }) : h('span', { class: 'fine' }, icon('check', 16), 'Yours');
      return h('li', {}, icon(t.kind === 'tool' ? 'bolt' : t.kind === 'light' ? 'gear' : 'grow', 22), h('div', {}, h('b', {}, t.name), h('span', {}, t.about), !mine && d.campaign.credits < t.price ? h('small', {}, `${cr(t.price - d.campaign.credits)} short`) : null), act);
    }))];
  }
  private buy(id: string, name: string): void {
    if (this.sh.game.purchase(id) !== 'ok') return;
    this.sh.cue('upgrade');
    this.sh.say(`${name} is yours.`, 'good');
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
    const golds = MEDALS.map((name) => [name, all.filter((c) => c?.best?.medal === name).length] as const).reverse();
    return [h('h1', {}, 'Both shops run by themselves now'),
      h('div', { class: 'thanks' }, ...(Object.keys(CLIENTS) as ClientId[]).map((id) => {
        const last = [...MISSIONS].reverse().find((m) => m.client === id);
        return h('div', { class: 'client' }, portrait(id, 64), h('blockquote', {}, last?.thanks ?? '', h('span', {}, CLIENTS[id].owner)));
      })),
      h('div', { class: 'facts' }, ...golds.map(([name, n]) => h('div', {}, medal(name, 36), h('b', {}, String(n)), h('span', {}, name))), h('div', {}, h('b', {}, String(all.reduce((n, c) => n + (c?.shifts ?? 0), 0))), h('span', {}, 'good shifts')), h('div', {}, h('b', {}, String(d.campaign.reputation)), h('span', {}, 'reputation'))),
      h('p', {}, 'Medals can still be improved. In the sandbox every machine is free and the traffic is yours to make worse.'),
      h('div', { class: 'row' }, button({ icon: 'wrench', label: 'Open the sandbox', k: 'sb', cls: 'primary big', first: true, act: () => this.go('sandbox') }), button({ label: 'Workshop', k: 'hub', act: () => this.go('hub') }))];
  }
}

const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
