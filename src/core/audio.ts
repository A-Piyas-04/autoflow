type Voice = { f: number; f2: number; dur: number; type: OscillatorType; gain: number };

const VOICES: Record<string, Voice> = {
  click: { f: 420, f2: 300, dur: 0.05, type: 'square', gain: 0.5 },
  thunk: { f: 180, f2: 90, dur: 0.09, type: 'triangle', gain: 0.9 },
  chime: { f: 660, f2: 990, dur: 0.16, type: 'sine', gain: 0.7 },
  buzz: { f: 150, f2: 70, dur: 0.26, type: 'sawtooth', gain: 0.6 },
  whirr: { f: 520, f2: 220, dur: 0.22, type: 'triangle', gain: 0.4 },
  riser: { f: 300, f2: 820, dur: 0.5, type: 'sine', gain: 0.5 },
  pop: { f: 900, f2: 1400, dur: 0.06, type: 'sine', gain: 0.35 },
  tick: { f: 2400, f2: 1600, dur: 0.035, type: 'sine', gain: 0.22 },
  select: { f: 520, f2: 1560, dur: 0.12, type: 'square', gain: 0.28 },
  warp: { f: 90, f2: 1400, dur: 0.75, type: 'sawtooth', gain: 0.32 },
};

export type SfxName = keyof typeof VOICES;

/**
 * Synthesised sfx. No audio files. One-shot sounds keep no node graph alive; the title
 * screen's hum is the one long-lived voice, and it fades rather than clicks.
 */
export class Audio {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private drone: GainNode | null = null;
  private humOn = false;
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

  /** The title screen's ambient hum. Cheap to call every frame: it only acts on a change. */
  hum(on: boolean): void {
    const ac = this.ac;
    const master = this.master;
    const want = on && !this.muted && !!ac && ac.state === 'running';
    if (want === this.humOn || !ac || !master) return;
    this.humOn = want;
    this.drone = this.drone ?? startDrone(ac, master);
    this.drone.gain.setTargetAtTime(want ? 0.16 : 0, ac.currentTime, want ? 0.8 : 0.25);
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

/** Two detuned saws through a low filter: a server room heard through a wall. */
function startDrone(ac: AudioContext, out: AudioNode): GainNode {
  const g = ac.createGain();
  g.gain.value = 0;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 260;
  lp.Q.value = 6;
  const wobble = ac.createOscillator();
  const depth = ac.createGain();
  wobble.frequency.value = 0.09;
  depth.gain.value = 120;
  wobble.connect(depth).connect(lp.frequency);
  wobble.start();
  for (const f of [55, 55.6, 110.3]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.connect(lp);
    o.start();
  }
  lp.connect(g).connect(out);
  return g;
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
