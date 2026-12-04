import type { Effect } from './apps';
import type { Level } from './levels';
import type { Msg } from './messages';

const count = (list: readonly Effect[], e: Effect): number => list.filter((x) => x === e).length;

/** What each missing or extra effect means to the customer, in their words. */
const MISSING: Record<Effect, string> = {
  email: 'never heard back, gave up',
  crm: 'not saved in the CRM, contact lost',
  team: 'complaint never reached the team',
  reply: 'asked a question, got silence',
};
const EXTRA: Record<Effect, string> = {
  email: 'got an email they should not get',
  crm: 'saved to the CRM by mistake',
  team: 'team pinged for nothing',
  reply: 'got a pointless auto-reply',
};
const TWICE: Record<Effect, string> = {
  email: 'got the welcome email twice',
  crm: 'saved twice, duplicate contact',
  team: 'team alerted twice',
  reply: 'auto-replied twice',
};
const ALL: readonly Effect[] = ['email', 'crm', 'team', 'reply'];

/** Did the workflow do exactly what this message needed? If not, say why in one line. */
export function grade(level: Level, m: Msg, effects: readonly Effect[], error: string | null): { ok: boolean; line: string } {
  if (error) return { ok: false, line: error.replace(/^✗\s*/, '') };
  const want = level.expect(m);
  for (const e of ALL) {
    const have = count(effects, e);
    const need = count(want, e);
    if (have < need) return { ok: false, line: MISSING[e] };
    if (have > need && need > 0) return { ok: false, line: TWICE[e] };
    if (have > need) return { ok: false, line: m.intent === 'spam' && e !== 'team' ? spam(e) : EXTRA[e] };
  }
  return { ok: true, line: success(want, m) };
}

const spam = (e: Effect): string => (e === 'email' ? 'a spammer got your welcome email' : e === 'crm' ? 'spammer saved to your CRM' : EXTRA[e]);

function success(want: readonly Effect[], m: Msg): string {
  if (want.includes('team')) return 'the team is on it';
  if (want.includes('reply')) return 'was asked for their email';
  if (want.includes('crm')) return 'welcomed and saved to the CRM';
  if (want.includes('email')) return 'got the welcome email';
  return m.intent === 'spam' ? 'spam ignored' : 'nothing to send, skipped';
}
