import { add, h } from './dom';
import { button } from './button';

export type Dialog = {
  title: string;
  body: () => (Node | string | null)[];
  foot?: () => (Node | null)[];
  cls?: string;
  /** Runs once, however the dialog goes away. */
  closed?: () => void;
  /** False for dialogs that need a decision. */
  escape?: boolean;
};
type Layer = { d: Dialog; scrim: HTMLElement; box: HTMLElement; back: HTMLElement | null };

const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href],[tabindex="0"]';

/** Dialogs, one above another. Focus stays inside, Escape closes, focus goes back after. */
export class Modals {
  readonly el = h('div', { class: 'modals' });
  onChange: () => void = () => undefined;
  private readonly stack: Layer[] = [];

  constructor() {
    this.el.addEventListener('keydown', (e) => this.trap(e));
  }
  get open(): boolean { return this.stack.length > 0; }
  get top(): Dialog | null { return this.stack[this.stack.length - 1]?.d ?? null; }

  show(d: Dialog): void {
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const box = h('section', { class: 'modal ' + (d.cls ?? ''), role: 'dialog', aria: { modal: true, label: d.title }, attr: { tabindex: '-1' } });
    const scrim = h('div', { class: 'scrim' }, box);
    scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim && d.escape !== false) this.close(); });
    this.stack.push({ d, scrim, box, back });
    this.el.append(scrim);
    this.redraw();
    this.onChange();
    (box.querySelector<HTMLElement>('[data-first]') ?? box).focus({ preventScroll: true });
  }

  /** Draw the top dialog again after something in it changed, keeping focus and scroll. */
  redraw(): void {
    const l = this.stack[this.stack.length - 1];
    if (!l) return;
    const active = document.activeElement;
    const key = active instanceof HTMLElement && l.box.contains(active) ? active.dataset.k : undefined;
    const scroll = l.box.querySelector('.modal-body')?.scrollTop ?? 0;
    l.box.replaceChildren();
    const foot = l.d.foot?.() ?? [];
    const body = h('div', { class: 'modal-body' });
    add(body, l.d.body());
    add(l.box, [
      h('header', {}, h('h2', {}, l.d.title), l.d.escape === false ? null : button({ icon: 'close', aria: 'Close', k: 'm-close', cls: 'quiet', act: () => this.close() })),
      body, foot.length ? h('footer', {}, ...foot) : null,
    ]);
    body.scrollTop = scroll;
    if (key) l.box.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }

  close(): void {
    const l = this.stack.pop();
    if (!l) return;
    l.scrim.remove();
    this.onChange();
    if (l.back?.isConnected) l.back.focus({ preventScroll: true });
    l.d.closed?.();
  }
  closeAll(): void { while (this.stack.length > 0) this.close(); }

  escape(): boolean {
    const l = this.stack[this.stack.length - 1];
    if (!l) return false;
    if (l.d.escape !== false) this.close();
    return true;
  }

  private trap(e: KeyboardEvent): void {
    const l = this.stack[this.stack.length - 1];
    if (e.key !== 'Tab' || !l) return;
    const all = [...l.box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
    if (all.length === 0) return;
    const i = document.activeElement instanceof HTMLElement ? all.indexOf(document.activeElement) : -1;
    const next = e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : (i + 1) % all.length;
    e.preventDefault();
    all[next].focus();
  }
}

type Toast = { el: HTMLElement; until: number };
/** Short messages near the top. They read out politely and never take focus. */
export class Toasts {
  readonly el = h('div', { class: 'toasts', role: 'status', aria: { live: 'polite' } });
  private list: Toast[] = [];

  say(text: string, tone: 'info' | 'bad' | 'good', now: number): void {
    const same = this.list.find((t) => t.el.textContent === text);
    if (same) {
      same.until = now + 4500;
      return;
    }
    const el = h('div', { class: 'toast ' + tone }, text);
    this.el.append(el);
    this.list.push({ el, until: now + 3200 + text.length * 35 });
    while (this.list.length > 3) this.list.shift()?.el.remove();
  }
  clear(): void {
    for (const t of this.list) t.el.remove();
    this.list = [];
  }
  tick(now: number): void {
    if (this.list.length === 0) return;
    for (const t of this.list) if (t.until < now) t.el.remove();
    this.list = this.list.filter((t) => t.until >= now);
  }
}
