export type PhaseSubstanceId = 'h2o' | 'co2' | 'fe';
export type MatterPhaseId = 'solid' | 'liquid' | 'gas' | 'triple' | 'supercritical';

export interface PhaseSubstanceSpec {
  id: PhaseSubstanceId;
  formulaDisplay: string;
  nameId: string;
  subtitleId: string;
  // Thermodynamic anchor points
  tripleTempK: number;
  triplePressureAtm: number;
  criticalTempK: number;
  criticalPressureAtm: number;
  // Diagram axis bounds (Pressure plotted on log10 scale)
  minTempK: number;
  maxTempK: number;
  minLogP: number; // log10(atm)
  maxLogP: number; // log10(atm)
  // Anomalous negative melting slope (true for H2O, false for CO2 & Fe)
  negativeMeltingSlope: boolean;
  // Melting curve steepness in K per log10(P) decade above triple point
  meltingSlopeKPerDecade: number;
  // Default visual palette for 3D particles & chamber glow
  solidHex: string;
  liquidHex: string;
  gasHex: string;
  supercriticalHex: string;
  notesId: string;
}

export const PHASE_SUBSTANCES: Record<PhaseSubstanceId, PhaseSubstanceSpec> = {
  h2o: {
    id: 'h2o',
    formulaDisplay: 'H₂O',
    nameId: 'Air',
    subtitleId: 'Anomali lereng leleh negatif (es mengapung di air)',
    tripleTempK: 273.16,
    triplePressureAtm: 0.00604,
    criticalTempK: 647.1,
    criticalPressureAtm: 217.7,
    minTempK: 180,
    maxTempK: 760,
    minLogP: -3.2,
    maxLogP: 3.4,
    negativeMeltingSlope: true,
    meltingSlopeKPerDecade: -6.5, // curves subtly left as pressure climbs
    solidHex: '#BAE6FD',
    liquidHex: '#0EA5E9',
    gasHex: '#E0F2FE',
    supercriticalHex: '#38BDF8',
    notesId:
      'Air memiliki kurva padat–cair miring ke kiri karena struktur kristal es lebih renggang daripada air cair. Di atas 647,1 K & 217,7 atm, batas cair–gas lenyap menjadi Fluida Superkritis.',
  },
  co2: {
    id: 'co2',
    formulaDisplay: 'CO₂',
    nameId: 'Karbon Dioksida',
    subtitleId: 'Sublimasi es kering pada 1 atm (titik tripel > 5 atm)',
    tripleTempK: 216.58,
    triplePressureAtm: 5.11,
    criticalTempK: 304.13,
    criticalPressureAtm: 72.8,
    minTempK: 150,
    maxTempK: 390,
    minLogP: -1.0,
    maxLogP: 2.8,
    negativeMeltingSlope: false,
    meltingSlopeKPerDecade: 14.0,
    solidHex: '#E2E8F0',
    liquidHex: '#60A5FA',
    gasHex: '#CBD5E1',
    supercriticalHex: '#A78BFA',
    notesId:
      'Karena titik tripel CO₂ berada pada 5,11 atm, CO₂ cair tidak pernah terbentuk pada tekanan ruang 1 atm — es kering langsung menyublim dari padat ke gas pada 194,7 K (-78,5 °C).',
  },
  fe: {
    id: 'fe',
    formulaDisplay: 'Fe',
    nameId: 'Besi',
    subtitleId: 'Logam transisi suhu ekstrem (leleh 1.811 K · didih 3.134 K)',
    tripleTempK: 1811,
    triplePressureAtm: 0.0001,
    criticalTempK: 9250,
    criticalPressureAtm: 9800,
    minTempK: 300,
    maxTempK: 10500,
    minLogP: -5.0,
    maxLogP: 5.0,
    negativeMeltingSlope: false,
    meltingSlopeKPerDecade: 130.0,
    solidHex: '#94A3B8',
    liquidHex: '#F97316',
    gasHex: '#FDE047',
    supercriticalHex: '#FB7185',
    notesId:
      'Besi tetap padat pada suhu ruang hingga 1.811 K (1.538 °C). Pada suhu & tekanan interior planet/bintang (>9.250 K & >9.800 atm), besi memasuki fase Fluida Superkritis pijar.',
  },
};

export interface PhasePreset {
  id: 'triple' | 'dry_ice' | 'supercritical' | 'normal';
  labelId: string;
  shortDescId: string;
  getTarget: (currentSubstance: PhaseSubstanceId) => {
    substanceId: PhaseSubstanceId;
    tempK: number;
    pressureAtm: number;
  };
}

export const PHASE_PRESETS: PhasePreset[] = [
  {
    id: 'triple',
    labelId: 'Titik Tripel',
    shortDescId: 'Padat, cair, dan gas hadir bersamaan',
    getTarget: (sub) => {
      const s = PHASE_SUBSTANCES[sub];
      return {
        substanceId: sub,
        tempK: s.tripleTempK,
        pressureAtm: s.triplePressureAtm,
      };
    },
  },
  {
    id: 'dry_ice',
    labelId: 'Sublimasi Es Kering (CO₂)',
    shortDescId: 'CO₂ di 1 atm & 195 K (-78 °C)',
    getTarget: () => ({
      substanceId: 'co2',
      tempK: 194.7,
      pressureAtm: 1.0,
    }),
  },
  {
    id: 'supercritical',
    labelId: 'Fluida Superkritis',
    shortDescId: 'Melampaui titik kritis tanpa meniskus',
    getTarget: (sub) => {
      const s = PHASE_SUBSTANCES[sub];
      return {
        substanceId: sub,
        tempK: Number((s.criticalTempK + (s.maxTempK - s.criticalTempK) * 0.45).toFixed(1)),
        pressureAtm: Number((s.criticalPressureAtm * 1.9).toFixed(2)),
      };
    },
  },
  {
    id: 'normal',
    labelId: 'Kondisi Normal (1 atm, 25 °C)',
    shortDescId: '298,15 K pada tekanan atmosfer standar',
    getTarget: (sub) => ({
      substanceId: sub,
      tempK: 298.15,
      pressureAtm: 1.0,
    }),
  },
];

/**
 * Sublimation boundary log10(P) for T <= T_triple using Clausius-Clapeyron form
 * anchored exactly at (T_triple, P_triple).
 */
export function getSublimationLogP(spec: PhaseSubstanceSpec, tempK: number): number {
  const logPt = Math.log10(spec.triplePressureAtm);
  const t = Math.max(spec.minTempK * 0.5, Math.min(spec.tripleTempK, tempK));
  // Calibrated slope so CO2 crosses 1 atm (logP = 0) right at 194.7 K
  const slopeCoeff =
    spec.id === 'co2'
      ? 1365
      : spec.id === 'h2o'
        ? 2660
        : 18500;
  return logPt - slopeCoeff * (1 / t - 1 / spec.tripleTempK);
}

/**
 * Vaporization boundary log10(P) for T_triple <= T <= T_critical using Clausius-Clapeyron
 * interpolation anchored strictly at both Triple Point and Critical Point.
 */
export function getVaporizationLogP(spec: PhaseSubstanceSpec, tempK: number): number {
  const logPt = Math.log10(spec.triplePressureAtm);
  const logPc = Math.log10(spec.criticalPressureAtm);
  const invTt = 1 / spec.tripleTempK;
  const invTc = 1 / spec.criticalTempK;
  const clampedT = Math.max(spec.tripleTempK, Math.min(spec.criticalTempK, tempK));
  const frac = (invTt - 1 / clampedT) / (invTt - invTc);
  return logPt + frac * (logPc - logPt);
}

/**
 * Solid-Liquid melting temperature T_melt(logP) for logP >= logP_triple.
 */
export function getMeltingTempK(spec: PhaseSubstanceSpec, logP: number): number {
  const logPt = Math.log10(spec.triplePressureAtm);
  const decades = Math.max(0, logP - logPt);
  return spec.tripleTempK + decades * spec.meltingSlopeKPerDecade;
}

export interface PhaseClassification {
  phase: MatterPhaseId;
  labelId: string;
  summaryId: string;
  badgeColor: string;
  pistonCompression01: number; // 0 = top (low P), 1 = deeply compressed (high P)
}

export function classifySubstancePhase(
  spec: PhaseSubstanceSpec,
  tempK: number,
  pressureAtm: number
): PhaseClassification {
  const logP = Math.log10(Math.max(1e-7, pressureAtm));
  const logPt = Math.log10(spec.triplePressureAtm);
  const logPc = Math.log10(spec.criticalPressureAtm);

  const tSpan = spec.maxTempK - spec.minTempK;
  const pSpan = spec.maxLogP - spec.minLogP;

  const pistonCompression01 = Math.max(
    0,
    Math.min(1, (logP - spec.minLogP) / pSpan)
  );

  // Proximity check for Triple Point coexistence
  const normDtTriple = Math.abs(tempK - spec.tripleTempK) / tSpan;
  const normDpTriple = Math.abs(logP - logPt) / pSpan;
  if (normDtTriple <= 0.024 && normDpTriple <= 0.048) {
    return {
      phase: 'triple',
      labelId: 'Titik Tripel (Koeksistensi 3 Fase)',
      summaryId:
        'Kesetimbangan termodinamika unik: kristal padat, cairan, dan uap gas hadir secara bersamaan di dalam ruang tekan.',
      badgeColor: '#F59E0B',
      pistonCompression01,
    };
  }

  // Supercritical Fluid: strictly above BOTH T_critical and P_critical
  if (tempK >= spec.criticalTempK && logP >= logPc) {
    return {
      phase: 'supercritical',
      labelId: 'Fluida Superkritis',
      summaryId:
        'Batas meniskus cair–gas lenyap sepenuhnya! Zat mengalir seperti gas namun memiliki kerapatan pelarut seperti cairan.',
      badgeColor: '#A78BFA',
      pistonCompression01,
    };
  }

  // Below triple-point pressure: only Solid <-> Gas sublimation boundary
  if (logP < logPt) {
    const subLogP = getSublimationLogP(spec, Math.min(tempK, spec.tripleTempK));
    if (tempK <= spec.tripleTempK && logP >= subLogP) {
      return {
        phase: 'solid',
        labelId: 'Padat (Solid)',
        summaryId:
          'Partikel tersusun rapat dalam kisi kristal bergetar di posisi tetap dengan energi kinetik termal rendah.',
        badgeColor: '#38BDF8',
        pistonCompression01,
      };
    }
    return {
      phase: 'gas',
      labelId: 'Gas / Uap',
      summaryId:
        'Partikel bergerak cepat bebas menumbuk dinding tabung dan piston; kerapatan rendah mengisi seluruh ruang.',
      badgeColor: '#34D399',
      pistonCompression01,
    };
  }

  // Above triple-point pressure: check solid-liquid boundary first
  const tMelt = getMeltingTempK(spec, logP);
  if (tempK < tMelt) {
    return {
      phase: 'solid',
      labelId: 'Padat (Solid)',
      summaryId:
        'Tekanan dan suhu menjaga ikatan antarmolekul tetap kokoh membentuk kisi kristal padat teratur.',
      badgeColor: '#38BDF8',
      pistonCompression01,
    };
  }

  // Right of melting line: check vaporization line if below T_critical
  if (tempK <= spec.criticalTempK) {
    const vapLogP = getVaporizationLogP(spec, tempK);
    if (logP >= vapLogP) {
      return {
        phase: 'liquid',
        labelId: 'Cair (Liquid)',
        summaryId:
          'Partikel saling berdekatan dan dapat mengalir bebas mengikuti wadah dengan permukaan meniskus yang jelas.',
        badgeColor: '#0EA5E9',
        pistonCompression01,
      };
    }
    return {
      phase: 'gas',
      labelId: 'Gas / Uap',
      summaryId:
        'Energi kinetik melampaui gaya tarik antarmolekul sehingga zat menguap mengisi seluruh volume ruang tekan.',
      badgeColor: '#34D399',
      pistonCompression01,
    };
  }

  // Temp > T_critical but P < P_critical -> compressed gas
  return {
    phase: 'gas',
    labelId: 'Gas (Superheated)',
    summaryId:
      'Suhu melampaui titik kritis, tetapi tekanan belum mencapai tekanan kritis sehingga zat tetap berfase gas bertekanan.',
    badgeColor: '#34D399',
    pistonCompression01,
  };
}

export function formatPressureAtm(p: number): string {
  if (p < 0.001) return `${p.toExponential(1)} atm`;
  if (p < 0.1) return `${p.toFixed(4)} atm`;
  if (p < 10) return `${p.toFixed(2)} atm`;
  if (p < 1000) return `${p.toFixed(1)} atm`;
  return `${Math.round(p).toLocaleString('id-ID')} atm`;
}

export function kelvinToCelsius(k: number): number {
  return Number((k - 273.15).toFixed(1));
}
