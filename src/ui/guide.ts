import { coach } from '../scenes/flow/coach';
import type { Line, Mood } from '../scenes/flow/coach';
import type { FlowScene } from '../scenes/flow/scene';
import { el, hit } from './dom';

/** Letters per millisecond as a bubble types itself out, and letters per voice blip. */
const TYPE_RATE = 0.05;
const BLIP_EVERY = 3;

/**
 * Patch, the guide, in the bottom-left corner: a 3D drone (drawn into `.bot` by the props
 * layer) and a speech bubble that types out the coach's current line. Click the bubble
 * to finish the line, click again to tuck it away; click Patch to hear it again.
 */
export class GuideHud {
  readonly root = el('guide');
  private readonly bubble = el('bubble');
  private readonly typed = el('typed', 'span');
  private readonly rest = el('rest', 'span');
  private line: Line | null = null;
  private key = '';
  private at = 0;
  private shown = -1;
  private open = true;
  private readonly tucked = new Set<string>();

  constructor(private readonly scene: FlowScene, private readonly hints: () => boolean) {
    const bot = el('bot', 'button');
    bot.dataset.prop = 'guide';
    bot.setAttribute('aria-label', 'Patch, your guide: say that again');
    const who = el('who', 'b');
    who.textContent = 'Patch';
    const say = el('say', 'p');
    say.append(this.typed, this.rest);
    this.bubble.append(who, say);
    this.root.append(bot, this.bubble);
    this.root.addEventListener('click', (e) => this.click(e));
  }

  private click(e: MouseEvent): void {
    if (hit(e, '.bot')) {
      this.open = true;
      this.tucked.delete(this.key);
      this.at = -1e9;
      this.scene.sound('blip', 1.2);
    } else if (hit(e, '.bubble')) {
      if (this.typing()) this.at = -1e9;
      else {
        this.open = false;
        this.tucked.add(this.key);
        this.scene.sound('shut', 1.4);
      }
    }
  }

  get mood(): Mood {
    return this.line?.mood ?? 'talk';
  }

  /** The line on screen, while its bubble is open: what the board and tray should point at. */
  get current(): Line | null {
    return this.open ? this.line : null;
  }

  typing(): boolean {
    return this.open && this.line !== null && this.shown < this.line.text.length;
  }

  update(now: number, reduced: boolean): void {
    const r = this.scene.run;
    const line = r.phase === 'brief' ? null : coach(r, this.hints());
    if ((line?.key ?? '') !== this.key) this.start(line, now);
    this.line = line;
    this.bubble.hidden = !line || !this.open;
    if (!line || !this.open) return;
    if (line.text !== this.typed.textContent + (this.rest.textContent ?? '')) this.shown = -1;
    const n = reduced ? line.text.length : Math.min(line.text.length, Math.floor((now - this.at) * TYPE_RATE));
    if (n === this.shown) return;
    if (!reduced && Math.floor(n / BLIP_EVERY) !== Math.floor(Math.max(0, this.shown) / BLIP_EVERY)) {
      this.scene.sound('blip', 0.9 + (line.text.charCodeAt(n - 1) % 5) * 0.06);
    }
    this.shown = n;
    this.typed.textContent = line.text.slice(0, n);
    this.rest.textContent = line.text.slice(n);
  }

  private start(line: Line | null, now: number): void {
    this.key = line?.key ?? '';
    this.at = now;
    this.shown = -1;
    this.open = !this.tucked.has(this.key);
    this.root.dataset.mood = line?.mood ?? 'talk';
  }
}
