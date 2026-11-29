/**
 * Real-Time 2D Finite-Difference Wave Equation Solver & Doppler / Mach Shockwave Engine.
 * Supports:
 *  - Double-Slit Interference (Interferensi Celah Ganda Young)
 *  - Two-Point Coherent Interference (Sumber Ganda)
 *  - Moving Source Doppler Effect & Supersonic Mach Cone (Mach 0 – 1.8)
 */

export type WaveLabMode = 'double_slit' | 'two_point' | 'doppler';

export interface WaveModeSpec {
  id: WaveLabMode;
  label: string;
  subtitle: string;
}

export const WAVE_MODES: WaveModeSpec[] = [
  {
    id: 'double_slit',
    label: 'Interferensi Celah Ganda',
    subtitle: 'Gelombang bidang melewati 2 celah membentuk pita konstruktif & destruktif',
  },
  {
    id: 'two_point',
    label: 'Sumber Ganda (2-Point)',
    subtitle: 'Dua sumber koheren sefase menghasilkan garis nodal hiperbolik',
  },
  {
    id: 'doppler',
    label: 'Efek Doppler & Sonic Boom',
    subtitle: 'Sumber bergerak Mach 0 – 1.8 dengan kompresi muka gelombang & kerucut Mach',
  },
];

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

  mode: WaveLabMode = 'double_slit';
  time = 0;
  /** Moving source normalized coordinates in [0..1] for Doppler mode */
  sourceU = 0.18;
  sourceV = 0.5;
  /** Ring buffer for draggable microphone probe oscilloscope */
  oscilloscope: Float32Array = new Float32Array(120);
  oscCursor = 0;

  constructor(initialMode: WaveLabMode = 'double_slit') {
    const n = this.width * this.height;
    this.prev = new Float32Array(n);
    this.curr = new Float32Array(n);
    this.next = new Float32Array(n);
    this.wall = new Uint8Array(n);
    this.setMode(initialMode);
  }

  setMode(mode: WaveLabMode): void {
    this.mode = mode;
    this.resetField();
    this.rebuildWalls();
  }

  resetField(): void {
    this.prev.fill(0);
    this.curr.fill(0);
    this.next.fill(0);
    this.oscilloscope.fill(0);
    this.oscCursor = 0;
    this.time = 0;
    this.sourceU = this.mode === 'doppler' ? 0.14 : 0.3;
    this.sourceV = 0.5;
  }

  private rebuildWalls(): void {
    this.wall.fill(0);
    if (this.mode !== 'double_slit') return;

    // Vertical double-slit barrier at x = 34..35 with two crisp 5-cell slits
    const wallX = 34;
    const centerY = Math.floor(this.height / 2);
    const slitOffset = 10;
    const slitHalfW = 2;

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
    // Base damping factor near 0.996 -> stronger user damping up to 0.96
    const dampMul = Math.max(0.955, 0.9985 - damping * 0.032);
    // Map 100..900 Hz into visually crisp angular wave speed
    const omega = 0.22 + ((frequencyHz - 100) / 800) * 0.48;

    let latestProbeVal = 0;

    for (let s = 0; s < substeps; s++) {
      this.time += 1.0;

      // Update moving source position in Doppler mode (travels left -> right at Mach * c_grid)
      if (this.mode === 'doppler') {
        const vxCells = machNumber * C_GRID;
        this.sourceU += vxCells / W;
        if (this.sourceU > 0.9) {
          this.sourceU = 0.1;
          // Softly damp old wakes on wrap-around so new pass is crystal clear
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

          // Sponge absorption in 6-cell perimeter prevents ugly artificial box reflections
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
        // Plane wave generator bar on the left side (x = 9)
        for (let y = 8; y < H - 8; y++) {
          this.next[y * W + 9] = amp * 1.15;
          this.next[y * W + 10] = amp * 0.85;
        }
      } else if (this.mode === 'two_point') {
        const sx = Math.floor(W * 0.28);
        const cy = Math.floor(H * 0.5);
        const sep = 10;
        this.injectGaussianSource(sx, cy - sep, amp * 1.75);
        this.injectGaussianSource(sx, cy + sep, amp * 1.75);
      } else {
        // Doppler moving source
        const sx = Math.max(4, Math.min(W - 5, this.sourceU * W));
        const sy = this.sourceV * H;
        this.injectGaussianSource(sx, sy, amp * 1.9);
      }

      // 3. Swap buffers
      const tmp = this.prev;
      this.prev = this.curr;
      this.curr = this.next;
      this.next = tmp;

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
    return {
      sourceFreqHz,
      observedFreqHz: sourceFreqHz,
      dopplerShiftHz: 0,
      machNumber: 0,
      machConeHalfAngleDeg: null,
      isSupersonic: false,
      probeAmplitude,
      wavelengthCm,
      regimeLabel: mode === 'double_slit' ? 'Interferensi Young' : 'Interferensi 2-Sumber',
    };
  }

  const dx = probeU - sourceU;
  const dy = probeV - sourceV;
  const dist = Math.max(0.02, Math.hypot(dx, dy));
  // Cosine of angle between source velocity (+X) and line-of-sight to microphone probe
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
