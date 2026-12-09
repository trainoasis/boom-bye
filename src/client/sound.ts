// Sounds are made in the browser with Web Audio, so there are no sound files to load.
import { HOVER_HUM_LEVEL, VOLUME } from "./constants.ts";

const MUTE_KEY = "boom-bye:muted";

export interface Sound {
  unlock: () => void;
  isMuted: () => boolean;
  setMuted: (muted: boolean) => void;
  // pan runs from -1 (left) to 1 (right).
  bombPlaced: (pan: number) => void;
  kick: (pan: number) => void;
  // count is how many bombs went off together in a chain.
  explosion: (pan: number, count: number) => void;
  // voice picks the pitch, so each player sounds a little different.
  death: (pan: number, voice: number) => void;
  // foot alternates 0 and 1 for a left-right step.
  step: (pan: number, foot: number, kind: StepSound) => void;
  hover: (on: boolean, pan: number) => void;
}

const makeNoise = (ctx: BaseAudioContext) => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
};

// Each envelope starts at `peak` and dies away to silence over `seconds`.
const envelope = (ctx: BaseAudioContext, at: number, peak: number, seconds: number) => {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  return gain;
};

export const playBombPlaced = (ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, at: number) => {
  const thunk = ctx.createOscillator();
  thunk.frequency.setValueAtTime(180, at);
  thunk.frequency.exponentialRampToValueAtTime(60, at + 0.12);
  const thunkGain = envelope(ctx, at, 1, 0.18);
  thunk.connect(thunkGain).connect(out);
  thunk.start(at);
  thunk.stop(at + 0.2);

  const fizz = ctx.createBufferSource();
  fizz.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 3000;
  const fizzGain = envelope(ctx, at + 0.03, 0.35, 0.35);
  fizz.connect(band).connect(fizzGain).connect(out);
  fizz.start(at + 0.03);
  fizz.stop(at + 0.4);
};

// A short boot-on-bomb thwack: a low knock with a scuff of noise.
export const playKick = (ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, at: number) => {
  const knock = ctx.createOscillator();
  knock.type = "triangle";
  knock.frequency.setValueAtTime(320, at);
  knock.frequency.exponentialRampToValueAtTime(90, at + 0.08);
  const knockGain = envelope(ctx, at, 0.9, 0.12);
  knock.connect(knockGain).connect(out);
  knock.start(at);
  knock.stop(at + 0.14);

  const scuff = ctx.createBufferSource();
  scuff.buffer = noise;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 1800;
  const scuffGain = envelope(ctx, at, 0.5, 0.09);
  scuff.connect(low).connect(scuffGain).connect(out);
  scuff.start(at);
  scuff.stop(at + 0.1);
};

export const playExplosion = (
  ctx: BaseAudioContext,
  out: AudioNode,
  noise: AudioBuffer,
  at: number,
  count: number,
) => {
  const strength = Math.min(1 + (count - 1) * 0.35, 2);

  const boom = ctx.createOscillator();
  boom.frequency.setValueAtTime(110, at);
  boom.frequency.exponentialRampToValueAtTime(35, at + 0.6);
  const boomGain = envelope(ctx, at, 0.9 * strength, 1 * strength);
  boom.connect(boomGain).connect(out);
  boom.start(at);
  boom.stop(at + 2.1);

  const blast = ctx.createBufferSource();
  blast.buffer = noise;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.setValueAtTime(2400, at);
  low.frequency.exponentialRampToValueAtTime(300, at + 0.7);
  const blastGain = envelope(ctx, at, 0.8, 1.1 * strength);
  blast.connect(low).connect(blastGain).connect(out);
  blast.start(at);
  blast.stop(at + 2.3);

  const crackle = ctx.createBufferSource();
  crackle.buffer = noise;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 4000;
  const crackleGain = envelope(ctx, at, 0.18, 0.25);
  crackle.connect(high).connect(crackleGain).connect(out);
  crackle.start(at, 0.5);
  crackle.stop(at + 0.3);
};

// A splat and thump, a falling cartoon "waaah", then two little sobs.
export const playDeath = (ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, at: number, voice: number) => {
  const pitch = 0.85 + ((voice * 3) % 8) * 0.05;

  const splat = ctx.createBufferSource();
  splat.buffer = noise;
  const wet = ctx.createBiquadFilter();
  wet.type = "lowpass";
  wet.frequency.setValueAtTime(900, at);
  wet.frequency.exponentialRampToValueAtTime(200, at + 0.25);
  splat.connect(wet).connect(envelope(ctx, at, 0.5, 0.25)).connect(out);
  splat.start(at, 1);
  splat.stop(at + 0.3);

  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(150, at);
  thump.frequency.exponentialRampToValueAtTime(50, at + 0.15);
  thump.connect(envelope(ctx, at, 0.35, 0.2)).connect(out);
  thump.start(at);
  thump.stop(at + 0.25);

  // Two band filters shape the buzz into an "aah" sound.
  const wailAt = at + 0.08;
  const wail = ctx.createOscillator();
  wail.type = "sawtooth";
  wail.frequency.setValueAtTime(620 * pitch, wailAt);
  wail.frequency.linearRampToValueAtTime(520 * pitch, wailAt + 0.25);
  wail.frequency.exponentialRampToValueAtTime(230 * pitch, wailAt + 0.95);
  const wobble = ctx.createOscillator();
  wobble.frequency.value = 6.5;
  const wobbleDepth = ctx.createGain();
  wobbleDepth.gain.value = 18 * pitch;
  wobble.connect(wobbleDepth).connect(wail.frequency);
  const wailGain = ctx.createGain();
  wailGain.gain.setValueAtTime(0.0001, wailAt);
  wailGain.gain.linearRampToValueAtTime(0.8, wailAt + 0.06);
  wailGain.gain.setValueAtTime(0.8, wailAt + 0.6);
  wailGain.gain.exponentialRampToValueAtTime(0.001, wailAt + 1);
  for (const [frequency, q] of [[900, 4], [1300, 5]]) {
    const vowel = ctx.createBiquadFilter();
    vowel.type = "bandpass";
    vowel.frequency.value = frequency * pitch;
    vowel.Q.value = q;
    wail.connect(vowel).connect(wailGain);
  }
  wailGain.connect(out);
  wail.start(wailAt);
  wobble.start(wailAt);
  wail.stop(wailAt + 1.05);
  wobble.stop(wailAt + 1.05);

  for (let i = 0; i < 2; i++) {
    const sobAt = at + 1.15 + i * 0.2;
    const sob = ctx.createOscillator();
    sob.type = "triangle";
    sob.frequency.setValueAtTime(420 * pitch, sobAt);
    sob.frequency.exponentialRampToValueAtTime(300 * pitch, sobAt + 0.12);
    const sobGain = ctx.createGain();
    sobGain.gain.setValueAtTime(0.0001, sobAt);
    sobGain.gain.linearRampToValueAtTime(0.25, sobAt + 0.02);
    sobGain.gain.exponentialRampToValueAtTime(0.001, sobAt + 0.14);
    sob.connect(sobGain).connect(out);
    sob.start(sobAt);
    sob.stop(sobAt + 0.16);
  }
};

// Walking sounds. Each theme picks one in its theme.json ("sounds": { "walk": ... }).
export type StepSound = "grass" | "carpet";
export type WalkSound = StepSound | "hover";

// A soft swish through grass, a little brighter on one foot than the other.
export const playGrassStep = (ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, at: number, foot: number) => {
  const step = ctx.createBufferSource();
  step.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = (foot ? 2600 : 3200) * (0.9 + Math.random() * 0.2);
  band.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(0.35, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
  step.connect(band).connect(gain).connect(out);
  step.start(at, Math.random());
  step.stop(at + 0.16);
};

// A muffled pat on carpet.
export const playCarpetStep = (ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, at: number, foot: number) => {
  const step = ctx.createBufferSource();
  step.buffer = noise;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = foot ? 380 : 460;
  step.connect(low).connect(envelope(ctx, at, 2.2, 0.12)).connect(out);
  step.start(at, Math.random());
  step.stop(at + 0.14);
};

// A soft UFO warble: a gently wobbling tone around 520 Hz, high enough for laptop and phone
// speakers, over a light low hum. It runs all the time at zero volume and fades in while the
// player moves.
export const buildHum = (ctx: BaseAudioContext, out: AudioNode) => {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(out);
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 1600;
  soft.connect(gain);

  const wobble = ctx.createOscillator();
  wobble.frequency.value = 5;
  const wobbleDepth = ctx.createGain();
  wobbleDepth.gain.value = 22;
  wobble.connect(wobbleDepth);

  const voices = [
    { frequency: 520, type: "sine", level: 0.6, wobbles: true },
    { frequency: 784, type: "sine", level: 0.15, wobbles: true },
    { frequency: 130, type: "triangle", level: 0.35, wobbles: false },
  ] as const;
  for (const voice of voices) {
    const tone = ctx.createOscillator();
    tone.type = voice.type;
    tone.frequency.value = voice.frequency;
    if (voice.wobbles) wobbleDepth.connect(tone.frequency);
    const level = ctx.createGain();
    level.gain.value = voice.level;
    tone.connect(level).connect(soft);
    tone.start();
  }
  wobble.start();
  return gain;
};

// Browsers only allow sound after a click or key press, so `unlock` must be called from one.
export const createSound = (): Sound => {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let hum: { gain: GainNode; panner: StereoPannerNode } | null = null;
  let muted = localStorage.getItem(MUTE_KEY) === "1";

  // Without this the hover hum would keep going in a hidden tab, where the game is paused.
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    void (document.hidden ? ctx.suspend() : ctx.resume());
  });

  const panned = (pan: number) => {
    if (!ctx || !master || !noise || muted) return null;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(master);
    return { ctx, out: panner, noise };
  };

  return {
    unlock: () => {
      if (!ctx) {
        ctx = new AudioContext();
        const limiter = ctx.createDynamicsCompressor();
        limiter.connect(ctx.destination);
        master = ctx.createGain();
        master.gain.value = muted ? 0 : VOLUME;
        master.connect(limiter);
        noise = makeNoise(ctx);
      }
      void ctx.resume();
    },
    isMuted: () => muted,
    setMuted: (value) => {
      muted = value;
      localStorage.setItem(MUTE_KEY, value ? "1" : "0");
      if (master) master.gain.value = value ? 0 : VOLUME;
    },
    bombPlaced: (pan) => {
      const p = panned(pan);
      if (p) playBombPlaced(p.ctx, p.out, p.noise, p.ctx.currentTime);
    },
    kick: (pan) => {
      const p = panned(pan);
      if (p) playKick(p.ctx, p.out, p.noise, p.ctx.currentTime);
    },
    explosion: (pan, count) => {
      const p = panned(pan);
      if (p) playExplosion(p.ctx, p.out, p.noise, p.ctx.currentTime, count);
    },
    death: (pan, voice) => {
      const p = panned(pan);
      if (p) playDeath(p.ctx, p.out, p.noise, p.ctx.currentTime, voice);
    },
    step: (pan, foot, kind) => {
      const p = panned(pan);
      if (!p) return;
      const play = kind === "grass" ? playGrassStep : playCarpetStep;
      play(p.ctx, p.out, p.noise, p.ctx.currentTime, foot);
    },
    hover: (on, pan) => {
      if (!ctx || !master) return;
      if (!hum) {
        const panner = ctx.createStereoPanner();
        panner.connect(master);
        hum = { gain: buildHum(ctx, panner), panner };
      }
      hum.panner.pan.setTargetAtTime(pan, ctx.currentTime, 0.05);
      hum.gain.gain.setTargetAtTime(on ? HOVER_HUM_LEVEL : 0, ctx.currentTime, on ? 0.08 : 0.15);
    },
  };
};
