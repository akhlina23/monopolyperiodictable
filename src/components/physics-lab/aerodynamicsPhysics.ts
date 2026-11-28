export type NacaAirfoilId = 'naca0012' | 'naca2412' | 'naca4415';

export interface AirfoilProfileSpec {
  id: NacaAirfoilId;
  code: string;
  nameId: string;
  descriptionId: string;
  maxCamber: number; // m (fraction of chord)
  camberPos: number; // p (fraction of chord)
  thickness: number; // t (fraction of chord)
  zeroLiftAlphaDeg: number;
  stallAlphaDeg: number;
  baseDragCd0: number;
}

export const AIRFOIL_PROFILES: Record<NacaAirfoilId, AirfoilProfileSpec> = {
  naca0012: {
    id: 'naca0012',
    code: 'NACA 0012',
    nameId: 'Simetris (Akrobatik)',
    descriptionId: 'Profil simetris 12% tanpa camber; gaya angkat 0 saat AoA 0°.',
    maxCamber: 0.0,
    camberPos: 0.4,
    thickness: 0.12,
    zeroLiftAlphaDeg: 0,
    stallAlphaDeg: 15.0,
    baseDragCd0: 0.014,
  },
  naca2412: {
    id: 'naca2412',
    code: 'NACA 2412',
    nameId: 'Camber Ringan (Cessna)',
    descriptionId: 'Profil sayap pesawat latih klasik dengan efisiensi L/D seimbang.',
    maxCamber: 0.02,
    camberPos: 0.4,
    thickness: 0.12,
    zeroLiftAlphaDeg: -2.1,
    stallAlphaDeg: 16.0,
    baseDragCd0: 0.016,
  },
  naca4415: {
    id: 'naca4415',
    code: 'NACA 4415',
    nameId: 'High-Lift (Camber Tebal)',
    descriptionId: 'Camber 4% & ketebalan 15% menghasilkan gaya angkat besar pada kecepatan rendah.',
    maxCamber: 0.04,
    camberPos: 0.4,
    thickness: 0.15,
    zeroLiftAlphaDeg: -4.2,
    stallAlphaDeg: 17.0,
    baseDragCd0: 0.021,
  },
};

export interface AirfoilTelemetry {
  cl: number;
  cd: number;
  ldRatio: number;
  dynamicPressurePa: number;
  liftForceNPerSpan: number;
  dragForceNPerSpan: number;
  reynoldsApprox: number;
  isStalled: boolean;
  flowRegimeId: string;
}

const AIR_DENSITY_KG_M3 = 1.225;
const AIR_KINEMATIC_VISCOSITY = 1.5e-5;

/**
 * Computes realistic thin-airfoil + post-stall aerodynamic coefficients for a NACA 4-digit section.
 */
export function computeAirfoilTelemetry(
  profileId: NacaAirfoilId,
  airspeedMs: number,
  angleOfAttackDeg: number
): AirfoilTelemetry {
  const spec = AIRFOIL_PROFILES[profileId];
  const v = Math.max(5, Math.min(140, airspeedMs));
  const alphaDeg = Math.max(-15, Math.min(28, angleOfAttackDeg));
  const effAlphaDeg = alphaDeg - spec.zeroLiftAlphaDeg;
  const effAlphaRad = (effAlphaDeg * Math.PI) / 180;
  const absAlpha = Math.abs(alphaDeg);

  const isStalled = absAlpha > spec.stallAlphaDeg;

  // Thin airfoil linear slope ~ 2*pi*alpha up to stall, followed by post-stall lift collapse
  let clLinear = 2 * Math.PI * Math.sin(effAlphaRad) * 0.92;
  let cl = clLinear;
  let stallExcess = 0;

  if (isStalled) {
    stallExcess = absAlpha - spec.stallAlphaDeg;
    const stallDropFactor = Math.max(0.28, Math.exp(-stallExcess * 0.14));
    const peakSign = Math.sign(clLinear || 1);
    const peakCl =
      2 *
      Math.PI *
      Math.sin(((spec.stallAlphaDeg - spec.zeroLiftAlphaDeg * peakSign) * Math.PI) / 180) *
      0.92;
    cl = peakSign * Math.abs(peakCl) * stallDropFactor;
  }

  // Parasitic + induced drag + sharp pressure-drag spike in stall separation
  const inducedCd = (cl * cl) / (Math.PI * 6.2 * 0.85);
  const stallDragPenalty = isStalled ? 0.08 + stallExcess * 0.042 : 0;
  const cd = Math.max(0.01, spec.baseDragCd0 + inducedCd + stallDragPenalty);
  const ldRatio = cl / cd;

  const q = 0.5 * AIR_DENSITY_KG_M3 * v * v;
  const chordM = 1.0;
  const liftForceNPerSpan = q * chordM * cl;
  const dragForceNPerSpan = q * chordM * cd;
  const reynoldsApprox = (v * chordM) / AIR_KINEMATIC_VISCOSITY;

  let flowRegimeId = 'Laminar Terkendali';
  if (isStalled) {
    flowRegimeId = 'STALL · Separasi Aliran';
  } else if (absAlpha >= spec.stallAlphaDeg - 3) {
    flowRegimeId = 'Mendekati Batas Stall';
  } else if (v >= 85) {
    flowRegimeId = 'Aliran Cepat (Subsonik)';
  }

  return {
    cl: Math.round(cl * 1000) / 1000,
    cd: Math.round(cd * 1000) / 1000,
    ldRatio: Math.round(ldRatio * 10) / 10,
    dynamicPressurePa: Math.round(q),
    liftForceNPerSpan: Math.round(liftForceNPerSpan),
    dragForceNPerSpan: Math.round(dragForceNPerSpan),
    reynoldsApprox: Math.round(reynoldsApprox),
    isStalled,
    flowRegimeId,
  };
}

/**
 * Generates closed NACA 4-digit airfoil polygon vertices normalized around mid-chord (x in [-0.5, 0.5]).
 */
export function buildNacaAirfoilPoints(
  profileId: NacaAirfoilId,
  segments = 36
): Array<{ x: number; y: number }> {
  const { maxCamber: m, camberPos: p, thickness: t } = AIRFOIL_PROFILES[profileId];
  const upper: Array<{ x: number; y: number }> = [];
  const lower: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= segments; i++) {
    // Cosine spacing gives smoother leading edge curvature
    const beta = (i / segments) * Math.PI;
    const x = 0.5 * (1 - Math.cos(beta));

    const yt =
      5 *
      t *
      (0.2969 * Math.sqrt(x) -
        0.126 * x -
        0.3516 * x * x +
        0.2843 * x * x * x -
        0.1015 * x * x * x * x);

    let yc = 0;
    let dycDx = 0;
    if (m > 0 && p > 0) {
      if (x < p) {
        yc = (m / (p * p)) * (2 * p * x - x * x);
        dycDx = ((2 * m) / (p * p)) * (p - x);
      } else {
        yc = (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x);
        dycDx = ((2 * m) / ((1 - p) * (1 - p))) * (p - x);
      }
    }

    const theta = Math.atan(dycDx);
    const xu = x - yt * Math.sin(theta) - 0.45;
    const yu = yc + yt * Math.cos(theta);
    const xl = x + yt * Math.sin(theta) - 0.45;
    const yl = yc - yt * Math.cos(theta);

    upper.push({ x: xu, y: yu });
    lower.push({ x: xl, y: yl });
  }

  return [...upper, ...lower.reverse()];
}

/**
 * Evaluates normalized 2D airflow velocity (vx, vy) and speed ratio around the airfoil
 * using a smooth doublet + bound-vortex circulation + stall wake model.
 */
export function evaluateAirfoilFlowField(
  px: number,
  py: number,
  cx: number,
  cy: number,
  chordPx: number,
  angleOfAttackDeg: number,
  cl: number,
  isStalled: boolean,
  timeSec: number
): { vx: number; vy: number; speedRatio: number } {
  const dx = (px - cx) / (chordPx * 0.52);
  const dy = (py - cy) / (chordPx * 0.52);
  const r2 = dx * dx + dy * dy;
  const safeR2 = Math.max(0.28, r2);

  // Doublet deflection (pushes streamlines cleanly around the airfoil body)
  const a2 = 0.24;
  const invR4 = 1 / (safeR2 * safeR2);
  let vx = 1 - a2 * (dx * dx - dy * dy) * invR4;
  let vy = -a2 * (2 * dx * dy) * invR4;

  // Bound circulation proportional to Cl (accelerates upper surface, slows lower surface -> Bernoulli lift)
  const gamma = cl * 0.29;
  vx += (gamma * (-dy)) / (safeR2 + 0.12);
  vy += (gamma * dx) / (safeR2 + 0.12);

  // Downwash behind trailing edge proportional to AoA & Cl
  if (dx > 0.35) {
    const wakeEnvelope = Math.exp(-dy * dy * 1.4) * Math.min(1, (dx - 0.35) * 0.9);
    const aoaRad = (angleOfAttackDeg * Math.PI) / 180;
    vy += wakeEnvelope * (0.28 * Math.sin(aoaRad) + cl * 0.14);

    // Kármán-like turbulent wake vortices when stalled
    if (isStalled) {
      const vortexFreq = 5.4;
      const shed = Math.sin(dx * 5.2 - timeSec * vortexFreq) * wakeEnvelope;
      vx -= wakeEnvelope * 0.36;
      vy += shed * 0.62;
    }
  }

  const mag = Math.hypot(vx, vy);
  return {
    vx,
    vy,
    speedRatio: Math.max(0.4, Math.min(1.85, mag)),
  };
}
