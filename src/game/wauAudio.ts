class WauSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try { this.ctx = new AudioCtx(); } catch { return null; }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  public setMuted(mute: boolean): void { this.muted = mute; }
  public isMuted(): boolean { return this.muted; }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0, cutoff?: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, start + dur * 0.9);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    if (cutoff) {
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(cutoff, start);
      osc.connect(flt); flt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(ctx.destination);
    osc.start(start); osc.stop(start + dur + 0.02);
  }

  public playPickup(isRing: boolean): void {
    const f = (isRing ? 660 : 520) * (0.94 + Math.random() * 0.12);
    this.tone(isRing ? 'triangle' : 'sine', f, f * (isRing ? 1.5 : 1.25), 0.16, 0.08);
  }
  public playBusurPulse(): void {
    [196, 293.66, 392].forEach((f) => this.tone('sawtooth', f, f * 1.04, 0.36, 0.035, 0, 680));
  }
  public playHawkTelegraph(): void { this.tone('triangle', 980, 620, 0.15, 0.045); }
  public playDamage(): void { this.tone('square', 160, 52, 0.24, 0.09); }
  public playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone('triangle', f, f, 0.28, 0.07, i * 0.09));
  }
}

export const wauAudio = new WauSoundEngine();
