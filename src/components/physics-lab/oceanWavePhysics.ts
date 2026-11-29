/**
 * Pure Ocean Hydrodynamics & Rogue Wave Physics Engine (2D & 3D Unified).
 *
 * Grounded in:
 *  - Airy Linear Wave Theory & Dispersion: ω² = g·k·tanh(k·d)
 *  - Green's Law Coastal Shoaling: H / H₀ = (d₀ / d)^(1/4)
 *  - Dispersive Focusing (deep-water frequency chirp focusing into a wall of water)
 *  - Benjamin–Feir Modulational Instability (Peregrine breather nonlinear amplification)
 *  - Crossing Seas (±45° Draupner Wave 1995, McAllister et al. 2019 JFM) & Rogue Hole inversion
 *  - Rayleigh Wave Height Distribution: p(H) = (4H / Hs²) · exp(-2(H/Hs)²)
 *  - Wave Energy Density: E = (1/8) · ρ · g · H²
 */

export type OceanWaveMode =
  | 'swell'
  | 'tsunami'
  | 'dispersive'
  | 'benjamin_feir'
  | 'crossing_seas';

export type OceanPresetId =
  | 'oil_rig'
  | 'sampan'
  | 'cargo_ship'
  | 'island_lighthouse'
  | 'custom';

export interface OceanModeSpec {
  id: OceanWaveMode;
  label: string;
  shortLabel: string;
  subtitle: string;
  badgeText: string;
}

export const OCEAN_WAVE_MODES: OceanModeSpec[] = [
  {
    id: 'crossing_seas',
    label: 'Crossing Seas (±45° Draupner) & Rogue Hole',
    shortLabel: 'Crossing Seas (Draupner)',
    subtitle:
      'Dua badai bersilangan membentuk pola papan catur yang melampaui batas pecah gelombang hingga 25–35 m',
    badgeText: 'Draupner 1995 · 25,6 m',
  },
  {
    id: 'swell',
    label: 'Gelombang Laut Normal & Badai (Swell)',
    shortLabel: 'Swell & Orbit Partikel',
    subtitle:
      'Angin badai & kedalaman laut; orbit partikel melingkar di laut dalam vs elips pipih & pecah di pantai',
    badgeText: 'Teori Airy',
  },
  {
    id: 'tsunami',
    label: 'Tsunami & Coastal Shoaling',
    shortLabel: 'Tsunami Shoaling',
    subtitle:
      'Gelombang 1 m super panjang melaju cepat di laut dalam lalu memadat menjadi dinding 20–30 m di pantai',
    badgeText: 'Hukum Green d⁻¹/⁴',
  },
  {
    id: 'dispersive',
    label: 'Dispersive Focusing (Fokus Dispersif)',
    shortLabel: 'Fokus Dispersif',
    subtitle:
      'Gelombang pendek lambat disusul gelombang panjang cepat sehingga menumpuk serentak di satu titik fokus',
    badgeText: 'Dispersi ω² = gk',
  },
  {
    id: 'benjamin_feir',
    label: 'Benjamin–Feir Instability (Non-Linear)',
    shortLabel: 'Benjamin–Feir',
    subtitle:
      'Puncak tinggi mempercepat lajunya dan "mencuri" energi gelombang tetangga hingga meledak menjadi puncak rogue',
    badgeText: 'Soliton Breather',
  },
];

export interface OceanPresetSpec {
  id: OceanPresetId;
  label: string;
  shortLabel: string;
  lengthM: number;
  heightM: number;
  isFixedStructure: boolean;
  humanDeckElevationM: number;
  description: string;
}

export const OCEAN_PRESETS: OceanPresetSpec[] = [
  {
    id: 'oil_rig',
    label: 'Offshore Oil Rig (Draupner Platform)',
    shortLabel: 'Draupner Oil Rig',
    lengthM: 42,
    heightM: 46,
    isFixedStructure: true,
    humanDeckElevationM: 21.5,
    description:
      'Anjungan gas Laut Utara bertopang kaki baja di dasar laut; ombak 8 m lewat di bawah, Rogue Wave 25,6 m menghantam dek.',
  },
  {
    id: 'sampan',
    label: 'Perahu Sampan / Nelayan (8 m)',
    shortLabel: 'Perahu Sampan',
    lengthM: 8.5,
    heightM: 2.6,
    isFixedStructure: false,
    humanDeckElevationM: 1.15,
    description:
      'Perahu kayu kecil yang terombang-ambing tajam — menegaskan skala gedung 9 lantai dari Rogue Wave 25 m.',
  },
  {
    id: 'cargo_ship',
    label: 'Kapal Kargo / Tanker Besar (85 m)',
    shortLabel: 'Kapal Kargo',
    lengthM: 85,
    heightM: 22,
    isFixedStructure: false,
    humanDeckElevationM: 12.2,
    description:
      'Kapal kontainer multi-dek dengan lambung baja, tumpukan peti kemas & anjungan komando yang menghadapi swell berat.',
  },
  {
    id: 'island_lighthouse',
    label: 'Pulau Kecil & Mercusuar (Pantai)',
    shortLabel: 'Pulau & Mercusuar',
    lengthM: 52,
    heightM: 34,
    isFixedStructure: true,
    humanDeckElevationM: 10.5,
    description:
      'Dasar laut melandai naik ke tebing pulau memicu shoaling ombak dan hempasan buih putih ke menara mercusuar.',
  },
];

export interface OceanSimParams {
  mode: OceanWaveMode;
  /** Significant Wave Height Hs in meters (2..15 m) */
  significantHeightM: number;
  /** Wind speed / storm energy percentage (0..100%) */
  windEnergyPct: number;
  /** Offshore water depth in meters (5..200 m) */
  waterDepthM: number;
  /** Crossing swell angle θ in degrees (0..90°, default 45°) */
  crossingAngleDeg: number;
  /** Invert rogue focus into an abyssal Rogue Hole trough */
  rogueHoleMode: boolean;
  /** Show 2D Airy water particle orbital circles/ellipses */
  showParticleOrbits: boolean;
  /** Show 1.75 m human reference figure */
  showHumanScale: boolean;
  /** Seconds elapsed since user clicked "Picu Rogue Wave!" (null if idle) */
  roguePulseAgeSec: number | null;
}

export const DEFAULT_OCEAN_PARAMS: OceanSimParams = {
  mode: 'crossing_seas',
  significantHeightM: 11.8,
  windEnergyPct: 78,
  waterDepthM: 70,
  crossingAngleDeg: 45,
  rogueHoleMode: false,
  showParticleOrbits: true,
  showHumanScale: true,
  roguePulseAgeSec: null,
};

export interface SurfaceSample {
  /** Surface elevation η(x, z, t) in meters */
  y: number;
  /** Partial derivative ∂η/∂x (dimensionless slope) */
  dydx: number;
  /** Partial derivative ∂η/∂z (dimensionless slope) */
  dydz: number;
  /** Whitecap / breaking foam intensity in [0..1] */
  foam: number;
  /** Local seabed depth in meters (> 0) */
  localDepthM: number;
  /** Whether wave steepness exceeds Miche breaking threshold */
  isBreaking: boolean;
}

export interface AiryParticleOrbit {
  /** Normalized horizontal anchor u in [0..1] */
  u: number;
  /** Depth level zBelowM (positive downwards from mean sea level) */
  depthFraction: number;
  /** Horizontal semi-axis in meters */
  radiusXM: number;
  /** Vertical semi-axis in meters */
  radiusYM: number;
  /** Instantaneous particle horizontal offset in meters */
  dxM: number;
  /** Instantaneous particle vertical offset in meters */
  dyM: number;
  /** Ellipticity ratio radiusY / radiusX (1 = deep circle, < 0.5 = shallow flat ellipse) */
  circularity: number;
}

export interface VesselKinematics {
  heaveM: number;
  pitchRad: number;
  rollRad: number;
  deckClearanceM: number;
  isDeckSlammed: boolean;
  buoyancyForceKn: number;
  slamImpactKn: number;
}

export interface OceanTelemetry {
  crestMaxM: number;
  troughMinM: number;
  troughToPeakM: number;
  abnormalityIndex: number; // Hmax / Hs
  isRogueWave: boolean; // Hmax / Hs >= 2.0
  energyDensityKjM2: number; // (1/8) * rho * g * H^2 / 1000
  impactForceKn: number;
  phaseSpeedMs: number;
  wavelengthM: number;
  regimeLabel: string;
  vessel: VesselKinematics;
}

const GRAVITY = 9.81;
const SEAWATER_RHO = 1025; // kg/m^3

/**
 * Airy wave dispersion relation: ω² = g·k·tanh(k·d)
 */
export function computeAiryDispersion(
  wavelengthM: number,
  depthM: number
): {
  k: number;
  omega: number;
  phaseSpeedMs: number;
  groupSpeedMs: number;
  regime: 'deep' | 'intermediate' | 'shallow';
} {
  const safeLambda = Math.max(6, wavelengthM);
  const safeDepth = Math.max(1.5, depthM);
  const k = (2 * Math.PI) / safeLambda;
  const kd = k * safeDepth;
  const tanhKd = Math.tanh(kd);
  const omega = Math.sqrt(GRAVITY * k * tanhKd);
  const phaseSpeedMs = omega / k;
  const sinh2Kd = Math.sinh(Math.min(20, 2 * kd));
  const n = 0.5 * (1 + (2 * kd) / Math.max(1e-4, sinh2Kd));
  const groupSpeedMs = phaseSpeedMs * n;
  const ratio = safeDepth / safeLambda;
  const regime = ratio >= 0.5 ? 'deep' : ratio <= 0.05 ? 'shallow' : 'intermediate';
  return { k, omega, phaseSpeedMs, groupSpeedMs, regime };
}

/**
 * Green's Law coastal shoaling factor H / H0 = (d0 / d)^(1/4) with realistic saturation cap.
 */
export function computeShoalingFactor(localDepthM: number, deepDepthM: number): number {
  const dLocal = Math.max(1.8, localDepthM);
  const dDeep = Math.max(dLocal, deepDepthM);
  return Math.min(4.2, Math.pow(dDeep / dLocal, 0.25));
}

/**
 * Local seabed depth profile along xM in [-90..+90].
 * In Tsunami mode or Island preset, seabed rises steeply toward the right coast (+x).
 */
export function computeLocalDepthM(
  xM: number,
  params: OceanSimParams,
  presetId: OceanPresetId = 'oil_rig'
): number {
  const baseDepth = Math.max(5, Math.min(200, params.waterDepthM));
  if (params.mode === 'tsunami' || presetId === 'island_lighthouse') {
    // Rising continental shelf slope from x = -15m toward x = +75m
    const shelfT = Math.max(0, Math.min(1, (xM + 20) / 92));
    const smoothSlope = shelfT * shelfT * (3 - 2 * shelfT);
    const minCoastalDepth = params.mode === 'tsunami' ? 2.4 : 3.2;
    return baseDepth * (1 - smoothSlope) + minCoastalDepth * smoothSlope;
  }
  return baseDepth;
}

/**
 * Evaluate rogue pulse envelope triggered by "Picu Rogue Wave!" button.
 * Rises smoothly over 2.2s, peaks around t = 3.2s, and decays over 8.5s.
 */
export function evaluateRoguePulseEnvelope(pulseAgeSec: number | null): number {
  if (pulseAgeSec === null || pulseAgeSec < 0 || pulseAgeSec > 12) return 0;
  const peakT = 3.0;
  const sigma = pulseAgeSec < peakT ? 1.25 : 2.8;
  const d = (pulseAgeSec - peakT) / sigma;
  return Math.exp(-0.5 * d * d);
}

/**
 * Analytical ocean surface elevation η(x, z, t) in meters.
 */
export function evaluateOceanElevation(
  xM: number,
  zM: number,
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId = 'oil_rig'
): number {
  const hs = Math.max(2, Math.min(15, params.significantHeightM));
  const windFactor = 0.45 + (Math.max(0, Math.min(100, params.windEnergyPct)) / 100) * 0.95;
  const localDepth = computeLocalDepthM(xM, params, presetId);
  const pulseEnv = evaluateRoguePulseEnvelope(params.roguePulseAgeSec);
  const signRogue = params.rogueHoleMode ? -1 : 1;

  if (params.mode === 'tsunami') {
    // Deep ocean: 1.0 - 1.5 m high, ultra-long wavelength bulge moving fast
    // Coastal shoaling on +x: visibly slows down, wavelength compresses, height surges to 20 - 30 m
    const cycleSec = 13.5;
    const activeT =
      params.roguePulseAgeSec !== null && params.roguePulseAgeSec < 11
        ? params.roguePulseAgeSec * 1.15
        : timeSec % cycleSec;
    const progress = Math.min(1.05, activeT / 10.5);
    // Nonlinear travel position: fast in deep water (-75 -> +10), slows dramatically in shallow (+10 -> +58)
    const frontX = -78 + 136 * Math.pow(progress, 0.72);
    const shoalT = Math.max(0, Math.min(1, (xM + 10) / 72));
    const widthM = 34 * (1 - 0.68 * shoalT) + 6.5;
    const targetWallH = (16 + hs * 1.15) * (0.85 + 0.25 * windFactor);
    const baseDeepH = 1.15 + hs * 0.06;
    const localAmp = baseDeepH + (targetWallH - baseDeepH) * Math.pow(shoalT, 1.85);

    const dx = xM - frontX;
    // Asymmetric tsunami bore: steep front face, long trailing plateau
    const asymWidth = dx > 0 ? widthM * 0.52 : widthM * 1.35;
    const bore = localAmp * Math.exp(-Math.pow(dx / asymWidth, 2));
    // Preceding coastal drawback trough before tsunami arrival (classic real tsunami signature)
    const drawback =
      -localAmp * 0.24 * shoalT * Math.exp(-Math.pow((dx - widthM * 0.75) / (widthM * 0.55), 2));
    // Gentle background wind chop
    const chop =
      0.35 *
      Math.sin(0.14 * xM - 1.3 * timeSec + 0.04 * zM) *
      Math.cos(0.08 * zM + 0.4 * timeSec);
    return (bore + drawback) * signRogue + chop;
  }

  if (params.mode === 'dispersive') {
    // Deep-water dispersive focusing: short slow waves ahead, long fast waves catch up at x=0!
    // Focusing cycle repeats every 11s or locks to triggered pulse at t=3s
    const cycleT =
      params.roguePulseAgeSec !== null && params.roguePulseAgeSec < 10
        ? params.roguePulseAgeSec - 3.0
        : ((timeSec % 11.5) - 6.2);
    const focusX = 0;
    const components = [
      { lambda: 115, weight: 0.28 },
      { lambda: 86, weight: 0.26 },
      { lambda: 62, weight: 0.23 },
      { lambda: 44, weight: 0.21 },
      { lambda: 30, weight: 0.19 },
    ];
    let sum = 0;
    for (let i = 0; i < components.length; i++) {
      const c = components[i];
      const disp = computeAiryDispersion(c.lambda, localDepth);
      // All components hit phase = 0 simultaneously at x = focusX, cycleT = 0!
      const phase = disp.k * (xM - focusX) - disp.omega * cycleT;
      const groupDist = xM - focusX - disp.groupSpeedMs * cycleT * 0.45;
      const packetEnv = Math.exp(-Math.pow(groupDist / 52, 2));
      sum += c.weight * Math.cos(phase) * (0.45 + 0.75 * packetEnv);
    }
    const transverse = Math.exp(-Math.pow(zM / 55, 2));
    const ampScale = hs * (0.98 + 0.22 * windFactor + 0.48 * pulseEnv);
    return sum * ampScale * (0.4 + 0.6 * transverse) * signRogue;
  }

  if (params.mode === 'benjamin_feir') {
    // Benjamin-Feir modulational instability (Peregrine Breather soliton envelope)
    const carrierLambda = 54;
    const disp = computeAiryDispersion(carrierLambda, localDepth);
    const cycleTau =
      params.roguePulseAgeSec !== null && params.roguePulseAgeSec < 10
        ? (params.roguePulseAgeSec - 3.0) * 0.75
        : Math.sin(timeSec * 0.42) * 2.2;
    const xi = xM / 22;
    // Peregrine breather amplitude amplification: peaks at 3x background when xi=0, tau=0
    const denom = 1 + 4 * xi * xi + 4 * cycleTau * cycleTau;
    const breatherReal = 1 - (4 * (1 + 2 * 0)) / denom;
    const breatherImag = (-8 * cycleTau) / denom;
    const breatherAmp = Math.hypot(breatherReal, breatherImag); // 1.0 far away -> 3.0 at core!
    const carrierPhase = disp.k * xM - disp.omega * timeSec * 0.95;
    // Slight Stokes 2nd-order crest sharpening (sharper crests, flatter troughs)
    const baseWave =
      Math.cos(carrierPhase) + 0.18 * Math.cos(2 * carrierPhase) * (0.6 + 0.4 * windFactor);
    const zMod = 0.78 + 0.22 * Math.cos(0.055 * zM - 0.35 * timeSec);
    const baseAmp = hs * (0.42 + 0.14 * windFactor + 0.18 * pulseEnv);
    // Notice energy stealing: neighboring waves dip right beside the breather peak
    const signFlip = breatherReal < 0 ? -1 : 1;
    return baseAmp * breatherAmp * baseWave * zMod * signFlip * signRogue;
  }

  if (params.mode === 'crossing_seas') {
    // Crossing Seas (±θ/2, default 45° total angle — 1995 Draupner Wave, McAllister et al. 2019)
    const halfAngleRad = ((Math.max(0, Math.min(90, params.crossingAngleDeg)) * 0.5) * Math.PI) / 180;
    const cosA = Math.cos(halfAngleRad);
    const sinA = Math.sin(halfAngleRad);
    const lambda1 = 64;
    const lambda2 = 58;
    const d1 = computeAiryDispersion(lambda1, localDepth);
    const d2 = computeAiryDispersion(lambda2, localDepth);

    const s1 = xM * cosA + zM * sinA;
    const s2 = xM * cosA - zM * sinA;

    // Two energetic storm wave trains creating a 3D checkerboard / diamond interference sea
    const train1 =
      Math.cos(d1.k * s1 - d1.omega * timeSec * 0.9) +
      0.24 * Math.cos(d1.k * 1.48 * s1 - d1.omega * 1.25 * timeSec + 0.8) +
      0.14 * Math.cos(2 * (d1.k * s1 - d1.omega * timeSec * 0.9));

    const train2 =
      Math.cos(d2.k * s2 - d2.omega * timeSec * 0.94 + 0.35) +
      0.22 * Math.cos(d2.k * 1.38 * s2 - d2.omega * 1.18 * timeSec - 0.6) +
      0.14 * Math.cos(2 * (d2.k * s2 - d2.omega * timeSec * 0.94 + 0.35));

    // Crossing angle nonlinear boost (peaks near 45°–60° where breaking is suppressed)
    const angleEfficiency = 0.72 + 0.38 * Math.sin(halfAngleRad * 2);
    const baseAmp = hs * 0.34 * (0.7 + 0.5 * windFactor) * angleEfficiency;
    const baseSea = baseAmp * (train1 + train2);

    // Focused Draupner-style rogue spike (auto-periodic mild peak + massive constructive peak on "Picu Rogue Wave!")
    const autoFocus = Math.pow(Math.max(0, Math.sin(timeSec * 0.32 - 0.5)), 6) * 0.45;
    const rogueStrength = Math.max(autoFocus, pulseEnv);
    const focusRadius = Math.hypot(xM * 0.85, zM * 0.85);
    const coreEnv = Math.exp(-Math.pow(focusRadius / 15.5, 2));
    // Constructive phase-locking at focal core prevents accidental destructive cancellation during rogue trigger
    const focusedBaseSea = baseSea * (1 - 0.65 * rogueStrength * coreEnv);
    const draupnerSpike =
      signRogue *
      rogueStrength *
      hs *
      (1.58 + 0.42 * angleEfficiency) *
      coreEnv *
      Math.cos(0.1 * xM * cosA) *
      Math.cos(0.1 * zM * Math.max(0.25, sinA));

    // Preceding/surrounding compensating deep troughs (Three Sisters / Draupner trough)
    const sideTroughs =
      -signRogue *
      rogueStrength *
      hs *
      0.56 *
      Math.exp(-Math.pow((focusRadius - 21) / 9.5, 2));

    return focusedBaseSea + draupnerSpike + sideTroughs;
  }

  // Default: Wind-Driven Swell (Airy + Stokes steepening + shallow shoaling)
  const shoal = computeShoalingFactor(localDepth, Math.max(80, params.waterDepthM));
  const lambdaMain = 56 * (0.72 + 0.45 * (localDepth / 120));
  const dMain = computeAiryDispersion(lambdaMain, localDepth);
  const dSec = computeAiryDispersion(lambdaMain * 0.58, localDepth);
  const amp = hs * 0.44 * (0.65 + 0.55 * windFactor) * Math.min(1.65, shoal);

  const ph1 = dMain.k * xM - dMain.omega * timeSec * 0.95 + 0.015 * zM;
  const ph2 = dSec.k * (xM * 0.94 + zM * 0.34) - dSec.omega * timeSec * 1.15 + 1.1;
  // Shallow-water asymmetric steepening (higher narrower crests, broader flat troughs)
  const shallowSteepness = Math.max(0.12, Math.min(0.42, 16 / Math.max(6, localDepth)));
  const swell =
    amp *
    (Math.cos(ph1) +
      shallowSteepness * Math.cos(2 * ph1) +
      0.26 * Math.cos(ph2) +
      0.12 * Math.sin(0.22 * xM - 1.9 * timeSec + 0.09 * zM));

  // Optional triggered rogue wave packet inside swell mode
  const rogueSpike =
    pulseEnv > 0.01
      ? signRogue *
        pulseEnv *
        hs *
        1.15 *
        Math.exp(-Math.pow(xM / 16, 2) - Math.pow(zM / 28, 2)) *
        Math.cos(dMain.k * xM * 0.7)
      : 0;

  return swell + rogueSpike;
}

/**
 * Sample full surface elevation, gradient (for buoyancy pitch/roll & 3D normals), and foam intensity.
 */
export function sampleOceanSurface(
  xM: number,
  zM: number,
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId = 'oil_rig'
): SurfaceSample {
  const eps = 0.65;
  const y = evaluateOceanElevation(xM, zM, timeSec, params, presetId);
  const yXp = evaluateOceanElevation(xM + eps, zM, timeSec, params, presetId);
  const yXm = evaluateOceanElevation(xM - eps, zM, timeSec, params, presetId);
  const yZp = evaluateOceanElevation(xM, zM + eps, timeSec, params, presetId);
  const yZm = evaluateOceanElevation(xM, zM - eps, timeSec, params, presetId);

  const dydx = (yXp - yXm) / (2 * eps);
  const dydz = (yZp - yZm) / (2 * eps);
  const slopeMag = Math.hypot(dydx, dydz);
  const localDepthM = computeLocalDepthM(xM, params, presetId);

  // Miche / McCowan breaking threshold: H / d > 0.78 or steepness > 0.34
  const depthRatio = Math.max(0, y * 1.45) / Math.max(2, localDepthM);
  const isBreaking = slopeMag > 0.32 || depthRatio > 0.62;
  const crestRatio = Math.max(0, y) / Math.max(3.5, params.significantHeightM * 0.9);
  const rawFoam =
    Math.max(0, slopeMag - 0.16) * 2.1 +
    Math.max(0, crestRatio - 0.55) * 0.95 +
    (depthRatio > 0.45 ? (depthRatio - 0.45) * 1.8 : 0);
  const foam = Math.max(0, Math.min(1, rawFoam));

  return { y, dydx, dydz, foam, localDepthM, isBreaking };
}

/**
 * Compute Airy water particle orbital paths for 2D visualization:
 * Circular in deep water (d / λ >= 0.5), progressively flattened horizontal ellipses in shallow water.
 */
export function sampleAiryParticleOrbits(
  timeSec: number,
  params: OceanSimParams,
  cols = 9,
  rows = 3
): AiryParticleOrbit[] {
  const depth = Math.max(5, params.waterDepthM);
  const wavelengthM = 58;
  const disp = computeAiryDispersion(wavelengthM, depth);
  const amp = Math.min(4.8, params.significantHeightM * 0.36);
  const orbits: AiryParticleOrbit[] = [];

  for (let r = 0; r < rows; r++) {
    const depthFraction = 0.18 + r * 0.3; // 0.18 (near surface), 0.48 (mid), 0.78 (near seabed)
    const zBelow = depthFraction * depth;
    const zCoord = -zBelow; // negative downwards in Airy convention
    const sinhKd = Math.sinh(Math.min(18, disp.k * depth));
    const coshTerm = Math.cosh(Math.min(18, disp.k * (zCoord + depth)));
    const sinhTerm = Math.sinh(Math.min(18, disp.k * (zCoord + depth)));

    const rawRadiusXM = amp * (coshTerm / Math.max(0.08, sinhKd));
    const rawRadiusYM = amp * (sinhTerm / Math.max(0.08, sinhKd));
    const capScale = rawRadiusXM > 4.6 ? 4.6 / rawRadiusXM : 1;
    const radiusXM = rawRadiusXM * capScale;
    const radiusYM = rawRadiusYM * capScale;
    const circularity = rawRadiusXM > 1e-4 ? Math.min(1, rawRadiusYM / rawRadiusXM) : 1;

    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5) / cols;
      const xM = (u - 0.5) * 140;
      const phase = disp.k * xM - disp.omega * timeSec * 0.95;
      orbits.push({
        u,
        depthFraction,
        radiusXM,
        radiusYM,
        dxM: -radiusXM * Math.sin(phase),
        dyM: radiusYM * Math.cos(phase),
        circularity,
      });
    }
  }

  return orbits;
}

/**
 * Compute instantaneous vessel/structure kinematics (heave, pitch, roll, impact force) & full Ocean HUD telemetry.
 */
export function computeOceanTelemetry(
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId
): OceanTelemetry {
  // Scan window [-72..+72] along centerline (plus cross-section in Crossing Seas) to measure instantaneous Hmax
  let crestMaxM = -999;
  let troughMinM = 999;
  const zOffsets = params.mode === 'crossing_seas' ? [-24, 0, 24] : [0];
  for (let zi = 0; zi < zOffsets.length; zi++) {
    const z = zOffsets[zi];
    for (let x = -72; x <= 72; x += 3) {
      const y = evaluateOceanElevation(x, z, timeSec, params, presetId);
      if (y > crestMaxM) crestMaxM = y;
      if (y < troughMinM) troughMinM = y;
    }
  }

  const troughToPeakM = Math.max(0.4, crestMaxM - troughMinM);
  const hs = Math.max(2, params.significantHeightM);
  const abnormalityIndex = troughToPeakM / hs;
  const isRogueWave = abnormalityIndex >= 2.0;

  // Wave Energy Density: E = (1/8) * rho * g * H^2  [J/m² -> kJ/m²]
  const energyDensityKjM2 = (0.125 * SEAWATER_RHO * GRAVITY * troughToPeakM * troughToPeakM) / 1000;

  // Dispersion speed & representative wavelength
  const repLambda = params.mode === 'tsunami' ? 280 : params.mode === 'crossing_seas' ? 62 : 56;
  const disp = computeAiryDispersion(repLambda, params.waterDepthM);

  // Sample surface at object location
  const objectX = presetId === 'island_lighthouse' ? 42 : 0;
  const centerSample = sampleOceanSurface(objectX, 0, timeSec, params, presetId);
  const presetMeta = OCEAN_PRESETS.find((p) => p.id === presetId) ?? OCEAN_PRESETS[0];

  let heaveM = 0;
  let pitchRad = 0;
  let rollRad = 0;
  let deckClearanceM = 18;
  let isDeckSlammed = false;
  let buoyancyForceKn = 0;
  let slamImpactKn = 0;

  if (presetId === 'oil_rig') {
    // Fixed seabed jacket platform: main cellar deck sits at +17.5 m above MSL (Draupner deck ~18 m)
    const deckHeightM = 17.5;
    deckClearanceM = deckHeightM - centerSample.y;
    isDeckSlammed = centerSample.y >= deckHeightM - 1.2;
    const uOrbital = disp.phaseSpeedMs * Math.min(0.95, Math.abs(centerSample.y) / 14);
    const jacketAreaM2 = 42;
    const deckSlamAreaM2 = isDeckSlammed ? 85 : 0;
    slamImpactKn =
      (0.5 * SEAWATER_RHO * uOrbital * uOrbital * (1.2 * jacketAreaM2 + 2.8 * deckSlamAreaM2)) /
      1000;
    buoyancyForceKn = slamImpactKn;
  } else if (presetId === 'island_lighthouse') {
    const cliffHeightM = 10.5;
    deckClearanceM = cliffHeightM - centerSample.y;
    isDeckSlammed = centerSample.y >= cliffHeightM - 1.5;
    const uWave = disp.phaseSpeedMs * Math.min(1.0, troughToPeakM / 18);
    slamImpactKn = (0.5 * SEAWATER_RHO * uWave * uWave * 2.2 * 64) / 1000;
    buoyancyForceKn = slamImpactKn;
  } else {
    // Floating vessels (Sampan, Cargo Ship, or Custom 2D/3D Upload)
    const halfLen = presetId === 'cargo_ship' ? 22 : presetId === 'sampan' ? 4.2 : 8.5;
    const halfBeam = presetId === 'cargo_ship' ? 6.5 : presetId === 'sampan' ? 1.8 : 3.5;
    const bowY = evaluateOceanElevation(objectX + halfLen, 0, timeSec, params, presetId);
    const sternY = evaluateOceanElevation(objectX - halfLen, 0, timeSec, params, presetId);
    const portY = evaluateOceanElevation(objectX, -halfBeam, timeSec, params, presetId);
    const stbdY = evaluateOceanElevation(objectX, halfBeam, timeSec, params, presetId);

    heaveM = (centerSample.y * 0.5 + (bowY + sternY) * 0.25);
    const rawPitch = Math.atan2(bowY - sternY, 2 * halfLen);
    const rawRoll = Math.atan2(stbdY - portY, 2 * halfBeam);
    // Sampan pitches dramatically; massive cargo ship damps short chop slightly
    const pitchGain = presetId === 'sampan' ? 1.05 : presetId === 'cargo_ship' ? 0.76 : 0.92;
    pitchRad = Math.max(-0.72, Math.min(0.72, rawPitch * pitchGain));
    rollRad = Math.max(-0.62, Math.min(0.62, rawRoll * pitchGain));

    const displacedVolumeM3 =
      presetId === 'cargo_ship' ? 6800 : presetId === 'sampan' ? 6.5 : 48;
    const dynamicFactor = 1 + Math.min(0.85, Math.abs(centerSample.dydx) * 1.6);
    buoyancyForceKn = (SEAWATER_RHO * GRAVITY * displacedVolumeM3 * dynamicFactor) / 1000;
    slamImpactKn =
      buoyancyForceKn * (0.14 + Math.min(0.75, Math.hypot(centerSample.dydx, centerSample.dydz) * 1.4));
    deckClearanceM = presetMeta.humanDeckElevationM;
    isDeckSlammed = Math.abs(pitchRad) > 0.36 || isRogueWave;
  }

  let regimeLabel = 'Gelombang Normal (Goldilocks)';
  if (params.rogueHoleMode && isRogueWave) {
    regimeLabel = 'ROGUE HOLE EKSTREM (Lembah Maut)';
  } else if (isRogueWave) {
    regimeLabel = 'ROGUE WAVE! (H_max ≥ 2·H_s)';
  } else if (params.mode === 'tsunami' && crestMaxM > 10) {
    regimeLabel = 'Tsunami Coastal Shoaling';
  } else if (abnormalityIndex >= 1.65) {
    regimeLabel = 'Badai Ekstrem (Mendekati Rogue)';
  }

  return {
    crestMaxM: Number(crestMaxM.toFixed(2)),
    troughMinM: Number(troughMinM.toFixed(2)),
    troughToPeakM: Number(troughToPeakM.toFixed(2)),
    abnormalityIndex: Number(abnormalityIndex.toFixed(2)),
    isRogueWave,
    energyDensityKjM2: Number(energyDensityKjM2.toFixed(1)),
    impactForceKn: Number((presetMeta.isFixedStructure ? slamImpactKn : buoyancyForceKn).toFixed(1)),
    phaseSpeedMs: Number(disp.phaseSpeedMs.toFixed(1)),
    wavelengthM: repLambda,
    regimeLabel,
    vessel: {
      heaveM,
      pitchRad,
      rollRad,
      deckClearanceM: Number(deckClearanceM.toFixed(2)),
      isDeckSlammed,
      buoyancyForceKn: Number(buoyancyForceKn.toFixed(1)),
      slamImpactKn: Number(slamImpactKn.toFixed(1)),
    },
  };
}

/**
 * Rayleigh Probability Density Function for ocean wave heights H given significant wave height Hs:
 * p(H) = (4H / Hs²) · exp(-2·(H/Hs)²)
 */
export function computeRayleighWavePdf(heightM: number, hsM: number): number {
  const hs = Math.max(0.5, hsM);
  const h = Math.max(0, heightM);
  const r = h / hs;
  return (4 * h) / (hs * hs) * Math.exp(-2 * r * r);
}

/**
 * Rayleigh Exceedance Probability P(H > H0) = exp(-2 · (H0 / Hs)²)
 */
export function computeRayleighExceedance(heightM: number, hsM: number): number {
  const hs = Math.max(0.5, hsM);
  const r = Math.max(0, heightM) / hs;
  return Math.exp(-2 * r * r);
}

/**
 * Interactive Wave & Hydrodynamics Calculator (Step-by-Step Substitution Engine)
 */
export interface WaveCalculatorResult {
  waveSpeedMs: number;
  dopplerObservedHz: number;
  dopplerShiftHz: number;
  machNumber: number;
  machConeAngleDeg: number | null;
  energyDensityKjM2: number;
  abnormalityIndex: number;
  isRogueWave: boolean;
  steps: {
    waveSpeed: string;
    doppler: string;
    machCone: string;
    energyRogue: string;
  };
}

export function computeWaveCalculator(inputs: {
  wavelengthM: number;
  frequencyHz: number;
  mediumSpeedMs: number;
  sourceSpeedMs: number;
  observerSpeedMs: number;
  approaching: boolean;
  waveHeightMaxM: number;
  significantHeightM: number;
}): WaveCalculatorResult {
  const lam = Math.max(0.01, inputs.wavelengthM);
  const f = Math.max(0.1, inputs.frequencyHz);
  const v = Math.max(1, inputs.mediumSpeedMs);
  const vs = Math.max(0, inputs.sourceSpeedMs);
  const vp = Math.max(0, inputs.observerSpeedMs);
  const hMax = Math.max(0.1, inputs.waveHeightMaxM);
  const hs = Math.max(0.5, inputs.significantHeightM);

  const waveSpeedMs = lam * f;

  // Doppler: approaching -> (v + vp) / (v - vs), receding -> (v - vp) / (v + vs)
  const numer = inputs.approaching ? v + vp : Math.max(0.5, v - vp);
  const rawDenom = inputs.approaching ? v - vs : v + vs;
  const safeDenom = Math.abs(rawDenom) < 1 ? (rawDenom >= 0 ? 1 : -1) : rawDenom;
  const dopplerObservedHz = Math.min(f * 20, Math.abs((f * numer) / safeDenom));
  const dopplerShiftHz = dopplerObservedHz - f;

  const machNumber = vs / v;
  const machConeAngleDeg =
    machNumber > 1.001 ? (Math.asin(Math.min(1, 1 / machNumber)) * 180) / Math.PI : null;

  const energyDensityKjM2 = (0.125 * SEAWATER_RHO * GRAVITY * hMax * hMax) / 1000;
  const abnormalityIndex = hMax / hs;
  const isRogueWave = abnormalityIndex >= 2.0;

  return {
    waveSpeedMs: Number(waveSpeedMs.toFixed(2)),
    dopplerObservedHz: Number(dopplerObservedHz.toFixed(2)),
    dopplerShiftHz: Number(dopplerShiftHz.toFixed(2)),
    machNumber: Number(machNumber.toFixed(2)),
    machConeAngleDeg: machConeAngleDeg !== null ? Number(machConeAngleDeg.toFixed(1)) : null,
    energyDensityKjM2: Number(energyDensityKjM2.toFixed(1)),
    abnormalityIndex: Number(abnormalityIndex.toFixed(2)),
    isRogueWave,
    steps: {
      waveSpeed: `v = λ · f = ${lam.toFixed(2)} m × ${f.toFixed(1)} Hz = ${waveSpeedMs.toFixed(2)} m/s`,
      doppler: inputs.approaching
        ? `f′ = ${f.toFixed(1)} × (${v.toFixed(0)} + ${vp.toFixed(0)}) / (${v.toFixed(0)} − ${vs.toFixed(0)}) = ${dopplerObservedHz.toFixed(2)} Hz`
        : `f′ = ${f.toFixed(1)} × (${v.toFixed(0)} − ${vp.toFixed(0)}) / (${v.toFixed(0)} + ${vs.toFixed(0)}) = ${dopplerObservedHz.toFixed(2)} Hz`,
      machCone:
        machConeAngleDeg !== null
          ? `M = ${vs.toFixed(0)}/${v.toFixed(0)} = ${machNumber.toFixed(2)} > 1 → α = arcsin(1/${machNumber.toFixed(2)}) = ${machConeAngleDeg.toFixed(1)}°`
          : `M = ${vs.toFixed(0)}/${v.toFixed(0)} = ${machNumber.toFixed(2)} ≤ 1 → Subsonik (belum terbentuk kerucut kejut Mach)`,
      energyRogue: `E = ⅛·(1025)(9,81)(${hMax.toFixed(1)})² = ${energyDensityKjM2.toFixed(1)} kJ/m² · Indeks H_max/H_s = ${abnormalityIndex.toFixed(2)} (${isRogueWave ? 'ROGUE WAVE!' : 'Normal'})`,
    },
  };
}
