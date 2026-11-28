/**
 * Real-time 2D/3D Geometric Optics & Ray-Tracing Physics Engine.
 * Supports Cauchy spectral dispersion (400–700 nm + White Light rainbow),
 * Snell's Law refraction, Total Internal Reflection (TIR), thin/thick biconvex &
 * biconcave lenses, flat & curved spherical mirrors, and optical fiber waveguides.
 */

export type OpticalMediumId = 'air' | 'water' | 'crown_glass' | 'flint_glass' | 'diamond';

export interface OpticalMediumSpec {
  id: OpticalMediumId;
  nameId: string;
  nBase: number; // Refractive index at Fraunhofer d-line (587.6 nm)
  cauchyB: number; // Dispersion coefficient B (um^2)
  tintHex: string;
}

export const OPTICAL_MEDIA: Record<OpticalMediumId, OpticalMediumSpec> = {
  air: {
    id: 'air',
    nameId: 'Udara',
    nBase: 1.0003,
    cauchyB: 0.00001,
    tintHex: '#94A3B8',
  },
  water: {
    id: 'water',
    nameId: 'Air',
    nBase: 1.333,
    cauchyB: 0.0031,
    tintHex: '#38BDF8',
  },
  crown_glass: {
    id: 'crown_glass',
    nameId: 'Kaca',
    nBase: 1.52,
    cauchyB: 0.0068,
    tintHex: '#7DD3FC',
  },
  flint_glass: {
    id: 'flint_glass',
    nameId: 'Kaca Flinta',
    nBase: 1.66,
    cauchyB: 0.0175,
    tintHex: '#A5F3FC',
  },
  diamond: {
    id: 'diamond',
    nameId: 'Berlian',
    nBase: 2.417,
    cauchyB: 0.029,
    tintHex: '#E0F2FE',
  },
};

export const OPTICAL_MEDIA_LIST: OpticalMediumSpec[] = Object.values(OPTICAL_MEDIA);

export type OpticalElementKind =
  | 'prism'
  | 'convex_lens'
  | 'concave_lens'
  | 'flat_mirror'
  | 'curved_mirror'
  | 'fiber_core';

export type OpticsPresetId = 'prism' | 'lens' | 'mirror' | 'tir';

export interface OpticsPresetSpec {
  id: OpticsPresetId;
  label: string;
  subtitle: string;
}

export const OPTICS_PRESETS: OpticsPresetSpec[] = [
  {
    id: 'prism',
    label: 'Prisma Dispersi Pelangi',
    subtitle: 'Dispersi cahaya putih menjadi spektrum 400–700 nm',
  },
  {
    id: 'lens',
    label: 'Lensa Cembung / Cekung',
    subtitle: 'Konvergensi berkas paralel & jarak fokus f',
  },
  {
    id: 'mirror',
    label: 'Cermin Datar & Lengkung',
    subtitle: 'Hukum pemantulan θi = θr & titik fokus cermin',
  },
  {
    id: 'tir',
    label: 'TIR / Serat Optik',
    subtitle: 'Pemantulan internal sempurna di dalam inti kaca',
  },
];

export interface OpticalElement {
  id: string;
  kind: OpticalElementKind;
  label: string;
  /** World X in bench units [-6, 6] */
  x: number;
  /** World Y in bench units [-3.2, 3.2] (mapped to -Z in 3D) */
  y: number;
  /** Rotation in degrees */
  angleDeg: number;
  /** Characteristic half-size / radius / height */
  size: number;
  /** Thickness (used for lenses and fiber core) */
  thickness: number;
  /** Radius of curvature (used for lenses & curved mirrors) */
  curvatureR: number;
  /** Medium refractive index override (if linked to n2, updated dynamically) */
  useMediumN2?: boolean;
  customN?: number;
}

export interface LaserSourceState {
  x: number;
  y: number;
  angleDeg: number;
  wavelengthNm: number;
  isWhiteLight: boolean;
  beamCount: 1 | 3 | 5;
  beamSpacing: number;
}

export interface RaySegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  wavelengthNm: number;
  colorHex: string;
  intensity: number;
  isTir: boolean;
  insideElementId: string | null;
}

export interface RayHitInteraction {
  x: number;
  y: number;
  nx: number;
  ny: number;
  inDx: number;
  inDy: number;
  outDx: number;
  outDy: number;
  theta1Deg: number;
  theta2Deg: number | null; // null if reflected or TIR
  criticalAngleDeg: number | null;
  isTir: boolean;
  isReflection: boolean;
  n1: number;
  n2: number;
  elementId: string;
  wavelengthNm: number;
}

export interface OpticsTelemetry {
  incidentAngleDeg: number;
  refractedAngleDeg: number | null;
  criticalAngleDeg: number | null;
  isTirOccurred: boolean;
  tirBounceCount: number;
  focalLengthCm: number | null;
  n1Effective: number;
  n2Effective: number;
  dispersionSpreadDeg: number;
  totalSegments: number;
  primaryHit: RayHitInteraction | null;
}

export interface OpticsTraceResult {
  segments: RaySegment[];
  interactions: RayHitInteraction[];
  telemetry: OpticsTelemetry;
}

export const BENCH_HALF_W = 6.0;
export const BENCH_HALF_H = 3.2;

/** Seven calibrated spectral wavelengths for vivid rainbow dispersion */
export const WHITE_LIGHT_WAVELENGTHS = [415, 455, 490, 535, 580, 625, 680] as const;

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Convert visible wavelength (380–720 nm) into RGB [0..255].
 */
export function wavelengthToRgb(nm: number): { r: number; g: number; b: number } {
  const w = clamp(nm, 380, 720);
  let r = 0;
  let g = 0;
  let b = 0;

  if (w >= 380 && w < 440) {
    r = -(w - 440) / (440 - 380);
    g = 0;
    b = 1;
  } else if (w >= 440 && w < 490) {
    r = 0;
    g = (w - 440) / (490 - 440);
    b = 1;
  } else if (w >= 490 && w < 510) {
    r = 0;
    g = 1;
    b = -(w - 510) / (510 - 490);
  } else if (w >= 510 && w < 580) {
    r = (w - 510) / (580 - 510);
    g = 1;
    b = 0;
  } else if (w >= 580 && w < 645) {
    r = 1;
    g = -(w - 645) / (645 - 580);
    b = 0;
  } else {
    r = 1;
    g = 0;
    b = 0;
  }

  let factor = 1.0;
  if (w < 420) {
    factor = 0.45 + (0.55 * (w - 380)) / 40;
  } else if (w > 670) {
    factor = 0.55 + (0.45 * (720 - w)) / 50;
  }

  const gamma = 0.8;
  return {
    r: Math.round(255 * Math.pow(r * factor, gamma)),
    g: Math.round(255 * Math.pow(g * factor, gamma)),
    b: Math.round(255 * Math.pow(b * factor, gamma)),
  };
}

export function wavelengthToHex(nm: number): string {
  const { r, g, b } = wavelengthToRgb(nm);
  const hex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * Compute dispersive refractive index using Cauchy's empirical relation.
 * Scaled cleanly so rainbow angular dispersion is scientifically ordered
 * (violet bends most, red bends least) and visually unmistakable on the bench.
 */
export function computeDispersiveIndex(
  nBase: number,
  wavelengthNm: number,
  dispersionScale = 2.6
): number {
  const lamUm = clamp(wavelengthNm, 380, 720) / 1000;
  const refUm = 0.5876;
  // Estimate Abbe-like Cauchy B from refractive index for continuous custom n sliders
  const estB = nBase <= 1.02 ? 0.00001 : Math.max(0.003, (nBase - 1.0) * 0.022);
  const delta = estB * dispersionScale * (1 / (lamUm * lamUm) - 1 / (refUm * refUm));
  return Math.max(1.0, nBase + delta);
}

/**
 * Snell's Law solver returning refracted angle (deg) or TIR flag.
 */
export function computeSnellLaw(
  n1: number,
  n2: number,
  incidentAngleDeg: number
): {
  refractedAngleDeg: number | null;
  criticalAngleDeg: number | null;
  isTir: boolean;
} {
  const absTheta1 = clamp(Math.abs(incidentAngleDeg), 0, 89.9);
  const rad1 = (absTheta1 * Math.PI) / 180;
  const criticalAngleDeg = n1 > n2 ? (Math.asin(clamp(n2 / n1, 0, 1)) * 180) / Math.PI : null;
  const sin2 = (n1 / n2) * Math.sin(rad1);

  if (sin2 >= 1.0 - 1e-6) {
    return {
      refractedAngleDeg: null,
      criticalAngleDeg,
      isTir: true,
    };
  }
  return {
    refractedAngleDeg: (Math.asin(clamp(sin2, -1, 1)) * 180) / Math.PI,
    criticalAngleDeg,
    isTir: false,
  };
}

/**
 * Compute thin/thick lens or curved mirror focal length in centimeters
 * (1 bench unit = 10 cm).
 */
export function computeElementFocalLengthCm(
  el: OpticalElement,
  nEnv: number,
  nObj: number
): number | null {
  const scaleCm = 10;
  if (el.kind === 'convex_lens') {
    const relN = nObj / Math.max(1.0, nEnv);
    if (Math.abs(relN - 1) < 1e-4) return null;
    const R = Math.max(0.5, el.curvatureR);
    // Symmetric biconvex lensmaker: 1/f = (n_rel - 1) * (2/R - (n_rel - 1)*d/(n_rel * R^2))
    const d = Math.max(0.08, el.thickness);
    const invF = (relN - 1) * (2 / R - ((relN - 1) * d) / (relN * R * R));
    return Math.abs(invF) > 1e-5 ? (1 / invF) * scaleCm : null;
  }
  if (el.kind === 'concave_lens') {
    const relN = nObj / Math.max(1.0, nEnv);
    if (Math.abs(relN - 1) < 1e-4) return null;
    const R = Math.max(0.5, el.curvatureR);
    const d = Math.max(0.08, el.thickness);
    const invF = (relN - 1) * (-2 / R - ((relN - 1) * d) / (relN * R * R));
    return Math.abs(invF) > 1e-5 ? (1 / invF) * scaleCm : null;
  }
  if (el.kind === 'curved_mirror') {
    // Concave mirror if curvatureR > 0 -> f = R / 2
    return (el.curvatureR * 0.5) * scaleCm;
  }
  return null;
}

/**
 * Build preset bench configurations (shared across 2D and 3D modes).
 */
export function buildOpticsPreset(presetId: OpticsPresetId): {
  laser: LaserSourceState;
  elements: OpticalElement[];
  n1Medium: OpticalMediumId;
  n2Medium: OpticalMediumId;
  n1Value: number;
  n2Value: number;
} {
  if (presetId === 'prism') {
    return {
      laser: {
        x: -4.85,
        y: -0.45,
        angleDeg: 14,
        wavelengthNm: 532,
        isWhiteLight: true,
        beamCount: 1,
        beamSpacing: 0.42,
      },
      elements: [
        {
          id: 'prism-main',
          kind: 'prism',
          label: 'Prisma Dispersi',
          x: -0.55,
          y: 0.05,
          angleDeg: 0,
          size: 1.55,
          thickness: 0.8,
          curvatureR: 3.0,
          useMediumN2: true,
        },
      ],
      n1Medium: 'air',
      n2Medium: 'flint_glass',
      n1Value: OPTICAL_MEDIA.air.nBase,
      n2Value: OPTICAL_MEDIA.flint_glass.nBase,
    };
  }

  if (presetId === 'lens') {
    return {
      laser: {
        x: -5.1,
        y: 0.0,
        angleDeg: 0,
        wavelengthNm: 495,
        isWhiteLight: false,
        beamCount: 5,
        beamSpacing: 0.44,
      },
      elements: [
        {
          id: 'lens-convex-1',
          kind: 'convex_lens',
          label: 'Lensa Cembung',
          x: -0.65,
          y: 0.0,
          angleDeg: 0,
          size: 1.45,
          thickness: 0.48,
          curvatureR: 2.55,
          useMediumN2: true,
        },
      ],
      n1Medium: 'air',
      n2Medium: 'crown_glass',
      n1Value: OPTICAL_MEDIA.air.nBase,
      n2Value: OPTICAL_MEDIA.crown_glass.nBase,
    };
  }

  if (presetId === 'mirror') {
    return {
      laser: {
        x: -5.0,
        y: 0.0,
        angleDeg: 0,
        wavelengthNm: 532,
        isWhiteLight: false,
        beamCount: 3,
        beamSpacing: 0.5,
      },
      elements: [
        {
          id: 'mirror-concave-1',
          kind: 'curved_mirror',
          label: 'Cermin Cekung',
          x: 2.85,
          y: 0.0,
          angleDeg: 0,
          size: 1.55,
          thickness: 0.14,
          curvatureR: 3.6,
          useMediumN2: false,
        },
        {
          id: 'mirror-flat-1',
          kind: 'flat_mirror',
          label: 'Cermin Datar',
          x: -0.9,
          y: -1.65,
          angleDeg: 28,
          size: 1.1,
          thickness: 0.1,
          curvatureR: 5,
          useMediumN2: false,
        },
      ],
      n1Medium: 'air',
      n2Medium: 'crown_glass',
      n1Value: OPTICAL_MEDIA.air.nBase,
      n2Value: OPTICAL_MEDIA.crown_glass.nBase,
    };
  }

  // 'tir' — Total Internal Reflection / Optical Fiber Waveguide
  return {
    laser: {
      x: -4.95,
      y: -0.32,
      angleDeg: 24,
      wavelengthNm: 635,
      isWhiteLight: false,
      beamCount: 1,
      beamSpacing: 0.35,
    },
    elements: [
      {
        id: 'fiber-core-1',
        kind: 'fiber_core',
        label: 'Inti Serat Optik',
        x: 0.4,
        y: 0.0,
        angleDeg: 0,
        size: 4.15, // half-length
        thickness: 0.88, // half-height is thickness/2 = 0.44 -> total height 0.88
        curvatureR: 4.0,
        useMediumN2: true,
      },
    ],
    n1Medium: 'air',
    n2Medium: 'flint_glass',
    n1Value: OPTICAL_MEDIA.air.nBase,
    n2Value: OPTICAL_MEDIA.flint_glass.nBase,
  };
}

// ---------------------------------------------------------------------------
// Analytic Geometry Primitives for Exact Ray Intersection
// ---------------------------------------------------------------------------

interface SurfacePrimitive {
  elementId: string;
  kind: 'segment' | 'arc';
  isMirror: boolean;
  /** For segments: endpoints (ax, ay) -> (bx, by) */
  ax?: number;
  ay?: number;
  bx?: number;
  by?: number;
  /** For arcs: center (cx, cy), radius, minAngle, maxAngle (local) or half-chord test */
  cx?: number;
  cy?: number;
  r?: number;
  /** Chord filter for arc: point dot (dirX, dirY) relative to center must be >= cosHalfSpan */
  arcMidX?: number;
  arcMidY?: number;
  arcCosLimit?: number;
  /** Outward-pointing reference for refractive surfaces */
  outwardSign?: number;
}

function toLocal(el: OpticalElement, wx: number, wy: number): { lx: number; ly: number } {
  const rad = (-el.angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = wx - el.x;
  const dy = wy - el.y;
  return { lx: dx * c - dy * s, ly: dx * s + dy * c };
}

function toWorld(el: OpticalElement, lx: number, ly: number): { wx: number; wy: number } {
  const rad = (el.angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    wx: el.x + lx * c - ly * s,
    wy: el.y + lx * s + ly * c,
  };
}

/**
 * Returns local-space polygon outline points for rendering & ray intersection of polygon optics.
 */
export function getElementOutlineWorld(el: OpticalElement): Array<{ x: number; y: number }> {
  if (el.kind === 'prism') {
    // Equilateral triangle pointing UP (+Y)
    const R = el.size;
    const pts = [
      { lx: 0, ly: R * 0.92 },
      { lx: -R * 0.84, ly: -R * 0.54 },
      { lx: R * 0.84, ly: -R * 0.54 },
    ];
    return pts.map((p) => {
      const w = toWorld(el, p.lx, p.ly);
      return { x: w.wx, y: w.wy };
    });
  }

  if (el.kind === 'fiber_core') {
    const hw = el.size;
    const hh = el.thickness * 0.5;
    const pts = [
      { lx: -hw, ly: hh },
      { lx: hw, ly: hh },
      { lx: hw, ly: -hh },
      { lx: -hw, ly: -hh },
    ];
    return pts.map((p) => {
      const w = toWorld(el, p.lx, p.ly);
      return { x: w.wx, y: w.wy };
    });
  }

  if (el.kind === 'convex_lens') {
    const h = el.size;
    const R = Math.max(h * 1.15, el.curvatureR);
    const sagitta = R - Math.sqrt(Math.max(0.01, R * R - h * h));
    const halfCenterThick = Math.max(sagitta + 0.08, el.thickness * 0.5);
    const cxRight = -R + halfCenterThick;
    const cxLeft = R - halfCenterThick;
    const steps = 20;
    const pts: Array<{ x: number; y: number }> = [];
    // Right spherical arc (top to bottom)
    for (let i = 0; i <= steps; i++) {
      const ly = h - (2 * h * i) / steps;
      const lx = cxRight + Math.sqrt(Math.max(0, R * R - ly * ly));
      const w = toWorld(el, lx, ly);
      pts.push({ x: w.wx, y: w.wy });
    }
    // Left spherical arc (bottom to top)
    for (let i = 0; i <= steps; i++) {
      const ly = -h + (2 * h * i) / steps;
      const lx = cxLeft - Math.sqrt(Math.max(0, R * R - ly * ly));
      const w = toWorld(el, lx, ly);
      pts.push({ x: w.wx, y: w.wy });
    }
    return pts;
  }

  if (el.kind === 'concave_lens') {
    const h = el.size;
    const R = Math.max(h * 1.18, el.curvatureR);
    const halfCenterThick = Math.max(0.1, el.thickness * 0.34);
    const cxRight = halfCenterThick + R;
    const cxLeft = -halfCenterThick - R;
    const steps = 20;
    const pts: Array<{ x: number; y: number }> = [];
    // Right concave arc (top to bottom)
    for (let i = 0; i <= steps; i++) {
      const ly = h - (2 * h * i) / steps;
      const lx = cxRight - Math.sqrt(Math.max(0, R * R - ly * ly));
      const w = toWorld(el, lx, ly);
      pts.push({ x: w.wx, y: w.wy });
    }
    // Left concave arc (bottom to top)
    for (let i = 0; i <= steps; i++) {
      const ly = -h + (2 * h * i) / steps;
      const lx = cxLeft + Math.sqrt(Math.max(0, R * R - ly * ly));
      const w = toWorld(el, lx, ly);
      pts.push({ x: w.wx, y: w.wy });
    }
    return pts;
  }

  if (el.kind === 'flat_mirror') {
    const h = el.size;
    const a = toWorld(el, 0, -h);
    const b = toWorld(el, 0, h);
    return [
      { x: a.wx, y: a.wy },
      { x: b.wx, y: b.wy },
    ];
  }

  // curved_mirror: reflective concave face opening toward -X in local space
  const h = el.size;
  const R = Math.max(h * 1.15, Math.abs(el.curvatureR));
  const isConcave = el.curvatureR >= 0;
  const steps = 24;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const ly = -h + (2 * h * i) / steps;
    const sag = R - Math.sqrt(Math.max(0, R * R - ly * ly));
    const lx = isConcave ? -sag : sag;
    const w = toWorld(el, lx, ly);
    pts.push({ x: w.wx, y: w.wy });
  }
  return pts;
}

function buildPrimitivesForElement(el: OpticalElement): SurfacePrimitive[] {
  const prims: SurfacePrimitive[] = [];
  const rad = (el.angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);

  const worldDir = (lx: number, ly: number) => ({
    dx: lx * c - ly * s,
    dy: lx * s + ly * c,
  });

  if (el.kind === 'prism' || el.kind === 'fiber_core') {
    const outline = getElementOutlineWorld(el);
    for (let i = 0; i < outline.length; i++) {
      const p1 = outline[i];
      const p2 = outline[(i + 1) % outline.length];
      prims.push({
        elementId: el.id,
        kind: 'segment',
        isMirror: false,
        ax: p1.x,
        ay: p1.y,
        bx: p2.x,
        by: p2.y,
      });
    }
    return prims;
  }

  if (el.kind === 'flat_mirror') {
    const outline = getElementOutlineWorld(el);
    prims.push({
      elementId: el.id,
      kind: 'segment',
      isMirror: true,
      ax: outline[0].x,
      ay: outline[0].y,
      bx: outline[1].x,
      by: outline[1].y,
    });
    return prims;
  }

  if (el.kind === 'curved_mirror') {
    const h = el.size;
    const R = Math.max(h * 1.15, Math.abs(el.curvatureR));
    const isConcave = el.curvatureR >= 0;
    const localCenterX = isConcave ? -R : R;
    const wc = toWorld(el, localCenterX, 0);
    const midDir = worldDir(isConcave ? 1 : -1, 0);
    const halfAngle = Math.asin(clamp(h / R, 0.05, 0.99));
    prims.push({
      elementId: el.id,
      kind: 'arc',
      isMirror: true,
      cx: wc.wx,
      cy: wc.wy,
      r: R,
      arcMidX: midDir.dx,
      arcMidY: midDir.dy,
      arcCosLimit: Math.cos(halfAngle),
    });
    return prims;
  }

  if (el.kind === 'convex_lens') {
    const h = el.size;
    const R = Math.max(h * 1.15, el.curvatureR);
    const sagitta = R - Math.sqrt(Math.max(0.01, R * R - h * h));
    const halfCenterThick = Math.max(sagitta + 0.08, el.thickness * 0.5);
    const halfAngle = Math.asin(clamp(h / R, 0.05, 0.99));
    const cosLim = Math.cos(halfAngle);

    // Right face (bulging +X)
    const cRight = toWorld(el, -R + halfCenterThick, 0);
    const midRight = worldDir(1, 0);
    prims.push({
      elementId: el.id,
      kind: 'arc',
      isMirror: false,
      cx: cRight.wx,
      cy: cRight.wy,
      r: R,
      arcMidX: midRight.dx,
      arcMidY: midRight.dy,
      arcCosLimit: cosLim,
    });

    // Left face (bulging -X)
    const cLeft = toWorld(el, R - halfCenterThick, 0);
    const midLeft = worldDir(-1, 0);
    prims.push({
      elementId: el.id,
      kind: 'arc',
      isMirror: false,
      cx: cLeft.wx,
      cy: cLeft.wy,
      r: R,
      arcMidX: midLeft.dx,
      arcMidY: midLeft.dy,
      arcCosLimit: cosLim,
    });

    // Top and bottom flat rims so internal rays can't leak out the edges
    const edgeX = halfCenterThick - sagitta;
    const tl = toWorld(el, -edgeX, h);
    const tr = toWorld(el, edgeX, h);
    const bl = toWorld(el, -edgeX, -h);
    const br = toWorld(el, edgeX, -h);
    prims.push({
      elementId: el.id,
      kind: 'segment',
      isMirror: false,
      ax: tl.wx,
      ay: tl.wy,
      bx: tr.wx,
      by: tr.wy,
    });
    prims.push({
      elementId: el.id,
      kind: 'segment',
      isMirror: false,
      ax: bl.wx,
      ay: bl.wy,
      bx: br.wx,
      by: br.wy,
    });
    return prims;
  }

  // concave_lens
  const h = el.size;
  const R = Math.max(h * 1.18, el.curvatureR);
  const halfCenterThick = Math.max(0.1, el.thickness * 0.34);
  const sag = R - Math.sqrt(Math.max(0.01, R * R - h * h));
  const halfAngle = Math.asin(clamp(h / R, 0.05, 0.99));
  const cosLim = Math.cos(halfAngle);

  // Right concave face (center at +halfCenterThick + R, arc faces -X)
  const cRight = toWorld(el, halfCenterThick + R, 0);
  const midRight = worldDir(-1, 0);
  prims.push({
    elementId: el.id,
    kind: 'arc',
    isMirror: false,
    cx: cRight.wx,
    cy: cRight.wy,
    r: R,
    arcMidX: midRight.dx,
    arcMidY: midRight.dy,
    arcCosLimit: cosLim,
  });

  // Left concave face (center at -halfCenterThick - R, arc faces +X)
  const cLeft = toWorld(el, -halfCenterThick - R, 0);
  const midLeft = worldDir(1, 0);
  prims.push({
    elementId: el.id,
    kind: 'arc',
    isMirror: false,
    cx: cLeft.wx,
    cy: cLeft.wy,
    r: R,
    arcMidX: midLeft.dx,
    arcMidY: midLeft.dy,
    arcCosLimit: cosLim,
  });

  const rimHalfX = halfCenterThick + sag;
  const tl = toWorld(el, -rimHalfX, h);
  const tr = toWorld(el, rimHalfX, h);
  const bl = toWorld(el, -rimHalfX, -h);
  const br = toWorld(el, rimHalfX, -h);
  prims.push({
    elementId: el.id,
    kind: 'segment',
    isMirror: false,
    ax: tl.wx,
    ay: tl.wy,
    bx: tr.wx,
    by: tr.wy,
  });
  prims.push({
    elementId: el.id,
    kind: 'segment',
    isMirror: false,
    ax: bl.wx,
    ay: bl.wy,
    bx: br.wx,
    by: br.wy,
  });
  return prims;
}

/**
 * Point-in-element test used to determine whether a ray starts or steps inside a refractive body.
 */
export function isPointInsideElement(el: OpticalElement, wx: number, wy: number): boolean {
  if (el.kind === 'flat_mirror' || el.kind === 'curved_mirror') return false;
  const { lx, ly } = toLocal(el, wx, wy);

  if (el.kind === 'fiber_core') {
    return Math.abs(lx) <= el.size && Math.abs(ly) <= el.thickness * 0.5;
  }

  if (el.kind === 'prism') {
    const R = el.size;
    // Barycentric check against equilateral prism
    const ax = 0;
    const ay = R * 0.92;
    const bx = -R * 0.84;
    const by = -R * 0.54;
    const cx = R * 0.84;
    const cy = -R * 0.54;
    const v0x = cx - ax;
    const v0y = cy - ay;
    const v1x = bx - ax;
    const v1y = by - ay;
    const v2x = lx - ax;
    const v2y = ly - ay;
    const dot00 = v0x * v0x + v0y * v0y;
    const dot01 = v0x * v1x + v0y * v1y;
    const dot02 = v0x * v2x + v0y * v2y;
    const dot11 = v1x * v1x + v1y * v1y;
    const dot12 = v1x * v2x + v1y * v2y;
    const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);
    const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
    const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
    return u >= 0 && v >= 0 && u + v <= 1;
  }

  if (el.kind === 'convex_lens') {
    const h = el.size;
    if (Math.abs(ly) > h) return false;
    const R = Math.max(h * 1.15, el.curvatureR);
    const sagitta = R - Math.sqrt(Math.max(0.01, R * R - h * h));
    const halfCenterThick = Math.max(sagitta + 0.08, el.thickness * 0.5);
    const rightBound = -R + halfCenterThick + Math.sqrt(Math.max(0, R * R - ly * ly));
    const leftBound = R - halfCenterThick - Math.sqrt(Math.max(0, R * R - ly * ly));
    return lx >= leftBound && lx <= rightBound;
  }

  // concave_lens
  const h = el.size;
  if (Math.abs(ly) > h) return false;
  const R = Math.max(h * 1.18, el.curvatureR);
  const halfCenterThick = Math.max(0.1, el.thickness * 0.34);
  const rightBound = halfCenterThick + R - Math.sqrt(Math.max(0, R * R - ly * ly));
  const leftBound = -halfCenterThick - R + Math.sqrt(Math.max(0, R * R - ly * ly));
  return lx >= leftBound && lx <= rightBound;
}

interface HitResult {
  t: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  primitive: SurfacePrimitive;
}

function intersectRayPrimitive(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  prim: SurfacePrimitive
): HitResult | null {
  const EPS = 1e-4;
  if (prim.kind === 'segment') {
    const ax = prim.ax!;
    const ay = prim.ay!;
    const bx = prim.bx!;
    const by = prim.by!;
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-8) return null;
    const qpx = ax - ox;
    const qpy = ay - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t <= EPS || u < -1e-4 || u > 1 + 1e-4) return null;
    const len = Math.hypot(sx, sy);
    let nx = -sy / len;
    let ny = sx / len;
    // Orient normal against incoming ray direction
    if (nx * dx + ny * dy > 0) {
      nx = -nx;
      ny = -ny;
    }
    return { t, x: ox + dx * t, y: oy + dy * t, nx, ny, primitive: prim };
  }

  // Arc intersection (circle-ray quadratic)
  const cx = prim.cx!;
  const cy = prim.cy!;
  const r = prim.r!;
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const cVal = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * cVal;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const candidates = [(-b - sqrtD) * 0.5, (-b + sqrtD) * 0.5];
  let best: HitResult | null = null;
  for (const t of candidates) {
    if (t <= EPS) continue;
    const hx = ox + dx * t;
    const hy = oy + dy * t;
    const rx = (hx - cx) / r;
    const ry = (hy - cy) / r;
    const dotMid = rx * prim.arcMidX! + ry * prim.arcMidY!;
    if (dotMid < prim.arcCosLimit! - 1e-4) continue;
    let nx = rx;
    let ny = ry;
    if (nx * dx + ny * dy > 0) {
      nx = -nx;
      ny = -ny;
    }
    if (!best || t < best.t) {
      best = { t, x: hx, y: hy, nx, ny, primitive: prim };
    }
  }
  return best;
}

function intersectBenchBounds(
  ox: number,
  oy: number,
  dx: number,
  dy: number
): { t: number; x: number; y: number } {
  const maxX = BENCH_HALF_W + 0.4;
  const maxY = BENCH_HALF_H + 0.4;
  let bestT = 18;
  if (Math.abs(dx) > 1e-6) {
    const tx1 = (-maxX - ox) / dx;
    const tx2 = (maxX - ox) / dx;
    if (tx1 > 1e-4) bestT = Math.min(bestT, tx1);
    if (tx2 > 1e-4) bestT = Math.min(bestT, tx2);
  }
  if (Math.abs(dy) > 1e-6) {
    const ty1 = (-maxY - oy) / dy;
    const ty2 = (maxY - oy) / dy;
    if (ty1 > 1e-4) bestT = Math.min(bestT, ty1);
    if (ty2 > 1e-4) bestT = Math.min(bestT, ty2);
  }
  return { t: bestT, x: ox + dx * bestT, y: oy + dy * bestT };
}

/**
 * Run full multi-ray geometric ray-tracing across the optical bench.
 */
export function traceOpticalScene(
  laser: LaserSourceState,
  elements: OpticalElement[],
  n1Base: number,
  n2Base: number
): OpticsTraceResult {
  const elementMap = new Map<string, OpticalElement>();
  const allPrimitives: SurfacePrimitive[] = [];
  for (const el of elements) {
    elementMap.set(el.id, el);
    allPrimitives.push(...buildPrimitivesForElement(el));
  }

  const wavelengths: number[] = laser.isWhiteLight
    ? [...WHITE_LIGHT_WAVELENGTHS]
    : [laser.wavelengthNm];

  const segments: RaySegment[] = [];
  const interactions: RayHitInteraction[] = [];
  const exitAnglesByWave: Array<{ nm: number; angleDeg: number }> = [];

  const laserRad = (laser.angleDeg * Math.PI) / 180;
  const baseDx = Math.cos(laserRad);
  const baseDy = Math.sin(laserRad);
  const perpX = -baseDy;
  const perpY = baseDx;

  const beamOffsets: number[] = [];
  const count = laser.isWhiteLight ? 1 : laser.beamCount;
  const half = (count - 1) * 0.5;
  for (let i = 0; i < count; i++) {
    beamOffsets.push((i - half) * laser.beamSpacing);
  }

  let tirBounceCount = 0;

  for (const offset of beamOffsets) {
    const startX = laser.x + perpX * offset;
    const startY = laser.y + perpY * offset;

    for (let wIdx = 0; wIdx < wavelengths.length; wIdx++) {
      const nm = wavelengths[wIdx];
      const colorHex = laser.isWhiteLight ? wavelengthToHex(nm) : wavelengthToHex(nm);
      const nEnv = computeDispersiveIndex(n1Base, nm, 0.8);

      let ox = startX;
      let oy = startY;
      let dx = baseDx;
      let dy = baseDy;
      let intensity = laser.isWhiteLight ? 0.78 : 1.0;

      // Determine if starting inside any refractive element
      let insideEl: OpticalElement | null = null;
      for (const el of elements) {
        if (isPointInsideElement(el, ox, oy)) {
          insideEl = el;
          break;
        }
      }

      const maxBounces = 16;
      let hitCount = 0;

      for (let bounce = 0; bounce < maxBounces; bounce++) {
        let closest: HitResult | null = null;
        for (const prim of allPrimitives) {
          const hit = intersectRayPrimitive(ox, oy, dx, dy, prim);
          if (hit && (!closest || hit.t < closest.t)) {
            closest = hit;
          }
        }

        if (!closest) {
          const edge = intersectBenchBounds(ox, oy, dx, dy);
          segments.push({
            x1: ox,
            y1: oy,
            x2: edge.x,
            y2: edge.y,
            wavelengthNm: nm,
            colorHex: laser.isWhiteLight && hitCount === 0 ? '#FFFFFF' : colorHex,
            intensity,
            isTir: false,
            insideElementId: insideEl?.id ?? null,
          });
          if (laser.isWhiteLight && hitCount >= 1) {
            exitAnglesByWave.push({ nm, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI });
          }
          break;
        }

        const hitEl = elementMap.get(closest.primitive.elementId)!;
        const segmentColor = laser.isWhiteLight && hitCount === 0 ? '#FFFFFF' : colorHex;
        segments.push({
          x1: ox,
          y1: oy,
          x2: closest.x,
          y2: closest.y,
          wavelengthNm: nm,
          colorHex: segmentColor,
          intensity,
          isTir: false,
          insideElementId: insideEl?.id ?? null,
        });

        hitCount++;
        const nx = closest.nx;
        const ny = closest.ny;
        const cosI = clamp(-(dx * nx + dy * ny), 0, 1);
        const theta1Deg = (Math.acos(cosI) * 180) / Math.PI;

        if (closest.primitive.isMirror) {
          // Pure specular reflection: R = D + 2 cosI N
          const rx = dx + 2 * cosI * nx;
          const ry = dy + 2 * cosI * ny;
          const rLen = Math.hypot(rx, ry) || 1;
          const outDx = rx / rLen;
          const outDy = ry / rLen;

          if (!laser.isWhiteLight || wIdx === Math.floor(wavelengths.length / 2)) {
            interactions.push({
              x: closest.x,
              y: closest.y,
              nx,
              ny,
              inDx: dx,
              inDy: dy,
              outDx,
              outDy,
              theta1Deg,
              theta2Deg: theta1Deg,
              criticalAngleDeg: null,
              isTir: false,
              isReflection: true,
              n1: nEnv,
              n2: nEnv,
              elementId: hitEl.id,
              wavelengthNm: nm,
            });
          }

          ox = closest.x + outDx * 0.0025;
          oy = closest.y + outDy * 0.0025;
          dx = outDx;
          dy = outDy;
          intensity *= 0.96;
          continue;
        }

        // Refractive boundary
        const elBaseN = hitEl.useMediumN2 !== false ? n2Base : (hitEl.customN ?? n2Base);
        const nMat = computeDispersiveIndex(elBaseN, nm, 2.8);
        const isExiting = insideEl?.id === hitEl.id;
        const nFrom = isExiting ? nMat : nEnv;
        const nTo = isExiting ? nEnv : nMat;
        const eta = nFrom / nTo;
        const sin2T = eta * eta * Math.max(0, 1 - cosI * cosI);
        const criticalAngleDeg =
          nFrom > nTo ? (Math.asin(clamp(nTo / nFrom, 0, 1)) * 180) / Math.PI : null;

        if (sin2T >= 1.0 - 1e-6) {
          // Total Internal Reflection!
          const rx = dx + 2 * cosI * nx;
          const ry = dy + 2 * cosI * ny;
          const rLen = Math.hypot(rx, ry) || 1;
          const outDx = rx / rLen;
          const outDy = ry / rLen;
          tirBounceCount++;

          if (!laser.isWhiteLight || wIdx === Math.floor(wavelengths.length / 2)) {
            interactions.push({
              x: closest.x,
              y: closest.y,
              nx,
              ny,
              inDx: dx,
              inDy: dy,
              outDx,
              outDy,
              theta1Deg,
              theta2Deg: null,
              criticalAngleDeg,
              isTir: true,
              isReflection: true,
              n1: nFrom,
              n2: nTo,
              elementId: hitEl.id,
              wavelengthNm: nm,
            });
          }

          ox = closest.x + outDx * 0.0025;
          oy = closest.y + outDy * 0.0025;
          dx = outDx;
          dy = outDy;
          intensity *= 0.96;
          continue;
        }

        // Snell's Law Refraction
        const cosT = Math.sqrt(Math.max(0, 1 - sin2T));
        const tx = eta * dx + (eta * cosI - cosT) * nx;
        const ty = eta * dy + (eta * cosI - cosT) * ny;
        const tLen = Math.hypot(tx, ty) || 1;
        const outDx = tx / tLen;
        const outDy = ty / tLen;
        const theta2Deg = (Math.acos(clamp(cosT, 0, 1)) * 180) / Math.PI;

        if (!laser.isWhiteLight || wIdx === Math.floor(wavelengths.length / 2)) {
          interactions.push({
            x: closest.x,
            y: closest.y,
            nx,
            ny,
            inDx: dx,
            inDy: dy,
            outDx,
            outDy,
            theta1Deg,
            theta2Deg,
            criticalAngleDeg,
            isTir: false,
            isReflection: false,
            n1: nFrom,
            n2: nTo,
            elementId: hitEl.id,
            wavelengthNm: nm,
          });
        }

        ox = closest.x + outDx * 0.003;
        oy = closest.y + outDy * 0.003;
        dx = outDx;
        dy = outDy;
        insideEl = isExiting ? null : hitEl;
        intensity *= 0.94;
      }
    }
  }

  // Pick primary telemetry interaction (prefer TIR interaction if occurred, else first interaction)
  const tirHit = interactions.find((h) => h.isTir) ?? null;
  const primaryHit = tirHit ?? interactions[0] ?? null;

  // Focal length of first lens/curved mirror in scene
  const focalEl =
    elements.find(
      (e) => e.kind === 'convex_lens' || e.kind === 'concave_lens' || e.kind === 'curved_mirror'
    ) ?? null;
  const focalLengthCm = focalEl
    ? computeElementFocalLengthCm(
        focalEl,
        n1Base,
        focalEl.useMediumN2 !== false ? n2Base : (focalEl.customN ?? n2Base)
      )
    : null;

  // Angular dispersion spread across rainbow wavelengths (violet vs red)
  let dispersionSpreadDeg = 0;
  if (exitAnglesByWave.length >= 2) {
    const angles = exitAnglesByWave.map((e) => e.angleDeg);
    dispersionSpreadDeg = Math.abs(Math.max(...angles) - Math.min(...angles));
  }

  // Theoretical critical angle for n2 -> n1 boundary
  const denser = Math.max(n1Base, n2Base);
  const rarer = Math.min(n1Base, n2Base);
  const theoreticalCriticalDeg =
    denser > rarer + 0.002 ? (Math.asin(clamp(rarer / denser, 0, 1)) * 180) / Math.PI : null;

  const telemetry: OpticsTelemetry = {
    incidentAngleDeg: primaryHit ? primaryHit.theta1Deg : Math.abs(laser.angleDeg),
    refractedAngleDeg: primaryHit ? primaryHit.theta2Deg : null,
    criticalAngleDeg: primaryHit?.criticalAngleDeg ?? theoreticalCriticalDeg,
    isTirOccurred: tirBounceCount > 0,
    tirBounceCount,
    focalLengthCm,
    n1Effective: primaryHit ? primaryHit.n1 : n1Base,
    n2Effective: primaryHit ? primaryHit.n2 : n2Base,
    dispersionSpreadDeg,
    totalSegments: segments.length,
    primaryHit,
  };

  return { segments, interactions, telemetry };
}
