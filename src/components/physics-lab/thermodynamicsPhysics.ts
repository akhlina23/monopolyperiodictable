/**
 * Thermodynamics & Ideal Gas Kinetic Theory Engine (PV = nRT).
 * Supports:
 *  - Thermodynamic process locks: Isothermal, Isobaric, Isochoric, Adiabatic (gamma = 5/3)
 *  - Real-time elastic gas particle kinetic simulation inside a piston chamber
 *  - Maxwell-Boltzmann molecular speed distribution (theoretical + live particle histogram)
 *  - P–V Diagram trace history
 */

export type ThermoProcessLock = 'free' | 'isothermal' | 'isobaric' | 'isochoric' | 'adiabatic';

export interface ThermoProcessSpec {
  id: ThermoProcessLock;
  label: string;
  formula: string;
}

export const THERMO_PROCESSES: ThermoProcessSpec[] = [
  { id: 'free', label: 'Bebas', formula: 'PV = nRT' },
  { id: 'isothermal', label: 'Isotermal', formula: 'T tetap · PV = C' },
  { id: 'isobaric', label: 'Isobarik', formula: 'P tetap · V/T = C' },
  { id: 'isochoric', label: 'Isokorik', formula: 'V tetap · P/T = C' },
  { id: 'adiabatic', label: 'Adiabatik', formula: 'Q = 0 · PV^γ = C' },
];

export const R_GAS = 8.314462618; // J / (mol * K)
export const GAMMA_MONATOMIC = 5 / 3; // 1.6667
/** Molar mass of Neon-like monatomic ideal gas (0.020 kg/mol) for crisp RMS speed values */
export const GAS_MOLAR_MASS_KG = 0.02018;

export interface ThermoState {
  temperatureK: number; // 120 .. 900 K
  volumeLiters: number; // 5 .. 45 L
  molesN: number; // 0.2 .. 3.0 mol
  pressureKpa: number;
  pressureAtm: number;
  rmsSpeedMs: number;
  internalEnergyKj: number;
}

export interface GasParticle {
  /** Normalized horizontal coords inside cylinder [-1 .. 1] */
  x: number;
  /** Vertical height in cylinder [0 .. maxH] where maxH scales with Volume */
  y: number;
  /** Normalized depth [-1 .. 1] (for 3D cylindrical containment x^2 + z^2 <= R^2) */
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Instantaneous speed in m/s for Maxwell-Boltzmann binning & color coding */
  speedMs: number;
}

export interface PvPoint {
  vLiters: number;
  pAtm: number;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Compute exact Ideal Gas Law state variables from (T, V, n).
 * Since V is in Liters (10^-3 m^3), P(kPa) = n * R * T / V(L).
 */
export function computeIdealGasState(
  temperatureK: number,
  volumeLiters: number,
  molesN: number
): ThermoState {
  const T = clamp(temperatureK, 120, 900);
  const V = clamp(volumeLiters, 5, 45);
  const n = clamp(molesN, 0.2, 3.0);

  const pressureKpa = (n * R_GAS * T) / V;
  const pressureAtm = pressureKpa / 101.325;
  const rmsSpeedMs = Math.sqrt((3 * R_GAS * T) / GAS_MOLAR_MASS_KG);
  const internalEnergyKj = (1.5 * n * R_GAS * T) / 1000;

  return {
    temperatureK: T,
    volumeLiters: V,
    molesN: n,
    pressureKpa,
    pressureAtm,
    rmsSpeedMs,
    internalEnergyKj,
  };
}

/**
 * Apply thermodynamic process lock constraint when user drags T or V slider.
 */
export function applyProcessConstraint(
  lock: ThermoProcessLock,
  prev: ThermoState,
  changed: 'T' | 'V' | 'n',
  newValue: number
): ThermoState {
  if (changed === 'n') {
    return computeIdealGasState(prev.temperatureK, prev.volumeLiters, newValue);
  }

  if (lock === 'free') {
    return computeIdealGasState(
      changed === 'T' ? newValue : prev.temperatureK,
      changed === 'V' ? newValue : prev.volumeLiters,
      prev.molesN
    );
  }

  if (lock === 'isothermal') {
    // Temperature stays locked while Volume changes (or allow direct T change cleanly)
    const nextV = changed === 'V' ? newValue : prev.volumeLiters;
    return computeIdealGasState(prev.temperatureK, nextV, prev.molesN);
  }

  if (lock === 'isochoric') {
    // Volume stays locked while Temperature changes
    const nextT = changed === 'T' ? newValue : prev.temperatureK;
    return computeIdealGasState(nextT, prev.volumeLiters, prev.molesN);
  }

  if (lock === 'isobaric') {
    // P constant => V / T = const
    const ratio = prev.volumeLiters / prev.temperatureK;
    if (changed === 'T') {
      const nextT = clamp(newValue, 120, 900);
      const nextV = clamp(nextT * ratio, 5, 45);
      // Re-sync T if V hit piston stop
      const syncedT = nextV / ratio;
      return computeIdealGasState(syncedT, nextV, prev.molesN);
    } else {
      const nextV = clamp(newValue, 5, 45);
      const nextT = clamp(nextV / ratio, 120, 900);
      const syncedV = nextT * ratio;
      return computeIdealGasState(nextT, syncedV, prev.molesN);
    }
  }

  // 'adiabatic': T * V^(gamma - 1) = const
  const exp = GAMMA_MONATOMIC - 1; // 2/3
  const adiabConst = prev.temperatureK * Math.pow(prev.volumeLiters, exp);
  if (changed === 'V') {
    const nextV = clamp(newValue, 5, 45);
    const nextT = clamp(adiabConst / Math.pow(nextV, exp), 120, 900);
    return computeIdealGasState(nextT, nextV, prev.molesN);
  } else {
    const nextT = clamp(newValue, 120, 900);
    const nextV = clamp(Math.pow(adiabConst / nextT, 1 / exp), 5, 45);
    return computeIdealGasState(nextT, nextV, prev.molesN);
  }
}

/**
 * Theoretical Maxwell-Boltzmann speed probability density f(v) at speed vMs (m/s) & temperatureK.
 */
export function evaluateMaxwellBoltzmannPdf(speedMs: number, temperatureK: number): number {
  const a = GAS_MOLAR_MASS_KG / (2 * R_GAS * Math.max(50, temperatureK));
  return 4 * Math.PI * Math.pow(a / Math.PI, 1.5) * speedMs * speedMs * Math.exp(-a * speedMs * speedMs);
}

/**
 * Sample a Gaussian random variate (Box-Muller) using deterministic or Math.random source.
 */
function randNormal(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Create kinetic gas particles distributed with Maxwell-Boltzmann velocities inside cylinder.
 */
export function createGasParticles(
  count: number,
  temperatureK: number,
  pistonHeightNorm: number // 0.15 .. 1.0
): GasParticle[] {
  const sigma = Math.sqrt((R_GAS * temperatureK) / GAS_MOLAR_MASS_KG); // 1D thermal velocity std dev (m/s)
  const particles: GasParticle[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(Math.random()) * 0.88;
    const theta = Math.random() * Math.PI * 2;
    const vx = randNormal() * sigma;
    const vy = randNormal() * sigma;
    const vz = randNormal() * sigma;
    const speedMs = Math.hypot(vx, vy, vz);
    particles.push({
      x: Math.cos(theta) * r,
      y: 0.05 + Math.random() * Math.max(0.1, pistonHeightNorm - 0.1),
      z: Math.sin(theta) * r,
      vx,
      vy,
      vz,
      speedMs,
    });
  }
  return particles;
}

/**
 * Advance kinetic gas particles inside cylindrical / box piston chamber,
 * softly thermostatting their RMS velocity toward sqrt(3RT/M) whenever T changes.
 */
export function stepGasParticles(
  particles: GasParticle[],
  dt: number,
  temperatureK: number,
  pistonHeightNorm: number
): void {
  if (particles.length === 0) return;

  const targetRms = Math.sqrt((3 * R_GAS * temperatureK) / GAS_MOLAR_MASS_KG);
  let sumSq = 0;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    sumSq += p.vx * p.vx + p.vy * p.vy + p.vz * p.vz;
  }
  const currRms = Math.sqrt(sumSq / particles.length) || targetRms;
  const scaleRate = 1 + (targetRms / currRms - 1) * 0.18;

  // Visual motion scale: 600 m/s -> ~1.5 chamber units/sec
  const posScale = 0.0024 * Math.min(0.04, dt);
  const topY = Math.max(0.14, pistonHeightNorm);
  const wallR = 0.92;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.vx *= scaleRate;
    p.vy *= scaleRate;
    p.vz *= scaleRate;

    p.x += p.vx * posScale;
    p.y += p.vy * posScale;
    p.z += p.vz * posScale;

    // Floor & moving piston head reflection
    if (p.y < 0.04) {
      p.y = 0.04;
      p.vy = Math.abs(p.vy);
    } else if (p.y > topY - 0.04) {
      p.y = topY - 0.04;
      p.vy = -Math.abs(p.vy);
    }

    // Cylindrical side wall elastic bounce (works cleanly in both 2D x-projection and 3D cylinder)
    const r = Math.hypot(p.x, p.z);
    if (r > wallR) {
      const nx = p.x / r;
      const nz = p.z / r;
      p.x = nx * wallR;
      p.z = nz * wallR;
      const vn = p.vx * nx + p.vz * nz;
      if (vn > 0) {
        p.vx -= 2 * vn * nx;
        p.vz -= 2 * vn * nz;
      }
    }

    p.speedMs = Math.hypot(p.vx, p.vy, p.vz);
  }
}

/**
 * Map molecular speed (m/s) to Blue (slow) -> Cyan -> Amber -> Red (fast) hex color.
 */
export function speedToParticleHex(speedMs: number): string {
  const t = clamp((speedMs - 180) / 1100, 0, 1);
  if (t < 0.35) {
    // Cool Blue -> Cyan
    const f = t / 0.35;
    const r = Math.round(37 + f * 19);
    const g = Math.round(99 + f * 90);
    const b = Math.round(235 + f * 13);
    return `rgb(${r},${g},${b})`;
  }
  if (t < 0.7) {
    // Cyan -> Amber
    const f = (t - 0.35) / 0.35;
    const r = Math.round(56 + f * 189);
    const g = Math.round(189 - f * 31);
    const b = Math.round(248 - f * 237);
    return `rgb(${r},${g},${b})`;
  }
  // Amber -> Hot Red
  const f = (t - 0.7) / 0.3;
  const r = Math.round(245 + f * 6);
  const g = Math.round(158 - f * 102);
  const b = Math.round(11 + f * 52);
  return `rgb(${r},${g},${b})`;
}

/**
 * Bin live particle speeds into Maxwell-Boltzmann histogram buckets [0 .. 1600 m/s].
 */
export function computeSpeedHistogram(
  particles: GasParticle[],
  bins = 16,
  maxSpeedMs = 1600
): number[] {
  const counts = new Array(bins).fill(0);
  if (particles.length === 0) return counts;
  for (let i = 0; i < particles.length; i++) {
    const idx = Math.min(bins - 1, Math.max(0, Math.floor((particles[i].speedMs / maxSpeedMs) * bins)));
    counts[idx]++;
  }
  const binWidth = maxSpeedMs / bins;
  return counts.map((c) => c / (particles.length * binWidth));
}
