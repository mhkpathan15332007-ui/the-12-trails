import { GameSettings } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmInterval: number | null = null;
  private bgmStep = 0;
  private settings: GameSettings = {
    theme: 'dark',
    musicEnabled: true,
    musicVolume: 0.45,
    sfxEnabled: true,
    sfxVolume: 0.65,
    language: 'en',
  };
  private isPlayingMusic = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    if (!this.settings.musicEnabled) {
      this.stopMusic();
    }
  }

  public unlockAudio(): void {
    this.ensureContext();
    if (this.settings.musicEnabled && !this.isPlayingMusic) {
      this.startMusic();
    }
  }

  public startMusic(): void {
    if (!this.settings.musicEnabled || this.isPlayingMusic) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isPlayingMusic = true;
    // Dorian/pentatonic adventure motif (D minor / F major gentle arpeggio)
    const melody = [
      293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63,
      293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 392.0, 440.0,
    ];
    const bass = [146.83, 146.83, 174.61, 174.61, 130.81, 130.81, 164.81, 146.83];

    this.bgmInterval = window.setInterval(() => {
      if (!this.settings.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const vol = this.settings.musicVolume * 0.12;
      if (vol <= 0.001) return;

      const now = this.ctx.currentTime;
      const noteFreq = melody[this.bgmStep % melody.length];
      this.playToneAt(noteFreq, now, 0.36, 'triangle', vol);

      if (this.bgmStep % 2 === 0) {
        const bassFreq = bass[(this.bgmStep / 2) % bass.length];
        this.playToneAt(bassFreq, now, 0.65, 'sine', vol * 0.8);
      }

      this.bgmStep = (this.bgmStep + 1) % melody.length;
    }, 420);
  }

  public stopMusic(): void {
    if (this.bgmInterval !== null) {
      window.clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    this.isPlayingMusic = false;
  }

  private playToneAt(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playSfx(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volumeScale = 0.22
  ): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.settings.sfxVolume * volumeScale;
    if (vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(Math.max(0.0001, vol), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playSfx(520, 680, 0.06, 'sine', 0.14);
  }

  public playJump(): void {
    this.playSfx(240, 520, 0.14, 'triangle', 0.24);
  }

  public playLand(): void {
    this.playSfx(140, 75, 0.07, 'sine', 0.14);
  }

  public playCoin(): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.settings.sfxVolume * 0.2;
    const now = ctx.currentTime;
    this.playToneAt(987.77, now, 0.09, 'sine', vol);
    this.playToneAt(1318.51, now + 0.06, 0.16, 'sine', vol);
  }

  public playCheckpoint(): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.settings.sfxVolume * 0.22;
    const now = ctx.currentTime;
    this.playToneAt(523.25, now, 0.12, 'triangle', vol);
    this.playToneAt(659.25, now + 0.09, 0.14, 'triangle', vol);
    this.playToneAt(783.99, now + 0.18, 0.22, 'triangle', vol);
  }

  public playKeyPickup(): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.settings.sfxVolume * 0.22;
    const now = ctx.currentTime;
    this.playToneAt(659.25, now, 0.1, 'sine', vol);
    this.playToneAt(880.0, now + 0.08, 0.14, 'sine', vol);
    this.playToneAt(1174.66, now + 0.16, 0.22, 'sine', vol);
  }

  public playSwitch(): void {
    this.playSfx(360, 720, 0.12, 'square', 0.12);
  }

  public playDamage(): void {
    this.playSfx(220, 75, 0.25, 'sawtooth', 0.22);
  }

  public playShieldBlock(): void {
    this.playSfx(440, 880, 0.2, 'triangle', 0.24);
  }

  public playPurchase(): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.settings.sfxVolume * 0.2;
    const now = ctx.currentTime;
    this.playToneAt(587.33, now, 0.09, 'triangle', vol);
    this.playToneAt(880.0, now + 0.08, 0.2, 'triangle', vol);
  }

  public playVictory(): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.settings.sfxVolume * 0.24;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playToneAt(freq, now + idx * 0.11, 0.28, 'triangle', vol);
    });
  }

  public playGameOver(): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = this.settings.sfxVolume * 0.22;
    const now = ctx.currentTime;
    [392.0, 349.23, 311.13, 261.63].forEach((freq, idx) => {
      this.playToneAt(freq, now + idx * 0.14, 0.3, 'sawtooth', vol * 0.6);
    });
  }
}

export const soundEngine = new SoundEngine();
