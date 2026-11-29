/**
 * Real-Time Electromagnetism Physics Engine:
 *  1. Cyclotron / Mass Spectrometer (3D Lorentz Force F = q(E + v x B))
 *  2. Solenoid Magnetic Field (B = mu_0 * n * I + 3D dipole/bore flux field lines)
 *  3. Faraday Electromagnetic Induction (Emf = -N * dPhi_B / dt, moving bar magnet + copper coil + bulb)
 */

export type ElectromagnetismMode = 'lorentz' | 'solenoid' | 'faraday';

export type ParticleSpeciesId = 'electron' | 'proton' | 'alpha';

export interface ParticleSpeciesSpec {
  id: ParticleSpeciesId;
  name: string;
  symbol: string;
  /** Charge in elementary charge units (e) */
  chargeE: number;
  /** Mass in unified atomic mass units (u) */
  massU: number;
  /** Visual mass-to-charge scale for clear cyclotron separation on screen */
  simMassRatio: number;
  colorHex: string;
}

export const PARTICLE_SPECIES: Record<ParticleSpeciesId, ParticleSpeciesSpec> = {
  electron: {
    id: 'electron',
    name: 'Elektron',
    symbol: 'e⁻',
    chargeE: -1,
    massU: 0.00054858,
    simMassRatio: 0.42,
    colorHex: '#38BDF8',
  },
  proton: {
    id: 'proton',
    name: 'Proton',
    symbol: 'p⁺',
    chargeE: 1,
    massU: 1.007276,
    simMassRatio: 1.0,
    colorHex: '#FB7185',
  },
  alpha: {
    id: 'alpha',
    name: 'Partikel Alfa',
    symbol: 'He²⁺',
    chargeE: 2,
    massU: 4.001506,
    simMassRatio: 2.0, // m/q is 2x proton -> 2x Larmor radius!
    colorHex: '#FBBF24',
  },
};

export const PARTICLE_SPECIES_LIST: ParticleSpeciesSpec[] = Object.values(PARTICLE_SPECIES);

export interface EmModeSpec {
  id: ElectromagnetismMode;
  label: string;
  subtitle: string;
}

export const EM_MODES: EmModeSpec[] = [
  {
    id: 'lorentz',
    label: 'Siklotron / Gaya Lorentz',
    subtitle: 'Lintasan heliks 3D elektron, proton & alfa dalam medan B dan E',
  },
  {
    id: 'solenoid',
    label: 'Medan Magnet Solenoida',
    subtitle: 'Distribusi garis gaya magnet B = μ₀·n·I di dalam & luar kumparan',
  },
  {
    id: 'faraday',
    label: 'Induksi Faraday (Magnet + Kumparan)',
    subtitle: 'Gerakkan magnet batang menembus kumparan untuk menyalakan lampu via GGL ε',
  },
];

export interface LorentzPoint3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Instantaneous specific Lorentz force / acceleration direction (ax, ay, az) */
  fx: number;
  fy: number;
  fz: number;
}

export interface LorentzTelemetry {
  larmorRadiusMm: number;
  lorentzForcePN: number;
  cyclotronFreqMHz: number;
  driftVelocityKms: number;
  chargeSignLabel: string;
}

export interface FaradayState {
  /** Magnet horizontal position relative to coil center [-4.0 .. +4.0] */
  magnetX: number;
  /** Magnet velocity dx/dt */
  magnetVx: number;
  /** Magnetic flux through coil (mWb) */
  fluxMWb: number;
  /** Induced EMF epsilon = -N dPhi/dt (Volts) */
  emfVolts: number;
  /** Induced current (Amperes, assuming 4 Ohm bulb resistance) */
  currentAmps: number;
  /** Normalized bulb brightness [0..1] */
  bulbBrightness: number;
}

const ELEMENTARY_CHARGE_C = 1.602176634e-19;
const ATOMIC_MASS_KG = 1.660539066e-27;
const MU_0 = 4 * Math.PI * 1e-7;

/**
 * Compute real physical Lorentz & Cyclotron telemetry for a charged particle.
 */
export function computeLorentzTelemetry(
  speciesId: ParticleSpeciesId,
  magneticFieldT: number,
  electricFieldVm: number,
  vLaunchKms: number,
  pitchAngleDeg: number
): LorentzTelemetry {
  const sp = PARTICLE_SPECIES[speciesId];
  const qAbs = Math.abs(sp.chargeE) * ELEMENTARY_CHARGE_C;
  const massKg = sp.massU * ATOMIC_MASS_KG;
  const vMs = vLaunchKms * 1000;
  const pitchRad = (pitchAngleDeg * Math.PI) / 180;
  const vPerp = Math.abs(vMs * Math.cos(pitchRad));
  const bAbs = Math.abs(magneticFieldT);

  // Larmor radius r = m * v_perp / (|q| * B)
  const rMeters = bAbs > 1e-4 ? (massKg * vPerp) / (qAbs * bAbs) : 0;
  const larmorRadiusMm = rMeters * 1000;

  // Peak Lorentz force F = |q| * (E + v_perp * B)
  const fNewtons = qAbs * (Math.abs(electricFieldVm) + vPerp * bAbs);
  const lorentzForcePN = fNewtons * 1e12;

  // Cyclotron frequency f_c = |q| * B / (2 * pi * m)
  const cyclotronFreqMHz = (qAbs * bAbs) / (2 * Math.PI * massKg) / 1e6;

  // E x B drift speed = |E| / |B|
  const driftVelocityKms = bAbs > 1e-4 ? Math.abs(electricFieldVm) / bAbs / 1000 : 0;

  return {
    larmorRadiusMm,
    lorentzForcePN,
    cyclotronFreqMHz,
    driftVelocityKms,
    chargeSignLabel:
      sp.chargeE < 0 ? 'Negatif (−e)' : sp.chargeE === 1 ? 'Positif (+e)' : 'Positif (+2e)',
  };
}

/**
 * Integrate a smooth, non-clipping 3D helical / cycloidal trajectory in uniform B (along +X)
 * and transverse E (along +Y) using 4th-order Runge-Kutta.
 * Always produces a full, responsive curve for every valid combination of B, E, v0, pitch, and species.
 */
export function computeLorentzTrajectory3D(
  speciesId: ParticleSpeciesId,
  magneticFieldT: number,
  electricFieldVm: number,
  vLaunchKms: number,
  pitchAngleDeg: number,
  steps = 260
): LorentzPoint3D[] {
  const sp = PARTICLE_SPECIES[speciesId];
  const qOverM = (sp.chargeE < 0 ? -1 : 1) / sp.simMassRatio;

  const vMag = 0.8 + (vLaunchKms / 2500) * 2.4;
  const pitchRad = (pitchAngleDeg * Math.PI) / 180;

  // B along +X axis in 3D chamber; in 2D we project (z, y) perpendicular to B (⊗ / ⊙)
  const Bx = magneticFieldT * 1.45;
  const Ey = (electricFieldVm / 5000) * 0.95;

  let x = -4.2;
  let y = 0.0;
  let z = 0.0;
  let vx = vMag * Math.sin(pitchRad);
  let vy = vMag * Math.cos(pitchRad);
  let vz = 0.0;

  const accel = (_vx: number, _vy: number, _vz: number) => ({
    ax: 0,
    ay: qOverM * (Ey + _vz * Bx),
    az: qOverM * (-_vy * Bx),
  });

  // Adapt dt gently so full cyclotron loops complete even at lower B without clipping early
  const omegaApprox = Math.abs(qOverM * Bx);
  const dt = omegaApprox > 0.2 ? Math.min(0.045, Math.max(0.018, (Math.PI * 4.5) / (omegaApprox * steps))) : 0.024;

  const a0 = accel(vx, vy, vz);
  const pts: LorentzPoint3D[] = [
    { x, y, z, vx, vy, vz, fx: a0.ax, fy: a0.ay, fz: a0.az },
  ];

  for (let i = 0; i < steps; i++) {
    const a1 = accel(vx, vy, vz);
    const k1vx = a1.ax * dt;
    const k1vy = a1.ay * dt;
    const k1vz = a1.az * dt;

    const a2 = accel(vx + 0.5 * k1vx, vy + 0.5 * k1vy, vz + 0.5 * k1vz);
    const k2vx = a2.ax * dt;
    const k2vy = a2.ay * dt;
    const k2vz = a2.az * dt;

    const a3 = accel(vx + 0.5 * k2vx, vy + 0.5 * k2vy, vz + 0.5 * k2vz);
    const k3vx = a3.ax * dt;
    const k3vy = a3.ay * dt;
    const k3vz = a3.az * dt;

    const a4 = accel(vx + k3vx, vy + k3vy, vz + k3vz);
    const k4vx = a4.ax * dt;
    const k4vy = a4.ay * dt;
    const k4vz = a4.az * dt;

    x += vx * dt;
    y += (vy + (k1vy + 2 * k2vy + 2 * k3vy) / 6) * dt;
    z += (vz + (k1vz + 2 * k2vz + 2 * k3vz) / 6) * dt;

    vx += (k1vx + 2 * k2vx + 2 * k3vx + k4vx) / 6;
    vy += (k1vy + 2 * k2vy + 2 * k3vy + k4vy) / 6;
    vz += (k1vz + 2 * k2vz + 2 * k3vz + k4vz) / 6;

    const aNext = accel(vx, vy, vz);
    pts.push({ x, y, z, vx, vy, vz, fx: aNext.ax, fy: aNext.ay, fz: aNext.az });

    // Wide safety guard only for extreme unbounded drift when B ~ 0
    if (Math.abs(x) > 10.5 || Math.abs(y) > 14.0 || Math.abs(z) > 14.0) break;
  }

  return pts;
}

/**
 * Compute Solenoid interior magnetic field strength B = mu_0 * (N / L) * I in milliTesla.
 */
export function computeSolenoidCoreFieldMT(
  turnsN: number,
  currentAmps: number,
  lengthM = 0.25
): number {
  const bTesla = MU_0 * (turnsN / lengthM) * currentAmps;
  return bTesla * 1000;
}

/**
 * Compute Faraday Electromagnetic Induction for a bar magnet passing through an N-turn coil.
 * Flux profile Phi(x) = Phi_max * exp(-(x / sigma)^2) where x is magnet displacement from coil center.
 */
export function computeFaradayInduction(
  magnetX: number,
  magnetVx: number,
  coilTurnsN: number,
  magnetStrengthT: number
): FaradayState {
  const sigma = 1.45;
  const coilAreaM2 = 0.0045;
  const peakFluxWb = magnetStrengthT * coilAreaM2;

  const gaussian = Math.exp(-(magnetX * magnetX) / (sigma * sigma));
  const fluxWb = peakFluxWb * gaussian;
  const dPhiDx = peakFluxWb * ((-2 * magnetX) / (sigma * sigma)) * gaussian;

  const emfVolts = -coilTurnsN * dPhiDx * magnetVx;
  const resistanceOhm = 4.0;
  const currentAmps = emfVolts / resistanceOhm;
  const bulbBrightness = Math.min(1, Math.abs(emfVolts) / 4.2);

  return {
    magnetX,
    magnetVx,
    fluxMWb: fluxWb * 1000,
    emfVolts,
    currentAmps,
    bulbBrightness,
  };
}
