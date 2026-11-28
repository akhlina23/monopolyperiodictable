export type IsotopeId = 'c14' | 'u238';

export interface IsotopeSpec {
  id: IsotopeId;
  symbolDisplay: string;
  daughterDisplay: string;
  nameId: string;
  halfLifeYears: number;
  halfLifeLabelId: string;
  maxReliableAgeYears: number;
  minReliableAgeYears: number;
  parentHex: string;
  daughterHex: string;
  decayNoteId: string;
}

export const RADIOMETRIC_ISOTOPES: Record<IsotopeId, IsotopeSpec> = {
  c14: {
    id: 'c14',
    symbolDisplay: '¹⁴C',
    daughterDisplay: '¹⁴N',
    nameId: 'Karbon-14',
    halfLifeYears: 5730,
    halfLifeLabelId: '5.730 tahun',
    maxReliableAgeYears: 55000,
    minReliableAgeYears: 100,
    parentHex: '#06B6D4',
    daughterHex: '#F59E0B',
    decayNoteId:
      'Cocok untuk bahan organik (kayu, tulang, mumi) berusia 100 – 50.000 tahun. Setelah ~10 waktu paruh (>55.000 tahun), sisa ¹⁴C nyaris nol sehingga tidak bisa mengukur fosil dinosaurus.',
  },
  u238: {
    id: 'u238',
    symbolDisplay: '²³⁸U',
    daughterDisplay: '²⁰⁶Pb',
    nameId: 'Uranium-238',
    halfLifeYears: 4_470_000_000,
    halfLifeLabelId: '4,47 miliar tahun',
    maxReliableAgeYears: 10_000_000_000,
    minReliableAgeYears: 1_000_000,
    parentHex: '#06B6D4',
    daughterHex: '#F59E0B',
    decayNoteId:
      'Cocok untuk batuan purba, lapisan sedimen fosil dinosaurus, dan meteorit berusia jutaan hingga miliaran tahun. Terlalu lambat meluruh untuk artefak sejarah manusia.',
  },
};

export interface RadiometricSpecimen {
  id: string;
  nameId: string;
  subtitleId: string;
  materialTypeId: 'Organik' | 'Mineral / Batuan Purba';
  trueAgeYears: number;
  trueAgeLabelId: string;
  recommendedIsotope: IsotopeId;
  visualAccentHex: string;
  specimenKind: 'shipwood' | 'mummy' | 'mammoth' | 'dinosaur' | 'meteorite';
  descriptionId: string;
  ageChoices: Array<{ labelId: string; ageYears: number; isCorrect: boolean }>;
}

export const RADIOMETRIC_SPECIMENS: RadiometricSpecimen[] = [
  {
    id: 'ancient_shipwood',
    nameId: 'Kayu Kapal Kuno',
    subtitleId: 'Bangkai kapal kayu abad pertengahan (~1.200 tahun)',
    materialTypeId: 'Organik',
    trueAgeYears: 1200,
    trueAgeLabelId: '~1.200 tahun',
    recommendedIsotope: 'c14',
    visualAccentHex: '#D97706',
    specimenKind: 'shipwood',
    descriptionId:
      'Potongan kayu ek organik dari lambung kapal kuno. Karena masih relatif muda (~0,21 t½ ¹⁴C), sekitar 86,5% isotop ¹⁴C masih aktif memancarkan radiasi beta.',
    ageChoices: [
      { labelId: '~1.200 tahun (≈ 0,21 t½)', ageYears: 1200, isCorrect: true },
      { labelId: '~5.730 tahun (≈ 1,0 t½)', ageYears: 5730, isCorrect: false },
      { labelId: '~18.000 tahun (≈ 3,1 t½)', ageYears: 18000, isCorrect: false },
      { labelId: '~350 tahun (≈ 0,06 t½)', ageYears: 350, isCorrect: false },
    ],
  },
  {
    id: 'egyptian_mummy',
    nameId: 'Mumi Mesir',
    subtitleId: 'Kain linen & jaringan organik Kerajaan Baru (~3.500 tahun)',
    materialTypeId: 'Organik',
    trueAgeYears: 3500,
    trueAgeLabelId: '~3.500 tahun',
    recommendedIsotope: 'c14',
    visualAccentHex: '#EAB308',
    specimenKind: 'mummy',
    descriptionId:
      'Serat linen dan bahan organik dari sarkofagus Mesir Kuno. Sekitar 65,5% ¹⁴C masih tersisa (~0,61 t½), memberikan laju cacahan Geiger sedang.',
    ageChoices: [
      { labelId: '~1.200 tahun (≈ 0,21 t½)', ageYears: 1200, isCorrect: false },
      { labelId: '~3.500 tahun (≈ 0,61 t½)', ageYears: 3500, isCorrect: true },
      { labelId: '~11.460 tahun (≈ 2,0 t½)', ageYears: 11460, isCorrect: false },
      { labelId: '~25.000 tahun (≈ 4,4 t½)', ageYears: 25000, isCorrect: false },
    ],
  },
  {
    id: 'mammoth_bone',
    nameId: 'Tulang Mammoth',
    subtitleId: 'Tulang gajah purba Zaman Es (~18.000 tahun)',
    materialTypeId: 'Organik',
    trueAgeYears: 18000,
    trueAgeLabelId: '~18.000 tahun',
    recommendedIsotope: 'c14',
    visualAccentHex: '#CBD5E1',
    specimenKind: 'mammoth',
    descriptionId:
      'Kolagen tulang Mammoth dari permafrost Siberia. Setelah ~3,14 waktu paruh ¹⁴C, hanya sekitar 11,3% isotop ¹⁴C yang tersisa sehingga bunyi klik Geiger jauh lebih jarang.',
    ageChoices: [
      { labelId: '~3.500 tahun (≈ 0,61 t½)', ageYears: 3500, isCorrect: false },
      { labelId: '~9.200 tahun (≈ 1,6 t½)', ageYears: 9200, isCorrect: false },
      { labelId: '~18.000 tahun (≈ 3,14 t½)', ageYears: 18000, isCorrect: true },
      { labelId: '~42.000 tahun (≈ 7,3 t½)', ageYears: 42000, isCorrect: false },
    ],
  },
  {
    id: 'dinosaur_fossil',
    nameId: 'Fosil Dinosaurus',
    subtitleId: 'Lapisan abu vulkanik fosil Kapur Akhir (~66 Juta tahun)',
    materialTypeId: 'Mineral / Batuan Purba',
    trueAgeYears: 66_000_000,
    trueAgeLabelId: '~66 Juta tahun',
    recommendedIsotope: 'u238',
    visualAccentHex: '#34D399',
    specimenKind: 'dinosaur',
    descriptionId:
      'Fosil tulang telah mengalami mineralisasi penuh. Seluruh ¹⁴C sudah musnah jutaan tahun lalu — ilmuwan mengukur rasio ²³⁸U → ²⁰⁶Pb pada kristal zirkon di lapisan batuan sekitarnya (~98,98% ²³⁸U tersisa).',
    ageChoices: [
      { labelId: '~50.000 tahun (batas ¹⁴C)', ageYears: 50000, isCorrect: false },
      { labelId: '~66 Juta tahun (≈ 0,015 t½ ²³⁸U)', ageYears: 66_000_000, isCorrect: true },
      { labelId: '~450 Juta tahun (≈ 0,10 t½ ²³⁸U)', ageYears: 450_000_000, isCorrect: false },
      { labelId: '~4,5 Miliar tahun (≈ 1,0 t½ ²³⁸U)', ageYears: 4_500_000_000, isCorrect: false },
    ],
  },
  {
    id: 'meteorite_rock',
    nameId: 'Batuan Meteorit',
    subtitleId: 'Kondrit primitif awal Tata Surya (~4,5 Miliar tahun)',
    materialTypeId: 'Mineral / Batuan Purba',
    trueAgeYears: 4_500_000_000,
    trueAgeLabelId: '~4,5 Miliar tahun',
    recommendedIsotope: 'u238',
    visualAccentHex: '#818CF8',
    specimenKind: 'meteorite',
    descriptionId:
      'Batuan kondrit luar angkasa yang terbentuk bersamaan dengan kelahiran Tata Surya. Hampir tepat 1 waktu paruh Uranium-238 (4,47 miliar tahun) telah berlalu sehingga tersisa ~49,8% ²³⁸U dan ~50,2% ²⁰⁶Pb.',
    ageChoices: [
      { labelId: '~66 Juta tahun (≈ 0,015 t½ ²³⁸U)', ageYears: 66_000_000, isCorrect: false },
      { labelId: '~1,2 Miliar tahun (≈ 0,27 t½ ²³⁸U)', ageYears: 1_200_000_000, isCorrect: false },
      { labelId: '~4,5 Miliar tahun (≈ 1,01 t½ ²³⁸U)', ageYears: 4_500_000_000, isCorrect: true },
      { labelId: '~9,0 Miliar tahun (≈ 2,01 t½ ²³⁸U)', ageYears: 9_000_000_000, isCorrect: false },
    ],
  },
];

export interface SpecimenIsotopeReading {
  elapsedHalfLives: number;
  remainingFraction: number; // 0..1
  remainingPercent: number; // 0..100
  daughterPercent: number;
  isOutOfRange: boolean;
  rangeWarningId: string | null;
  specimenBaseCpm: number; // CPM directly over specimen
  backgroundCpm: number;
}

export function computeRemainingFraction(elapsedHalfLives: number): number {
  const n = Math.max(0, elapsedHalfLives);
  return Math.pow(0.5, n);
}

export function evaluateSpecimenWithIsotope(
  specimen: RadiometricSpecimen,
  isotopeId: IsotopeId
): SpecimenIsotopeReading {
  const iso = RADIOMETRIC_ISOTOPES[isotopeId];
  const elapsedHalfLives = specimen.trueAgeYears / iso.halfLifeYears;
  const remainingFraction = computeRemainingFraction(elapsedHalfLives);
  const remainingPercent = Number((remainingFraction * 100).toFixed(2));
  const daughterPercent = Number(((1 - remainingFraction) * 100).toFixed(2));

  let isOutOfRange = false;
  let rangeWarningId: string | null = null;

  if (isotopeId === 'c14' && specimen.trueAgeYears > iso.maxReliableAgeYears) {
    isOutOfRange = true;
    rangeWarningId = `Karbon-14 (t½ = 5.730 tahun) tidak dapat mengukur ${specimen.nameId}! Setelah >55.000 tahun (~10 t½), sisa ¹⁴C turun di bawah 0,001% (tak terdeteksi). Beralihlah ke Uranium-238 (²³⁸U).`;
  } else if (isotopeId === 'u238' && specimen.trueAgeYears < iso.minReliableAgeYears) {
    isOutOfRange = true;
    rangeWarningId = `Uranium-238 (t½ = 4,47 miliar tahun) terlalu lambat meluruh untuk artefak muda seperti ${specimen.nameId} (peluruhan < 0,0001%). Beralihlah ke Karbon-14 (¹⁴C) untuk hasil akurat.`;
  }

  const backgroundCpm = 14;
  let specimenBaseCpm = backgroundCpm;
  if (isotopeId === 'c14') {
    // Younger organic specimens have high ¹⁴C beta activity (up to ~320 CPM); old/dinosaurs drop to background
    specimenBaseCpm = isOutOfRange
      ? backgroundCpm + 2
      : Math.round(backgroundCpm + 310 * remainingFraction);
  } else {
    // Uranium-238 mineral specimens emit distinct alpha/gamma chain activity scaled by remaining ²³⁸U
    specimenBaseCpm = isOutOfRange
      ? backgroundCpm + 6
      : Math.round(backgroundCpm + 260 * remainingFraction);
  }

  return {
    elapsedHalfLives,
    remainingFraction,
    remainingPercent,
    daughterPercent,
    isOutOfRange,
    rangeWarningId,
    specimenBaseCpm,
    backgroundCpm,
  };
}

export function computeGeigerCpmAtDistance(
  reading: SpecimenIsotopeReading,
  normalizedDistance01: number // 0 = directly over specimen center, 1 = far edge
): number {
  const d = Math.max(0, Math.min(1, normalizedDistance01));
  // Inverse-square-like falloff over the inspection stage
  const proximity = 1 / (1 + d * d * 11);
  return Math.round(
    reading.backgroundCpm + (reading.specimenBaseCpm - reading.backgroundCpm) * proximity
  );
}

/**
 * Generates deterministic exponential-law decay thresholds (in half-lives) for 100 atoms
 * so that at every integer half-life k, roughly 100 * (0.5)^k parent atoms remain,
 * while individual atoms decay stochastically in 3D space.
 */
export function generate100AtomDecaySchedule(seed = 1337): number[] {
  let s = seed;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Stratified inverse-CDF quantiles (guarantees ~50 remain at 1 t½, ~25 at 2 t½, ~12 at 3 t½)
  // shuffled randomly across the 100 spatial atom indices so decay looks authentically stochastic!
  const thresholds: number[] = [];
  for (let i = 0; i < 100; i++) {
    const u = (i + 0.5) / 100; // 0.005 .. 0.995
    // P(T > t) = 2^(-t) => t = -log2(1 - u)
    const halfLifeThreshold = -Math.log2(1 - u);
    thresholds.push(Number(halfLifeThreshold.toFixed(3)));
  }

  // Fisher-Yates shuffle
  for (let i = thresholds.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = thresholds[i];
    thresholds[i] = thresholds[j];
    thresholds[j] = tmp;
  }
  return thresholds;
}

export function formatRadiometricYears(years: number): string {
  if (years >= 1_000_000_000) {
    return `${(years / 1_000_000_000).toFixed(2).replace('.', ',')} Miliar tahun`;
  }
  if (years >= 1_000_000) {
    return `${(years / 1_000_000).toFixed(1).replace('.', ',')} Juta tahun`;
  }
  return `${Math.round(years).toLocaleString('id-ID')} tahun`;
}
