type Voice = { f: number; f2: number; dur: number; type: OscillatorType; gain: number };

const VOICES: Record<string, Voice> = {
  click: { f: 420, f2: 300, dur: 0.05, type: 'square', gain: 0.5 },
  thunk: { f: 180, f2: 90, dur: 0.09, type: 'triangle', gain: 0.9 },
  chime: { f: 660, f2: 990, dur: 0.16, type: 'sine', gain: 0.7 },
  buzz: { f: 150, f2: 70, dur: 0.26, type: 'sawtooth', gain: 0.6 },
  whirr: { f: 520, f2: 220, dur: 0.22, type: 'triangle', gain: 0.4 },
  riser: { f: 300, f2: 820, dur: 0.5, type: 'sine', gain: 0.5 },
  pop: { f: 900, f2: 1400, dur: 0.06, type: 'sine', gain: 0.35 },
};

export type SfxName = keyof typeof VOICES;

/** Synthesised sfx. No audio files, no node graph kept alive between sounds. */
export class Audio {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;

  constructor(private readonly volume = 0.35) {}

  /** Called from the first real user gesture; never before. */
  unlock(): void {
    if (this.ac) {
      if (this.ac.state === 'suspended') void this.ac.resume();
      return;
    }
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    this.ac = new Ctor();
    this.master = this.ac.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ac.destination);
  }

  play(name: SfxName, detune = 1): void {
    const ac = this.ac;
    const master = this.master;
    if (this.muted || !ac || !master || ac.state !== 'running') return;
    const v = VOICES[name];
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = v.type;
    osc.frequency.setValueAtTime(v.f * detune, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, v.f2 * detune), t + v.dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v.gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + v.dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + v.dur + 0.02);
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
