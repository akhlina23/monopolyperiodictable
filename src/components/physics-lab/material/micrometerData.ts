export type MicrometerInstrumentType = 'outside' | 'depth' | 'inside';
export type MicrometerScrewType = '0.5x50' | '1.0x100';
export type MicrometerDepthRodMm = 0 | 25 | 50 | 75;
export type MicrometerMode = 'simulate' | 'explore' | 'practice' | 'quiz';
export type MicrometerCameraPreset =
  | 'reading'
  | 'whole'
  | 'cutaway'
  | 'parallax'
  | 'labels';

export interface MicrometerDetailedReading {
  instrumentType: MicrometerInstrumentType;
  screwType: MicrometerScrewType;
  pitchMm: number; // 0.5 mm or 1.0 mm
  thimbleDivisions: number; // 50 or 100
  precisionMm: number; // 0.01 mm
  baseOffsetMm: number; // 0 for Outside, 0/25/50/75 for Depth rod, 5.0 for Inside jaws
  baseOffsetLabel: string;
  screwTravelMm: number; // 0..25 mm physical spindle travel
  zeroErrorMm: number; // -0.10 .. +0.10 mm
  observedScrewMm: number; // screwTravelMm + zeroErrorMm clamped
  msrMm: number; // Sleeve reading (whole mm or +0.5 mm for 0.5x50)
  hasHalfMm: boolean;
  csrIndex: number; // 0..49 or 0..99
  csrMm: number;
  totalObservedMm: number; // baseOffsetMm + observedScrewMm
  correctedMm: number; // baseOffsetMm + screwTravelMm
  deltaMm: number; // 0.005 mm
  krPct: number;
  accuracyPct: number;
  // Parallax optics simulation on thimble bevel step (~0.32 mm gap)
  parallaxAngleDeg: number;
  parallaxDivisionsOff: number;
  parallaxShiftMm: number;
  parallaxApparentMm: number;
}

export function formatMicroId(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return '0';
  return n.toFixed(decimals).replace('.', ',');
}

export function snapMicrometerMm(val: number): number {
  const clamped = Math.max(0, Math.min(25, val));
  return Number((Math.round(clamped * 100) / 100).toFixed(2));
}

export function computeMicrometerDetailedReading(params: {
  instrumentType: MicrometerInstrumentType;
  screwTravelMm: number;
  screwType?: MicrometerScrewType;
  depthRodMm?: MicrometerDepthRodMm;
  zeroErrorMm?: number;
  parallaxAngleDeg?: number;
}): MicrometerDetailedReading {
  const { instrumentType } = params;
  const screwType: MicrometerScrewType =
    instrumentType === 'outside' ? params.screwType ?? '0.5x50' : '0.5x50';
  const pitchMm = screwType === '1.0x100' ? 1.0 : 0.5;
  const thimbleDivisions = screwType === '1.0x100' ? 100 : 50;
  const precisionMm = 0.01;

  const baseOffsetMm =
    instrumentType === 'depth'
      ? params.depthRodMm ?? 0
      : instrumentType === 'inside'
      ? 5.0
      : 0;

  const baseOffsetLabel =
    instrumentType === 'depth'
      ? `batang ${baseOffsetMm}–${baseOffsetMm + 25} mm`
      : instrumentType === 'inside'
      ? 'rahang 5,00 mm'
      : 'standar 0–25 mm';

  const screwTravelMm = snapMicrometerMm(params.screwTravelMm);
  const zeroErrorMm = Number((params.zeroErrorMm ?? 0).toFixed(3));

  const rawObserved = Math.max(0, Math.min(25.15, screwTravelMm + zeroErrorMm));
  const observedSteps = Math.round(rawObserved * 100);
  const observedScrewMm = Number((observedSteps / 100).toFixed(2));

  const pitchSteps = Math.round(pitchMm * 100); // 50 or 100
  const pitchCount = Math.floor(observedSteps / pitchSteps);
  const msrMm = Number(((pitchCount * pitchSteps) / 100).toFixed(2));
  const hasHalfMm = screwType === '0.5x50' && pitchCount % 2 === 1;
  const csrIndex = observedSteps % thimbleDivisions;
  const csrMm = Number((csrIndex * precisionMm).toFixed(2));

  const totalObservedMm = Number((baseOffsetMm + observedScrewMm).toFixed(2));
  const correctedMm = Number((baseOffsetMm + screwTravelMm).toFixed(2));

  const deltaMm = 0.005;
  const safeDenom = Math.max(0.05, Math.abs(correctedMm));
  const krPct = (deltaMm / safeDenom) * 100;
  const accuracyPct = Math.max(0, 100 - krPct);

  // Parallax optics: vertical viewing angle over thimble bevel shifts circular scale reading
  const parallaxAngleDeg = Math.max(-25, Math.min(25, params.parallaxAngleDeg ?? 0));
  const rad = (parallaxAngleDeg * Math.PI) / 180;
  // ~0.42 mm bevel step gives ~9 divisions off at 12° (matching MechSimulator reference!)
  const rawParallaxShiftMm = 0.42 * Math.tan(rad);
  const parallaxDivisionsOff = Math.round(rawParallaxShiftMm / precisionMm);
  const parallaxShiftMm = Number((parallaxDivisionsOff * precisionMm).toFixed(2));
  const parallaxApparentMm = Number(
    Math.max(0, totalObservedMm + parallaxShiftMm).toFixed(2)
  );

  return {
    instrumentType,
    screwType,
    pitchMm,
    thimbleDivisions,
    precisionMm,
    baseOffsetMm,
    baseOffsetLabel,
    screwTravelMm,
    zeroErrorMm,
    observedScrewMm,
    msrMm,
    hasHalfMm,
    csrIndex,
    csrMm,
    totalObservedMm,
    correctedMm,
    deltaMm,
    krPct,
    accuracyPct,
    parallaxAngleDeg,
    parallaxDivisionsOff,
    parallaxShiftMm,
    parallaxApparentMm,
  };
}

/* -------------------------------------------------------------------------- */
/* Workshop Objects & Features for "Ukur Objek" (Outside, Depth, Inside)      */
/* -------------------------------------------------------------------------- */

export interface MicrometerTestObject {
  id: string;
  nameId: string;
  instrumentType: MicrometerInstrumentType;
  defaultScrewMm: number;
  minMm: number;
  maxMm: number;
  colorHex: string;
  accentHex: string;
  description: string;
}

export const MICROMETER_TEST_OBJECTS: MicrometerTestObject[] = [
  // Outside Micrometer (6 objects)
  {
    id: 'steel-ball',
    nameId: 'Bola Bearing Baja',
    instrumentType: 'outside',
    defaultScrewMm: 6.35,
    minMm: 3,
    maxMm: 14,
    colorHex: '#94A3B8',
    accentHex: '#334155',
    description: 'Mengukur diameter luar bola bearing baja presisi tinggi.',
  },
  {
    id: 'copper-wire',
    nameId: 'Kawat Tembaga',
    instrumentType: 'outside',
    defaultScrewMm: 2.48,
    minMm: 0.8,
    maxMm: 6,
    colorHex: '#F59E0B',
    accentHex: '#B45309',
    description: 'Mengukur diameter kawat penghantar tembaga hingga 0,01 mm.',
  },
  {
    id: 'metal-sheet',
    nameId: 'Pelat Aluminium',
    instrumentType: 'outside',
    defaultScrewMm: 3.76,
    minMm: 1,
    maxMm: 10,
    colorHex: '#38BDF8',
    accentHex: '#0369A1',
    description: 'Mengukur ketebalan pelat logam tipis secara merata.',
  },
  {
    id: 'coin',
    nameId: 'Koin Logam',
    instrumentType: 'outside',
    defaultScrewMm: 1.92,
    minMm: 1.2,
    maxMm: 3.5,
    colorHex: '#FBBF24',
    accentHex: '#92400E',
    description: 'Mengukur ketebalan keping koin logam standar praktikum SMA.',
  },
  {
    id: 'shaft-pin',
    nameId: 'Poros Pin Silinder',
    instrumentType: 'outside',
    defaultScrewMm: 11.64,
    minMm: 5,
    maxMm: 20,
    colorHex: '#60A5FA',
    accentHex: '#1D4ED8',
    description: 'Mengukur diameter poros baja bubut dengan akurasi mikrometer.',
  },
  {
    id: 'gauge-block',
    nameId: 'Blok Ukur (Gauge Block)',
    instrumentType: 'outside',
    defaultScrewMm: 15.0,
    minMm: 5,
    maxMm: 22,
    colorHex: '#34D399',
    accentHex: '#047857',
    description: 'Mengukur balok kalibrasi standar laboratorium metrologi.',
  },
  // Depth Micrometer (3 features)
  {
    id: 'blind-bore',
    nameId: 'Lubang Buntu (Blind Hole)',
    instrumentType: 'depth',
    defaultScrewMm: 10.96,
    minMm: 3,
    maxMm: 22,
    colorHex: '#38BDF8',
    accentHex: '#0369A1',
    description: 'Mengukur kedalaman lubang bor buntu dari permukaan rata blok.',
  },
  {
    id: 'step-shoulder',
    nameId: 'Undakan (Step / Shoulder)',
    instrumentType: 'depth',
    defaultScrewMm: 7.42,
    minMm: 2,
    maxMm: 18,
    colorHex: '#F59E0B',
    accentHex: '#B45309',
    description: 'Mengukur beda tinggi permukaan bertingkat pada komponen mesin.',
  },
  {
    id: 'keyway-slot',
    nameId: 'Alur Pasak (Keyway Slot)',
    instrumentType: 'depth',
    defaultScrewMm: 14.28,
    minMm: 4,
    maxMm: 23,
    colorHex: '#A78BFA',
    accentHex: '#6D28D9',
    description: 'Mengukur kedalaman alur pasak menggunakan batang ukur datar.',
  },
  // Inside Micrometer (3 bores)
  {
    id: 'bearing-ring',
    nameId: 'Cincin Bearing (Bore)',
    instrumentType: 'inside',
    defaultScrewMm: 10.96, // + 5.00 jaws = 15.96 mm
    minMm: 3,
    maxMm: 22,
    colorHex: '#34D399',
    accentHex: '#047857',
    description: 'Mengukur diameter dalam cincin bearing (rahang 5,00 mm + skala ulir).',
  },
  {
    id: 'cylinder-bore',
    nameId: 'Lubang Silinder',
    instrumentType: 'inside',
    defaultScrewMm: 16.45, // + 5.00 jaws = 21.45 mm
    minMm: 6,
    maxMm: 24,
    colorHex: '#60A5FA',
    accentHex: '#1D4ED8',
    description: 'Mengukur diameter internal tabung silinder mesin presisi.',
  },
  {
    id: 'precision-slot',
    nameId: 'Celah Presisi (Internal Slot)',
    instrumentType: 'inside',
    defaultScrewMm: 6.84, // + 5.00 jaws = 11.84 mm
    minMm: 2,
    maxMm: 18,
    colorHex: '#F472B6',
    accentHex: '#BE185D',
    description: 'Mengukur lebar celah internal sejajar dengan ujung rahang karbida.',
  },
];

/* -------------------------------------------------------------------------- */
/* Complete Parts Encyclopedia Datasets (Outside: 10, Depth: 9, Inside: 8)    */
/* -------------------------------------------------------------------------- */

export interface MicrometerPartInfo {
  id: number;
  nameId: string;
  nameEn: string;
  category: 'Rangka & Kontak' | 'Skala' | 'Mekanisme Ulir';
  shortDesc: string;
  detailedDesc: string;
  usageStep: string;
  accuracyTip: string;
  badgeX: number;
  badgeY: number;
  anchors: Array<{ x: number; y: number }>;
}

export const OUTSIDE_MICROMETER_PARTS: MicrometerPartInfo[] = [
  {
    id: 1,
    nameId: 'Rangka C (Frame + Insulator Carbon Fiber)',
    nameEn: 'C-Frame / Bow',
    category: 'Rangka & Kontak',
    shortDesc: 'Rangka baja berbentuk huruf C kaku dengan pelat isolator panas carbon fiber.',
    detailedDesc:
      'Rangka berbentuk huruf C menopang landasan (anvil) dan selubung ulir agar tetap sejajar sempurna. Dilengkapi pelat isolator termal (serat karbon / komposit) agar panas dari genggaman tangan tidak memuaikan rangka logam selama pengukuran mikro.',
    usageStep: 'Pegang bagian pelat isolator pada rangka C menggunakan jari manis dan kelingking agar stabil.',
    accuracyTip: 'Hindari memegang langsung bagian logam rangka dalam waktu lama karena pemuaian termal 1 °C dapat mengubah akurasi mikron.',
    badgeX: 72,
    badgeY: 160,
    anchors: [{ x: 102, y: 215 }],
  },
  {
    id: 2,
    nameId: 'Landasan / Poros Tetap (Anvil)',
    nameEn: 'Anvil',
    category: 'Rangka & Kontak',
    shortDesc: 'Ujung kontak diam berlapis karbida tempat benda uji disandarkan.',
    detailedDesc:
      'Poros tetap (anvil) terpasang permanen di ujung kiri rangka C dengan permukaan ukur datar berlapis tungsten karbida yang sangat keras dan tahan aus. Berfungsi sebagai titik nol acuan untuk menjepit benda.',
    usageStep: 'Tempelkan salah satu sisi benda uji rata pada permukaan anvil sebelum memutar poros geser.',
    accuracyTip: 'Lap permukaan anvil dengan kertas bersih sebelum mengukur; sehelai debu setebal 0,02 mm dapat merusak hasil ukur.',
    badgeX: 162,
    badgeY: 100,
    anchors: [{ x: 196, y: 158 }],
  },
  {
    id: 3,
    nameId: 'Poros Geser (Spindle)',
    nameEn: 'Spindle',
    category: 'Mekanisme Ulir',
    shortDesc: 'Batang silinder presisi yang maju-mundur 0,5 mm tiap 1 putaran penuh thimble.',
    detailedDesc:
      'Poros geser (spindle) adalah batang baja pengerasan presisi yang terhubung langsung dengan ulir mikrometer di dalam selubung. Saat thimble diputar 1 putaran penuh (50 skala), poros ini bergerak aksial tepat 0,50 mm menuju atau menjauhi anvil.',
    usageStep: 'Dekatkan ujung spindle ke benda menggunakan thimble, lalu selesaikan kontak menggunakan ratchet stop.',
    accuracyTip: 'Jangan pernah menggeser benda ketika spindle masih menjepit karena dapat menggores permukaan karbida.',
    badgeX: 282,
    badgeY: 100,
    anchors: [{ x: 296, y: 168 }],
  },
  {
    id: 4,
    nameId: 'Tuas & Mur Pengunci (Lock Lever / Lock Nut)',
    nameEn: 'Spindle Lock',
    category: 'Mekanisme Ulir',
    shortDesc: 'Tuas pengunci untuk menahan poros geser agar bacaan tidak berubah saat diamati.',
    detailedDesc:
      'Mekanisme pengunci (berupa tuas eksentrik atau cincin berulir knurl) menekan selongsong penjepit poros geser. Klik langsung tuas pengunci pada simulator ini untuk mengunci atau membuka gerak spindle.',
    usageStep: 'Putar/klik tuas pengunci setelah benda terjepit lembut agar posisi skala aman ketika alat dilepas atau dibaca.',
    accuracyTip: 'Selalu buka kunci terlebih dahulu sebelum memutar thimble agar ulir presisi internal tidak rusak.',
    badgeX: 378,
    badgeY: 100,
    anchors: [{ x: 388, y: 156 }],
  },
  {
    id: 5,
    nameId: 'Skala Utama (Main Scale — Atas 1 mm & Bawah 0,5 mm)',
    nameEn: 'Main Scale',
    category: 'Skala',
    shortDesc: 'Garis ukur milimeter atas (0, 1, 2...) dan garis setengah milimeter bawah (+0,5 mm).',
    detailedDesc:
      'Terukir permanen pada selubung utama (sleeve). Garis bagian atas menunjukkan kelipatan 1,0 mm sedangkan garis bagian bawah tepat di tengah-tengahnya menunjukkan tambahan +0,5 mm (untuk ulir pitch 0,5 mm).',
    usageStep: 'Baca garis terakhir yang terlihat tepat di sebelah kiri tepi miring thimble (perhatikan apakah garis bawah +0,5 mm sudah muncul!).',
    accuracyTip: 'Kesalahan tersering di ujian Fisika adalah melewatkan garis bawah +0,5 mm tepat sebelum tepi thimble.',
    badgeX: 460,
    badgeY: 100,
    anchors: [{ x: 472, y: 158 }],
  },
  {
    id: 6,
    nameId: 'Selubung Utama (Sleeve / Barrel)',
    nameEn: 'Sleeve / Barrel',
    category: 'Skala',
    shortDesc: 'Tabung silinder diam berfinishing satin chrome tempat terukirnya skala utama & garis datum.',
    detailedDesc:
      'Selubung tetap (sleeve/barrel) membungkus mur ulir presisi di dalamnya. Permukaannya diberi lapisan krom satin anti-silau agar pantulan lampu bengkel tidak menyulitkan pembacaan skala.',
    usageStep: 'Amati selubung secara tegak lurus terhadap garis datum untuk menghindari kesalahan paralaks.',
    accuracyTip: 'Jaga kebersihan celah antara sleeve dan tepi miring thimble dari oli berlebih atau serbuk besi.',
    badgeX: 506,
    badgeY: 264,
    anchors: [{ x: 486, y: 204 }],
  },
  {
    id: 7,
    nameId: 'Garis Datum / Garis Acuan (Datum / Index Line)',
    nameEn: 'Datum Line',
    category: 'Skala',
    shortDesc: 'Garis horizontal tengah pada sleeve yang menjadi acuan pembacaan skala putar.',
    detailedDesc:
      'Garis datum (index line) membelah skala utama atas (1 mm) dan bawah (0,5 mm) secara horizontal. Garis skala putar pada thimble yang tepat segaris dengan garis datum inilah yang dibaca sebagai nilai Skala Putar (CSR / SN).',
    usageStep: 'Cocokkan tepat di mana garis datum horizontal bertemu dengan garis skala melingkar pada thimble.',
    accuracyTip: 'Sejajarkan mata tepat setinggi garis datum; melihat dari atas atau bawah memicu galat paralaks hingga beberapa strip (0,05–0,10 mm).',
    badgeX: 558,
    badgeY: 100,
    anchors: [{ x: 544, y: 178 }],
  },
  {
    id: 8,
    nameId: 'Selubung Putar (Thimble)',
    nameEn: 'Thimble',
    category: 'Mekanisme Ulir',
    shortDesc: 'Silinder berulir knurl yang diputar untuk menggerakkan poros geser maju/mundur.',
    detailedDesc:
      'Thimble terpasang kaku pada ujung belakang poros geser dan berputar mengelilingi sleeve. Bagian belakangnya bertekstur knurl (gerigi) untuk pegangan jari, sedangkan ujung depannya tirus (bevel) mendekati permukaan sleeve untuk meminimalkan paralaks.',
    usageStep: 'Putar thimble searah jarum jam untuk menutup celah mendekati benda, atau berlawanan untuk membuka.',
    accuracyTip: 'Gunakan thimble hanya untuk mendekatkan poros; gunakan ratchet stop saat poros mulai menyentuh benda.',
    badgeX: 626,
    badgeY: 84,
    anchors: [{ x: 626, y: 140 }],
  },
  {
    id: 9,
    nameId: 'Skala Putar / Nonius (Circular / Thimble Scale)',
    nameEn: 'Circular Scale',
    category: 'Skala',
    shortDesc: 'Skala melingkar 50 bagian (atau 100 bagian) bernilai 0,01 mm per strip.',
    detailedDesc:
      'Terukir melingkar di ujung tirus thimble. Pada mikrometer standar (pitch 0,5 mm), kelilingnya dibagi 50 bagian sehingga 1 strip = 0,5 mm / 50 = 0,01 mm. Pada tipe 1 mm × 100, keliling dibagi 100 bagian dengan NST tetap 0,01 mm.',
    usageStep: 'Baca angka skala putar yang sejajar dengan garis datum, lalu kalikan dengan NST (0,01 mm).',
    accuracyTip: 'Perhatikan arah pertambahan angka skala putar (0 → 5 → 10 ... → 45 → 0) agar tidak salah membaca di sekitar angka 0 atau 45.',
    badgeX: 576,
    badgeY: 274,
    anchors: [{ x: 576, y: 214 }],
  },
  {
    id: 10,
    nameId: 'Pemutar Halus / Roda Gigi Pembatas Gaya (Ratchet Stop)',
    nameEn: 'Ratchet Stop',
    category: 'Mekanisme Ulir',
    shortDesc: 'Kenop kopling selip di ujung belakang yang berbunyi "klik" saat tekanan ukur ideal tercapai.',
    detailedDesc:
      'Ratchet stop memiliki mekanisme pegas pembatas torsi (biasanya 5–10 N). Begitu poros menyentuh benda dengan gaya ideal, ratchet akan selip berbunyi "klik" sehingga hasil pengukuran konsisten antar pengamat dan mencegah deformasi benda.',
    usageStep: 'Putar ratchet stop perlahan hingga terdengar 2–3 kali bunyi "klik" halus sebagai tanda kontak optimal.',
    accuracyTip: 'Memutar langsung bagian thimble besar saat menjepit dapat memberikan gaya berlebih dan merusak akurasi 0,01–0,03 mm.',
    badgeX: 716,
    badgeY: 102,
    anchors: [{ x: 706, y: 162 }],
  },
];

export const DEPTH_MICROMETER_PARTS: MicrometerPartInfo[] = [
  {
    id: 1,
    nameId: 'Landasan Datar (Base Block)',
    nameEn: 'Hardened Base',
    category: 'Rangka & Kontak',
    shortDesc: 'Balok baja datar yang diletakkan rata di atas bibir lubang/undakan.',
    detailedDesc:
      'Base block adalah balok baja keras yang digerinda rata dengan presisi tinggi sebagai bidang referensi nol di permukaan atas lubang, alur, atau undakan yang diukur kedalamannya.',
    usageStep: 'Tekan landasan datar dengan kedua jari agar menempel rapat pada permukaan bibir lubang tanpa miring.',
    accuracyTip: 'Pastikan permukaan benda di sekitar lubang bebas dari geram (burr) agar base tidak terangkat.',
    badgeX: 256,
    badgeY: 298,
    anchors: [{ x: 204, y: 260 }],
  },
  {
    id: 2,
    nameId: 'Bidang Referensi Bawah (Measuring Face)',
    nameEn: 'Base Measuring Face',
    category: 'Rangka & Kontak',
    shortDesc: 'Permukaan kontak super rata yang menjadi bidang acuan kedalaman 0,00 mm.',
    detailedDesc:
      'Sisi bawah landasan yang dikeraskan dan di-lapping hingga kerataan mikrometer. Ketika ujung batang ukur rata dengan permukaan ini, pembacaan alat tepat 0,00 mm (pada batang 0–25 mm).',
    usageStep: 'Letakkan bidang referensi ini rata melintasi mulut lubang atau tepi undakan.',
    accuracyTip: 'Bersihkan bidang referensi dengan kain bebas serat sebelum tiap pengukuran.',
    badgeX: 112,
    badgeY: 292,
    anchors: [{ x: 174, y: 250 }],
  },
  {
    id: 3,
    nameId: 'Batang Ukur Kedalaman (Interchangeable Measuring Rod)',
    nameEn: 'Measuring Rod',
    category: 'Rangka & Kontak',
    shortDesc: 'Batang presisi yang dapat diganti (0–25, 25–50, 50–75, 75–100 mm) untuk menjangkau dasar lubang.',
    detailedDesc:
      'Batang baja silinder keras yang menonjol keluar dari landasan menuju dasar lubang. Karena langkah ulir mikrometer adalah 25 mm, batang ukur dapat ditukar sesuai rentang kedalaman (offset 0, 25, 50, atau 75 mm).',
    usageStep: 'Pilih panjang batang sesuai perkiraan kedalaman, lalu turunkan batang hingga ujungnya menyentuh dasar lubang.',
    accuracyTip: 'Selalu tambahkan nilai offset batang (mis. +25 mm atau +50 mm) ke hasil bacaan skala ulir!',
    badgeX: 90,
    badgeY: 112,
    anchors: [{ x: 122, y: 174 }],
  },
  {
    id: 4,
    nameId: 'Klem Pengunci Batang (Lock Clamp)',
    nameEn: 'Locking Clamp',
    category: 'Mekanisme Ulir',
    shortDesc: 'Pengunci untuk menahan batang ukur setelah menyentuh dasar lubang.',
    detailedDesc:
      'Mengunci posisi poros ulir dan batang ukur sehingga alat dapat diangkat dari lubang sempit untuk dibaca di tempat terang tanpa menggeser hasil pengukuran.',
    usageStep: 'Aktifkan klem pengunci tepat setelah ratchet berbunyi klik di dasar lubang.',
    accuracyTip: 'Lepas kunci sebelum menarik balik batang ukur ke posisi nol.',
    badgeX: 254,
    badgeY: 96,
    anchors: [{ x: 254, y: 152 }],
  },
  {
    id: 5,
    nameId: 'Selubung Utama (Sleeve)',
    nameEn: 'Sleeve / Barrel',
    category: 'Skala',
    shortDesc: 'Tabung skala tetap dengan penomoran terbalik (kanan ke kiri: 0 → 5 → 10 → 25).',
    detailedDesc:
      'Berbeda dengan mikrometer luar, pada mikrometer kedalaman thimble menutupi angka skala utama seiring batang semakin memanjang. Oleh karena itu angka skala utama bertambah dari kanan ke kiri (0 di kanan, 25 di kiri).',
    usageStep: 'Amati angka terakhir yang BARU SAJA TERTUTUP / tepat di tepi thimble dari kanan ke kiri.',
    accuracyTip: 'Perhatikan arah pembacaan terbalik! Jika tepi thimble lewat sedikit dari angka 10 menuju 11, berarti SU = 10,0 atau 10,5 mm.',
    badgeX: 404,
    badgeY: 294,
    anchors: [{ x: 404, y: 204 }],
  },
  {
    id: 6,
    nameId: 'Skala Utama Terbalik (Reverse Main Scale)',
    nameEn: 'Reverse Main Scale',
    category: 'Skala',
    shortDesc: 'Garis 1 mm atas & 0,5 mm bawah yang dibaca dari kanan ke kiri (0 ke 25 mm).',
    detailedDesc:
      'Graduasi terbalik dirancang agar semakin dalam batang turun (thimble bergerak ke kiri), angka kedalaman yang dibaca semakin besar secara langsung tanpa pengurangan manual.',
    usageStep: 'Hitung mundur dari 0 di kanan ke kiri hingga tepi miring thimble.',
    accuracyTip: 'Cek apakah garis 0,5 mm di sisi bawah sudah tertutup atau masih tepat terlihat di tepi thimble.',
    badgeX: 374,
    badgeY: 92,
    anchors: [{ x: 438, y: 162 }],
  },
  {
    id: 7,
    nameId: 'Selubung Putar (Thimble)',
    nameEn: 'Thimble',
    category: 'Mekanisme Ulir',
    shortDesc: 'Silinder putar penggerak batang kedalaman dengan keliling 50 skala (0,01 mm/strip).',
    detailedDesc:
      'Memutar thimble ke arah menurunkannya mendorong batang ukur semakin dalam melewati landasan. Satu putaran penuh menambah kedalaman tepat 0,50 mm.',
    usageStep: 'Putar perlahan sambil menahan landasan agar tetap menempel rata di bibir lubang.',
    accuracyTip: 'Jangan sampai tekanan batang mengangkat landasan dari permukaan lubang!',
    badgeX: 608,
    badgeY: 288,
    anchors: [{ x: 608, y: 214 }],
  },
  {
    id: 8,
    nameId: 'Skala Putar Melingkar (Circular Scale)',
    nameEn: 'Circular Scale',
    category: 'Skala',
    shortDesc: '50 strip skala melingkar bernilai 0,01 mm per strip sejajar garis datum.',
    detailedDesc:
      'Memberikan ketelitian seperseratus milimeter (0,01 mm) pada pengukuran kedalaman lubang buntu, alur pasak, dan undakan presisi.',
    usageStep: 'Baca strip skala putar yang segaris dengan garis datum horizontal pada sleeve.',
    accuracyTip: 'Total kedalaman = Offset Batang + SU + (SP × 0,01 mm).',
    badgeX: 526,
    badgeY: 92,
    anchors: [{ x: 552, y: 146 }],
  },
  {
    id: 9,
    nameId: 'Pemutar Halus (Ratchet Stop)',
    nameEn: 'Ratchet Stop',
    category: 'Mekanisme Ulir',
    shortDesc: 'Pembatas torsi agar ujung batang menyentuh dasar lubang tanpa mengangkat landasan.',
    detailedDesc:
      'Sangat krusial pada mikrometer kedalaman karena gaya berlebih dari tangan akan dengan mudah membuat landasan (base) terangkat dari permukaan benda sehingga pembacaan menjadi terlalu besar.',
    usageStep: 'Gunakan ratchet stop untuk sentuhan akhir hingga klik 2–3 kali.',
    accuracyTip: 'Pertahankan tekanan merata pada base dengan tangan kiri saat memutar ratchet dengan tangan kanan.',
    badgeX: 716,
    badgeY: 264,
    anchors: [{ x: 690, y: 186 }],
  },
];

export const INSIDE_MICROMETER_PARTS: MicrometerPartInfo[] = [
  {
    id: 1,
    nameId: 'Rahang Ukur Dalam Karbida (Carbide Measuring Jaws)',
    nameEn: 'Carbide Inside Jaws',
    category: 'Rangka & Kontak',
    shortDesc: 'Sepasang rahang tipe kaliper (tetap + gerak) dengan lebar minimum 5,00 mm.',
    detailedDesc:
      'Kedua rahang paralel memiliki ujung kontak melengkung berlapis karbida yang menghadap keluar. Saat menutup rapat (skala ulir 0,00 mm), ketebalan gabungan kedua rahang tepat 5,00 mm sehingga rentang ukurnya 5–30 mm.',
    usageStep: 'Masukkan kedua rahang dalam keadaan tertutup ke dalam lubang/pipa, lalu buka hingga keduanya menyentuh dinding dalam.',
    accuracyTip: 'Selalu tambahkan lebar dasar rahang (+5,00 mm) ke hasil skala ulir: Bore = 5,00 + SU + (SP × 0,01).',
    badgeX: 196,
    badgeY: 72,
    anchors: [
      { x: 152, y: 108 },
      { x: 280, y: 108 },
    ],
  },
  {
    id: 2,
    nameId: 'Kepala Rahang Gerak (Moving Jaw Carriage)',
    nameEn: 'Moving Jaw Head',
    category: 'Rangka & Kontak',
    shortDesc: 'Dudukan rahang kiri yang bergerak menjauhi rahang tetap saat thimble diputar.',
    detailedDesc:
      'Terhubung ke ujung poros geser (spindle) untuk menggerakkan rahang ukur dalam kiri secara sejajar dengan rahang tetap.',
    usageStep: 'Pastikan rahang gerak meluncur mulus tanpa menyangkut di tepi lubang.',
    accuracyTip: 'Goyangkan alat sedikit secara radial dan aksial untuk memastikan alat membaca diameter maksimum sejati.',
    badgeX: 98,
    badgeY: 256,
    anchors: [{ x: 132, y: 186 }],
  },
  {
    id: 3,
    nameId: 'Poros Geser Internal (Spindle)',
    nameEn: 'Spindle',
    category: 'Mekanisme Ulir',
    shortDesc: 'Poros pemandu presisi penghubung mekanisme ulir dengan rahang gerak.',
    detailedDesc:
      'Menyalurkan gerakan aksial 0,50 mm per putaran thimble ke rahang gerak dengan kelurusan presisi tinggi.',
    usageStep: 'Buka secara perlahan agar kedua rahang menyentuh dinding dalam dengan lembut.',
    accuracyTip: 'Jangan memaksa membuka rahang melebihi diameter lubang karena dapat membengkokkan ujung karbida.',
    badgeX: 214,
    badgeY: 274,
    anchors: [{ x: 214, y: 178 }],
  },
  {
    id: 4,
    nameId: 'Sekrup / Tuas Pengunci (Lock Clamp)',
    nameEn: 'Spindle Lock',
    category: 'Mekanisme Ulir',
    shortDesc: 'Pengunci posisi rahang agar hasil ukur bore tidak bergeser saat alat ditarik keluar.',
    detailedDesc:
      'Mengunci rahang pada posisi diameter dalam yang tepat sehingga mikrometer dapat dikeluarkan dari lubang untuk dibaca secara nyaman.',
    usageStep: 'Kunci sekrup setelah menemukan diameter maksimum di dalam lubang.',
    accuracyTip: 'Buka kunci sebelum menutup rahang kembali.',
    badgeX: 334,
    badgeY: 294,
    anchors: [{ x: 292, y: 218 }],
  },
  {
    id: 5,
    nameId: 'Selubung Utama (Sleeve)',
    nameEn: 'Sleeve / Barrel',
    category: 'Skala',
    shortDesc: 'Silinder skala tetap dengan graduasi terbalik (0 di kanan, 25 di kiri).',
    detailedDesc:
      'Menampilkan skala utama terbalik dari 0 mm hingga 25 mm. Ditambah lebar minimum rahang 5,00 mm, total rentang pengukuran alat mencapai 5,00–30,00 mm.',
    usageStep: 'Baca skala utama terbalik pada tepi thimble (0 di kanan ke 25 di kiri).',
    accuracyTip: 'Jangan lupa memeriksa garis bawah +0,5 mm sebelum menambahkan skala putar.',
    badgeX: 416,
    badgeY: 294,
    anchors: [{ x: 416, y: 204 }],
  },
  {
    id: 6,
    nameId: 'Skala Utama Terbalik (Reverse Main Scale)',
    nameEn: 'Reverse Main Scale',
    category: 'Skala',
    shortDesc: 'Graduasi 1 mm & 0,5 mm yang menunjukkan tambahan bukaan di atas 5,00 mm.',
    detailedDesc:
      'Setiap 1 mm pergeseran thimble ke kiri menambah diameter bukaan rahang tepat 1,00 mm.',
    usageStep: 'Catat nilai SU (MSR) dari garis terakhir yang tepat dilewati tepi thimble.',
    accuracyTip: 'Bore total = 5,00 mm (rahang) + SU + (SP × 0,01 mm).',
    badgeX: 374,
    badgeY: 96,
    anchors: [{ x: 438, y: 162 }],
  },
  {
    id: 7,
    nameId: 'Selubung & Skala Putar (Thimble)',
    nameEn: 'Thimble & Circular Scale',
    category: 'Mekanisme Ulir',
    shortDesc: 'Silinder putar 50 strip (NST 0,01 mm) pengatur bukaan rahang dalam.',
    detailedDesc:
      'Memutar thimble ke kiri membuka kedua rahang karbida. Tepi miringnya memiliki 50 garis skala putar untuk membaca fraksi 0,01 mm.',
    usageStep: 'Baca angka skala putar yang segaris dengan garis datum horizontal.',
    accuracyTip: 'Amati tegak lurus terhadap garis datum untuk menghilangkan paralaks.',
    badgeX: 616,
    badgeY: 300,
    anchors: [{ x: 616, y: 214 }],
  },
  {
    id: 8,
    nameId: 'Pemutar Halus (Ratchet Stop)',
    nameEn: 'Ratchet Stop',
    category: 'Mekanisme Ulir',
    shortDesc: 'Kopling pembatas torsi agar tekanan rahang pada dinding lubang tetap konstan.',
    detailedDesc:
      'Menjamin kedua ujung rahang menyentuh dinding bagian dalam lubang/pipa dengan tekanan standar tanpa merusak permukaan benda uji.',
    usageStep: 'Putar ratchet stop hingga bunyi klik lembut 2–3 kali saat rahang menyentuh dinding bore.',
    accuracyTip: 'Gunakan hanya ratchet saat sentuhan akhir untuk pengulangan hasil yang konsisten.',
    badgeX: 716,
    badgeY: 280,
    anchors: [{ x: 690, y: 186 }],
  },
];

export function getMicrometerPartsByType(
  type: MicrometerInstrumentType
): MicrometerPartInfo[] {
  if (type === 'depth') return DEPTH_MICROMETER_PARTS;
  if (type === 'inside') return INSIDE_MICROMETER_PARTS;
  return OUTSIDE_MICROMETER_PARTS;
}
