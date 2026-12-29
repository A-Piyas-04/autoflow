type Child = Node | string | number | null | false | undefined;
type Attrs = {
  class?: string;
  id?: string;
  /** Stable key: focus returns to the element with the same key after a redraw. */
  k?: string;
  style?: string;
  title?: string;
  disabled?: boolean;
  role?: string;
  aria?: Record<string, string | boolean | number | undefined>;
  data?: Record<string, string>;
  attr?: Record<string, string>;
  click?: (e: MouseEvent) => void;
  on?: Record<string, (e: Event) => void>;
};

/** Builds one element. Text always goes in as text, never as markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, a: Attrs = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (a.class) el.className = a.class;
  if (a.id) el.id = a.id;
  if (a.k) el.dataset.k = a.k;
  if (a.style) el.setAttribute('style', a.style);
  if (a.title) el.title = a.title;
  if (a.role) el.setAttribute('role', a.role);
  if (a.disabled) el.setAttribute('disabled', '');
  for (const [k, v] of Object.entries(a.aria ?? {})) if (v !== undefined) el.setAttribute('aria-' + k, String(v));
  for (const [k, v] of Object.entries(a.data ?? {})) el.dataset[k] = v;
  for (const [k, v] of Object.entries(a.attr ?? {})) el.setAttribute(k, v);
  if (a.click) el.addEventListener('click', (e) => { if (e instanceof MouseEvent) a.click?.(e); });
  for (const [k, f] of Object.entries(a.on ?? {})) el.addEventListener(k, f);
  add(el, kids);
  return el;
}
export function add(el: Element, kids: readonly Child[]): void {
  for (const c of kids) if (c !== null && c !== false && c !== undefined) el.append(typeof c === 'number' ? String(c) : c);
}

/** Short lines may mark names with stars: "Tap *Send Email*". */
export const rich = (text: string): Child[] => text.split('*').map((t, i) => (i % 2 ? h('b', {}, t) : t));

const NS = 'http://www.w3.org/2000/svg';
export function s(tag: string, a: Record<string, string | number> = {}, ...kids: Child[]): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(a)) el.setAttribute(k, String(v));
  add(el, kids);
  return el;
}

/**
 * A piece of interface that redraws only when its signature changes. Numbers that move
 * all the time are bound separately and updated in place.
 */
export abstract class Part {
  readonly el: HTMLElement;
  private sig: string | null = null;
  private live: (() => void)[] = [];

  constructor(cls: string, tag: 'div' | 'section' | 'header' | 'aside' | 'nav' | 'footer' = 'div') {
    this.el = h(tag, { class: cls });
  }
  protected abstract signature(): string;
  protected abstract render(): Child[];

  /** Text that follows a value. */
  protected bind<T extends HTMLElement>(el: T, read: () => string): T {
    let last = read();
    el.textContent = last;
    this.live.push(() => {
      const v = read();
      if (v !== last) el.textContent = last = v;
    });
    return el;
  }
  /** Anything else that follows a value. */
  protected follow(f: () => void): void {
    f();
    this.live.push(f);
  }

  refresh(force = false): void {
    const sig = this.signature();
    if (!force && sig === this.sig) {
      for (const f of this.live) f();
      return;
    }
    this.sig = sig;
    this.live = [];
    const active = document.activeElement;
    const key = active instanceof HTMLElement && this.el.contains(active) ? active.dataset.k : undefined;
    const scroll = [...this.el.querySelectorAll<HTMLElement>('[data-scroll]')].map((e) => [e.dataset.scroll ?? '', e.scrollTop, e.scrollLeft] as const);
    const kids = this.render();
    this.el.replaceChildren();
    add(this.el, kids);
    for (const [name, top, left] of scroll) {
      const e = this.el.querySelector<HTMLElement>(`[data-scroll="${name}"]`);
      if (e) [e.scrollTop, e.scrollLeft] = [top, left];
    }
    if (key) this.el.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }
}

export const pct = (v: number | null): string => (v === null ? 'n/a' : `${Math.round(v)}%`);
export const secs = (ms: number): string => `${(ms / 1000).toFixed(ms < 9950 ? 1 : 0)} s`;
export const clock = (ms: number): string => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const cr = (n: number): string => `${Math.round(n).toLocaleString('en-GB')} CR`;
export const when = (iso: string | null): string => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) || t === 0 ? 'never' : new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
