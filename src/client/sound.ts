// Sounds are made in the browser with Web Audio, so there are no sound files to load.

const MUTE_KEY = "boom-bye:muted";
const VOLUME = 0.6;

export interface Sound {
  unlock: () => void;
  isMuted: () => boolean;
  setMuted: (muted: boolean) => void;
  // pan runs from -1 (left) to 1 (right).
  bombPlaced: (pan: number) => void;
  // count is how many bombs went off together in a chain.
  explosion: (pan: number, count: number) => void;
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

// Browsers only allow sound after a click or key press, so `unlock` must be called from one.
export const createSound = (): Sound => {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let muted = localStorage.getItem(MUTE_KEY) === "1";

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
    explosion: (pan, count) => {
      const p = panned(pan);
      if (p) playExplosion(p.ctx, p.out, p.noise, p.ctx.currentTime, count);
    },
  };
};
