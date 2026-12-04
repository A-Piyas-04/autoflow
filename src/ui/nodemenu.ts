import { app, PORT_LABEL } from '../scenes/flow/apps';
import type { AppDef } from '../scenes/flow/apps';
import { slotX, slotZ } from '../scenes/flow/layout';
import type { FlowScene } from '../scenes/flow/scene';
import { nodeById } from '../scenes/flow/state';
import type { FlowNode } from '../scenes/flow/state';
import { el, esc, hit } from './dom';

type Project = (x: number, y: number, z: number) => { x: number; y: number };

const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

function exits(a: AppDef): string {
  if (a.outs.length < 2) return '';
  return `<p class="exits">Exits ${a.outs.map((p) => `<i class="port ${p}">${PORT_LABEL[p]}</i>`).join('')}</p>`;
}

/**
 * Click a node on the board and its menu opens above it: what it is, what it does, how
 * it is wired, and what can be done to it. Disconnect cuts its wires; Back to parts lifts
 * it off the board into the tray. Triggers are the client's apps and stay put.
 */
/** The top bar's height plus a gap, and half the menu's width: the menu stays on screen. */
const BAR_CLEAR = 68;
const HALF_W = 148;

export class NodeMenu {
  readonly root = el('nodemenu');
  private seen = '';
  private left = '';

  constructor(private readonly scene: FlowScene, private readonly project: Project) {
    this.root.hidden = true;
    this.root.addEventListener('click', (e) => {
      const act = hit(e, '[data-node]')?.dataset.node;
      const id = scene.run.inspect;
      if (id === null || !act) return;
      if (act === 'cut') scene.board.disconnect(id);
      else if (act === 'lift') scene.board.takeBack(id);
      else scene.board.inspect(null);
    });
  }

  update(): void {
    const r = this.scene.run;
    const n = r.inspect === null ? undefined : nodeById(r, r.inspect);
    const show = Boolean(n) && !this.scene.paused && (r.phase === 'build' || r.phase === 'run');
    this.root.hidden = !show;
    if (!n || !show) {
      this.seen = '';
      return;
    }
    const sig = `${n.id}|${r.rev}`;
    if (sig !== this.seen) {
      this.seen = sig;
      this.root.innerHTML = this.html(n);
      this.root.style.setProperty('--c', app(n.app).colour());
    }
    this.place(n);
  }

  /** Above the node when there is room under the top bar, otherwise hanging below it. */
  private place(n: FlowNode): void {
    const above = this.project(slotX(n.col), 1.45, slotZ(n.row));
    const below = above.y - this.root.offsetHeight < BAR_CLEAR;
    const at = below ? this.project(slotX(n.col), 0, slotZ(n.row) + 0.8) : above;
    const x = Math.min(Math.max(at.x, HALF_W), innerWidth - HALF_W);
    const left = `translate(${Math.round(x)}px, ${Math.round(at.y)}px)${below ? ' below' : ''}`;
    if (left === this.left) return;
    this.left = left;
    this.root.style.transform = `translate(${Math.round(x)}px, ${Math.round(at.y)}px)`;
    this.root.classList.toggle('below', below);
  }

  private html(n: FlowNode): string {
    const r = this.scene.run;
    const a = app(n.app);
    const ins = r.wires.filter((w) => w.to === n.id).length;
    const outs = r.wires.filter((w) => w.from === n.id).length;
    const trigger = a.kind === 'trigger';
    const wiring = trigger ? plural(outs, 'wire') + ' out' : `${plural(ins, 'wire')} in, ${outs} out`;
    return `<header><b>${esc(a.label)}</b><em>${esc(a.real)}</em><button class="x" data-node="close" aria-label="Close">×</button></header>` +
      `<p>${esc(a.does)}</p>${exits(a)}<p class="io">${wiring}. Drag from it to another node to add a wire.</p>` +
      '<div class="acts">' +
      `<button data-node="cut" ${ins + outs ? '' : 'disabled'}>Disconnect</button>` +
      (trigger || n.fixed ? '' : '<button data-node="lift">Back to parts</button>') + '</div>';
  }
}
