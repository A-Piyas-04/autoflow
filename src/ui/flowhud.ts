import './flowhud.css';
import './game.css';
import './sheets.css';
import './pause.css';
import { FONT, MONO, P } from '../art/palette';
import type { Prop } from '../core/props';
import { app, APP_LIST } from '../scenes/flow/apps';
import type { AppId } from '../scenes/flow/apps';
import { slotX, slotZ } from '../scenes/flow/layout';
import type { FlowScene } from '../scenes/flow/scene';
import { starTick } from '../scenes/flow/stars';
import { nodeById } from '../scenes/flow/state';
import type { Outcome } from '../scenes/flow/state';
import { box, el, esc, hit } from './dom';
import { GuideHud } from './guide';
import { HomeHud } from './home';
import { NodeMenu } from './nodemenu';
import { PauseMenu } from './pause';
import type { Shell } from './pause';
import type { SettingsPort } from './settings';
import { briefCard, COUNT_TICKS, failCard, logRow, winCard } from './sheets';
import { Tray } from './tray';

const POPS = 18;
const POP_TICKS = 44;
/** How long the "new part" banner stays up, in milliseconds. */
const BANNER_MS = 5200;

type Project = (x: number, y: number, z: number) => { x: number; y: number };

/** Pushes every palette token into CSS custom properties, so there is one source. */
export function applyCssPalette(): void {
  const s = document.documentElement.style;
  for (const [k, v] of Object.entries(P)) s.setProperty('--' + k, v);
  s.setProperty('--font', FONT);
  s.setProperty('--mono', MONO);
}

const appId = (s: string): AppId | undefined => APP_LIST.find((a) => a.id === s)?.id;

/**
 * The game's heads-up display over the board: the top bar (client, task, Run, the ⋮ menu),
 * the message log on the right, the parts tray along the bottom, Patch the guide in the
 * corner, the cards a request shows, a node's menu, and the pause menu. It reads the
 * scene, calls the scene's actions, and reports where 3D props should be drawn.
 */
export class FlowHud {
  private readonly root = el('console');
  private readonly bar = el('bar');
  private readonly log = el('log-panel');
  private readonly sheet = el('sheet');
  private readonly banner = el('banner');
  private readonly ring = el('beckon-ring');
  private readonly pops: HTMLElement[] = [];
  private readonly tray: Tray;
  private readonly guide: GuideHud;
  private readonly menu: NodeMenu;
  private readonly pause: PauseMenu;
  private readonly home: HomeHud;
  private readonly list: Prop[] = [];
  private seen = { bar: '', sheet: '', feedTop: null as Outcome | null, feedLen: -1, count: '' };
  private unlock: { id: AppId | null; at: number } = { id: null, at: 0 };
  private hover: Element | null = null;

  constructor(host: HTMLElement, private readonly scene: FlowScene, port: SettingsPort, private readonly project: Project, shell: Shell) {
    applyCssPalette();
    this.root.id = 'hud';
    for (let i = 0; i < POPS; i++) this.pops.push(el('pop'));
    this.tray = new Tray(scene);
    this.guide = new GuideHud(scene, () => port.options.hints);
    this.menu = new NodeMenu(scene, project);
    this.pause = new PauseMenu(scene, port, shell);
    this.home = new HomeHud(scene, port, project);
    this.ring.hidden = true;
    this.banner.hidden = true;
    // Patch and the parts tray share the strip along the bottom of the board.
    const floor = el('floor');
    floor.append(this.guide.root, this.tray.root);
    this.root.append(this.bar, this.log, ...this.pops, this.ring, floor, this.menu.root,
      this.banner, this.sheet, this.pause.root, this.home.root);
    host.appendChild(this.root);
    this.root.addEventListener('click', (e) => this.click(e));
    this.root.addEventListener('pointerover', (e) => this.over(e));
  }

  private click(e: MouseEvent): void {
    const act = hit(e, '[data-act]')?.dataset.act;
    const s = this.scene;
    const acts: Record<string, () => void> = {
      skip: () => s.skipIntro(), brief: () => s.closeBrief(), run: () => s.play(), stop: () => s.stop(),
      next: () => s.next(), replay: () => s.play(), fix: () => s.stop(), map: () => s.toMap(), pause: () => s.pause(),
    };
    if (act) acts[act]?.();
  }

  /** Every button answers the pointer with a tick; the tray and the title screen do their own. */
  private over(e: PointerEvent): void {
    const b = hit(e, 'button:not(.slot)');
    if (b?.closest('.front')) return;
    if (b && b !== this.hover && !b.matches(':disabled')) this.scene.sound('tick', 1.25);
    this.hover = b;
  }

  update(now: number, reduced: boolean): void {
    const s = this.scene;
    const r = s.run;
    this.root.dataset.phase = r.phase;
    this.root.classList.toggle('paused', s.paused);
    this.root.classList.toggle('calm', reduced);
    this.guide.update(now, reduced);
    const point = this.guide.current?.point ?? null;
    const bar = `${r.index}|${r.rev}|${r.phase}|${point?.t === 'run'}`;
    if (bar !== this.seen.bar) {
      this.seen.bar = bar;
      this.renderBar(point?.t === 'run');
    }
    this.renderSheet();
    if (r.feed[0] !== this.seen.feedTop || r.feed.length !== this.seen.feedLen) this.renderLog();
    this.renderCount();
    this.tray.update(point?.t === 'tool' ? point.app : null);
    this.menu.update();
    this.pause.update();
    this.renderBanner(now);
    this.renderRing(point?.t === 'node' ? point.id : null);
    this.renderPops();
    this.home.update();
  }

  /** Where the 3D props go this frame. None in the front screens or behind the pause menu. */
  props(): readonly Prop[] {
    const out = this.list;
    out.length = 0;
    const s = this.scene;
    if (s.inFront() || s.paused) return out;
    this.root.querySelectorAll<HTMLElement>('[data-prop]').forEach((n) => {
      const key = n.dataset.prop ?? '';
      const b = box(n);
      if (!b) return;
      const [kind, arg = ''] = key.split(':');
      const id = appId(arg);
      if (kind === 'guide') out.push({ kind, key, ...b, mood: this.guide.mood, talking: arg === '' && this.guide.typing() });
      else if (kind === 'star') out.push({ kind, key, ...b, lit: s.stars[Number(arg)]?.got ?? false, age: s.resultAge - starTick(Number(arg)) });
      else if (id) {
        const tool = kind === 'tool';
        out.push({ kind: 'node', key, ...b, app: id, hot: tool && this.tray.hot === id, on: tool && s.run.selected === id,
          dim: tool && (s.run.stock[id] ?? 0) <= 0 });
      }
    });
    return out;
  }

  private renderBar(beckon: boolean): void {
    const r = this.scene.run;
    const l = r.level;
    const act = r.phase === 'intro' ? '<button class="run skip" data-act="skip">Skip replay<kbd>Enter</kbd></button>'
      : r.phase === 'run' ? '<button class="run stop" data-act="stop"><i class="ico">■</i>Stop<kbd>Space</kbd></button>'
      : r.phase === 'build' ? `<button class="run${beckon ? ' beckon' : ''}" data-act="run" ${r.wires.length ? '' : 'disabled'}>` +
        '<i class="ico">▶</i>Run<kbd>Space</kbd></button>' : '';
    this.bar.innerHTML = `<div class="client"><i class="av">${esc(l.client.charAt(0))}</i>` +
      `<div><b>${esc(l.client)}</b><span>Request ${r.index + 1}: ${esc(l.title)}</span></div></div>` +
      `<p class="goal"><span>Task</span>${esc(l.task)}</p><p class="count"></p>${act}` +
      '<button class="dots" data-act="pause" aria-label="Pause menu" title="Menu (Esc)"><i></i><i></i><i></i></button>';
    this.seen.count = '';
  }

  private renderSheet(): void {
    const s = this.scene;
    const r = s.run;
    const kind = r.phase === 'brief' ? 'brief' : r.phase === 'result' ? (r.result?.pass ? 'win' : 'fail') : '';
    const sig = `${r.index}|${kind}|${r.runs}`;
    if (sig !== this.seen.sheet) {
      this.seen.sheet = sig;
      this.sheet.dataset.kind = kind;
      this.sheet.hidden = !kind;
      this.sheet.innerHTML = kind === 'brief' ? briefCard(s) : kind === 'win' ? winCard(s) : kind === 'fail' ? failCard(s) : '';
    }
    const count = kind === 'win' ? this.sheet.querySelector<HTMLElement>('[data-count]') : null;
    if (count) count.textContent = String(Math.round(Number(count.dataset.count) * Math.min(1, s.resultAge / COUNT_TICKS)));
  }

  private renderCount(): void {
    const r = this.scene.run;
    const done = r.outcomes.filter((o) => o.done);
    const bad = done.filter((o) => !o.ok).length;
    const text = r.phase === 'run' || r.phase === 'result'
      ? `<b>${done.length}</b> of ${r.plays} handled${bad ? `<span class="bad">${bad} went wrong</span>` : ''}` : '';
    if (text === this.seen.count) return;
    this.seen.count = text;
    const c = this.bar.querySelector('.count');
    if (c) c.innerHTML = text;
  }

  private renderLog(): void {
    const r = this.scene.run;
    this.seen.feedTop = r.feed[0] ?? null;
    this.seen.feedLen = r.feed.length;
    const rows = r.feed.map(logRow).join('');
    this.log.innerHTML = '<h2>Messages</h2>' +
      (rows ? `<ol class="log">${rows}</ol>` : '<p class="empty">Press Run and every message lands here, with what happened to it.</p>');
  }

  /** A new part slides in under the bar for a few seconds, its node turning in the light. */
  private renderBanner(now: number): void {
    const u = this.scene.run.unlocked;
    if (u !== this.unlock.id) {
      this.unlock = { id: u, at: now };
      if (u) {
        this.banner.innerHTML = `<i class="pw" data-prop="part:${u}"></i><div><span>New part unlocked</span>` +
          `<b>${esc(app(u).label)}</b><p>${esc(app(u).does)}</p></div>`;
        this.scene.sound('unlock');
      }
    }
    this.banner.hidden = !u || now - this.unlock.at > BANNER_MS || this.scene.paused;
  }

  /** A soft ring on the board node the guide is talking about. */
  private renderRing(id: number | null): void {
    const r = this.scene.run;
    const n = id === null ? undefined : nodeById(r, id);
    this.ring.hidden = !n || r.phase !== 'build' || r.drag !== null;
    if (!n || this.ring.hidden) return;
    const at = this.project(slotX(n.col), 0.15, slotZ(n.row));
    this.ring.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
  }

  private renderPops(): void {
    const r = this.scene.run;
    const stack = new Map<number, number>();
    const quiet = r.phase === 'brief' || r.phase === 'result' || this.scene.inFront();
    for (let i = 0; i < POPS; i++) {
      const p = r.pops[r.pops.length - 1 - i];
      const div = this.pops[i];
      const n = p ? r.nodes.find((x) => x.id === p.node) : undefined;
      const k = n ? stack.get(n.id) ?? 0 : 0;
      if (!p || !n || quiet || k >= 2) {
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
