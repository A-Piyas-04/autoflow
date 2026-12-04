import './flowhud.css';
import { FONT, MONO, P } from '../art/palette';
import type { Save } from '../core/storage';
import { app } from '../scenes/flow/apps';
import { slotX, slotZ } from '../scenes/flow/layout';
import type { FlowScene } from '../scenes/flow/scene';
import type { Outcome } from '../scenes/flow/state';
import { briefCard, esc, logRow, resultCard, swatch } from './cards';
import { HomeHud } from './home';

const POPS = 18;
const POP_TICKS = 44;

const el = (cls: string, tag = 'div'): HTMLElement => {
  const n = document.createElement(tag);
  n.className = cls;
  return n;
};

/** Pushes every palette token into CSS custom properties, so there is one source. */
export function applyCssPalette(): void {
  const s = document.documentElement.style;
  for (const [k, v] of Object.entries(P)) s.setProperty('--' + k, v);
  s.setProperty('--font', FONT);
  s.setProperty('--mono', MONO);
}

/**
 * The console's DOM layer: a bar along the top, a rail of tools and run log on the right,
 * a status line along the bottom, and sheets that dock on the left. It reads the scene's
 * run, calls the scene's actions, and rebuilds a section only when what it shows changed.
 */
export class FlowHud {
  private readonly root = el('console');
  private readonly bar = el('bar');
  private readonly tools = el('tools-panel');
  private readonly log = el('log-panel');
  private readonly rail = el('rail');
  private readonly status = el('status');
  private readonly sheet = el('sheet');
  private readonly pops: HTMLElement[] = [];
  private readonly home: HomeHud;
  private seen = { rev: -1, phase: '', feedTop: null as Outcome | null, feedLen: -1, count: '', status: '' };

  constructor(
    host: HTMLElement,
    private readonly scene: FlowScene,
    save: Save,
    private readonly project: (x: number, y: number, z: number) => { x: number; y: number },
    onOption: (id: keyof Save['options']) => void,
  ) {
    applyCssPalette();
    this.root.id = 'hud';
    for (let i = 0; i < POPS; i++) this.pops.push(el('pop'));
    this.rail.append(this.tools, this.log);
    this.home = new HomeHud(scene, save, project, onOption);
    this.root.append(this.bar, this.rail, this.status, ...this.pops, this.sheet, this.home.root);
    host.appendChild(this.root);
    this.root.addEventListener('click', (e) => this.click(e));
  }

  private click(e: MouseEvent): void {
    const t = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-act],[data-app]') : null;
    if (!t) return;
    const s = this.scene;
    const d = t.dataset;
    if (d.app) {
      const id = s.palette().find((a) => a === d.app);
      if (id) s.select(id);
    } else {
      const acts: Record<string, () => void> = {
        skip: () => s.skipIntro(), brief: () => s.closeBrief(), run: () => s.play(), stop: () => s.stop(),
        next: () => s.next(), replay: () => s.play(), fix: () => s.stop(), map: () => s.toMap(),
      };
      acts[d.act ?? '']?.();
    }
  }

  update(): void {
    const r = this.scene.run;
    if (r.phase !== this.seen.phase || r.rev !== this.seen.rev) {
      this.layout();
      this.renderBar();
      this.renderTools();
      this.seen.rev = r.rev;
      this.seen.phase = r.phase;
    }
    if (r.feed[0] !== this.seen.feedTop || r.feed.length !== this.seen.feedLen) this.renderLog();
    this.renderCount();
    this.renderStatus();
    this.renderPops();
    this.home.update();
  }

  private layout(): void {
    const p = this.scene.run.phase;
    this.root.dataset.phase = p;
    this.sheet.hidden = p !== 'brief' && p !== 'result';
    if (p === 'brief') this.sheet.innerHTML = briefCard(this.scene);
    if (p === 'result') this.sheet.innerHTML = resultCard(this.scene);
  }

  private renderBar(): void {
    const r = this.scene.run;
    const btn = r.phase === 'run' ? '<button class="btn" data-act="stop">Stop</button>'
      : r.phase === 'build' ? `<button class="btn primary" data-act="run" ${r.wires.length ? '' : 'disabled'}>Run</button>` : '';
    this.bar.innerHTML = '<button class="btn quiet" data-act="map">Requests</button>' +
      `<p class="task"><b>${esc(r.level.client)}</b>${esc(r.level.task)}</p><p class="count"></p>${btn}`;
    this.seen.count = '';
  }

  private renderCount(): void {
    const r = this.scene.run;
    const done = r.outcomes.filter((o) => o.done);
    const bad = done.filter((o) => !o.ok).length;
    const text = r.phase === 'run' || r.phase === 'result'
      ? `${done.length} of ${r.plays} handled${bad ? `, <b class="bad">${bad} went wrong</b>` : ''}` : '';
    if (text === this.seen.count) return;
    this.seen.count = text;
    const c = this.bar.querySelector('.count');
    if (c) c.innerHTML = text;
  }

  private renderTools(): void {
    const r = this.scene.run;
    const list = this.scene.palette().map((id, i) => {
      const a = app(id);
      const n = r.stock[id] ?? 0;
      return `<li><button class="tool${r.selected === id ? ' on' : ''}" data-app="${id}" ${n > 0 ? '' : 'disabled'}>` +
        `<kbd>${i + 1}</kbd>${swatch(id)}<b>${esc(a.label)}</b><span class="left">${n} left</span>` +
        `<span class="does">${esc(a.does)}</span></button></li>`;
    }).join('');
    const unlock = r.unlocked
      ? `<p class="unlock">Send Email failed on a message with no address, so ${esc(app(r.unlocked).label)} was added to your tools.</p>` : '';
    this.tools.innerHTML = '<h2>Tools</h2>' + unlock +
      (list ? `<ul>${list}</ul>` : '<p class="empty">No new tools here. The bug is in the wiring.</p>');
  }

  private renderLog(): void {
    const r = this.scene.run;
    this.seen.feedTop = r.feed[0] ?? null;
    this.seen.feedLen = r.feed.length;
    const rows = r.feed.map(logRow).join('');
    this.log.innerHTML = '<h2>Run log</h2>' +
      (rows ? `<ol class="log">${rows}</ol>` : '<p class="empty">Press Run to send the messages through your workflow. Each one shows up here.</p>');
  }

  private renderStatus(): void {
    const r = this.scene.run;
    const text = r.phase === 'intro'
      ? `<span>Replaying how ${esc(r.level.client)} handles messages today.</span><button class="btn" data-act="skip">Skip replay</button>`
      : r.drag ? '<span>Let go over another node to connect them.</span>'
      : r.selected ? `<span>Click an empty spot on the board to place ${esc(app(r.selected).label)}.</span>`
      : r.phase === 'run' ? '<span>The workflow is live. You can still change it.</span>'
      : r.phase === 'build' ? `<span>${esc(r.level.hint)}</span><span class="keys">Drag from one node to another to wire them. Right-click removes a node or wire.</span>`
      : '';
    if (text === this.seen.status) return;
    this.seen.status = text;
    this.status.innerHTML = text;
    this.status.hidden = !text;
  }

  private renderPops(): void {
    const r = this.scene.run;
    const stack = new Map<number, number>();
    for (let i = 0; i < POPS; i++) {
      const p = r.pops[r.pops.length - 1 - i];
      const div = this.pops[i];
      const n = p ? r.nodes.find((x) => x.id === p.node) : undefined;
      const k = n ? stack.get(n.id) ?? 0 : 0;
      if (!p || !n || r.phase === 'map' || r.phase === 'brief' || r.phase === 'result' || k >= 2) {
        div.style.display = 'none';
        continue;
      }
      stack.set(n.id, k + 1);
      const age = (r.tick - p.at) / POP_TICKS;
      const at = this.project(slotX(n.col), 1.25, slotZ(n.row));
      div.style.display = '';
      div.className = 'pop ' + p.tone;
      if (div.textContent !== p.text) div.textContent = p.text;
      div.style.transform = `translate(${at.x}px, ${at.y - k * 28 - age * 14}px) translate(-50%, -100%)`;
      div.style.opacity = String(Math.min(1, (1 - age) * 2.5));
    }
  }
}
