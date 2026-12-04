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
  // The parts of a connection "clicking home": a hard latch, a low seat, a bright ting.
  latch: { f: 2600, f2: 900, dur: 0.022, type: 'square', gain: 0.32 },
  seat: { f: 150, f2: 70, dur: 0.14, type: 'triangle', gain: 0.95 },
  ting: { f: 1760, f2: 1720, dur: 0.22, type: 'sine', gain: 0.2 },
  thud: { f: 120, f2: 48, dur: 0.17, type: 'sine', gain: 1 },
  // The guide's voice: one soft blip every few letters while a bubble types itself out.
  blip: { f: 880, f2: 820, dur: 0.03, type: 'square', gain: 0.07 },
  // Panels sliding open and shut.
  open: { f: 240, f2: 720, dur: 0.12, type: 'triangle', gain: 0.35 },
  shut: { f: 640, f2: 220, dur: 0.1, type: 'triangle', gain: 0.3 },
  // A star landing on the result screen; detuned up for each one.
  star: { f: 1320, f2: 1980, dur: 0.24, type: 'sine', gain: 0.45 },
  unlock: { f: 440, f2: 1320, dur: 0.38, type: 'triangle', gain: 0.4 },
};

export type SfxName = keyof typeof VOICES;

export type Mix = { volume: number; sfx: number; ambience: number };

/**
 * Synthesised sfx. No audio files. One-shot sounds keep no node graph alive; the title
 * screen's hum is the one long-lived voice, and it fades rather than clicks. Effects and
 * the hum run through their own buses into the master, so each has a volume slider.
 */
export class Audio {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private fxBus: GainNode | null = null;
  private ambBus: GainNode | null = null;
  private drone: GainNode | null = null;
  private humOn = false;
  private readonly levels: Mix = { volume: 1, sfx: 1, ambience: 1 };
  muted = false;

  constructor(private readonly volume = 0.35) {}

  /** Set the mixer. Safe before the context exists: the levels apply when it starts. */
  mix(m: Mix): void {
    this.levels.volume = m.volume;
    this.levels.sfx = m.sfx;
    this.levels.ambience = m.ambience;
    const ac = this.ac;
    if (!ac || !this.master || !this.fxBus || !this.ambBus) return;
    this.master.gain.setTargetAtTime(this.volume * m.volume, ac.currentTime, 0.03);
    this.fxBus.gain.setTargetAtTime(m.sfx, ac.currentTime, 0.03);
    this.ambBus.gain.setTargetAtTime(m.ambience, ac.currentTime, 0.03);
  }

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
    this.master.gain.value = this.volume * this.levels.volume;
    this.master.connect(this.ac.destination);
    this.fxBus = this.ac.createGain();
    this.fxBus.gain.value = this.levels.sfx;
    this.fxBus.connect(this.master);
    this.ambBus = this.ac.createGain();
    this.ambBus.gain.value = this.levels.ambience;
    this.ambBus.connect(this.master);
  }

  /** The title screen's ambient hum. Cheap to call every frame: it only acts on a change. */
  hum(on: boolean): void {
    const ac = this.ac;
    const bus = this.ambBus;
    const want = on && !this.muted && !!ac && ac.state === 'running';
    if (want === this.humOn || !ac || !bus) return;
    this.humOn = want;
    this.drone = this.drone ?? startDrone(ac, bus);
    this.drone.gain.setTargetAtTime(want ? 0.16 : 0, ac.currentTime, want ? 0.8 : 0.25);
  }

  /** `delay` in seconds lets one action layer several voices into a single sound. */
  play(name: SfxName, detune = 1, delay = 0): void {
    const ac = this.ac;
    const bus = this.fxBus;
    if (this.muted || !ac || !bus || ac.state !== 'running') return;
    const v = VOICES[name];
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = v.type;
    osc.frequency.setValueAtTime(v.f * detune, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, v.f2 * detune), t + v.dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v.gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + v.dur);
    osc.connect(g).connect(bus);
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
