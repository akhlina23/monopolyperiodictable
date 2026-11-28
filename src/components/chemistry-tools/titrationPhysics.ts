export type TitrationAcidType = 'hcl' | 'ch3cooh';
export type TitrationStatus = 'under' | 'perfect' | 'overshoot';

export interface TitrationAcidSpec {
  id: TitrationAcidType;
  formulaDisplay: string;
  nameId: string;
  strengthLabelId: string;
  ka: number | null; // null for strong acid HCl
  reactionEquationId: string;
  equivalenceHintId: string;
}

export const TITRATION_ACIDS: Record<TitrationAcidType, TitrationAcidSpec> = {
  hcl: {
    id: 'hcl',
    formulaDisplay: 'HCl',
    nameId: 'Asam Klorida',
    strengthLabelId: 'Asam Kuat',
    ka: null,
    reactionEquationId: 'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)',
    equivalenceHintId:
      'Lonjakan pH sangat curam di sekitar titik ekuivalen (pH 4 → 10 dalam 2–3 tetes). Gunakan mode +1 Tetes Presisi saat warna merah muda mulai bertahan lebih lama.',
  },
  ch3cooh: {
    id: 'ch3cooh',
    formulaDisplay: 'CH₃COOH',
    nameId: 'Asam Asetat (Cuka)',
    strengthLabelId: 'Asam Lemah (Ka = 1,8×10⁻⁵)',
    ka: 1.8e-5,
    reactionEquationId: 'CH₃COOH(aq) + NaOH(aq) ⇌ CH₃COONa(aq) + H₂O(l)',
    equivalenceHintId:
      'Memiliki daerah penyangga (buffer) di sekitar pH 4,74 sebelum melonjak menuju titik ekuivalen basa lemah (~pH 8,6) yang tepat dengan jangkauan fenolftalein.',
  },
};

export const TITRANT_MOLARITY_M = 0.1; // NaOH 0.100 M
export const ANALYTE_VOLUME_ML = 25.0; // 25.0 mL acid in Erlenmeyer flask
export const BURETTE_CAPACITY_ML = 50.0;
export const PRECISION_DROP_ML = 0.05;

export interface TitrationTrialConfig {
  acidType: TitrationAcidType;
  analyteVolumeMl: number;
  titrantMolarityM: number;
  unknownAcidMolarityM: number;
  equivalenceVolumeMl: number;
}

export function createTitrationTrial(
  acidType: TitrationAcidType,
  seed?: number
): TitrationTrialConfig {
  // Choose clean realistic molarity in 0.068 M – 0.136 M (so V_eq lies comfortably in 17.0 – 34.0 mL)
  // Quantized to 0.002 M steps -> V_eq lands neatly on 0.50 mL or 0.05 mL multiples
  let r: number;
  if (seed !== undefined) {
    const s = ((seed * 16807) % 2147483647) / 2147483647;
    r = Math.abs(s);
  } else {
    r = Math.random();
  }
  const steps = Math.floor(r * 35); // 0..34
  const unknownAcidMolarityM = Number((0.068 + steps * 0.002).toFixed(3));
  const equivalenceVolumeMl = Number(
    ((unknownAcidMolarityM * ANALYTE_VOLUME_ML) / TITRANT_MOLARITY_M).toFixed(2)
  );

  return {
    acidType,
    analyteVolumeMl: ANALYTE_VOLUME_ML,
    titrantMolarityM: TITRANT_MOLARITY_M,
    unknownAcidMolarityM,
    equivalenceVolumeMl,
  };
}

/**
 * Exact aqueous equilibrium pH solver for monoprotic strong acid (HCl) or weak acid (CH3COOH)
 * titrated with strong base (NaOH), including trace Phenolphthalein/CO2 indicator micro-buffering
 * (~1.2e-4 M at pKa 8.45) so real-world faint pale-pink endpoint control at 0.05 mL resolution
 * is faithfully captured for both HCl and CH3COOH.
 */
export function computeTitrationPh(
  acidType: TitrationAcidType,
  analyteVolumeMl: number,
  acidMolarityM: number,
  titrantMolarityM: number,
  addedBaseMl: number
): number {
  const vA = Math.max(0.1, analyteVolumeMl);
  const vB = Math.max(0, addedBaseMl);
  const vTotal = vA + vB;

  const cAcidTotal = (acidMolarityM * vA) / vTotal;
  const cBaseTotal = (titrantMolarityM * vB) / vTotal;
  const kw = 1.0e-14;

  // Trace Phenolphthalein / dissolved CO2 micro-buffer concentration (~1.6e-4 M, pKa 8.45)
  // Gives realistic 1-2 drop pale-pink transition window around pH 8.2–8.6 for strong acid
  // without shifting the steep S-curve shape or weak-acid buffer physics.
  const cInd = acidType === 'hcl' ? 1.8e-4 : 3.0e-5;
  const kInd = 3.55e-9; // pKa ≈ 8.45
  const ka = TITRATION_ACIDS[acidType].ka;

  // Charge balance f(pH) = [H+] + [Na+] - [OH-] - [A-] - [In-] = 0
  // f(pH) is strictly decreasing with pH -> bisection converges to <1e-6 in 48 iterations.
  const chargeBalance = (ph: number): number => {
    const h = Math.pow(10, -ph);
    const oh = kw / h;
    const aMinus = ka === null ? cAcidTotal : (cAcidTotal * ka) / (h + ka);
    const inMinus = (cInd * kInd) / (h + kInd);
    return h + cBaseTotal - oh - aMinus - inMinus;
  };

  let lo = 0.0;
  let hi = 14.0;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) * 0.5;
    if (chargeBalance(mid) > 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return Number(((lo + hi) * 0.5).toFixed(2));
}

export interface TitrationEvaluation {
  ph: number;
  status: TitrationStatus;
  statusLabelId: string;
  phenolphthaleinHex: string;
  phenolphthaleinAlpha: number;
  calculatedMolarityM: number;
  relativeErrorPct: number;
}

/**
 * Evaluates current titration endpoint status and Phenolphthalein optical color.
 * - Under-titrated: colorless (pH < 8.15)
 * - Perfect Equivalence Point: faint permanent pale-pink (pH ~8.15–9.05 and close to V_eq)
 * - Overshoot: vivid deep magenta (pH > 9.35 or > +0.18 mL past equivalence)
 */
export function evaluateTitrationState(
  trial: TitrationTrialConfig,
  addedBaseMl: number
): TitrationEvaluation {
  const ph = computeTitrationPh(
    trial.acidType,
    trial.analyteVolumeMl,
    trial.unknownAcidMolarityM,
    trial.titrantMolarityM,
    addedBaseMl
  );

  const deltaVol = addedBaseMl - trial.equivalenceVolumeMl;
  const calculatedMolarityM =
    addedBaseMl > 0
      ? Number(((trial.titrantMolarityM * addedBaseMl) / trial.analyteVolumeMl).toFixed(4))
      : 0;
  const relativeErrorPct =
    trial.unknownAcidMolarityM > 0
      ? Number(
          (
            (Math.abs(calculatedMolarityM - trial.unknownAcidMolarityM) /
              trial.unknownAcidMolarityM) *
            100
          ).toFixed(2)
        )
      : 0;

  let status: TitrationStatus = 'under';
  let statusLabelId = 'Belum Mencapai Titik Ekuivalen (Asam)';
  let phenolphthaleinHex = '#BAE6FD';
  let phenolphthaleinAlpha = 0.65;

  if (ph > 9.35 || deltaVol > 0.16) {
    status = 'overshoot';
    statusLabelId = 'Overshoot! Kelebihan Basa';
    phenolphthaleinHex = '#DB2777'; // vivid deep magenta
    phenolphthaleinAlpha = 0.92;
  } else if (ph >= 8.1 || (deltaVol >= -0.02 && deltaVol <= 0.16)) {
    status = 'perfect';
    statusLabelId = 'SEMPURNA! Titik Ekuivalen Tercapai';
    phenolphthaleinHex = '#F9A8D4'; // unmistakable permanent pale-pink
    phenolphthaleinAlpha = 0.8;
  } else if (ph >= 6.8) {
    // Almost there: subtle warm blush
    phenolphthaleinHex = '#FBCFE8';
    phenolphthaleinAlpha = 0.7;
  }

  return {
    ph,
    status,
    statusLabelId,
    phenolphthaleinHex,
    phenolphthaleinAlpha,
    calculatedMolarityM,
    relativeErrorPct,
  };
}

/**
 * Generates reference theoretical titration curve points (0..50 mL) for overlay or validation.
 */
export function buildTheoreticalTitrationCurve(
  trial: TitrationTrialConfig
): Array<{ vol: number; ph: number }> {
  const pts: Array<{ vol: number; ph: number }> = [];
  const vEq = trial.equivalenceVolumeMl;
  const sampleVols = new Set<number>();

  for (let v = 0; v <= BURETTE_CAPACITY_ML; v += 1.0) {
    sampleVols.add(Number(v.toFixed(2)));
  }
  // Dense sampling around the equivalence cliff
  for (let dv = -1.5; dv <= 1.5; dv += 0.05) {
    const v = vEq + dv;
    if (v >= 0 && v <= BURETTE_CAPACITY_ML) {
      sampleVols.add(Number(v.toFixed(2)));
    }
  }

  const sorted = Array.from(sampleVols).sort((a, b) => a - b);
  for (const vol of sorted) {
    pts.push({
      vol,
      ph: computeTitrationPh(
        trial.acidType,
        trial.analyteVolumeMl,
        trial.unknownAcidMolarityM,
        trial.titrantMolarityM,
        vol
      ),
    });
  }
  return pts;
}
