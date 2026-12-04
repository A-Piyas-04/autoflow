import { app, CHANNEL_LABEL } from '../scenes/flow/apps';
import type { AppId } from '../scenes/flow/apps';
import { LEVELS } from '../scenes/flow/levels';
import type { FlowScene } from '../scenes/flow/scene';
import type { Outcome } from '../scenes/flow/state';

/**
 * The sheets that dock on the left over the board: the task sheet before building and
 * the result sheet after a run.
 */
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A small colour square matching the node's underglow on the board. */
export const swatch = (id: AppId): string => `<i class="sw" style="--c:${app(id).colour()}"></i>`;

/** One line of the run log: what happened to one customer. */
export function logRow(o: Outcome): string {
  return `<li class="${o.ok ? 'ok' : 'bad'}"><span class="mark">${o.ok ? '✓' : '✗'}</span>` +
    `<span class="who">${esc(o.msg.name)}</span><span class="via">${CHANNEL_LABEL[o.msg.channel]}</span>` +
    `<q>${esc(o.msg.text)}</q><span class="what">${esc(o.line)}</span></li>`;
}

/** Nodes this level offers that no earlier level did: the ones worth explaining. */
function newTools(index: number): AppId[] {
  const seen = new Set<string>();
  for (let i = 0; i < index; i++) {
    for (const k of Object.keys(LEVELS[i].palette)) seen.add(k);
    seen.add(LEVELS[i].unlockOnError ?? '');
  }
  return Object.keys(LEVELS[index].palette).filter((k) => !seen.has(k)).map((k) => app(k as AppId).id);
}

const toolList = (ids: readonly AppId[]): string => '<dl class="tools">' + ids.map((id) =>
  `<dt>${swatch(id)}${esc(app(id).label)}</dt><dd>${esc(app(id).does)}</dd>`).join('') + '</dl>';

export function briefCard(s: FlowScene): string {
  const r = s.run;
  const l = r.level;
  const n = r.outcomes.length || r.batch.length;
  const tools = newTools(r.index);
  const damage = l.type === 'fix'
    ? `In the replay, <b>${s.introBad} of ${n}</b> messages went wrong.`
    : `In the replay, <b>${s.introBad} of ${n}</b> customers got no answer.`;
  return `<p class="from">Request ${r.index + 1} of ${LEVELS.length}, from ${esc(l.client)} (${esc(l.trade.toLowerCase())})</p>` +
    `<h2>${esc(l.title)}</h2><p>${esc(l.problem)}</p><p class="damage">${damage}</p>` +
    `<h3>Your task</h3><p class="task">${esc(l.task)}</p>` +
    (tools.length ? `<h3>New tools</h3>${toolList(tools)}` : '') +
    (l.type === 'fix' ? '<p class="note">This workflow is already on the board, and something in it is wrong.</p>' : '') +
    '<div class="actions"><button class="btn primary" data-act="brief">Start building</button></div>';
}

export function resultCard(s: FlowScene): string {
  const r = s.run;
  const res = r.result;
  if (!res) return '';
  if (res.pass) {
    const last = r.index + 1 >= LEVELS.length;
    return `<p class="from">Request ${r.index + 1} of ${LEVELS.length} solved</p>` +
      `<h2>All ${res.total} messages handled</h2>` +
      `<table class="ba"><tr><th>Before</th><td><b class="bad">${s.introBad}</b> went wrong</td></tr>` +
      `<tr><th>Your workflow</th><td><b class="ok">0</b> went wrong</td></tr></table>` +
      `<p>${esc(r.level.client)} no longer needs anyone watching these apps.</p>` +
      `<div class="actions"><button class="btn primary" data-act="next">${last ? 'See all requests' : 'Next request'}</button>` +
      '<button class="btn" data-act="replay">Run again</button></div>';
  }
  return `<p class="from">${esc(r.level.client)}: ${esc(r.level.title)}</p>` +
    `<h2>${res.total - res.ok} of ${res.total} went wrong</h2>` +
    '<p>Each line says what happened to that customer. Change the workflow and run it again.</p>' +
    `<ol class="log">${r.outcomes.filter((o) => !o.ok).slice(0, 5).map(logRow).join('')}</ol>` +
    '<div class="actions"><button class="btn primary" data-act="fix">Back to the workflow</button></div>';
}
