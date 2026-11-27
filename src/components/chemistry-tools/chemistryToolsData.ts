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
    spectralLinesNm: [404, 766],
    coreHex: '#F3E8FF',
    mantleHex: '#C084FC',
    outerGlowHex: '#A855F7',
    badgeHex: '#C084FC',
    scientificNote:
      'Relaksasi elektron valensi Kalium (5p → 4s) melepaskan foton ungu pucat berenergi lebih tinggi (ΔE = hν) di sekitar λ ≈ 404 nm.',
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
    atomicNumber: 37,
    symbol: 'Rb',
    nameId: 'Rubidium',
    nameEn: 'Rubidium',
    isFlameActive: true,
    colorNameId: 'Merah-Ungu',
    colorNameEn: 'Red-Violet',
    dominantWavelengthNm: 421,
    spectralLinesNm: [421, 780],
    coreHex: '#FCE7F3',
    mantleHex: '#D946EF',
    outerGlowHex: '#EC4899',
    badgeHex: '#D946EF',
    scientificNote:
      'Kombinasi emisi biru-violet (421 nm) dan merah tua Rubidium menghasilkan nyala merah-ungu khas saat elektron turun dari tingkat eksitasi (ΔE = hν).',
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
    colorNameEn: 'Standard Blue Flame (No Distinct Color)',
    dominantWavelengthNm: null,
    spectralLinesNm: [],
    coreHex: '#E0F2FE',
    mantleHex: '#2563EB',
    outerGlowHex: '#38BDF8',
    badgeHex: '#60A5FA',
    scientificNote: `${element.nameId} (${element.symbol}) tidak menghasilkan warna nyala Bunsen khas karena energi eksitasi elektronnya (ΔE = hν) berada di luar spektrum tampak atau membutuhkan suhu plasma lebih tinggi.`,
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
