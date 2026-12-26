/**
 * Zero-asset Web Audio synthesized sound engine with automatic suspend after idle
 * so Android WebView audio hardware releases power immediately when quiet.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private idleTimer: number | null = null;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.suspendNow();
  }

  suspendNow(): void {
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.idleTimer !== null) window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => this.suspendNow(), 2500);
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        t0 + duration,
      );
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playSelectTick(): void {
    this.tone(720, 520, 0.045, 'triangle', 0.05);
  }

  playCardSnap(): void {
    this.tone(360, 140, 0.085, 'triangle', 0.11);
  }

  playPass(): void {
    this.tone(320, 220, 0.09, 'sine', 0.06);
  }

  playBid(): void {
    this.tone(440, 660, 0.11, 'triangle', 0.09);
  }

  playBomb(): void {
    this.tone(180, 48, 0.28, 'sawtooth', 0.13);
    this.tone(95, 38, 0.32, 'square', 0.09, 0.03);
  }

  playCombo(): void {
    this.tone(523, 659, 0.11, 'triangle', 0.09);
    this.tone(659, 784, 0.13, 'triangle', 0.08, 0.08);
  }

  playWin(): void {
    this.tone(523, 523, 0.12, 'triangle', 0.1, 0);
    this.tone(659, 659, 0.12, 'triangle', 0.1, 0.1);
    this.tone(784, 784, 0.14, 'triangle', 0.11, 0.2);
    this.tone(1046, 1046, 0.28, 'triangle', 0.12, 0.32);
  }

  playLose(): void {
    this.tone(392, 330, 0.16, 'sine', 0.08, 0);
    this.tone(330, 262, 0.24, 'sine', 0.08, 0.15);
  }
}

export const soundEngine = new SoundEngine();
