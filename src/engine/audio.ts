const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private brushGain: GainNode | null = null;
  private brushFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private ambientActive = false;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.initBrushNoise();
      this.initAmbientBed();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
  }

  setAmbientEnabled(enabled: boolean): void {
    this.ambientActive = enabled;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(enabled ? 0.045 : 0, this.ctx.currentTime, 0.35);
    }
  }

  private initBrushNoise(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.brushFilter = this.ctx.createBiquadFilter();
    this.brushFilter.type = 'bandpass';
    this.brushFilter.frequency.value = 600;
    this.brushFilter.Q.value = 1.8;

    this.brushGain = this.ctx.createGain();
    this.brushGain.gain.value = 0;

    noise.connect(this.brushFilter);
    this.brushFilter.connect(this.brushGain);
    this.brushGain.connect(this.masterGain);
    noise.start();
  }

  private initAmbientBed(): void {
    if (!this.ctx || !this.masterGain) return;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = this.ambientActive ? 0.045 : 0;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 65.41; // C2

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 98.0; // G2

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.22;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);

    osc1.start();
    osc2.start();
    lfo.start();
  }

  updateBrushWhoosh(speed: number): void {
    if (!this.ctx || !this.brushGain || !this.brushFilter || !this.unlocked || this.muted) return;
    const norm = Math.max(0, Math.min(1, speed / 26));
    const now = this.ctx.currentTime;
    this.brushGain.gain.setTargetAtTime(norm * 0.14, now, 0.05);
    this.brushFilter.frequency.setTargetAtTime(380 + norm * 1600, now, 0.06);
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    gainPeak: number,
    delay = 0,
    slideTo?: number
  ): void {
    if (!this.ctx || !this.masterGain || !this.unlocked || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playDeflect(bends: number): void {
    if (bends <= 1) {
      this.playTone(PENTATONIC[0], 'sine', 0.24, 0.18);
      this.playTone(PENTATONIC[2], 'triangle', 0.18, 0.08, 0.02);
    } else if (bends === 2) {
      this.playTone(PENTATONIC[3], 'sine', 0.3, 0.2);
      this.playTone(PENTATONIC[6], 'triangle', 0.26, 0.12, 0.03);
    } else {
      // White-Hot harmonic shimmer chord: C6 + E6 + G6 + B6
      const chord = [1046.5, 1318.51, 1567.98, 1975.53];
      chord.forEach((f, idx) => {
        this.playTone(f, idx % 2 === 0 ? 'sine' : 'triangle', 0.48, 0.14, idx * 0.02);
      });
    }
  }

  playVortexSpawn(): void {
    this.playTone(120, 'sine', 0.42, 0.24, 0, 520);
    this.playTone(240, 'triangle', 0.36, 0.12, 0.04, 740);
  }

  playPulse(): void {
    this.playTone(95, 'sine', 0.28, 0.26, 0, 290);
    this.playTone(440, 'triangle', 0.18, 0.1, 0, 140);
  }

  playEnemyHit(killed: boolean, whiteHot: boolean): void {
    if (killed) {
      this.playTone(whiteHot ? 260 : 180, 'sawtooth', 0.2, 0.14, 0, 55);
      this.playTone(whiteHot ? 1568 : 784, 'sine', 0.26, 0.12, 0.015);
    } else {
      this.playTone(320, 'triangle', 0.09, 0.1, 0, 190);
    }
  }

  playShieldBlock(): void {
    this.playTone(190, 'square', 0.12, 0.08, 0, 110);
  }

  playBossPhase(): void {
    this.playTone(75, 'sawtooth', 0.55, 0.22, 0, 42);
    this.playTone(523.25, 'sine', 0.35, 0.14, 0.06);
    this.playTone(783.99, 'sine', 0.45, 0.14, 0.16);
  }

  playBossShatter(): void {
    this.playTone(65, 'sawtooth', 0.85, 0.3, 0, 32);
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.52, 0.14, i * 0.055);
    });
  }

  playPlayerHit(): void {
    this.playTone(135, 'sawtooth', 0.32, 0.25, 0, 48);
    this.playTone(88, 'sine', 0.36, 0.28, 0, 38);
  }

  playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 'sine', 0.42, 0.16, i * 0.09);
    });
  }

  playGameOver(): void {
    [392.0, 329.63, 261.63].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.36, 0.15, i * 0.14);
    });
  }
}
