class SoundController {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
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

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.06, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playCardSnap() {
    this.playTone(440, 0.08, 'triangle', 0.06);
    this.playTone(587, 0.09, 'triangle', 0.05, 0.04);
  }

  playInkDrop() {
    this.playTone(320, 0.14, 'sine', 0.08);
    this.playTone(480, 0.12, 'sine', 0.05, 0.05);
  }

  playQuestLore() {
    this.playTone(523.25, 0.14, 'triangle', 0.07, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.07, 0.07);
    this.playTone(783.99, 0.22, 'triangle', 0.08, 0.14);
  }

  playChallengeClash() {
    this.playTone(190, 0.12, 'sawtooth', 0.05, 0);
    this.playTone(140, 0.16, 'triangle', 0.06, 0.05);
  }

  playGearClick() {
    this.playTone(680, 0.05, 'square', 0.03);
  }

  playVaultUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 0.25, 'triangle', 0.08, i * 0.09));
  }
}

export const soundFx = new SoundController();
