import { notice } from '../game/coach';
import type { Line } from '../game/coach';
import type { Play } from '../game/play';
import { button } from './button';
import { Part, h, rich } from './dom';
import { patchFace } from './icons';
import type { Shell } from './shell';

/** Patch, bottom left. Says one short thing at a time; tap for a hint, in three steps. */
export class CoachView extends Part {
  private readonly gone = new Set<string>();
  private hint = 0;
  private hintOpen = false;
  private forFloor = '';
  /** The problem whose cause is being told. */
  private asked = '';

  constructor(private readonly sh: Shell) { super('coach'); }

  line(): Line | null {
    const p = this.sh.game.play;
    if (!p || this.sh.game.cover) return null;
    const l = this.sh.guided ? notice(p, this.sh.game.data.settings.quips) : null;
    return l && !this.gone.has(p.mission?.id + l.id) ? l : null;
  }

  /** Stops the shift the first time something is worth stopping for. */
  halt(): void {
    const p = this.sh.game.play;
    const l = this.line();
    if (!p || !l?.halt || this.gone.has('halt:' + l.id)) return;
    this.gone.add('halt:' + l.id);
    if (!p.paused) p.togglePause();
    this.sh.cue('crowd');
  }

  protected signature(): string {
    const p = this.sh.game.play;
    const id = p?.mission?.id ?? p?.workspace?.id ?? '';
    if (id !== this.forFloor) {
      this.forFloor = id;
      this.hint = 0;
      this.hintOpen = false;
    }
    const l = this.line();
    return [id, l?.id, l?.text, this.hint, this.hintOpen, this.asked, this.gone.size, this.sh.game.cover].join('|');
  }

  protected render(): Node[] {
    const p = this.sh.game.play;
    if (!p || this.sh.game.cover) return [];
    const l = this.line();
    const hints = l?.lesson ? undefined : p.mission?.hints;
    const ask = hints ? 'Ask Patch for a hint' : 'Patch';
    const face = h('button', { class: 'patch', k: 'patch', attr: { type: 'button' }, title: ask, aria: { label: ask, expanded: this.hintOpen }, click: () => { if (hints) this.ask(!this.hintOpen); } }, patchFace(this.hintOpen ? 'thinking' : l?.mood ?? 'calm', 60));
    if (this.hintOpen && hints) {
      return [face, h('div', { class: 'bubble' }, h('p', {}, hints[this.hint]),
        h('div', { class: 'row' }, h('span', { class: 'dots', role: 'img', aria: { label: `Hint ${this.hint + 1} of 3` } }, ...hints.map((_, i) => h('i', { class: i <= this.hint ? 'on' : '' }))),
          this.hint < 2 ? button({ label: 'More', k: 'h-more', cls: 'link', act: () => { this.hint++; this.sh.cue('click'); this.refresh(); } }) : null, button({ label: 'OK', k: 'h-ok', cls: 'link', act: () => this.ask(false) })))];
    }
    if (!l) return [face];
    const close = l.lesson
      ? button({ label: 'Skip', k: 'h-skip', cls: 'quiet small', title: 'Skip the lesson', act: () => { p.schooled = true; this.sh.cue('close'); this.sh.refresh(); } })
      : button({ icon: 'close', aria: 'Dismiss', k: 'h-x', cls: 'quiet small', act: () => { this.gone.add(p.mission?.id + l.id); this.sh.cue('close'); this.refresh(); } });
    if (l.why) return [face, this.trouble(p, l, l.why, close)];
    return [face, h('div', { class: 'bubble' + (l.lesson ? ' lesson' : '') + (l.quip ? ' quip' : '') }, h('p', {}, ...rich(l.text)), l.id === 'r-go' ? h('span') : close)];
  }

  /** What went wrong, then why, then the whole trail: each only when the player wants it. */
  private trouble(p: Play, l: Line, why: NonNullable<Line['why']>, close: HTMLElement): HTMLElement {
    const told = this.asked === l.id;
    const follow = (): void => { p.focus = why.root; this.sh.cue('open'); this.sh.showRail('trace'); };
    return h('div', { class: 'bubble' }, h('p', {}, told ? why.cause : l.text), h('div', { class: 'row' },
      !told ? button({ label: 'Why?', k: 'h-why', cls: 'link', act: () => { this.asked = l.id; this.sh.cue('click'); this.refresh(); } }) : this.sh.shows('details') ? button({ label: 'Follow it', k: 'h-trail', cls: 'link', act: follow }) : null, h('span', { class: 'gap' }), close));
  }

  private ask(open: boolean): void {
    this.hintOpen = open;
    this.sh.cue(open ? 'open' : 'close');
    this.refresh();
  }
}
