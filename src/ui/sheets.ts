import { app, CHANNEL_LABEL } from '../scenes/flow/apps';
import type { AppId } from '../scenes/flow/apps';
import { LEVELS } from '../scenes/flow/levels';
import type { FlowScene } from '../scenes/flow/scene';
import type { Outcome } from '../scenes/flow/state';
import { esc } from './dom';

/**
 * The three cards a request shows over the board: the brief (the client's message, the
 * damage, Patch's one-line task, the new parts), the win (stars and the before/after),
 * and the debrief after a failed run. Elements marked `data-prop` get a 3D model drawn
 * into them by the props layer.
 */
const initial = (name: string): string => esc(name.trim().charAt(0).toUpperCase());

/** One message in the log: who, from which app, what they wrote, what happened. */
export function logRow(o: Outcome): string {
  return `<li class="${o.ok ? 'ok' : 'bad'}"><i class="ch" style="--c:${app(o.msg.channel).colour()}">${initial(o.msg.name)}</i>` +
    `<b class="who">${esc(o.msg.name)}</b><span class="via">${CHANNEL_LABEL[o.msg.channel]}</span>` +
    `<q>${esc(o.msg.text)}</q><span class="what">${o.ok ? '✓' : '✗'} ${esc(o.line)}</span></li>`;
}

/** Parts this level offers that no earlier level did: the ones worth showing off. */
function newParts(index: number): AppId[] {
  const seen = new Set<string>();
  for (let i = 0; i < index; i++) {
    for (const k of Object.keys(LEVELS[i].palette)) seen.add(k);
    seen.add(LEVELS[i].unlockOnError ?? '');
  }
  return Object.keys(LEVELS[index].palette).filter((k) => !seen.has(k)).map((k) => app(k as AppId).id);
}

const part = (id: AppId): string =>
  `<li><i class="pw" data-prop="part:${id}"></i><b>${esc(app(id).label)}</b><span>${esc(app(id).does)}</span></li>`;

export function briefCard(s: FlowScene): string {
  const r = s.run;
  const l = r.level;
  const n = r.outcomes.length || r.batch.length;
  const parts = newParts(r.index);
  const hurt = l.type === 'fix' ? 'messages went wrong' : 'customers got no answer';
  return '<div class="card brief">' +
    `<header><i class="av">${initial(l.client)}</i><div><b>${esc(l.client)}</b>` +
    `<span>${esc(l.trade)}, request ${r.index + 1} of ${LEVELS.length}</span></div>` +
    `<em class="kind ${l.type}">${l.type === 'fix' ? 'Bug hunt' : 'New workflow'}</em></header>` +
    `<h2>${esc(l.title)}</h2>` +
    `<div class="msg client"><p>${esc(l.problem)}</p></div>` +
    `<p class="hurt"><b>${s.introBad} of ${n}</b> ${hurt} in the replay.</p>` +
    `<div class="msg patch"><i class="face" data-prop="guide:brief"></i><p><span>Your task</span>${esc(l.task)}</p></div>` +
    (l.type === 'fix' ? '<p class="note">Their workflow is already on the board. Something in it is wrong.</p>' : '') +
    (parts.length ? `<h3>New parts</h3><ul class="parts">${parts.map(part).join('')}</ul>` : '') +
    '<div class="actions"><button class="go" data-act="brief">Start building<kbd>Enter</kbd></button></div></div>';
}

/** A number that counts up to its value over the first ticks of the result screen. */
export const COUNT_TICKS = 14;

export function winCard(s: FlowScene): string {
  const r = s.run;
  const res = r.result;
  if (!res) return '';
  const last = r.index + 1 >= LEVELS.length;
  const stars = s.stars.map((st, k) =>
    `<li class="${st.got ? 'got' : ''}"><i class="sw" data-prop="star:${k}"></i><span>${esc(st.label)}</span></li>`).join('');
  return '<div class="card win">' +
    `<p class="kicker">${esc(r.level.client)}, request ${r.index + 1} of ${LEVELS.length}</p><h2>Request solved</h2>` +
    `<ul class="stars">${stars}</ul>` +
    '<div class="ba">' +
    `<div><span>Before you</span><b class="bad">${s.introBad}</b><em>went wrong</em></div>` +
    `<div><span>Your workflow</span><b class="ok" data-count="${res.total}">0</b><em>of ${res.total} handled</em></div></div>` +
    '<div class="actions">' +
    `<button class="go" data-act="next">${last ? 'See all requests' : 'Next request'}<kbd>Enter</kbd></button>` +
    '<button class="alt" data-act="replay">Run again</button><button class="alt" data-act="map">Requests</button></div></div>';
}

export function failCard(s: FlowScene): string {
  const r = s.run;
  const res = r.result;
  if (!res) return '';
  const bad = r.outcomes.filter((o) => !o.ok);
  return '<div class="card fail">' +
    `<p class="kicker">${esc(r.level.client)}: ${esc(r.level.title)}</p>` +
    `<h2><b>${res.total - res.ok}</b> of ${res.total} went wrong</h2>` +
    `<ol class="log">${bad.slice(0, 4).map(logRow).join('')}</ol>` +
    (bad.length > 4 ? `<p class="more">and ${bad.length - 4} more in the log</p>` : '') +
    '<div class="actions"><button class="go" data-act="fix">Fix the workflow<kbd>Enter</kbd></button>' +
    '<button class="alt" data-act="replay">Run again</button></div></div>';
}
