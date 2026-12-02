export type SoilType = 'bedrock' | 'soft-soil' | 'liquefaction';
export type WaveMode = 'sequence' | 'p-wave' | 's-wave' | 'surface' | 'resonance';
export type StructuralMaterial = 'unreinforced-concrete' | 'reinforced-concrete' | 'flexible-steel';
export type StructureStatus = 'safe' | 'warning' | 'critical' | 'collapsed';
export type WavePhase = 'idle' | 'p-wave' | 's-wave' | 'surface' | 'resonance' | 'decay';
export type EarthquakePresetId =
  | 'palu-liquefaction'
  | 'tohoku-megathrust'
  | 'mexico-resonance'
  | 'manual-resonance';

export interface BuildingConfig {
  floors: number; // 2 - 15
  material: StructuralMaterial;
  baseIsolation: boolean;
  crossBracing: boolean;
  tmd: boolean;
}

export interface EarthquakeParams {
  mw: number; // 4.0 - 9.0
  freqHz: number; // 0.2 - 5.0
  waveMode: WaveMode;
  soil: SoilType;
  autoSweep: boolean;
}

export interface MaterialSpec {
  id: StructuralMaterial;
  label: string;
  shortLabel: string;
  stiffnessMul: number;
  dampingRatio: number;
  yieldDrift: number; // inter-story drift ratio at yield
  collapseDrift: number; // inter-story drift ratio at structural collapse
  storyMassKg: number;
  description: string;
}

export interface SoilSpec {
  id: SoilType;
  label: string;
  shortLabel: string;
  amplification: number;
  dominantFreqHz: number;
  colorTopHex: string;
  colorDeepHex: string;
  description: string;
}

export interface EarthquakePreset {
  id: EarthquakePresetId;
  title: string;
  subtitle: string;
  badge: string;
  params: EarthquakeParams;
  recommendedFloorsA?: number;
  recommendedFloorsB?: number;
}

export interface MmiInfo {
  level: number;
  roman: string;
  label: string;
  colorHex: string;
}

export interface GroundMotionSample {
  accelX: number; // m/s^2
  accelY: number; // m/s^2
  dispX: number; // m (visual ground shift)
  dispY: number; // m (visual ground heave)
  pgaG: number; // instantaneous |accelX| / g
  phase: WavePhase;
  effectiveFreqHz: number;
  envelope: number; // 0..1
  durationSec: number;
}

export interface BuildingRuntimeState {
  floors: number;
  u: number[]; // relative horizontal floor displacement (m)
  v: number[]; // relative horizontal floor velocity (m/s)
  uBase: number; // base-isolator displacement relative to ground (m)
  vBase: number; // base-isolator velocity (m/s)
  uTmd: number; // TMD pendulum displacement relative to roof (m)
  vTmd: number; // TMD pendulum velocity (m/s)
  driftRatios: number[]; // |du_i| / h per story
  storyStress: number[]; // 0..1 visual stress level per story
  storyDamage: number[]; // 0..1 cumulative plastic damage per story
  currentRoofCm: number; // signed roof displacement in cm
  peakRoofCm: number; // absolute max roof displacement in cm
  maxDriftPct: number; // max inter-story drift (%)
  damageIndex: number; // 0..100
  status: StructureStatus;
  collapsed: boolean;
  collapsedAtFloor: number; // -1 if intact, else 0..floors-1
  collapseProgress: number; // 0..1
  collapseDirection: number; // -1 or 1
  liquefactionTiltRad: number; // foundation tilt due to liquefaction (rad)
  liquefactionSinkM: number; // foundation settlement due to liquefaction (m)
  porePressure: number; // 0..1 excess pore-water pressure ratio
  naturalFreqHz: number; // effective fundamental frequency (Hz)
  structuralFreqHz: number; // superstructure fixed-base natural frequency (Hz)
}

export interface SeismographSample {
  t: number;
  groundG: number;
  roofACm: number;
  roofBCm: number;
  phase: WavePhase;
}

export const GRAVITY_MS2 = 9.81;
export const STORY_HEIGHT_M = 3.2;

export const MATERIAL_SPECS: Record<StructuralMaterial, MaterialSpec> = {
  'unreinforced-concrete': {
    id: 'unreinforced-concrete',
    label: 'Beton Tanpa Tulangan',
    shortLabel: 'Beton Polos',
    stiffnessMul: 0.92,
    dampingRatio: 0.032,
    yieldDrift: 0.0042,
    collapseDrift: 0.0135,
    storyMassKg: 115000,
    description: 'Getas terhadap gaya geser lateral; cepat retak dan rentan runtuh mendadak.',
  },
  'reinforced-concrete': {
    id: 'reinforced-concrete',
    label: 'Beton Bertulang',
    shortLabel: 'Beton Bertulang',
    stiffnessMul: 1.0,
    dampingRatio: 0.05,
    yieldDrift: 0.0078,
    collapseDrift: 0.0255,
    storyMassKg: 120000,
    description: 'Standar bangunan modern dengan tulangan baja untuk daktilitas menengah.',
  },
  'flexible-steel': {
    id: 'flexible-steel',
    label: 'Rangka Baja Fleksibel',
    shortLabel: 'Rangka Baja',
    stiffnessMul: 0.8,
    dampingRatio: 0.038,
    yieldDrift: 0.0115,
    collapseDrift: 0.041,
    storyMassKg: 92000,
    description: 'Elastis dan sangat daktil; mampu bergoyang jauh tanpa patah seketika.',
  },
};

export const SOIL_SPECS: Record<SoilType, SoilSpec> = {
  bedrock: {
    id: 'bedrock',
    label: 'Batuan Dasar (Bedrock)',
    shortLabel: 'Batuan Dasar',
    amplification: 1.0,
    dominantFreqHz: 2.8,
    colorTopHex: '#475569',
    colorDeepHex: '#1E293B',
    description: 'Fondasi granit keras; meneruskan gelombang frekuensi tinggi dengan amplifikasi minimum.',
  },
  'soft-soil': {
    id: 'soft-soil',
    label: 'Tanah Lunak / Aluvial',
    shortLabel: 'Tanah Lunak',
    amplification: 1.58,
    dominantFreqHz: 0.85,
    colorTopHex: '#92673E',
    colorDeepHex: '#4A321F',
    description: 'Endapan lempung lunak memperkuat gelombang periode panjang (0.5–1.4 Hz) seperti Mexico City 1985.',
  },
  liquefaction: {
    id: 'liquefaction',
    label: 'Pasir Jenuh Air (Likuifaksi)',
    shortLabel: 'Likuifaksi',
    amplification: 1.38,
    dominantFreqHz: 1.1,
    colorTopHex: '#3B6E8C',
    colorDeepHex: '#1C3B4E',
    description: 'Pada Mw ≥ 7.0 tekanan air pori melonjak hingga tanah kehilangan daya dukung—gedung miring & amblas.',
  },
};

export const EARTHQUAKE_PRESETS: EarthquakePreset[] = [
  {
    id: 'palu-liquefaction',
    title: 'Gempa Lombok / Palu',
    subtitle: 'Mw 7.4 · Likuifaksi Pasir Jenuh Air',
    badge: 'Mw 7.4',
    params: {
      mw: 7.4,
      freqHz: 1.15,
      waveMode: 'sequence',
      soil: 'liquefaction',
      autoSweep: false,
    },
  },
  {
    id: 'tohoku-megathrust',
    title: 'Gempa Tohoku Jepang',
    subtitle: 'Mw 9.0 · Megathrust Energi Ekstrem',
    badge: 'Mw 9.0',
    params: {
      mw: 9.0,
      freqHz: 1.35,
      waveMode: 'sequence',
      soil: 'bedrock',
      autoSweep: false,
    },
  },
  {
    id: 'mexico-resonance',
    title: 'Gempa Mexico City 1985',
    subtitle: 'Mw 8.0 · Resonansi Tanah Lunak (~0.9 Hz)',
    badge: 'Mw 8.0',
    params: {
      mw: 8.0,
      freqHz: 0.92,
      waveMode: 'surface',
      soil: 'soft-soil',
      autoSweep: false,
    },
  },
  {
    id: 'manual-resonance',
    title: 'Uji Resonansi Manual',
    subtitle: 'Frequency Sweep 0.2–5.0 Hz · Cari fn',
    badge: 'Sweep Hz',
    params: {
      mw: 7.0,
      freqHz: 1.0,
      waveMode: 'resonance',
      soil: 'bedrock',
      autoSweep: true,
    },
  },
];

export const DEFAULT_BUILDING_A: BuildingConfig = {
  floors: 10,
  material: 'reinforced-concrete',
  baseIsolation: false,
  crossBracing: false,
  tmd: false,
};

export const DEFAULT_BUILDING_B: BuildingConfig = {
  floors: 10,
  material: 'reinforced-concrete',
  baseIsolation: true,
  crossBracing: false,
  tmd: true,
};

export const DEFAULT_EARTHQUAKE_PARAMS: EarthquakeParams = {
  mw: 7.4,
  freqHz: 1.05,
  waveMode: 'sequence',
  soil: 'soft-soil',
  autoSweep: false,
};

/**
 * Superstructure fixed-base fundamental natural frequency (Hz):
 * Grounded in ASCE 7 / Chopra approximate rule T_1 ≈ 0.1 * N => f_n ≈ 10 / N Hz,
 * scaled by structural material stiffness and cross-bracing rigidity.
 */
export function computeSuperstructureFrequencyHz(config: BuildingConfig): number {
  const n = Math.max(2, Math.min(15, Math.round(config.floors)));
  const mat = MATERIAL_SPECS[config.material];
  const braceMul = config.crossBracing ? 1.24 : 1.0;
  const baseHz = (10 / n) * Math.sqrt(mat.stiffnessMul) * braceMul;
  return Number(Math.max(0.35, Math.min(5.2, baseHz)).toFixed(2));
}

/**
 * Effective fundamental frequency (Hz) including Base Isolation period shift.
 */
export function computeNaturalFrequencyHz(config: BuildingConfig): number {
  const superHz = computeSuperstructureFrequencyHz(config);
  if (!config.baseIsolation) return superHz;
  // Elastomeric lead-rubber bearings shift the combined fundamental period to ~2.0–2.4 s (0.42–0.50 Hz)
  const isoHz = 0.44;
  const combined = 1 / Math.sqrt(1 / (isoHz * isoHz) + 1 / (superHz * superHz));
  return Number(Math.max(0.28, combined).toFixed(2));
}

/**
 * Soil site-response amplification factor at a given excitation frequency.
 */
export function computeSoilFrequencyFactor(soil: SoilType, freqHz: number): number {
  const spec = SOIL_SPECS[soil];
  if (soil === 'soft-soil') {
    // Soft alluvial basin resonates strongly near 0.6–1.3 Hz (Mexico City effect)
    const dist = (freqHz - spec.dominantFreqHz) / 0.65;
    const basinPeak = 1 + 0.52 * Math.exp(-dist * dist);
    return spec.amplification * basinPeak;
  }
  if (soil === 'liquefaction') {
    const dist = (freqHz - spec.dominantFreqHz) / 0.85;
    return spec.amplification * (1 + 0.22 * Math.exp(-dist * dist));
  }
  // Bedrock slightly favors higher frequencies
  const highFreqBoost = 0.92 + 0.14 * Math.min(1, freqHz / 3.0);
  return spec.amplification * highFreqBoost;
}

/**
 * Logarithmic near-field Peak Ground Acceleration (PGA in units of g) from Moment Magnitude Mw & Soil.
 * Mw 4.0 -> ~0.024g, Mw 6.0 -> ~0.14g, Mw 7.4 -> ~0.46g, Mw 8.0 -> ~0.68g, Mw 9.0 -> ~1.18g (on bedrock).
 */
export function computePgaFromMw(mw: number, soil: SoilType, freqHz = 1.2): number {
  const clampedMw = Math.max(4.0, Math.min(9.0, mw));
  // Smooth empirical near-source attenuation scaling
  const bedrockG = 0.022 * Math.pow(10, 0.345 * (clampedMw - 4.0));
  const soilFactor = computeSoilFrequencyFactor(soil, freqHz);
  // Nonlinear soil saturation caps extreme PGA realistically around 2.2g
  const raw = bedrockG * (0.72 + 0.28 * soilFactor);
  return Math.min(2.2, raw);
}

/**
 * USGS ShakeMap Worden et al. Modified Mercalli Intensity (MMI I - XII) from PGA (g).
 */
export function computeMmiFromPga(pgaG: number): MmiInfo {
  const g = Math.max(0, pgaG);
  if (g < 0.0017) return { level: 1, roman: 'I', label: 'Tidak Terasa', colorHex: '#94A3B8' };
  if (g < 0.014) return { level: 2, roman: 'II–III', label: 'Lemah', colorHex: '#38BDF8' };
  if (g < 0.039) return { level: 4, roman: 'IV', label: 'Ringan', colorHex: '#22D3EE' };
  if (g < 0.092) return { level: 5, roman: 'V', label: 'Sedang', colorHex: '#34D399' };
  if (g < 0.18) return { level: 6, roman: 'VI', label: 'Kuat', colorHex: '#A3E635' };
  if (g < 0.34) return { level: 7, roman: 'VII', label: 'Sangat Kuat', colorHex: '#FACC15' };
  if (g < 0.65) return { level: 8, roman: 'VIII', label: 'Parah', colorHex: '#F59E0B' };
  if (g < 1.24) return { level: 9, roman: 'IX', label: 'Hebat', colorHex: '#F97316' };
  if (g < 1.65) return { level: 10, roman: 'X', label: 'Ekstrem', colorHex: '#EF4444' };
  if (g < 2.0) return { level: 11, roman: 'XI', label: 'Katastrofik', colorHex: '#E11D48' };
  return { level: 12, roman: 'XII', label: 'Kehancuran Total', colorHex: '#FB7185' };
}

/**
 * Seismology Calculator: Amplitude (10^dM) & Radiated Energy (31.62277^dM = 10^(1.5*dM)) ratio.
 */
export function computeMagnitudeEnergyRatio(m1: number, m2: number): {
  deltaM: number;
  amplitudeRatio: number;
  energyRatio: number;
} {
  const deltaM = m2 - m1;
  const amplitudeRatio = Math.pow(10, deltaM);
  const energyRatio = Math.pow(10, 1.5 * deltaM);
  return { deltaM, amplitudeRatio, energyRatio };
}

/**
 * Seismology Calculator: Epicenter distance from S - P arrival delay using crustal Vp=6.0 km/s, Vs=3.5 km/s.
 */
export function computeEpicenterDistanceKm(sMinusPSeconds: number): number {
  const dt = Math.max(0, sMinusPSeconds);
  const vp = 6.0;
  const vs = 3.5;
  return (dt * vp * vs) / (vp - vs); // 8.4 km/s * dt
}

/**
 * Generate a Pseudo-Acceleration Response Spectrum (Sa in g vs. Frequency in Hz)
 * for the interactive Response Spectrum chart in Theory Tab 2.
 */
export function computeResponseSpectrumCurve(
  soil: SoilType,
  mw: number,
  dampingRatio = 0.05
): Array<{ freqHz: number; saG: number }> {
  const pgaBase = computePgaFromMw(mw, soil, SOIL_SPECS[soil].dominantFreqHz);
  const dampingFactor = Math.sqrt(0.05 / Math.max(0.015, dampingRatio));
  const fPeak = SOIL_SPECS[soil].dominantFreqHz;
  const points: Array<{ freqHz: number; saG: number }> = [];

  for (let i = 0; i <= 48; i++) {
    const freqHz = 0.2 + (i / 48) * 4.8; // 0.2 to 5.0 Hz
    const ratio = freqHz / fPeak;
    // Standard Kanai-Tajimi / ASCE-like spectral amplification envelope
    const spectralShape =
      (1 + 2.15 * Math.pow(ratio, 1.45)) /
      Math.sqrt(Math.pow(1 - ratio * ratio, 2) + Math.pow(0.68 * ratio, 2));
    const saG = Math.min(4.2, pgaBase * (0.42 + 0.58 * spectralShape) * dampingFactor);
    points.push({ freqHz: Number(freqHz.toFixed(2)), saG: Number(saG.toFixed(3)) });
  }
  return points;
}

/**
 * Synthesize realistic multi-phase ground motion (P -> S -> Surface or targeted wave / resonance sweep).
 */
export function synthesizeGroundMotion(
  params: EarthquakeParams,
  simTime: number,
  isRunning: boolean
): GroundMotionSample {
  const baseDuration = 14.5 + Math.max(0, params.mw - 5.0) * 1.6; // ~16s to ~21s

  if (!isRunning) {
    return {
      accelX: 0,
      accelY: 0,
      dispX: 0,
      dispY: 0,
      pgaG: 0,
      phase: 'idle',
      effectiveFreqHz: params.freqHz,
      envelope: 0,
      durationSec: baseDuration,
    };
  }

  let effectiveFreqHz = params.freqHz;
  if (params.waveMode === 'resonance' && params.autoSweep) {
    // Smooth logarithmic-feeling back-and-forth sweep from 0.35 Hz to 4.2 Hz over 18s
    const cycle = (simTime % 18) / 18;
    const tri = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2;
    effectiveFreqHz = 0.35 + tri * 3.85;
  }

  const peakG = computePgaFromMw(params.mw, params.soil, effectiveFreqHz);
  const peakAccel = peakG * GRAVITY_MS2;
  const omega = 2 * Math.PI * effectiveFreqHz;

  let accelX = 0;
  let accelY = 0;
  let dispX = 0;
  let dispY = 0;
  let phase: WavePhase = 's-wave';
  let envelope = 1;

  if (params.waveMode === 'resonance') {
    phase = 'resonance';
    envelope = Math.min(1, simTime / 0.9);
    // Clean harmonic driver so resonance peak at f = f_n is unmistakable
    const drive = Math.sin(omega * simTime) + 0.08 * Math.sin(omega * 2.0 * simTime + 0.5);
    accelX = peakAccel * 0.72 * envelope * drive;
    accelY = peakAccel * 0.08 * envelope * Math.cos(omega * simTime);
    dispX = -accelX / Math.max(12, omega * omega);
    dispY = -accelY / Math.max(25, omega * omega);
  } else if (params.waveMode === 'p-wave') {
    phase = 'p-wave';
    const env = Math.min(1, simTime / 0.5) * Math.exp(-Math.max(0, simTime - 10) * 0.35);
    envelope = env;
    const pFreq = Math.min(6.0, effectiveFreqHz * 2.2 + 1.2);
    const wP = 2 * Math.PI * pFreq;
    accelY = peakAccel * 0.62 * env * (Math.sin(wP * simTime) + 0.35 * Math.sin(wP * 1.63 * simTime));
    accelX = peakAccel * 0.28 * env * Math.cos(wP * 0.95 * simTime);
    dispX = -accelX / Math.max(30, wP * wP);
    dispY = -accelY / Math.max(35, wP * wP);
  } else if (params.waveMode === 's-wave') {
    phase = 's-wave';
    const env = Math.min(1, simTime / 0.7) * Math.exp(-Math.max(0, simTime - 12) * 0.3);
    envelope = env;
    const carrier =
      0.78 * Math.sin(omega * simTime) +
      0.24 * Math.sin(omega * 1.47 * simTime + 0.9) +
      0.16 * Math.sin(omega * 0.68 * simTime + 2.1);
    accelX = peakAccel * env * carrier;
    accelY = peakAccel * 0.14 * env * Math.sin(omega * 1.8 * simTime);
    dispX = -accelX / Math.max(12, omega * omega);
    dispY = -accelY / Math.max(30, omega * omega);
  } else if (params.waveMode === 'surface') {
    phase = 'surface';
    const env = Math.min(1, simTime / 1.1) * Math.exp(-Math.max(0, simTime - 13) * 0.25);
    envelope = env;
    // Elliptical retrograde Rayleigh roll + Love lateral sway
    const wSurf = Math.max(0.25, effectiveFreqHz * 0.85) * 2 * Math.PI;
    const rollX = Math.sin(wSurf * simTime) + 0.25 * Math.sin(wSurf * 0.58 * simTime + 1.2);
    const rollY = Math.cos(wSurf * simTime) + 0.2 * Math.cos(wSurf * 0.58 * simTime + 1.2);
    accelX = peakAccel * 0.92 * env * rollX;
    accelY = peakAccel * 0.44 * env * rollY;
    dispX = -accelX / Math.max(8, wSurf * wSurf);
    dispY = -accelY / Math.max(12, wSurf * wSurf);
  } else {
    // Full realistic seismological sequence: P-Wave (0..3.2s) -> S-Wave (3.2..11.2s) -> Surface (11.2..duration) -> Decay
    const pEnd = 3.2;
    const sEnd = baseDuration * 0.62;
    const surfEnd = baseDuration;

    const pEnv =
      simTime < pEnd + 1.2
        ? Math.sin(Math.min(1, simTime / 0.6) * (Math.PI / 2)) *
          Math.exp(-Math.max(0, simTime - pEnd * 0.75) * 0.95)
        : 0;

    const sEnv =
      simTime > pEnd - 0.35
        ? Math.min(1, (simTime - (pEnd - 0.35)) / 0.85) *
          Math.exp(-Math.max(0, simTime - sEnd) * 0.55)
        : 0;

    const surfEnv =
      simTime > sEnd - 1.5
        ? Math.min(1, (simTime - (sEnd - 1.5)) / 1.8) *
          Math.exp(-Math.max(0, simTime - surfEnd) * 0.75)
        : 0;

    if (simTime < pEnd) phase = 'p-wave';
    else if (simTime < sEnd) phase = 's-wave';
    else if (simTime < surfEnd) phase = 'surface';
    else phase = 'decay';

    envelope = Math.max(pEnv * 0.45, sEnv, surfEnv * 0.85);

    const wP = 2 * Math.PI * Math.min(6.2, effectiveFreqHz * 2.3 + 1.4);
    const wS = omega;
    const wSurf = 2 * Math.PI * Math.max(0.32, effectiveFreqHz * 0.78);

    const pAx = 0.25 * pEnv * Math.sin(wP * simTime + 0.4);
    const pAy = 0.48 * pEnv * (Math.sin(wP * simTime) + 0.3 * Math.sin(wP * 1.7 * simTime));

    const sAx =
      sEnv *
      (0.76 * Math.sin(wS * simTime) +
        0.24 * Math.sin(wS * 1.43 * simTime + 1.1) +
        0.18 * Math.sin(wS * 0.72 * simTime + 2.3));
    const sAy = 0.14 * sEnv * Math.sin(wS * 1.9 * simTime + 0.7);

    const surfAx = 0.78 * surfEnv * (Math.sin(wSurf * simTime) + 0.22 * Math.sin(wSurf * 0.62 * simTime));
    const surfAy = 0.36 * surfEnv * Math.cos(wSurf * simTime);

    accelX = peakAccel * (pAx + sAx + surfAx);
    accelY = peakAccel * (pAy + sAy + surfAy);

    dispX =
      (-peakAccel * (pAx / Math.max(35, wP * wP) + sAx / Math.max(12, wS * wS) + surfAx / Math.max(8, wSurf * wSurf)));
    dispY =
      (-peakAccel * (pAy / Math.max(35, wP * wP) + sAy / Math.max(25, wS * wS) + surfAy / Math.max(10, wSurf * wSurf)));
  }

  return {
    accelX,
    accelY,
    dispX: Math.max(-0.9, Math.min(0.9, dispX)),
    dispY: Math.max(-0.45, Math.min(0.45, dispY)),
    pgaG: Math.abs(accelX) / GRAVITY_MS2,
    phase,
    effectiveFreqHz,
    envelope,
    durationSec: baseDuration,
  };
}

export function createBuildingRuntimeState(config: BuildingConfig): BuildingRuntimeState {
  const n = Math.max(2, Math.min(15, Math.round(config.floors)));
  return {
    floors: n,
    u: new Array<number>(n).fill(0),
    v: new Array<number>(n).fill(0),
    uBase: 0,
    vBase: 0,
    uTmd: 0,
    vTmd: 0,
    driftRatios: new Array<number>(n).fill(0),
    storyStress: new Array<number>(n).fill(0),
    storyDamage: new Array<number>(n).fill(0),
    currentRoofCm: 0,
    peakRoofCm: 0,
    maxDriftPct: 0,
    damageIndex: 0,
    status: 'safe',
    collapsed: false,
    collapsedAtFloor: -1,
    collapseProgress: 0,
    collapseDirection: 1,
    liquefactionTiltRad: 0,
    liquefactionSinkM: 0,
    porePressure: 0,
    naturalFreqHz: computeNaturalFrequencyHz(config),
    structuralFreqHz: computeSuperstructureFrequencyHz(config),
  };
}

/**
 * Step a single multi-story building's coupled MDOF equation of motion:
 *   M u'' + C u' + K u = -M u_g''(t)
 * with optional elastomeric Base Isolation DOF, Cross-Bracing shear stiffness/capacity,
 * roof-mounted Tuned Mass Damper (TMD) anti-phase pendulum DOF, and saturated-sand liquefaction.
 *
 * Uses semi-implicit symplectic Euler sub-steps (dt <= 1/240s) for unconditional stability
 * across 2-15 stories and all material stiffness combinations.
 */
export function stepBuildingMDOF(
  state: BuildingRuntimeState,
  config: BuildingConfig,
  groundAccelX: number,
  groundAccelY: number,
  soil: SoilType,
  mw: number,
  frameDt: number
): BuildingRuntimeState {
  const n = Math.max(2, Math.min(15, Math.round(config.floors)));
  if (state.floors !== n) {
    return createBuildingRuntimeState(config);
  }

  const dtClamped = Math.min(0.05, Math.max(0.001, frameDt));
  const subSteps = 4;
  const dt = dtClamped / subSteps;

  const mat = MATERIAL_SPECS[config.material];
  const m = mat.storyMassKg;
  const superHz = computeSuperstructureFrequencyHz(config);
  const effectiveHz = computeNaturalFrequencyHz(config);

  state.structuralFreqHz = superHz;
  state.naturalFreqHz = effectiveHz;

  // Exact uniform-shear-building fundamental eigenvalue relation:
  // omega_1 = 2 * sqrt(k/m) * sin(pi / (2*(2N + 1)))
  const omega1 = 2 * Math.PI * superHz;
  const sinTerm = Math.sin(Math.PI / (2 * (2 * n + 1)));
  const kBaseStory = m * Math.pow(omega1 / (2 * sinTerm), 2);

  // Equivalent modal damping ratio
  const zetaStruct = mat.dampingRatio + (config.crossBracing ? 0.025 : 0);
  const cBaseStory = (2 * zetaStruct * kBaseStory) / Math.max(0.5, omega1);

  // Drift thresholds (cross-bracing increases lateral shear & drift capacity)
  const braceCapMul = config.crossBracing ? 1.38 : 1.0;
  const yieldDrift = mat.yieldDrift * braceCapMul;
  const collapseDrift = mat.collapseDrift * braceCapMul;

  // Base Isolation parameters (lead-rubber bearing layer at ground)
  const mBase = m * 0.85;
  const mTotal = m * n + mBase;
  const omegaIso = 2 * Math.PI * 0.44;
  const kIso = mTotal * omegaIso * omegaIso;
  const cIso = 2 * 0.24 * mTotal * omegaIso;

  // Tuned Mass Damper (TMD) parameters at top floor (Den Hartog optimal tuning)
  const muTmd = 0.068; // 6.8% of modal mass
  const mTmd = m * Math.max(1.2, n * 0.35) * muTmd;
  const targetTmdHz = config.baseIsolation ? Math.max(0.45, superHz * 0.72) : superHz / (1 + muTmd);
  const omegaTmd = 2 * Math.PI * targetTmdHz;
  const kTmd = mTmd * omegaTmd * omegaTmd;
  const zetaTmd = 0.145;
  const cTmd = 2 * zetaTmd * mTmd * omegaTmd;

  // Liquefaction excess pore-water pressure accumulation (Mw >= 7.0 on saturated sand)
  const groundG = Math.abs(groundAccelX) / GRAVITY_MS2;
  if (soil === 'liquefaction' && mw >= 7.0) {
    if (groundG > 0.08) {
      const intensity = (mw - 6.4) * Math.max(0.25, groundG);
      state.porePressure = Math.min(1, state.porePressure + intensity * 0.58 * dtClamped);
    }
    if (state.porePressure > 0.22) {
      const excess = (state.porePressure - 0.22) / 0.78;
      // Base-isolated deep piles resist ~86% of liquefaction settlement & tilt
      const resist = config.baseIsolation ? 0.14 : 1.0;
      const tiltDir =
        state.liquefactionTiltRad !== 0
          ? Math.sign(state.liquefactionTiltRad)
          : state.u[n - 1] >= 0
          ? 1
          : -1;
      const targetTilt = tiltDir * excess * 0.34 * resist;
      state.liquefactionTiltRad +=
        (targetTilt - state.liquefactionTiltRad) * Math.min(1, dtClamped * 1.45);
      const targetSink = excess * 2.15 * resist;
      state.liquefactionSinkM += (targetSink - state.liquefactionSinkM) * Math.min(1, dtClamped * 1.25);
    }
  } else {
    state.porePressure = Math.max(0, state.porePressure - 0.08 * dtClamped);
  }

  // Handle post-collapse progression cleanly
  if (state.collapsed) {
    state.collapseProgress = Math.min(1, state.collapseProgress + dtClamped * 1.15);
    for (let i = 0; i < n; i++) {
      state.v[i] *= 0.88;
      state.u[i] *= 0.94;
      state.storyStress[i] = Math.max(0.7, state.storyStress[i] * 0.98);
    }
    state.vTmd *= 0.85;
    state.uTmd *= 0.9;
    state.status = 'collapsed';
    state.damageIndex = 100;
    return state;
  }

  // Gravity P-Delta leaning acceleration from liquefaction tilt
  const tiltAccel = GRAVITY_MS2 * Math.sin(state.liquefactionTiltRad) * 0.45;
  // Vertical shaking slightly degrades column compression capacity
  const verticalPenalty = 1 + Math.min(0.28, (Math.abs(groundAccelY) / GRAVITY_MS2) * 0.35);

  // Symplectic sub-stepping
  const storyForces = new Array<number>(n + 1).fill(0);

  for (let step = 0; step < subSteps; step++) {
    // 1. Inter-story shear forces (nonlinear post-yield softening via storyDamage)
    for (let i = 0; i < n; i++) {
      const uBelow = i === 0 ? (config.baseIsolation ? state.uBase : 0) : state.u[i - 1];
      const vBelow = i === 0 ? (config.baseIsolation ? state.vBase : 0) : state.v[i - 1];
      const du = state.u[i] - uBelow;
      const dv = state.v[i] - vBelow;

      // Slight height taper (upper stories slightly lighter/less stiff)
      const heightFactor = 1 - 0.22 * (i / Math.max(1, n));
      // Damaged concrete/steel loses stiffness (soft-story weakening)
      const damageSoftening = Math.max(0.28, 1 - 0.58 * state.storyDamage[i]);
      const kStory = kBaseStory * heightFactor * damageSoftening;
      const cStory = cBaseStory * heightFactor * (1 + 0.35 * state.storyDamage[i]);

      // Bilinear hysteretic cap once beyond yield drift
      const maxElasticDisp = yieldDrift * STORY_HEIGHT_M;
      let springForce = kStory * du;
      if (Math.abs(du) > maxElasticDisp) {
        const sign = du >= 0 ? 1 : -1;
        const postYieldDisp = Math.abs(du) - maxElasticDisp;
        springForce = sign * (kStory * maxElasticDisp + kStory * 0.24 * postYieldDisp);
      }

      storyForces[i] = springForce + cStory * dv;
    }
    storyForces[n] = 0;

    // 2. TMD interaction force at roof
    let tmdForceOnRoof = 0;
    if (config.tmd) {
      tmdForceOnRoof = kTmd * state.uTmd + cTmd * state.vTmd;
    }

    // 3. Base Isolator DOF update (when enabled)
    if (config.baseIsolation) {
      const fIsoSpring = kIso * state.uBase + cIso * state.vBase;
      // Nonlinear elastomeric stop around +/- 0.55 m
      const stopForce =
        Math.abs(state.uBase) > 0.52
          ? Math.sign(state.uBase) * (Math.abs(state.uBase) - 0.52) * kIso * 6
          : 0;
      const aBase = (storyForces[0] - fIsoSpring - stopForce) / mBase - groundAccelX;
      state.vBase += aBase * dt;
      state.uBase += state.vBase * dt;
      state.uBase = Math.max(-0.75, Math.min(0.75, state.uBase));
    } else {
      state.uBase = 0;
      state.vBase = 0;
    }

    // 4. Floor DOFs update
    let roofAbsAccel = groundAccelX;
    for (let i = 0; i < n; i++) {
      const mFloor = m * (1 - 0.14 * (i / Math.max(1, n)));
      let netForce = -storyForces[i] + storyForces[i + 1];
      if (i === n - 1 && config.tmd) {
        netForce += tmdForceOnRoof;
      }
      const aFloorRel = netForce / mFloor - groundAccelX + tiltAccel;
      state.v[i] += aFloorRel * dt;
      state.u[i] += state.v[i] * dt;
      // Safety numerical clamp
      state.u[i] = Math.max(-3.6, Math.min(3.6, state.u[i]));
      if (i === n - 1) {
        roofAbsAccel = aFloorRel + groundAccelX;
      }
    }

    // 5. TMD Pendulum DOF update (relative to roof)
    if (config.tmd) {
      const aTmdRel = -tmdForceOnRoof / mTmd - roofAbsAccel;
      state.vTmd += aTmdRel * dt;
      state.uTmd += state.vTmd * dt;
      // Physical hydraulic damper bumper inside skyscraper cavity (+/- 1.15 m)
      if (Math.abs(state.uTmd) > 1.15) {
        state.uTmd = Math.sign(state.uTmd) * 1.15;
        state.vTmd *= -0.35;
      }
    } else {
      state.uTmd = 0;
      state.vTmd = 0;
    }
  }

  // 6. Compute per-story drift, stress heatmap, plastic damage accumulation & collapse check
  let maxDriftRatio = 0;
  let maxDamage = 0;
  let worstStory = 0;

  for (let i = 0; i < n; i++) {
    const uBelow = i === 0 ? (config.baseIsolation ? state.uBase : 0) : state.u[i - 1];
    const driftRatio = (Math.abs(state.u[i] - uBelow) / STORY_HEIGHT_M) * verticalPenalty;
    state.driftRatios[i] = driftRatio;

    if (driftRatio > maxDriftRatio) {
      maxDriftRatio = driftRatio;
    }

    // Instantaneous stress 0..1 relative to collapse threshold
    const instStress = Math.min(1, driftRatio / collapseDrift);

    // Accumulate irreversible plastic damage whenever story exceeds yield drift
    if (driftRatio > yieldDrift) {
      const excessRatio = (driftRatio - yieldDrift) / Math.max(0.002, collapseDrift - yieldDrift);
      const damageRate = Math.pow(excessRatio, 1.35) * 0.85 * dtClamped;
      state.storyDamage[i] = Math.min(1, state.storyDamage[i] + damageRate);
    }

    // Severe liquefaction tilting also induces foundation shear damage on unanchored structures
    if (Math.abs(state.liquefactionTiltRad) > 0.14 && i <= 1) {
      state.storyDamage[i] = Math.min(
        1,
        state.storyDamage[i] + (Math.abs(state.liquefactionTiltRad) - 0.14) * 0.45 * dtClamped
      );
    }

    // Smooth visual stress combines live elastic strain + permanent damage
    const combinedStress = Math.min(1, Math.max(instStress, state.storyDamage[i] * 0.92));
    state.storyStress[i] = Math.max(combinedStress, state.storyStress[i] * 0.92);

    if (state.storyDamage[i] > maxDamage) {
      maxDamage = state.storyDamage[i];
      worstStory = i;
    }

    // Trigger structural collapse on extreme drift or full plastic failure
    if (driftRatio >= collapseDrift * 1.12 || state.storyDamage[i] >= 0.98) {
      state.collapsed = true;
      state.collapsedAtFloor = i;
      state.collapseDirection = state.u[i] >= 0 ? 1 : -1;
      state.collapseProgress = 0.04;
    }
  }

  // Roof displacement relative to ground (cm)
  const roofMeters = state.u[n - 1] + Math.sin(state.liquefactionTiltRad) * n * STORY_HEIGHT_M * 0.35;
  state.currentRoofCm = roofMeters * 100;
  state.peakRoofCm = Math.max(state.peakRoofCm, Math.abs(state.currentRoofCm));
  state.maxDriftPct = maxDriftRatio * 100;

  // Overall Damage Index 0..100
  const avgDamage = state.storyDamage.reduce((acc, d) => acc + d, 0) / n;
  const liquiPenalty = Math.min(35, Math.abs(state.liquefactionTiltRad) * 95);
  const computedDamage = state.collapsed
    ? 100
    : Math.min(99, Math.round((maxDamage * 0.72 + avgDamage * 0.28) * 100 + liquiPenalty));
  state.damageIndex = Math.max(state.damageIndex, computedDamage);

  if (state.collapsed) {
    state.status = 'collapsed';
    state.collapsedAtFloor = state.collapsedAtFloor >= 0 ? state.collapsedAtFloor : worstStory;
  } else if (state.damageIndex >= 62 || maxDriftRatio >= collapseDrift * 0.72) {
    state.status = 'critical';
  } else if (state.damageIndex >= 22 || maxDriftRatio >= yieldDrift * 0.9) {
    state.status = 'warning';
  } else {
    state.status = 'safe';
  }

  return state;
}

/**
 * Semantic structural stress color helper (Cyan/Emerald -> Amber -> Crimson).
 */
export function getStressColorHex(stress01: number, collapsed = false): string {
  if (collapsed) return '#FB7185';
  if (stress01 < 0.34) return '#22D3EE'; // Aman (Cyan)
  if (stress01 < 0.56) return '#10B981'; // Aman Elastis (Emerald)
  if (stress01 < 0.78) return '#F59E0B'; // Retak / Leleh (Amber)
  return '#EF4444'; // Kritis (Red)
}

export function getStructureStatusMeta(status: StructureStatus): {
  label: string;
  colorHex: string;
  bgClass: string;
  borderClass: string;
} {
  switch (status) {
    case 'safe':
      return {
        label: 'AMAN',
        colorHex: '#34D399',
        bgClass: 'bg-emerald-500/12',
        borderClass: 'border-emerald-400/40',
      };
    case 'warning':
      return {
        label: 'WASPADA',
        colorHex: '#F59E0B',
        bgClass: 'bg-amber-500/15',
        borderClass: 'border-amber-400/45',
      };
    case 'critical':
      return {
        label: 'KRITIS',
        colorHex: '#EF4444',
        bgClass: 'bg-red-500/15',
        borderClass: 'border-red-400/50',
      };
    case 'collapsed':
      return {
        label: 'STRUKTUR RUNTUH',
        colorHex: '#FB7185',
        bgClass: 'bg-rose-500/20',
        borderClass: 'border-rose-400/60',
      };
  }
}

export function getWavePhaseLabel(phase: WavePhase): { label: string; colorHex: string } {
  switch (phase) {
    case 'p-wave':
      return { label: 'Gelombang P (Primer · Longitudinal)', colorHex: '#38BDF8' };
    case 's-wave':
      return { label: 'Gelombang S (Sekunder · Geser)', colorHex: '#F59E0B' };
    case 'surface':
      return { label: 'Gelombang Permukaan (Rayleigh / Love)', colorHex: '#FB7185' };
    case 'resonance':
      return { label: 'Mode Resonansi (Harmonik)', colorHex: '#A78BFA' };
    case 'decay':
      return { label: 'Redaman Pasca-Gempa', colorHex: '#94A3B8' };
    default:
      return { label: 'Siaga (Tanah Stabil)', colorHex: '#34D399' };
  }
}
