/** Small DOM helpers shared by the heads-up display's parts. */
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function el(cls: string, tag = 'div'): HTMLElement {
  const n = document.createElement(tag);
  n.className = cls;
  return n;
}

/** The nearest element with one of the given data attributes, from an event target. */
export function hit(e: Event, selector: string): HTMLElement | null {
  return e.target instanceof Element ? e.target.closest<HTMLElement>(selector) : null;
}

/** Centre and size of an element on screen, or null while it is not laid out. */
export function box(n: Element): { x: number; y: number; size: number } | null {
  const r = n.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: Math.min(r.width, r.height) };
}
