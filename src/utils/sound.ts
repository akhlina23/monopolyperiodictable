import { Howl, Howler } from 'howler';

export type SoundEffectKey =
  | 'dice'
  | 'hop'
  | 'land'
  | 'purchase'
  | 'payment'
  | 'income'
  | 'quizSuccess'
  | 'alert'
  | 'auction';

// Generate compact in-memory PCM WAV data URIs so Howler plays real audio with zero 404 requests.
function createToneWavDataUri(
  notes: { freq: number; duration: number; delay?: number; type?: 'sine' | 'triangle' | 'square'; gain?: number }[]
): string {
  const sampleRate = 22050;
  const totalSec = Math.max(...notes.map((n) => (n.delay || 0) + n.duration)) + 0.02;
  const numSamples = Math.floor(sampleRate * totalSec);
  const buffer = new Float32Array(numSamples);

  for (const note of notes) {
    const startIdx = Math.floor((note.delay || 0) * sampleRate);
    const len = Math.floor(note.duration * sampleRate);
    const amp = note.gain ?? 0.25;
    for (let i = 0; i < len; i++) {
      const idx = startIdx + i;
      if (idx >= numSamples) break;
      const t = i / sampleRate;
      const env = Math.sin((Math.PI * i) / len) * Math.exp(-3.2 * (i / len));
      let wave = 0;
      const phase = 2 * Math.PI * note.freq * t;
      if (note.type === 'triangle') {
        wave = (2 / Math.PI) * Math.asin(Math.sin(phase));
      } else if (note.type === 'square') {
        wave = Math.sin(phase) >= 0 ? 0.5 : -0.5;
      } else {
        wave = Math.sin(phase);
      }
      buffer[idx] += wave * amp * env;
    }
  }

  // Encode 16-bit PCM WAV
  const byteLength = 44 + numSamples * 2;
  const arrayBuf = new ArrayBuffer(byteLength);
  const view = new DataView(arrayBuf);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, buffer[i]));
    view.setInt16(44 + i * 2, clamped * 32767, true);
  }

  const bytes = new Uint8Array(arrayBuf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

class SoundManager {
  private bank: Partial<Record<SoundEffectKey, Howl>> = {};
  private muted = false;
  private volume = 0.65;

  private getSound(key: SoundEffectKey): Howl | null {
    if (typeof window === 'undefined' || typeof btoa === 'undefined') return null;
    if (this.bank[key]) return this.bank[key]!;

    let src = '';
    switch (key) {
      case 'dice':
        src = createToneWavDataUri([
          { freq: 340, duration: 0.06, delay: 0, type: 'triangle', gain: 0.28 },
          { freq: 480, duration: 0.06, delay: 0.07, type: 'triangle', gain: 0.24 },
          { freq: 290, duration: 0.07, delay: 0.14, type: 'triangle', gain: 0.22 },
          { freq: 560, duration: 0.09, delay: 0.22, type: 'sine', gain: 0.25 },
        ]);
        break;
      case 'hop':
        src = createToneWavDataUri([{ freq: 520, duration: 0.07, type: 'sine', gain: 0.16 }]);
        break;
      case 'land':
        src = createToneWavDataUri([
          { freq: 440, duration: 0.09, delay: 0, type: 'triangle', gain: 0.22 },
          { freq: 660, duration: 0.12, delay: 0.06, type: 'sine', gain: 0.2 },
        ]);
        break;
      case 'purchase':
        src = createToneWavDataUri([
          { freq: 523.25, duration: 0.11, delay: 0, type: 'sine', gain: 0.25 },
          { freq: 659.25, duration: 0.11, delay: 0.09, type: 'sine', gain: 0.25 },
          { freq: 783.99, duration: 0.18, delay: 0.18, type: 'sine', gain: 0.28 },
        ]);
        break;
      case 'payment':
        src = createToneWavDataUri([
          { freq: 440, duration: 0.12, delay: 0, type: 'triangle', gain: 0.22 },
          { freq: 311.13, duration: 0.18, delay: 0.1, type: 'triangle', gain: 0.2 },
        ]);
        break;
      case 'income':
        src = createToneWavDataUri([
          { freq: 587.33, duration: 0.1, delay: 0, type: 'sine', gain: 0.24 },
          { freq: 880, duration: 0.22, delay: 0.09, type: 'sine', gain: 0.26 },
        ]);
        break;
      case 'quizSuccess':
        src = createToneWavDataUri([
          { freq: 523.25, duration: 0.1, delay: 0, type: 'sine', gain: 0.22 },
          { freq: 659.25, duration: 0.1, delay: 0.08, type: 'sine', gain: 0.22 },
          { freq: 783.99, duration: 0.1, delay: 0.16, type: 'sine', gain: 0.22 },
          { freq: 1046.5, duration: 0.24, delay: 0.24, type: 'sine', gain: 0.28 },
        ]);
        break;
      case 'alert':
        src = createToneWavDataUri([
          { freq: 260, duration: 0.15, delay: 0, type: 'square', gain: 0.14 },
          { freq: 220, duration: 0.2, delay: 0.14, type: 'square', gain: 0.14 },
        ]);
        break;
      case 'auction':
        src = createToneWavDataUri([
          { freq: 392, duration: 0.1, delay: 0, type: 'triangle', gain: 0.26 },
          { freq: 523.25, duration: 0.2, delay: 0.08, type: 'triangle', gain: 0.26 },
        ]);
        break;
    }

    const howl = new Howl({ src: [src], volume: this.volume });
    this.bank[key] = howl;
    return howl;
  }

  play(key: SoundEffectKey) {
    if (this.muted) return;
    try {
      const sound = this.getSound(key);
      if (sound) {
        sound.volume(this.volume);
        sound.play();
      }
    } catch {
      // Ignore autoplay blocks prior to user interaction
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    Howler.mute(muted);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    Howler.volume(this.volume);
  }

  getVolume(): number {
    return this.volume;
  }

  private audioCtx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;
    if (!this.audioCtx) {
      this.audioCtx = new AudioCtxCtor();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const durationSec = 1.4;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /**
   * Procedural Web Audio laboratory Erlenmeyer swirl + bubbles + chemical vapor hiss.
   * Respects global mute and volume settings with zero external audio files.
   */
  playFlaskSwirl(): void {
    if (this.muted) return;
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const masterScale = Math.max(0.05, Math.min(1, this.volume));
      const noiseBuf = this.getWhiteNoiseBuffer(ctx);

      // 1. Liquid Swirl (0.0s - 0.6s): Smooth bandpass-filtered noise sweep simulating liquid sloshing against glass
      const sloshSrc = ctx.createBufferSource();
      sloshSrc.buffer = noiseBuf;
      const sloshFilter = ctx.createBiquadFilter();
      sloshFilter.type = 'bandpass';
      sloshFilter.Q.setValueAtTime(3.1, now);
      sloshFilter.frequency.setValueAtTime(320, now);
      sloshFilter.frequency.exponentialRampToValueAtTime(860, now + 0.22);
      sloshFilter.frequency.exponentialRampToValueAtTime(410, now + 0.58);

      const sloshGain = ctx.createGain();
      sloshGain.gain.setValueAtTime(0.0008, now);
      sloshGain.gain.exponentialRampToValueAtTime(0.16 * masterScale, now + 0.14);
      sloshGain.gain.exponentialRampToValueAtTime(0.095 * masterScale, now + 0.34);
      sloshGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.6);

      sloshSrc.connect(sloshFilter);
      sloshFilter.connect(sloshGain);
      sloshGain.connect(ctx.destination);
      sloshSrc.start(now);
      sloshSrc.stop(now + 0.62);

      // 2. Gentle Effervescent Bubbles (0.06s - 0.52s): 3-4 randomized high-pitched sine blips with upward pitch chirp
      const bubbleCount = Math.random() > 0.45 ? 4 : 3;
      for (let i = 0; i < bubbleCount; i++) {
        const startOffset = 0.06 + i * 0.105 + Math.random() * 0.05;
        const startTime = now + startOffset;
        const dur = 0.06 + Math.random() * 0.032;
        const baseFreq = 640 + Math.random() * 440;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, startTime);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, startTime + dur);

        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.0005, startTime);
        bGain.gain.exponentialRampToValueAtTime(0.052 * masterScale, startTime + dur * 0.28);
        bGain.gain.exponentialRampToValueAtTime(0.0005, startTime + dur);

        osc.connect(bGain);
        bGain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.01);
      }

      // 3. Chemical Smoke / Vapor Hiss (0.25s - 1.1s): Soft, airy high-pass white-noise hiss fading smoothly
      const hissStart = now + 0.25;
      const hissSrc = ctx.createBufferSource();
      hissSrc.buffer = noiseBuf;
      const hissFilter = ctx.createBiquadFilter();
      hissFilter.type = 'highpass';
      hissFilter.Q.setValueAtTime(0.75, hissStart);
      hissFilter.frequency.setValueAtTime(2750, hissStart);
      hissFilter.frequency.exponentialRampToValueAtTime(1950, now + 1.1);

      const hissGain = ctx.createGain();
      hissGain.gain.setValueAtTime(0.0005, hissStart);
      hissGain.gain.exponentialRampToValueAtTime(0.072 * masterScale, hissStart + 0.12);
      hissGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.1);

      hissSrc.connect(hissFilter);
      hissFilter.connect(hissGain);
      hissGain.connect(ctx.destination);
      hissSrc.start(hissStart);
      hissSrc.stop(now + 1.14);
    } catch {
      // Ignore autoplay / environment AudioContext blocks gracefully
    }
  }

  /**
   * Procedural Web Audio Bunsen burner soft gas whoosh + brief thermal sample-dip hiss.
   * Respects global mute and volume settings with zero external audio files.
   */
  playFlameDipSizzle(isFlameActive = true): void {
    if (this.muted) return;
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const masterScale = Math.max(0.05, Math.min(1, this.volume));
      const noiseBuf = this.getWhiteNoiseBuffer(ctx);

      // 1. Soft Bunsen gas jet whoosh (low-mid bandpass rumble)
      const jetSrc = ctx.createBufferSource();
      jetSrc.buffer = noiseBuf;
      const jetFilter = ctx.createBiquadFilter();
      jetFilter.type = 'bandpass';
      jetFilter.Q.setValueAtTime(1.4, now);
      jetFilter.frequency.setValueAtTime(380, now);
      jetFilter.frequency.exponentialRampToValueAtTime(isFlameActive ? 740 : 520, now + 0.2);
      jetFilter.frequency.exponentialRampToValueAtTime(310, now + 0.95);

      const jetGain = ctx.createGain();
      jetGain.gain.setValueAtTime(0.0006, now);
      jetGain.gain.exponentialRampToValueAtTime(0.085 * masterScale, now + 0.14);
      jetGain.gain.exponentialRampToValueAtTime(0.045 * masterScale, now + 0.52);
      jetGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.96);

      jetSrc.connect(jetFilter);
      jetFilter.connect(jetGain);
      jetGain.connect(ctx.destination);
      jetSrc.start(now);
      jetSrc.stop(now + 0.98);

      // 2. Subtle thermal sample-dip sizzle (high-pass crisp shimmer)
      const sizzleSrc = ctx.createBufferSource();
      sizzleSrc.buffer = noiseBuf;
      const sizzleFilter = ctx.createBiquadFilter();
      sizzleFilter.type = 'highpass';
      sizzleFilter.frequency.setValueAtTime(isFlameActive ? 3200 : 2800, now + 0.04);
      sizzleFilter.frequency.exponentialRampToValueAtTime(2100, now + 0.72);

      const sizzleGain = ctx.createGain();
      sizzleGain.gain.setValueAtTime(0.0005, now + 0.04);
      sizzleGain.gain.exponentialRampToValueAtTime(
        (isFlameActive ? 0.068 : 0.036) * masterScale,
        now + 0.13
      );
      sizzleGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.74);

      sizzleSrc.connect(sizzleFilter);
      sizzleFilter.connect(sizzleGain);
      sizzleGain.connect(ctx.destination);
      sizzleSrc.start(now + 0.04);
      sizzleSrc.stop(now + 0.76);
    } catch {
      // Ignore autoplay / environment AudioContext blocks gracefully
    }
  }

  /**
   * Subtle procedural Web Audio cues for 3D compound benchtop experiments
   * (bacteria lysis pops, water pour/dissolve, volatile evaporation hiss,
   * pH dip/fizz chime, controlled combustion whoosh, and gas valve release).
   */
  playCompoundReaction(
    actionType:
      | 'disinfect_bacteria'
      | 'dissolve_water'
      | 'evaporate_vapor'
      | 'ph_reaction'
      | 'combustion_flame'
      | 'gas_property'
      | 'indicator_shift'
  ): void {
    if (this.muted) return;
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const masterScale = Math.max(0.05, Math.min(1, this.volume));
      const noiseBuf = this.getWhiteNoiseBuffer(ctx);

      if (actionType === 'combustion_flame') {
        this.playFlameDipSizzle(true);
        return;
      }

      if (actionType === 'dissolve_water') {
        // Gentle liquid pour bandpass + soft crystal chime bubbles
        const pourSrc = ctx.createBufferSource();
        pourSrc.buffer = noiseBuf;
        const pourFilter = ctx.createBiquadFilter();
        pourFilter.type = 'bandpass';
        pourFilter.Q.setValueAtTime(1.8, now);
        pourFilter.frequency.setValueAtTime(620, now);
        pourFilter.frequency.exponentialRampToValueAtTime(1350, now + 0.45);
        pourFilter.frequency.exponentialRampToValueAtTime(780, now + 1.0);

        const pourGain = ctx.createGain();
        pourGain.gain.setValueAtTime(0.0005, now);
        pourGain.gain.exponentialRampToValueAtTime(0.075 * masterScale, now + 0.14);
        pourGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.05);

        pourSrc.connect(pourFilter);
        pourFilter.connect(pourGain);
        pourGain.connect(ctx.destination);
        pourSrc.start(now);
        pourSrc.stop(now + 1.08);
      } else if (actionType === 'evaporate_vapor' || actionType === 'gas_property') {
        // Crisp airy vapor / valve mist release
        const hissSrc = ctx.createBufferSource();
        hissSrc.buffer = noiseBuf;
        const hissFilter = ctx.createBiquadFilter();
        hissFilter.type = 'highpass';
        hissFilter.frequency.setValueAtTime(actionType === 'gas_property' ? 1800 : 2600, now);

        const hissGain = ctx.createGain();
        hissGain.gain.setValueAtTime(0.0005, now);
        hissGain.gain.exponentialRampToValueAtTime(0.06 * masterScale, now + 0.18);
        hissGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.15);

        hissSrc.connect(hissFilter);
        hissFilter.connect(hissGain);
        hissGain.connect(ctx.destination);
        hissSrc.start(now);
        hissSrc.stop(now + 1.18);
      } else if (actionType === 'disinfect_bacteria') {
        // Subtle effervescent micro-pops simulating cell lysis
        const popTimes = [0.22, 0.44, 0.62, 0.78, 0.96, 1.14];
        popTimes.forEach((dt, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const baseFreq = 460 + idx * 75;
          osc.frequency.setValueAtTime(baseFreq, now + dt);
          osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, now + dt + 0.06);
          gain.gain.setValueAtTime(0.0005, now + dt);
          gain.gain.exponentialRampToValueAtTime(0.045 * masterScale, now + dt + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0005, now + dt + 0.08);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + dt);
          osc.stop(now + dt + 0.09);
        });
      } else if (actionType === 'indicator_shift') {
        // Three crisp liquid dropper plinks followed by a luminous color-shift harmonic chime
        const dropTimes = [0.06, 0.24, 0.42];
        dropTimes.forEach((dt, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const f0 = 640 + idx * 90;
          osc.frequency.setValueAtTime(f0, now + dt);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + dt + 0.075);
          gain.gain.setValueAtTime(0.0005, now + dt);
          gain.gain.exponentialRampToValueAtTime(0.052 * masterScale, now + dt + 0.014);
          gain.gain.exponentialRampToValueAtTime(0.0005, now + dt + 0.095);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + dt);
          osc.stop(now + dt + 0.11);
        });
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const start = now + 0.48 + idx * 0.06;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0005, start);
          gain.gain.exponentialRampToValueAtTime(0.036 * masterScale, start + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0005, start + 0.52);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.56);
        });
      } else {
        // ph_reaction: gentle lab dip tone + subtle fizz shimmer
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(740, now + 0.34);
        oscGain.gain.setValueAtTime(0.0005, now + 0.12);
        oscGain.gain.exponentialRampToValueAtTime(0.055 * masterScale, now + 0.17);
        oscGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.44);
        osc.connect(oscGain);
        oscGain.connect(ctx.destination);
        osc.start(now + 0.12);
        osc.stop(now + 0.46);

        const fizzSrc = ctx.createBufferSource();
        fizzSrc.buffer = noiseBuf;
        const fizzFilter = ctx.createBiquadFilter();
        fizzFilter.type = 'highpass';
        fizzFilter.frequency.setValueAtTime(3400, now + 0.15);
        const fizzGain = ctx.createGain();
        fizzGain.gain.setValueAtTime(0.0005, now + 0.15);
        fizzGain.gain.exponentialRampToValueAtTime(0.04 * masterScale, now + 0.25);
        fizzGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.85);
        fizzSrc.connect(fizzFilter);
        fizzFilter.connect(fizzGain);
        fizzGain.connect(ctx.destination);
        fizzSrc.start(now + 0.15);
        fizzSrc.stop(now + 0.88);
      }
    } catch {
      // Ignore autoplay / environment AudioContext blocks gracefully
    }
  }

  /**
   * Procedural Web Audio Geiger-Müller tube crisp micro-impulse click.
   * Respects global mute and volume settings with zero external audio files.
   */
  playGeigerClick(intensity = 1): void {
    if (this.muted) return;
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const masterScale = Math.max(0.05, Math.min(1, this.volume)) * Math.max(0.3, Math.min(1.2, intensity));
      const noiseBuf = this.getWhiteNoiseBuffer(ctx);

      // Ultra-short high-pass discharge snap (~6ms)
      const clickSrc = ctx.createBufferSource();
      clickSrc.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2600 + Math.random() * 1400, now);
      hp.Q.setValueAtTime(1.6, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.22 * masterScale, now + 0.0012);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.0085);

      clickSrc.connect(hp);
      hp.connect(gain);
      gain.connect(ctx.destination);
      clickSrc.start(now, Math.random() * 0.4, 0.012);
      clickSrc.stop(now + 0.012);
    } catch {
      // Ignore autoplay / environment AudioContext blocks gracefully
    }
  }

  /**
   * Subtle procedural Web Audio burette droplet plink for precision titration.
   */
  playDropletPlink(pitchBoost = 0): void {
    if (this.muted) return;
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const masterScale = Math.max(0.05, Math.min(1, this.volume));
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const f0 = 660 + pitchBoost * 180 + Math.random() * 45;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.55, now + 0.055);

      gain.gain.setValueAtTime(0.0006, now);
      gain.gain.exponentialRampToValueAtTime(0.065 * masterScale, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.075);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch {
      // Ignore autoplay blocks
    }
  }
}

export const soundManager = new SoundManager();

export function playFlaskSwirlSound(): void {
  soundManager.playFlaskSwirl();
}

export function playFlameDipSizzleSound(isFlameActive = true): void {
  soundManager.playFlameDipSizzle(isFlameActive);
}

export function playCompoundReactionSound(
  actionType:
    | 'disinfect_bacteria'
    | 'dissolve_water'
    | 'evaporate_vapor'
    | 'ph_reaction'
    | 'combustion_flame'
    | 'gas_property'
    | 'indicator_shift'
): void {
  soundManager.playCompoundReaction(actionType);
}

export function playGeigerClickSound(intensity = 1): void {
  soundManager.playGeigerClick(intensity);
}

export function playDropletPlinkSound(pitchBoost = 0): void {
  soundManager.playDropletPlink(pitchBoost);
}

