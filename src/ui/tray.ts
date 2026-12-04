import { app, PORT_LABEL } from '../scenes/flow/apps';
import type { AppDef, AppId } from '../scenes/flow/apps';
import type { FlowScene } from '../scenes/flow/scene';
import { el, esc, hit } from './dom';

/**
 * The parts tray along the bottom of the board, a game hotbar: one slot per part, each
 * holding the real 3D node (drawn by the props layer into `.well`), its key, and how many
 * are left. An empty slot dims; hovering a slot shows what the part does.
 */
const exits = (a: AppDef): string => a.outs.length < 2 ? ''
  : `<span class="ex">Exits: ${a.outs.map((p) => `<i class="port ${p}">${PORT_LABEL[p]}</i>`).join(' ')}</span>`;

export class Tray {
  readonly root = el('tray');
  /** The part under the pointer, so its node turns to show itself off. */
  hot: AppId | null = null;
  private seen = '';

  constructor(private readonly scene: FlowScene) {
    this.root.addEventListener('click', (e) => {
      const id = this.find(hit(e, '[data-app]')?.dataset.app);
      if (id) scene.board.select(id);
    });
    this.root.addEventListener('pointerover', (e) => {
      const id = this.find(hit(e, '[data-app]')?.dataset.app) ?? null;
      if (id && id !== this.hot) scene.sound('tick', 1.2);
      this.hot = id;
    });
    this.root.addEventListener('pointerleave', () => {
      this.hot = null;
    });
  }

  private find(id: string | undefined): AppId | undefined {
    return this.scene.board.palette().find((a) => a === id);
  }

  /** `beckon` is the part the guide is pointing at, if any. */
  update(beckon: AppId | null): void {
    const r = this.scene.run;
    const sig = `${r.index}|${r.rev}|${r.selected}|${beckon}`;
    if (sig === this.seen) return;
    this.seen = sig;
    const ids = this.scene.board.palette();
    this.root.innerHTML = ids.length ? ids.map((id, i) => this.slot(id, i, beckon)).join('')
      : '<p class="none">No new parts this time. The bug is in the wiring.</p>';
  }

  private slot(id: AppId, i: number, beckon: AppId | null): string {
    const r = this.scene.run;
    const a = app(id);
    const n = r.stock[id] ?? 0;
    const cls = ['slot', r.selected === id && 'on', n <= 0 && 'empty', beckon === id && 'beckon', r.unlocked === id && 'new']
      .filter(Boolean).join(' ');
    return `<button class="${cls}" data-app="${id}" style="--c:${a.colour()}" aria-label="${esc(a.label)}, ${n} left">` +
      `<i class="well" data-prop="tool:${id}"></i><kbd>${i + 1}</kbd><span class="ct">×${n}</span>` +
      `<span class="nm">${esc(a.label)}</span>` +
      `<span class="tip"><b>${esc(a.label)}</b><em>${esc(a.real)}</em><span>${esc(a.does)}</span>${exits(a)}` +
      `<span class="how">${n > 0 ? 'Click, then click an empty spot on the board' : 'All placed. Right-click one to take it back'}</span></span></button>`;
  }
}
