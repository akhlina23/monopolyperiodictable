import { ChemicalElement } from '../../types/game';
import { ELEMENTS_BY_ID, ELEMENTS_LIST } from '../../engine/gameEngine';
import { buildHundOrbitalBoxes, parseExpandedElectronSubshells } from '../../utils/electronConfig';

export type AtomicModelId = 'dalton' | 'thomson' | 'rutherford' | 'bohr' | 'quantum';

export interface ScientistProfile {
  id: string;
  name: string;
  years: string;
  initials: string;
  role: string;
  portraitUrl: string;
  accentHex: string;
}

export interface AtomicTheoryEntry {
  id: AtomicModelId;
  order: number;
  title: string;
  shortLabel: string;
  era: string;
  modelNickname: string;
  scientists: ScientistProfile[];
  experimentSummary?: string;
  postulates: string[];
  formulas?: { label: string; expression: string; note: string }[];
  strengths: string[];
  weaknesses: string[];
  viewerCaption: string;
}

export const ATOMIC_THEORIES: AtomicTheoryEntry[] = [
  {
    id: 'dalton',
    order: 1,
    title: 'Teori Atom John Dalton',
    shortLabel: 'Dalton',
    era: '1803',
    modelNickname: 'Model Bola Pejal',
    scientists: [
      {
        id: 'dalton',
        name: 'John Dalton',
        years: '1766–1844',
        initials: 'JD',
        role: 'Penggagas Teori Atom Modern Pertama',
        portraitUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/John_Dalton_by_Charles_Turner.jpg/330px-John_Dalton_by_Charles_Turner.jpg',
        accentHex: '#F59E0B',
      },
    ],
    postulates: [
      'Unsur tersusun atas partikel yang sangat kecil dan tidak dapat dibagi lagi yang disebut atom.',
      'Atom berbentuk bola pejal yang sangat kecil. Atom-atom yang menyusun suatu unsur adalah identik (massa, ukuran, dan sifat kimia sama), sedangkan atom unsur yang berbeda memiliki sifat yang berbeda pula.',
      'Senyawa tersusun atas atom-atom dari dua unsur atau lebih dengan perbandingan bilangan bulat dan sederhana (contohnya air tersusun atas atom hidrogen dan oksigen).',
      'Reaksi kimia merupakan pemisahan, penggabungan, atau penyusunan ulang atom-atom. Dalam reaksi kimia, atom tidak dapat diciptakan maupun dimusnahkan.',
    ],
    strengths: [
      'Menjelaskan materi terdiri atas partikel kecil yang disebut atom.',
      'Menjelaskan atom tidak dapat dipecah, diciptakan, atau dimusnahkan.',
      'Menjelaskan atom-atom dari unsur yang sama memiliki sifat identik, sedangkan unsur berbeda memiliki sifat berbeda.',
      'Menjelaskan senyawa terbentuk dari penggabungan atom unsur berbeda dengan perbandingan bulat sederhana.',
      'Menjelaskan reaksi kimia sebagai penyusunan ulang atom dan membangkitkan minat penelitian lebih lanjut (melengkapi gagasan Democritus).',
    ],
    weaknesses: [
      'Tidak dapat menerangkan sifat listrik materi, misalnya bagaimana suatu larutan dapat menghantarkan arus listrik (padahal arus listrik merupakan aliran elektron yang bergerak).',
      'Belum mengenal adanya partikel subatomik (proton, elektron, dan neutron) karena menganggap atom sebagai bola pejal yang tidak dapat dibagi lagi.',
    ],
    viewerCaption:
      'Bola pejal homogen yang berotasi — merepresentasikan atom sebagai partikel padat tak terbagi tanpa struktur internal.',
  },
  {
    id: 'thomson',
    order: 2,
    title: 'Teori Atom J.J. Thomson',
    shortLabel: 'J.J. Thomson',
    era: '1897',
    modelNickname: 'Model Roti Kismis',
    scientists: [
      {
        id: 'thomson',
        name: 'Joseph John Thomson',
        years: '1856–1940',
        initials: 'JT',
        role: 'Penemu Elektron (Tabung Sinar Katode)',
        portraitUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/J.J_Thomson.jpg/330px-J.J_Thomson.jpg',
        accentHex: '#38BDF8',
      },
    ],
    experimentSummary:
      'Percobaan Tabung Sinar Katode (pengembangan tabung William Crookes): sinar katode mampu memutar baling-baling kecil di dalam tabung, membuktikan sinar katode bersifat partikel bermuatan negatif yang kemudian dinamakan elektron.',
    postulates: [
      'Atom bukan merupakan bagian terkecil yang tak dapat dibagi lagi, melainkan tersusun atas partikel subatom bermuatan negatif (elektron).',
      'Atom berbentuk bola pejal bermuatan positif yang seragam, dan di dalamnya tersebar elektron-elektron bermuatan negatif seperti kismis dalam roti kismis (Plum Pudding Model).',
      'Jumlah muatan positif bola atom sama dengan jumlah muatan negatif elektron sehingga secara keseluruhan atom bersifat netral.',
    ],
    strengths: [
      'Berhasil membuktikan keberadaan partikel subatomik bermuatan negatif (elektron), sehingga mematahkan anggapan bahwa atom adalah bagian terkecil materi.',
      'Menjelaskan sifat netral atom secara kelistrikan melalui keseimbangan muatan positif dan elektron negatif.',
    ],
    weaknesses: [
      'Tidak dapat menjelaskan secara rinci bagaimana susunan muatan positif dan muatan negatif di dalam bola atom.',
      'Tidak dapat menjelaskan hasil percobaan hamburan sinar alfa pada lempeng emas tipis.',
    ],
    viewerCaption:
      'Bola bermuatan positif tembus pandang berisi elektron bermuatan negatif yang tertanam dan bergetar lembut di dalamnya.',
  },
  {
    id: 'rutherford',
    order: 3,
    title: 'Teori Atom Ernest Rutherford',
    shortLabel: 'Rutherford',
    era: '1911',
    modelNickname: 'Model Inti Atom (Planetary)',
    scientists: [
      {
        id: 'rutherford',
        name: 'Ernest Rutherford',
        years: '1871–1937',
        initials: 'ER',
        role: 'Penemu Inti Atom Bermuatan Positif',
        portraitUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Ernest_Rutherford_LOC.jpg/330px-Ernest_Rutherford_LOC.jpg',
        accentHex: '#FF8733',
      },
    ],
    experimentSummary:
      'Percobaan Hamburan Sinar Alfa (α) bersama Hans Geiger & Ernest Marsden menggunakan lempeng emas sangat tipis: sebagian besar sinar α diteruskan lurus (penyimpangan < 1°), sebagian kecil dibelokkan, dan sekitar 1 dari 20.000 partikel α membelok tajam ≥ 90° hingga terpantul balik.',
    postulates: [
      'Sebagian besar volume atom merupakan ruang hampa, terbukti dari mayoritas sinar α yang menembus lurus lempeng emas.',
      'Seluruh muatan positif dan hampir seluruh massa atom terpusat pada inti atom yang sangat kecil dengan perbandingan diameter inti terhadap atom sekitar 1 : 10.000.',
      'Elektron-elektron bermuatan negatif bergerak mengelilingi inti atom pada jarak yang relatif jauh.',
      'Rutherford menduga adanya partikel netral di dalam inti yang berperan mengikat proton agar tidak saling tolak-menolak (kelak dibuktikan sebagai neutron oleh James Chadwick).',
    ],
    formulas: [
      {
        label: 'Perbandingan Diameter Inti : Atom',
        expression: 'd_inti : d_atom ≈ 1 : 10.000',
        note: 'Menunjukkan ruang atom didominasi ruang kosong.',
      },
      {
        label: 'Hamburan Tajam Sinar α',
        expression: '≈ 1 dari 20.000 partikel (θ ≥ 90°)',
        note: 'Terjadi saat sinar α mendekati atau menumbuk inti emas bermuatan positif.',
      },
    ],
    strengths: [
      'Menemukan keberadaan inti atom yang sangat kecil, padat, dan bermuatan positif yang dikelilingi oleh elektron bermuatan negatif.',
      'Menggambarkan bahwa sebagian besar ruang di dalam atom merupakan ruang kosong.',
    ],
    weaknesses: [
      'Bertentangan dengan hukum fisika klasik (elektrodinamika Maxwell): elektron yang bergerak melingkar akan terus memancarkan energi gelombang elektromagnetik sehingga lintasannya mengecil dan akhirnya jatuh ke inti atom.',
      'Tidak dapat menjelaskan letak pasti maupun cara rotasi elektron mengelilingi inti.',
      'Tidak dapat menjelaskan terjadinya spektrum garis pada atom hidrogen.',
    ],
    viewerCaption:
      'Inti atom padat sangat kecil dikelilingi elektron, ditembak berkas partikel α pada lempeng emas: mayoritas lurus menembus, sebagian kecil membelok tajam.',
  },
  {
    id: 'bohr',
    order: 4,
    title: 'Teori Atom Niels Bohr',
    shortLabel: 'Niels Bohr',
    era: '1913',
    modelNickname: 'Model Kulit / Lintasan Stasioner',
    scientists: [
      {
        id: 'bohr',
        name: 'Niels Henrik David Bohr',
        years: '1885–1962',
        initials: 'NB',
        role: 'Perumus Kuantisasi Lintasan & Spektrum Hidrogen',
        portraitUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Niels_Bohr.jpg/330px-Niels_Bohr.jpg',
        accentHex: '#10B981',
      },
    ],
    experimentSummary:
      'Menganalisis spektrum garis diskret atom hidrogen untuk menyempurnakan kelemahan model Rutherford melalui konsep kuantisasi energi Planck.',
    postulates: [
      'Postulat 1: Elektron mengelilingi inti atom pada lintasan-lintasan (orbit) tertentu yang berbentuk lingkaran dan disebut kulit atau tingkat energi (n = 1, 2, 3, ...).',
      'Postulat 2: Selama elektron berada pada lintasan stasioner tertentu, energinya tetap sehingga elektron tidak memancarkan maupun menyerap energi (tidak jatuh ke inti).',
      'Postulat 3: Elektron dapat berpindah dari satu lintasan ke lintasan lain. Perpindahan dari kulit dalam ke luar (eksitasi) menyerap energi, sedangkan dari kulit luar ke dalam (de-eksitasi) memancarkan energi berupa foton sebesar ΔE = E_akhir − E_awal = hν.',
      'Postulat 4: Lintasan elektron yang diizinkan hanyalah lintasan yang memiliki momentum sudut elektron merupakan kelipatan bulat dari h / 2π (L = n · h / 2π).',
    ],
    formulas: [
      {
        label: 'Energi Foton Transisi',
        expression: 'ΔE = h · ν = h · c / λ',
        note: 'Energi diserap saat eksitasi (n rendah → tinggi) dan dipancarkan saat emisi (n tinggi → rendah).',
      },
      {
        label: 'Kuantisasi Momentum Sudut',
        expression: 'L = m · v · r = n · (h / 2π)',
        note: 'Dengan n = 1, 2, 3, ... (bilangan kuantum utama).',
      },
    ],
    strengths: [
      'Menjawab kelemahan Rutherford dengan menjelaskan mengapa elektron tidak jatuh ke dalam inti atom.',
      'Berhasil menjelaskan secara akurat spektrum garis atom hidrogen (deret Lyman, Balmer, Paschen, dll.).',
      'Memperkenalkan konsep tingkat energi (kulit K, L, M, N) yang menjadi dasar konfigurasi elektron.',
    ],
    weaknesses: [
      'Tidak dapat menjelaskan pemisahan garis spektrum dalam medan magnet (Efek Zeeman) maupun medan listrik (Efek Stark).',
      'Tidak dapat menjelaskan secara akurat spektrum atom berelektron banyak (selain hidrogen dan ion berelektron tunggal).',
      'Belum mampu menjelaskan bentuk molekul dan ikatan kimia secara menyeluruh.',
    ],
    viewerCaption:
      'Orbit konsentris terkuantisasi (n = 1, 2, 3) dengan elektron yang melompat antar tingkat energi sambil menyerap atau memancarkan pulsa foton hν.',
  },
  {
    id: 'quantum',
    order: 5,
    title: 'Teori Atom Modern (Mekanika Kuantum)',
    shortLabel: 'Mekanika Kuantum',
    era: '1926–1927',
    modelNickname: 'Model Awan Elektron / Orbital 3D',
    scientists: [
      {
        id: 'heisenberg',
        name: 'Werner Heisenberg',
        years: '1901–1976',
        initials: 'WH',
        role: 'Prinsip Ketidakpastian (1927)',
        portraitUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/Bundesarchiv_Bild183-R57262%2C_Werner_Heisenberg.jpg/330px-Bundesarchiv_Bild183-R57262%2C_Werner_Heisenberg.jpg',
        accentHex: '#A855F7',
      },
      {
        id: 'schrodinger',
        name: 'Erwin Schrödinger',
        years: '1887–1961',
        initials: 'ES',
        role: 'Persamaan Fungsi Gelombang Orbital (1926)',
        portraitUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Erwin_Schr%C3%B6dinger_%281933%29.jpg/330px-Erwin_Schr%C3%B6dinger_%281933%29.jpg',
        accentHex: '#38BDF8',
      },
    ],
    experimentSummary:
      'Berlandaskan dualisme gelombang-partikel Louis de Broglie, Prinsip Ketidakpastian Heisenberg, dan Persamaan Gelombang 3D Schrödinger (1926).',
    postulates: [
      'Prinsip Ketidakpastian Werner Heisenberg: Tidak mungkin menentukan kedudukan (posisi) dan momentum (kecepatan) elektron secara seksama pada saat yang bersamaan; yang dapat ditentukan hanyalah kebolehjadian (probabilitas) menemukan elektron.',
      'Persamaan Gelombang Erwin Schrödinger (1926): Menggambarkan gerakan elektron sebagai gelombang materi tiga dimensi melalui fungsi gelombang ψ(x, y, z).',
      'Orbital adalah daerah ruang tiga dimensi di sekitar inti atom yang memiliki peluang (kebolehjadian) terbesar untuk menemukan elektron (awan elektron).',
      'Kedudukan, bentuk, orientasi ruang, dan arah rotasi elektron dideskripsikan secara lengkap oleh 4 bilangan kuantum (n, l, m, s).',
    ],
    formulas: [
      {
        label: 'Prinsip Ketidakpastian Heisenberg',
        expression: 'Δx · Δp ≥ ħ / 2',
        note: 'Makin teliti posisi elektron diketahui, makin besar ketidakpastian momentumnya.',
      },
      {
        label: 'Persamaan Gelombang Schrödinger',
        expression: 'Ĥ ψ = E ψ',
        note: 'Kuadrat fungsi gelombang |ψ|² menyatakan kerapatan peluang menemukan elektron.',
      },
    ],
    strengths: [
      'Menjelaskan posisi elektron secara realistis melalui konsep orbital (awan probabilitas 3D) dan 4 bilangan kuantum.',
      'Mampu menjelaskan spektrum atom berelektron banyak, Efek Zeeman, Efek Stark, serta geometri ikatan kimia dan hibridisasi.',
    ],
    weaknesses: [
      'Persamaan gelombang eksak hanya mudah diselesaikan secara analitik untuk atom berelektron tunggal; atom berelektron banyak memerlukan metode pendekatan komputasi.',
    ],
    viewerCaption:
      'Awan probabilitas elektron tiga dimensi (|ψ|²) mengelilingi inti atom — kerapatan titik menunjukkan peluang terbesar keberadaan elektron.',
  },
];

// ============================================================================
// SUB-TAB 2: NOTASI UNSUR & NUKLIDA
// ============================================================================

export interface NuclideCalculation {
  atomicNumber: number;
  neutrons: number;
  massNumber: number;
  charge: number;
  protons: number;
  electrons: number;
  ionType: 'Netral' | 'Kation' | 'Anion';
  chargeDisplay: string;
  formulaNote: string;
  element: ChemicalElement;
}

export function computeNuclideStats(
  atomicNumber: number,
  neutrons: number,
  charge: number
): NuclideCalculation {
  const Z = Math.max(1, Math.min(118, Math.round(atomicNumber)));
  const N = Math.max(0, Math.min(180, Math.round(neutrons)));
  const q = Math.max(-4, Math.min(7, Math.round(charge)));
  const A = Z + N;
  const protons = Z;
  const electrons = Math.max(0, Z - q);

  let ionType: 'Netral' | 'Kation' | 'Anion' = 'Netral';
  let chargeDisplay = '';
  let formulaNote = `e = Z = ${Z}`;

  if (q > 0) {
    ionType = 'Kation';
    chargeDisplay = q === 1 ? '+' : `${q}+`;
    formulaNote = `e = Z − muatan = ${Z} − ${q} = ${electrons}`;
  } else if (q < 0) {
    ionType = 'Anion';
    const absQ = Math.abs(q);
    chargeDisplay = absQ === 1 ? '−' : `${absQ}−`;
    formulaNote = `e = Z + |muatan| = ${Z} + ${absQ} = ${electrons}`;
  }

  const element = ELEMENTS_BY_ID[Z] ?? ELEMENTS_LIST[0];

  return {
    atomicNumber: Z,
    neutrons: N,
    massNumber: A,
    charge: q,
    protons,
    electrons,
    ionType,
    chargeDisplay,
    formulaNote,
    element,
  };
}

export const NUCLIDE_WORKED_EXAMPLES = [
  {
    label: 'Atom Netral Klorin',
    A: 35,
    Z: 17,
    symbol: 'Cl',
    charge: 0,
    chargeStr: '',
    category: 'Netral',
    p: 17,
    n: 18,
    e: 17,
    explanation: 'Jumlah elektron sama dengan jumlah proton (e = Z = 17).',
  },
  {
    label: 'Anion Klorida (Menangkap 1 e⁻)',
    A: 35,
    Z: 17,
    symbol: 'Cl',
    charge: -1,
    chargeStr: '−',
    category: 'Anion',
    p: 17,
    n: 18,
    e: 18,
    explanation: 'Bermuatan −1 berarti menangkap 1 elektron (e = Z + 1 = 18).',
  },
  {
    label: 'Kation Aluminium (Melepas 3 e⁻)',
    A: 27,
    Z: 13,
    symbol: 'Al',
    charge: 3,
    chargeStr: '3+',
    category: 'Kation',
    p: 13,
    n: 14,
    e: 10,
    explanation: 'Bermuatan +3 berarti melepas 3 elektron (e = Z − 3 = 10).',
  },
];

export const NUCLIDE_RELATIONS = [
  {
    term: 'Isotop',
    mnemonic: 'P = Proton (Z) Sama',
    definition: 'Atom-atom dari unsur yang sama (nomor atom Z sama), tetapi memiliki nomor massa (A) dan jumlah neutron berbeda.',
    pair: [
      { A: 35, Z: 17, symbol: 'Cl', chargeStr: '', stats: '17p, 18n, 17e' },
      { A: 37, Z: 17, symbol: 'Cl', chargeStr: '', stats: '17p, 20n, 17e' },
    ],
    sharedHighlight: 'Sama-sama memiliki Z = 17 (17 proton).',
    accent: '#38BDF8',
  },
  {
    term: 'Isobar',
    mnemonic: 'A = Nomor Massa (Atas) Sama',
    definition: 'Atom-atom dari unsur yang berbeda (Z berbeda), tetapi memiliki nomor massa (A) yang sama.',
    pair: [
      { A: 14, Z: 7, symbol: 'N', chargeStr: '', stats: '7p, 7n, 7e' },
      { A: 14, Z: 6, symbol: 'C', chargeStr: '', stats: '6p, 8n, 6e' },
    ],
    sharedHighlight: 'Sama-sama memiliki A = 14.',
    accent: '#F59E0B',
  },
  {
    term: 'Isoton',
    mnemonic: 'N = Neutron (A − Z) Sama',
    definition: 'Atom-atom dari unsur yang berbeda (Z dan A berbeda), tetapi memiliki jumlah neutron (A − Z) yang sama.',
    pair: [
      { A: 31, Z: 15, symbol: 'P', chargeStr: '', stats: '15p, 16n, 15e' },
      { A: 32, Z: 16, symbol: 'S', chargeStr: '', stats: '16p, 16n, 16e' },
    ],
    sharedHighlight: 'Sama-sama memiliki N = 16 neutron (31−15 = 32−16 = 16).',
    accent: '#10B981',
  },
  {
    term: 'Isoelektron',
    mnemonic: 'e⁻ = Jumlah Elektron Sama',
    definition: 'Atom atau ion berbeda yang memiliki jumlah elektron (dan konfigurasi elektron) yang sama.',
    pair: [
      { A: 20, Z: 10, symbol: 'Ne', chargeStr: '', stats: '10p, 10n, 10e' },
      { A: 19, Z: 9, symbol: 'F', chargeStr: '−', stats: '9p, 10n, 10e' },
    ],
    sharedHighlight: 'Sama-sama memiliki 10 elektron (Ne netral = 10e⁻; F⁻ = 9 + 1 = 10e⁻).',
    accent: '#A855F7',
  },
];

// ============================================================================
// SUB-TAB 3: BILANGAN KUANTUM & KONFIGURASI ELEKTRON
// ============================================================================

export const MADELUNG_ORDER: { label: string; n: number; l: number; letter: 's' | 'p' | 'd' | 'f'; capacity: number }[] = [
  { label: '1s', n: 1, l: 0, letter: 's', capacity: 2 },
  { label: '2s', n: 2, l: 0, letter: 's', capacity: 2 },
  { label: '2p', n: 2, l: 1, letter: 'p', capacity: 6 },
  { label: '3s', n: 3, l: 0, letter: 's', capacity: 2 },
  { label: '3p', n: 3, l: 1, letter: 'p', capacity: 6 },
  { label: '4s', n: 4, l: 0, letter: 's', capacity: 2 },
  { label: '3d', n: 3, l: 2, letter: 'd', capacity: 10 },
  { label: '4p', n: 4, l: 1, letter: 'p', capacity: 6 },
  { label: '5s', n: 5, l: 0, letter: 's', capacity: 2 },
  { label: '4d', n: 4, l: 2, letter: 'd', capacity: 10 },
  { label: '5p', n: 5, l: 1, letter: 'p', capacity: 6 },
  { label: '6s', n: 6, l: 0, letter: 's', capacity: 2 },
  { label: '4f', n: 4, l: 3, letter: 'f', capacity: 14 },
  { label: '5d', n: 5, l: 2, letter: 'd', capacity: 10 },
  { label: '6p', n: 6, l: 1, letter: 'p', capacity: 6 },
  { label: '7s', n: 7, l: 0, letter: 's', capacity: 2 },
  { label: '5f', n: 5, l: 3, letter: 'f', capacity: 14 },
  { label: '6d', n: 6, l: 2, letter: 'd', capacity: 10 },
  { label: '7p', n: 7, l: 1, letter: 'p', capacity: 6 },
];

const MADELUNG_RANK: Record<string, number> = Object.fromEntries(
  MADELUNG_ORDER.map((item, idx) => [item.label, idx])
);

const NOBLE_GAS_CORES = [
  { z: 86, symbol: 'Rn', maxMadelungIdx: MADELUNG_RANK['6p'] },
  { z: 54, symbol: 'Xe', maxMadelungIdx: MADELUNG_RANK['5p'] },
  { z: 36, symbol: 'Kr', maxMadelungIdx: MADELUNG_RANK['4p'] },
  { z: 18, symbol: 'Ar', maxMadelungIdx: MADELUNG_RANK['3p'] },
  { z: 10, symbol: 'Ne', maxMadelungIdx: MADELUNG_RANK['2p'] },
  { z: 2, symbol: 'He', maxMadelungIdx: MADELUNG_RANK['1s'] },
];

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

export function toSuperscript(num: number): string {
  return String(num)
    .split('')
    .map((d) => SUPERSCRIPT_DIGITS[d] ?? d)
    .join('');
}

export interface GeneratedSubshell {
  label: string;
  n: number;
  l: number;
  letter: 's' | 'p' | 'd' | 'f';
  electrons: number;
  maxElectrons: number;
  isValence: boolean;
  boxes: { m: number; up: boolean; down: boolean }[];
}

export interface LastElectronQuantumNumbers {
  n: number;
  l: number;
  lLetter: 's' | 'p' | 'd' | 'f';
  m: number;
  s: 0.5 | -0.5;
  sLabel: '+1/2 (↑)' | '-1/2 (↓)';
  subshellLabel: string;
  electronIndexInSubshell: number;
}

export interface QuantumConfigResult {
  element: ChemicalElement;
  aufbauSubshells: GeneratedSubshell[];
  shellOrderSubshells: GeneratedSubshell[];
  aufbauString: string;
  shellOrderString: string;
  nobleGasAufbau: string;
  nobleGasShellOrder: string;
  valenceSubshells: GeneratedSubshell[];
  lastElectron: LastElectronQuantumNumbers;
  bohrShells: { shellName: string; n: number; electrons: number }[];
  isAnomaly: boolean;
  anomalyNote: string | null;
}

const ANOMALY_NOTES_ID: Record<number, string> = {
  24: 'Pengecualian setengah penuh (d⁵): konfigurasi 4s² 3d⁴ kurang stabil, sehingga 1 elektron 4s berpindah ke 3d membentuk 4s¹ 3d⁵ yang lebih stabil.',
  29: 'Pengecualian penuh (d¹⁰): konfigurasi 4s² 3d⁹ kurang stabil, sehingga 1 elektron 4s berpindah ke 3d membentuk 4s¹ 3d¹⁰ yang lebih stabil.',
  42: 'Pengecualian setengah penuh (d⁵): konfigurasi 5s² 4d⁴ kurang stabil, sehingga 1 elektron 5s berpindah ke 4d membentuk 5s¹ 4d⁵.',
  47: 'Pengecualian penuh (d¹⁰): konfigurasi 5s² 4d⁹ kurang stabil, sehingga 1 elektron 5s berpindah ke 4d membentuk 5s¹ 4d¹⁰.',
  79: 'Pengecualian penuh (d¹⁰): konfigurasi 6s¹ 5d¹⁰ lebih stabil dibandingkan 6s² 5d⁹.',
};

const SHELL_NAMES = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];

function computeIdealMadelungMap(z: number): Record<string, number> {
  const map: Record<string, number> = {};
  let rem = z;
  for (const sub of MADELUNG_ORDER) {
    if (rem <= 0) break;
    const take = Math.min(rem, sub.capacity);
    map[sub.label] = take;
    rem -= take;
  }
  return map;
}

function buildGeneratedSubshell(
  n: number,
  l: number,
  letter: 's' | 'p' | 'd' | 'f',
  electrons: number,
  isValence: boolean
): GeneratedSubshell {
  const rawBoxes = buildHundOrbitalBoxes(letter, electrons);
  const boxes = rawBoxes.map((b, idx) => ({
    m: idx - l,
    up: b.up,
    down: b.down,
  }));
  return {
    label: `${n}${letter}`,
    n,
    l,
    letter,
    electrons,
    maxElectrons: (2 * l + 1) * 2,
    isValence,
    boxes,
  };
}

export function generateQuantumConfigForZ(atomicNumber: number): QuantumConfigResult {
  const Z = Math.max(1, Math.min(118, Math.round(atomicNumber)));
  const element = ELEMENTS_BY_ID[Z] ?? ELEMENTS_LIST[0];

  const parsed = parseExpandedElectronSubshells(element.expandedElectronConfig);
  const empiricalMap: Record<string, number> = {};
  parsed.subshells.forEach((s) => {
    empiricalMap[s.label] = s.electrons;
  });

  // Fallback to ideal Madelung if expanded config is missing or incomplete
  const idealMap = computeIdealMadelungMap(Z);
  const effectiveMap =
    parsed.totalElectrons === Z ? empiricalMap : idealMap;

  let isAnomaly = false;
  for (const sub of MADELUNG_ORDER) {
    if ((effectiveMap[sub.label] ?? 0) !== (idealMap[sub.label] ?? 0)) {
      isAnomaly = true;
      break;
    }
  }

  const highestN = Object.keys(effectiveMap).reduce((maxN, key) => {
    const nVal = Number.parseInt(key[0], 10);
    return effectiveMap[key] > 0 ? Math.max(maxN, nVal) : maxN;
  }, 1);

  const isValenceSubshell = (n: number, letter: 's' | 'p' | 'd' | 'f', electrons: number) =>
    n === highestN ||
    (n === highestN - 1 && letter === 'd' && electrons < 10) ||
    (n === highestN - 1 && letter === 'd' && Z >= 21 && Z <= 30) ||
    (n === highestN - 1 && letter === 'd' && Z >= 39 && Z <= 48) ||
    (n === highestN - 1 && letter === 'd' && Z >= 72 && Z <= 80) ||
    (n === highestN - 1 && letter === 'd' && Z >= 104 && Z <= 112) ||
    (n === highestN - 2 && letter === 'f' && electrons < 14);

  const aufbauSubshells: GeneratedSubshell[] = [];
  for (const sub of MADELUNG_ORDER) {
    const count = effectiveMap[sub.label] ?? 0;
    if (count > 0) {
      aufbauSubshells.push(
        buildGeneratedSubshell(
          sub.n,
          sub.l,
          sub.letter,
          count,
          isValenceSubshell(sub.n, sub.letter, count)
        )
      );
    }
  }

  const shellOrderSubshells = [...aufbauSubshells].sort((a, b) =>
    a.n !== b.n ? a.n - b.n : a.l - b.l
  );

  const formatList = (list: GeneratedSubshell[]) =>
    list.map((s) => `${s.label}${toSuperscript(s.electrons)}`).join(' ');

  const aufbauString = formatList(aufbauSubshells);
  const shellOrderString = formatList(shellOrderSubshells);

  // Noble gas shorthand
  const core = NOBLE_GAS_CORES.find((c) => Z > c.z);
  let nobleGasAufbau = aufbauString;
  let nobleGasShellOrder = shellOrderString;

  if (core) {
    const tailAufbau = aufbauSubshells.filter(
      (s) => (MADELUNG_RANK[s.label] ?? 99) > core.maxMadelungIdx
    );
    const tailShell = [...tailAufbau].sort((a, b) =>
      a.n !== b.n ? a.n - b.n : a.l - b.l
    );
    nobleGasAufbau = `[${core.symbol}] ${formatList(tailAufbau)}`;
    nobleGasShellOrder = `[${core.symbol}] ${formatList(tailShell)}`;
  }

  // Last (differentiating) electron in Aufbau order
  const lastSubshell = aufbauSubshells[aufbauSubshells.length - 1];
  const boxCount = 2 * lastSubshell.l + 1;
  const k = lastSubshell.electrons;
  const isSpinDown = k > boxCount;
  const boxIndex = isSpinDown ? k - boxCount - 1 : k - 1;
  const lastM = boxIndex - lastSubshell.l;
  const lastS: 0.5 | -0.5 = isSpinDown ? -0.5 : 0.5;

  const lastElectron: LastElectronQuantumNumbers = {
    n: lastSubshell.n,
    l: lastSubshell.l,
    lLetter: lastSubshell.letter,
    m: lastM,
    s: lastS,
    sLabel: lastS > 0 ? '+1/2 (↑)' : '-1/2 (↓)',
    subshellLabel: `${lastSubshell.label}${toSuperscript(lastSubshell.electrons)}`,
    electronIndexInSubshell: k,
  };

  // Valence subshells shown as orbital boxes (last 1-3 active valence subshells after noble gas core)
  const valenceSubshells = core
    ? aufbauSubshells.filter((s) => (MADELUNG_RANK[s.label] ?? 99) > core.maxMadelungIdx)
    : aufbauSubshells;

  // Bohr shell breakdown (K, L, M, N, O, P, Q)
  const shellTotals: Record<number, number> = {};
  for (const s of aufbauSubshells) {
    shellTotals[s.n] = (shellTotals[s.n] ?? 0) + s.electrons;
  }
  const bohrShells = Object.keys(shellTotals)
    .map(Number)
    .sort((a, b) => a - b)
    .map((nVal) => ({
      shellName: SHELL_NAMES[nVal - 1] ?? `n=${nVal}`,
      n: nVal,
      electrons: shellTotals[nVal],
    }));

  const anomalyNote = isAnomaly
    ? ANOMALY_NOTES_ID[Z] ??
      'Unsur ini memiliki konfigurasi elektron aktual yang menyimpang dari urutan Aufbau ideal demi kestabilan energi subkulit d/f.'
    : null;

  return {
    element,
    aufbauSubshells,
    shellOrderSubshells,
    aufbauString,
    shellOrderString,
    nobleGasAufbau,
    nobleGasShellOrder,
    valenceSubshells,
    lastElectron,
    bohrShells,
    isAnomaly,
    anomalyNote,
  };
}

export const QUANTUM_NUMBER_CARDS = [
  {
    symbol: 'n',
    name: 'Bilangan Kuantum Utama',
    meaning: 'Menyatakan nomor kulit atom (tingkat energi utama) dan ukuran orbital.',
    values: 'n = 1 (K), 2 (L), 3 (M), 4 (N), 5 (O), 6 (P), 7 (Q)',
    accent: '#38BDF8',
  },
  {
    symbol: 'l',
    name: 'Bilangan Kuantum Azimut',
    meaning: 'Menyatakan jenis subkulit dan bentuk ruang orbital.',
    values: 'l = 0 (s: sharp), 1 (p: principal), 2 (d: diffuse), 3 (f: fundamental)',
    accent: '#F59E0B',
  },
  {
    symbol: 'm',
    name: 'Bilangan Kuantum Magnetik',
    meaning: 'Menyatakan jumlah orbital dalam satu subkulit serta orientasi orbital di ruang 3D.',
    values: 'm = −l sampai +l (s: 1 kotak, p: 3 kotak, d: 5 kotak, f: 7 kotak)',
    accent: '#10B981',
  },
  {
    symbol: 's',
    name: 'Bilangan Kuantum Spin',
    meaning: 'Menyatakan arah rotasi elektron terhadap sumbunya sendiri.',
    values: 's = +1/2 (↑ searah jarum jam) atau −1/2 (↓ berlawanan jarum jam)',
    accent: '#A855F7',
  },
];

export const BOHR_SHELL_EXAMPLES = [
  { z: 17, symbol: 'Cl', shells: '2, 8, 7', valence: 7, note: 'Golongan VIIA, Periode 3' },
  { z: 20, symbol: 'Ca', shells: '2, 8, 8, 2', valence: 2, note: 'Sisa 10 (antara 9–17) → kulit M diisi 8, sisa 2 di kulit N' },
  { z: 35, symbol: 'Br', shells: '2, 8, 18, 7', valence: 7, note: 'Kulit M terisi penuh 18, elektron valensi 7 di kulit N' },
  { z: 56, symbol: 'Ba', shells: '2, 8, 18, 18, 8, 2', valence: 2, note: 'Sisa 28 (antara 19–31) → kulit N diisi 18, lalu O diisi 8, P diisi 2' },
];

export const STABILITY_EXCEPTIONS_TABLE = [
  {
    z: 24,
    symbol: 'Cr',
    name: 'Kromium',
    unstable: '[Ar] 4s² 3d⁴',
    stable: '[Ar] 4s¹ 3d⁵  (Urutan Kulit: [Ar] 3d⁵ 4s¹)',
    reason: 'Setengah penuh (d⁵) lebih stabil dari d⁴',
  },
  {
    z: 29,
    symbol: 'Cu',
    name: 'Tembaga',
    unstable: '[Ar] 4s² 3d⁹',
    stable: '[Ar] 4s¹ 3d¹⁰  (Urutan Kulit: [Ar] 3d¹⁰ 4s¹)',
    reason: 'Penuh (d¹⁰) lebih stabil dari d⁹',
  },
  {
    z: 42,
    symbol: 'Mo',
    name: 'Molibdenum',
    unstable: '[Kr] 5s² 4d⁴',
    stable: '[Kr] 5s¹ 4d⁵  (Urutan Kulit: [Kr] 4d⁵ 5s¹)',
    reason: 'Setengah penuh (d⁵) lebih stabil dari d⁴',
  },
  {
    z: 47,
    symbol: 'Ag',
    name: 'Perak',
    unstable: '[Kr] 5s² 4d⁹',
    stable: '[Kr] 5s¹ 4d¹⁰  (Urutan Kulit: [Kr] 4d¹⁰ 5s¹)',
    reason: 'Penuh (d¹⁰) lebih stabil dari d⁹',
  },
];

export const ION_CONFIG_EXAMPLES = [
  {
    ion: '₁₇Cl⁻',
    totalE: 18,
    neutralConfig: '1s² 2s² 2p⁶ 3s² 3p⁵',
    ionConfig: '1s² 2s² 2p⁶ 3s² 3p⁶  ([Ar])',
    note: 'Anion −1 menangkap 1 elektron tambahan pada subkulit terluar 3p.',
  },
  {
    ion: '₁₂Mg²⁺',
    totalE: 10,
    neutralConfig: '1s² 2s² 2p⁶ 3s²',
    ionConfig: '1s² 2s² 2p⁶  ([Ne])',
    note: 'Kation +2 melepas 2 elektron dari kulit terluar 3s².',
  },
  {
    ion: '₂₆Fe³⁺',
    totalE: 23,
    neutralConfig: '[Ar] 3d⁶ 4s²',
    ionConfig: '[Ar] 3d⁵',
    note: 'Kation logam transisi melepas elektron dari kulit n terbesar lebih dulu: 2 elektron dari 4s² lalu 1 elektron dari 3d⁶ → membentuk [Ar] 3d⁵ (setengah penuh stabil).',
  },
];

// ============================================================================
// SUB-TAB 4: SISTEM PERIODIK UNSUR (SPU)
// ============================================================================

export interface SpuHistoryEntry {
  id: string;
  era: string;
  title: string;
  scientist: ScientistProfile;
  coreIdea: string;
  example: string;
  limitation: string;
}

export const SPU_HISTORY: SpuHistoryEntry[] = [
  {
    id: 'dobereiner',
    era: '1829',
    title: 'Hukum Triade Dobereiner',
    scientist: {
      id: 'dobereiner',
      name: 'Johann Wolfgang Döbereiner',
      years: '1780–1849',
      initials: 'JD',
      role: 'Pencetus Pengelompokan Triade',
      portraitUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/3/34/Johann_Wolfgang_D%C3%B6bereiner.jpg/330px-Johann_Wolfgang_D%C3%B6bereiner.jpg',
      accentHex: '#F59E0B',
    },
    coreIdea:
      'Mengelompokkan unsur-unsur yang sifatnya mirip ke dalam kelompok tiga unsur (Triade). Massa atom unsur yang di tengah merupakan rata-rata massa atom unsur pertama dan ketiga.',
    example: 'Triade Li (7), Na (23), K (39) → (7 + 39) / 2 = 23; Triade Cl, Br, I; Triade Ca, Sr, Ba.',
    limitation: 'Hanya berlaku untuk sebagian kecil unsur yang dikenal saat itu; banyak unsur mirip yang jumlahnya lebih dari tiga.',
  },
  {
    id: 'newlands',
    era: '1864',
    title: 'Hukum Oktaf Newlands',
    scientist: {
      id: 'newlands',
      name: 'John Alexander Reina Newlands',
      years: '1837–1898',
      initials: 'JN',
      role: 'Pencetus Hukum Oktaf',
      portraitUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/John_Newlands_chemist.jpg/330px-John_Newlands_chemist.jpg',
      accentHex: '#38BDF8',
    },
    coreIdea:
      'Menyusun unsur berdasarkan kenaikan massa atom relatif; sifat unsur akan berulang secara periodik setiap unsur kedelapan, menyerupai tangga nada oktaf musik (do–re–mi–fa–sol–la–si–do).',
    example: 'Unsur ke-1 (H) mirip unsur ke-8 (F); unsur ke-2 (Li) mirip unsur ke-9 (Na).',
    limitation: 'Hanya cocok untuk unsur-unsur ringan sampai Kalsium (Ca); tidak menyediakan tempat bagi unsur yang belum ditemukan.',
  },
  {
    id: 'mendeleev',
    era: '1869',
    title: 'Tabel Periodik Dmitri Mendeleev',
    scientist: {
      id: 'mendeleev',
      name: 'Dmitri Ivanovich Mendeleev',
      years: '1834–1907',
      initials: 'DM',
      role: 'Bapak Tabel Periodik Unsur',
      portraitUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/DIMendeleevCab.jpg/330px-DIMendeleevCab.jpg',
      accentHex: '#10B981',
    },
    coreIdea:
      'Menyusun unsur berdasarkan kenaikan massa atom relatif sambil memprioritaskan kemiripan sifat kimia dalam satu golongan. Berani mengosongkan beberapa kotak dan meramalkan sifat unsur yang belum ditemukan (seperti eka-aluminium = Ga dan eka-silikon = Ge).',
    example: 'Meramalkan massa atom dan sifat Galium (Ga), Skandium (Sc), serta Germanium (Ge) dengan sangat akurat.',
    limitation: 'Terdapat beberapa penyimpangan urutan kenaikan massa atom (misalnya Ar dan K, serta Te dan I) demi menjaga kemiripan sifat.',
  },
  {
    id: 'moseley',
    era: '1913',
    title: 'Sistem Periodik Unsur Modern (Henry Moseley)',
    scientist: {
      id: 'moseley',
      name: 'Henry Gwyn Jeffreys Moseley',
      years: '1887–1915',
      initials: 'HM',
      role: 'Perumus Hukum Periodik Modern (Nomor Atom Z)',
      portraitUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Henry_Moseley_%281887-1915%29.jpg/330px-Henry_Moseley_%281887-1915%29.jpg',
      accentHex: '#A855F7',
    },
    coreIdea:
      'Melalui percobaan spektrum sinar-X, Moseley membuktikan bahwa sifat keperiodikan unsur bukan ditentukan oleh massa atom, melainkan oleh kenaikan Nomor Atom (Z / jumlah proton).',
    example: 'Menyelesaikan anomali urutan Ar (Z=18) sebelum K (Z=19) dan menjadi dasar SPU modern dengan 7 periode dan 18 golongan.',
    limitation: 'Posisi Hidrogen dan deret Lantanida/Aktinida (transisi dalam) memerlukan penempatan khusus agar tabel tetap ringkas.',
  },
];

export const MAIN_GROUP_RULES = [
  { groupUS: 'IA', groupIUPAC: '1', name: 'Logam Alkali', valencePattern: 'ns¹', block: 's', note: 'Pengecualian: ¹H (1s¹) nonlogam' },
  { groupUS: 'IIA', groupIUPAC: '2', name: 'Logam Alkali Tanah', valencePattern: 'ns²', block: 's', note: 'Pengecualian: ²He (1s²) di VIIIA' },
  { groupUS: 'IIIA', groupIUPAC: '13', name: 'Golongan Boron', valencePattern: 'ns² np¹', block: 'p', note: 'Elektron valensi = 3' },
  { groupUS: 'IVA', groupIUPAC: '14', name: 'Golongan Karbon', valencePattern: 'ns² np²', block: 'p', note: 'Elektron valensi = 4' },
  { groupUS: 'VA', groupIUPAC: '15', name: 'Golongan Nitrogen', valencePattern: 'ns² np³', block: 'p', note: 'Elektron valensi = 5' },
  { groupUS: 'VIA', groupIUPAC: '16', name: 'Golongan Oksigen / Kalkogen', valencePattern: 'ns² np⁴', block: 'p', note: 'Elektron valensi = 6' },
  { groupUS: 'VIIA', groupIUPAC: '17', name: 'Golongan Halogen', valencePattern: 'ns² np⁵', block: 'p', note: 'Elektron valensi = 7' },
  { groupUS: 'VIIIA', groupIUPAC: '18', name: 'Gas Mulia', valencePattern: 'ns² np⁶ (kec. He: 1s²)', block: 'p', note: 'Konfigurasi oktet/duplet stabil' },
];

export const TRANSITION_GROUP_RULES = [
  { sumXZ: '3', pattern: 'ns² (n−1)d¹', groupUS: 'IIIB', groupIUPAC: '3' },
  { sumXZ: '4', pattern: 'ns² (n−1)d²', groupUS: 'IVB', groupIUPAC: '4' },
  { sumXZ: '5', pattern: 'ns² (n−1)d³', groupUS: 'VB', groupIUPAC: '5' },
  { sumXZ: '6', pattern: 'ns¹ (n−1)d⁵', groupUS: 'VIB', groupIUPAC: '6' },
  { sumXZ: '7', pattern: 'ns² (n−1)d⁵', groupUS: 'VIIB', groupIUPAC: '7' },
  { sumXZ: '8', pattern: 'ns² (n−1)d⁶', groupUS: 'VIIIB', groupIUPAC: '8' },
  { sumXZ: '9', pattern: 'ns² (n−1)d⁷', groupUS: 'VIIIB (khusus x+z=9)', groupIUPAC: '9' },
  { sumXZ: '10', pattern: 'ns² (n−1)d⁸', groupUS: 'VIIIB (khusus x+z=10)', groupIUPAC: '10' },
  { sumXZ: '11', pattern: 'ns¹ (n−1)d¹⁰', groupUS: 'IB (khusus x+z=11)', groupIUPAC: '11' },
  { sumXZ: '12', pattern: 'ns² (n−1)d¹⁰', groupUS: 'IIB (khusus x+z=12)', groupIUPAC: '12' },
];

// ============================================================================
// SUB-TAB 5: SIFAT KEPERIODIKAN & KESTABILAN ATOM
// ============================================================================

export type TrendFamily = 'jareloba' | 'piano';

export interface PeriodicPropertyDetail {
  id: string;
  name: string;
  family: TrendFamily | 'special';
  badge: string;
  definition: string;
  acrossPeriod: string;
  downGroup: string;
  peakNote: string;
  specialRule?: string;
}

export const PERIODIC_PROPERTIES: PeriodicPropertyDetail[] = [
  {
    id: 'jari_jari',
    name: 'Jari-jari Atom',
    family: 'jareloba',
    badge: 'Ja — JaReLoBa',
    definition: 'Jarak dari pusat inti atom hingga kulit elektron terluar yang ditempati elektron.',
    acrossPeriod: 'Makin KECIL (kiri → kanan) karena muatan inti bertambah sementara jumlah kulit tetap sehingga tarikan inti ke elektron makin kuat.',
    downGroup: 'Makin BESAR (atas → bawah) karena jumlah kulit atom bertambah.',
    peakNote: 'Terbesar: Fransium (Fr) di kiri bawah; Terkecil: Helium (He) di kanan atas.',
  },
  {
    id: 'reduktor',
    name: 'Sifat Reduktor (Pereduksi)',
    family: 'jareloba',
    badge: 'Re — JaReLoBa',
    definition: 'Kemampuan suatu unsur untuk mereduksi zat lain dengan cara mudah melepaskan elektron (mengalami oksidasi).',
    acrossPeriod: 'Makin KECIL (kiri → kanan).',
    downGroup: 'Makin BESAR (atas → bawah) seiring makin mudahnya pelepasan elektron terluar.',
    peakNote: 'Reduktor terkuat berada di golongan IA (Logam Alkali bagian bawah).',
  },
  {
    id: 'logam',
    name: 'Sifat Logam (Kelogaman)',
    family: 'jareloba',
    badge: 'Lo — JaReLoBa',
    definition: 'Kecenderungan atom melepaskan elektron valensi membentuk ion positif (kation), mengkilap, dan menghantarkan panas/listrik.',
    acrossPeriod: 'Makin KECIL (kiri → kanan), berubah dari logam → metaloid → nonlogam.',
    downGroup: 'Makin BESAR (atas → bawah).',
    peakNote: 'Sifat logam terkuat: Fransium (Fr) di pojok kiri bawah.',
  },
  {
    id: 'basa',
    name: 'Sifat Basa',
    family: 'jareloba',
    badge: 'Ba — JaReLoBa',
    definition: 'Kecenderungan senyawa hidroksida/oksida unsur untuk melepaskan ion OH⁻ dalam air.',
    acrossPeriod: 'Makin KECIL (kiri → kanan).',
    downGroup: 'Makin BESAR (atas → bawah).',
    peakNote: 'Basa terkuat berada pada golongan IA bagian bawah (seperti CsOH, RbOH, KOH).',
  },
  {
    id: 'energi_ionisasi',
    name: 'Energi Ionisasi (EI / Potensial Ionisasi)',
    family: 'piano',
    badge: 'Pi — PiANO',
    definition: 'Energi minimum yang dibutuhkan untuk melepaskan satu elektron terluar dari atom netral dalam wujud gas.',
    acrossPeriod: 'Cenderung makin BESAR (kiri → kanan) karena jari-jari mengecil dan tarikan inti menguat.',
    downGroup: 'Makin KECIL (atas → bawah) karena elektron terluar makin jauh dari inti.',
    peakNote: 'Terbesar: Helium (He) di pojok kanan atas.',
    specialRule:
      'Aturan Kestabilan Subkulit EI: Penuh (IIA, VIIIA) > Setengah Penuh (VA) > Campuran. Contoh periode 2: Be (2s²) > B (2p¹) dan N (2p³) > O (2p⁴). Untuk sesama campuran, nomor atom Z lebih besar memiliki EI lebih besar.',
  },
  {
    id: 'afinitas_elektron',
    name: 'Afinitas Elektron (AE)',
    family: 'piano',
    badge: 'A — PiANO',
    definition: 'Besarnya energi yang dibebaskan (bertanda negatif) atau diserap saat atom netral berwujud gas menangkap satu elektron membentuk anion.',
    acrossPeriod: 'Makin BESAR / makin negatif (kiri → kanan) sampai golongan VIIA.',
    downGroup: 'Makin KECIL (atas → bawah).',
    peakNote: 'Terbesar pada Golongan Halogen (VIIA, khususnya Cl/F); Gas Mulia (VIIIA) memiliki AE ≈ 0 karena konfigurasi sudah stabil.',
  },
  {
    id: 'keelektronegatifan',
    name: 'Keelektronegatifan (EN)',
    family: 'piano',
    badge: 'N — PiANO',
    definition: 'Kecenderungan suatu atom untuk menarik pasangan elektron ikatan ke arah dirinya sendiri dalam ikatan kimia.',
    acrossPeriod: 'Makin BESAR (kiri → kanan) sampai golongan VIIA.',
    downGroup: 'Makin KECIL (atas → bawah).',
    peakNote: 'Terbesar: Fluorin (F = 4,0). Gas Mulia (VIIIA) tidak memiliki nilai keelektronegatifan karena sukar berikatan.',
  },
  {
    id: 'oksidator',
    name: 'Sifat Oksidator & Sifat Asam',
    family: 'piano',
    badge: 'O — PiANO',
    definition: 'Kemampuan menarik elektron (mengoksidasi zat lain) serta kecenderungan membentuk senyawa asam.',
    acrossPeriod: 'Sifat oksidator & nonlogam makin BESAR (kiri → kanan) hingga golongan VIIA.',
    downGroup: 'Oksidator makin KECIL (atas → bawah), namun kekuatan asam halida (HF < HCl < HBr < HI) meningkat ke bawah pada golongan VIIA.',
    peakNote: 'Oksidator unsur terkuat: Fluorin (F₂) pada golongan VIIA.',
  },
  {
    id: 'kereaktifan',
    name: 'Kereaktifan Unsur',
    family: 'special',
    badge: 'Khusus',
    definition: 'Mudah tidaknya suatu unsur bereaksi dengan unsur lain (melepas atau menangkap elektron).',
    acrossPeriod: 'Paling reaktif pada logam kiri (IA) dan nonlogam kanan (VIIA); paling tidak reaktif di tengah dan Gas Mulia (VIIIA).',
    downGroup: 'Logam (IA–IIA): makin ke bawah makin REAKTIF. Nonlogam (VIA–VIIA): makin ke atas makin REAKTIF.',
    peakNote: 'Logam paling reaktif: Cs/Fr (IA bawah). Nonlogam paling reaktif: F (VIIA atas).',
  },
  {
    id: 'titik_leleh_didih',
    name: 'Titik Leleh & Titik Didih',
    family: 'special',
    badge: 'Khusus',
    definition: 'Suhu saat zat padat meleleh menjadi cair dan saat zat cair mendidih menjadi gas.',
    acrossPeriod: 'Meningkat dari golongan IA hingga puncaknya di golongan IVA (ikatan kovalen raksasa seperti C/Si), lalu turun drastis ke VA–VIIIA.',
    downGroup: 'Logam (IA–IVA): makin ke bawah makin RENDAH. Nonlogam (VA–VIIIA): makin ke bawah makin TINGGI (gaya London menguat).',
    peakNote: 'Puncak seperiode umumnya di Golongan IVA (Karbon / Silikon) dan logam transisi tengah (seperti Tungsten W).',
  },
];

export const BILOKS_GROUPS = [
  {
    category: 'Unsur Non-Logam (IVA – VIIIA)',
    accent: '#38BDF8',
    rows: [
      { group: 'IVA (C, Si)', values: '−4 sampai +4', note: 'C dalam CH₄ (−4), CO₂ (+4)' },
      { group: 'VA (N, P, As)', values: '−3 sampai +5', note: 'N dalam NH₃ (−3), NO₃⁻ (+5)' },
      { group: 'VIA (O, S, Se)', values: '−2 sampai +6', note: 'O umumnya −2 (kecuali peroksida −1, OF₂ +2)' },
      { group: 'VIIA (F, Cl, Br, I)', values: '−1 sampai +7', note: 'F selalu −1; Cl, Br, I bisa −1, +1, +3, +5, +7' },
      { group: 'VIIIA (Gas Mulia)', values: '0', note: 'Stabil, sangat sukar membentuk senyawa' },
    ],
  },
  {
    category: 'Logam Biloks Sejenis / Tetap (IA – IIIA)',
    accent: '#F59E0B',
    rows: [
      { group: 'IA (Li, Na, K, Rb, Cs)', values: '+1', note: 'Selalu melepas 1 elektron valensi' },
      { group: 'IIA (Be, Mg, Ca, Sr, Ba)', values: '+2', note: 'Selalu melepas 2 elektron valensi' },
      { group: 'IIIA (Al, Ga)', values: '+3', note: 'Umumnya membentuk kation Al³⁺ (+3)' },
      { group: 'Khusus Ag & Zn', values: 'Ag (+1), Zn (+2)', note: 'Logam transisi yang memiliki satu jenis biloks utama' },
    ],
  },
  {
    category: 'Logam Transisi (IB – VIIIB)',
    accent: '#A855F7',
    rows: [
      { group: 'Fe (Besi)', values: '+2, +3', note: 'Fe²⁺ (fero) dan Fe³⁺ (feri)' },
      { group: 'Cu (Tembaga)', values: '+1, +2', note: 'Cu⁺ (kupro) dan Cu²⁺ (kupri)' },
      { group: 'Cr (Kromium)', values: '+2, +3, +6', note: 'Cr³⁺ hingga Cr₂O₇²⁻ (+6)' },
      { group: 'Mn (Mangan)', values: '+2, +3, +4, +6, +7', note: 'Mn²⁺, MnO₂ (+4), hingga MnO₄⁻ (+7)' },
      { group: 'Sn, Pb (Logam IVA)', values: '+2, +4', note: 'Memiliki dua bilangan oksidasi stabil' },
    ],
  },
];

export const NONMETAL_BOND_TABLE = [
  { symbol: 'C', name: 'Karbon', group: 'IVA', valence: 4, needed: 4, bonds: '4 ikatan' },
  { symbol: 'H', name: 'Hidrogen', group: 'IA (khusus)', valence: 1, needed: 1, bonds: '1 ikatan (Duplet)' },
  { symbol: 'O', name: 'Oksigen', group: 'VIA', valence: 6, needed: 2, bonds: '2 ikatan' },
  { symbol: 'N', name: 'Nitrogen', group: 'VA', valence: 5, needed: 3, bonds: '3 ikatan' },
  { symbol: 'S', name: 'Belerang', group: 'VIA', valence: 6, needed: 2, bonds: '2 ikatan (atau ekspansi 4/6)' },
  { symbol: 'P', name: 'Fosforus', group: 'VA', valence: 5, needed: 3, bonds: '3 ikatan (atau ekspansi 5)' },
  { symbol: 'F, Cl, Br, I, At', name: 'Halogen', group: 'VIIA', valence: 7, needed: 1, bonds: '1 ikatan' },
  { symbol: 'B', name: 'Boron', group: 'IIIA', valence: 3, needed: 3, bonds: '3 ikatan (oktet tak lengkap: 6 e⁻)' },
  { symbol: 'Be', name: 'Berilium', group: 'IIA', valence: 2, needed: 2, bonds: '2 ikatan (oktet tak lengkap: 4 e⁻)' },
];

export const OCTET_EXCEPTIONS = [
  {
    formula: 'BF₃',
    name: 'Boron Trifluorida',
    type: 'Oktet Tidak Lengkap (< 8 e⁻)',
    centralElectrons: '6 elektron di sekitar atom pusat B',
    explanation: 'Atom Boron hanya memiliki 3 elektron valensi sehingga setelah berikatan kovalen dengan 3 atom F baru mencapai 6 elektron (stabil tanpa memenuhi 8 elektron).',
  },
  {
    formula: 'CO',
    name: 'Karbon Monoksida',
    type: 'Ikatan Kovalen Koordinasi (Rangkap Tiga)',
    centralElectrons: 'Ikatan C≡O dengan 1 pasangan elektron disumbangkan penuh oleh O',
    explanation: 'Agar C dan O sama-sama mencapai kestabilan oktet, terbentuk ikatan rangkap tiga yang salah satunya merupakan ikatan kovalen koordinasi dari pasangan elektron bebas O.',
  },
  {
    formula: 'PCl₃ / PCl₅',
    name: 'Fosforus Klorida',
    type: 'Pasangan Elektron Bebas & Oktet Diperluas',
    centralElectrons: 'PCl₃ (8 e⁻ dengan 1 PEB) · PCl₅ (10 e⁻ oktet diperluas)',
    explanation: 'Unsur periode 3 seperti Fosforus (P) dapat membentuk PCl₃ (memenuhi oktet) maupun memperluas oktetnya hingga 10 elektron pada PCl₅ memanfaatkan orbital 3d kosong.',
  },
  {
    formula: 'N₂O',
    name: 'Dinitrogen Monoksida',
    type: 'Resonansi & Kovalen Koordinasi',
    centralElectrons: 'Struktur resonansi N≡N→O ↔ N=N=O',
    explanation: 'Atom N pusat menggunakan ikatan rangkap dan ikatan kovalen koordinasi ke atom O sehingga distribusi elektronnya mengalami resonansi.',
  },
];
