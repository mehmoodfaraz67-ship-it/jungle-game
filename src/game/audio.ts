import { PowerUpType } from './types';

export class JungleAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;

  private soundEnabled = true;
  private musicEnabled = true;
  private isPlayingRun = false;
  private ambientStarted = false;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimerId: number | null = null;
  private birdTimerId: number | null = null;
  private stepCounter = 0;
  private coinPitchCombo = 0;
  private lastCoinTime = 0;

  public setPreferences(soundEnabled: boolean, musicEnabled: boolean): void {
    this.soundEnabled = soundEnabled;
    this.musicEnabled = musicEnabled;
    this.syncGains();
  }

  public unlockAndStartAmbient(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.createNoiseBuffer();
      this.syncGains();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.ambientStarted) {
      this.startAmbientLoop();
      this.startMusicLoop();
      this.ambientStarted = true;
    }
  }

  public setRunState(active: boolean): void {
    this.isPlayingRun = active;
    this.syncGains();
  }

  private syncGains(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(this.soundEnabled ? 0.65 : 0, now, 0.04);
    this.ambientGain.gain.setTargetAtTime(this.soundEnabled ? 0.28 : 0, now, 0.08);
    this.musicGain.gain.setTargetAtTime(
      this.soundEnabled && this.musicEnabled ? (this.isPlayingRun ? 0.34 : 0.18) : 0,
      now,
      0.12,
    );
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish warm jungle wind noise
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.5;
    }
    this.noiseBuffer = buffer;
  }

  private startAmbientLoop(): void {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer) return;

    // Gentle canopy breeze + distant river bed
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.7;

    src.connect(filter);
    filter.connect(this.ambientGain);
    src.start();

    // Periodic tropical birds & wildlife chirps
    const scheduleBird = () => {
      this.birdTimerId = window.setTimeout(() => {
        if (this.soundEnabled && this.ctx && this.ctx.state === 'running') {
          this.playBirdCall();
        }
        scheduleBird();
      }, 2400 + Math.random() * 4200);
    };
    scheduleBird();
  }

  private playBirdCall(): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 3);
    const baseFreq = 1600 + Math.random() * 1400;

    for (let i = 0; i < notes; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * (0.9 + Math.random() * 0.25), t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.25 + Math.random() * 0.2), t + 0.07);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(t);
      osc.stop(t + 0.095);
    }
  }

  private startMusicLoop(): void {
    // Upbeat adventure marimba + tribal percussion groove (125 BPM 16th/8th steps)
    const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const melodyPattern = [0, -1, 2, 3, 5, -1, 4, 2, 3, -1, 5, 6, 7, -1, 5, 3];
    const bassPattern = [130.81, 0, 130.81, 146.83, 164.81, 0, 196.0, 146.83];

    const stepMs = 175;
    this.musicTimerId = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.soundEnabled || !this.musicEnabled) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const step = this.stepCounter % melodyPattern.length;
      this.stepCounter++;

      // Tribal drum pulse on downbeats
      if (step % 4 === 0 || (this.isPlayingRun && step % 4 === 2)) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'triangle';
        kick.frequency.setValueAtTime(step % 4 === 0 ? 115 : 155, now);
        kick.frequency.exponentialRampToValueAtTime(48, now + 0.11);
        kGain.gain.setValueAtTime(step % 4 === 0 ? 0.24 : 0.13, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        kick.connect(kGain);
        kGain.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.13);
      }

      // Shaker off-beats during active run
      if (this.isPlayingRun && this.noiseBuffer && step % 2 === 1) {
        const shaker = this.ctx.createBufferSource();
        shaker.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 3400;
        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.045, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        shaker.connect(hp);
        hp.connect(sGain);
        sGain.connect(this.musicGain);
        shaker.start(now);
        shaker.stop(now + 0.05);
      }

      // Bass note
      const bassFreq = bassPattern[step % bassPattern.length];
      if (bassFreq > 0) {
        const bass = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(bassFreq, now);
        bGain.gain.setValueAtTime(0.14, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        bass.connect(bGain);
        bGain.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 0.23);
      }

      // Marimba lead note
      const noteIdx = melodyPattern[step];
      if (noteIdx >= 0) {
        const osc = this.ctx.createOscillator();
        const mGain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(pentatonic[noteIdx], now);
        mGain.gain.setValueAtTime(0.001, now);
        mGain.gain.linearRampToValueAtTime(0.13, now + 0.008);
        mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(mGain);
        mGain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.2);
      }
    }, stepMs);
  }

  public playUiClick(): void {
    this.unlockAndStartAmbient();
    if (!this.ctx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.045);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playFootstep(onWood = false): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = onWood ? 380 + Math.random() * 80 : 210 + Math.random() * 60;
    filter.Q.value = onWood ? 3.5 : 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(onWood ? 0.18 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.07);
  }

  public playLaneSwitch(): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.085);
  }

  public playJump(superJump = false): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(superJump ? 260 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(superJump ? 780 : 540, now + 0.17);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playSlide(): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(1350, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.25);
  }

  public playCoin(): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCoinTime < 0.45) {
      this.coinPitchCombo = Math.min(this.coinPitchCombo + 1, 8);
    } else {
      this.coinPitchCombo = 0;
    }
    this.lastCoinTime = now;

    const pitchScale = 1 + this.coinPitchCombo * 0.045;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77 * pitchScale, now);
    osc.frequency.setValueAtTime(1318.51 * pitchScale, now + 0.05);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playDiamond(): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.ctx.currentTime;
    const freqs = [1046.5, 1318.5, 1567.98, 2093.0];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.035;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playPowerUp(type: PowerUpType): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.ctx.currentTime;
    const base =
      type === 'shield'
        ? 392
        : type === 'magnet'
          ? 440
          : type === 'speed'
            ? 523.25
            : type === 'multiplier'
              ? 493.88
              : 587.33;
    [base, base * 1.25, base * 1.5, base * 2].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playShieldBreak(): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.26);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playCrash(): void {
    if (!this.ctx || !this.sfxGain || !this.soundEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.35);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 650;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.3, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.3);
    }
  }

  public dispose(): void {
    if (this.musicTimerId !== null) window.clearInterval(this.musicTimerId);
    if (this.birdTimerId !== null) window.clearTimeout(this.birdTimerId);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
    }
  }
}
