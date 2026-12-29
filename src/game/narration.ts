import LINES from '../content/narration.json';
import type { Line } from './coach';
import type { Game } from './game';

export type LineId = keyof typeof LINES;
type Spoken = { id: LineId; wait: number };

const known = (id: string): id is LineId => Object.hasOwn(LINES, id);
const WON: readonly LineId[] = ['won-1', 'won-2', 'won-3'];
const GOLD: readonly LineId[] = ['gold-1', 'gold-2'];
const LOST: readonly LineId[] = ['lost-1', 'lost-2'];

/**
 * When the narrator speaks: the story of a level, a few steps of the lessons, how a day ended.
 * Everything else stays quiet, so a voice always means something.
 */
export class Narration {
  private readonly told = new Set<string>();
  private readonly turns = new Map<readonly LineId[], number>();

  /** The line for the screen or cover that just appeared. */
  scene(g: Game): Spoken | null {
    if (g.screen === 'ending') return { id: 'ending', wait: 500 };
    const m = g.screen === 'play' ? g.play?.mission : null;
    if (!m) return null;
    const intro = `in-${m.id}`;
    if (g.cover === 'incident' && known(intro)) return { id: intro, wait: 400 };
    if (g.cover !== 'results' || !g.outcome) return null;
    const { passed, medal } = g.outcome.run.report;
    // After the fanfare, not on top of it.
    return passed ? { id: this.next(medal === 'gold' ? GOLD : WON), wait: 1500 } : { id: this.next(LOST), wait: 1000 };
  }

  /** The line that goes with what Patch says, once a session. */
  coach(g: Game, l: Line | null): LineId | null {
    const id = `${g.play?.mission?.id}:${l?.id}`;
    if (!l || !known(id) || this.told.has(id)) return null;
    this.told.add(id);
    return id;
  }

  /** Takes turns, so the same words do not come twice in a row. */
  private next(list: readonly LineId[]): LineId {
    const n = this.turns.get(list) ?? 0;
    this.turns.set(list, n + 1);
    return list[n % list.length];
  }
}
