import { CLIENTS, MISSIONS, opensAfter } from '../content/missions';
import type { ClientId, Mission } from '../content/missions';
import { extraOpen, isDone, isOpen, nextMission, owns } from '../game/progress';
import type { Extra } from '../game/progress';
import { button } from './button';
import { h, s, secs } from './dom';
import { icon, medal, portrait } from './icons';
import type { IconName } from './icons';
import type { Shell } from './shell';

/** Where each level stands on the map, in percent: across for wide windows, winding down for tall ones. */
const WIDE = [[8, 72], [21, 46], [34, 72], [53, 46], [66, 72], [79, 46], [92, 72]] as const;
const TALL = [[18, 33], [50, 24], [82, 33], [84, 66], [61, 81], [38, 67], [15, 82]] as const;
const EXTRAS: readonly { id: Extra; name: string; icon: IconName; after: number }[] = [
  { id: 'tech', name: 'Shop', icon: 'shop', after: 1 }, { id: 'sandbox', name: 'Free play', icon: 'wrench', after: 3 }, { id: 'blueprints', name: 'Blueprints', icon: 'plan', after: 3 },
];

/** A soft line through all the stops, drawn as far as the player has come. */
function road(at: readonly (readonly [number, number])[], upto: number, cls: string): SVGElement {
  const d = (n: number): string => at.slice(0, n).map(([x, y], i) => {
    if (i === 0) return `M${x} ${y}`;
    const [a, b] = at[i - 1];
    return `C${(a + x) / 2} ${b} ${(a + x) / 2} ${y} ${x} ${y}`;
  }).join('');
  return s('svg', { class: 'road ' + cls, viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { d: d(at.length) }), s('path', { class: 'walked', d: d(upto) }));
}

/** The way through the game: seven stops on a paper map, and a card for the one that is chosen. */
export class LevelMap {
  private picked: string | null = null;
  constructor(private readonly sh: Shell, private readonly redraw: () => void) {}

  get key(): string { return this.picked ?? ''; }
  private get now(): Mission {
    const d = this.sh.game.data;
    return MISSIONS.find((m) => m.id === this.picked) ?? MISSIONS.find((m) => m.id === d.activeContract?.missionId) ?? nextMission(d) ?? MISSIONS[0];
  }

  render(): Node[] {
    const d = this.sh.game.data;
    const reached = MISSIONS.filter((m) => isOpen(d, m)).length;
    return [
      h('section', { class: 'map', aria: { label: 'Levels' } }, road(WIDE, reached, 'wide'), road(TALL, reached, 'tall'),
        ...(Object.keys(CLIENTS) as ClientId[]).map((id) => h('div', { class: 'shopkeeper ' + id }, portrait(id, 58), h('div', {}, h('b', {}, CLIENTS[id].name), h('span', {}, CLIENTS[id].owner)))),
        ...MISSIONS.map((m, i) => this.stop(m, i))),
      this.card(this.now),
      h('nav', { class: 'extras', aria: { label: 'More' } }, ...EXTRAS.map((e) => {
        const open = extraOpen(d, e.id);
        return button({ icon: open ? e.icon : 'lock', label: open ? e.name : `${e.name} · after level ${e.after}`, k: e.id, cls: 'chunky' + (open ? '' : ' shut'), off: open ? false : `Opens after level ${e.after}`, act: () => { this.sh.cue('click'); this.sh.game.go(e.id); } });
      })),
    ];
  }

  private stop(m: Mission, i: number): HTMLElement {
    const d = this.sh.game.data;
    const open = isOpen(d, m);
    const done = isDone(d, m.id);
    const next = open && !done;
    const best = d.campaign.completed[m.id]?.best?.medal ?? null;
    const state = done ? `finished${best ? `, ${best} medal` : ''}` : next ? 'open' : 'locked';
    return h('button', {
      class: 'stop' + (done ? ' done' : next ? ' next' : ' shut') + (m === this.now ? ' on' : ''), k: 'c-' + m.id, attr: { type: 'button' }, aria: { label: `Level ${m.number}, ${m.title}, ${state}`, pressed: m === this.now },
      style: `--x:${WIDE[i][0]}%;--y:${WIDE[i][1]}%;--tx:${TALL[i][0]}%;--ty:${TALL[i][1]}%`,
      click: () => this.choose(m), on: { pointerenter: () => this.sh.cue('hover') },
    }, open ? h('b', {}, String(m.number)) : icon('lock', 24), done ? medal(best ?? 'bronze', 34) : null);
  }

  /** First tap looks, second tap goes. */
  private choose(m: Mission): void {
    if (m === this.now && isOpen(this.sh.game.data, m)) return this.enter(m);
    this.picked = m.id;
    this.sh.cue('pick');
    this.redraw();
  }
  private enter(m: Mission, crowd = false): void {
    this.sh.cue('run');
    this.picked = null;
    this.sh.game.openContract(m, crowd);
  }

  private card(m: Mission): HTMLElement {
    const g = this.sh.game;
    const d = g.data;
    const open = isOpen(d, m);
    const got = d.campaign.completed[m.id];
    const live = g.play?.mission === m || d.activeContract?.missionId === m.id;
    const best = got?.best;
    return h('section', { class: 'level-card', aria: { label: `Level ${m.number}` } }, open ? medal(best?.medal ?? null, 62) : h('span', { class: 'lock' }, icon('lock', 30)),
      h('div', {}, h('h2', {}, m.title), h('div', { class: 'chip-facts' }, ...(!open ? [h('span', {}, `Finish level ${opensAfter(m)?.number ?? 1} first`)]
        : best ? [h('span', { class: 'chip-fact', title: 'Slowest answers' }, icon('bolt', 18), h('b', {}, secs(best.p95))), h('span', { class: 'chip-fact', title: 'What it cost' }, icon('coin', 18), h('b', {}, String(best.cost)))]
          : m.goals.map((x) => h('span', { class: 'chip-fact' }, icon(x.icon, 18), h('b', {}, x.text)))))),
      got && owns(d, 'replay') ? button({ icon: 'people', label: 'New crowd', aria: `Run ${m.title} with a new crowd`, k: 'n-' + m.id, cls: 'chunky', act: () => this.enter(m, true) }) : null,
      button({ icon: open ? 'play' : 'lock', label: live ? 'Continue' : got ? 'Improve' : 'Play', k: 'go', cls: 'go', first: open, off: open ? false : 'Still locked', act: () => this.enter(m) }));
  }
}
