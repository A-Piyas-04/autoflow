import { app, APP_LIST } from './apps';
import type { AppId } from './apps';
import type { FlowRun } from './state';

/**
 * What the guide says, and what it points at. A pure read of the run: the first row whose
 * `when` holds speaks. Rows marked `tip` are coaching and go quiet when the player turns
 * guide tips off; the replay, the failure and the win always speak.
 */
export type Mood = 'talk' | 'ok' | 'bad' | 'think';
export type Point = { t: 'tool'; app: AppId } | { t: 'node'; id: number } | { t: 'run' } | null;
export type Line = { key: string; text: string; mood: Mood; point: Point };

type Ctx = { r: FlowRun; hints: boolean };
type Rule = { key: string; tip: boolean; when(c: Ctx): boolean; say(c: Ctx): Omit<Line, 'key'> };

const say = (mood: Mood, text: string, point: Point = null): Omit<Line, 'key'> => ({ mood, text, point });
const building = (c: Ctx): boolean => c.r.phase === 'build';
const tutorial = (c: Ctx): boolean => building(c) && c.r.index === 0;
const placed = (c: Ctx): boolean => c.r.nodes.some((n) => app(n.app).kind !== 'trigger');
const firstTool = (c: Ctx): AppId | undefined => APP_LIST.find((a) => (c.r.stock[a.id] ?? 0) > 0)?.id;

function failure(c: Ctx): Omit<Line, 'key'> {
  const o = c.r.outcomes.find((x) => x.done && !x.ok);
  // "Diego's message failed: no recipient address." / "Mia never heard back, gave up."
  const why = !o ? 'Something went wrong.' : o.error ? `${o.msg.name}'s message ${o.line}.` : `${o.msg.name} ${o.line}.`;
  return say('bad', `${why} Find where it broke, change the workflow and run it again.`);
}

const RULES: readonly Rule[] = [
  {
    key: 'intro', tip: false, when: (c) => c.r.phase === 'intro',
    say: (c) => say('think', `This is ${c.r.level.client} today, before you. Watch what happens to their messages.`),
  },
  {
    key: 'pass', tip: false, when: (c) => c.r.phase === 'result' && Boolean(c.r.result?.pass),
    say: (c) => say('ok', `Every message handled. ${c.r.level.client} can stop watching their phones.`),
  },
  { key: 'fail', tip: false, when: (c) => c.r.phase === 'result', say: failure },
  {
    key: 'run', tip: true, when: (c) => c.r.phase === 'run',
    say: () => say('think', 'Messages are coming in. Each one lands in the log on the right.'),
  },
  {
    key: 'drag', tip: true, when: (c) => building(c) && c.r.drag !== null,
    say: () => say('talk', 'Let go over the other node. The wire snaps into its socket.'),
  },
  {
    key: 'place', tip: true, when: (c) => building(c) && c.r.selected !== null,
    say: (c) => say('talk', `Click an empty spot on the board to put ${app(c.r.selected ?? 'mail').label} down.`),
  },
  {
    key: 'unlocked', tip: true, when: (c) => building(c) && c.r.unlocked !== null && (c.r.stock[c.r.unlocked] ?? 0) > 0,
    say: (c) => {
      const a = app(c.r.unlocked ?? 'mail');
      return say('talk', `New part: ${a.label}. ${a.does}`, { t: 'tool', app: a.id });
    },
  },
  {
    key: 'pick', tip: true, when: (c) => tutorial(c) && !placed(c) && firstTool(c) !== undefined,
    say: (c) => {
      const id = firstTool(c) ?? 'sendEmail';
      return say('talk', `Pick ${app(id).label} from your parts below.`, { t: 'tool', app: id });
    },
  },
  {
    key: 'wire', tip: true, when: (c) => tutorial(c) && c.r.wires.length === 0,
    say: (c) => say('talk', 'Now drag from Gmail onto Send Email. That wire means "and then do this".',
      { t: 'node', id: c.r.nodes[0]?.id ?? 0 }),
  },
  {
    key: 'go', tip: true, when: (c) => tutorial(c) && c.r.runs === 0,
    say: () => say('ok', 'Wired. Press Run and watch the messages go through.', { t: 'run' }),
  },
  { key: 'hint', tip: true, when: (c) => building(c) && !c.r.wired, say: (c) => say('talk', c.r.level.hint) },
];

export function coach(r: FlowRun, hints: boolean): Line | null {
  const c: Ctx = { r, hints };
  const row = RULES.find((x) => (hints || !x.tip) && x.when(c));
  return row ? { key: `${r.index}:${row.key}`, ...row.say(c) } : null;
}
