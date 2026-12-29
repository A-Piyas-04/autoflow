/** An original tune written for this game: sixteen bars in F, slow and warm. Plain data, no sound. */
export const BPM = 88;
export const BARS = 16;
export const BEATS = BARS * 4;

export type Voice = 'pad' | 'low' | 'keys' | 'bell' | 'pluck' | 'thump' | 'tock' | 'pulse';
export type Layer = 'bed' | 'song' | 'drive' | 'busy';
export type Note = { readonly voice: Voice; readonly at: number; readonly midi: number; readonly beats: number; readonly vel: number };

/** One chord a bar: the bass note, then four notes in the middle of the keyboard. */
const CHORDS: readonly (readonly number[])[] = [
  [41, 57, 60, 64, 67], [40, 55, 60, 64, 67], [38, 57, 60, 62, 65], [46, 58, 62, 65, 69],
  [41, 57, 60, 64, 67], [40, 55, 60, 64, 67], [46, 58, 62, 65, 69], [36, 55, 60, 65, 67],
  [38, 57, 60, 62, 65], [45, 55, 60, 64, 69], [46, 58, 62, 65, 69], [45, 57, 60, 65, 69],
  [43, 58, 62, 65, 70], [45, 55, 60, 64, 69], [46, 58, 62, 65, 69], [36, 55, 60, 65, 67],
];

/** The melody, bar by bar: [eighth, note]. It leaves room, so it does not wear out. */
const SONG: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 72], [3, 74], [4, 77]], [[0, 76], [4, 72]], [[0, 74], [3, 77], [4, 81]], [[0, 79], [2, 77], [5, 74]],
  [[0, 72], [3, 74], [4, 77]], [[0, 79], [4, 76]], [[0, 77], [2, 74], [4, 72]], [[0, 72]],
  [[0, 81], [3, 79], [4, 77]], [[0, 76], [4, 72]], [[0, 74], [3, 77], [4, 79]], [[0, 77], [4, 72]],
  [[0, 74], [3, 77], [4, 82]], [[0, 81], [4, 79]], [[0, 77], [3, 79], [6, 74]], [[0, 72]],
];
const ROLL: readonly number[] = [1, 3, 2, 4, 3, 2, 4, 3];

/** Small, repeatable differences in loudness, so it does not sound typed in. */
const sway = (i: number): number => 0.86 + 0.14 * Math.sin(i * 2.4);

function bar(n: number, out: Record<Layer, Note[]>): void {
  const t = n * 4;
  const [root, ...chord] = CHORDS[n];
  const put = (l: Layer, voice: Voice, at: number, midi: number, beats: number, vel: number): void => { out[l].push({ voice, at: t + at, midi, beats, vel }); };
  chord.forEach((k, i) => {
    // Each chord is held well into the next one, so the bed never drops away.
    put('bed', 'pad', 0, k, 5.2, 1);
    put('bed', 'keys', i * 0.06, k, 3, 0.8 * sway(n + i));
    if (i > 0) put('bed', 'keys', 2.5 + i * 0.04, k, 1.6, 0.42);
  });
  put('bed', 'low', 0, root, 4.2, 1);
  for (const [k, midi] of SONG[n]) put('song', 'bell', k / 2, midi, 3, sway(n * 3 + k));
  for (let i = 0; i < 8; i++) put('drive', 'pluck', i / 2, chord[ROLL[i] - 1] + 12, 1, (i % 2 ? 0.6 : 0.85) * sway(n * 8 + i));
  for (const at of [0, 2]) put('drive', 'thump', at, 33, 0.4, at ? 0.75 : 1);
  for (const at of [1, 3]) put('drive', 'tock', at, 84, 0.2, at === 3 ? 0.8 : 1);
  for (const at of [0, 1.5, 2.5]) put('drive', 'low', at, root + 12, 0.7, at ? 0.5 : 0.7);
  for (let i = 0; i < 4; i++) put('busy', 'pulse', i + 0.5, chord[2 + (i % 2)] + 12, 0.6, 0.8);
}

/** Every note of every layer. All layers are exactly as long as each other. */
export function compose(): Record<Layer, readonly Note[]> {
  const out: Record<Layer, Note[]> = { bed: [], song: [], drive: [], busy: [] };
  for (let n = 0; n < BARS; n++) bar(n, out);
  return out;
}
