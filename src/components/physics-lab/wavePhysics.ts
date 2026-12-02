/**
 * Real-Time 2D Finite-Difference Wave Equation Solver & Doppler / Mach Shockwave Engine.
 * Supports:
 *  - Double-Slit Interference (Interferensi Celah Ganda Young) with adjustable d, a, λ & screen intensity
 *  - Two-Point Coherent Interference (Sumber Ganda) with adjustable separation & phase offset Δφ
 *  - Moving Source Doppler Effect & Supersonic Mach Cone (Mach 0 – 1.8)
 *  - Diffraction & Standing Wave Harmonics (n = 1..6, Fixed/Free Ends, Nodes & Antinodes)
 */

export type WaveLabMode = 'double_slit' | 'two_point' | 'doppler' | 'standing';
export type StandingBoundaryEnd = 'fixed' | 'free';

export interface WaveModeSpec {
  id: WaveLabMode;
  label: string;
  subtitle: string;
}

export const WAVE_MODES: WaveModeSpec[] = [
  {
    id: 'double_slit',
    label: 'Interferensi Celah Ganda',
    subtitle: 'Celah ganda Young (jarak d, lebar celah a, λ) + grafik layar intensitas',
  },
  {
    id: 'two_point',
    label: 'Sumber Ganda (2-Point)',
    subtitle: 'Dua sumber koheren dengan kontrol jarak pisah & beda fase Δφ',
  },
  {
    id: 'doppler',
    label: 'Efek Doppler & Sonic Boom',
    subtitle: 'Sumber bergerak Mach 0 – 1.8, probe mikrofon & kerucut Mach',
  },
  {
    id: 'standing',
    label: 'Difraksi & Gelombang Berdiri',
    subtitle: 'Harmonik n = 1..6, ujung tetap/bebas, penanda Simpul (Node) & Perut (Antinode)',
  },
];

export interface WaveSolverConfig {
  /** Half-distance between the two slits in grid cells (5..20) */
  slitHalfSpacing: number;
  /** Half-width of each slit opening in grid cells (1..5) */
  slitHalfWidth: number;
  /** Half-separation of two-point coherent sources in grid cells (5..20) */
  twoPointHalfSep: number;
  /** Phase offset between upper and lower point sources in degrees (0..360) */
  phaseOffsetDeg: number;
  /** Harmonic mode n = 1..6 for standing waves */
  standingHarmonicN: number;
  /** Fixed-fixed vs fixed-free end for standing waves */
  standingEnd: StandingBoundaryEnd;
}

export const DEFAULT_WAVE_SOLVER_CONFIG: WaveSolverConfig = {
  slitHalfSpacing: 10,
  slitHalfWidth: 2,
  twoPointHalfSep: 10,
  phaseOffsetDeg: 0,
  standingHarmonicN: 3,
  standingEnd: 'fixed',
};

export interface StandingWaveProfile {
  samples: Array<{ u: number; y: number; envPos: number; envNeg: number }>;
  nodesU: number[];
  antinodesU: number[];
  wavelengthRatio: number;
  harmonicN: number;
  endMode: StandingBoundaryEnd;
}

export interface WaveTelemetry {
  sourceFreqHz: number;
  observedFreqHz: number;
  dopplerShiftHz: number;
  machNumber: number;
  machConeHalfAngleDeg: number | null; // arcsin(1/M) when M > 1
  isSupersonic: boolean;
  probeAmplitude: number;
  wavelengthCm: number;
  regimeLabel: string;
}

export const WAVE_GRID_W = 96;
export const WAVE_GRID_H = 64;
const SPEED_OF_SOUND_MS = 343.0;
/** Grid wave propagation speed c_grid in cells per simulation step */
const C_GRID = 0.48;

export class WaveTank2DSolver {
  readonly width = WAVE_GRID_W;
  readonly height = WAVE_GRID_H;

  prev: Float32Array;
  curr: Float32Array;
  next: Float32Array;
  wall: Uint8Array;
  /** Smoothed intensity envelope along right screen for Double-Slit Young */
  screenIntensity: Float32Array;

  mode: WaveLabMode = 'double_slit';
  config: WaveSolverConfig = { ...DEFAULT_WAVE_SOLVER_CONFIG };
  time = 0;
  /** Moving source normalized coordinates in [0..1] for Doppler mode */
  sourceU = 0.18;
  sourceV = 0.5;
  /** Ring buffer for draggable microphone probe oscilloscope */
  oscilloscope: Float32Array = new Float32Array(120);
  oscCursor = 0;

  /** Continuous accumulated phase for standing wave mode (prevents jumps on frequency drag) */
  standingPhase = 0;

  constructor(initialMode: WaveLabMode = 'double_slit') {
    const n = this.width * this.height;
    this.prev = new Float32Array(n);
    this.curr = new Float32Array(n);
    this.next = new Float32Array(n);
    this.wall = new Uint8Array(n);
    this.screenIntensity = new Float32Array(this.height);
    this.setMode(initialMode);
  }

  setMode(mode: WaveLabMode): void {
    this.mode = mode;
    this.resetField();
    this.rebuildWalls();
  }

  configure(patch: Partial<WaveSolverConfig>): void {
    const prevSlitSpacing = this.config.slitHalfSpacing;
    const prevSlitWidth = this.config.slitHalfWidth;
    this.config = { ...this.config, ...patch };
    if (
      this.mode === 'double_slit' &&
      (this.config.slitHalfSpacing !== prevSlitSpacing ||
        this.config.slitHalfWidth !== prevSlitWidth)
    ) {
      this.rebuildWalls();
      this.screenIntensity.fill(0);
    }
  }

  resetField(): void {
    this.prev.fill(0);
    this.curr.fill(0);
    this.next.fill(0);
    this.screenIntensity.fill(0);
    this.oscilloscope.fill(0);
    this.oscCursor = 0;
    this.time = 0;
    this.standingPhase = 0;
    this.sourceU = this.mode === 'doppler' ? 0.14 : 0.3;
    this.sourceV = 0.5;
  }

  private rebuildWalls(): void {
    this.wall.fill(0);
    if (this.mode !== 'double_slit') return;

    // Vertical double-slit barrier at x = 34..35 with configurable slit spacing & width
    const wallX = 34;
    const centerY = Math.floor(this.height / 2);
    const slitOffset = Math.max(4, Math.min(22, Math.round(this.config.slitHalfSpacing)));
    const slitHalfW = Math.max(1, Math.min(5, Math.round(this.config.slitHalfWidth)));

    for (let y = 2; y < this.height - 2; y++) {
      const inUpperSlit = Math.abs(y - (centerY - slitOffset)) <= slitHalfW;
      const inLowerSlit = Math.abs(y - (centerY + slitOffset)) <= slitHalfW;
      if (!inUpperSlit && !inLowerSlit) {
        this.wall[y * this.width + wallX] = 1;
        this.wall[y * this.width + wallX + 1] = 1;
      }
    }
  }

  /**
   * Advance the 2D wave equation by several stable substeps.
   */
  step(
    frequencyHz: number,
    machNumber: number,
    damping: number,
    probeU: number,
    probeV: number,
    substeps = 2
  ): number {
    const W = this.width;
    const H = this.height;
    const c2 = C_GRID * C_GRID;
    const dampMul = Math.max(0.955, 0.9985 - damping * 0.032);
    const omega = 0.22 + ((frequencyHz - 100) / 800) * 0.48;

    let latestProbeVal = 0;

    if (this.mode === 'standing') {
      // Exact resonant 2D cavity standing-wave heightfield with smooth frequency-coupled phase integration
      const n = Math.max(1, Math.min(6, Math.round(this.config.standingHarmonicN)));
      const endMode = this.config.standingEnd;
      const kx = endMode === 'fixed' ? n * Math.PI : (n - 0.5) * Math.PI;
      const standingOmega = computeStandingWaveOmegaRadSec(frequencyHz);
      for (let s = 0; s < substeps; s++) {
        this.time += 1.0;
        this.standingPhase += (standingOmega / 60) * 0.5;
      }
      const phase = Math.cos(this.standingPhase);
      for (let y = 0; y < H; y++) {
        const vNorm = y / (H - 1);
        const transEnv = Math.sin(Math.PI * vNorm); // smooth transverse envelope
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const uNorm = x / (W - 1);
          const val = 1.45 * Math.sin(kx * uNorm) * (0.28 + 0.72 * transEnv) * phase;
          this.prev[row + x] = this.curr[row + x];
          this.curr[row + x] = val;
        }
      }
      const px = Math.max(1, Math.min(W - 2, Math.round(probeU * (W - 1))));
      const py = Math.max(1, Math.min(H - 2, Math.round(probeV * (H - 1))));
      latestProbeVal = this.curr[py * W + px];
      this.oscilloscope[this.oscCursor] = latestProbeVal;
      this.oscCursor = (this.oscCursor + 1) % this.oscilloscope.length;
      return latestProbeVal;
    }

    for (let s = 0; s < substeps; s++) {
      this.time += 1.0;

      // Update moving source position in Doppler mode (travels left -> right at Mach * c_grid)
      if (this.mode === 'doppler') {
        const vxCells = machNumber * C_GRID;
        this.sourceU += vxCells / W;
        if (this.sourceU > 0.9) {
          this.sourceU = 0.1;
          for (let i = 0; i < this.curr.length; i++) {
            this.curr[i] *= 0.28;
            this.prev[i] *= 0.28;
          }
        }
      }

      // 1. Finite-difference 2D wave update with sponge absorbing boundaries
      for (let y = 1; y < H - 1; y++) {
        const row = y * W;
        const edgeY = Math.min(y, H - 1 - y);
        for (let x = 1; x < W - 1; x++) {
          const idx = row + x;
          if (this.wall[idx]) {
            this.next[idx] = 0;
            continue;
          }
          const lap =
            this.curr[idx - 1] +
            this.curr[idx + 1] +
            this.curr[idx - W] +
            this.curr[idx + W] -
            4 * this.curr[idx];

          const edgeDist = Math.min(x, W - 1 - x, edgeY);
          const sponge = edgeDist < 6 ? 0.84 + (edgeDist / 6) * 0.155 : 1.0;

          let val = (2 * this.curr[idx] - this.prev[idx] + c2 * lap) * dampMul * sponge;
          if (val > 2.2) val = 2.2;
          else if (val < -2.2) val = -2.2;
          this.next[idx] = val;
        }
      }

      // 2. Inject wave source(s)
      const amp = Math.sin(this.time * omega);
      if (this.mode === 'double_slit') {
        for (let y = 8; y < H - 8; y++) {
          this.next[y * W + 9] = amp * 1.15;
          this.next[y * W + 10] = amp * 0.85;
        }
      } else if (this.mode === 'two_point') {
        const sx = Math.floor(W * 0.28);
        const cy = Math.floor(H * 0.5);
        const sep = Math.max(4, Math.min(22, Math.round(this.config.twoPointHalfSep)));
        const phaseRad = (this.config.phaseOffsetDeg * Math.PI) / 180;
        const amp2 = Math.sin(this.time * omega + phaseRad);
        this.injectGaussianSource(sx, cy - sep, amp * 1.75);
        this.injectGaussianSource(sx, cy + sep, amp2 * 1.75);
      } else {
        const sx = Math.max(4, Math.min(W - 5, this.sourceU * W));
        const sy = this.sourceV * H;
        this.injectGaussianSource(sx, sy, amp * 1.9);
      }

      // 3. Swap buffers
      const tmp = this.prev;
      this.prev = this.curr;
      this.curr = this.next;
      this.next = tmp;

      // 4. Accumulate right-side screen intensity envelope for Double-Slit Young
      if (this.mode === 'double_slit') {
        const screenX = W - 11;
        for (let y = 2; y < H - 2; y++) {
          const val = this.curr[y * W + screenX];
          const energy = val * val;
          this.screenIntensity[y] = this.screenIntensity[y] * 0.94 + energy * 0.06;
        }
      }

      // Sample microphone probe value
      const px = Math.max(1, Math.min(W - 2, Math.round(probeU * (W - 1))));
      const py = Math.max(1, Math.min(H - 2, Math.round(probeV * (H - 1))));
      latestProbeVal = this.curr[py * W + px];
    }

    this.oscilloscope[this.oscCursor] = latestProbeVal;
    this.oscCursor = (this.oscCursor + 1) % this.oscilloscope.length;
    return latestProbeVal;
  }

  private injectGaussianSource(cx: number, cy: number, amplitude: number): void {
    const W = this.width;
    const H = this.height;
    const ix = Math.round(cx);
    const iy = Math.round(cy);
    for (let dy = -1; dy <= 1; dy++) {
      const y = iy + dy;
      if (y <= 1 || y >= H - 2) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const x = ix + dx;
        if (x <= 1 || x >= W - 2) continue;
        const r2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        const w = Math.exp(-r2 * 0.7);
        this.next[y * W + x] += amplitude * w;
      }
    }
  }

  getScreenIntensityNormalized(): number[] {
    let maxI = 0.001;
    for (let y = 0; y < this.height; y++) {
      if (this.screenIntensity[y] > maxI) maxI = this.screenIntensity[y];
    }
    const out: number[] = new Array(this.height);
    for (let y = 0; y < this.height; y++) {
      out[y] = Math.min(1, this.screenIntensity[y] / maxI);
    }
    return out;
  }

  getOrderedOscilloscope(): number[] {
    const out: number[] = new Array(this.oscilloscope.length);
    const len = this.oscilloscope.length;
    for (let i = 0; i < len; i++) {
      out[i] = this.oscilloscope[(this.oscCursor + i) % len];
    }
    return out;
  }
}

/**
 * Direct visual angular velocity ω ∝ f for 2D & 3D Standing Wave oscillation.
 * Scaled smoothly so 120 Hz oscillates slowly (~2.25 rad/s) and 860 Hz vibrates rapidly (~16.1 rad/s).
 */
export function computeStandingWaveOmegaRadSec(frequencyHz: number): number {
  const safeF = Math.max(40, Math.min(1200, frequencyHz));
  return (safeF / 120) * 2.25;
}

/**
 * Live acoustic Frequency, Period (T = 1/f), and Wavelength (λ = c/f) HUD metrics.
 */
export function computeStandingWaveHudMetrics(frequencyHz: number): {
  frequencyHz: number;
  periodMs: number;
  wavelengthCm: number;
} {
  const safeF = Math.max(20, frequencyHz);
  return {
    frequencyHz: Math.round(safeF),
    periodMs: 1000 / safeF,
    wavelengthCm: (SPEED_OF_SOUND_MS / safeF) * 100,
  };
}

/**
 * Compute exact 1D standing wave harmonic displacement, envelope, nodes (Simpul), and antinodes (Perut).
 * Supports direct frequency coupling (ω ∝ f) or continuous integrated phaseRad for glitch-free slider dragging.
 */
export function computeStandingWaveProfile(
  harmonicN: number,
  endMode: StandingBoundaryEnd,
  timeSec: number,
  sampleCount = 120,
  options?: { frequencyHz?: number; phaseRad?: number }
): StandingWaveProfile {
  const n = Math.max(1, Math.min(6, Math.round(harmonicN)));
  const k = endMode === 'fixed' ? n * Math.PI : (n - 0.5) * Math.PI;
  const phaseAngle =
    typeof options?.phaseRad === 'number'
      ? options.phaseRad
      : typeof options?.frequencyHz === 'number'
        ? timeSec * computeStandingWaveOmegaRadSec(options.frequencyHz)
        : timeSec * (2.6 + n * 0.55);
  const phase = Math.cos(phaseAngle);
  const samples: Array<{ u: number; y: number; envPos: number; envNeg: number }> = [];

  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    const spatial = Math.sin(k * u);
    samples.push({
      u,
      y: spatial * phase,
      envPos: Math.abs(spatial),
      envNeg: -Math.abs(spatial),
    });
  }

  const nodesU: number[] = [];
  const antinodesU: number[] = [];

  if (endMode === 'fixed') {
    for (let m = 0; m <= n; m++) {
      nodesU.push(m / n);
    }
    for (let m = 0; m < n; m++) {
      antinodesU.push((m + 0.5) / n);
    }
  } else {
    // Fixed at u=0, Free at u=1: sin((n - 0.5) * pi * u)
    const denom = n - 0.5;
    for (let m = 0; m < n; m++) {
      nodesU.push(m / denom);
    }
    for (let m = 0; m < n; m++) {
      antinodesU.push((m + 0.5) / denom);
    }
  }

  const wavelengthRatio = endMode === 'fixed' ? 2 / n : 4 / (2 * n - 1);

  return {
    samples,
    nodesU,
    antinodesU,
    wavelengthRatio,
    harmonicN: n,
    endMode,
  };
}

/**
 * Compute exact analytic Doppler shift, Mach shockwave half-angle, and probe telemetry.
 */
export function computeDopplerTelemetry(
  mode: WaveLabMode,
  sourceFreqHz: number,
  machNumber: number,
  sourceU: number,
  sourceV: number,
  probeU: number,
  probeV: number,
  probeAmplitude: number
): WaveTelemetry {
  const wavelengthCm = (SPEED_OF_SOUND_MS / Math.max(20, sourceFreqHz)) * 100;
  if (mode !== 'doppler') {
    let regimeLabel = 'Interferensi Young';
    if (mode === 'two_point') regimeLabel = 'Interferensi 2-Sumber';
    else if (mode === 'standing') regimeLabel = 'Gelombang Berdiri Harmonik';
    return {
      sourceFreqHz,
      observedFreqHz: sourceFreqHz,
      dopplerShiftHz: 0,
      machNumber: 0,
      machConeHalfAngleDeg: null,
      isSupersonic: false,
      probeAmplitude,
      wavelengthCm,
      regimeLabel,
    };
  }

  const dx = probeU - sourceU;
  const dy = probeV - sourceV;
  const dist = Math.max(0.02, Math.hypot(dx, dy));
  const cosTheta = dx / dist;
  const denom = 1 - machNumber * cosTheta;

  const isSupersonic = machNumber > 1.001;
  const machConeHalfAngleDeg = isSupersonic
    ? (Math.asin(Math.min(1, 1 / machNumber)) * 180) / Math.PI
    : null;

  const observedFreqHz =
    Math.abs(denom) < 0.08
      ? sourceFreqHz * 12.5
      : Math.min(sourceFreqHz * 12.5, sourceFreqHz / Math.abs(denom));

  let regimeLabel = 'Subsonik (M < 1)';
  if (machNumber < 0.05) regimeLabel = 'Stasioner (M = 0)';
  else if (machNumber >= 0.95 && machNumber <= 1.05) regimeLabel = 'Transonik (Mach 1.0)';
  else if (machNumber > 1.05) regimeLabel = 'Supersonik · Sonic Boom';

  return {
    sourceFreqHz,
    observedFreqHz,
    dopplerShiftHz: observedFreqHz - sourceFreqHz,
    machNumber,
    machConeHalfAngleDeg,
    isSupersonic,
    probeAmplitude,
    wavelengthCm,
    regimeLabel,
  };
}
