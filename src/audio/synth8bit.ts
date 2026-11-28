// Procedural 8-bit Web Audio API synthesizer — zero external assets required

class Synth8Bit {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delay = 0,
    slideToFreq?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume = 0.06, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  step() {
    this.playTone(150, 0.055, 'triangle', 0.05, 0, 95);
  }

  bump() {
    this.playTone(110, 0.09, 'sawtooth', 0.06, 0, 65);
  }

  runeClick() {
    this.playTone(620, 0.045, 'square', 0.05, 0, 780);
  }

  beamScan() {
    this.playTone(330, 0.14, 'sine', 0.06, 0, 880);
    this.playTone(660, 0.12, 'triangle', 0.04, 0.06, 1180);
  }

  glitch() {
    this.playNoise(0.14, 0.08, 0);
    this.playTone(210, 0.08, 'sawtooth', 0.07, 0, 120);
    this.playTone(145, 0.11, 'square', 0.07, 0.07, 82);
  }

  firewallOk() {
    this.playTone(523.25, 0.09, 'square', 0.06, 0);
    this.playTone(659.25, 0.09, 'square', 0.06, 0.08);
    this.playTone(1046.5, 0.16, 'triangle', 0.08, 0.16);
  }

  firewallFail() {
    this.playTone(240, 0.11, 'sawtooth', 0.07, 0);
    this.playTone(185, 0.16, 'sawtooth', 0.07, 0.1);
  }

  compileWave() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.12, 'square', 0.055, idx * 0.055);
    });
  }

  boulderSmash() {
    this.playNoise(0.28, 0.11, 0);
    this.playTone(130, 0.22, 'sawtooth', 0.09, 0, 42);
    this.playTone(523.25, 0.1, 'square', 0.05, 0.16);
    this.playTone(783.99, 0.15, 'square', 0.06, 0.24);
  }

  arrowShot() {
    this.playTone(760, 0.08, 'triangle', 0.07, 0, 220);
    this.playNoise(0.08, 0.06, 0.05);
    this.playTone(300, 0.09, 'square', 0.05, 0.11, 140);
  }

  chestOpen() {
    this.playTone(587.33, 0.08, 'square', 0.06, 0);
    this.playTone(783.99, 0.08, 'square', 0.06, 0.08);
    this.playTone(987.77, 0.08, 'square', 0.06, 0.16);
    this.playTone(1174.66, 0.22, 'triangle', 0.08, 0.24);
  }

  achievement() {
    this.playTone(659.25, 0.08, 'square', 0.06, 0);
    this.playTone(783.99, 0.08, 'square', 0.06, 0.09);
    this.playTone(1046.5, 0.09, 'square', 0.06, 0.18);
    this.playTone(1318.51, 0.25, 'square', 0.07, 0.27);
  }

  victoryFanfare() {
    const melody = [
      { f: 523.25, d: 0.11, t: 0 },
      { f: 659.25, d: 0.11, t: 0.11 },
      { f: 783.99, d: 0.11, t: 0.22 },
      { f: 1046.5, d: 0.22, t: 0.34 },
      { f: 783.99, d: 0.11, t: 0.56 },
      { f: 1046.5, d: 0.36, t: 0.68 },
    ];
    melody.forEach((n) => {
      this.playTone(n.f, n.d, 'square', 0.065, n.t);
      this.playTone(n.f * 0.5, n.d, 'triangle', 0.05, n.t);
    });
  }
}

export const synth8bit = new Synth8Bit();
