// English handbell synthesis.
//
// A tuned handbell is not a harmonic bar. The hum sits an octave under the
// named pitch, the prime carries the note, a minor-third partial gives the
// dark metal color, and a partial is deliberately placed just shy of the
// twelfth (the 3rd harmonic). Higher partials are slightly inharmonic and
// die first, which is the bright strike. The hum and prime ring on.
//
// Samples are rendered once into memory. Playback is a BufferSource so a
// tap sounds on the same turn as the touch. Damping is a fast gain ramp,
// the way a bell against the shoulder dies without a click.

import { BELLS } from "./bells.js";

const SAMPLE_RATE = 32000;

const PARTIALS = [
  { ratio: 0.5 * 1.0006, amp: 0.3, decay: 1.18, bright: 0.12 },
  { ratio: 1.0, amp: 0.62, decay: 0.9, bright: 0.42 },
  { ratio: 1.188, amp: 0.11, decay: 0.46, bright: 0.7 },
  { ratio: 1.496, amp: 0.055, decay: 0.36, bright: 0.8 },
  { ratio: 2.004, amp: 0.28, decay: 0.32, bright: 1.15 },
  { ratio: 2.991, amp: 0.16, decay: 0.22, bright: 1.25 },
  { ratio: 4.018, amp: 0.045, decay: 0.11, bright: 1.4 },
  { ratio: 5.43, amp: 0.02, decay: 0.06, bright: 1.5 },
];

function bellDuration(freq) {
  const t = (freq - 261.6) / (523.25 - 261.6);
  return 6.4 - t * 1.6;
}

function hashNoise(seed) {
  let s = seed % 2147483646;
  if (s < 1) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647 * 2 - 1;
  };
}

export function synthesizeBell(freq, sampleRate = SAMPLE_RATE) {
  const seconds = bellDuration(freq);
  const n = Math.floor(seconds * sampleRate);
  const data = new Float32Array(n);
  const twoPi = Math.PI * 2;
  const base = 6.6 - ((freq - 261.6) / (523.25 - 261.6)) * 2.3;

  for (let p = 0; p < PARTIALS.length; p++) {
    const partial = PARTIALS[p];
    const f = freq * partial.ratio;
    const tau = Math.max(0.18, base * partial.decay);
    const tauFast = Math.max(0.025, tau * 0.14);
    const attack = partial.ratio < 1.2 ? 0.006 : 0.0025;
    const amp = partial.amp;
    const bright = partial.bright;
    let phase = ((p * 1.7 + freq * 0.01) % 1) * twoPi;
    const inc = (twoPi * f) / sampleRate;
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      const att = 1 - Math.exp(-t / attack);
      const env = att * (Math.exp(-t / tau) + bright * Math.exp(-t / tauFast));
      data[i] += Math.sin(phase) * amp * env;
      phase += inc;
    }
  }

  const rnd = hashNoise(Math.floor(freq * 10) + 17);
  const strikeN = Math.floor(0.055 * sampleRate);
  let noise = 0;
  for (let i = 0; i < strikeN; i++) {
    const t = i / sampleRate;
    const white = rnd();
    noise = noise * 0.55 + white * 0.45;
    const chiff = Math.exp(-t / 0.011) * (1 - Math.exp(-t / 0.0012));
    data[i] += noise * 0.28 * chiff;
    data[i] += Math.sin(twoPi * freq * 7.15 * t) * 0.055 * Math.exp(-t / 0.009);
    data[i] += Math.sin(twoPi * (95 + freq * 0.12) * t) * 0.07 * Math.exp(-t / 0.007);
  }

  let peak = 0;
  const loudN = Math.min(n, Math.floor(0.4 * sampleRate));
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(data[i]);
    if (a > peak) peak = a;
  }
  for (let i = 0; i < loudN; i++) sumSq += data[i] * data[i];
  const rms = Math.sqrt(sumSq / Math.max(1, loudN));
  const gain = Math.min(peak > 0 ? 0.9 / peak : 1, rms > 0 ? 0.16 / rms : 1);
  const fade = Math.floor(0.18 * sampleRate);
  for (let i = 0; i < n; i++) {
    let g = gain;
    if (i > n - fade) g *= (n - 1 - i) / fade;
    data[i] *= g;
  }
  return { data, sampleRate, seconds };
}

function makeChapelImpulse(sampleRate) {
  const len = Math.floor(1.35 * sampleRate);
  const data = new Float32Array(len);
  const taps = [
    [0.013, 0.5],
    [0.021, 0.34],
    [0.034, 0.24],
    [0.048, 0.16],
    [0.071, 0.11],
    [0.097, 0.07],
  ];
  for (const [time, g] of taps) {
    const i = Math.floor(time * sampleRate);
    if (i < len) data[i] += g;
  }
  const rnd = hashNoise(99);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    lp = lp * 0.86 + rnd() * 0.14;
    data[i] += lp * Math.exp(-t / 0.42) * 0.28;
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(data[i]));
  if (peak > 0) {
    for (let i = 0; i < len; i++) data[i] = (data[i] / peak) * 0.75;
  }
  return { data, sampleRate };
}

function resampleLinear(data, fromRate, toRate) {
  if (fromRate === toRate) return data;
  const outLen = Math.max(1, Math.round((data.length * toRate) / fromRate));
  const out = new Float32Array(outLen);
  const scale = fromRate / toRate;
  for (let i = 0; i < outLen; i++) {
    const src = i * scale;
    const i0 = Math.floor(src);
    const i1 = Math.min(data.length - 1, i0 + 1);
    const frac = src - i0;
    out[i] = data[i0] * (1 - frac) + data[i1] * frac;
  }
  return out;
}

function makeClick(sampleRate, accent) {
  const n = Math.floor(0.045 * sampleRate);
  const data = new Float32Array(n);
  const twoPi = Math.PI * 2;
  const f = accent ? 980 : 720;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t / 0.012);
    data[i] =
      (Math.sin(twoPi * f * t) * 0.35 + Math.sin(twoPi * 180 * t) * 0.2) * env * (accent ? 0.9 : 0.55);
  }
  return { data, sampleRate };
}

export class BellChoir {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.clicks = null;
    this.voices = [];
    this.unlocked = false;
    this.pcm = null;
    this.ready = false;
  }

  // Heavy math, no AudioContext yet, so it can run before the first tap.
  precompute() {
    if (this.pcm) return;
    const pcm = new Map();
    for (const bell of BELLS) pcm.set(bell.id, synthesizeBell(bell.freq));
    this.pcm = pcm;
    this.clickPcm = {
      accent: makeClick(SAMPLE_RATE, true),
      soft: makeClick(SAMPLE_RATE, false),
    };
    this.irPcm = makeChapelImpulse(SAMPLE_RATE);
    this.ready = true;
  }

  // Call from the touch handler, before any slow work. iOS only
  // resumes audio that was started in the gesture itself.
  poke() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC({ latencyHint: "interactive" });
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  ensureContext() {
    const ctx = this.ctx || this.poke();
    if (!ctx) throw new Error("Web Audio is not available in this browser.");
    if (this.graphReady) return ctx;

    this.dry = ctx.createGain();
    this.dry.gain.value = 0.92;
    this.send = ctx.createGain();
    this.send.gain.value = 0.3;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 2.2;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;

    this.dry.connect(comp);
    comp.connect(ctx.destination);

    if (this.irPcm) {
      const irData = resampleLinear(this.irPcm.data, this.irPcm.sampleRate, ctx.sampleRate);
      const ir = ctx.createBuffer(1, irData.length, ctx.sampleRate);
      ir.getChannelData(0).set(irData);
      this.convolver = ctx.createConvolver();
      this.convolver.buffer = ir;
      this.send.connect(this.convolver);
      const wet = ctx.createGain();
      wet.gain.value = 0.9;
      this.convolver.connect(wet);
      wet.connect(ctx.destination);
    }

    this.master = comp;

    for (const bell of BELLS) {
      const sample = this.pcm.get(bell.id);
      const buffer = ctx.createBuffer(1, sample.data.length, sample.sampleRate);
      buffer.getChannelData(0).set(sample.data);
      this.buffers.set(bell.id, buffer);
    }
    this.clicks = {
      accent: this._bufferFrom(this.clickPcm.accent),
      soft: this._bufferFrom(this.clickPcm.soft),
    };

    const indexOf = Object.fromEntries(BELLS.map((b, i) => [b.id, i]));
    this.panOf = (id) => (indexOf[id] / (BELLS.length - 1)) * 0.46 - 0.23;
    this.graphReady = true;
    return ctx;
  }

  _bufferFrom(sample) {
    const buffer = this.ctx.createBuffer(1, sample.data.length, sample.sampleRate);
    buffer.getChannelData(0).set(sample.data);
    return buffer;
  }

  async unlock() {
    this.poke();
    this.precompute();
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        /* the tap itself often resumes it */
      }
    }
    if (!this.unlocked) {
      const silent = ctx.createBuffer(1, 8, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start();
      this.unlocked = true;
    }
    return ctx;
  }

  strike(pitch, when = 0, dampAt = 0) {
    if (!this.graphReady) {
      this.precompute();
      try {
        this.ensureContext();
      } catch {
        return null;
      }
    }
    if (!this.ctx || !this.buffers.has(pitch)) return null;
    const ctx = this.ctx;
    const start = Math.max(ctx.currentTime, when || ctx.currentTime);
    this._replacePitch(pitch, start);

    const src = ctx.createBufferSource();
    src.buffer = this.buffers.get(pitch);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1, start);

    let node = gain;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = this.panOf(pitch);
      gain.connect(pan);
      node = pan;
    }
    node.connect(this.dry);
    node.connect(this.send);

    src.connect(gain);
    src.start(start);

    const voice = { pitch, src, gain, start, stopped: false };
    if (dampAt && dampAt > start) this._rampOut(voice, dampAt, 0.16);
    src.onended = () => {
      voice.stopped = true;
    };
    this.voices.push(voice);
    this._prune();
    return voice;
  }

  // Schedule a count-in tick. Returns the source so a pause can cancel it.
  click(when, accent) {
    if (!this.ctx || !this.clicks) return null;
    const ctx = this.ctx;
    const start = Math.max(ctx.currentTime, when);
    const src = ctx.createBufferSource();
    src.buffer = accent ? this.clicks.accent : this.clicks.soft;
    const gain = ctx.createGain();
    gain.gain.value = 0.55;
    src.connect(gain);
    gain.connect(this.dry);
    src.start(start);
    const voice = { pitch: null, src, gain, start, stopped: false, click: true };
    src.onended = () => {
      voice.stopped = true;
    };
    this.voices.push(voice);
    return voice;
  }

  dampVoice(voice, when = 0) {
    if (!voice || voice.stopped || !this.ctx) return;
    const t = Math.max(this.ctx.currentTime, when || this.ctx.currentTime);
    this._rampOut(voice, t, 0.15);
  }

  dampPitch(pitch) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const voice of this.voices) {
      if (voice.pitch === pitch && !voice.stopped) this._rampOut(voice, t, 0.14);
    }
  }

  dampAll() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const voice of this.voices) {
      if (!voice.stopped) this._rampOut(voice, t, voice.click ? 0.03 : 0.16);
    }
  }

  _rampOut(voice, time, seconds) {
    const gain = voice.gain.gain;
    try {
      gain.cancelScheduledValues(time);
      const now = this.ctx.currentTime;
      const current = time <= now + 0.001 ? Math.max(gain.value, 0.001) : 1;
      gain.setValueAtTime(current, time);
      gain.exponentialRampToValueAtTime(0.001, time + seconds);
      voice.src.stop(time + seconds + 0.03);
    } catch {
      /* already stopped */
    }
  }

  _replacePitch(pitch, time) {
    for (const voice of this.voices) {
      if (voice.pitch === pitch && !voice.stopped) this._rampOut(voice, time, 0.045);
    }
  }

  _prune() {
    this.voices = this.voices.filter((v) => !v.stopped);
  }
}
