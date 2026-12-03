import type { Save } from '../core/storage';

type ToggleId = 'sound' | 'reducedMotion' | 'cbPalette';
const TOGGLES: readonly { id: ToggleId; glyph: string; label: string }[] = [
  { id: 'sound', glyph: '♪', label: 'SOUND' },
  { id: 'reducedMotion', glyph: '◎', label: 'MOTION' },
  { id: 'cbPalette', glyph: '◑', label: 'COLOUR' },
];

/** The title card and the three toggles. Shown on the hub, hidden everywhere else. */
export class Menu {
  private readonly root: HTMLElement;
  private readonly buttons: HTMLButtonElement[] = [];

  constructor(host: HTMLElement, private readonly save: Save, onToggle: (id: ToggleId) => void, onGlossary: () => void) {
    this.root = document.createElement('div');
    this.root.id = 'menu';
    this.root.innerHTML =
      '<div class="title"><h1>AUTOFLOW</h1><div class="tag">Wire it up. Keep it flowing.</div>' +
      '<div><span class="start">SPACE TO START · THE LINE</span></div></div>' +
      '<div class="toggles"></div>';
    const toggles = this.root.querySelector('.toggles');
    for (const t of TOGGLES) {
      const b = document.createElement('button');
      b.className = 'tg';
      b.innerHTML = `<span class="g">${t.glyph}</span><span class="n">${t.label}</span>`;
      b.addEventListener('click', () => {
        onToggle(t.id);
        this.refresh();
      });
      toggles?.appendChild(b);
      this.buttons.push(b);
    }
    const gloss = document.createElement('button');
    gloss.className = 'btn gloss';
    gloss.textContent = 'GLOSSARY';
    gloss.addEventListener('click', onGlossary);
    this.root.appendChild(gloss);
    host.appendChild(this.root);
    this.refresh();
  }

  refresh(): void {
    for (let i = 0; i < this.buttons.length; i++) {
      this.buttons[i].classList.toggle('on', this.save.options[TOGGLES[i].id]);
    }
  }

  setVisible(on: boolean): void {
    this.root.hidden = !on;
  }
}
