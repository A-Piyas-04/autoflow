import './home.css';
import { LEVELS } from '../scenes/flow/levels';
import type { FlowScene } from '../scenes/flow/scene';
import { LOGO_AT } from '../three/homeview';
import { esc } from './dom';
import { bindSettings, settingsHtml } from './settings';
import type { SettingsPort } from './settings';

type Project = (x: number, y: number, z: number) => { x: number; y: number };

/** Earned stars lit, the rest as outlines; read out as "2 of 3 stars". */
const starRow = (n: number): string =>
  `<span class="stars" aria-label="${n} of 3 stars">${'<i class="on">★</i>'.repeat(n)}${'<i>★</i>'.repeat(3 - n)}</span>`;

const glitch = (text: string, cls = 'label'): string => `<span class="${cls}" data-text="${esc(text)}">${esc(text)}</span>`;

/**
 * The DOM over the machine room: the main menu under the 3D title, and the request list.
 * Hovering anything tells the scene, which spins the machine up and plays a tick.
 */
export class HomeHud {
  readonly root = document.createElement('div');
  private readonly dock = document.createElement('div');
  private seen = { phase: '', boot: -1, settings: false, confirm: false, left: '', top: '', leaving: false };
  private settings = false;
  /** New game asks first when there is progress to lose. */
  private confirm = false;

  constructor(
    private readonly scene: FlowScene,
    private readonly settingsPort: SettingsPort,
    private readonly project: Project,
  ) {
    this.root.className = 'front';
    this.dock.className = 'dock';
    this.root.innerHTML = '<div class="scan"></div><div class="vignette"></div><div class="flash"></div>';
    this.root.appendChild(this.dock);
    this.root.addEventListener('click', (e) => this.click(e));
    bindSettings(this.dock, settingsPort, () => {
      this.seen.phase = '';
    });
    this.root.addEventListener('pointerover', (e) => this.hover(e));
    window.addEventListener('pointermove', (e) => {
      if (this.scene.inFront()) this.scene.look((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    });
  }

  private hover(e: PointerEvent): void {
    const t = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-focus]') : null;
    const f = t?.dataset.focus;
    this.scene.focusMenu(f === 'start' || f === 'requests' || f === 'settings' || f === 'level' ? f : null);
  }

  private click(e: MouseEvent): void {
    const t = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-home],[data-launch]') : null;
    if (!t) return;
    const s = this.scene;
    const d = t.dataset;
    if (d.launch) s.launch(Number(d.launch));
    else if (d.home === 'start') s.launch(s.firstOpen());
    else if (d.home === 'new') {
      if (this.solved() === 0 || this.confirm) {
        this.confirm = false;
        s.newGame();
      } else {
        this.confirm = true;
        s.sound('select');
      }
    } else if (d.home === 'keep') {
      this.confirm = false;
      s.sound('select');
    }
    else if (d.home === 'requests') {
      s.sound('select');
      s.toMap();
    } else if (d.home === 'back') {
      s.sound('select');
      s.toHome();
    } else if (d.home === 'settings') {
      this.settings = !this.settings;
      s.sound('select');
    }
  }

  update(): void {
    const s = this.scene;
    const front = s.inFront();
    this.root.hidden = !front;
    if (!front) return;
    const f = s.front;
    const p = s.run.phase;
    const fresh = p !== this.seen.phase || f.boot !== this.seen.boot;
    if (fresh || this.settings !== this.seen.settings || this.confirm !== this.seen.confirm) {
      // The entrance plays once per visit: a redraw the player asked for (a setting, a question) skips it.
      this.root.classList.toggle('booted', !fresh);
      this.seen.phase = p;
      this.seen.boot = f.boot;
      this.seen.settings = this.settings;
      this.seen.confirm = this.confirm;
      this.root.dataset.phase = p;
      this.dock.innerHTML = p === 'map' ? this.requests() : this.menu();
    }
    this.root.classList.toggle('calm', this.settingsPort.options.reducedMotion);
    const leaving = f.leave > 0;
    if (leaving !== this.seen.leaving) this.root.classList.toggle('leaving', (this.seen.leaving = leaving));
    this.place();
  }

  /** Hang the dock under the 3D title, wherever the camera has put it on this screen. */
  private place(): void {
    const at = this.project(LOGO_AT.x, LOGO_AT.y - 0.55, LOGO_AT.z);
    const left = `${Math.max(20, Math.round(at.x))}px`;
    const top = `${Math.max(90, Math.round(at.y))}px`;
    if (left !== this.seen.left) this.dock.style.left = this.seen.left = left;
    if (top === this.seen.top) return;
    this.dock.style.top = this.seen.top = top;
    this.dock.style.maxHeight = `calc(100vh - ${top} - 24px)`;
  }

  private menu(): string {
    const s = this.scene;
    const next = s.firstOpen();
    const solved = this.solved();
    const started = solved > 0;
    return '<p class="tag"><span>automation engineer // night shift</span></p>' +
      '<p class="lede">Gmail, WhatsApp and Telegram never stop. Small businesses drown in messages. You build the machine that answers them.</p>' +
      '<nav class="menu">' +
      `<button class="mi primary" data-home="start" data-focus="start">${glitch(started ? 'Continue' : 'Start')}` +
      `<span class="sub">Request ${next + 1}: ${esc(LEVELS[next].title)}</span></button>` +
      `<button class="mi" data-home="new" data-focus="settings">${glitch('New game')}` +
      '<span class="sub">From the first request, tutorial included</span></button>' +
      (this.confirm ? '<div class="confirm"><p>This clears your solved requests. Your settings stay.</p>' +
        '<button class="yes" data-home="new">Start over</button><button class="no" data-home="keep">Keep my progress</button></div>' : '') +
      `<button class="mi" data-home="requests" data-focus="requests">${glitch('Requests')}<span class="sub">${solved} of ${LEVELS.length} solved</span></button>` +
      `<button class="mi" data-home="settings" data-focus="settings">${glitch('Settings')}<span class="sub">Volume, guide tips, motion, colours</span></button>` +
      (this.settings ? `<div class="opts" data-focus="settings">${settingsHtml(this.settingsPort.options)}</div>` : '') +
      '</nav>' +
      `<ol class="boot"><li>core online</li><li>gmail linked</li><li>whatsapp linked</li><li>telegram linked</li>` +
      `<li>${LEVELS.length - solved} requests waiting</li></ol><p class="keys">Press Enter to start</p>`;
  }

  private solved(): number {
    return LEVELS.filter((_, i) => this.scene.isDone(i)).length;
  }

  private requests(): string {
    const s = this.scene;
    let html = `<button class="back" data-home="back" data-focus="settings">Back</button>${glitch('Requests', 'title')}` +
      `<p class="lede">${this.solved()} of ${LEVELS.length} solved. Each client has a problem. Pick one to fix.</p>`;
    let last = '';
    LEVELS.forEach((l, i) => {
      if (l.client !== last) {
        html += `${last ? '</ol>' : ''}<h3>${esc(l.client)} <span>${esc(l.trade.toLowerCase())}</span></h3><ol class="levels">`;
        last = l.client;
      }
      const state = s.isDone(i) ? 'done' : s.isOpen(i) ? 'open' : 'locked';
      html += `<li style="--i:${i}"><button class="lv ${state}" data-launch="${i}" data-focus="level" ${state === 'locked' ? 'disabled' : ''}>` +
        `<span class="n">${String(i + 1).padStart(2, '0')}</span>${glitch(l.title, 'nm')}` +
        `<span class="kd">${l.type === 'fix' ? 'Bug hunt' : 'Build'}</span>` +
        `<span class="st">${state === 'done' ? starRow(s.bestStars(i)) : state === 'open' ? 'Open' : 'Locked'}</span></button></li>`;
    });
    return html + '</ol>';
  }
}
