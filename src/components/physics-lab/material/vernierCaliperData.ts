export type VernierPrecisionMm = 0.1 | 0.05 | 0.02;
export type VernierUnit = 'mm' | 'cm';
export type VernierMode = 'simulate' | 'explore' | 'practice' | 'quiz';
export type VernierCameraPreset = 'reading' | 'whole' | 'measure' | 'parallax' | 'labels';
export type MeasureZone = 'outside' | 'inside' | 'depth';

export interface VernierDetailedReading {
  trueValueMm: number;
  observedMm: number;
  precisionMm: VernierPrecisionMm;
  divisions: number; // 10 (0.1 mm), 20 (0.05 mm), 50 (0.02 mm)
  vernierSpanMm: number; // 9 mm (10 div), 19 mm (20 div), 49 mm (50 div)
  vernierStepMm: number; // 0.9 mm, 0.95 mm, 0.98 mm
  zeroErrorMm: number;
  msrMm: number;
  vsrIndex: number;
  vsrSubLabel: string;
  vsrMm: number;
  totalObservedMm: number;
  correctedMm: number;
  deltaMm: number;
  krPct: number;
  accuracyPct: number;
  // Parallax optics simulation (step height between bevel edge and beam ~ 0.65 mm)
  parallaxAngleDeg: number;
  parallaxShiftMm: number;
  parallaxApparentMm: number;
  parallaxDivisionsOff: number;
}

export function getVernierScaleConfig(precisionMm: VernierPrecisionMm): {
  divisions: number;
  vernierSpanMm: number;
  vernierStepMm: number;
  decimalsMm: number;
  decimalsCm: number;
  labelId: string;
} {
  if (precisionMm === 0.02) {
    return {
      divisions: 50,
      vernierSpanMm: 49,
      vernierStepMm: 49 / 50, // 0.98 mm
      decimalsMm: 2,
      decimalsCm: 3,
      labelId: '0,02 mm (50 strip · Standar Bengkel Presisi)',
    };
  }
  if (precisionMm === 0.05) {
    return {
      divisions: 20,
      vernierSpanMm: 19,
      vernierStepMm: 19 / 20, // 0.95 mm
      decimalsMm: 2,
      decimalsCm: 3,
      labelId: '0,05 mm (20 strip · Teknik Mesin)',
    };
  }
  return {
    divisions: 10,
    vernierSpanMm: 9,
    vernierStepMm: 0.9,
    decimalsMm: 1,
    decimalsCm: 2,
    labelId: '0,1 mm / 0,01 cm (10 strip · Standar Fisika SMA)',
  };
}

export function snapToPrecision(valueMm: number, precisionMm: VernierPrecisionMm): number {
  const clamped = Math.max(0, Math.min(110, valueMm));
  const steps = Math.round(clamped / precisionMm);
  return Number((steps * precisionMm).toFixed(4));
}

export function formatIdNumber(n: number, decimals: number): string {
  if (!Number.isFinite(n)) return '0';
  return n.toFixed(decimals).replace('.', ',');
}

export function computeVernierDetailedReading(params: {
  trueValueMm: number;
  precisionMm: VernierPrecisionMm;
  zeroErrorMm?: number;
  parallaxAngleDeg?: number;
}): VernierDetailedReading {
  const { precisionMm } = params;
  const cfg = getVernierScaleConfig(precisionMm);
  const zeroErrorMm = Number((params.zeroErrorMm ?? 0).toFixed(4));
  const trueValueMm = snapToPrecision(params.trueValueMm, precisionMm);

  // Observed scale position when jaw sits at trueValueMm with zeroErrorMm offset
  const rawObserved = Math.max(0, Math.min(115, trueValueMm + zeroErrorMm));
  const observedSteps = Math.round(rawObserved / precisionMm);
  const totalObservedMm = Number((observedSteps * precisionMm).toFixed(4));

  const msrMm = Math.floor(totalObservedMm + 1e-7);
  const vsrIndex = ((observedSteps % cfg.divisions) + cfg.divisions) % cfg.divisions;
  const vsrMm = Number((vsrIndex * precisionMm).toFixed(4));

  let vsrSubLabel = `garis ke-${vsrIndex}`;
  if (precisionMm === 0.02) {
    const majorNum = Math.floor(vsrIndex / 5);
    const subDiv = vsrIndex % 5;
    vsrSubLabel =
      subDiv === 0 ? `tepat angka ${majorNum}` : `angka ${majorNum} + ${subDiv} strip`;
  } else if (precisionMm === 0.05) {
    const majorNum = Math.floor(vsrIndex / 2);
    const subDiv = vsrIndex % 2;
    vsrSubLabel =
      subDiv === 0 ? `tepat angka ${majorNum}` : `angka ${majorNum} + ${subDiv} strip`;
  } else {
    vsrSubLabel = `angka ${vsrIndex} pada nonius`;
  }

  const correctedMm = Number((totalObservedMm - zeroErrorMm).toFixed(4));
  const deltaMm = Number((precisionMm / 2).toFixed(4));
  const safeDenom = Math.max(0.05, Math.abs(correctedMm));
  const krPct = (deltaMm / safeDenom) * 100;
  const accuracyPct = Math.max(0, 100 - krPct);

  // Realistic Parallax error: physical bevel thickness (~0.24 mm gap between vernier and main scale)
  const parallaxAngleDeg = Math.max(-25, Math.min(25, params.parallaxAngleDeg ?? 0));
  const rad = (parallaxAngleDeg * Math.PI) / 180;
  const rawParallaxShiftMm = 0.26 * Math.tan(rad);
  const parallaxDivisionsOff = Math.round(rawParallaxShiftMm / precisionMm);
  const parallaxShiftMm = Number((parallaxDivisionsOff * precisionMm).toFixed(4));
  const parallaxApparentMm = Number(
    Math.max(0, totalObservedMm + parallaxShiftMm).toFixed(4)
  );

  return {
    trueValueMm,
    observedMm: totalObservedMm,
    precisionMm,
    divisions: cfg.divisions,
    vernierSpanMm: cfg.vernierSpanMm,
    vernierStepMm: cfg.vernierStepMm,
    zeroErrorMm,
    msrMm,
    vsrIndex,
    vsrSubLabel,
    vsrMm,
    totalObservedMm,
    correctedMm,
    deltaMm,
    krPct,
    accuracyPct,
    parallaxAngleDeg,
    parallaxShiftMm,
    parallaxApparentMm,
    parallaxDivisionsOff,
  };
}

/* -------------------------------------------------------------------------- */
/* 12 Workshop Objects for "Ukur Objek" (Outside, Inside, Depth)              */
/* -------------------------------------------------------------------------- */

export interface VernierTestObject {
  id: string;
  nameId: string;
  nameEn: string;
  zone: MeasureZone;
  zoneLabel: string;
  defaultSizeMm: number;
  minMm: number;
  maxMm: number;
  colorHex: string;
  accentHex: string;
  description: string;
}

export const VERNIER_TEST_OBJECTS: VernierTestObject[] = [
  {
    id: 'bar',
    nameId: 'Batang Baja',
    nameEn: 'Bar',
    zone: 'outside',
    zoneLabel: 'Rahang Luar',
    defaultSizeMm: 42.4,
    minMm: 22,
    maxMm: 78,
    colorHex: '#60A5FA',
    accentHex: '#1D4ED8',
    description: 'Mengukur panjang batang logam persegi menggunakan Rahang Luar.',
  },
  {
    id: 'cylinder-v',
    nameId: 'Silinder Tegak',
    nameEn: 'Cylinder ↕',
    zone: 'outside',
    zoneLabel: 'Rahang Luar',
    defaultSizeMm: 28.6,
    minMm: 14,
    maxMm: 54,
    colorHex: '#F59E0B',
    accentHex: '#B45309',
    description: 'Mengukur diameter luar tabung kuningan tegak menggunakan Rahang Luar.',
  },
  {
    id: 'cylinder-h',
    nameId: 'Silinder Rebah',
    nameEn: 'Cylinder ↔',
    zone: 'outside',
    zoneLabel: 'Rahang Luar',
    defaultSizeMm: 56.2,
    minMm: 28,
    maxMm: 82,
    colorHex: '#38BDF8',
    accentHex: '#0369A1',
    description: 'Mengukur panjang sumbu silinder rebah dengan jepitan rata Rahang Luar.',
  },
  {
    id: 'ball',
    nameId: 'Bola Baja',
    nameEn: 'Ball',
    zone: 'outside',
    zoneLabel: 'Rahang Luar',
    defaultSizeMm: 24.8,
    minMm: 12,
    maxMm: 46,
    colorHex: '#E2E8F0',
    accentHex: '#475569',
    description: 'Mengukur diameter luar kelereng / bola bearing presisi.',
  },
  {
    id: 'cube',
    nameId: 'Kubus Aluminium',
    nameEn: 'Cube',
    zone: 'outside',
    zoneLabel: 'Rahang Luar',
    defaultSizeMm: 31.5,
    minMm: 16,
    maxMm: 52,
    colorHex: '#34D399',
    accentHex: '#047857',
    description: 'Mengukur panjang rusuk kubus logam untuk menentukan volume & massa jenis.',
  },
  {
    id: 'hex-nut',
    nameId: 'Mur Heksagonal',
    nameEn: 'Hex nut',
    zone: 'outside',
    zoneLabel: 'Rahang Luar',
    defaultSizeMm: 19.2,
    minMm: 12,
    maxMm: 40,
    colorHex: '#A78BFA',
    accentHex: '#6D28D9',
    description: 'Mengukur lebar antar-sisi datar (across flats) mur segienam M12.',
  },
  {
    id: 'drill',
    nameId: 'Mata Bor',
    nameEn: 'Drill',
    zone: 'outside',
    zoneLabel: 'Rahang Luar',
    defaultSizeMm: 12.6,
    minMm: 6,
    maxMm: 24,
    colorHex: '#94A3B8',
    accentHex: '#334155',
    description: 'Mengukur diameter tangkai mata bor untuk memilih ukuran chuck yang pas.',
  },
  {
    id: 'plate',
    nameId: 'Pelat Logam',
    nameEn: 'Plate',
    zone: 'outside',
    zoneLabel: 'Rahang Luar',
    defaultSizeMm: 6.4,
    minMm: 3,
    maxMm: 18,
    colorHex: '#FB7185',
    accentHex: '#BE123C',
    description: 'Mengukur ketebalan pelat baja tipis di bagian datar Rahang Luar.',
  },
  {
    id: 'ring',
    nameId: 'Cincin / Pipa',
    nameEn: 'Ring',
    zone: 'inside',
    zoneLabel: 'Rahang Dalam',
    defaultSizeMm: 34.4,
    minMm: 16,
    maxMm: 64,
    colorHex: '#FBBF24',
    accentHex: '#92400E',
    description: 'Mengukur diameter dalam cincin/pipa menggunakan ujung pisau Rahang Dalam atas.',
  },
  {
    id: 'blind-hole',
    nameId: 'Lubang Buntu',
    nameEn: 'Blind hole',
    zone: 'depth',
    zoneLabel: 'Tangkai Kedalaman',
    defaultSizeMm: 38.2,
    minMm: 14,
    maxMm: 68,
    colorHex: '#2DD4BF',
    accentHex: '#0F766E',
    description: 'Mengukur kedalaman lubang buntu menggunakan Tangkai Kedalaman di ekor batang.',
  },
  {
    id: 'counterbore',
    nameId: 'Lubang Bertingkat',
    nameEn: "C'bore",
    zone: 'depth',
    zoneLabel: 'Tangkai Kedalaman',
    defaultSizeMm: 22.8,
    minMm: 10,
    maxMm: 52,
    colorHex: '#818CF8',
    accentHex: '#4338CA',
    description: 'Mengukur kedalaman undakan lubang baut (counterbore) dengan bilah kedalaman.',
  },
  {
    id: 'slot',
    nameId: 'Alur / Slot',
    nameEn: 'Slot',
    zone: 'depth',
    zoneLabel: 'Tangkai Kedalaman',
    defaultSizeMm: 18.6,
    minMm: 8,
    maxMm: 48,
    colorHex: '#F472B6',
    accentHex: '#BE185D',
    description: 'Mengukur kedalaman alur pasak (keyway slot) pada komponen mesin.',
  },
];

/* -------------------------------------------------------------------------- */
/* Complete 12-Part Vernier Caliper Encyclopedia (Matching Reference #1..#12) */
/* -------------------------------------------------------------------------- */

export interface VernierPartInfo {
  id: number;
  nameId: string;
  nameEn: string;
  category: 'Pengukuran' | 'Skala' | 'Mekanisme';
  shortDesc: string;
  detailedDesc: string;
  usageStep: string;
  accuracyTip: string;
  // Coordinates on the 780x360 interactive anatomy diagram
  badgeX: number;
  badgeY: number;
  anchors: Array<{ x: number; y: number }>;
}

export const VERNIER_12_PARTS: VernierPartInfo[] = [
  {
    id: 1,
    nameId: 'Rahang Tetap (Fixed Jaw)',
    nameEn: 'Fixed Jaw',
    category: 'Pengukuran',
    shortDesc: 'Bagian pangkal permanen yang menyatu dengan batang utama sebagai bidang referensi nol.',
    detailedDesc:
      'Rahang tetap adalah blok baja keras yang menyatu langsung dengan ujung kiri batang utama. Permukaan dalam rahang ini menjadi bidang acuan titik nol (0,00 mm) tempat benda uji ditempelkan terlebih dahulu sebelum rahang geser dirapatkan.',
    usageStep:
      'Tempelkan salah satu sisi benda dengan rata pada permukaan ukur rahang tetap sebelum menggeser rahang gerak.',
    accuracyTip:
      'Pastikan permukaan rahang tetap bersih dari debu/serpihan logam agar tidak menimbulkan kesalahan nol positif.',
    badgeX: 62,
    badgeY: 228,
    anchors: [{ x: 118, y: 228 }],
  },
  {
    id: 2,
    nameId: 'Kereta / Rahang Geser (Slider Carriage)',
    nameEn: 'Sliding Jaw / Slider',
    category: 'Mekanisme',
    shortDesc: 'Rumah geser yang meluncur mulus sepanjang batang utama membawa skala nonius & rahang gerak.',
    detailedDesc:
      'Kereta geser (slider) adalah komponen bergerak yang meluncur presisi di sepanjang rel batang utama. Bagian ini mengikat rahang luar gerak, rahang dalam gerak, skala nonius, sekrup pengunci, roda ibu jari, serta tangkai kedalaman sehingga semuanya bergerak serempak.',
    usageStep:
      'Geser kereta perlahan hingga rahang menyentuh benda dengan tekanan lembut dan merata.',
    accuracyTip:
      'Jangan menekan kereta geser terlalu keras karena kelenturan mikro baja dapat menggeser bacaan hingga 0,02–0,05 mm.',
    badgeX: 464,
    badgeY: 66,
    anchors: [{ x: 422, y: 122 }],
  },
  {
    id: 3,
    nameId: 'Rahang Luar (Outside Jaws)',
    nameEn: 'External / Outside Jaws',
    category: 'Pengukuran',
    shortDesc: 'Sepasang rahang besar di sisi bawah untuk mengukur diameter luar, panjang, lebar, dan tebal.',
    detailedDesc:
      'Rahang luar terdiri dari dua kaki ukur besar di bagian bawah (rahang tetap + rahang geser) dengan permukaan kontak rata dan tajam di ujungnya. Dirancang khusus untuk menjepit sisi luar objek seperti kelereng, kawat tebal, batang baja, kubus, mur, atau pelat.',
    usageStep:
      'Buka rahang lebih lebar dari benda, selipkan benda di tengah bidang rata rahang luar, lalu rapatkan hingga menyentuh kedua sisi.',
    accuracyTip:
      'Usahakan benda dijepit pada bagian dalam permukaan datar rahang (bukan di ujung lancip) agar sumbu benda tetap tegak lurus.',
    badgeX: 224,
    badgeY: 320,
    anchors: [
      { x: 142, y: 282 },
      { x: 316, y: 282 },
    ],
  },
  {
    id: 4,
    nameId: 'Rahang Dalam (Inside Jaws / Knife Edges)',
    nameEn: 'Internal / Inside Jaws',
    category: 'Pengukuran',
    shortDesc: 'Sepasang rahang runcing di sisi atas untuk mengukur diameter dalam pipa, cincin, atau lubang.',
    detailedDesc:
      'Rahang dalam adalah sepasang rahang kecil berbentuk mata pisau (knife edges) di bagian atas jangka sorong. Bentuknya yang meruncing keluar memungkinkan ujung rahang masuk ke dalam rongga pipa, cincin, bearing, atau celah sempit untuk mengukur diameter internal secara presisi.',
    usageStep:
      'Masukkan kedua ujung rahang dalam saat tertutup ke dalam lubang/cincin, lalu geser membuka hingga keduanya menyentuh dinding bagian dalam.',
    accuracyTip:
      'Goyangkan sedikit ujung rahang untuk menemukan diameter maksimum (garis tengah sejati), bukan tali busur.',
    badgeX: 158,
    badgeY: 56,
    anchors: [
      { x: 142, y: 92 },
      { x: 316, y: 92 },
    ],
  },
  {
    id: 5,
    nameId: 'Batang Utama (Main Scale Beam)',
    nameEn: 'Main Scale Beam',
    category: 'Mekanisme',
    shortDesc: 'Bilahan baja tahan karat kaku yang menjadi tulang punggung rel geser dan tempat ukiran skala utama.',
    detailedDesc:
      'Batang utama adalah rel panjang dari baja tahan karat (hardened stainless steel) yang digerinda rata dengan toleransi mikrometer. Batang ini berfungsi sebagai pemandu gerak lurus kereta geser sekaligus media ukiran skala utama metrik dan imperial.',
    usageStep:
      'Pegang batang utama dengan satu tangan secara stabil sementara ibu jari tangan yang sama mendorong roda geser.',
    accuracyTip:
      'Hindari menjatuhkan jangka sorong; bengkok sekecil apa pun pada batang utama akan merusak kelurusan dan kelancaran geser.',
    badgeX: 608,
    badgeY: 74,
    anchors: [{ x: 584, y: 150 }],
  },
  {
    id: 6,
    nameId: 'Skala Utama Metrik (mm / cm)',
    nameEn: 'Main Scale (Metric)',
    category: 'Skala',
    shortDesc: 'Deretan garis ukur di tepi bawah batang utama dengan jarak antar-garis terkecil 1 mm (0,1 cm).',
    detailedDesc:
      'Skala utama metrik terukir sepanjang tepi bawah batang utama dengan garis pendek tiap 1 mm, garis sedang tiap 5 mm, dan angka tiap 10 mm (1 cm). Skala ini memberikan digit kasar pembacaan (SU / MSR) sebelum garis nol skala nonius.',
    usageStep:
      'Temukan posisi garis angka 0 pada skala nonius, lalu baca nilai garis skala utama terakhir tepat di sebelah kirinya.',
    accuracyTip:
      'Arahkan pandangan mata tegak lurus 90° terhadap batang skala untuk mencegah kesalahan baca akibat paralaks.',
    badgeX: 204,
    badgeY: 266,
    anchors: [{ x: 204, y: 204 }],
  },
  {
    id: 7,
    nameId: 'Skala Utama Imperial (Inci)',
    nameEn: 'Main Scale (Imperial / Inch)',
    category: 'Skala',
    shortDesc: 'Skala pembanding di tepi atas batang utama dalam satuan inci (1 inci = 25,4 mm).',
    detailedDesc:
      'Pada banyak jangka sorong standar bengkel/internasional, tepi atas batang utama dilengkapi skala imperial dalam satuan inci (dibagi menjadi 1/16 inci atau 0,025 inci). Fitur ini memudahkan pengukuran komponen standar luar negeri seperti pipa dan baut SAE.',
    usageStep:
      'Gunakan tepi atas bersama skala nonius atas khusus ketika mengukur komponen bersatuan inci; untuk fisika SI gunakan tepi bawah (mm/cm).',
    accuracyTip:
      'Jangan tertukar membaca skala atas (inci) dengan skala bawah (mm/cm) — selalu cek satuan pada ujung batang.',
    badgeX: 500,
    badgeY: 90,
    anchors: [{ x: 500, y: 152 }],
  },
  {
    id: 8,
    nameId: 'Skala Nonius / Vernier Metrik',
    nameEn: 'Vernier Scale (Metric)',
    category: 'Skala',
    shortDesc: 'Skala geser presisi (10, 20, atau 50 strip) yang membagi 1 mm menjadi ketelitian 0,1 / 0,05 / 0,02 mm.',
    detailedDesc:
      'Ditemukan oleh Pierre Vernier (1631), skala nonius menempati bibir miring (bevel) kereta geser. Panjang total n strip nonius dibuat tepat sama dengan (n−1) mm pada skala utama, sehingga tiap strip berbeda 1/n mm. Garis yang paling lurus/berimpit memberi digit desimal presisi (SN / VSR).',
    usageStep:
      'Telusuri seluruh garis skala nonius dari kiri ke kanan untuk menemukan satu garis yang paling lurus/segaris dengan garis skala utama di atasnya.',
    accuracyTip:
      'Aktifkan fitur Zoom atau perhatikan dua garis tetangga kiri-kanan garis berimpit; keduanya harus tampak simetris sedikit bergeser ke dalam.',
    badgeX: 446,
    badgeY: 294,
    anchors: [{ x: 404, y: 230 }],
  },
  {
    id: 9,
    nameId: 'Garis Nol Nonius (Indeks Pembacaan)',
    nameEn: 'Vernier Zero / Index Mark',
    category: 'Skala',
    shortDesc: 'Garis angka 0 paling kiri pada skala nonius sebagai penunjuk posisi SU dan pengecek Kesalahan Nol.',
    detailedDesc:
      'Garis nol (0) di sisi kiri skala nonius memiliki dua peran vital: (1) menjadi jarum penunjuk untuk membaca Skala Utama (SU) tepat di sebelah kirinya, dan (2) menjadi acuan kalibrasi Kesalahan Nol (Zero Error) saat kedua rahang ditutup rapat.',
    usageStep:
      'Selalu tutup rapat rahang sebelum mengukur dan periksa apakah garis 0 nonius tepat sejajar dengan garis 0 skala utama.',
    accuracyTip:
      'Hati-hati: pemula sering salah membaca tepi blok besi kereta geser alih-alih garis angka 0 nonius yang berada sedikit lebih ke kanan!',
    badgeX: 274,
    badgeY: 288,
    anchors: [{ x: 318, y: 226 }],
  },
  {
    id: 10,
    nameId: 'Tangkai Pengukur Kedalaman (Depth Rod)',
    nameEn: 'Depth Rod / Depth Probe',
    category: 'Pengukuran',
    shortDesc: 'Bilah tipis memanjang dari ujung kanan batang untuk mengukur kedalaman lubang, alur, atau tabung.',
    detailedDesc:
      'Tangkai kedalaman adalah bilah logam ramping yang meluncur di dalam alur belakang batang utama dan menjulur keluar dari ujung kanan tepat sejauh bukaan rahang. Karena ujung kanan batang utama rata, tangkai ini ideal untuk mengukur kedalaman lubang buntu, alur (slot), dan lubang bertingkat.',
    usageStep:
      'Sandarkan ujung rata batang utama pada bibir atas lubang, lalu dorong kereta geser hingga ujung tangkai kedalaman menyentuh dasar lubang.',
    accuracyTip:
      'Pastikan batang utama berdiri benar-benar tegak lurus (90°) terhadap bibir lubang agar tangkai tidak miring dan hasil tidak membengkak.',
    badgeX: 682,
    badgeY: 282,
    anchors: [{ x: 694, y: 184 }],
  },
  {
    id: 11,
    nameId: 'Roda Ibu Jari (Thumb Roller)',
    nameEn: 'Thumb Roller / Thumb Wheel',
    category: 'Mekanisme',
    shortDesc: 'Roda bergerigi halus di bawah kereta geser untuk menggerakkan rahang dengan presisi menggunakan satu ibu jari.',
    detailedDesc:
      'Roda ibu jari (thumb roller) memiliki tekstur gerigi (knurling) yang menempel pada tepi bawah batang utama. Mekanisme ini memungkinkan operator membuka dan menutup rahang dengan tekanan terkontrol, halus, dan tanpa tersentak saat menjepit benda uji yang rapuh.',
    usageStep:
      'Putar roda ibu jari perlahan ke kiri/kanan sambil menyangga batang utama hingga rahang tepat menyentuh benda.',
    accuracyTip:
      'Menggerakkan rahang lewat roda ibu jari jauh lebih stabil dan mengurangi risiko rahang miring dibanding mendorong ujung rahang.',
    badgeX: 508,
    badgeY: 256,
    anchors: [{ x: 416, y: 246 }],
  },
  {
    id: 12,
    nameId: 'Sekrup Pengunci (Locking Screw)',
    nameEn: 'Locking Screw / Retainer',
    category: 'Mekanisme',
    shortDesc: 'Sekrup jempol bergerigi di bagian atas kereta geser untuk mengunci posisi rahang sebelum dibaca.',
    detailedDesc:
      'Sekrup pengunci (locking screw) menekan pelat penjepit tipis di dalam kereta geser terhadap batang utama. Ketika dikencangkan searah jarum jam, kereta geser terkunci kokoh sehingga jangka sorong dapat diangkat dari benda uji dan dibaca di tempat yang lebih terang tanpa bergeser sedikit pun.',
    usageStep:
      'Setelah benda terjepit pas, putar sekrup pengunci perlahan searah jarum jam, lalu angkat alat untuk membaca skala sejajar mata.',
    accuracyTip:
      'Kencangkan secukupnya dengan jari saja — jangan pernah menggunakan tang atau menggeser rahang saat sekrup masih terkunci.',
    badgeX: 374,
    badgeY: 64,
    anchors: [{ x: 396, y: 120 }],
  },
];

/* -------------------------------------------------------------------------- */
/* Educational Reference Tables for the 5 Encyclopedia Tabs                   */
/* -------------------------------------------------------------------------- */

export interface VernierTypeComparison {
  precisionMm: VernierPrecisionMm;
  title: string;
  divisions: string;
  spanRatio: string;
  deltaX: string;
  typicalUse: string;
}

export const VERNIER_PRECISION_TYPES: VernierTypeComparison[] = [
  {
    precisionMm: 0.1,
    title: 'Jangka Sorong 0,1 mm (0,01 cm)',
    divisions: '10 skala nonius',
    spanRatio: '10 strip nonius = 9 mm utama (1 strip = 0,9 mm)',
    deltaX: '± 0,05 mm (± 0,005 cm)',
    typicalUse: 'Standar laboratorium sekolah & kurikulum Fisika SMA Indonesia.',
  },
  {
    precisionMm: 0.05,
    title: 'Jangka Sorong 0,05 mm (0,005 cm)',
    divisions: '20 skala nonius',
    spanRatio: '20 strip nonius = 19 mm utama (1 strip = 0,95 mm)',
    deltaX: '± 0,025 mm',
    typicalUse: 'Bengkel teknik mesin umum, otomotif, dan praktikum SMK/Politeknik.',
  },
  {
    precisionMm: 0.02,
    title: 'Jangka Sorong 0,02 mm (0,002 cm)',
    divisions: '50 skala nonius',
    spanRatio: '50 strip nonius = 49 mm utama (1 strip = 0,98 mm)',
    deltaX: '± 0,01 mm',
    typicalUse: 'Manufaktur presisi, mesin bubut/CNC, dan kontrol kualitas industri.',
  },
];

export interface CaliperHardwareFamily {
  name: string;
  mechanism: string;
  pros: string;
  cons: string;
}

export const CALIPER_HARDWARE_FAMILIES: CaliperHardwareFamily[] = [
  {
    name: 'Jangka Sorong Analog (Vernier)',
    mechanism: 'Pembacaan optik garis berimpit antara Skala Utama & Skala Nonius.',
    pros: 'Tanpa baterai, tahan minyak/debu bengkel, sangat awet, standar ujian fisika.',
    cons: 'Membutuhkan ketelitian mata & rentan kesalahan paralaks jika dilihat miring.',
  },
  {
    name: 'Jangka Sorong Dial (Jarum)',
    mechanism: 'Roda gigi presisi (rack & pinion) memutar jarum jam penunjuk desimal.',
    pros: 'Lebih cepat dibaca daripada skala nonius, tanpa baterai, mudah lihat toleransi.',
    cons: 'Mekanisme gigi rentan rusak jika terjatuh atau kemasukan gram besi.',
  },
  {
    name: 'Jangka Sorong Digital (LCD)',
    mechanism: 'Sensor kapasitif linier menampilkan angka langsung pada layar LCD.',
    pros: 'Instan, tombol nol (Zero) di posisi mana pun, ganti mm/inci 1 klik.',
    cons: 'Bergantung pada baterai kancing dan sensitif terhadap cairan konduktif.',
  },
];
