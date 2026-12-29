import type { LineId } from '../game/narration';
import type { Mixer } from './mixer';

/** The recordings, by file name. Made by scripts/voice.py from content/narration.json. */
const FILES = import.meta.glob<string>('./voice/*.mp3', { eager: true, query: '?url', import: 'default' });
const FADE = 0.09;
/** A line that took longer than this to load has missed its moment, in ms. */
const LATE = 4000;

/** One voice. Says one line at a time: a newer line takes over, and the music steps back meanwhile. */
export class Narrator {
  private readonly tapes = new Map<LineId, Promise<AudioBuffer | null>>();
  private now: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private turn = 0;

  constructor(private readonly mixer: Mixer) {}

  /** The line being spoken. For tests in the browser. */
  line: LineId | null = null;

  async say(id: LineId, wait = 0): Promise<void> {
    const { ctx } = this.mixer;
    const out = this.mixer.out('voice');
    this.hush();
    if (!ctx || !out || !this.mixer.talks) return;
    const turn = this.turn;
    const asked = performance.now();
    const tape = await this.load(ctx, id);
    const took = performance.now() - asked;
    if (!tape || turn !== this.turn || took > LATE + wait) return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = tape;
    src.connect(gain).connect(out);
    src.onended = () => { if (this.now?.src === src) this.end(); };
    src.start(ctx.currentTime + Math.max(0, wait - took) / 1000);
    this.now = { src, gain };
    this.line = id;
    this.mixer.duck(true);
  }

  /** Stop talking, softly. */
  hush(): void {
    this.turn++;
    const { ctx } = this.mixer;
    if (!this.now || !ctx) return;
    const { src, gain } = this.now;
    gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3);
    src.stop(ctx.currentTime + FADE);
    this.end();
  }

  private end(): void {
    this.now = null;
    this.line = null;
    this.mixer.duck(false);
  }

  /** Loads a recording the first time it is needed. A missing one is only silence. */
  private load(ctx: AudioContext, id: LineId): Promise<AudioBuffer | null> {
    const known = this.tapes.get(id);
    if (known) return known;
    const url = FILES[`./voice/${id.replace(':', '.')}.mp3`];
    const tape = url === undefined ? Promise.resolve(null) : window.fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => {
      this.tapes.delete(id);
      return null;
    });
    this.tapes.set(id, tape);
    return tape;
  }
}
