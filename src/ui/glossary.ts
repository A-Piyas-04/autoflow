import { TERMS } from '../data/terms';
import type { Store } from '../core/storage';

/** The glossary is a plain DOM panel. It opens, it scrolls, it closes. That is all. */
export function mountGlossary(host: HTMLElement, store: Store): { open(): void; close(): void } {
  const panel = document.createElement('div');
  panel.className = 'panel';
  const close = () => host.setAttribute('data-open', '0');
  const open = () => {
    const seen = store.data.terms;
    const rows = TERMS.map((t) => {
      const known = seen.includes(t.id);
      const dd = known ? `${t.real} — ${t.blurb}` : 'Not met yet.';
      return `<dt>${t.label}</dt><dd class="${known ? '' : 'locked'}">${dd}</dd>`;
    }).join('');
    panel.innerHTML = `<h2>GLOSSARY</h2><dl>${rows}</dl><button type="button">CLOSE</button>`;
    const btn = panel.querySelector('button');
    btn?.addEventListener('click', close);
    host.setAttribute('data-open', '1');
  };
  host.appendChild(panel);
  host.addEventListener('click', (e) => {
    if (e.target === host) close();
  });
  return { open, close };
}
