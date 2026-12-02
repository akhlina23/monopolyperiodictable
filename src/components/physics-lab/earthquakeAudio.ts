import { soundManager } from '../../utils/sound';

/**
 * Procedural Web Audio seismic synthesizer:
 *  - Continuous low-pass filtered sub-bass rumble modulated in real time by PGA (g)
 *  - Metallic/concrete structural creak transients when inter-story drift crosses yield
 *  - Deep broadband structural collapse burst when a building fails
 * Strictly respects soundManager.isMuted() and global volume with zero external audio files.
 */
export class SeismicAudioEngine {
  private ctx: AudioContext | null = null;
  private rumbleSource: AudioBufferSourceNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private rumbleGain: GainNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private subGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastCreakMs = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || soundManager.isMuted()) return null;
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtxCtor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 2.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Brown-tinted low-frequency noise for rich subterranean seismic rumble
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      data[i] = Math.max(-1, Math.min(1, last * 3.4));
    }
    this.noiseBuffer = buf;
    return buf;
  }

  startRumble(): void {
    if (soundManager.isMuted()) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || this.rumbleSource) return;

      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(95, now);
      filter.Q.setValueAtTime(1.2, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0005, now);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);

      // Sub-harmonic 38 Hz tectonic pressure oscillator
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(38, now);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.0005, now);
      osc.connect(sGain);
      sGain.connect(ctx.destination);
      osc.start(now);

      this.rumbleSource = src;
      this.rumbleFilter = filter;
      this.rumbleGain = gain;
      this.subOsc = osc;
      this.subGain = sGain;
    } catch {
      // Ignore Web Audio autoplay blocks gracefully
    }
  }

  updateRumble(pgaG: number, isRunning: boolean): void {
    if (!this.ctx || !this.rumbleGain || !this.rumbleFilter || !this.subGain || !this.subOsc) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!isRunning || soundManager.isMuted()) {
      this.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.12);
      this.subGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }

    const master = Math.max(0.05, Math.min(1, soundManager.getVolume()));
    const intensity = Math.min(1, Math.pow(Math.max(0, pgaG) / 1.05, 0.72));
    const targetNoiseGain = intensity * 0.34 * master;
    const targetSubGain = intensity * 0.14 * master;
    const cutoffHz = 68 + intensity * 165;

    this.rumbleGain.gain.setTargetAtTime(Math.max(0.0004, targetNoiseGain), now, 0.08);
    this.rumbleFilter.frequency.setTargetAtTime(cutoffHz, now, 0.08);
    this.subGain.gain.setTargetAtTime(Math.max(0.0004, targetSubGain), now, 0.08);
    this.subOsc.frequency.setTargetAtTime(32 + intensity * 24, now, 0.1);
  }

  playStructuralCreak(stress01: number): void {
    if (soundManager.isMuted()) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCreakMs < 480) return;
    this.lastCreakMs = nowMs;

    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const master = Math.max(0.05, Math.min(1, soundManager.getVolume()));
      const strength = Math.max(0.25, Math.min(1, stress01));

      // Metallic groan / concrete micro-fracture resonance
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const baseHz = 115 + Math.random() * 85;
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.62, now + 0.24);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 + Math.random() * 260, now);
      bp.Q.setValueAtTime(5.5, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.exponentialRampToValueAtTime(0.085 * strength * master, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.26);

      osc.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch {
      // Ignore audio errors
    }
  }

  playCollapseBurst(): void {
    if (soundManager.isMuted()) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const master = Math.max(0.05, Math.min(1, soundManager.getVolume()));

      // 1. Heavy structural impact boom
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, now);
      lp.frequency.exponentialRampToValueAtTime(95, now + 1.15);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.45 * master, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.18 * master, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.25);

      src.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.3);

      // 2. Concrete crackle cascade
      for (let i = 0; i < 4; i++) {
        const delay = 0.05 + i * 0.11 + Math.random() * 0.04;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190 - i * 28, now + delay);
        osc.frequency.exponentialRampToValueAtTime(48, now + delay + 0.18);

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.001, now + delay);
        cGain.gain.exponentialRampToValueAtTime(0.16 * master, now + delay + 0.015);
        cGain.gain.exponentialRampToValueAtTime(0.0006, now + delay + 0.22);

        osc.connect(cGain);
        cGain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.24);
      }
    } catch {
      // Ignore audio errors
    }
  }

  stop(): void {
    try {
      this.rumbleSource?.stop();
      this.subOsc?.stop();
    } catch {
      // Already stopped
    }
    this.rumbleSource?.disconnect();
    this.rumbleFilter?.disconnect();
    this.rumbleGain?.disconnect();
    this.subOsc?.disconnect();
    this.subGain?.disconnect();
    this.rumbleSource = null;
    this.rumbleFilter = null;
    this.rumbleGain = null;
    this.subOsc = null;
    this.subGain = null;
  }

  dispose(): void {
    this.stop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
