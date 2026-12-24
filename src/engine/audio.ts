import { ARENA_HALF_W } from './types';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
const DORIAN_BASS = [65.41, 65.41, 77.78, 65.41, 87.31, 77.78, 98.0, 73.42];
const DORIAN_ARP = [261.63, 311.13, 392.0, 440.0, 523.25, 392.0, 349.23, 293.66];
const STEP_SECONDS_112BPM = 60 / 112 / 4; // 16th note at 112 BPM (~0.1339s)

export type MusicIntensity = 'calm' | 'combat' | 'intense';

function panFromX(worldX = 0): number {
  return Math.max(-0.85, Math.min(0.85, worldX / ARENA_HALF_W));
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private delaySendGain: GainNode | null = null;
  private brushGain: GainNode | null = null;
  private brushFilter: BiquadFilterNode | null = null;
  private brushPanner: StereoPannerNode | null = null;
  private ambientGain: GainNode | null = null;

  private muted = false;
  private sfxEnabled = true;
  private musicEnabled = true;
  private unlocked = false;
  private ambientActive = false;
  private musicIntensity: MusicIntensity = 'calm';
  private musicStep = 0;
  private musicAccum = 0;
  private combatMix = 0;
  private intenseMix = 0;
  private shimmerBuffer: AudioBuffer | null = null;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 1.0 : 0, this.ctx.currentTime, 0.04);
    }
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.85 : 0, this.ctx.currentTime, 0.08);
    }
  }

  getMusicState(): MusicIntensity {
    return this.musicIntensity;
  }

  getMusicStep(): number {
    return this.musicStep;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      // Master bus: Compressor -> MasterGain -> Destination
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 1.0 : 0;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.85 : 0;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.compressor);
      this.musicGain.connect(this.compressor);

      // Subtle procedural cross-fed stereo delay space (zero external IR fetches)
      this.delaySendGain = this.ctx.createGain();
      this.delaySendGain.gain.value = 0.14;
      const delayL = this.ctx.createDelay(0.4);
      const delayR = this.ctx.createDelay(0.4);
      delayL.delayTime.value = 0.11;
      delayR.delayTime.value = 0.165;
      const fbL = this.ctx.createGain();
      const fbR = this.ctx.createGain();
      fbL.gain.value = 0.24;
      fbR.gain.value = 0.22;
      const panL = this.ctx.createStereoPanner();
      const panR = this.ctx.createStereoPanner();
      panL.pan.value = -0.65;
      panR.pan.value = 0.65;

      this.delaySendGain.connect(delayL);
      this.delaySendGain.connect(delayR);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(this.compressor);
      panR.connect(this.compressor);

      this.initBrushNoise();
      this.initAmbientBed();
      this.initShimmerBuffer();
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
    if (!this.ctx || !this.sfxGain) return;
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

    this.brushPanner = this.ctx.createStereoPanner();
    this.brushPanner.pan.value = 0;

    noise.connect(this.brushFilter);
    this.brushFilter.connect(this.brushGain);
    this.brushGain.connect(this.brushPanner);
    this.brushPanner.connect(this.sfxGain);
    noise.start();
  }

  private initAmbientBed(): void {
    if (!this.ctx || !this.musicGain) return;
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
    this.ambientGain.connect(this.musicGain);

    osc1.start();
    osc2.start();
    lfo.start();
  }

  private initShimmerBuffer(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    this.shimmerBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.shimmerBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
  }

  /**
   * Adaptive 112 BPM C-Dorian procedural synth sequencer.
   * Escalates seamlessly: calm pad -> combat bass pulse -> intense arpeggio + shimmer.
   */
  stepMusic(dt: number, targetIntensity: MusicIntensity): void {
    this.musicIntensity = targetIntensity;
    const rate = Math.min(1, dt * 2.4);
    const targetCombat = targetIntensity === 'calm' ? 0 : 1;
    const targetIntense = targetIntensity === 'intense' ? 1 : 0;
    this.combatMix += (targetCombat - this.combatMix) * rate;
    this.intenseMix += (targetIntense - this.intenseMix) * rate;

    this.musicAccum += dt;
    while (this.musicAccum >= STEP_SECONDS_112BPM) {
      this.musicAccum -= STEP_SECONDS_112BPM;
      this.triggerMusicStep(this.musicStep);
      this.musicStep = (this.musicStep + 1) % 16;
    }
  }

  private triggerMusicStep(step: number): void {
    if (!this.ctx || !this.musicGain || !this.unlocked || this.muted || !this.musicEnabled) return;
    const now = this.ctx.currentTime;

    // Calm warm pad swell on beat 1 of bar
    if (step === 0) {
      [130.81, 196.0, 293.66].forEach((freq) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        flt.type = 'lowpass';
        flt.frequency.value = 420 + this.intenseMix * 520;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.032, now + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.05);
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 2.1);
      });
    }

    // Muted syncopated bass pulse during active combat (8th notes)
    if (this.combatMix > 0.05 && step % 2 === 0) {
      const bassIdx = (step / 2) % DORIAN_BASS.length;
      const accent = step % 4 === 0 ? 1.0 : 0.65;
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = DORIAN_BASS[bassIdx];
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(260 + this.intenseMix * 280, now);
      flt.frequency.exponentialRampToValueAtTime(110, now + 0.19);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.068 * accent * this.combatMix, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    // Shimmering 16th-note crystalline arpeggio + high shimmer ticks at 4x+ combo or Boss
    if (this.intenseMix > 0.05) {
      const arpFreq = DORIAN_ARP[step % DORIAN_ARP.length] * (step >= 8 ? 2 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();
      osc.type = 'sine';
      osc.frequency.value = arpFreq;
      pan.pan.value = Math.sin(step * 0.9) * 0.5;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.036 * this.intenseMix, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g);
      g.connect(pan);
      pan.connect(this.musicGain);
      if (this.delaySendGain) pan.connect(this.delaySendGain);
      osc.start(now);
      osc.stop(now + 0.18);

      if (this.shimmerBuffer && step % 2 === 1) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.shimmerBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 5400;
        const gHat = this.ctx.createGain();
        gHat.gain.value = 0.022 * this.intenseMix;
        src.connect(hp);
        hp.connect(gHat);
        gHat.connect(this.musicGain);
        src.start(now);
      }
    }
  }

  updateBrushWhoosh(speed: number, worldX = 0): void {
    if (
      !this.ctx ||
      !this.brushGain ||
      !this.brushFilter ||
      !this.unlocked ||
      this.muted ||
      !this.sfxEnabled
    ) {
      return;
    }
    const norm = Math.max(0, Math.min(1, speed / 26));
    const now = this.ctx.currentTime;
    this.brushGain.gain.setTargetAtTime(norm * 0.14, now, 0.05);
    this.brushFilter.frequency.setTargetAtTime(380 + norm * 1600, now, 0.06);
    if (this.brushPanner) {
      this.brushPanner.pan.setTargetAtTime(panFromX(worldX), now, 0.05);
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    gainPeak: number,
    delay = 0,
    slideTo?: number,
    worldX = 0,
    sendSpace = false
  ): void {
    if (!this.ctx || !this.sfxGain || !this.unlocked || this.muted || !this.sfxEnabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = panFromX(worldX);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(this.sfxGain);
    if (sendSpace && this.delaySendGain) {
      panner.connect(this.delaySendGain);
    }
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playDeflect(bends: number, worldX = 0): void {
    if (bends <= 1) {
      this.playTone(PENTATONIC[0], 'sine', 0.24, 0.18, 0, undefined, worldX, true);
      this.playTone(PENTATONIC[2], 'triangle', 0.18, 0.08, 0.02, undefined, worldX);
    } else if (bends === 2) {
      this.playTone(PENTATONIC[3], 'sine', 0.3, 0.2, 0, undefined, worldX, true);
      this.playTone(PENTATONIC[6], 'triangle', 0.26, 0.12, 0.03, undefined, worldX, true);
    } else {
      const chord = [1046.5, 1318.51, 1567.98, 1975.53];
      chord.forEach((f, idx) => {
        this.playTone(
          f,
          idx % 2 === 0 ? 'sine' : 'triangle',
          0.48,
          0.14,
          idx * 0.02,
          undefined,
          worldX,
          true
        );
      });
    }
  }

  playVortexSpawn(worldX = 0): void {
    this.playTone(120, 'sine', 0.42, 0.24, 0, 520, worldX, true);
    this.playTone(240, 'triangle', 0.36, 0.12, 0.04, 740, worldX, true);
  }

  playPulse(): void {
    this.playTone(95, 'sine', 0.28, 0.26, 0, 290, 0, true);
    this.playTone(440, 'triangle', 0.18, 0.1, 0, 140, 0);
  }

  playRailgunCharge(worldX = 0): void {
    this.playTone(220, 'sawtooth', 0.85, 0.075, 0, 1180, worldX, true);
    this.playTone(440, 'sine', 0.72, 0.06, 0.08, 1560, worldX);
  }

  playArmorShatter(worldX = 0): void {
    this.playTone(150, 'sawtooth', 0.32, 0.18, 0, 46, worldX, true);
    this.playTone(920, 'triangle', 0.22, 0.12, 0.01, 310, worldX, true);
    this.playTone(1480, 'sine', 0.18, 0.09, 0.03, 620, worldX, true);
  }

  playEnemyHit(killed: boolean, whiteHot: boolean, worldX = 0): void {
    if (killed) {
      this.playTone(whiteHot ? 260 : 180, 'sawtooth', 0.2, 0.14, 0, 55, worldX, true);
      this.playTone(whiteHot ? 1568 : 784, 'sine', 0.26, 0.12, 0.015, undefined, worldX, true);
    } else {
      this.playTone(320, 'triangle', 0.09, 0.1, 0, 190, worldX);
    }
  }

  playShieldBlock(worldX = 0): void {
    this.playTone(190, 'square', 0.12, 0.08, 0, 110, worldX);
  }

  playBossPhase(worldX = 0): void {
    this.playTone(75, 'sawtooth', 0.55, 0.22, 0, 42, worldX, true);
    this.playTone(523.25, 'sine', 0.35, 0.14, 0.06, undefined, worldX, true);
    this.playTone(783.99, 'sine', 0.45, 0.14, 0.16, undefined, worldX, true);
  }

  playBossShatter(worldX = 0): void {
    this.playTone(65, 'sawtooth', 0.85, 0.3, 0, 32, worldX, true);
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.52, 0.14, i * 0.055, undefined, worldX, true);
    });
  }

  playPlayerHit(): void {
    this.playTone(135, 'sawtooth', 0.32, 0.25, 0, 48);
    this.playTone(88, 'sine', 0.36, 0.28, 0, 38);
  }

  playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 'sine', 0.42, 0.16, i * 0.09, undefined, 0, true);
    });
  }

  playGameOver(): void {
    [392.0, 329.63, 261.63].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.36, 0.15, i * 0.14, undefined, 0, true);
    });
  }

  playUiHover(): void {
    this.playTone(740, 'sine', 0.045, 0.035, 0, 880);
  }

  playUiClick(): void {
    this.playTone(520, 'triangle', 0.07, 0.065, 0, 680);
  }
}
