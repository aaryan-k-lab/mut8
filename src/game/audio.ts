/** Procedural WebAudio sound design: no audio assets needed. */

export type Sfx =
  | 'bite' | 'hit' | 'crit' | 'hurt' | 'absorb' | 'engulf' | 'mutate' | 'dash' | 'death'
  | 'pulse' | 'acid' | 'ink' | 'injury' | 'levelup' | 'click' | 'hover' | 'kill' | 'synergy'
  | 'vent' | 'boss' | 'epoch' | 'spit';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private ambNodes: AudioNode[] = [];
  private ambFilter: BiquadFilterNode | null = null;
  volume = 0.7;
  music = 0.5;
  private lastPlay: Partial<Record<Sfx, number>> = {};

  private ensure(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
    } catch {
      return null;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    this.ambBus = ctx.createGain();
    this.ambBus.gain.value = this.music * 0.5;
    this.ambBus.connect(this.master);
    const len = ctx.sampleRate * 1.5;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  unlock() {
    this.ensure();
  }

  setVolume(v: number, music: number) {
    this.volume = v;
    this.music = music;
    if (this.master) this.master.gain.value = v;
    if (this.ambBus) this.ambBus.gain.value = music * 0.5;
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number, delay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfxBus!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass', slideTo?: number, delay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  play(name: Sfx, intensity = 1) {
    if (this.volume <= 0) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const minGap = name === 'hit' || name === 'absorb' || name === 'hover' ? 0.04 : 0.02;
    if ((this.lastPlay[name] ?? -1) > now - minGap) return;
    this.lastPlay[name] = now;
    const v = Math.min(1.2, intensity);
    const r = 0.92 + Math.random() * 0.16;
    switch (name) {
      case 'bite':
        this.noise(0.09, 1800 * r, 2, 0.35 * v, 'bandpass', 600);
        this.tone(220 * r, 0.08, 'square', 0.05 * v, 90);
        break;
      case 'hit':
        this.tone(160 * r, 0.12, 'triangle', 0.3 * v, 60);
        this.noise(0.08, 900, 1, 0.25 * v, 'lowpass');
        break;
      case 'crit':
        this.tone(520 * r, 0.16, 'sawtooth', 0.12 * v, 140);
        this.tone(1040 * r, 0.1, 'square', 0.06 * v, 400);
        this.noise(0.14, 3000, 1.5, 0.25 * v, 'bandpass', 500);
        break;
      case 'hurt':
        this.tone(320 * r, 0.22, 'sawtooth', 0.16 * v, 90);
        this.noise(0.18, 600, 0.8, 0.3 * v, 'lowpass', 200);
        break;
      case 'absorb':
        this.tone(440 * r, 0.12, 'sine', 0.1 * v, 900 * r);
        break;
      case 'engulf':
        this.tone(200 * r, 0.18, 'sine', 0.25 * v, 600);
        this.noise(0.12, 500, 3, 0.15, 'bandpass', 1400);
        break;
      case 'kill':
        this.tone(300 * r, 0.25, 'triangle', 0.18 * v, 70);
        this.noise(0.25, 1200, 0.7, 0.2, 'lowpass', 150);
        break;
      case 'mutate':
        [261, 329, 392, 523, 659].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.12, f * 1.01, i * 0.06));
        this.noise(0.9, 400, 2, 0.12, 'bandpass', 4000);
        break;
      case 'synergy':
        [392, 494, 587, 784, 988, 1175].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.1, f, i * 0.07));
        break;
      case 'levelup':
        [330, 440, 554].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.12, f * 1.5, i * 0.05));
        break;
      case 'dash':
        this.noise(0.22, 600, 1.2, 0.3 * v, 'bandpass', 2600);
        break;
      case 'death':
        this.tone(220, 1.4, 'sawtooth', 0.2, 30);
        this.tone(110, 1.6, 'sine', 0.3, 25);
        this.noise(1.2, 800, 0.5, 0.3, 'lowpass', 60);
        break;
      case 'pulse':
        this.tone(880, 0.6, 'sine', 0.2, 220);
        this.tone(1320, 0.4, 'sine', 0.08, 440);
        break;
      case 'acid':
      case 'spit':
        this.noise(0.18, 2200 * r, 3, 0.2 * v, 'bandpass', 700);
        this.tone(600 * r, 0.12, 'square', 0.04 * v, 200);
        break;
      case 'ink':
        this.noise(0.5, 300, 0.6, 0.35, 'lowpass', 80);
        break;
      case 'injury':
        this.tone(140, 0.5, 'sawtooth', 0.25, 40);
        this.noise(0.4, 2400, 0.8, 0.35, 'highpass', 300);
        this.tone(90, 0.6, 'square', 0.12, 30, 0.05);
        break;
      case 'click':
        this.tone(900, 0.05, 'sine', 0.1, 1300);
        break;
      case 'hover':
        this.tone(1400, 0.03, 'sine', 0.035, 1600);
        break;
      case 'vent':
        this.noise(0.9, 200, 0.5, 0.25 * v, 'lowpass', 1200);
        break;
      case 'boss':
        this.tone(55, 2.2, 'sawtooth', 0.25, 40);
        this.tone(82, 2.2, 'sawtooth', 0.15, 60);
        this.noise(2, 120, 0.5, 0.3, 'lowpass', 400);
        break;
      case 'epoch':
        [196, 247, 294, 392].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.08, f, i * 0.12));
        break;
    }
  }

  startAmbient(mood: 'menu' | 'game') {
    const ctx = this.ensure();
    if (!ctx || this.ambNodes.length) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mood === 'menu' ? 700 : 500;
    filter.Q.value = 3;
    filter.connect(this.ambBus!);
    this.ambFilter = filter;
    const base = [55, 82.4, 110, 164.8];
    for (const [i, f] of base.entries()) {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 14;
      const g = ctx.createGain();
      g.gain.value = 0.07 / (i + 1);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + Math.random() * 0.1;
      const lg = ctx.createGain();
      lg.gain.value = 0.03 / (i + 1);
      lfo.connect(lg).connect(g.gain);
      o.connect(g).connect(filter);
      o.start();
      lfo.start();
      this.ambNodes.push(o, lfo, g);
    }
    // Bubbling water bed
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 380;
    nf.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.value = 0.05;
    src.connect(nf).connect(ng).connect(this.ambBus!);
    src.start();
    this.ambNodes.push(src);
  }

  setAmbientTension(t: number) {
    if (this.ambFilter && this.ctx) this.ambFilter.frequency.setTargetAtTime(400 + t * 900, this.ctx.currentTime, 0.8);
  }

  stopAmbient() {
    for (const n of this.ambNodes) {
      try {
        if (n instanceof AudioScheduledSourceNode) n.stop();
        n.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.ambNodes = [];
    this.ambFilter = null;
  }
}

export const audio = new AudioEngine();
