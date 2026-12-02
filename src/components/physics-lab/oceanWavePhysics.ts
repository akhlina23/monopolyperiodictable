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
  /** Significant Wave Height Hs in meters (0.8..15 m, coupled to wind & depth) */
  significantHeightM: number;
  /** Wind speed / storm energy percentage (0..100%, synced with windSpeedKnots for compatibility) */
  windEnergyPct: number;
  /** Sustained 10 m wind speed in knots (5..75 kt, Beaufort 2..12) */
  windSpeedKnots?: number;
  /** Wind & wave travel heading in compass degrees (0°=U/-Z, 90°=T/+X, 180°=S/+Z, 270°=B/-X) */
  windDirectionDeg?: number;
  /** True when shallow seabed depth d actively caps Hs via H_max ≈ 0.78·d */
  depthLimited?: boolean;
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

export interface BeaufortScaleInfo {
  scale: number;
  labelId: string;
  seaState: string;
  windMs: number;
}

export interface CoupledWaveState {
  windSpeedKnots: number;
  windEnergyPct: number;
  significantHeightM: number;
  uncappedHsM: number;
  maxHsForDepthM: number;
  maxIndividualBreakHeightM: number;
  depthLimited: boolean;
  beaufort: BeaufortScaleInfo;
}

export const MIN_WIND_KNOTS = 5;
export const MAX_WIND_KNOTS = 75;

/**
 * Convert wind speed in knots to Beaufort scale (2..12) with Indonesian maritime descriptor.
 */
export function getBeaufortScaleInfo(windKnots: number): BeaufortScaleInfo {
  const kt = Math.max(MIN_WIND_KNOTS, Math.min(MAX_WIND_KNOTS, windKnots));
  const windMs = Number((kt * 0.514444).toFixed(1));
  if (kt <= 6) {
    return { scale: 2, labelId: 'Sepoi Lemah', seaState: 'Riak halus', windMs };
  }
  if (kt <= 10) {
    return { scale: 3, labelId: 'Sepoi-Sepoi', seaState: 'Ombak kecil', windMs };
  }
  if (kt <= 16) {
    return { scale: 4, labelId: 'Angin Sedang', seaState: 'Buih putih tipis', windMs };
  }
  if (kt <= 21) {
    return { scale: 5, labelId: 'Angin Segar', seaState: 'Ombak sedang', windMs };
  }
  if (kt <= 27) {
    return { scale: 6, labelId: 'Angin Kuat', seaState: 'Puncak berbuih lebar', windMs };
  }
  if (kt <= 33) {
    return { scale: 7, labelId: 'Mendekati Badai', seaState: 'Garis buih searah angin', windMs };
  }
  if (kt <= 40) {
    return { scale: 8, labelId: 'Badai (Gale)', seaState: 'Puncak tinggi pecah', windMs };
  }
  if (kt <= 47) {
    return { scale: 9, labelId: 'Badai Kuat', seaState: 'Swell tinggi & semprotan', windMs };
  }
  if (kt <= 55) {
    return { scale: 10, labelId: 'Badai Hebat', seaState: 'Laut putih bergolak', windMs };
  }
  if (kt <= 63) {
    return { scale: 11, labelId: 'Badai Dahsyat', seaState: 'Gelombang sangat besar', windMs };
  }
  return { scale: 12, labelId: 'Topan Ekstrem', seaState: 'Udara penuh kabut laut', windMs };
}

/**
 * Convert compass heading (0°=U, 90°=T, 180°=S, 270°=B) to Indonesian cardinal label and unit 3D XZ direction.
 */
export function getWindCompassInfo(windDirectionDeg: number): {
  deg: number;
  cardinalShort: string;
  cardinalLabel: string;
  dirX: number;
  dirZ: number;
} {
  const norm = ((windDirectionDeg % 360) + 360) % 360;
  const rad = (norm * Math.PI) / 180;
  // 0° = North (-Z), 90° = East (+X), 180° = South (+Z), 270° = West (-X)
  const dirX = Math.sin(rad);
  const dirZ = -Math.cos(rad);
  const dirs = [
    { short: 'U', label: 'Utara' },
    { short: 'TL', label: 'Timur Laut' },
    { short: 'T', label: 'Timur' },
    { short: 'TG', label: 'Tenggara' },
    { short: 'S', label: 'Selatan' },
    { short: 'BD', label: 'Barat Daya' },
    { short: 'B', label: 'Barat' },
    { short: 'BL', label: 'Barat Laut' },
  ];
  const idx = Math.round(norm / 45) % 8;
  return {
    deg: Math.round(norm),
    cardinalShort: dirs[idx].short,
    cardinalLabel: dirs[idx].label,
    dirX,
    dirZ,
  };
}

/**
 * Physical shallow-water breaking limit: individual waves break near H_max ≈ 0.78·d.
 * In an irregular storm sea state (H_max ≈ 1.55·H_s), this caps significant wave height H_s.
 */
export function computeDepthBreakingCapHs(waterDepthM: number): {
  maxHsForDepthM: number;
  maxIndividualBreakHeightM: number;
} {
  const safeD = Math.max(5, Math.min(200, waterDepthM));
  const maxIndividualBreakHeightM = Number((0.78 * safeD).toFixed(1));
  const maxHsForDepthM = Math.min(
    15.0,
    Math.max(0.8, Number(((0.78 * safeD) / 1.55).toFixed(2)))
  );
  return { maxHsForDepthM, maxIndividualBreakHeightM };
}

function getCrossingModeHsFactor(mode: OceanWaveMode, crossingAngleDeg: number): number {
  if (mode !== 'crossing_seas') return 1.0;
  const safeTheta = Math.max(0, Math.min(90, crossingAngleDeg));
  const rad = (safeTheta * Math.PI) / 180;
  // Peaks slightly around 45°–75° where crossing seas suppress premature breaking
  return 0.92 + 0.12 * Math.sin(rad);
}

/**
 * Forward physics coupling: Wind Speed (kt) + Water Depth (d) + Crossing Angle (θ) -> Coupled Hs & Beaufort.
 */
export function computeCoupledHsFromWindAndDepth(
  windSpeedKnots: number,
  waterDepthM: number,
  crossingAngleDeg = 45,
  mode: OceanWaveMode = 'crossing_seas'
): CoupledWaveState {
  const kt = Math.max(MIN_WIND_KNOTS, Math.min(MAX_WIND_KNOTS, Math.round(windSpeedKnots)));
  const windNorm = (kt - MIN_WIND_KNOTS) / (MAX_WIND_KNOTS - MIN_WIND_KNOTS);
  const crossFactor = getCrossingModeHsFactor(mode, crossingAngleDeg);
  // Pierson-Moskowitz inspired nonlinear wind-to-wave scaling (5 kt -> 0.8 m .. 75 kt -> 15.0 m)
  const rawHs = (0.8 + 14.2 * Math.pow(windNorm, 1.52)) * crossFactor;
  const uncappedHsM = Number(Math.min(15.0, Math.max(0.8, rawHs)).toFixed(1));
  const { maxHsForDepthM, maxIndividualBreakHeightM } = computeDepthBreakingCapHs(waterDepthM);
  const depthLimited = uncappedHsM > maxHsForDepthM + 0.05;
  const significantHeightM = Number(Math.min(uncappedHsM, maxHsForDepthM).toFixed(1));
  const windEnergyPct = Math.round(10 + windNorm * 90);
  return {
    windSpeedKnots: kt,
    windEnergyPct,
    significantHeightM,
    uncappedHsM,
    maxHsForDepthM,
    maxIndividualBreakHeightM,
    depthLimited,
    beaufort: getBeaufortScaleInfo(kt),
  };
}

/**
 * Inverse bidirectional physics coupling: Manual Hs drag -> clamps to depth limit & back-calculates Wind Knots & Beaufort.
 */
export function computeWindKnotsFromTargetHs(
  targetHsM: number,
  waterDepthM: number,
  crossingAngleDeg = 45,
  mode: OceanWaveMode = 'crossing_seas'
): CoupledWaveState {
  const { maxHsForDepthM, maxIndividualBreakHeightM } = computeDepthBreakingCapHs(waterDepthM);
  const requestedHs = Math.max(0.8, Math.min(15.0, targetHsM));
  const depthLimited = requestedHs > maxHsForDepthM + 0.05;
  const clampedHs = Number(Math.min(requestedHs, maxHsForDepthM).toFixed(1));
  const crossFactor = getCrossingModeHsFactor(mode, crossingAngleDeg);
  const normRatio = Math.max(0, Math.min(1, (clampedHs / crossFactor - 0.8) / 14.2));
  const windSpeedKnots = Math.max(
    MIN_WIND_KNOTS,
    Math.min(MAX_WIND_KNOTS, Math.round(MIN_WIND_KNOTS + (MAX_WIND_KNOTS - MIN_WIND_KNOTS) * Math.pow(normRatio, 1 / 1.52)))
  );
  const windNorm = (windSpeedKnots - MIN_WIND_KNOTS) / (MAX_WIND_KNOTS - MIN_WIND_KNOTS);
  const windEnergyPct = Math.round(10 + windNorm * 90);
  return {
    windSpeedKnots,
    windEnergyPct,
    significantHeightM: clampedHs,
    uncappedHsM: requestedHs,
    maxHsForDepthM,
    maxIndividualBreakHeightM,
    depthLimited,
    beaufort: getBeaufortScaleInfo(windSpeedKnots),
  };
}

/**
 * Helper to resolve effective wind speed in knots even when legacy callers only pass windEnergyPct.
 */
export function resolveEffectiveWindKnots(params: OceanSimParams): number {
  if (typeof params.windSpeedKnots === 'number' && Number.isFinite(params.windSpeedKnots)) {
    return Math.max(MIN_WIND_KNOTS, Math.min(MAX_WIND_KNOTS, params.windSpeedKnots));
  }
  const pct = Math.max(0, Math.min(100, params.windEnergyPct));
  return Math.round(MIN_WIND_KNOTS + (pct / 100) * (MAX_WIND_KNOTS - MIN_WIND_KNOTS));
}

export const DEFAULT_OCEAN_PARAMS: OceanSimParams = {
  mode: 'crossing_seas',
  significantHeightM: 11.8,
  windEnergyPct: 82,
  windSpeedKnots: 61, // Beaufort 11 (Badai Dahsyat — Draupner North Sea storm)
  windDirectionDeg: 90, // 90° Timur (Barat → Timur along +X)
  depthLimited: false,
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

export interface GerstnerSample extends SurfaceSample {
  /** Horizontal Gerstner orbital displacement along world X (meters) */
  dx: number;
  /** Horizontal Gerstner orbital displacement along world Z (meters) */
  dz: number;
  /** Coastal cliff splash intensity [0..1] near island shoreline */
  shoreSplash: number;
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
 * Local seabed depth profile along xM in [-320..+320].
 * In Tsunami mode or Island preset, seabed rises steeply toward the right coast (+x).
 */
export function computeLocalDepthM(
  xM: number,
  params: OceanSimParams,
  presetId: OceanPresetId = 'oil_rig'
): number {
  const baseDepth = Math.max(5, Math.min(200, params.waterDepthM));
  if (params.mode === 'tsunami' || presetId === 'island_lighthouse') {
    // Rising continental shelf slope from x = -20m toward x = +72m
    const shelfT = Math.max(0, Math.min(1, (xM + 20) / 92));
    const smoothSlope = shelfT * shelfT * (3 - 2 * shelfT);
    const minCoastalDepth = params.mode === 'tsunami' ? 2.4 : 3.2;
    return baseDepth * (1 - smoothSlope) + minCoastalDepth * smoothSlope;
  }
  return baseDepth;
}

/**
 * Island shoreline collision & coastal wave-damping envelope.
 * Prevents waves from passing through solid rock and zig-zagging inside the island silhouette,
 * while amplifying shoaling and whitecap splash cleanly right at the seaward cliff shoreline.
 */
export function computeIslandShoreEnvelope(
  xM: number,
  zM: number,
  presetId: OceanPresetId,
  is2DProfile = false
): { damp: number; shoalBoost: number; splashZone: number } {
  if (presetId !== 'island_lighthouse') {
    return { damp: 1, shoalBoost: 1, splashZone: 0 };
  }

  if (is2DProfile) {
    // In 2D cross-section, island rocky cliff starts rising out of MSL near xM = +25..+28 m (island center at +42 m)
    if (xM <= 12) return { damp: 1, shoalBoost: 1, splashZone: 0 };
    if (xM >= 29.5) return { damp: 0, shoalBoost: 1, splashZone: 0 };

    // Smooth coastal shoal surge immediately seaward of cliff (xM ~ 14..24 m)
    const shoalCenter = (xM - 20.5) / 5.5;
    const shoalBoost = 1 + 0.18 * Math.exp(-shoalCenter * shoalCenter);

    // Coastal cliff splash zone centered at shoreline toe (xM ~ 23..27 m)
    const splashCenter = (xM - 24.8) / 2.8;
    const splashZone = Math.exp(-splashCenter * splashCenter);

    // Smooth cosine decay from 1.0 at xM = 23.2 m down to 0.0 at xM = 29.5 m
    if (xM <= 23.2) {
      return { damp: 1, shoalBoost, splashZone };
    }
    const t = Math.max(0, Math.min(1, (xM - 23.2) / (29.5 - 23.2)));
    const damp = 0.5 * (1 + Math.cos(Math.PI * t));
    return { damp, shoalBoost, splashZone };
  }

  // 3D radial island basalt footprint centered at (42, 0) with sea-level radius ~16.5 m
  const dist = Math.hypot(xM - 42, zM);
  if (dist >= 27) return { damp: 1, shoalBoost: 1, splashZone: 0 };
  const shoalU = (dist - 20.5) / 4.8;
  const shoalBoost = 1 + 0.14 * Math.exp(-shoalU * shoalU);
  const splashU = (dist - 17.0) / 2.8;
  const splashZone = Math.exp(-splashU * splashU);
  if (dist <= 13.5) return { damp: 0.04, shoalBoost: 1, splashZone: 0 };
  if (dist >= 20.0) return { damp: 1, shoalBoost, splashZone };
  const t = (dist - 13.5) / (20.0 - 13.5);
  const smooth = t * t * (3 - 2 * t);
  return { damp: 0.04 + 0.96 * smooth, shoalBoost, splashZone };
}

/**
 * Evaluate rogue pulse envelope triggered by "Picu Rogue Wave!" button.
 * Rises smoothly over 2.2s, peaks around t = 3.0s, and decays over 8.5s.
 */
export function evaluateRoguePulseEnvelope(pulseAgeSec: number | null): number {
  if (pulseAgeSec === null || pulseAgeSec < 0 || pulseAgeSec > 12) return 0;
  const peakT = 3.0;
  const sigma = pulseAgeSec < peakT ? 1.25 : 2.8;
  const d = (pulseAgeSec - peakT) / sigma;
  return Math.exp(-0.5 * d * d);
}

/**
 * Core ocean elevation evaluation in wind-aligned coordinates (u along wind, v perpendicular).
 */
function evaluateWindAlignedElevation(
  uM: number,
  vM: number,
  worldXM: number,
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId
): number {
  const { maxHsForDepthM } = computeDepthBreakingCapHs(params.waterDepthM);
  const hs = Math.max(0.8, Math.min(15, Math.min(params.significantHeightM, maxHsForDepthM + 0.35)));
  const windKnots = resolveEffectiveWindKnots(params);
  const windNorm = (windKnots - MIN_WIND_KNOTS) / (MAX_WIND_KNOTS - MIN_WIND_KNOTS);
  const windFactor = 0.48 + windNorm * 0.92;
  const localDepth = computeLocalDepthM(worldXM, params, presetId);
  const pulseEnv = evaluateRoguePulseEnvelope(params.roguePulseAgeSec);
  const signRogue = params.rogueHoleMode ? -1 : 1;

  if (params.mode === 'tsunami') {
    const cycleSec = 13.5;
    const activeT =
      params.roguePulseAgeSec !== null && params.roguePulseAgeSec < 11
        ? params.roguePulseAgeSec * 1.15
        : timeSec % cycleSec;
    const progress = Math.min(1.05, activeT / 10.5);
    const frontX = -78 + 136 * Math.pow(progress, 0.72);
    const shoalT = Math.max(0, Math.min(1, (worldXM + 10) / 72));
    const widthM = 34 * (1 - 0.68 * shoalT) + 6.5;
    const targetWallH = (16 + hs * 1.12) * (0.85 + 0.25 * windFactor);
    const baseDeepH = 1.15 + hs * 0.06;
    const localAmp = baseDeepH + (targetWallH - baseDeepH) * Math.pow(shoalT, 1.85);

    const dx = worldXM - frontX;
    const asymWidth = dx > 0 ? widthM * 0.52 : widthM * 1.35;
    const bore = localAmp * Math.exp(-Math.pow(dx / asymWidth, 2));
    const drawback =
      -localAmp * 0.24 * shoalT * Math.exp(-Math.pow((dx - widthM * 0.75) / (widthM * 0.55), 2));
    const chop =
      (0.28 + 0.35 * windNorm) *
      Math.sin(0.13 * uM - 1.3 * timeSec + 0.04 * vM) *
      Math.cos(0.07 * vM + 0.4 * timeSec);
    return (bore + drawback) * signRogue + chop;
  }

  if (params.mode === 'dispersive') {
    const cycleT =
      params.roguePulseAgeSec !== null && params.roguePulseAgeSec < 10
        ? params.roguePulseAgeSec - 3.0
        : (timeSec % 11.5) - 6.2;
    const focusU = 0;
    const components = [
      { lambda: 118, weight: 0.28 },
      { lambda: 88, weight: 0.26 },
      { lambda: 64, weight: 0.23 },
      { lambda: 46, weight: 0.21 },
      { lambda: 32, weight: 0.18 },
    ];
    let sum = 0;
    for (let i = 0; i < components.length; i++) {
      const c = components[i];
      const disp = computeAiryDispersion(c.lambda, localDepth);
      const phase = disp.k * (uM - focusU) - disp.omega * cycleT;
      const groupDist = uM - focusU - disp.groupSpeedMs * cycleT * 0.45;
      const packetEnv = Math.exp(-Math.pow(groupDist / 56, 2));
      sum += c.weight * Math.cos(phase) * (0.45 + 0.75 * packetEnv);
    }
    const transverse = 0.55 + 0.45 * Math.exp(-Math.pow(vM / 85, 2));
    const ampScale = hs * (0.94 + 0.22 * windFactor + 0.48 * pulseEnv);
    return sum * ampScale * transverse * signRogue;
  }

  if (params.mode === 'benjamin_feir') {
    const carrierLambda = 58;
    const disp = computeAiryDispersion(carrierLambda, localDepth);
    const cycleTau =
      params.roguePulseAgeSec !== null && params.roguePulseAgeSec < 10
        ? (params.roguePulseAgeSec - 3.0) * 0.75
        : Math.sin(timeSec * 0.42) * 2.2;
    const xi = uM / 24;
    const denom = 1 + 4 * xi * xi + 4 * cycleTau * cycleTau;
    const breatherReal = 1 - 4 / denom;
    const breatherImag = (-8 * cycleTau) / denom;
    const breatherAmp = Math.hypot(breatherReal, breatherImag);
    const carrierPhase = disp.k * uM - disp.omega * timeSec * 0.95;
    const baseWave =
      Math.cos(carrierPhase) + 0.16 * Math.cos(2 * carrierPhase) * (0.55 + 0.4 * windFactor);
    const vMod = 0.8 + 0.2 * Math.cos(0.045 * vM - 0.32 * timeSec);
    const baseAmp = hs * (0.4 + 0.14 * windFactor + 0.18 * pulseEnv);
    const signFlip = breatherReal < 0 ? -1 : 1;
    return baseAmp * breatherAmp * baseWave * vMod * signFlip * signRogue;
  }

  if (params.mode === 'crossing_seas') {
    // Crossing Seas (±θ/2 around primary windDirectionDeg)
    const halfAngleRad =
      ((Math.max(0, Math.min(90, params.crossingAngleDeg)) * 0.5) * Math.PI) / 180;
    const cosA = Math.cos(halfAngleRad);
    const sinA = Math.sin(halfAngleRad);
    const lambda1 = 68;
    const lambda2 = 60;
    const d1 = computeAiryDispersion(lambda1, localDepth);
    const d2 = computeAiryDispersion(lambda2, localDepth);

    const s1 = uM * cosA + vM * sinA;
    const s2 = uM * cosA - vM * sinA;

    // Multi-octave smooth ocean swells + secondary chop
    const p1 = d1.k * s1 - d1.omega * timeSec * 0.9;
    const p2 = d2.k * s2 - d2.omega * timeSec * 0.94 + 0.35;
    const train1 =
      Math.cos(p1) +
      0.22 * Math.cos(d1.k * 1.44 * s1 - d1.omega * 1.24 * timeSec + 0.8) +
      0.11 * Math.cos(2 * p1) +
      0.08 * Math.sin(0.21 * s1 - 1.65 * timeSec + 0.06 * s2);

    const train2 =
      Math.cos(p2) +
      0.2 * Math.cos(d2.k * 1.36 * s2 - d2.omega * 1.18 * timeSec - 0.6) +
      0.11 * Math.cos(2 * p2) +
      0.07 * Math.cos(0.19 * s2 - 1.52 * timeSec - 0.05 * s1);

    const angleEfficiency = 0.72 + 0.38 * Math.sin(halfAngleRad * 2);
    const baseAmp = hs * 0.33 * (0.7 + 0.48 * windFactor) * angleEfficiency;
    const baseSea = baseAmp * (train1 + train2);

    // Focused Draupner-style rogue spike
    const autoFocus = Math.pow(Math.max(0, Math.sin(timeSec * 0.32 - 0.5)), 6) * 0.45;
    const rogueStrength = Math.max(autoFocus, pulseEnv);
    const focusRadius = Math.hypot(uM * 0.82, vM * 0.82);
    const coreEnv = Math.exp(-Math.pow(focusRadius / 16.5, 2));
    const focusedBaseSea = baseSea * (1 - 0.65 * rogueStrength * coreEnv);
    const draupnerSpike =
      signRogue *
      rogueStrength *
      hs *
      (1.58 + 0.42 * angleEfficiency) *
      coreEnv *
      Math.cos(0.095 * uM * cosA) *
      Math.cos(0.095 * vM * Math.max(0.25, sinA));

    const sideTroughs =
      -signRogue *
      rogueStrength *
      hs *
      0.56 *
      Math.exp(-Math.pow((focusRadius - 22) / 10, 2));

    return focusedBaseSea + draupnerSpike + sideTroughs;
  }

  // Default: Wind-Driven Swell (Airy + Stokes steepening + multi-octave ripples + shallow shoaling)
  const shoal = computeShoalingFactor(localDepth, Math.max(80, params.waterDepthM));
  const lambdaMain = 60 * (0.72 + 0.44 * (localDepth / 120));
  const dMain = computeAiryDispersion(lambdaMain, localDepth);
  const dSec = computeAiryDispersion(lambdaMain * 0.58, localDepth);
  const dRip = computeAiryDispersion(lambdaMain * 0.31, localDepth);
  const amp = hs * 0.43 * (0.65 + 0.52 * windFactor) * Math.min(1.55, shoal);

  const ph1 = dMain.k * uM - dMain.omega * timeSec * 0.95 + 0.014 * vM;
  const ph2 = dSec.k * (uM * 0.92 + vM * 0.38) - dSec.omega * timeSec * 1.16 + 1.1;
  const ph3 = dRip.k * (uM * 0.86 - vM * 0.51) - dRip.omega * timeSec * 1.48 - 0.7;
  const shallowSteepness = Math.max(0.1, Math.min(0.36, 14 / Math.max(6, localDepth)));
  const swell =
    amp *
    (Math.cos(ph1) +
      shallowSteepness * Math.cos(2 * ph1) +
      0.24 * Math.cos(ph2) +
      0.11 * Math.cos(ph3));

  const rogueSpike =
    pulseEnv > 0.01
      ? signRogue *
        pulseEnv *
        hs *
        1.15 *
        Math.exp(-Math.pow(uM / 17, 2) - Math.pow(vM / 30, 2)) *
        Math.cos(dMain.k * uM * 0.7)
      : 0;

  return swell + rogueSpike;
}

/**
 * Analytical ocean surface elevation η(x, z, t) in meters with wind-direction rotation and island shoreline collision.
 */
export function evaluateOceanElevation(
  xM: number,
  zM: number,
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId = 'oil_rig',
  is2DProfile = false
): number {
  const compass = getWindCompassInfo(params.windDirectionDeg ?? 90);
  // Rotate world (xM, zM) into wind-travel coordinates (uM along wind, vM perpendicular)
  // At default 90° (East): dirX = 1, dirZ = 0 => uM = xM, vM = zM!
  const uM = xM * compass.dirX + zM * compass.dirZ;
  const vM = -xM * compass.dirZ + zM * compass.dirX;

  let y = evaluateWindAlignedElevation(uM, vM, xM, timeSec, params, presetId);

  // Island shoreline collision damping & shoaling envelope
  if (presetId === 'island_lighthouse') {
    const env = computeIslandShoreEnvelope(xM, zM, presetId, is2DProfile);
    y = y * env.shoalBoost * env.damp;
  }

  // Smooth horizon amplitude taper beyond 170 m so distant 640 m horizon swells stay graceful and artifact-free
  const distFromCenter = Math.hypot(xM, zM);
  if (distFromCenter > 170) {
    const farT = Math.min(1, (distFromCenter - 170) / 165);
    y *= 1 - 0.58 * farT * farT;
  }

  return y;
}

/**
 * Sample full surface elevation, gradient (for buoyancy pitch/roll & 3D normals), and foam intensity.
 */
export function sampleOceanSurface(
  xM: number,
  zM: number,
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId = 'oil_rig',
  is2DProfile = false
): SurfaceSample {
  const eps = 0.75;
  const y = evaluateOceanElevation(xM, zM, timeSec, params, presetId, is2DProfile);
  const yXp = evaluateOceanElevation(xM + eps, zM, timeSec, params, presetId, is2DProfile);
  const yXm = evaluateOceanElevation(xM - eps, zM, timeSec, params, presetId, is2DProfile);
  const yZp = is2DProfile
    ? y
    : evaluateOceanElevation(xM, zM + eps, timeSec, params, presetId, false);
  const yZm = is2DProfile
    ? y
    : evaluateOceanElevation(xM, zM - eps, timeSec, params, presetId, false);

  const dydx = (yXp - yXm) / (2 * eps);
  const dydz = is2DProfile ? 0 : (yZp - yZm) / (2 * eps);
  const slopeMag = Math.hypot(dydx, dydz);
  const localDepthM = computeLocalDepthM(xM, params, presetId);

  const windKnots = resolveEffectiveWindKnots(params);
  const windNorm = (windKnots - MIN_WIND_KNOTS) / (MAX_WIND_KNOTS - MIN_WIND_KNOTS);
  const shoreEnv =
    presetId === 'island_lighthouse'
      ? computeIslandShoreEnvelope(xM, zM, presetId, is2DProfile)
      : { damp: 1, shoalBoost: 1, splashZone: 0 };

  // Miche / McCowan breaking threshold: H / d > 0.78 or steepness > 0.30
  const depthRatio = Math.max(0, y * 1.48) / Math.max(2, localDepthM);
  const isBreaking =
    (slopeMag > 0.3 || depthRatio > 0.6 || (shoreEnv.splashZone > 0.45 && y > 0.4)) &&
    shoreEnv.damp > 0.08;
  const crestRatio = Math.max(0, y) / Math.max(2.6, params.significantHeightM * 0.85);
  const rawFoam =
    (Math.max(0, slopeMag - 0.14) * (1.75 + 0.55 * windNorm) +
      Math.max(0, crestRatio - 0.52) * (0.78 + 0.32 * windNorm) +
      (depthRatio > 0.42 ? (depthRatio - 0.42) * 1.75 : 0) +
      shoreEnv.splashZone * Math.max(0.25, Math.min(1, (y + 1.8) / 4.2)) * 0.95) *
    (shoreEnv.damp > 0.04 ? 1 : 0);
  const foam = Math.max(0, Math.min(1, rawFoam));

  return { y, dydx, dydz, foam, localDepthM, isBreaking };
}

/**
 * Multi-octave Gerstner trochoidal surface sampler:
 * Adds smooth, fold-free horizontal orbital displacement (dx, dz) that sharpens crests and broadens troughs.
 */
export function sampleGerstnerOceanPoint(
  xM: number,
  zM: number,
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId = 'oil_rig',
  is2DProfile = false
): GerstnerSample {
  const base = sampleOceanSurface(xM, zM, timeSec, params, presetId, is2DProfile);
  const shoreEnv =
    presetId === 'island_lighthouse'
      ? computeIslandShoreEnvelope(xM, zM, presetId, is2DProfile)
      : { damp: 1, shoalBoost: 1, splashZone: 0 };

  // Safe Gerstner crest-pinching horizontal shift (bounded via tanh so triangles NEVER fold/self-intersect)
  const distFromCenter = Math.hypot(xM, zM);
  const farPinchFade = distFromCenter > 160 ? Math.max(0.2, 1 - (distFromCenter - 160) / 180) : 1;
  const pinchAmplitude = 3.4 * shoreEnv.damp * farPinchFade;
  const dx = pinchAmplitude * Math.tanh(base.dydx * 0.88);
  const dz = is2DProfile ? 0 : pinchAmplitude * Math.tanh(base.dydz * 0.88);

  return {
    ...base,
    dx,
    dz,
    shoreSplash: shoreEnv.splashZone,
  };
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
    const depthFraction = 0.18 + r * 0.3;
    const zBelow = depthFraction * depth;
    const zCoord = -zBelow;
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
 * Compute instantaneous vessel/structure kinematics (5-point hull buoyancy with crest clearance) & full Ocean HUD telemetry.
 */
export function computeOceanTelemetry(
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId
): OceanTelemetry {
  let crestMaxM = -999;
  let troughMinM = 999;
  const zOffsets = params.mode === 'crossing_seas' ? [-24, 0, 24] : [0];
  const maxScanX = presetId === 'island_lighthouse' ? 24 : 72;
  for (let zi = 0; zi < zOffsets.length; zi++) {
    const z = zOffsets[zi];
    for (let x = -72; x <= maxScanX; x += 3) {
      const y = evaluateOceanElevation(x, z, timeSec, params, presetId);
      if (y > crestMaxM) crestMaxM = y;
      if (y < troughMinM) troughMinM = y;
    }
  }

  const troughToPeakM = Math.max(0.4, crestMaxM - troughMinM);
  const hs = Math.max(0.8, params.significantHeightM);
  const abnormalityIndex = troughToPeakM / hs;
  const isRogueWave = abnormalityIndex >= 2.0;

  // Wave Energy Density: E = (1/8) * rho * g * H^2  [J/m² -> kJ/m²]
  const energyDensityKjM2 = (0.125 * SEAWATER_RHO * GRAVITY * troughToPeakM * troughToPeakM) / 1000;

  const repLambda = params.mode === 'tsunami' ? 280 : params.mode === 'crossing_seas' ? 64 : 58;
  const disp = computeAiryDispersion(repLambda, params.waterDepthM);

  // For island preset, measure wave impact right at the seaward cliff shoreline (xM = 23 m) rather than solid rock interior
  const objectX = presetId === 'island_lighthouse' ? 23 : 0;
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
    isDeckSlammed = centerSample.y >= 3.2 || centerSample.isBreaking;
    const uWave = disp.phaseSpeedMs * Math.min(1.0, troughToPeakM / 18);
    slamImpactKn = (0.5 * SEAWATER_RHO * uWave * uWave * 2.2 * 64) / 1000;
    buoyancyForceKn = slamImpactKn;
  } else {
    // Clean 5-point waterline buoyancy sampling + slight crest-riding lift to prevent midship hull clipping
    const halfLen = presetId === 'cargo_ship' ? 21 : presetId === 'sampan' ? 4.0 : 8.5;
    const halfBeam = presetId === 'cargo_ship' ? 6.0 : presetId === 'sampan' ? 1.6 : 3.5;
    const bowY = evaluateOceanElevation(objectX + halfLen, 0, timeSec, params, presetId);
    const sternY = evaluateOceanElevation(objectX - halfLen, 0, timeSec, params, presetId);
    const portY = evaluateOceanElevation(objectX, -halfBeam, timeSec, params, presetId);
    const stbdY = evaluateOceanElevation(objectX, halfBeam, timeSec, params, presetId);

    const weightedAvg = centerSample.y * 0.44 + (bowY + sternY) * 0.18 + (portY + stbdY) * 0.1;
    const crestEnvelope = Math.max(centerSample.y, (bowY + sternY) * 0.5, (portY + stbdY) * 0.5);
    const freeboardLift = presetId === 'cargo_ship' ? 0.95 : presetId === 'sampan' ? 0.32 : 0.45;
    heaveM = weightedAvg * 0.68 + crestEnvelope * 0.32 + freeboardLift;

    const rawPitch = Math.atan2(bowY - sternY, 2 * halfLen);
    const rawRoll = Math.atan2(stbdY - portY, 2 * halfBeam);
    const pitchGain = presetId === 'sampan' ? 0.95 : presetId === 'cargo_ship' ? 0.82 : 0.9;
    pitchRad = Math.max(-0.62, Math.min(0.62, rawPitch * pitchGain));
    rollRad = Math.max(-0.54, Math.min(0.54, rawRoll * pitchGain));

    const displacedVolumeM3 =
      presetId === 'cargo_ship' ? 6800 : presetId === 'sampan' ? 6.5 : 48;
    const dynamicFactor = 1 + Math.min(0.85, Math.abs(centerSample.dydx) * 1.6);
    buoyancyForceKn = (SEAWATER_RHO * GRAVITY * displacedVolumeM3 * dynamicFactor) / 1000;
    slamImpactKn =
      buoyancyForceKn *
      (0.14 + Math.min(0.75, Math.hypot(centerSample.dydx, centerSample.dydz) * 1.4));
    deckClearanceM = presetMeta.humanDeckElevationM;
    isDeckSlammed = Math.abs(pitchRad) > 0.34 || isRogueWave;
  }

  let regimeLabel = 'Gelombang Normal (Goldilocks)';
  if (params.rogueHoleMode && isRogueWave) {
    regimeLabel = 'ROGUE HOLE EKSTREM (Lembah Maut)';
  } else if (isRogueWave) {
    regimeLabel = 'ROGUE WAVE! (H_max ≥ 2·H_s)';
  } else if (params.mode === 'tsunami' && crestMaxM > 10) {
    regimeLabel = 'Tsunami Coastal Shoaling';
  } else if (params.depthLimited) {
    regimeLabel = 'Pecah Pantai (Dibatasi Kedalaman)';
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

/* ============================================================================
 * 60 FPS GPU SHADER UNIFORM PACK + EXACT JS MIRROR (sampleWaveHeight & 4-POINT BUOYANCY)
 * ========================================================================== */

export interface GpuGerstnerComponent {
  /** Unit propagation direction along X (strictly derived from Arah Angin φ & Crossing θ) */
  dirX: number;
  /** Unit propagation direction along Z (strictly derived from Arah Angin φ & Crossing θ) */
  dirZ: number;
  /** Wave amplitude A (meters) */
  amp: number;
  /** Wavenumber k = 2π / λ (rad/m) */
  k: number;
  /** Angular frequency ω from Airy dispersion (rad/s) */
  omega: number;
  /** Trochoidal horizontal steepness Q (clamped so waves never fold) */
  steepness: number;
  /** Phase offset (rad) */
  phase: number;
}

export interface GpuOceanUniformPack {
  /** Single shared primary wind direction unit vector (sin φ, -cos φ) */
  primaryDirX: number;
  primaryDirZ: number;
  /** Storm A direction unit vector (φ - θ/2 in Crossing Seas, else primary) */
  dir1X: number;
  dir1Z: number;
  /** Storm B direction unit vector (φ + θ/2 in Crossing Seas, else primary) */
  dir2X: number;
  dir2Z: number;
  /** Effective significant wave height Hs (m) */
  hsM: number;
  /** Normalized wind speed in [0..1] */
  windNorm: number;
  /** 6 multi-octave Gerstner components consumed identically by GLSL vertex shader & JS sampleWaveHeight */
  waves: [
    GpuGerstnerComponent,
    GpuGerstnerComponent,
    GpuGerstnerComponent,
    GpuGerstnerComponent,
    GpuGerstnerComponent,
    GpuGerstnerComponent,
  ];
  /** Focused Rogue Wave / Benjamin-Feir / Dispersive spike amplitude (m) */
  rogueAmp: number;
  /** +1 for Rogue Crest, -1 for Rogue Hole */
  rogueSign: number;
  /** Gaussian focus radius (m) */
  rogueRadius: number;
  /** Tsunami bore flag (1 when mode === 'tsunami', else 0) */
  tsunamiActive: number;
  /** Tsunami advancing bore position along primary wind axis (m) */
  tsunamiFrontU: number;
  /** Tsunami peak wall amplitude (m) */
  tsunamiAmp: number;
  /** Island shoreline damping flag (1 when presetId === 'island_lighthouse', else 0) */
  isIsland: number;
}

function rotateDir2D(dx: number, dz: number, deltaDeg: number): [number, number] {
  const rad = (deltaDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const rx = dx * c - dz * s;
  const rz = dx * s + dz * c;
  const len = Math.hypot(rx, rz) || 1;
  return [rx / len, rz / len];
}

/**
 * Build the exact uniform pack consumed by BOTH the 3D GPU GLSL ShaderMaterial
 * AND the fast JS sampleWaveHeight(x, z, t) buoyancy/arrow mirror.
 * Guarantees 100% synchronization between wind heading, GPU wave travel, arrows, rain, and hull motion.
 */
export function buildGpuOceanUniformPack(
  timeSec: number,
  params: OceanSimParams,
  presetId: OceanPresetId
): GpuOceanUniformPack {
  const windDeg = params.windDirectionDeg ?? 90;
  const primary = getWindCompassInfo(windDeg);
  const isCrossing = params.mode === 'crossing_seas' && params.crossingAngleDeg > 0;
  const halfTheta = isCrossing ? params.crossingAngleDeg * 0.5 : 0;
  const stormA = getWindCompassInfo(windDeg - halfTheta);
  const stormB = getWindCompassInfo(windDeg + halfTheta);

  const { maxHsForDepthM } = computeDepthBreakingCapHs(params.waterDepthM);
  const hsM = Math.max(0.8, Math.min(15.0, Math.min(params.significantHeightM, maxHsForDepthM + 0.35)));
  const windKnots = resolveEffectiveWindKnots(params);
  const windNorm = Math.max(0, Math.min(1, (windKnots - MIN_WIND_KNOTS) / (MAX_WIND_KNOTS - MIN_WIND_KNOTS)));
  const depthM = Math.max(5, Math.min(200, params.waterDepthM));
  const windScale = 0.62 + windNorm * 0.58;
  const pulseEnv = evaluateRoguePulseEnvelope(params.roguePulseAgeSec);
  const rogueSign = params.rogueHoleMode ? -1 : 1;

  // Dramatic North Sea multi-octave Gerstner swells anchored strictly to primary / Storm A & B directions
  const isTsunami = params.mode === 'tsunami';
  const baseScale = isTsunami ? hsM * 0.14 : hsM * 0.27 * windScale;

  // Direction vectors for the 6 Gerstner octaves
  const d0: [number, number] = [stormA.dirX, stormA.dirZ];
  const d1: [number, number] = isCrossing
    ? [stormB.dirX, stormB.dirZ]
    : rotateDir2D(primary.dirX, primary.dirZ, 12);
  const d2: [number, number] = rotateDir2D(stormA.dirX, stormA.dirZ, -10);
  const d3: [number, number] = isCrossing
    ? rotateDir2D(stormB.dirX, stormB.dirZ, 11)
    : rotateDir2D(primary.dirX, primary.dirZ, -20);
  const d4: [number, number] = rotateDir2D(stormA.dirX, stormA.dirZ, 18);
  const d5: [number, number] = isCrossing
    ? rotateDir2D(stormB.dirX, stormB.dirZ, -19)
    : rotateDir2D(primary.dirX, primary.dirZ, -28);

  const specs: Array<{
    dir: [number, number];
    lambda: number;
    weight: number;
    steep: number;
    phase: number;
    speedMul: number;
  }> = [
    { dir: d0, lambda: 72, weight: 0.96, steep: 0.44, phase: 0.0, speedMul: 0.96 },
    { dir: d1, lambda: isCrossing ? 64 : 54, weight: isCrossing ? 0.92 : 0.68, steep: 0.42, phase: 0.55, speedMul: 1.0 },
    { dir: d2, lambda: 40, weight: 0.46, steep: 0.38, phase: 1.45, speedMul: 1.06 },
    { dir: d3, lambda: 29, weight: 0.34, steep: 0.34, phase: 2.35, speedMul: 1.12 },
    { dir: d4, lambda: 18.5, weight: 0.21 * (0.6 + 0.65 * windNorm), steep: 0.28, phase: 3.1, speedMul: 1.2 },
    { dir: d5, lambda: 12.2, weight: 0.14 * (0.55 + 0.75 * windNorm), steep: 0.24, phase: 4.2, speedMul: 1.28 },
  ];

  // Guarantee Σ (Q_i * k_i * A_i) <= 0.74 so Gerstner crests sharpen dramatically without ever folding
  const rawWaves = specs.map((sp) => {
    const disp = computeAiryDispersion(sp.lambda, depthM);
    const amp = baseScale * sp.weight;
    return {
      dirX: sp.dir[0],
      dirZ: sp.dir[1],
      amp,
      k: disp.k,
      omega: disp.omega * sp.speedMul,
      steepness: sp.steep,
      phase: sp.phase,
    };
  });

  let totalPinch = 0;
  for (let i = 0; i < rawWaves.length; i++) {
    totalPinch += rawWaves[i].steepness * rawWaves[i].k * rawWaves[i].amp;
  }
  if (totalPinch > 0.74) {
    const scaleQ = 0.74 / totalPinch;
    for (let i = 0; i < rawWaves.length; i++) {
      rawWaves[i].steepness *= scaleQ;
    }
  }

  // Mode-specific Rogue / Breather / Dispersive focused wave peak (centered at 0,0)
  let rogueAmp = 0;
  let rogueRadius = 19.5;
  if (params.mode === 'crossing_seas') {
    const autoFocus = Math.pow(Math.max(0, Math.sin(timeSec * 0.34 - 0.4)), 6) * 0.48;
    const strength = Math.max(autoFocus, pulseEnv);
    const angleEff = 0.78 + 0.34 * Math.sin((Math.max(0, Math.min(90, params.crossingAngleDeg)) * Math.PI) / 180);
    rogueAmp = strength * hsM * (1.42 + 0.38 * angleEff);
    rogueRadius = 18.5;
  } else if (params.mode === 'benjamin_feir') {
    const breatherCycle = Math.pow(Math.max(0, Math.cos(timeSec * 0.42)), 4) * 0.62;
    const strength = Math.max(breatherCycle, pulseEnv);
    rogueAmp = strength * hsM * 1.48;
    rogueRadius = 17.0;
  } else if (params.mode === 'dispersive') {
    const cycleT =
      params.roguePulseAgeSec !== null && params.roguePulseAgeSec < 10
        ? params.roguePulseAgeSec - 3.0
        : (timeSec % 11.0) - 5.5;
    const focusEnv = Math.exp(-Math.pow(cycleT / 1.9, 2));
    const strength = Math.max(focusEnv * 0.82, pulseEnv);
    rogueAmp = strength * hsM * 1.52;
    rogueRadius = 21.0;
  } else if (params.mode === 'swell' && pulseEnv > 0.005) {
    rogueAmp = pulseEnv * hsM * 1.28;
    rogueRadius = 20.0;
  }

  // Tsunami shoaling bore front traveling along primary wind vector
  let tsunamiFrontU = -90;
  let tsunamiAmp = 0;
  if (isTsunami) {
    const cycleSec = 13.5;
    const activeT =
      params.roguePulseAgeSec !== null && params.roguePulseAgeSec < 11
        ? params.roguePulseAgeSec * 1.15
        : timeSec % cycleSec;
    const progress = Math.min(1.05, activeT / 10.5);
    tsunamiFrontU = -82 + 148 * Math.pow(progress, 0.75);
    const shoalBoost = Math.max(0.25, Math.min(1, (tsunamiFrontU + 75) / 115));
    tsunamiAmp = (12.5 + hsM * 0.95) * (0.28 + 0.72 * shoalBoost * shoalBoost);
  }

  return {
    primaryDirX: primary.dirX,
    primaryDirZ: primary.dirZ,
    dir1X: stormA.dirX,
    dir1Z: stormA.dirZ,
    dir2X: stormB.dirX,
    dir2Z: stormB.dirZ,
    hsM,
    windNorm,
    waves: rawWaves as GpuOceanUniformPack['waves'],
    rogueAmp,
    rogueSign,
    rogueRadius,
    tsunamiActive: isTsunami ? 1 : 0,
    tsunamiFrontU,
    tsunamiAmp,
    isIsland: presetId === 'island_lighthouse' ? 1 : 0,
  };
}

/**
 * Fast, zero-allocation JS mirror of the 3D GPU GLSL vertex shader wave elevation.
 * Uses the EXACT same Gerstner directions, amplitudes, k, ω, rogue spike, tsunami bore,
 * island shoreline damping, and horizon taper as the GPU shader.
 */
export function sampleWaveHeight(
  x: number,
  z: number,
  timeSec: number,
  pack: GpuOceanUniformPack
): number {
  let y = 0;
  for (let i = 0; i < 6; i++) {
    const w = pack.waves[i];
    const phase = (x * w.dirX + z * w.dirZ) * w.k - w.omega * timeSec + w.phase;
    y += w.amp * Math.cos(phase);
  }

  // Focused Rogue Wave / Rogue Hole Gaussian crest + flanking troughs
  if (pack.rogueAmp > 0.005) {
    const r2 = x * x + z * z;
    const rad = Math.max(8, pack.rogueRadius);
    const core = Math.exp(-r2 / (rad * rad));
    const r = Math.sqrt(r2);
    const ringDiff = (r - rad * 1.28) / (rad * 0.56);
    const ring = Math.exp(-ringDiff * ringDiff);
    y += pack.rogueSign * pack.rogueAmp * (core - 0.30 * ring);
  }

  // Advancing Tsunami bore along primary wind direction
  if (pack.tsunamiActive > 0.5) {
    const uProj = x * pack.primaryDirX + z * pack.primaryDirZ;
    const du = uProj - pack.tsunamiFrontU;
    const asymW = du > 0 ? 11.5 : 26.0;
    const bore = pack.tsunamiAmp * Math.exp(-(du * du) / (asymW * asymW));
    const drawbackD = (du - 16.0) / 11.5;
    const drawback = -pack.tsunamiAmp * 0.24 * Math.exp(-drawbackD * drawbackD);
    y += pack.rogueSign * (bore + drawback);
  }

  // Island shoreline radial damping centered at (42, 0)
  if (pack.isIsland > 0.5) {
    const dist = Math.hypot(x - 42, z);
    if (dist < 22) {
      const t = Math.max(0, Math.min(1, (dist - 13.5) / (22.0 - 13.5)));
      const smooth = t * t * (3 - 2 * t);
      y *= 0.03 + 0.97 * smooth;
    }
  }

  // Smooth distant horizon amplitude fade beyond 185 m
  const distOrigin = Math.hypot(x, z);
  if (distOrigin > 185) {
    const farT = Math.min(1, (distOrigin - 185) / 145);
    y *= 1 - 0.62 * farT * farT;
  }

  return y;
}

export interface FourPointBuoyancyResult {
  heaveM: number;
  pitchRad: number;
  rollRad: number;
  bowY: number;
  sternY: number;
  portY: number;
  starboardY: number;
}

/**
 * 4-point hull buoyancy sampler (bow, stern, port, starboard) synchronized 1:1 with the GPU ocean shader.
 * Produces dramatic, realistic heave, pitch (nose up = +pitchRad -> rotation.z), and roll (starboard up = +rollRad -> -rotation.x)
 * for both Perahu Sampan and Kapal Kargo.
 */
export function computeVesselBuoyancy4Point(
  centerX: number,
  centerZ: number,
  timeSec: number,
  pack: GpuOceanUniformPack,
  presetId: OceanPresetId
): FourPointBuoyancyResult {
  const halfLen = presetId === 'cargo_ship' ? 21.0 : presetId === 'sampan' ? 4.0 : 8.5;
  const halfBeam = presetId === 'cargo_ship' ? 6.2 : presetId === 'sampan' ? 1.55 : 3.5;

  const bowY = sampleWaveHeight(centerX + halfLen, centerZ, timeSec, pack);
  const sternY = sampleWaveHeight(centerX - halfLen, centerZ, timeSec, pack);
  const portY = sampleWaveHeight(centerX, centerZ - halfBeam, timeSec, pack);
  const starboardY = sampleWaveHeight(centerX, centerZ + halfBeam, timeSec, pack);
  const centerY = sampleWaveHeight(centerX, centerZ, timeSec, pack);

  const avg4 = (bowY + sternY + portY + starboardY) * 0.25;
  const freeboardLift = presetId === 'cargo_ship' ? 0.65 : presetId === 'sampan' ? 0.22 : 0.35;
  // Blend center & 4-point waterline average so hull sits cleanly on wave surface without sinking into crests
  const heaveM = centerY * 0.45 + avg4 * 0.55 + freeboardLift;

  const rawPitch = Math.atan2(bowY - sternY, 2 * halfLen);
  const rawRoll = Math.atan2(starboardY - portY, 2 * halfBeam);

  // Sampan tilts & plunges dramatically; Cargo Ship pitches authoritatively with heavy inertia
  const gain = presetId === 'sampan' ? 1.12 : presetId === 'cargo_ship' ? 0.92 : 1.0;
  const maxPitch = presetId === 'sampan' ? 0.72 : 0.52;
  const maxRoll = presetId === 'sampan' ? 0.68 : 0.46;

  const pitchRad = Math.max(-maxPitch, Math.min(maxPitch, rawPitch * gain));
  const rollRad = Math.max(-maxRoll, Math.min(maxRoll, rawRoll * gain));

  return { heaveM, pitchRad, rollRad, bowY, sternY, portY, starboardY };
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
