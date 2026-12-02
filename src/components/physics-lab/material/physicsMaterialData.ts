export type PhysicsChapterId = 'besaran' | 'pengukuran' | 'vektor';

export interface PhysicsMaterialScientist {
  name: string;
  years: string;
  title: string;
  contribution: string;
  initials: string;
  accentHex: string;
  wikipediaSlug: string;
}

export interface BaseQuantityRow {
  name: string;
  siUnit: string;
  unitSymbol: string;
  dimension: string;
  instrument: string;
}

export interface DerivedQuantityRow {
  name: string;
  symbol: string;
  formula: string;
  siUnit: string;
  dimension: string;
  category: 'Geometri' | 'Kinematika' | 'Dinamika' | 'Energi & Daya';
  sharedDimGroup?: 'energy-torque' | 'momentum-impulse';
}

export interface SpecialAngleRow {
  deg: number;
  radLabel: string;
  sinExact: string;
  sinDec: string;
  cosExact: string;
  cosDec: string;
  tanExact: string;
  tanDec: string;
  isPythagorean345?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Scientists Metadata (Wikipedia REST API slugs with graceful fallback)      */
/* -------------------------------------------------------------------------- */

export const CHAPTER_1_SCIENTISTS: PhysicsMaterialScientist[] = [
  {
    name: 'Joseph Fourier',
    years: '1768–1830',
    title: 'Pencetus Analisis Dimensi Modern',
    contribution:
      'Melalui karya monumentalnya Théorie analytique de la chaleur (1822), Fourier membuktikan bahwa setiap persamaan fisika yang sah secara alami wajib konsisten dan homogen secara dimensi di kedua ruasnya.',
    initials: 'JF',
    accentHex: '#38BDF8',
    wikipediaSlug: 'Joseph_Fourier',
  },
];

export const CHAPTER_2_SCIENTISTS: PhysicsMaterialScientist[] = [
  {
    name: 'Pierre Vernier',
    years: '1580–1637',
    title: 'Penemu Skala Nonius (Vernier Scale, 1631)',
    contribution:
      'Matematikawan dan insinyur militer Prancis yang menciptakan skala geser sekunder (skala nonius) yang membagi skala utama menjadi sepersepuluh milimeter—menjadi jantung ketelitian Jangka Sorong hingga hari ini.',
    initials: 'PV',
    accentHex: '#38BDF8',
    wikipediaSlug: 'Pierre_Vernier',
  },
  {
    name: 'William Gascoigne',
    years: '1612–1644',
    title: 'Pencetus Prinsip Ulir Mikrometer (1638)',
    contribution:
      'Astronom Inggris yang pertama kali memanfaatkan ulir presisi halus untuk mengukur sudut diameter bintang dan planet secara mikroskopis.',
    initials: 'WG',
    accentHex: '#F59E0B',
    wikipediaSlug: 'William_Gascoigne_(scientist)',
  },
  {
    name: 'Jean Laurent Palmer',
    years: '1848 (Paten)',
    title: 'Penyempurna Mikrometer Sekrup Genggam Modern',
    contribution:
      'Insinyur Prancis yang mematenkan desain mikrometer sekrup genggam (Système Palmer) berbingkai huruf U dengan selubung skala putar 0,01 mm yang digunakan di bengkel presisi dan laboratorium modern.',
    initials: 'JP',
    accentHex: '#34D399',
    wikipediaSlug: 'Micrometer_(device)',
  },
];

export const CHAPTER_3_SCIENTISTS: PhysicsMaterialScientist[] = [
  {
    name: 'William Rowan Hamilton',
    years: '1805–1865',
    title: 'Pencetus Istilah "Skalar" dan "Vektor" (1843)',
    contribution:
      'Matematikawan Irlandia yang memperkenalkan konsep dan istilah resmi "skalar" (nilai murni) serta "vektor" (besaran berarah dalam ruang) melalui penemuan aljabar kuaternion.',
    initials: 'WH',
    accentHex: '#38BDF8',
    wikipediaSlug: 'William_Rowan_Hamilton',
  },
  {
    name: 'Josiah Willard Gibbs',
    years: '1839–1903',
    title: 'Perumus Analisis & Notasi Vektor Modern',
    contribution:
      'Fisikawan-matematikawan Yale yang menyederhanakan kuaternion Hamilton menjadi notasi vektor 3D (dot product, cross product, dan uraian komponen i, j, k) yang dipakai di seluruh buku fisika dan teknik saat ini.',
    initials: 'JG',
    accentHex: '#F59E0B',
    wikipediaSlug: 'Josiah_Willard_Gibbs',
  },
];

/* -------------------------------------------------------------------------- */
/* Chapter 1 Data: 7 Base Quantities & 14 Derived Quantities                  */
/* -------------------------------------------------------------------------- */

export const BASE_QUANTITIES_7: BaseQuantityRow[] = [
  { name: 'Panjang', siUnit: 'meter', unitSymbol: 'm', dimension: '[L]', instrument: 'Mistar, Jangka Sorong, Mikrometer' },
  { name: 'Massa', siUnit: 'kilogram', unitSymbol: 'kg', dimension: '[M]', instrument: 'Neraca Ohauss / Digital' },
  { name: 'Waktu', siUnit: 'sekon', unitSymbol: 's', dimension: '[T]', instrument: 'Stopwatch / Jam Atom' },
  { name: 'Suhu', siUnit: 'kelvin', unitSymbol: 'K', dimension: '[θ]', instrument: 'Termometer' },
  { name: 'Kuat Arus Listrik', siUnit: 'ampere', unitSymbol: 'A', dimension: '[I]', instrument: 'Amperemeter' },
  { name: 'Intensitas Cahaya', siUnit: 'kandela', unitSymbol: 'cd', dimension: '[J]', instrument: 'Fotometer / Luxmeter' },
  { name: 'Jumlah Zat', siUnit: 'mol', unitSymbol: 'mol', dimension: '[N]', instrument: 'Perhitungan Stoikiometri' },
];

export const DERIVED_QUANTITIES_14: DerivedQuantityRow[] = [
  { name: 'Luas', symbol: 'A', formula: 'p × l', siUnit: 'm²', dimension: '[L]²', category: 'Geometri' },
  { name: 'Volume', symbol: 'V', formula: 'p × l × t', siUnit: 'm³', dimension: '[L]³', category: 'Geometri' },
  { name: 'Massa Jenis', symbol: 'ρ', formula: 'm / V', siUnit: 'kg/m³', dimension: '[M][L]⁻³', category: 'Geometri' },
  { name: 'Kecepatan', symbol: 'v', formula: 's / t', siUnit: 'm/s', dimension: '[L][T]⁻¹', category: 'Kinematika' },
  { name: 'Percepatan', symbol: 'a', formula: 'Δv / t', siUnit: 'm/s²', dimension: '[L][T]⁻²', category: 'Kinematika' },
  { name: 'Gaya', symbol: 'F', formula: 'm · a', siUnit: 'N = kg·m/s²', dimension: '[M][L][T]⁻²', category: 'Dinamika' },
  {
    name: 'Usaha',
    symbol: 'W',
    formula: 'F · s',
    siUnit: 'J = kg·m²/s²',
    dimension: '[M][L]²[T]⁻²',
    category: 'Energi & Daya',
    sharedDimGroup: 'energy-torque',
  },
  {
    name: 'Energi Kinetik',
    symbol: 'Ek',
    formula: '½ · m · v²',
    siUnit: 'J = kg·m²/s²',
    dimension: '[M][L]²[T]⁻²',
    category: 'Energi & Daya',
    sharedDimGroup: 'energy-torque',
  },
  {
    name: 'Energi Potensial',
    symbol: 'Ep',
    formula: 'm · g · h',
    siUnit: 'J = kg·m²/s²',
    dimension: '[M][L]²[T]⁻²',
    category: 'Energi & Daya',
    sharedDimGroup: 'energy-torque',
  },
  {
    name: 'Momen Gaya / Torsi',
    symbol: 'τ',
    formula: 'F · r',
    siUnit: 'N·m',
    dimension: '[M][L]²[T]⁻²',
    category: 'Energi & Daya',
    sharedDimGroup: 'energy-torque',
  },
  { name: 'Daya', symbol: 'P', formula: 'W / t', siUnit: 'W = kg·m²/s³', dimension: '[M][L]²[T]⁻³', category: 'Energi & Daya' },
  {
    name: 'Momentum',
    symbol: 'p',
    formula: 'm · v',
    siUnit: 'kg·m/s',
    dimension: '[M][L][T]⁻¹',
    category: 'Dinamika',
    sharedDimGroup: 'momentum-impulse',
  },
  {
    name: 'Impuls',
    symbol: 'I',
    formula: 'F · Δt',
    siUnit: 'N·s',
    dimension: '[M][L][T]⁻¹',
    category: 'Dinamika',
    sharedDimGroup: 'momentum-impulse',
  },
  { name: 'Tekanan', symbol: 'P', formula: 'F / A', siUnit: 'Pa = N/m²', dimension: '[M][L]⁻¹[T]⁻²', category: 'Dinamika' },
];

/* -------------------------------------------------------------------------- */
/* Chapter 1 Engine: Interactive Unit Converter with Step-by-Step Derivation  */
/* -------------------------------------------------------------------------- */

export type UnitConversionPresetId =
  | 'kmh-to-ms'
  | 'ms-to-kmh'
  | 'gcm3-to-kgm3'
  | 'kgm3-to-gcm3'
  | 'cm2-to-m2'
  | 'cm3-to-m3'
  | 'liter-to-m3';

export interface UnitConversionResult {
  id: UnitConversionPresetId;
  label: string;
  inputValue: number;
  fromUnit: string;
  toUnit: string;
  resultValue: number;
  formattedResult: string;
  steps: string[];
}

export const UNIT_CONVERSION_PRESETS: Array<{
  id: UnitConversionPresetId;
  label: string;
  fromUnit: string;
  toUnit: string;
  defaultVal: number;
  factorLabel: string;
}> = [
  { id: 'kmh-to-ms', label: 'Kecepatan (km/jam → m/s)', fromUnit: 'km/jam', toUnit: 'm/s', defaultVal: 72, factorLabel: '× 5/18' },
  { id: 'ms-to-kmh', label: 'Kecepatan (m/s → km/jam)', fromUnit: 'm/s', toUnit: 'km/jam', defaultVal: 20, factorLabel: '× 18/5' },
  { id: 'gcm3-to-kgm3', label: 'Massa Jenis (g/cm³ → kg/m³)', fromUnit: 'g/cm³', toUnit: 'kg/m³', defaultVal: 1.2, factorLabel: '× 1000' },
  { id: 'kgm3-to-gcm3', label: 'Massa Jenis (kg/m³ → g/cm³)', fromUnit: 'kg/m³', toUnit: 'g/cm³', defaultVal: 1200, factorLabel: '÷ 1000' },
  { id: 'cm2-to-m2', label: 'Luas (cm² → m²)', fromUnit: 'cm²', toUnit: 'm²', defaultVal: 250, factorLabel: '× 10⁻⁴' },
  { id: 'cm3-to-m3', label: 'Volume (cm³ → m³)', fromUnit: 'cm³', toUnit: 'm³', defaultVal: 500, factorLabel: '× 10⁻⁶' },
  { id: 'liter-to-m3', label: 'Volume (liter / dm³ → m³)', fromUnit: 'liter', toUnit: 'm³', defaultVal: 25, factorLabel: '× 10⁻³' },
];

export function formatCleanPhysicsNum(val: number): string {
  if (!Number.isFinite(val)) return '0';
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 0.0001 && abs < 1e7) {
    return Number(val.toPrecision(6)).toString();
  }
  const exp = Math.floor(Math.log10(abs));
  const mantissa = Number((val / Math.pow(10, exp)).toPrecision(4));
  return `${mantissa} × 10^${exp}`;
}

export function convertPhysicsUnit(
  presetId: UnitConversionPresetId,
  rawVal: number
): UnitConversionResult {
  const v = Number.isFinite(rawVal) ? rawVal : 0;
  const meta = UNIT_CONVERSION_PRESETS.find((p) => p.id === presetId) ?? UNIT_CONVERSION_PRESETS[0];

  let result = 0;
  let steps: string[] = [];

  switch (presetId) {
    case 'kmh-to-ms':
      result = (v * 5) / 18;
      steps = [
        `1 km = 1.000 m dan 1 jam = 3.600 s ⇒ 1 km/jam = 1000 / 3600 = 5/18 m/s`,
        `${v} km/jam = ${v} × (5 / 18) m/s`,
        `= ${formatCleanPhysicsNum(result)} m/s`,
      ];
      break;
    case 'ms-to-kmh':
      result = (v * 18) / 5;
      steps = [
        `Kebalikan dari 5/18: 1 m/s = 3600 / 1000 = 18/5 = 3,6 km/jam`,
        `${v} m/s = ${v} × 3,6 km/jam`,
        `= ${formatCleanPhysicsNum(result)} km/jam`,
      ];
      break;
    case 'gcm3-to-kgm3':
      result = v * 1000;
      steps = [
        `1 g = 10⁻³ kg dan 1 cm³ = 10⁻⁶ m³ ⇒ 1 g/cm³ = 10⁻³ / 10⁻⁶ = 1.000 kg/m³`,
        `${v} g/cm³ = ${v} × 1.000 kg/m³`,
        `= ${formatCleanPhysicsNum(result)} kg/m³`,
      ];
      break;
    case 'kgm3-to-gcm3':
      result = v / 1000;
      steps = [
        `1 kg/m³ = 10⁻³ g/cm³`,
        `${v} kg/m³ = ${v} ÷ 1.000 g/cm³`,
        `= ${formatCleanPhysicsNum(result)} g/cm³`,
      ];
      break;
    case 'cm2-to-m2':
      result = v * 1e-4;
      steps = [
        `1 cm = 10⁻² m ⇒ 1 cm² = (10⁻² m)² = 10⁻⁴ m²`,
        `${v} cm² = ${v} × 10⁻⁴ m²`,
        `= ${formatCleanPhysicsNum(result)} m²`,
      ];
      break;
    case 'cm3-to-m3':
      result = v * 1e-6;
      steps = [
        `1 cm = 10⁻² m ⇒ 1 cm³ = (10⁻² m)³ = 10⁻⁶ m³`,
        `${v} cm³ = ${v} × 10⁻⁶ m³`,
        `= ${formatCleanPhysicsNum(result)} m³`,
      ];
      break;
    case 'liter-to-m3':
      result = v * 1e-3;
      steps = [
        `1 liter = 1 dm³ = (10⁻¹ m)³ = 10⁻³ m³`,
        `${v} liter = ${v} × 10⁻³ m³`,
        `= ${formatCleanPhysicsNum(result)} m³`,
      ];
      break;
  }

  return {
    id: presetId,
    label: meta.label,
    inputValue: v,
    fromUnit: meta.fromUnit,
    toUnit: meta.toUnit,
    resultValue: result,
    formattedResult: formatCleanPhysicsNum(result),
    steps,
  };
}

/* -------------------------------------------------------------------------- */
/* Chapter 2 Engine: Significant Figures (AP) & Scientific Notation Parser    */
/* -------------------------------------------------------------------------- */

export interface AnalyzedCharToken {
  char: string;
  isDigit: boolean;
  isSignificant: boolean;
  isUnderlined: boolean;
  digitIndex: number; // -1 if separator/sign
}

export interface SignificantFigureAnalysis {
  valid: boolean;
  cleanedInput: string;
  numericValue: number;
  tokens: AnalyzedCharToken[];
  apCount: number;
  scientificMantissa: string;
  scientificExponent: number;
  scientificNotationText: string;
  hasTrailingIntegerZeros: boolean;
  trailingZeroDigitIndices: number[];
  appliedRules: string[];
}

/**
 * Analyzes any user-entered number (accepting comma ',' or dot '.' decimal) for
 * Indonesian Physics Significant Figures (Angka Penting) & Scientific Notation (a × 10^n).
 * Supports optional underlined zero digit index (e.g. 1500_000 -> 4 AP).
 */
export function analyzeSignificantFigures(
  rawInput: string,
  underlinedDigitIdx: number | null = null
): SignificantFigureAnalysis {
  const trimmed = rawInput.trim().replace(/\s+/g, '');
  if (!trimmed) {
    return {
      valid: false,
      cleanedInput: '',
      numericValue: 0,
      tokens: [],
      apCount: 0,
      scientificMantissa: '0',
      scientificExponent: 0,
      scientificNotationText: '0',
      hasTrailingIntegerZeros: false,
      trailingZeroDigitIndices: [],
      appliedRules: [],
    };
  }

  // Normalize comma decimal to dot (allow single sign and single decimal separator)
  let normalized = trimmed;
  const commaCount = (normalized.match(/,/g) || []).length;
  const dotCount = (normalized.match(/\./g) || []).length;

  // If formatted like Indonesian thousands with dots (e.g. 1.500.000) and no comma -> strip dots
  if (dotCount > 1 && commaCount === 0) {
    normalized = normalized.replace(/\./g, '');
  } else if (commaCount === 1 && dotCount === 0) {
    normalized = normalized.replace(',', '.');
  } else if (commaCount === 1 && dotCount >= 1) {
    // e.g. 1.500,25 -> strip thousand dots, convert comma to dot
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  }

  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(normalized)) {
    return {
      valid: false,
      cleanedInput: trimmed,
      numericValue: 0,
      tokens: [],
      apCount: 0,
      scientificMantissa: '0',
      scientificExponent: 0,
      scientificNotationText: 'Masukkan angka valid (misal: 0,006030 atau 1500000)',
      hasTrailingIntegerZeros: false,
      trailingZeroDigitIndices: [],
      appliedRules: [],
    };
  }

  const numericValue = Number(normalized);
  const hasDecimal = normalized.includes('.');
  const unsigned = normalized.replace(/^[+-]/, '');
  const digitsOnly = unsigned.replace('.', '');
  const firstNonZeroIdx = digitsOnly.search(/[1-9]/);

  // Determine trailing zeros on integer without decimal
  let lastNonZeroIdx = -1;
  for (let i = digitsOnly.length - 1; i >= 0; i--) {
    if (digitsOnly[i] !== '0') {
      lastNonZeroIdx = i;
      break;
    }
  }

  const trailingZeroDigitIndices: number[] = [];
  if (!hasDecimal && lastNonZeroIdx >= 0 && lastNonZeroIdx < digitsOnly.length - 1) {
    for (let i = lastNonZeroIdx + 1; i < digitsOnly.length; i++) {
      trailingZeroDigitIndices.push(i);
    }
  }

  const validUnderlineIdx =
    underlinedDigitIdx !== null &&
    trailingZeroDigitIndices.includes(underlinedDigitIdx)
      ? underlinedDigitIdx
      : null;

  // Significant range among digitsOnly
  let sigStart = firstNonZeroIdx;
  let sigEnd = digitsOnly.length - 1;

  if (firstNonZeroIdx === -1) {
    // All zeros (e.g. 0 or 0.00)
    sigStart = digitsOnly.length;
    sigEnd = -1;
  } else if (!hasDecimal) {
    sigEnd = validUnderlineIdx !== null ? validUnderlineIdx : lastNonZeroIdx;
  }

  const tokens: AnalyzedCharToken[] = [];
  let digitCursor = 0;
  let apCount = 0;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (/\d/.test(ch)) {
      const dIdx = digitCursor++;
      const isSig = dIdx >= sigStart && dIdx <= sigEnd;
      if (isSig) apCount++;
      tokens.push({
        char: ch,
        isDigit: true,
        isSignificant: isSig,
        isUnderlined: dIdx === validUnderlineIdx,
        digitIndex: dIdx,
      });
    } else {
      tokens.push({
        char: ch === '.' ? ',' : ch,
        isDigit: false,
        isSignificant: false,
        isUnderlined: false,
        digitIndex: -1,
      });
    }
  }

  // Scientific Notation preserving exact AP count!
  let scientificMantissa = '0';
  let scientificExponent = 0;
  let scientificNotationText = '0';

  if (numericValue !== 0 && apCount > 0) {
    const signStr = numericValue < 0 ? '−' : '';
    const absVal = Math.abs(numericValue);
    scientificExponent = Math.floor(Math.log10(absVal));
    const sigDigits = digitsOnly.slice(sigStart, sigEnd + 1);
    const mantissaStr =
      sigDigits.length === 1 ? sigDigits : `${sigDigits[0]},${sigDigits.slice(1)}`;
    scientificMantissa = `${signStr}${mantissaStr}`;
    scientificNotationText = `${scientificMantissa} × 10^${scientificExponent}`;
  }

  // Build concise rule audit
  const appliedRules: string[] = [];
  if (firstNonZeroIdx > 0) {
    appliedRules.push('Aturan 4: Nol di kiri angka bukan nol BUKAN angka penting.');
  }
  if (firstNonZeroIdx >= 0) {
    appliedRules.push('Aturan 1: Semua angka bukan nol (1–9) adalah angka penting.');
    const middleZero = digitsOnly.slice(firstNonZeroIdx, Math.max(firstNonZeroIdx, lastNonZeroIdx)).includes('0');
    if (middleZero) {
      appliedRules.push('Aturan 2: Nol di antara angka bukan nol adalah angka penting.');
    }
    if (hasDecimal && lastNonZeroIdx < digitsOnly.length - 1) {
      appliedRules.push('Aturan 3: Nol di kanan desimal setelah angka bukan nol adalah angka penting.');
    }
    if (!hasDecimal && trailingZeroDigitIndices.length > 0) {
      appliedRules.push(
        validUnderlineIdx !== null
          ? 'Aturan 5: Nol di belakang bilangan bulat dihitung AP sampai angka nol yang digarisbawahi.'
          : 'Aturan 5: Nol di belakang bilangan bulat tanpa koma BUKAN AP (klik salah satu nol di bawah untuk memberi garis bawah).'
      );
    }
  }

  return {
    valid: true,
    cleanedInput: normalized.replace('.', ','),
    numericValue,
    tokens,
    apCount,
    scientificMantissa,
    scientificExponent,
    scientificNotationText,
    hasTrailingIntegerZeros: trailingZeroDigitIndices.length > 0,
    trailingZeroDigitIndices,
    appliedRules,
  };
}

/* -------------------------------------------------------------------------- */
/* Chapter 2 Engine: Jangka Sorong & Mikrometer Sekrup Precision Simulators   */
/* -------------------------------------------------------------------------- */

export interface VernierReading {
  totalCm: number;
  suCm: number;
  snIndex: number; // 0..9
  snCm: number;
  nstCm: number;
  deltaCm: number;
  krPct: number;
  accuracyPct: number;
}

export function computeVernierReading(rawCm: number): VernierReading {
  // Snap cleanly to 0.01 cm (NST) in [0.05, 8.50] cm so KR is always well-defined
  const clamped = Math.max(0.05, Math.min(8.5, Number.isFinite(rawCm) ? rawCm : 2.34));
  const totalHundredths = Math.round(clamped * 100);
  const totalCm = totalHundredths / 100;
  const suTenths = Math.floor(totalHundredths / 10);
  const suCm = suTenths / 10;
  const snIndex = totalHundredths % 10;
  const snCm = snIndex * 0.01;
  const nstCm = 0.01;
  const deltaCm = 0.005;
  const krPct = (deltaCm / totalCm) * 100;
  const accuracyPct = Math.max(0, 100 - krPct);

  return {
    totalCm,
    suCm,
    snIndex,
    snCm,
    nstCm,
    deltaCm,
    krPct,
    accuracyPct,
  };
}

export interface MicrometerReading {
  totalMm: number;
  suMm: number; // multiple of 0.5 mm
  wholeMm: number; // integer mm
  hasHalfMm: boolean;
  snIndex: number; // 0..49
  snMm: number;
  nstMm: number;
  deltaMm: number;
  krPct: number;
  accuracyPct: number;
}

export function computeMicrometerReading(rawMm: number): MicrometerReading {
  // Snap cleanly to 0.01 mm (NST) in [0.10, 15.00] mm
  const clamped = Math.max(0.1, Math.min(15.0, Number.isFinite(rawMm) ? rawMm : 4.78));
  const totalHundredths = Math.round(clamped * 100);
  const totalMm = totalHundredths / 100;
  const halfSteps = Math.floor(totalHundredths / 50); // each 0.50 mm
  const suMm = (halfSteps * 50) / 100;
  const wholeMm = Math.floor(suMm);
  const hasHalfMm = halfSteps % 2 === 1;
  const snIndex = totalHundredths % 50;
  const snMm = snIndex * 0.01;
  const nstMm = 0.01;
  const deltaMm = 0.005;
  const krPct = (deltaMm / totalMm) * 100;
  const accuracyPct = Math.max(0, 100 - krPct);

  return {
    totalMm,
    suMm,
    wholeMm,
    hasHalfMm,
    snIndex,
    snMm,
    nstMm,
    deltaMm,
    krPct,
    accuracyPct,
  };
}

/* -------------------------------------------------------------------------- */
/* Chapter 3 Data & Engines: Special Angles, 2D Vector Graph & 3-Vector Math  */
/* -------------------------------------------------------------------------- */

export const SPECIAL_ANGLES_TABLE: SpecialAngleRow[] = [
  { deg: 0, radLabel: '0', sinExact: '0', sinDec: '0,000', cosExact: '1', cosDec: '1,000', tanExact: '0', tanDec: '0,000' },
  { deg: 30, radLabel: 'π/6', sinExact: '½', sinDec: '0,500', cosExact: '½√3', cosDec: '0,866', tanExact: '⅓√3', tanDec: '0,577' },
  { deg: 37, radLabel: '≈ 0,646', sinExact: '3/5', sinDec: '0,600', cosExact: '4/5', cosDec: '0,800', tanExact: '3/4', tanDec: '0,750', isPythagorean345: true },
  { deg: 45, radLabel: 'π/4', sinExact: '½√2', sinDec: '0,707', cosExact: '½√2', cosDec: '0,707', tanExact: '1', tanDec: '1,000' },
  { deg: 53, radLabel: '≈ 0,925', sinExact: '4/5', sinDec: '0,800', cosExact: '3/5', cosDec: '0,600', tanExact: '4/3', tanDec: '1,333', isPythagorean345: true },
  { deg: 60, radLabel: 'π/3', sinExact: '½√3', sinDec: '0,866', cosExact: '½', cosDec: '0,500', tanExact: '√3', tanDec: '1,732' },
  { deg: 90, radLabel: 'π/2', sinExact: '1', sinDec: '1,000', cosExact: '0', cosDec: '0,000', tanExact: '∞', tanDec: 'Tak terdefinisi' },
  { deg: 180, radLabel: 'π', sinExact: '0', sinDec: '0,000', cosExact: '−1', cosDec: '−1,000', tanExact: '0', tanDec: '0,000' },
  { deg: 270, radLabel: '3π/2', sinExact: '−1', sinDec: '−1,000', cosExact: '0', cosDec: '0,000', tanExact: '∞', tanDec: 'Tak terdefinisi' },
];

export type GraphicVectorOp = 'parallelogram' | 'polygon' | 'subtract';

export interface TwoVectorGraphicResult {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  effBx: number; // +B or -B depending on operation
  effBy: number;
  rx: number;
  ry: number;
  resultantMag: number;
  resultantAngleDeg: number; // [0, 360)
  includedAngleDeg: number; // [0, 180]
  cosineCheckMag: number;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function normalizeAngle360(deg: number): number {
  const m = ((deg % 360) + 360) % 360;
  return Number.isFinite(m) ? m : 0;
}

export function computeTwoVectorGraphic(
  magA: number,
  angADeg: number,
  magB: number,
  angBDeg: number,
  operation: GraphicVectorOp
): TwoVectorGraphicResult {
  const a = Math.max(0, Number.isFinite(magA) ? magA : 0);
  const b = Math.max(0, Number.isFinite(magB) ? magB : 0);
  const radA = degToRad(angADeg);
  const radB = degToRad(angBDeg);

  const ax = a * Math.cos(radA);
  const ay = a * Math.sin(radA);
  const bx = b * Math.cos(radB);
  const by = b * Math.sin(radB);

  const isSub = operation === 'subtract';
  const effBx = isSub ? -bx : bx;
  const effBy = isSub ? -by : by;

  const rx = ax + effBx;
  const ry = ay + effBy;
  const resultantMag = Math.hypot(rx, ry);
  const resultantAngleDeg =
    resultantMag < 1e-6 ? 0 : normalizeAngle360((Math.atan2(ry, rx) * 180) / Math.PI);

  // Smallest included angle theta between original A and B in [0, 180]
  const diffRaw = Math.abs(normalizeAngle360(angBDeg) - normalizeAngle360(angADeg));
  const includedAngleDeg = diffRaw > 180 ? 360 - diffRaw : diffRaw;
  const cosTheta = Math.cos(degToRad(includedAngleDeg));
  const radicand = Math.max(0, a * a + b * b + (isSub ? -2 : 2) * a * b * cosTheta);
  const cosineCheckMag = Math.sqrt(radicand);

  return {
    ax,
    ay,
    bx,
    by,
    effBx,
    effBy,
    rx,
    ry,
    resultantMag,
    resultantAngleDeg,
    includedAngleDeg,
    cosineCheckMag,
  };
}

export interface AnalyticalVectorInput {
  id: string;
  label: string;
  mag: number;
  angleDeg: number;
  colorHex: string;
}

export interface AnalyticalVectorComponent extends AnalyticalVectorInput {
  fx: number;
  fy: number;
}

export interface ThreeVectorAnalyticalResult {
  components: AnalyticalVectorComponent[];
  sumFx: number;
  sumFy: number;
  resultantMag: number;
  angleDeg: number; // [0, 360)
  quadrantLabel: string;
  tanRatioText: string;
}

export function computeThreeVectorAnalytical(
  vectors: AnalyticalVectorInput[]
): ThreeVectorAnalyticalResult {
  const components: AnalyticalVectorComponent[] = vectors.map((v) => {
    const m = Math.max(0, Number.isFinite(v.mag) ? v.mag : 0);
    const rad = degToRad(v.angleDeg);
    return {
      ...v,
      mag: m,
      fx: m * Math.cos(rad),
      fy: m * Math.sin(rad),
    };
  });

  const sumFx = components.reduce((acc, c) => acc + c.fx, 0);
  const sumFy = components.reduce((acc, c) => acc + c.fy, 0);
  const resultantMag = Math.hypot(sumFx, sumFy);
  const angleDeg =
    resultantMag < 1e-6 ? 0 : normalizeAngle360((Math.atan2(sumFy, sumFx) * 180) / Math.PI);

  let quadrantLabel = 'Titik Asal (0, 0)';
  if (resultantMag >= 1e-6) {
    if (Math.abs(sumFy) < 1e-4) {
      quadrantLabel = sumFx >= 0 ? 'Sumbu X+ (0°)' : 'Sumbu X− (180°)';
    } else if (Math.abs(sumFx) < 1e-4) {
      quadrantLabel = sumFy >= 0 ? 'Sumbu Y+ (90°)' : 'Sumbu Y− (270°)';
    } else if (sumFx > 0 && sumFy > 0) {
      quadrantLabel = 'Kuadran I (+, +)';
    } else if (sumFx < 0 && sumFy > 0) {
      quadrantLabel = 'Kuadran II (−, +)';
    } else if (sumFx < 0 && sumFy < 0) {
      quadrantLabel = 'Kuadran III (−, −)';
    } else {
      quadrantLabel = 'Kuadran IV (+, −)';
    }
  }

  const tanRatioText =
    Math.abs(sumFx) < 1e-4
      ? Math.abs(sumFy) < 1e-4
        ? '0'
        : '∞ (Vertikal)'
      : (sumFy / sumFx).toFixed(3);

  return {
    components,
    sumFx,
    sumFy,
    resultantMag,
    angleDeg,
    quadrantLabel,
    tanRatioText,
  };
}

export interface TrigQuickEvalResult {
  angleDeg: number;
  normalizedDeg: number;
  sinVal: number;
  cosVal: number;
  tanVal: number | null; // null at 90°, 270°
  specialMatch: SpecialAngleRow | null;
}

export function evaluateTrigQuick(rawAngleDeg: number): TrigQuickEvalResult {
  const deg = Number.isFinite(rawAngleDeg) ? rawAngleDeg : 0;
  const norm = normalizeAngle360(deg);
  const specialMatch = SPECIAL_ANGLES_TABLE.find((row) => Math.abs(row.deg - norm) < 1e-4) ?? null;

  // Use textbook exact 3-4-5 values for 37° and 53° in Indonesian curriculum quick eval
  if (Math.abs(norm - 37) < 1e-4) {
    return { angleDeg: deg, normalizedDeg: 37, sinVal: 0.6, cosVal: 0.8, tanVal: 0.75, specialMatch };
  }
  if (Math.abs(norm - 53) < 1e-4) {
    return { angleDeg: deg, normalizedDeg: 53, sinVal: 0.8, cosVal: 0.6, tanVal: 4 / 3, specialMatch };
  }

  const rad = degToRad(norm);
  const rawSin = Math.sin(rad);
  const rawCos = Math.cos(rad);
  const sinVal = Math.abs(rawSin) < 1e-10 ? 0 : rawSin;
  const cosVal = Math.abs(rawCos) < 1e-10 ? 0 : rawCos;
  const tanVal = Math.abs(cosVal) < 1e-8 ? null : sinVal / cosVal;

  return {
    angleDeg: deg,
    normalizedDeg: norm,
    sinVal,
    cosVal,
    tanVal,
    specialMatch,
  };
}
