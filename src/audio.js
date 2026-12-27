// Zero-Asset Procedural WebAudio Synth Soundtrack & Arcade SFX Engine.

export class ArcadeAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.stepAccum = 0;
    this.stepIndex = 0;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.22, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  tone(freqStart, freqEnd, duration, type = 'sawtooth', gainPeak = 0.22) {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  playBoltSfx() {
    this.tone(760, 290, 0.065, 'triangle', 0.10);
  }

  playPulseBlastSfx() {
    this.tone(180, 44, 0.28, 'sawtooth', 0.34);
    this.tone(920, 220, 0.22, 'square', 0.18);
  }

  playEnemyShatterSfx(multiplier = 1) {
    const boost = Math.min(1.6, 1 + multiplier * 0.035);
    this.tone(320 * boost, 95, 0.14, 'sawtooth', 0.22);
    this.tone(540 * boost, 880 * boost, 0.09, 'triangle', 0.14);
  }

  playShardComboSfx(multiplier = 1) {
    const base = 520 + Math.min(16, multiplier) * 42;
    this.tone(base, base * 1.35, 0.085, 'sine', 0.18);
  }

  playGrazeSfx() {
    this.tone(1180, 1620, 0.055, 'sine', 0.11);
  }

  playLaserFireSfx() {
    this.tone(420, 88, 0.26, 'sawtooth', 0.26);
  }

  playShieldHitSfx() {
    this.tone(150, 36, 0.36, 'sawtooth', 0.38);
    this.tone(240, 62, 0.30, 'square', 0.24);
  }

  playRunCompleteFanfare(victory = true) {
    if (victory) {
      this.tone(440, 660, 0.18, 'triangle', 0.24);
      setTimeout(() => this.tone(660, 880, 0.22, 'triangle', 0.24), 110);
      setTimeout(() => this.tone(880, 1320, 0.34, 'sawtooth', 0.22), 230);
    } else {
      this.tone(300, 110, 0.42, 'sawtooth', 0.28);
    }
  }

  stepProceduralBassline(dt, bpm = 128, phaseIndex = 0) {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const sixteenth = 60 / bpm / 4;
    this.stepAccum += dt;
    if (this.stepAccum < sixteenth) return;
    this.stepAccum -= sixteenth;

    const pattern = [55, 55, 110, 55, 65.4, 65.4, 98, 73.4, 82.4, 82.4, 110, 82.4, 73.4, 65.4, 98, 110];
    const note = pattern[this.stepIndex % pattern.length] * (phaseIndex >= 3 ? 1.122 : 1.0);
    this.tone(note, note * 0.96, sixteenth * 0.82, 'sawtooth', 0.09);
    if (this.stepIndex % 4 === 0) {
      this.tone(118, 38, 0.09, 'sine', 0.16);
    }
    this.stepIndex = (this.stepIndex + 1) % 64;
  }
}
