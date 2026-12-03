import './hud.css';
import { FONT, P } from '../art/palette';
import { kind } from '../data/kinds';
import type { KindId } from '../data/kinds';
import type { Intent } from '../core/scene';
import type { MachineId } from '../scenes/line/machines';

export type TraySlot = { id: MachineId; label: string; count: number; infinite: boolean };

export type HudModel = {
  score: number;
  best: number;
  wave: number;
  combo: number;
  strikes: number;
  waveProgress: number;
  queue: readonly KindId[];
  tray: readonly TraySlot[] | null;
  selected: MachineId | null;
  banner: { left: number; title: string; sub: string };
  tip: { left: number; text: string; cell: number };
  over: { show: boolean; title: string; fresh: boolean };
  hint: string;
  cornerLeft: string;
  cornerRight: string;
  ticket: string | null;
  /** 0..1 remaining, or -1 when the mode has no timer. */
  timer: number;
  showStats: boolean;
  /** A single context button, used by Patch Shop's wrench. */
  action: { label: string; armed: boolean } | null;
  /** 0..1 red pulse when the player is punished. */
  flash: number;
};

export function newHudModel(): HudModel {
  return {
    score: 0, best: 0, wave: 1, combo: 1, strikes: 0, waveProgress: 0,
    queue: [], tray: null, selected: null,
    banner: { left: 0, title: '', sub: '' },
    tip: { left: 0, text: '', cell: -1 },
    over: { show: false, title: '', fresh: false },
    hint: '', cornerLeft: '', cornerRight: '', ticket: null, timer: -1, showStats: true, action: null, flash: 0,
  };
}

export const MACHINE_ICON: Record<MachineId, { glyph: string; tint: () => string }> = {
  belt: { glyph: '⇉', tint: () => P.slate600 },
  agent: { glyph: '◉', tint: () => P.blue },
  cabinet: { glyph: '▤', tint: () => P.teal },
  dispatcher: { glyph: '◈', tint: () => P.red },
  library: { glyph: '▥', tint: () => P.violet },
  gate: { glyph: '⋔', tint: () => P.slate700 },
  clock: { glyph: '◷', tint: () => P.pink },
  desk: { glyph: '✎', tint: () => P.green },
  bin: { glyph: '⌧', tint: () => P.grey },
};

/** Pushes every palette token into CSS custom properties, so there is one source. */
export function applyCssPalette(): void {
  const s = document.documentElement.style;
  for (const [k, v] of Object.entries(P)) s.setProperty('--' + k, v);
  s.setProperty('--font', FONT);
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html) n.innerHTML = html;
  return n;
};

/**
 * The heads-up display is DOM, not canvas: crisp text at any resolution, real buttons,
 * and the 3D stage underneath stays purely about the world.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly nodes: Record<string, HTMLElement> = {};
  private readonly pips: HTMLElement[] = [];
  private readonly queue: HTMLElement[] = [];
  private slots: HTMLButtonElement[] = [];
  private lastScore = -1;
  private countIn = 0;

  constructor(host: HTMLElement, private readonly emit: (i: Intent) => void) {
    applyCssPalette();
    this.root = el('div');
    this.root.id = 'hud';
    host.appendChild(this.root);
    this.buildTop();
    this.buildOverlays();
    this.nodes.tray = el('div', 'tray panel clickable');
    this.nodes.hint = el('div', 'hint');
    this.nodes.flash = el('div', 'flash');
    this.root.appendChild(this.nodes.flash);
    this.nodes.action = el('button', 'btn action clickable');
    this.nodes.action.addEventListener('click', () => this.emit({ t: 'ACTION' }));
    this.nodes.cornerLeft = el('div', 'corner left');
    this.nodes.cornerRight = el('div', 'corner right');
    this.root.append(this.nodes.tray, this.nodes.hint, this.nodes.action, this.nodes.cornerLeft, this.nodes.cornerRight);
  }

  private buildTop(): void {
    const bar = el('div', 'topbar panel');
    bar.innerHTML =
      '<div class="stat big"><span class="k">SCORE</span><span class="v" data-n="score">0</span></div>' +
      '<div class="combo" data-n="combo">×2</div>' +
      '<div class="stat"><span class="k">WAVE</span><span class="v" data-n="wave">1</span></div>' +
      '<div class="stat best"><span class="k">BEST</span><span class="v" data-n="best">0</span></div>' +
      '<div class="pips" data-n="pips"></div>' +
      '<div class="queue" data-n="queue"><span class="k">NEXT</span></div>' +
      '<div class="wavebar"><i data-n="wavebar"></i></div>';
    this.root.appendChild(bar);
    this.nodes.bar = bar;
    for (const n of Array.from(bar.querySelectorAll<HTMLElement>('[data-n]'))) {
      this.nodes[n.dataset.n ?? ''] = n;
    }
    for (let i = 0; i < 3; i++) {
      const pip = el('i');
      this.pips.push(pip);
      this.nodes.pips.appendChild(pip);
    }
    for (let i = 0; i < 3; i++) {
      const q = el('i');
      this.queue.push(q);
      this.nodes.queue.appendChild(q);
    }
  }

  private buildOverlays(): void {
    const banner = el('div', 'banner panel', '<b data-n="btitle"></b><s data-n="bsub"></s>');
    const tip = el('div', 'tip');
    const ticket = el('div', 'ticket panel', '<div class="k">TICKET</div><div class="v" data-n="tickettext"></div>');
    const timer = el('div', 'timer', '<i data-n="timerbar"></i>');
    const over = el('div', 'over');
    over.innerHTML =
      '<div class="card panel"><h2 data-n="otitle">LINE DOWN</h2>' +
      '<div class="lbl">SCORE</div><div class="num" data-n="oscore">0</div>' +
      '<div class="best" data-n="obest">BEST 0</div><div class="fresh" data-n="ofresh">NEW BEST</div>' +
      '<div class="btnrow"><button class="btn go" data-a="again">SPACE · RUN AGAIN</button>' +
      '<button class="btn" data-a="town">ESC · TOWN</button></div></div>';
    const countin = el('div', 'countin', '<b data-n="count">3</b>');
    this.root.append(banner, tip, ticket, timer, over, countin);
    this.nodes.banner = banner;
    this.nodes.tip = tip;
    this.nodes.ticket = ticket;
    this.nodes.timer = timer;
    this.nodes.over = over;
    this.nodes.countin = countin;
    for (const n of Array.from(this.root.querySelectorAll<HTMLElement>('[data-n]'))) {
      this.nodes[n.dataset.n ?? ''] = n;
    }
    over.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).dataset.a;
      if (a === 'again') this.emit({ t: 'RESTART' });
      if (a === 'town') this.emit({ t: 'BACK' });
    });
  }

  private buildTray(tray: readonly TraySlot[]): void {
    this.nodes.tray.innerHTML = '';
    this.slots = tray.map((s, i) => {
      const b = el('button', 'slot');
      const ico = MACHINE_ICON[s.id];
      b.innerHTML =
        `<span class="kb">${i + 1}</span>` +
        `<span class="ico" style="background:linear-gradient(180deg, ${ico.tint()}, ${P.ink})">${ico.glyph}</span>` +
        `<span class="nm">${s.label}</span><span class="ct">0</span>`;
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.emit({ t: 'SELECT_TRAY', slot: i });
      });
      this.nodes.tray.appendChild(b);
      return b;
    });
  }

  setCountIn(seconds: number): void {
    if (this.countIn === seconds) return;
    this.countIn = seconds;
    this.nodes.countin.classList.toggle('on', seconds > 0);
    if (seconds > 0) this.nodes.count.textContent = String(seconds);
  }

  /** `anchor` turns a board cell into screen pixels, for the one-off tooltip. */
  update(m: HudModel, tickMs: number, alpha: number, anchor: (cell: number) => { x: number; y: number } | null): void {
    this.nodes.bar.style.display = m.showStats ? '' : 'none';
    if (m.showStats) this.updateStats(m);

    if (m.tray && this.slots.length !== m.tray.length) this.buildTray(m.tray);
    this.nodes.tray.style.display = m.tray ? '' : 'none';
    if (m.tray) this.updateTray(m);

    this.nodes.hint.textContent = m.hint;
    this.nodes.hint.style.display = m.hint ? '' : 'none';
    this.nodes.cornerLeft.textContent = m.cornerLeft;
    this.nodes.cornerRight.textContent = m.cornerRight;
    this.nodes.cornerLeft.style.display = m.cornerLeft ? '' : 'none';
    this.nodes.cornerRight.style.display = m.cornerRight ? '' : 'none';

    this.nodes.action.style.display = m.action ? '' : 'none';
    if (m.action) {
      this.nodes.action.textContent = m.action.label;
      this.nodes.action.classList.toggle('go', m.action.armed);
    }
    this.nodes.flash.style.opacity = String(Math.max(0, Math.min(1, m.flash)));
    this.updateBanner(m, tickMs, alpha);
    this.updateTip(m, tickMs, alpha, anchor);
    this.updateTicket(m);
    this.updateOver(m);
  }

  private updateStats(m: HudModel): void {
    if (m.score !== this.lastScore) {
      this.nodes.score.textContent = String(m.score);
      this.nodes.score.classList.remove('roll');
      void this.nodes.score.offsetWidth;
      this.nodes.score.classList.add('roll');
      this.lastScore = m.score;
    }
    this.nodes.wave.textContent = String(m.wave);
    this.nodes.best.textContent = String(m.best);
    this.nodes.combo.textContent = '×' + m.combo;
    this.nodes.combo.classList.toggle('on', m.combo > 1);
    for (let i = 0; i < this.pips.length; i++) this.pips[i].classList.toggle('hit', i < m.strikes);
    for (let i = 0; i < this.queue.length; i++) {
      const k = m.queue[i];
      this.queue[i].style.display = k ? '' : 'none';
      if (!k) continue;
      const def = kind(k);
      this.queue[i].textContent = def.glyph;
      this.queue[i].style.background = `linear-gradient(180deg, ${def.colour()}, ${P.ink})`;
    }
    this.nodes.queue.style.display = m.queue.length ? '' : 'none';
    this.nodes.wavebar.style.width = `${Math.min(100, m.waveProgress * 100)}%`;
  }

  private updateTray(m: HudModel): void {
    const tray = m.tray ?? [];
    for (let i = 0; i < this.slots.length; i++) {
      const s = tray[i];
      const b = this.slots[i];
      b.classList.toggle('on', m.selected === s.id);
      b.classList.toggle('empty', !s.infinite && s.count <= 0);
      const ct = b.querySelector('.ct');
      if (ct) {
        ct.textContent = s.infinite ? '∞' : String(s.count);
        ct.classList.toggle('none', !s.infinite && s.count <= 0);
      }
    }
  }

  private updateBanner(m: HudModel, tickMs: number, alpha: number): void {
    const left = m.banner.left - alpha * tickMs;
    const n = this.nodes.banner;
    if (left <= 0) {
      n.style.opacity = '0';
      return;
    }
    const t = 1 - left / 1200;
    const inK = Math.min(1, t / 0.22);
    const outK = t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1;
    n.style.opacity = String(Math.min(inK, outK));
    n.style.transform = `translate(-50%, ${(1 - inK) * -26}px) scale(${0.92 + inK * 0.08})`;
    this.nodes.btitle.textContent = m.banner.title;
    this.nodes.bsub.textContent = m.banner.sub;
    this.nodes.bsub.style.display = m.banner.sub ? '' : 'none';
  }

  private updateTip(m: HudModel, tickMs: number, alpha: number, anchor: (c: number) => { x: number; y: number } | null): void {
    const left = m.tip.left - alpha * tickMs;
    const n = this.nodes.tip;
    const at = left > 0 && m.tip.cell >= 0 ? anchor(m.tip.cell) : null;
    if (!at) {
      n.style.opacity = '0';
      return;
    }
    n.style.opacity = String(Math.min(1, left / 300));
    n.style.left = `${at.x}px`;
    n.style.top = `${at.y - 54}px`;
    n.textContent = m.tip.text;
  }

  private updateTicket(m: HudModel): void {
    this.nodes.ticket.style.display = m.ticket ? '' : 'none';
    if (m.ticket) this.nodes.tickettext.textContent = m.ticket;
    const show = m.timer >= 0;
    this.nodes.timer.style.display = show ? '' : 'none';
    if (!show) return;
    this.nodes.timerbar.style.width = `${Math.max(0, Math.min(1, m.timer)) * 100}%`;
    this.nodes.timer.classList.toggle('warn', m.timer <= 0.35);
    this.nodes.timer.classList.toggle('bad', m.timer <= 0.15);
  }

  private updateOver(m: HudModel): void {
    this.nodes.over.classList.toggle('on', m.over.show);
    if (!m.over.show) return;
    this.nodes.otitle.textContent = m.over.title;
    this.nodes.oscore.textContent = String(m.score);
    this.nodes.obest.textContent = 'BEST ' + m.best;
    this.nodes.ofresh.style.display = m.over.fresh ? '' : 'none';
    this.nodes.obest.style.display = m.over.fresh ? 'none' : '';
  }
}
