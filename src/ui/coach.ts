import type { Coach } from './hudmodel';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  return n;
};

/**
 * The tutorial's card: one step at a time, with a progress rail and a tick mark when the
 * board has satisfied the step. It rebuilds its contents only when the step changes, so
 * the browser is not re-laying text out sixty times a second.
 */
export class CoachCard {
  private readonly root: HTMLElement;
  private readonly nodes: Record<string, HTMLElement> = {};
  private step = -1;

  constructor(host: HTMLElement, onNext: () => void) {
    this.root = el('div', 'coach panel clickable');
    this.root.innerHTML =
      '<div class="head"><span class="cue" data-n="cue">DRAG</span>' +
      '<span class="of" data-n="of">1 / 9</span></div>' +
      '<b data-n="title"></b><p data-n="body"></p>' +
      '<div class="dots" data-n="dots"></div>' +
      '<button class="btn go cnext" data-n="next">GOT IT</button>' +
      '<div class="tick">✓</div>';
    host.appendChild(this.root);
    for (const n of Array.from(this.root.querySelectorAll<HTMLElement>('[data-n]'))) {
      this.nodes[n.dataset.n ?? ''] = n;
    }
    this.nodes.next.addEventListener('click', onNext);
  }

  update(c: Coach | null): void {
    this.root.classList.toggle('on', c !== null);
    if (!c) {
      this.step = -1;
      return;
    }
    if (this.step !== c.step) {
      this.step = c.step;
      this.nodes.cue.textContent = c.cue;
      this.nodes.of.textContent = `${c.step} / ${c.total}`;
      this.nodes.title.textContent = c.title;
      this.nodes.body.textContent = c.body;
      this.nodes.next.style.display = c.next ? '' : 'none';
      this.root.classList.remove('enter');
      void this.root.offsetWidth;
      this.root.classList.add('enter');
      this.dots(c.total, c.step);
    }
    this.root.classList.toggle('done', c.ok);
  }

  /** One rail segment per step, filled behind the player and lit on the open one. */
  private dots(total: number, step: number): void {
    const host = this.nodes.dots;
    while (host.childElementCount < total) host.appendChild(el('i'));
    const kids = Array.from(host.children);
    for (let i = 0; i < kids.length; i++) {
      kids[i].className = i < step - 1 ? 'past' : i === step - 1 ? 'now' : '';
    }
  }
}
