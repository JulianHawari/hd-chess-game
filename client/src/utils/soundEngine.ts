// Procedural HD Web Audio API Synthesizer — Zero external audio dependencies

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private createNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterFreq: number,
    q: number,
    gainPeak: number
  ): void {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(startTime);
    noise.stop(startTime + duration + 0.01);
  }

  /** Soft wooden/stone weighted Staunton tap for standard moves */
  public playMove(offsetSec = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime + offsetSec;

    // Warm weighted body resonance
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215, t);
    osc.frequency.exponentialRampToValueAtTime(78, t + 0.075);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);

    // Crisp tactile rim click
    this.createNoiseBurst(ctx, t, 0.045, 1150, 2.4, 0.18);
  }

  /** Punchy low-end thud + sharp transient for captures */
  public playCapture(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    // Sub-bass thud
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.14);

    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.38, t + 0.006);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);

    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(t);
    sub.stop(t + 0.16);

    // Mid-punch body
    const mid = ctx.createOscillator();
    const midGain = ctx.createGain();
    mid.type = 'triangle';
    mid.frequency.setValueAtTime(340, t);
    mid.frequency.exponentialRampToValueAtTime(95, t + 0.08);

    midGain.gain.setValueAtTime(0.22, t);
    midGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

    mid.connect(midGain);
    midGain.connect(ctx.destination);
    mid.start(t);
    mid.stop(t + 0.09);

    // Crisp clack transient
    this.createNoiseBurst(ctx, t, 0.065, 1550, 1.8, 0.28);
  }

  /** Double quick weighted tap for castling (King + Rook) */
  public playCastle(): void {
    this.playMove(0);
    this.playMove(0.085);
  }

  /** Harmonic crystalline chime for Check */
  public playCheck(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    // Play crisp impact + harmonic fifth chime
    this.playMove(0);

    const freqs = [880, 1318.5, 1760];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t + 0.015);

      const peak = idx === 0 ? 0.14 : idx === 1 ? 0.09 : 0.05;
      gain.gain.setValueAtTime(0.0001, t + 0.015);
      gain.gain.linearRampToValueAtTime(peak, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + 0.015);
      osc.stop(t + 0.46);
    });
  }

  /** Subtle precision watch tick when active timer drops below 10 seconds */
  public playLowTimeTick(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1680, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.025);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  /** Rich chord on Game Over (Victory / Loss / Draw) */
  public playGameOver(result: 'win' | 'loss' | 'draw'): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const chord =
      result === 'win'
        ? [523.25, 659.25, 783.99, 1046.5] // C5 Major 8ve
        : result === 'draw'
        ? [440, 523.25, 659.25, 783.99] // A minor 7th
        : [392.0, 466.16, 587.33, 698.46]; // G minor 7th

    chord.forEach((freq, idx) => {
      const start = t + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.95);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.0);
    });
  }
}

export const soundEngine = new SoundEngine();

