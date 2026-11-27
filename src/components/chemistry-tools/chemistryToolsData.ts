import { ChemicalElement } from '../../types/game';
import { ELEMENTS_BY_ID, ELEMENTS_LIST } from '../../engine/gameEngine';
import { COMPOUNDS_DATABASE, ChemicalCompound } from '../../data/compounds';
import { parseExpandedElectronSubshells } from '../../utils/electronConfig';
import { getEffectiveAtomicRadiusPm } from '../../utils/quantumWavefunctions';

// ============================================================================
// 1. FLAME TEST SIMULATOR ("UJI NYALA API") DATASET
// ============================================================================

export interface FlameTestProfile {
  atomicNumber: number;
  symbol: string;
  nameId: string;
  nameEn: string;
  isFlameActive: boolean;
  colorNameId: string;
  colorNameEn: string;
  /** Primary visible emission wavelength in nanometers (null for non-flame-active elements) */
  dominantWavelengthNm: number | null;
  /** Secondary notable spectral lines for the visible-spectrum bar */
  spectralLinesNm: number[];
  /** Authentic flame rendering palette */
  coreHex: string;
  mantleHex: string;
  outerGlowHex: string;
  badgeHex: string;
  /** Concise 1-sentence scientific note linking color to electron excitation (ΔE = hν) */
  scientificNote: string;
}

export const FLAME_ACTIVE_PROFILES: FlameTestProfile[] = [
  {
    atomicNumber: 3,
    symbol: 'Li',
    nameId: 'Litium',
    nameEn: 'Lithium',
    isFlameActive: true,
    colorNameId: 'Merah Karmin',
    colorNameEn: 'Carmine Red',
    dominantWavelengthNm: 671,
    spectralLinesNm: [610, 671],
    coreHex: '#FFD1DC',
    mantleHex: '#E11D48',
    outerGlowHex: '#FB7185',
    badgeHex: '#F43F5E',
    scientificNote:
      'Elektron valensi 2s¹ Litium tereksitasi ke 2p lalu turun kembali sambil memancarkan foton merah karmin berenergi ΔE = hν pada λ ≈ 671 nm.',
  },
  {
    atomicNumber: 11,
    symbol: 'Na',
    nameId: 'Natrium',
    nameEn: 'Sodium',
    isFlameActive: true,
    colorNameId: 'Kuning Keemasan',
    colorNameEn: 'Golden Yellow',
    dominantWavelengthNm: 589,
    spectralLinesNm: [589, 590],
    coreHex: '#FEF3C7',
    mantleHex: '#F59E0B',
    outerGlowHex: '#FBBF24',
    badgeHex: '#F59E0B',
    scientificNote:
      'Transisi kuat elektron 3p → 3s Natrium (garis doublet D) memancarkan foton kuning keemasan sangat terang dengan ΔE = hν pada λ ≈ 589 nm.',
  },
  {
    atomicNumber: 19,
    symbol: 'K',
    nameId: 'Kalium',
    nameEn: 'Potassium',
    isFlameActive: true,
    colorNameId: 'Ungu Pucat (Lilac)',
    colorNameEn: 'Lilac / Pale Violet',
    dominantWavelengthNm: 404,
    spectralLinesNm: [404, 694],
    coreHex: '#F3E8FF',
    mantleHex: '#C084FC',
    outerGlowHex: '#A855F7',
    badgeHex: '#C084FC',
    scientificNote:
      'Relaksasi elektron valensi Kalium (5p → 4s) melepaskan foton ungu pucat berenergi lebih tinggi (ΔE = hν) di sekitar λ ≈ 404 nm.',
  },
  {
    atomicNumber: 37,
    symbol: 'Rb',
    nameId: 'Rubidium',
    nameEn: 'Rubidium',
    isFlameActive: true,
    colorNameId: 'Merah-Ungu',
    colorNameEn: 'Red-Violet',
    dominantWavelengthNm: 421,
    spectralLinesNm: [421, 720],
    coreHex: '#FCE7F3',
    mantleHex: '#D946EF',
    outerGlowHex: '#EC4899',
    badgeHex: '#D946EF',
    scientificNote:
      'Kombinasi emisi biru-violet (421 nm) dan merah tua Rubidium menghasilkan nyala merah-ungu khas saat elektron turun dari tingkat eksitasi (ΔE = hν).',
  },
  {
    atomicNumber: 55,
    symbol: 'Cs',
    nameId: 'Sesium',
    nameEn: 'Cesium',
    isFlameActive: true,
    colorNameId: 'Biru-Ungu',
    colorNameEn: 'Blue-Violet',
    dominantWavelengthNm: 456,
    spectralLinesNm: [456, 459],
    coreHex: '#DBEAFE',
    mantleHex: '#6366F1',
    outerGlowHex: '#3B82F6',
    badgeHex: '#6366F1',
    scientificNote:
      'Elektron valensi 6s¹ Sesium yang mudah tereksitasi memancarkan garis emisi biru-ungu tajam (ΔE = hν) pada λ ≈ 456 nm.',
  },
  {
    atomicNumber: 20,
    symbol: 'Ca',
    nameId: 'Kalsium',
    nameEn: 'Calcium',
    isFlameActive: true,
    colorNameId: 'Merah Bata',
    colorNameEn: 'Brick Red',
    dominantWavelengthNm: 622,
    spectralLinesNm: [554, 622],
    coreHex: '#FFEDD5',
    mantleHex: '#EA580C',
    outerGlowHex: '#F97316',
    badgeHex: '#F97316',
    scientificNote:
      'Eksitasi termal ion Kalsium dan spesies CaOH memancarkan foton merah-oranye bata sesuai ΔE = hν dengan pita dominan di λ ≈ 622 nm.',
  },
  {
    atomicNumber: 38,
    symbol: 'Sr',
    nameId: 'Stronsium',
    nameEn: 'Strontium',
    isFlameActive: true,
    colorNameId: 'Merah Tua (Crimson)',
    colorNameEn: 'Crimson Red',
    dominantWavelengthNm: 650,
    spectralLinesNm: [606, 650, 674],
    coreHex: '#FFE4E6',
    mantleHex: '#DC2626',
    outerGlowHex: '#EF4444',
    badgeHex: '#EF4444',
    scientificNote:
      'Elektron tereksitasi pada Stronsium memancarkan foton merah tua intens (ΔE = hν, λ ≈ 650 nm), menjadikannya pewarna merah utama pada kembang api.',
  },
  {
    atomicNumber: 56,
    symbol: 'Ba',
    nameId: 'Barium',
    nameEn: 'Barium',
    isFlameActive: true,
    colorNameId: 'Hijau Apel',
    colorNameEn: 'Apple Green',
    dominantWavelengthNm: 524,
    spectralLinesNm: [513, 524, 554],
    coreHex: '#ECFCCB',
    mantleHex: '#84CC16',
    outerGlowHex: '#A3E635',
    badgeHex: '#84CC16',
    scientificNote:
      'Penurunan elektron tereksitasi pada Barium memancarkan foton hijau apel (ΔE = hν) dengan garis emisi dominan di λ ≈ 524 nm.',
  },
  {
    atomicNumber: 29,
    symbol: 'Cu',
    nameId: 'Tembaga',
    nameEn: 'Copper',
    isFlameActive: true,
    colorNameId: 'Hijau Kebiruan',
    colorNameEn: 'Blue-Green',
    dominantWavelengthNm: 510,
    spectralLinesNm: [485, 510, 522],
    coreHex: '#CCFBF1',
    mantleHex: '#06B6D4',
    outerGlowHex: '#10B981',
    badgeHex: '#14B8A6',
    scientificNote:
      'Transisi elektron pada atom Tembaga (dan halida Cu(I)) memancarkan foton hijau-kebiruan terang dengan ΔE = hν di sekitar λ ≈ 510 nm.',
  },
  {
    atomicNumber: 5,
    symbol: 'B',
    nameId: 'Boron',
    nameEn: 'Boron',
    isFlameActive: true,
    colorNameId: 'Hijau Terang',
    colorNameEn: 'Bright Green',
    dominantWavelengthNm: 546,
    spectralLinesNm: [518, 546],
    coreHex: '#D1FAE5',
    mantleHex: '#22C55E',
    outerGlowHex: '#4ADE80',
    badgeHex: '#22C55E',
    scientificNote:
      'Spesies eksitasi Boron (BO₂) dalam nyala Bunsen memancarkan foton hijau terang berenergi ΔE = hν pada panjang gelombang dominan λ ≈ 546 nm.',
  },
  {
    atomicNumber: 82,
    symbol: 'Pb',
    nameId: 'Timbal',
    nameEn: 'Lead',
    isFlameActive: true,
    colorNameId: 'Biru Pucat Keputihan',
    colorNameEn: 'Pale Blue-White',
    dominantWavelengthNm: 406,
    spectralLinesNm: [406, 424],
    coreHex: '#F1F5F9',
    mantleHex: '#60A5FA',
    outerGlowHex: '#93C5FD',
    badgeHex: '#60A5FA',
    scientificNote:
      'Uap Timbal dalam nyala Bunsen memancarkan nyala biru-putih pucat akibat transisi elektron berenergi tinggi (ΔE = hν) di sekitar λ ≈ 406 nm.',
  },
  {
    atomicNumber: 30,
    symbol: 'Zn',
    nameId: 'Seng',
    nameEn: 'Zinc',
    isFlameActive: true,
    colorNameId: 'Biru-Hijau Pucat',
    colorNameEn: 'Bluish-Green',
    dominantWavelengthNm: 481,
    spectralLinesNm: [468, 472, 481],
    coreHex: '#E0F2FE',
    mantleHex: '#0EA5E9',
    outerGlowHex: '#2DD4BF',
    badgeHex: '#38BDF8',
    scientificNote:
      'Eksitasi atom Seng dalam nyala panas menghasilkan pendar biru-hijau pucat (ΔE = hν) dengan garis triplet khas di 468–481 nm.',
  },
  {
    atomicNumber: 33,
    symbol: 'As',
    nameId: 'Arsenik',
    nameEn: 'Arsenic',
    isFlameActive: true,
    colorNameId: 'Biru Pucat',
    colorNameEn: 'Pale Blue',
    dominantWavelengthNm: 455,
    spectralLinesNm: [432, 455],
    coreHex: '#EFF6FF',
    mantleHex: '#3B82F6',
    outerGlowHex: '#60A5FA',
    badgeHex: '#3B82F6',
    scientificNote:
      'Spesies oksida dan atom Arsenik dalam nyala Bunsen memancarkan cahaya biru pucat khas (ΔE = hν) pada wilayah biru λ ≈ 455 nm.',
  },
  {
    atomicNumber: 51,
    symbol: 'Sb',
    nameId: 'Antimon',
    nameEn: 'Antimony',
    isFlameActive: true,
    colorNameId: 'Hijau Pucat Kebiruan',
    colorNameEn: 'Pale Greenish-Blue',
    dominantWavelengthNm: 502,
    spectralLinesNm: [490, 502],
    coreHex: '#ECFDF5',
    mantleHex: '#34D399',
    outerGlowHex: '#6EE7B7',
    badgeHex: '#34D399',
    scientificNote:
      'Antimon yang dipanaskan pada kawat nikrom memberikan nyala hijau-biru lembut (ΔE = hν) di sekitar λ ≈ 502 nm.',
  },
  {
    atomicNumber: 34,
    symbol: 'Se',
    nameId: 'Selenium',
    nameEn: 'Selenium',
    isFlameActive: true,
    colorNameId: 'Biru Azur',
    colorNameEn: 'Azure Blue',
    dominantWavelengthNm: 473,
    spectralLinesNm: [460, 473],
    coreHex: '#DBEAFE',
    mantleHex: '#2563EB',
    outerGlowHex: '#38BDF8',
    badgeHex: '#2563EB',
    scientificNote:
      'Eksitasi uap Selenium (Se₂) dalam nyala Bunsen menghasilkan cahaya biru azur cerah sesuai ΔE = hν dengan pita dominan λ ≈ 473 nm.',
  },
  {
    atomicNumber: 49,
    symbol: 'In',
    nameId: 'Indium',
    nameEn: 'Indium',
    isFlameActive: true,
    colorNameId: 'Biru Nila (Indigo)',
    colorNameEn: 'Deep Indigo Blue',
    dominantWavelengthNm: 451,
    spectralLinesNm: [410, 451],
    coreHex: '#E0E7FF',
    mantleHex: '#4F46E5',
    outerGlowHex: '#818CF8',
    badgeHex: '#6366F1',
    scientificNote:
      'Nama Indium berasal dari garis emisi biru-nila intens (6s → 5p) pada λ ≈ 451 nm dan 410 nm (ΔE = hν) yang langsung teramati dalam uji nyala.',
  },
  {
    atomicNumber: 81,
    symbol: 'Tl',
    nameId: 'Talium',
    nameEn: 'Thallium',
    isFlameActive: true,
    colorNameId: 'Hijau Murni (Emerald)',
    colorNameEn: 'Pure Emerald Green',
    dominantWavelengthNm: 535,
    spectralLinesNm: [535],
    coreHex: '#DCFCE7',
    mantleHex: '#16A34A',
    outerGlowHex: '#4ADE80',
    badgeHex: '#22C55E',
    scientificNote:
      'Talium dinamai dari bahasa Yunani "thallos" (tunas hijau) karena transisi tunggal 7s → 6p memancarkan foton hijau murni tajam (ΔE = hν) pada λ ≈ 535 nm.',
  },
  {
    atomicNumber: 42,
    symbol: 'Mo',
    nameId: 'Molibdenum',
    nameEn: 'Molybdenum',
    isFlameActive: true,
    colorNameId: 'Kuning-Hijau',
    colorNameEn: 'Yellowish-Green',
    dominantWavelengthNm: 551,
    spectralLinesNm: [551, 557],
    coreHex: '#FEF9C3',
    mantleHex: '#A3E635',
    outerGlowHex: '#D9F99D',
    badgeHex: '#A3E635',
    scientificNote:
      'Transisi elektron kulit d/p pada Molibdenum menghasilkan pendar kuning-hijau khas (ΔE = hν) di sekitar λ ≈ 551 nm pada nyala Bunsen panas.',
  },
];

const FLAME_PROFILE_BY_Z: Record<number, FlameTestProfile> = Object.fromEntries(
  FLAME_ACTIVE_PROFILES.map((p) => [p.atomicNumber, p])
);

export function getFlameTestProfile(element: ChemicalElement): FlameTestProfile {
  const existing = FLAME_PROFILE_BY_Z[element.atomicNumber];
  if (existing) return existing;
  return {
    atomicNumber: element.atomicNumber,
    symbol: element.symbol,
    nameId: element.nameId,
    nameEn: element.nameEn,
    isFlameActive: false,
    colorNameId: 'Nyala Biru Standar (Tidak Berwarna Khas)',
    colorNameEn: 'Standard Blue Flame (No Visible Color)',
    dominantWavelengthNm: null,
    spectralLinesNm: [],
    coreHex: '#E0F2FE',
    mantleHex: '#2563EB',
    outerGlowHex: '#38BDF8',
    badgeHex: '#60A5FA',
    scientificNote: `${element.nameId} (${element.symbol}) tidak menghasilkan warna nyala Bunsen khas karena energi eksitasi elektronnya (ΔE = hν) berada di luar spektrum cahaya tampak (UV/IR) atau tidak cukup tereksitasi pada suhu nyala Bunsen standar (~1500°C).`,
  };
}

// ============================================================================
// 2. IONIC & COVALENT BOND BUILDER ("SIMULASI IKATAN KIMIA") ENGINE
// ============================================================================

export type BondClassification =
  | 'ionic'
  | 'polar_covalent'
  | 'nonpolar_covalent'
  | 'noble_gas_inert'
  | 'metallic';

export interface BondPreset {
  id: string;
  label: string;
  zA: number;
  zB: number;
}

export const BOND_PRESETS: BondPreset[] = [
  { id: 'nacl', label: 'Na + Cl', zA: 11, zB: 17 },
  { id: 'mgo', label: 'Mg + O', zA: 12, zB: 8 },
  { id: 'h2o', label: 'H + O', zA: 1, zB: 8 },
  { id: 'ch4', label: 'C + H', zA: 6, zB: 1 },
  { id: 'nh3', label: 'N + H', zA: 7, zB: 1 },
  { id: 'hcl', label: 'H + Cl', zA: 1, zB: 17 },
  { id: 'co2', label: 'C + O', zA: 6, zB: 8 },
  { id: 'n2', label: 'N + N', zA: 7, zB: 7 },
];

export const MAIN_GROUP_ELEMENTS: ChemicalElement[] = ELEMENTS_LIST.filter((el) => {
  const g = el.groupNumber;
  if (!g || el.isLanthanide || el.isActinide) return false;
  return g === 1 || g === 2 || (g >= 13 && g <= 18);
}).filter((el) => el.atomicNumber <= 86);

export function getMainGroupValenceElectrons(el: ChemicalElement): number {
  if (el.atomicNumber === 2) return 2; // Helium duplet
  const g = el.groupNumber;
  if (g === 1) return 1;
  if (g === 2) return 2;
  if (g && g >= 13 && g <= 18) return g - 10;
  if (el.expandedElectronConfig) {
    return parseExpandedElectronSubshells(el.expandedElectronConfig).valenceElectrons;
  }
  return el.electronShells?.[el.electronShells.length - 1] ?? 1;
}

function isMainGroupMetal(el: ChemicalElement): boolean {
  if (el.atomicNumber === 1) return false; // Hydrogen is nonmetal
  if (el.groupNumber === 1 || el.groupNumber === 2) return true;
  if (el.category === 'Logam pascatransisi' || el.category === 'Logam alkali' || el.category === 'Logam alkali tanah') {
    return true;
  }
  return false;
}

function toSubscript(num: number): string {
  if (num <= 1) return '';
  const map: Record<string, string> = {
    '0': '₀',
    '1': '₁',
    '2': '₂',
    '3': '₃',
    '4': '₄',
    '5': '₅',
    '6': '₆',
    '7': '₇',
    '8': '₈',
    '9': '₉',
  };
  return String(num)
    .split('')
    .map((ch) => map[ch] || ch)
    .join('');
}

function toChargeSuperscript(charge: number): string {
  const abs = Math.abs(charge);
  const sign = charge > 0 ? '+' : '−';
  const map: Record<string, string> = {
    '1': '',
    '2': '²',
    '3': '³',
    '4': '⁴',
  };
  return `${map[String(abs)] ?? String(abs)}${sign}`;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export interface IonicTransferModel {
  metal: ChemicalElement;
  nonmetal: ChemicalElement;
  metalCount: number;
  nonmetalCount: number;
  metalValence: number;
  nonmetalValence: number;
  metalCharge: number; // positive, e.g. +1, +2, +3
  nonmetalCharge: number; // negative, e.g. -1, -2, -3
  totalElectronsTransferred: number;
  equationDisplay: string;
}

export interface CovalentLewisPeripheral {
  element: ChemicalElement;
  bondOrder: 1 | 2 | 3;
  lonePairs: number;
  partialCharge: 'δ+' | 'δ-' | null;
}

export interface CovalentLewisModel {
  central: ChemicalElement;
  centralLonePairs: number;
  centralPartialCharge: 'δ+' | 'δ-' | null;
  peripherals: CovalentLewisPeripheral[];
  maxBondOrder: 1 | 2 | 3;
  totalSharedPairs: number;
  bondOrderLabelId: string;
}

export interface BondAnalysisResult {
  elementA: ChemicalElement;
  elementB: ChemicalElement;
  valenceA: number;
  valenceB: number;
  enA: number | null;
  enB: number | null;
  deltaEn: number | null;
  classification: BondClassification;
  bondTitleId: string;
  bondTitleEn: string;
  formula: string;
  ruleSummary: string;
  explanationId: string;
  ionic: IonicTransferModel | null;
  covalent: CovalentLewisModel | null;
  matchedCompound: ChemicalCompound | null;
}

function findMatchedCompound(formula: string, zA: number, zB: number): ChemicalCompound | null {
  const normalizedFormula = formula.replace(/\s+/g, '');
  const exactFormula = COMPOUNDS_DATABASE.find(
    (c) => c.formula.replace(/\s+/g, '') === normalizedFormula
  );
  if (exactFormula) return exactFormula;

  const targetPair = Array.from(new Set([zA, zB])).sort((a, b) => a - b);
  return (
    COMPOUNDS_DATABASE.find((c) => {
      const sorted = [...c.elements].sort((a, b) => a - b);
      return (
        sorted.length === targetPair.length &&
        sorted.every((z, idx) => z === targetPair[idx])
      );
    }) ?? null
  );
}

export function analyzeChemicalBond(
  elementA: ChemicalElement,
  elementB: ChemicalElement
): BondAnalysisResult {
  const valenceA = getMainGroupValenceElectrons(elementA);
  const valenceB = getMainGroupValenceElectrons(elementB);
  const enA = typeof elementA.electronegativity === 'number' ? elementA.electronegativity : null;
  const enB = typeof elementB.electronegativity === 'number' ? elementB.electronegativity : null;
  const deltaEn =
    enA !== null && enB !== null ? Number(Math.abs(enA - enB).toFixed(2)) : null;

  // 1. Noble gas stability check (Group 18 already obeys Duplet/Octet)
  if (elementA.groupNumber === 18 || elementB.groupNumber === 18) {
    const noble = elementA.groupNumber === 18 ? elementA : elementB;
    return {
      elementA,
      elementB,
      valenceA,
      valenceB,
      enA,
      enB,
      deltaEn,
      classification: 'noble_gas_inert',
      bondTitleId: 'Stabil / Tidak Membentuk Ikatan',
      bondTitleEn: 'Inert Noble Gas (Full Shell)',
      formula: `${elementA.symbol} + ${elementB.symbol}`,
      ruleSummary:
        noble.atomicNumber === 2
          ? 'Aturan Duplet (2 e⁻) sudah terpenuhi'
          : 'Aturan Oktet (8 e⁻) sudah terpenuhi',
      explanationId: `${noble.nameId} (${noble.symbol}) merupakan gas mulia dengan kulit valensi penuh sehingga sangat stabil dan tidak cenderung melepas, menerima, maupun berbagi elektron.`,
      ionic: null,
      covalent: null,
      matchedCompound: null,
    };
  }

  const metalA = isMainGroupMetal(elementA);
  const metalB = isMainGroupMetal(elementB);

  // 2. Metal + Metal -> Metallic Bond
  if (metalA && metalB) {
    const formula =
      elementA.atomicNumber === elementB.atomicNumber
        ? `${elementA.symbol}(s)`
        : `${elementA.symbol}–${elementB.symbol} (Alloy)`;
    return {
      elementA,
      elementB,
      valenceA,
      valenceB,
      enA,
      enB,
      deltaEn,
      classification: 'metallic',
      bondTitleId: 'Ikatan Logam (Paduan)',
      bondTitleEn: 'Metallic Bond',
      formula,
      ruleSummary: 'Lautan elektron valensi terdelokalisasi antar kation logam',
      explanationId: `Baik ${elementA.symbol} maupun ${elementB.symbol} adalah unsur logam berelektronegativitas rendah; elektron valensinya terdelokalisasi membentuk lautan elektron (ikatan logam).`,
      ionic: null,
      covalent: null,
      matchedCompound: null,
    };
  }

  // 3. Ionic Bond: Metal + Nonmetal (or very large ΔEN >= 1.7 with metal donor)
  if ((metalA && !metalB) || (!metalA && metalB)) {
    const metal = metalA ? elementA : elementB;
    const nonmetal = metalA ? elementB : elementA;
    const mVal = getMainGroupValenceElectrons(metal);
    const nmVal = getMainGroupValenceElectrons(nonmetal);

    const metalCharge = Math.max(1, Math.min(4, mVal));
    const nmTarget = nonmetal.atomicNumber === 1 ? 2 : 8;
    const nonmetalGain = Math.max(1, nmTarget - nmVal);

    const divisor = gcd(metalCharge, nonmetalGain);
    const metalCount = nonmetalGain / divisor;
    const nonmetalCount = metalCharge / divisor;
    const totalTransferred = metalCount * metalCharge;

    const formula = `${metal.symbol}${toSubscript(metalCount)}${nonmetal.symbol}${toSubscript(nonmetalCount)}`;
    const mPrefix = metalCount > 1 ? `${metalCount}` : '';
    const nmPrefix = nonmetalCount > 1 ? `${nonmetalCount}` : '';
    const equationDisplay = `${mPrefix}${metal.symbol}${toChargeSuperscript(metalCharge)} + ${nmPrefix}${nonmetal.symbol}${toChargeSuperscript(-nonmetalGain)} → ${formula}`;

    return {
      elementA,
      elementB,
      valenceA,
      valenceB,
      enA,
      enB,
      deltaEn,
      classification: 'ionic',
      bondTitleId: 'Ikatan Ionik',
      bondTitleEn: 'Ionic Bond',
      formula,
      ruleSummary: `Serah-terima ${totalTransferred} e⁻ · Kation ${metal.symbol}${toChargeSuperscript(metalCharge)} & Anion ${nonmetal.symbol}${toChargeSuperscript(-nonmetalGain)}`,
      explanationId: `${metal.nameId} (${metal.symbol}) melepas ${metalCharge} elektron valensi membentuk kation ${metal.symbol}${toChargeSuperscript(metalCharge)}, sedangkan ${nonmetal.nameId} (${nonmetal.symbol}) menerima ${nonmetalGain} elektron menuju kestabilan ${nmTarget === 2 ? 'duplet' : 'oktet'}.`,
      ionic: {
        metal,
        nonmetal,
        metalCount,
        nonmetalCount,
        metalValence: mVal,
        nonmetalValence: nmVal,
        metalCharge,
        nonmetalCharge: -nonmetalGain,
        totalElectronsTransferred: totalTransferred,
        equationDisplay,
      },
      covalent: null,
      matchedCompound: findMatchedCompound(formula, elementA.atomicNumber, elementB.atomicNumber),
    };
  }

  // 4. Covalent Bond: Nonmetal + Nonmetal (or Metalloid + Nonmetal)
  const isPolar = deltaEn !== null && deltaEn >= 0.4;
  const classification: BondClassification = isPolar ? 'polar_covalent' : 'nonpolar_covalent';

  const neededElectrons = (el: ChemicalElement): number => {
    const v = getMainGroupValenceElectrons(el);
    if (el.atomicNumber === 1) return 1; // H needs 1 for Duplet
    if (el.atomicNumber === 5) return 3; // Boron forms 3 covalent bonds (e.g. BF3, BH3)
    return Math.max(1, Math.min(4, 8 - v));
  };

  // Same element homonuclear molecule (H2, O2, N2, Cl2, F2, etc.)
  if (elementA.atomicNumber === elementB.atomicNumber) {
    const need = neededElectrons(elementA);
    const bondOrder = Math.max(1, Math.min(3, need)) as 1 | 2 | 3;
    const lonePairs = Math.max(0, Math.floor((valenceA - bondOrder) / 2));
    const formula = `${elementA.symbol}₂`;
    const bondOrderLabelId =
      bondOrder === 3
        ? 'Ikatan Kovalen Rangkap Tiga (≡)'
        : bondOrder === 2
        ? 'Ikatan Kovalen Rangkap Dua (=)'
        : 'Ikatan Kovalen Tunggal (−)';

    return {
      elementA,
      elementB,
      valenceA,
      valenceB,
      enA,
      enB,
      deltaEn: 0,
      classification: 'nonpolar_covalent',
      bondTitleId: 'Ikatan Kovalen Nonpolar',
      bondTitleEn: 'Nonpolar Covalent Bond',
      formula,
      ruleSummary: `${bondOrderLabelId} · ΔEN = 0,00`,
      explanationId: `Dua atom ${elementA.nameId} (${elementA.symbol}) berbagi ${bondOrder} pasang elektron secara simetris (ΔEN = 0) agar masing-masing mencapai konfigurasi ${elementA.atomicNumber === 1 ? 'duplet' : 'oktet'}.`,
      ionic: null,
      covalent: {
        central: elementA,
        centralLonePairs: lonePairs,
        centralPartialCharge: null,
        peripherals: [
          {
            element: elementB,
            bondOrder,
            lonePairs,
            partialCharge: null,
          },
        ],
        maxBondOrder: bondOrder,
        totalSharedPairs: bondOrder,
        bondOrderLabelId,
      },
      matchedCompound: findMatchedCompound(formula, elementA.atomicNumber, elementB.atomicNumber),
    };
  }

  // Heteronuclear covalent molecule: pick central atom with higher bonding capacity (never Hydrogen)
  const needA = neededElectrons(elementA);
  const needB = neededElectrons(elementB);

  let central = elementA;
  let peripheral = elementB;
  if (elementA.atomicNumber === 1) {
    central = elementB;
    peripheral = elementA;
  } else if (elementB.atomicNumber === 1) {
    central = elementA;
    peripheral = elementB;
  } else if (needB > needA) {
    central = elementB;
    peripheral = elementA;
  } else if (needB === needA && (enB ?? 99) < (enA ?? 99)) {
    central = elementB;
    peripheral = elementA;
  }

  const centralNeed = neededElectrons(central);
  const peripheralNeed = neededElectrons(peripheral);
  const centralVal = getMainGroupValenceElectrons(central);
  const peripheralVal = getMainGroupValenceElectrons(peripheral);

  // Determine clean Lewis stoichiometry and bond order (e.g. CO2 -> 2 double bonds, H2O -> 2 single bonds, CH4 -> 4 single, NH3 -> 3 single, HCl -> 1 single)
  let peripheralCount = 1;
  let bondOrder: 1 | 2 | 3 = 1;

  if (centralNeed % peripheralNeed === 0) {
    peripheralCount = Math.min(4, centralNeed / peripheralNeed);
    bondOrder = Math.max(1, Math.min(3, peripheralNeed)) as 1 | 2 | 3;
  } else {
    peripheralCount = Math.min(4, centralNeed);
    bondOrder = 1;
  }

  const centralUsedElectrons = peripheralCount * bondOrder;
  const centralLonePairs = Math.max(0, Math.floor((centralVal - centralUsedElectrons) / 2));
  const peripheralLonePairs = Math.max(0, Math.floor((peripheralVal - bondOrder) / 2));

  // Standard chemical formula ordering: H first for H2O/HCl/H2S, C first for CH4/CO2, N first for NH3, Si first for SiO2
  let formula = `${central.symbol}${toSubscript(1)}${peripheral.symbol}${toSubscript(peripheralCount)}`;
  if (
    peripheral.atomicNumber === 1 &&
    (central.atomicNumber === 8 || central.atomicNumber === 16 || central.groupNumber === 17)
  ) {
    formula = `H${toSubscript(peripheralCount)}${central.symbol}`;
  } else if (central.atomicNumber === 17 && peripheral.atomicNumber === 1) {
    formula = 'HCl';
  }

  // Determine partial charges if polar
  const cEn = central.electronegativity ?? 0;
  const pEn = peripheral.electronegativity ?? 0;
  const centralPartialCharge: 'δ+' | 'δ-' | null = isPolar ? (cEn > pEn ? 'δ-' : 'δ+') : null;
  const peripheralPartialCharge: 'δ+' | 'δ-' | null = isPolar ? (pEn > cEn ? 'δ-' : 'δ+') : null;

  const bondOrderLabelId =
    bondOrder === 3
      ? 'Ikatan Kovalen Rangkap Tiga (≡)'
      : bondOrder === 2
      ? 'Ikatan Kovalen Rangkap Dua (=)'
      : 'Ikatan Kovalen Tunggal (−)';

  const peripherals: CovalentLewisPeripheral[] = Array.from({ length: peripheralCount }).map(() => ({
    element: peripheral,
    bondOrder,
    lonePairs: peripheralLonePairs,
    partialCharge: peripheralPartialCharge,
  }));

  const targetText =
    peripheral.atomicNumber === 1
      ? 'oktet (atom pusat) & duplet (H)'
      : 'aturan oktet (8 elektron valensi)';

  return {
    elementA,
    elementB,
    valenceA,
    valenceB,
    enA,
    enB,
    deltaEn,
    classification,
    bondTitleId: isPolar ? 'Ikatan Kovalen Polar' : 'Ikatan Kovalen Nonpolar',
    bondTitleEn: isPolar ? 'Polar Covalent Bond' : 'Nonpolar Covalent Bond',
    formula,
    ruleSummary: `${bondOrderLabelId} · ${peripheralCount * bondOrder} pasangan elektron ikatan`,
    explanationId: `${central.nameId} (${central.symbol}) berbagi ${peripheralCount * bondOrder} pasang elektron dengan ${peripheralCount > 1 ? `${peripheralCount} atom ` : ''}${peripheral.nameId} (${peripheral.symbol}) memenuhi ${targetText}${deltaEn !== null ? ` dengan ΔEN = ${deltaEn.toFixed(2)}` : ''}.`,
    ionic: null,
    covalent: {
      central,
      centralLonePairs,
      centralPartialCharge,
      peripherals,
      maxBondOrder: bondOrder,
      totalSharedPairs: peripheralCount * bondOrder,
      bondOrderLabelId,
    },
    matchedCompound: findMatchedCompound(formula, elementA.atomicNumber, elementB.atomicNumber),
  };
}

// ============================================================================
// 3. ELEMENT VS. ELEMENT COMPARATOR ("BANDINGKAN UNSUR")
// ============================================================================

export interface ComparisonMetricRow {
  id: string;
  labelId: string;
  labelEn: string;
  unit: string;
  valueA: number | null;
  valueB: number | null;
  displayA: string;
  displayB: string;
  barPctA: number;
  barPctB: number;
  winner: 'A' | 'B' | 'tie' | 'none';
  trendSummary: string;
}

export interface ElementComparisonReport {
  elementA: ChemicalElement;
  elementB: ChemicalElement;
  valenceA: number;
  valenceB: number;
  configA: string;
  configB: string;
  rows: ComparisonMetricRow[];
}

function buildNumericRow(params: {
  id: string;
  labelId: string;
  labelEn: string;
  unit: string;
  valueA: number | null;
  valueB: number | null;
  decimals?: number;
  suffixA?: string;
  suffixB?: string;
  allowNegativeOffset?: number;
  symbolA: string;
  symbolB: string;
}): ComparisonMetricRow {
  const {
    id,
    labelId,
    labelEn,
    unit,
    valueA,
    valueB,
    decimals = 1,
    suffixA = '',
    suffixB = '',
    allowNegativeOffset = 0,
    symbolA,
    symbolB,
  } = params;

  const fmt = (v: number | null, suffix: string) =>
    v === null || Number.isNaN(v) ? 'N/A' : `${Number(v.toFixed(decimals))}${suffix}`;

  let barPctA = 0;
  let barPctB = 0;
  let winner: 'A' | 'B' | 'tie' | 'none' = 'none';
  let trendSummary = 'Data tidak lengkap';

  if (valueA !== null && valueB !== null) {
    const shiftedA = Math.max(0, valueA + allowNegativeOffset);
    const shiftedB = Math.max(0, valueB + allowNegativeOffset);
    const maxVal = Math.max(shiftedA, shiftedB, 0.0001);
    barPctA = Math.max(6, Math.round((shiftedA / maxVal) * 100));
    barPctB = Math.max(6, Math.round((shiftedB / maxVal) * 100));

    const diff = Number(Math.abs(valueA - valueB).toFixed(decimals));
    if (Math.abs(valueA - valueB) < 1e-6) {
      winner = 'tie';
      trendSummary = 'Nilai setara';
    } else if (valueA > valueB) {
      winner = 'A';
      trendSummary = `${symbolA} lebih tinggi (+${diff}${unit ? ` ${unit}` : ''})`;
    } else {
      winner = 'B';
      trendSummary = `${symbolB} lebih tinggi (+${diff}${unit ? ` ${unit}` : ''})`;
    }
  } else if (valueA !== null) {
    barPctA = 100;
    winner = 'A';
    trendSummary = `Hanya ${symbolA} terukur`;
  } else if (valueB !== null) {
    barPctB = 100;
    winner = 'B';
    trendSummary = `Hanya ${symbolB} terukur`;
  }

  return {
    id,
    labelId,
    labelEn,
    unit,
    valueA,
    valueB,
    displayA: fmt(valueA, suffixA),
    displayB: fmt(valueB, suffixB),
    barPctA,
    barPctB,
    winner,
    trendSummary,
  };
}

export function buildElementComparison(
  elementA: ChemicalElement,
  elementB: ChemicalElement
): ElementComparisonReport {
  const radA = getEffectiveAtomicRadiusPm(elementA);
  const radB = getEffectiveAtomicRadiusPm(elementB);

  const valenceA = elementA.expandedElectronConfig
    ? parseExpandedElectronSubshells(elementA.expandedElectronConfig).valenceElectrons
    : elementA.electronShells?.[elementA.electronShells.length - 1] ?? 1;
  const valenceB = elementB.expandedElectronConfig
    ? parseExpandedElectronSubshells(elementB.expandedElectronConfig).valenceElectrons
    : elementB.electronShells?.[elementB.electronShells.length - 1] ?? 1;

  const rows: ComparisonMetricRow[] = [
    buildNumericRow({
      id: 'atomicRadius',
      labelId: 'Jari-Jari Atom',
      labelEn: 'Atomic Radius',
      unit: 'pm',
      valueA: radA.radiusPm,
      valueB: radB.radiusPm,
      decimals: 0,
      suffixA: radA.isEstimated ? ' (est.)' : '',
      suffixB: radB.isEstimated ? ' (est.)' : '',
      symbolA: elementA.symbol,
      symbolB: elementB.symbol,
    }),
    buildNumericRow({
      id: 'ionizationEnergy',
      labelId: 'Energi Ionisasi 1',
      labelEn: '1st Ionization Energy',
      unit: 'eV',
      valueA: elementA.ionizationEnergyEv ?? null,
      valueB: elementB.ionizationEnergyEv ?? null,
      decimals: 2,
      symbolA: elementA.symbol,
      symbolB: elementB.symbol,
    }),
    buildNumericRow({
      id: 'electronegativity',
      labelId: 'Keelektronegatifan',
      labelEn: 'Electronegativity (Pauling)',
      unit: '',
      valueA: elementA.electronegativity ?? null,
      valueB: elementB.electronegativity ?? null,
      decimals: 2,
      symbolA: elementA.symbol,
      symbolB: elementB.symbol,
    }),
    buildNumericRow({
      id: 'meltingPoint',
      labelId: 'Titik Leleh',
      labelEn: 'Melting Point',
      unit: '°C',
      valueA: elementA.meltingPointC ?? null,
      valueB: elementB.meltingPointC ?? null,
      decimals: 1,
      allowNegativeOffset: 273.15, // Kelvin shift for positive proportional comparison
      symbolA: elementA.symbol,
      symbolB: elementB.symbol,
    }),
    buildNumericRow({
      id: 'boilingPoint',
      labelId: 'Titik Didih',
      labelEn: 'Boiling Point',
      unit: '°C',
      valueA: elementA.boilingPointC ?? null,
      valueB: elementB.boilingPointC ?? null,
      decimals: 1,
      allowNegativeOffset: 273.15,
      symbolA: elementA.symbol,
      symbolB: elementB.symbol,
    }),
  ];

  return {
    elementA,
    elementB,
    valenceA,
    valenceB,
    configA: elementA.electronConfig || '—',
    configB: elementB.electronConfig || '—',
    rows,
  };
}

export function pickDefaultComparisonPartner(elementA: ChemicalElement): ChemicalElement {
  // Choose an insightful contrasting partner (e.g., Na -> Cl, H -> O, Li -> F, Fe -> Cu, else next Z)
  const curatedPartners: Record<number, number> = {
    1: 8,   // H vs O
    3: 9,   // Li vs F
    6: 14,  // C vs Si
    11: 17, // Na vs Cl
    17: 11, // Cl vs Na
    26: 29, // Fe vs Cu
    74: 79, // W vs Au
    79: 47, // Au vs Ag
  };
  const partnerZ =
    curatedPartners[elementA.atomicNumber] ??
    (elementA.atomicNumber < 118 ? elementA.atomicNumber + 1 : 1);
  return ELEMENTS_BY_ID[partnerZ] ?? ELEMENTS_LIST[1];
}

// ============================================================================
// 4. ATOMIC EMISSION & ABSORPTION SPECTRUM ("SPEKTRUM ATOM") DATASET & PHYSICS
// ============================================================================

export const SPECTRUM_MIN_NM = 380;
export const SPECTRUM_MAX_NM = 750;

const SPEED_OF_LIGHT_M_S = 2.99792458e8;
const PLANCK_J_S = 6.62607015e-34;
const JOULES_PER_EV = 1.602176634e-19;

export interface BohrTransitionMeta {
  fromN: number;
  toN: number;
  seriesLabel: string;
  energyFromEv: number;
  energyToEv: number;
}

export interface SpectralLineEntry {
  wavelengthNm: number;
  /** Relative optical line strength from 0.25 (subtle) to 1.0 (strongest resonance line) */
  intensity: number;
  /** Optional classical spectroscopic notation (e.g., Hα, D₂, Hg e-line) */
  label?: string;
  /** Optional Bohr shell transition metadata (populated for Hydrogen Balmer series) */
  bohrTransition?: BohrTransitionMeta;
}

export interface AtomicSpectrumProfile {
  atomicNumber: number;
  symbol: string;
  nameId: string;
  nameEn: string;
  hasSpectralData: boolean;
  lines: SpectralLineEntry[];
  /** Dominant visual optical summary */
  signatureSummaryId: string;
  /** Concise scientific context & real-world spectroscopic application */
  scientificNoteId: string;
}

export interface PhotonMetrics {
  wavelengthNm: number;
  frequencyHz: number;
  frequencyThz: number;
  frequencyMantissa14: number;
  energyEv: number;
  energyJoules: number;
  colorHex: string;
  colorBandId: string;
}

export function spectrumWavelengthToPercent(wavelengthNm: number): number {
  const clamped = Math.max(SPECTRUM_MIN_NM, Math.min(SPECTRUM_MAX_NM, wavelengthNm));
  return ((clamped - SPECTRUM_MIN_NM) / (SPECTRUM_MAX_NM - SPECTRUM_MIN_NM)) * 100;
}

/**
 * Physically calibrated piecewise visible-spectrum wavelength (380-750 nm) to sRGB hex
 * (Bruton/CIE-inspired smooth chromatic response with perceptual intensity roll-off at UV/IR edges).
 */
export function wavelengthToRgbHex(wavelengthNm: number): string {
  const wl = Math.max(SPECTRUM_MIN_NM, Math.min(SPECTRUM_MAX_NM, wavelengthNm));
  let r = 0;
  let g = 0;
  let b = 0;

  if (wl >= 380 && wl < 440) {
    r = -(wl - 440) / (440 - 380);
    g = 0;
    b = 1;
  } else if (wl >= 440 && wl < 490) {
    r = 0;
    g = (wl - 440) / (490 - 440);
    b = 1;
  } else if (wl >= 490 && wl < 510) {
    r = 0;
    g = 1;
    b = -(wl - 510) / (510 - 490);
  } else if (wl >= 510 && wl < 580) {
    r = (wl - 510) / (580 - 510);
    g = 1;
    b = 0;
  } else if (wl >= 580 && wl < 645) {
    r = 1;
    g = -(wl - 645) / (645 - 580);
    b = 0;
  } else {
    r = 1;
    g = 0;
    b = 0;
  }

  // Gentle perceptual factor near violet (380-420 nm) and deep red (700-750 nm) boundaries
  let factor = 1.0;
  if (wl >= 380 && wl < 420) {
    factor = 0.45 + (0.55 * (wl - 380)) / (420 - 380);
  } else if (wl > 700 && wl <= 750) {
    factor = 0.45 + (0.55 * (750 - wl)) / (750 - 700);
  }

  const gamma = 0.8;
  const toByte = (c: number) =>
    c <= 0 ? 0 : Math.min(255, Math.max(0, Math.round(255 * Math.pow(c * factor, gamma))));

  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(toByte(r))}${hex(toByte(g))}${hex(toByte(b))}`;
}

export function wavelengthToColorBandId(wavelengthNm: number): string {
  if (wavelengthNm < 425) return 'Ungu (Violet)';
  if (wavelengthNm < 455) return 'Biru-Nila';
  if (wavelengthNm < 485) return 'Biru';
  if (wavelengthNm < 505) return 'Sian (Biru-Hijau)';
  if (wavelengthNm < 560) return 'Hijau';
  if (wavelengthNm < 582) return 'Kuning-Hijau';
  if (wavelengthNm < 602) return 'Kuning';
  if (wavelengthNm < 630) return 'Oranye';
  return 'Merah';
}

export function computePhotonMetrics(wavelengthNm: number): PhotonMetrics {
  const safeNm = Math.max(1, wavelengthNm);
  const lambdaMeters = safeNm * 1e-9;
  const frequencyHz = SPEED_OF_LIGHT_M_S / lambdaMeters;
  const frequencyThz = frequencyHz / 1e12;
  const frequencyMantissa14 = frequencyHz / 1e14;
  const energyJoules = PLANCK_J_S * frequencyHz;
  const energyEv = energyJoules / JOULES_PER_EV;

  return {
    wavelengthNm: safeNm,
    frequencyHz,
    frequencyThz,
    frequencyMantissa14,
    energyEv,
    energyJoules,
    colorHex: wavelengthToRgbHex(safeNm),
    colorBandId: wavelengthToColorBandId(safeNm),
  };
}

export const ATOMIC_SPECTRUM_PROFILES: AtomicSpectrumProfile[] = [
  {
    atomicNumber: 1,
    symbol: 'H',
    nameId: 'Hidrogen',
    nameEn: 'Hydrogen',
    hasSpectralData: true,
    lines: [
      {
        wavelengthNm: 410.2,
        intensity: 0.56,
        label: 'Hδ (6 → 2)',
        bohrTransition: {
          fromN: 6,
          toN: 2,
          seriesLabel: 'Hδ · Balmer',
          energyFromEv: -0.38,
          energyToEv: -3.4,
        },
      },
      {
        wavelengthNm: 434.0,
        intensity: 0.72,
        label: 'Hγ (5 → 2)',
        bohrTransition: {
          fromN: 5,
          toN: 2,
          seriesLabel: 'Hγ · Balmer',
          energyFromEv: -0.54,
          energyToEv: -3.4,
        },
      },
      {
        wavelengthNm: 486.1,
        intensity: 0.88,
        label: 'Hβ (4 → 2)',
        bohrTransition: {
          fromN: 4,
          toN: 2,
          seriesLabel: 'Hβ · Balmer',
          energyFromEv: -0.85,
          energyToEv: -3.4,
        },
      },
      {
        wavelengthNm: 656.3,
        intensity: 1.0,
        label: 'Hα (3 → 2)',
        bohrTransition: {
          fromN: 3,
          toN: 2,
          seriesLabel: 'Hα · Balmer',
          energyFromEv: -1.51,
          energyToEv: -3.4,
        },
      },
    ],
    signatureSummaryId: '4 Garis Deret Balmer (Ungu, Biru, Sian, Merah Hα)',
    scientificNoteId:
      'Empat garis tampak Hidrogen berasal dari transisi elektron menuju kulit n = 2 (Deret Balmer). Garis merah Hα (656,3 nm) menjadi penanda utama nebula emisi dan kromosfer matahari.',
  },
  {
    atomicNumber: 2,
    symbol: 'He',
    nameId: 'Helium',
    nameEn: 'Helium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 447.1, intensity: 0.82, label: 'Biru-Nila' },
      { wavelengthNm: 471.3, intensity: 0.48, label: 'Biru' },
      { wavelengthNm: 492.2, intensity: 0.54, label: 'Sian' },
      { wavelengthNm: 501.6, intensity: 0.86, label: 'Hijau-Sian' },
      { wavelengthNm: 587.6, intensity: 1.0, label: 'Garis D₃ (Kuning)' },
      { wavelengthNm: 667.8, intensity: 0.9, label: 'Merah Terang' },
      { wavelengthNm: 706.5, intensity: 0.72, label: 'Merah Tua' },
    ],
    signatureSummaryId: 'Garis Kuning D₃ (587,6 nm), Hijau-Sian & Merah',
    scientificNoteId:
      'Helium pertama kali ditemukan di korona Matahari tahun 1868 melalui garis emisi kuning D₃ (587,6 nm) sebelum berhasil diisolasi di Bumi.',
  },
  {
    atomicNumber: 3,
    symbol: 'Li',
    nameId: 'Litium',
    nameEn: 'Lithium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 413.3, intensity: 0.4, label: 'Ungu' },
      { wavelengthNm: 460.3, intensity: 0.72, label: 'Biru (4d → 2p)' },
      { wavelengthNm: 497.2, intensity: 0.46, label: 'Sian' },
      { wavelengthNm: 610.4, intensity: 0.84, label: 'Oranye (3d → 2p)' },
      { wavelengthNm: 670.8, intensity: 1.0, label: 'Merah Karmin (2p → 2s)' },
    ],
    signatureSummaryId: 'Dominan Merah Karmin (670,8 nm) & Oranye (610,4 nm)',
    scientificNoteId:
      'Transisi resonansi 2p → 2s pada 670,8 nm sangat kuat sehingga langsung mewarnai nyala Bunsen menjadi merah karmin dan digunakan untuk melacak kelimpahan Litium pada bintang muda.',
  },
  {
    atomicNumber: 6,
    symbol: 'C',
    nameId: 'Karbon',
    nameEn: 'Carbon',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 426.7, intensity: 0.88, label: 'C II Biru-Nila' },
      { wavelengthNm: 477.2, intensity: 0.56, label: 'Biru' },
      { wavelengthNm: 493.2, intensity: 0.6, label: 'Sian' },
      { wavelengthNm: 505.2, intensity: 0.68, label: 'Hijau-Sian' },
      { wavelengthNm: 538.0, intensity: 0.64, label: 'Hijau' },
      { wavelengthNm: 601.3, intensity: 0.58, label: 'Oranye' },
      { wavelengthNm: 658.8, intensity: 1.0, label: 'C II Merah Terang' },
      { wavelengthNm: 711.5, intensity: 0.72, label: 'Merah Dalam' },
    ],
    signatureSummaryId: 'Garis Biru-Nila (426,7 nm), Hijau (505–538 nm) & Merah (658,8 nm)',
    scientificNoteId:
      'Spektrum Karbon (C I & C II) dalam busur plasma dan atmosfer bintang memperlihatkan garis biru-nila 426,7 nm dan merah 658,8 nm yang penting dalam astrofisika bintang kaya karbon.',
  },
  {
    atomicNumber: 7,
    symbol: 'N',
    nameId: 'Nitrogen',
    nameEn: 'Nitrogen',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 410.0, intensity: 0.62, label: 'Ungu' },
      { wavelengthNm: 425.3, intensity: 0.68, label: 'Biru-Nila' },
      { wavelengthNm: 500.5, intensity: 0.94, label: 'N II Sian-Hijau' },
      { wavelengthNm: 567.9, intensity: 0.86, label: 'N II Kuning-Hijau' },
      { wavelengthNm: 594.2, intensity: 0.66, label: 'Kuning-Oranye' },
      { wavelengthNm: 648.2, intensity: 0.78, label: 'Merah-Oranye' },
      { wavelengthNm: 661.1, intensity: 0.72, label: 'Merah' },
      { wavelengthNm: 746.8, intensity: 1.0, label: 'N I Merah Dalam' },
    ],
    signatureSummaryId: 'Sian-Hijau (500,5 nm), Kuning-Hijau (567,9 nm) & Merah Dalam (746,8 nm)',
    scientificNoteId:
      'Eksitasi Nitrogen di termosfer Bumi oleh angin matahari menghasilkan pendar biru-ungu dan merah pada aurora borealis maupun lucutan petir.',
  },
  {
    atomicNumber: 8,
    symbol: 'O',
    nameId: 'Oksigen',
    nameEn: 'Oxygen',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 436.8, intensity: 0.78, label: 'Biru-Nila' },
      { wavelengthNm: 533.0, intensity: 0.62, label: 'Hijau' },
      { wavelengthNm: 557.7, intensity: 1.0, label: 'Garis Aurora Hijau ([O I])' },
      { wavelengthNm: 615.8, intensity: 0.84, label: 'Oranye-Merah' },
      { wavelengthNm: 630.0, intensity: 0.92, label: 'Garis Aurora Merah ([O I])' },
      { wavelengthNm: 636.4, intensity: 0.66, label: 'Merah' },
      { wavelengthNm: 645.6, intensity: 0.74, label: 'Merah' },
    ],
    signatureSummaryId: 'Garis Aurora Hijau (557,7 nm) & Merah (630,0 nm) + Oranye (615,8 nm)',
    scientificNoteId:
      'Oksigen atomik di atmosfer atas bertanggung jawab atas warna ikonik aurora: hijau terang pada 557,7 nm (ketinggian ~100 km) dan merah tua pada 630,0 nm (>200 km).',
  },
  {
    atomicNumber: 10,
    symbol: 'Ne',
    nameId: 'Neon',
    nameEn: 'Neon',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 540.1, intensity: 0.54, label: 'Hijau' },
      { wavelengthNm: 585.2, intensity: 0.94, label: 'Kuning Terang' },
      { wavelengthNm: 588.2, intensity: 0.62 },
      { wavelengthNm: 603.0, intensity: 0.64 },
      { wavelengthNm: 607.4, intensity: 0.72 },
      { wavelengthNm: 609.6, intensity: 0.8 },
      { wavelengthNm: 614.3, intensity: 0.9, label: 'Oranye-Merah' },
      { wavelengthNm: 621.7, intensity: 0.7 },
      { wavelengthNm: 626.6, intensity: 0.84 },
      { wavelengthNm: 633.4, intensity: 0.88, label: 'Merah (Dekat He-Ne)' },
      { wavelengthNm: 640.2, intensity: 1.0, label: 'Merah Dominan' },
      { wavelengthNm: 650.7, intensity: 0.86 },
      { wavelengthNm: 659.9, intensity: 0.7 },
      { wavelengthNm: 667.8, intensity: 0.74 },
      { wavelengthNm: 692.9, intensity: 0.78 },
      { wavelengthNm: 703.2, intensity: 0.72 },
    ],
    signatureSummaryId: 'Gugus Padat Garis Oranye–Merah (585–703 nm)',
    scientificNoteId:
      'Puluhan transisi 3p → 3s yang rapat di wilayah kuning hingga merah membuat tabung lucutan gas Neon memancarkan cahaya merah-oranye ikonik tanpa membutuhkan lapisan fosfor.',
  },
  {
    atomicNumber: 11,
    symbol: 'Na',
    nameId: 'Natrium',
    nameEn: 'Sodium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 498.3, intensity: 0.36, label: 'Sian Lemah' },
      { wavelengthNm: 568.8, intensity: 0.54, label: 'Kuning-Hijau' },
      { wavelengthNm: 589.0, intensity: 1.0, label: 'Doublet D₂ (3p₃/₂ → 3s)' },
      { wavelengthNm: 589.6, intensity: 0.94, label: 'Doublet D₁ (3p₁/₂ → 3s)' },
      { wavelengthNm: 616.1, intensity: 0.42, label: 'Oranye' },
    ],
    signatureSummaryId: 'Garis Kembar Kuning Emas D₁ & D₂ (589,0 & 589,6 nm)',
    scientificNoteId:
      'Pemisahan struktur halus spin-orbit pada orbital 3p Natrium menghasilkan doublet kuning sangat terang di 589,0 nm dan 589,6 nm—dasar lampu jalan uap natrium serta garis gelap Fraunhofer D pada spektrum Matahari.',
  },
  {
    atomicNumber: 12,
    symbol: 'Mg',
    nameId: 'Magnesium',
    nameEn: 'Magnesium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 383.8, intensity: 0.84, label: 'Ungu Dalam' },
      { wavelengthNm: 448.1, intensity: 0.72, label: 'Mg II Biru-Nila' },
      { wavelengthNm: 516.7, intensity: 0.86, label: 'Triplet Fraunhofer b₄' },
      { wavelengthNm: 517.3, intensity: 0.92, label: 'Triplet Fraunhofer b₂' },
      { wavelengthNm: 518.4, intensity: 1.0, label: 'Triplet Fraunhofer b₁ (Hijau)' },
      { wavelengthNm: 552.8, intensity: 0.64, label: 'Hijau-Kuning' },
    ],
    signatureSummaryId: 'Triplet Hijau Fraunhofer b (516,7 · 517,3 · 518,4 nm)',
    scientificNoteId:
      'Trio garis hijau Magnesium yang sangat rapat di 516,7–518,4 nm dikenal sebagai triplet Fraunhofer b dan menjadi penanda penting untuk mengukur gravitasi permukaan bintang.',
  },
  {
    atomicNumber: 13,
    symbol: 'Al',
    nameId: 'Aluminium',
    nameEn: 'Aluminium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 394.4, intensity: 0.92, label: 'Resonansi Ungu 1' },
      { wavelengthNm: 396.2, intensity: 1.0, label: 'Resonansi Ungu 2' },
      { wavelengthNm: 466.3, intensity: 0.56, label: 'Al II Biru' },
      { wavelengthNm: 559.3, intensity: 0.64, label: 'Hijau-Kuning' },
      { wavelengthNm: 624.3, intensity: 0.72, label: 'Oranye-Merah' },
      { wavelengthNm: 669.6, intensity: 0.6, label: 'Merah' },
    ],
    signatureSummaryId: 'Doublet Resonansi Ungu Tajam (394,4 & 396,2 nm)',
    scientificNoteId:
      'Dua garis resonansi kuat Aluminium (4s → 3p) terletak tepat di batas ungu tampak (394,4 dan 396,2 nm) sehingga sering dianalisis menggunakan spektrometri plasma ICP-OES.',
  },
  {
    atomicNumber: 18,
    symbol: 'Ar',
    nameId: 'Argon',
    nameEn: 'Argon',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 415.9, intensity: 0.84, label: 'Ungu-Nila' },
      { wavelengthNm: 420.1, intensity: 0.9, label: 'Nila Terang' },
      { wavelengthNm: 425.9, intensity: 0.68 },
      { wavelengthNm: 430.0, intensity: 0.62 },
      { wavelengthNm: 451.1, intensity: 0.72, label: 'Biru' },
      { wavelengthNm: 470.2, intensity: 0.5 },
      { wavelengthNm: 518.8, intensity: 0.46, label: 'Hijau' },
      { wavelengthNm: 549.6, intensity: 0.54 },
      { wavelengthNm: 603.2, intensity: 0.66, label: 'Oranye' },
      { wavelengthNm: 641.6, intensity: 0.58 },
      { wavelengthNm: 696.5, intensity: 1.0, label: 'Merah Dominan' },
      { wavelengthNm: 706.7, intensity: 0.86 },
      { wavelengthNm: 738.4, intensity: 0.82 },
    ],
    signatureSummaryId: 'Gugus Biru-Ungu (415–451 nm) & Merah Dalam (696–738 nm)',
    scientificNoteId:
      'Plasma Argon memancarkan pendar lavender-biru khas akibat kombinasi garis kuat biru-ungu dan merah dalam; banyak dimanfaatkan pada spektrometri ICP-OES dan laser ion Argon.',
  },
  {
    atomicNumber: 19,
    symbol: 'K',
    nameId: 'Kalium',
    nameEn: 'Potassium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 404.4, intensity: 1.0, label: 'Resonansi Ungu (5p → 4s)' },
      { wavelengthNm: 404.7, intensity: 0.84, label: 'Doublet Ungu' },
      { wavelengthNm: 535.9, intensity: 0.44, label: 'Hijau Lemah' },
      { wavelengthNm: 580.2, intensity: 0.6, label: 'Kuning' },
      { wavelengthNm: 583.2, intensity: 0.54 },
      { wavelengthNm: 691.1, intensity: 0.74, label: 'Merah Dalam' },
      { wavelengthNm: 693.9, intensity: 0.84, label: 'Merah Dalam' },
    ],
    signatureSummaryId: 'Doublet Ungu Pucat (404,4 nm) & Merah Dalam (691–694 nm)',
    scientificNoteId:
      'Karena garis resonansi utama Kalium (766,5 nm) berada di tepi inframerah-dekat, warna nyala lilac yang tampak mata manusia didominasi doublet ungu 404,4 / 404,7 nm serta merah dalam.',
  },
  {
    atomicNumber: 20,
    symbol: 'Ca',
    nameId: 'Kalsium',
    nameEn: 'Calcium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 393.4, intensity: 0.92, label: 'Ca II K (Ungu Dalam)' },
      { wavelengthNm: 396.8, intensity: 0.86, label: 'Ca II H (Ungu Dalam)' },
      { wavelengthNm: 422.7, intensity: 1.0, label: 'Resonansi Biru-Nila' },
      { wavelengthNm: 445.5, intensity: 0.68, label: 'Biru' },
      { wavelengthNm: 527.0, intensity: 0.58, label: 'Hijau' },
      { wavelengthNm: 558.9, intensity: 0.64, label: 'Kuning-Hijau' },
      { wavelengthNm: 612.2, intensity: 0.74 },
      { wavelengthNm: 616.2, intensity: 0.84, label: 'Oranye-Merah' },
      { wavelengthNm: 643.9, intensity: 0.88, label: 'Merah Bata' },
      { wavelengthNm: 649.4, intensity: 0.7 },
    ],
    signatureSummaryId: 'Garis Fraunhofer H & K (393–397 nm), Biru (422,7) & Merah Bata',
    scientificNoteId:
      'Garis absorpsi Ca II H & K (396,8 nm dan 393,4 nm) merupakan garis terkuat pada spektrum bintang mirip Matahari, sedangkan emisi oranye-merah (616–644 nm) memberi warna nyala merah bata.',
  },
  {
    atomicNumber: 26,
    symbol: 'Fe',
    nameId: 'Besi',
    nameEn: 'Iron',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 404.6, intensity: 0.9, label: 'Fe I Ungu' },
      { wavelengthNm: 427.2, intensity: 0.78, label: 'Fe I Biru-Nila' },
      { wavelengthNm: 430.8, intensity: 0.96, label: 'Garis Fraunhofer G' },
      { wavelengthNm: 438.4, intensity: 1.0, label: 'Fe I Biru Dominan' },
      { wavelengthNm: 495.8, intensity: 0.74, label: 'Sian' },
      { wavelengthNm: 516.9, intensity: 0.8, label: 'Hijau' },
      { wavelengthNm: 527.0, intensity: 0.92, label: 'Garis Fraunhofer E₂' },
      { wavelengthNm: 532.8, intensity: 0.84, label: 'Hijau Terang' },
      { wavelengthNm: 561.6, intensity: 0.62, label: 'Kuning-Hijau' },
      { wavelengthNm: 619.2, intensity: 0.56, label: 'Oranye' },
      { wavelengthNm: 649.5, intensity: 0.68, label: 'Merah' },
    ],
    signatureSummaryId: 'Spektrum Padat Subkulit 3d: Fraunhofer G (430,8) & E₂ (527,0 nm)',
    scientificNoteId:
      'Konfigurasi 3d⁶ yang kompleks menghasilkan ribuan garis halus; garis kuat Besi di biru (430,8 & 438,4 nm) dan hijau (527,0 nm) menjadi tolok ukur metalisitas bintang ([Fe/H]).',
  },
  {
    atomicNumber: 29,
    symbol: 'Cu',
    nameId: 'Tembaga',
    nameEn: 'Copper',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 402.3, intensity: 0.54, label: 'Ungu' },
      { wavelengthNm: 406.3, intensity: 0.68, label: 'Ungu-Biru' },
      { wavelengthNm: 465.1, intensity: 0.6, label: 'Biru' },
      { wavelengthNm: 510.6, intensity: 1.0, label: 'Hijau Zamrud (Laser Cu)' },
      { wavelengthNm: 515.3, intensity: 0.84, label: 'Hijau' },
      { wavelengthNm: 521.8, intensity: 0.94, label: 'Hijau Terang' },
      { wavelengthNm: 570.0, intensity: 0.7, label: 'Kuning-Hijau' },
      { wavelengthNm: 578.2, intensity: 0.78, label: 'Kuning (Laser Cu)' },
    ],
    signatureSummaryId: 'Trio Hijau Zamrud (510,6 · 515,3 · 521,8 nm) & Kuning (578,2 nm)',
    scientificNoteId:
      'Garis hijau kuat pada 510,6 nm dan 521,8 nm memberi Tembaga kilau hijau-kebiruan khas dalam uji nyala dan dimanfaatkan dalam laser uap tembaga (510,6 nm & 578,2 nm).',
  },
  {
    atomicNumber: 36,
    symbol: 'Kr',
    nameId: 'Kripton',
    nameEn: 'Krypton',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 427.4, intensity: 0.84, label: 'Biru-Nila' },
      { wavelengthNm: 431.9, intensity: 0.82, label: 'Biru-Nila' },
      { wavelengthNm: 450.2, intensity: 0.72, label: 'Biru' },
      { wavelengthNm: 557.0, intensity: 0.96, label: 'Hijau Terang' },
      { wavelengthNm: 587.1, intensity: 0.94, label: 'Kuning Cerah' },
      { wavelengthNm: 605.8, intensity: 1.0, label: 'Oranye Standar Meter (⁸⁶Kr)' },
      { wavelengthNm: 645.6, intensity: 0.76, label: 'Merah' },
    ],
    signatureSummaryId: 'Garis Oranye 605,8 nm (Standar Meter 1960–1983), Hijau & Kuning',
    scientificNoteId:
      'Dari tahun 1960 hingga 1983, definisi internasional 1 meter ditetapkan tepat sebesar 1.650.763,73 panjang gelombang garis oranye Kripton-86 (605,8 nm).',
  },
  {
    atomicNumber: 38,
    symbol: 'Sr',
    nameId: 'Stronsium',
    nameEn: 'Strontium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 407.8, intensity: 0.92, label: 'Sr II Ungu' },
      { wavelengthNm: 421.6, intensity: 0.88, label: 'Sr II Ungu-Biru' },
      { wavelengthNm: 460.7, intensity: 1.0, label: 'Resonansi Biru (Sr I)' },
      { wavelengthNm: 496.2, intensity: 0.62, label: 'Sian' },
      { wavelengthNm: 640.8, intensity: 0.84, label: 'Merah-Oranye' },
      { wavelengthNm: 650.4, intensity: 0.94, label: 'Merah Crimson' },
      { wavelengthNm: 687.8, intensity: 0.82, label: 'Merah Tua' },
    ],
    signatureSummaryId: 'Resonansi Biru (460,7 nm) & Gugus Merah Crimson (640–688 nm)',
    scientificNoteId:
      'Garis optik Stronsium (terutama transisi jam atom 698 nm dan garis resonansi 460,7 nm) dipakai dalam jam kisi optik paling presisi di dunia sekaligus pewarna merah kembang api.',
  },
  {
    atomicNumber: 47,
    symbol: 'Ag',
    nameId: 'Perak',
    nameEn: 'Silver',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 405.5, intensity: 0.66, label: 'Ungu' },
      { wavelengthNm: 421.1, intensity: 0.72, label: 'Ungu-Biru' },
      { wavelengthNm: 466.8, intensity: 0.58, label: 'Biru' },
      { wavelengthNm: 520.9, intensity: 0.94, label: 'Hijau Cerah (5d → 5p)' },
      { wavelengthNm: 546.5, intensity: 1.0, label: 'Hijau Dominan (5d → 5p)' },
      { wavelengthNm: 547.2, intensity: 0.74, label: 'Hijau' },
    ],
    signatureSummaryId: 'Pasangan Garis Hijau Tajam (520,9 & 546,5 nm)',
    scientificNoteId:
      'Garis resonansi utama Perak berada di UV (328 & 338 nm), sementara pada spektrum tampak Perak menampilkan sepasang garis hijau tajam di 520,9 nm dan 546,5 nm.',
  },
  {
    atomicNumber: 54,
    symbol: 'Xe',
    nameId: 'Xenon',
    nameEn: 'Xenon',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 450.1, intensity: 0.86, label: 'Biru Terang' },
      { wavelengthNm: 462.4, intensity: 0.9, label: 'Biru' },
      { wavelengthNm: 467.1, intensity: 1.0, label: 'Biru Dominan' },
      { wavelengthNm: 473.4, intensity: 0.8, label: 'Biru' },
      { wavelengthNm: 480.7, intensity: 0.76, label: 'Biru-Sian' },
      { wavelengthNm: 492.3, intensity: 0.7, label: 'Sian' },
      { wavelengthNm: 529.2, intensity: 0.68, label: 'Hijau' },
      { wavelengthNm: 618.2, intensity: 0.62, label: 'Oranye' },
      { wavelengthNm: 687.2, intensity: 0.74, label: 'Merah' },
    ],
    signatureSummaryId: 'Gugus Kuat Biru-Sian (450–492 nm) & Kilat Putih-Biru',
    scientificNoteId:
      'Banyaknya garis biru rapat (450–480 nm) dipadu emisi kontinu pada tekanan tinggi menjadikan Xenon pilihan utama lampu kilat kamera, proyektor bioskop, dan pendorong ion antariksa.',
  },
  {
    atomicNumber: 56,
    symbol: 'Ba',
    nameId: 'Barium',
    nameEn: 'Barium',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 455.4, intensity: 0.96, label: 'Ba II Biru Resonansi' },
      { wavelengthNm: 493.4, intensity: 0.9, label: 'Ba II Sian' },
      { wavelengthNm: 553.5, intensity: 1.0, label: 'Ba I Hijau-Kuning Dominan' },
      { wavelengthNm: 585.4, intensity: 0.72, label: 'Kuning' },
      { wavelengthNm: 614.2, intensity: 0.86, label: 'Oranye-Merah' },
      { wavelengthNm: 649.7, intensity: 0.82, label: 'Merah' },
    ],
    signatureSummaryId: 'Hijau Dominan (553,5 nm), Biru Ba II (455,4 nm) & Oranye-Merah',
    scientificNoteId:
      'Garis hijau kuat Ba I di 553,5 nm berpadu dengan emisi spesies BaCl memberi nyala hijau apel khas, sementara garis Ba II (455,4 & 493,4 nm) dipakai melacak sintesis unsur berat (proses-s) di bintang.',
  },
  {
    atomicNumber: 79,
    symbol: 'Au',
    nameId: 'Emas',
    nameEn: 'Gold',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 406.5, intensity: 0.72, label: 'Ungu' },
      { wavelengthNm: 448.8, intensity: 0.62, label: 'Biru' },
      { wavelengthNm: 479.3, intensity: 0.84, label: 'Biru-Sian' },
      { wavelengthNm: 523.0, intensity: 0.7, label: 'Hijau' },
      { wavelengthNm: 583.7, intensity: 0.9, label: 'Kuning Emas' },
      { wavelengthNm: 627.8, intensity: 1.0, label: 'Oranye-Merah (Laser Au)' },
    ],
    signatureSummaryId: 'Kuning (583,7 nm) & Oranye-Merah Kuat (627,8 nm)',
    scientificNoteId:
      'Efek relativistik pada elektron 6s Emas menggeser tingkat energinya sehingga transisi tampak dominan muncul di kuning (583,7 nm) dan merah-oranye 627,8 nm (digunakan pada laser uap emas medis).',
  },
  {
    atomicNumber: 80,
    symbol: 'Hg',
    nameId: 'Raksa (Merkuri)',
    nameEn: 'Mercury',
    hasSpectralData: true,
    lines: [
      { wavelengthNm: 404.7, intensity: 0.8, label: 'Garis h (Ungu)' },
      { wavelengthNm: 407.8, intensity: 0.44, label: 'Ungu Lemah' },
      { wavelengthNm: 435.8, intensity: 0.94, label: 'Garis g (Biru-Ungu)' },
      { wavelengthNm: 491.6, intensity: 0.38, label: 'Sian' },
      { wavelengthNm: 546.1, intensity: 1.0, label: 'Garis e (Hijau Terang)' },
      { wavelengthNm: 577.0, intensity: 0.88, label: 'Doublet Kuning 1' },
      { wavelengthNm: 579.1, intensity: 0.86, label: 'Doublet Kuning 2' },
    ],
    signatureSummaryId: 'Standar Kalibrasi: Ungu (404,7), Biru (435,8), Hijau (546,1) & Kuning',
    scientificNoteId:
      'Garis emisi Raksa yang sangat tajam dan stabil—terutama hijau 546,1 nm dan biru 435,8 nm—menjadi standar kalibrasi spektrometer optik di laboratorium fisika dan kimia.',
  },
];

const SPECTRUM_PROFILE_BY_Z: Record<number, AtomicSpectrumProfile> = Object.fromEntries(
  ATOMIC_SPECTRUM_PROFILES.map((p) => [p.atomicNumber, p])
);

export function hasAtomicSpectrumData(atomicNumber: number): boolean {
  return Boolean(SPECTRUM_PROFILE_BY_Z[atomicNumber]);
}

export function getAtomicSpectrumProfile(element: ChemicalElement): AtomicSpectrumProfile {
  const existing = SPECTRUM_PROFILE_BY_Z[element.atomicNumber];
  if (existing) return existing;
  return {
    atomicNumber: element.atomicNumber,
    symbol: element.symbol,
    nameId: element.nameId,
    nameEn: element.nameEn,
    hasSpectralData: false,
    lines: [],
    signatureSummaryId: 'Data garis spektral tampak belum tersimpan di katalog ringkas',
    scientificNoteId: `Spektrum garis tampak ${element.nameId} (${element.symbol}, Z=${element.atomicNumber}) belum dimuat dalam 22 referensi spektroskopi terverifikasi. Pilih salah satu unsur referensi di atas (seperti Hidrogen, Helium, Natrium, Besi, atau Raksa) untuk mengamati sidik jari spektrum emisi dan absorpsinya.`,
  };
}

// ============================================================================
// 5. MOLAR MASS (Mr), PERCENT COMPOSITION & STOICHIOMETRY CONVERTER ENGINE
// ============================================================================

export const AVOGADRO_NUMBER = 6.022e23;

export interface MolarMassPreset {
  formula: string;
  labelId: string;
}

export const MOLAR_MASS_PRESETS: MolarMassPreset[] = [
  { formula: 'H2O', labelId: 'Air' },
  { formula: 'CO2', labelId: 'Karbon Dioksida' },
  { formula: 'H2SO4', labelId: 'Asam Sulfat' },
  { formula: 'C6H12O6', labelId: 'Glukosa' },
  { formula: 'Ca(OH)2', labelId: 'Kalsium Hidroksida' },
  { formula: 'Al2(SO4)3', labelId: 'Aluminium Sulfat' },
  { formula: 'NaCl', labelId: 'Natrium Klorida' },
  { formula: 'CuSO4·5H2O', labelId: 'Tembaga(II) Sulfat Pentahidrat' },
];

const ELEMENTS_BY_SYMBOL: Record<string, ChemicalElement> = Object.fromEntries(
  ELEMENTS_LIST.map((el) => [el.symbol, el])
);

const COMPOSITION_SWATCH_PALETTE = [
  '#38BDF8', // Sky Blue
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#A78BFA', // Violet
  '#F43F5E', // Rose
  '#2DD4BF', // Teal
  '#FB923C', // Orange
  '#60A5FA', // Cobalt
];

export function normalizeChemicalFormula(raw: string): string {
  const subscriptMap: Record<string, string> = {
    '₀': '0',
    '₁': '1',
    '₂': '2',
    '₃': '3',
    '₄': '4',
    '₅': '5',
    '₆': '6',
    '₇': '7',
    '₈': '8',
    '₉': '9',
  };
  return raw
    .trim()
    .replace(/[₀-₉]/g, (ch) => subscriptMap[ch] ?? ch)
    .replace(/\s+/g, '');
}

export interface FormulaParseSuccess {
  ok: true;
  normalizedFormula: string;
  atomCounts: Array<{ symbol: string; count: number }>;
}

export interface FormulaParseFailure {
  ok: false;
  error: string;
}

export type FormulaParseResult = FormulaParseSuccess | FormulaParseFailure;

/**
 * Recursive-descent chemical formula parser supporting:
 * - Standard symbols (1 or 2 letters: H, Cl, Fe, Og, etc.)
 * - Multi-digit subscripts (H2O, C6H12O6)
 * - Nested parentheses/brackets (Ca(OH)2, Al2(SO4)3, Fe4[Fe(CN)6]3)
 * - Hydrate dot segments (CuSO4·5H2O or CuSO4.5H2O)
 */
export function parseChemicalFormula(rawInput: string): FormulaParseResult {
  const normalized = normalizeChemicalFormula(rawInput);
  if (!normalized) {
    return { ok: false, error: 'Masukkan rumus kimia, misalnya H2O, H2SO4, atau Al2(SO4)3.' };
  }

  const orderedSymbols: string[] = [];
  const countsMap = new Map<string, number>();

  const addSymbolCount = (symbol: string, qty: number) => {
    if (!countsMap.has(symbol)) {
      orderedSymbols.push(symbol);
    }
    countsMap.set(symbol, (countsMap.get(symbol) ?? 0) + qty);
  };

  // Split hydrate segments on middle dot '·', bullet '•', or period '.'
  const segments = normalized.split(/[·•.]/);

  for (const segment of segments) {
    if (!segment) {
      return { ok: false, error: 'Tanda titik hidrat (·) tidak boleh kosong di awal atau akhir rumus.' };
    }

    let pos = 0;
    const len = segment.length;

    const readNumber = (): number | null => {
      const start = pos;
      while (pos < len && segment[pos] >= '0' && segment[pos] <= '9') {
        pos++;
      }
      if (pos === start) return null;
      const num = parseInt(segment.slice(start, pos), 10);
      return Number.isFinite(num) ? num : null;
    };

    // Optional leading stoichiometric multiplier for hydrate segments (e.g. 5H2O)
    const leadingMultiplier = readNumber() ?? 1;
    if (leadingMultiplier <= 0) {
      return { ok: false, error: 'Koefisien depan rumus harus lebih besar dari 0.' };
    }
    if (pos >= len) {
      return { ok: false, error: `Segmen "${segment}" tidak mengandung lambang unsur.` };
    }

    const parseGroup = (expectedClose: string | null): Map<string, number> | string => {
      const localMap = new Map<string, number>();
      let parsedAny = false;

      while (pos < len) {
        const ch = segment[pos];

        if (ch === ')' || ch === ']') {
          if (expectedClose === ch) {
            pos++;
            if (!parsedAny) return 'Tanda kurung tidak boleh kosong.';
            return localMap;
          }
          return `Tanda kurung tutup "${ch}" tidak berpasangan.`;
        }

        if (ch === '(' || ch === '[') {
          const closeChar = ch === '(' ? ')' : ']';
          pos++;
          const nested = parseGroup(closeChar);
          if (typeof nested === 'string') return nested;
          const mult = readNumber() ?? 1;
          if (mult <= 0) return 'Indeks subskrip harus bernilai minimal 1.';
          nested.forEach((cnt, sym) => {
            localMap.set(sym, (localMap.get(sym) ?? 0) + cnt * mult);
          });
          parsedAny = true;
          continue;
        }

        if (ch >= 'A' && ch <= 'Z') {
          let sym = ch;
          pos++;
          while (pos < len && segment[pos] >= 'a' && segment[pos] <= 'z') {
            sym += segment[pos];
            pos++;
          }
          if (!ELEMENTS_BY_SYMBOL[sym]) {
            return `Lambang unsur "${sym}" tidak ditemukan di Tabel Periodik (1–118).`;
          }
          const mult = readNumber() ?? 1;
          if (mult <= 0) return `Jumlah atom untuk ${sym} harus minimal 1.`;
          localMap.set(sym, (localMap.get(sym) ?? 0) + mult);
          parsedAny = true;
          continue;
        }

        return `Karakter tidak valid "${ch}" pada rumus "${segment}". Gunakan huruf kapital untuk awal lambang unsur (mis. NaCl, Ca(OH)2).`;
      }

      if (expectedClose) {
        return `Tanda kurung belum ditutup (mengharapkan "${expectedClose}").`;
      }
      if (!parsedAny) {
        return 'Rumus kimia tidak mengandung unsur yang valid.';
      }
      return localMap;
    };

    const segResult = parseGroup(null);
    if (typeof segResult === 'string') {
      return { ok: false, error: segResult };
    }

    segResult.forEach((cnt, sym) => {
      addSymbolCount(sym, cnt * leadingMultiplier);
    });
  }

  return {
    ok: true,
    normalizedFormula: normalized,
    atomCounts: orderedSymbols.map((symbol) => ({
      symbol,
      count: countsMap.get(symbol) ?? 0,
    })),
  };
}

export interface MolarMassBreakdownRow {
  element: ChemicalElement;
  symbol: string;
  nameId: string;
  atomCount: number;
  atomicMass: number;
  subtotalMass: number;
  percentComposition: number;
  colorHex: string;
}

export interface MolarMassAnalysisSuccess {
  ok: true;
  normalizedFormula: string;
  totalMolarMass: number;
  totalAtoms: number;
  rows: MolarMassBreakdownRow[];
}

export type MolarMassAnalysisResult = MolarMassAnalysisSuccess | FormulaParseFailure;

export function computeMolarMassAnalysis(rawFormula: string): MolarMassAnalysisResult {
  const parsed = parseChemicalFormula(rawFormula);
  if (parsed.ok === false) {
    return { ok: false, error: parsed.error };
  }

  let totalMass = 0;
  let totalAtoms = 0;

  const preRows = parsed.atomCounts.map((item, idx) => {
    const element = ELEMENTS_BY_SYMBOL[item.symbol]!;
    const parsedDisplay = parseFloat(String(element.atomicMassDisplay || '').replace(/[\[\]]/g, ''));
    const atomicMass =
      typeof element.massValueForPricing === 'number' && Number.isFinite(element.massValueForPricing)
        ? element.massValueForPricing
        : Number.isFinite(parsedDisplay)
        ? parsedDisplay
        : 0;
    const subtotalMass = atomicMass * item.count;
    totalMass += subtotalMass;
    totalAtoms += item.count;
    return {
      element,
      symbol: item.symbol,
      nameId: element.nameId,
      atomCount: item.count,
      atomicMass,
      subtotalMass,
      colorHex: COMPOSITION_SWATCH_PALETTE[idx % COMPOSITION_SWATCH_PALETTE.length],
    };
  });

  const rows: MolarMassBreakdownRow[] = preRows.map((row) => ({
    ...row,
    percentComposition: totalMass > 0 ? (row.subtotalMass / totalMass) * 100 : 0,
  }));

  return {
    ok: true,
    normalizedFormula: parsed.normalizedFormula,
    totalMolarMass: totalMass,
    totalAtoms,
    rows,
  };
}

export type StoichiometryField = 'moles' | 'massGrams' | 'particlesCoeff23';

export interface StoichiometryConversion {
  moles: number;
  massGrams: number;
  particlesCoeff23: number;
  particlesTotal: number;
}

export function convertStoichiometry(
  molarMassGPerMol: number,
  sourceField: StoichiometryField,
  sourceValue: number
): StoichiometryConversion {
  const safeVal = Number.isFinite(sourceValue) && sourceValue >= 0 ? sourceValue : 0;
  const safeMr = molarMassGPerMol > 0 ? molarMassGPerMol : 1;

  let moles = 0;
  if (sourceField === 'moles') {
    moles = safeVal;
  } else if (sourceField === 'massGrams') {
    moles = safeVal / safeMr;
  } else {
    moles = (safeVal * 1e23) / AVOGADRO_NUMBER;
  }

  const massGrams = moles * safeMr;
  const particlesTotal = moles * AVOGADRO_NUMBER;
  const particlesCoeff23 = particlesTotal / 1e23;

  return {
    moles,
    massGrams,
    particlesCoeff23,
    particlesTotal,
  };
}

// ============================================================================
// 6. BLIND PERIODIC TABLE MEMORY CHALLENGE ("MODE TANTANGAN SPU") ENGINE
// ============================================================================

export type BlindChallengeScope = 'all' | 'main_group' | 'period_1_4';

export function getBlindChallengeScopeElements(scope: BlindChallengeScope): ChemicalElement[] {
  if (scope === 'main_group') {
    return ELEMENTS_LIST.filter(
      (el) =>
        !el.isLanthanide &&
        !el.isActinide &&
        el.groupNumber !== undefined &&
        (el.groupNumber === 1 ||
          el.groupNumber === 2 ||
          (el.groupNumber >= 13 && el.groupNumber <= 18))
    );
  }
  if (scope === 'period_1_4') {
    return ELEMENTS_LIST.filter((el) => el.period >= 1 && el.period <= 4);
  }
  return ELEMENTS_LIST;
}

function normalizeGuessText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function matchesElementGuess(element: ChemicalElement, rawGuess: string): boolean {
  const guess = normalizeGuessText(rawGuess);
  if (!guess) return false;

  const candidates = [
    normalizeGuessText(element.symbol),
    normalizeGuessText(element.nameId),
    normalizeGuessText(element.nameEn),
  ];

  // Also accept primary name before any parenthetical alias (e.g., "Raksa" for "Raksa (Merkuri)")
  const idParts = element.nameId.split(/[()\/]/).map(normalizeGuessText).filter(Boolean);
  const enParts = element.nameEn.split(/[()\/]/).map(normalizeGuessText).filter(Boolean);

  return [...candidates, ...idParts, ...enParts].includes(guess);
}

/**
 * Confirmed scoring policy:
 * - Correct answer earns 100 base points + 20 * currentStreak streak bonus
 * - Using Hint halves points earned for that round (50%)
 */
export function computeBlindChallengePoints(currentStreak: number, hintUsed: boolean): number {
  const rawPoints = 100 + Math.max(0, currentStreak) * 20;
  return hintUsed ? Math.round(rawPoints * 0.5) : rawPoints;
}


