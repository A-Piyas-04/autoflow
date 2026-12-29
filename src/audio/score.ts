import { ring, roomTail } from './instruments';
import type { Mixer } from './mixer';
import { BEATS, BPM, compose } from './tune';
import type { Layer, Note } from './tune';

export type Mood = 'calm' | 'work' | 'strain';

export const RATE = 24000;
/** Whole samples per beat, so the loop is exactly as long as its notes. */
export const BEAT = Math.round((60 / BPM) * RATE);
export const LOOP = BEAT * BEATS;
export const MIX: Record<Mood, Record<Layer, number>> = {
  calm: { bed: 1, song: 1, drive: 0, busy: 0 },
  work: { bed: 0.9, song: 0.7, drive: 1, busy: 0 },
  strain: { bed: 0.85, song: 0.35, drive: 1, busy: 1 },
};
const FADE = 1.4;
const HOLD = 2.5;
/** The layers are written with plenty of headroom; this brings them up to a background level. */
const LOUD = 2.2;
/** Longest stretch of work on one frame while the music is being made, in ms. */
const SLICE = 5;

const breathe = (): Promise<void> => new Promise((go) => { window.setTimeout(go, 0); });

/**
 * The music. Its layers are made once, start together and loop for ever; moods only fade
 * them. A busy frame can never make it stutter, because no frame is involved.
 */
export class Score {
  private readonly gains: Partial<Record<Layer, GainNode>> = {};
  private begun = false;
  private mood: Mood = 'calm';
  private wanted: Mood = 'calm';
  private wantedAt = 0;

  constructor(private readonly mixer: Mixer) {}

  /** Called after the first click. Works in small slices, so the picture keeps moving. */
  async start(): Promise<void> {
    const { ctx } = this.mixer;
    const out = this.mixer.out('music');
    if (this.begun || !ctx || !out) return;
    this.begun = true;
    const tune = compose();
    const layers = Object.keys(tune) as Layer[];
    const loops: AudioBuffer[] = [];
    for (const l of layers) loops.push(await this.press(ctx, tune[l]));
    const loud = ctx.createGain();
    loud.gain.value = LOUD;
    loud.connect(out);
    const room = this.room(ctx, loud);
    const at = ctx.currentTime + 0.1;
    layers.forEach((l, i) => {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = loops[i];
      src.loop = true;
      g.gain.setValueAtTime(0, at);
      g.gain.setTargetAtTime(MIX[this.mood][l], at, FADE);
      src.connect(g);
      g.connect(loud);
      g.connect(room);
      src.start(at);
      this.gains[l] = g;
    });
  }

  private async press(ctx: AudioContext, notes: readonly Note[]): Promise<AudioBuffer> {
    const buf = ctx.createBuffer(2, LOOP, RATE);
    const [left, right] = [buf.getChannelData(0), buf.getChannelData(1)];
    let since = performance.now();
    for (const n of notes) {
      ring(left, right, RATE, n, BEAT);
      if (performance.now() - since < SLICE) continue;
      await breathe();
      since = performance.now();
    }
    return buf;
  }

  private room(ctx: AudioContext, out: AudioNode): AudioNode {
    // Unlike a recording, a room has to run at the sound card's own rate.
    const rate = ctx.sampleRate;
    const tail = ctx.createBuffer(2, roomTail(rate, 0).length, rate);
    for (const c of [0, 1]) tail.copyToChannel(roomTail(rate, c), c);
    const room = ctx.createConvolver();
    room.buffer = tail;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    room.connect(wet).connect(out);
    return room;
  }

  /** Strain comes and goes with the lines, so a mood has to last before the music follows. */
  want(m: Mood): void {
    const now = this.mixer.ctx?.currentTime ?? 0;
    if (m !== this.wanted) {
      this.wanted = m;
      this.wantedAt = now;
    }
    if (this.wanted === this.mood || now - this.wantedAt < (m === 'strain' || this.mood === 'strain' ? HOLD : 0.4)) return;
    this.mood = this.wanted;
    for (const l of Object.keys(this.gains) as Layer[]) this.gains[l]?.gain.setTargetAtTime(MIX[this.mood][l], now, FADE);
  }
}
