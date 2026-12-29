import { notice } from '../game/coach';
import type { Line } from '../game/coach';
import { button } from './button';
import { Part, h } from './dom';
import { patchFace } from './icons';
import type { Shell } from './shell';

const STEP = ['What Patch sees', 'The idea', 'What to try'] as const;

/** Patch, bottom left. Speaks once about one thing; hints come in three steps, on request. */
export class CoachView extends Part {
  private readonly gone = new Set<string>();
  private hint = 0;
  private hintOpen = false;
  private forFloor = '';

  constructor(private readonly sh: Shell) { super('coach'); }

  line(): Line | null {
    const p = this.sh.game.play;
    const set = this.sh.game.data.settings;
    if (!p || this.sh.game.cover) return null;
    const l = set.hints ? notice(p, set.quips) : null;
    return l && !this.gone.has(p.mission?.id + l.id) ? l : null;
  }

  protected signature(): string {
    const p = this.sh.game.play;
    const id = p?.mission?.id ?? p?.workspace?.id ?? '';
    if (id !== this.forFloor) {
      this.forFloor = id;
      this.hint = 0;
      this.hintOpen = false;
    }
    return [id, this.line()?.id, this.line()?.text, this.hint, this.hintOpen, this.gone.size, this.sh.game.cover].join('|');
  }

  protected render(): Node[] {
    const p = this.sh.game.play;
    if (!p || this.sh.game.cover) return [];
    const l = this.line();
    const hints = p.mission?.hints;
    const face = h('button', { class: 'patch', k: 'patch', attr: { type: 'button' }, title: hints ? 'Ask Patch for a hint' : 'Patch', aria: { label: hints ? 'Ask Patch for a hint' : 'Patch', expanded: this.hintOpen }, click: () => { if (hints) this.ask(!this.hintOpen); } }, patchFace(this.hintOpen ? 'thinking' : l?.mood ?? 'calm'));
    if (this.hintOpen && hints) {
      return [face, h('div', { class: 'bubble' }, h('b', {}, STEP[this.hint]), h('p', {}, hints[this.hint]),
        h('div', { class: 'row' }, this.hint < 2 ? button({ label: 'Tell me more', k: 'h-more', cls: 'link', act: () => { this.hint++; this.sh.cue('click'); this.refresh(); } }) : null, button({ label: 'Thanks', k: 'h-ok', cls: 'link', act: () => this.ask(false) })))];
    }
    if (!l) return [face];
    return [face, h('div', { class: 'bubble' + (l.quip ? ' quip' : '') }, h('p', {}, l.text), button({ icon: 'close', aria: 'Dismiss', k: 'h-x', cls: 'quiet small', act: () => { this.gone.add(p.mission?.id + l.id); this.sh.cue('close'); this.refresh(); } }))];
  }

  private ask(open: boolean): void {
    this.hintOpen = open;
    this.sh.cue(open ? 'open' : 'close');
    this.refresh();
  }
}
