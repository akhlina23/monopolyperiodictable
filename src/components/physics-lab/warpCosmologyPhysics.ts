/**
 * Pure Relativistic, Alcubierre / Physical Warp Drive & Cosmology Physics Engine
 * Shared by Three.js 3D visualizers, live telemetry cards, SVG derivation plots, and unit tests.
 */

export type GravityLabSubMode = 'orbit' | 'warp' | 'cosmology';

export type WarpDriveModeId = 'alcubierre' | 'natario' | 'subluminal' | 'collapse';

export interface WarpSimParams {
  warpMode: WarpDriveModeId;
  speedC: number; // 0.1c to 10.0c
  radiusR: number; // 1.6 to 5.0
  sharpnessSigma: number; // 0.6 to 4.0
  showLightCones: boolean;
  showShearRing: boolean;
  showStarStreaks: boolean;
}

export const DEFAULT_WARP_PARAMS: WarpSimParams = {
  warpMode: 'alcubierre',
  speedC: 2.5,
  radiusR: 3.0,
  sharpnessSigma: 1.8,
  showLightCones: true,
  showShearRing: true,
  showStarStreaks: true,
};

export interface WarpTelemetry {
  effectiveSpeedC: number;
  energySign: 'negative' | 'positive' | 'collapsing';
  energyScaleLabel: string;
  energyScaleRelative: number; // Proportional to v_s^2 * sigma
  localTimeDilationLabel: string;
  standardLorentzGamma: number | null; // For comparison with normal relativistic flight (v < c)
  causalityStatus: 'safe' | 'ctc_risk' | 'gw_burst';
  causalityLabel: string;
  causalityDetail: string;
  proximaCentauriYears: number;
  proximaCentauriDays: number;
}

export const PROXIMA_CENTAURI_LY = 4.2465;

/**
 * Alcubierre top-hat shaping function:
 * f(r_s) = [tanh(σ(r_s + R)) - tanh(σ(r_s - R))] / [2 tanh(σR)]
 * Smoothly equals ~1 inside bubble (r_s < R) and ~0 far outside (r_s > R).
 */
export function evaluateAlcubierreShape(rS: number, R: number, sigma: number): number {
  const safeR = Math.max(0.5, R);
  const safeSigma = Math.max(0.2, sigma);
  const denom = 2 * Math.tanh(safeSigma * safeR);
  if (Math.abs(denom) < 1e-12) return 0;
  return (Math.tanh(safeSigma * (rS + safeR)) - Math.tanh(safeSigma * (rS - safeR))) / denom;
}

/**
 * Analytic radial derivative df/dr_s of the Alcubierre shaping function:
 * df/dr_s = σ [sech²(σ(r_s + R)) - sech²(σ(r_s - R))] / [2 tanh(σR)]
 * Peaks negatively right at the bubble wall r_s ≈ R.
 */
export function evaluateAlcubierreShapeDerivative(rS: number, R: number, sigma: number): number {
  const safeR = Math.max(0.5, R);
  const safeSigma = Math.max(0.2, sigma);
  const denom = 2 * Math.tanh(safeSigma * safeR);
  if (Math.abs(denom) < 1e-12) return 0;
  const sechPlus = 1 / Math.cosh(safeSigma * (rS + safeR));
  const sechMinus = 1 / Math.cosh(safeSigma * (rS - safeR));
  return (safeSigma * (sechPlus * sechPlus - sechMinus * sechMinus)) / denom;
}

/**
 * Alcubierre volume expansion scalar along travel direction +X:
 * θ = v_s * (x / r_s) * (df / dr_s)
 * Ahead of ship (x > 0): df/dr_s < 0 => θ < 0 (space CONTRACTS ahead!)
 * Behind ship  (x < 0): df/dr_s < 0 => θ > 0 (space EXPANDS behind!)
 */
export function evaluateAlcubierreExpansionTheta(
  x: number,
  y: number,
  z: number,
  vS: number,
  R: number,
  sigma: number
): number {
  const rS = Math.hypot(x, y, z);
  if (rS < 1e-6) return 0;
  const dfdr = evaluateAlcubierreShapeDerivative(rS, R, sigma);
  return vS * (x / rS) * dfdr;
}

/**
 * Eulerian energy density for the Alcubierre metric:
 * ρ = -(1 / 8π) * [v_s² (y² + z²) / (4 r_s²)] * (df / dr_s)²
 * Strictly <= 0 everywhere; ZERO on the travel axis (y=z=0), peaking in an equatorial torus!
 */
export function evaluateAlcubierreEnergyDensity(
  x: number,
  y: number,
  z: number,
  vS: number,
  R: number,
  sigma: number
): number {
  const rS = Math.hypot(x, y, z);
  if (rS < 1e-6) return 0;
  const perpSq = y * y + z * z;
  const dfdr = evaluateAlcubierreShapeDerivative(rS, R, sigma);
  return -(1 / (8 * Math.PI)) * ((vS * vS * perpSq) / (4 * rS * rS)) * (dfdr * dfdr);
}

/**
 * Special Relativity Lorentz factor γ = 1 / √(1 - β²) for β = v / c < 1.
 */
export function computeLorentzFactor(beta: number): number {
  const clamped = Math.max(0, Math.min(0.999999, Math.abs(beta)));
  return 1 / Math.sqrt(1 - clamped * clamped);
}

/**
 * Computes live telemetry for the 3D Space Warp Drive Simulator.
 */
export function computeWarpTelemetry(params: WarpSimParams): WarpTelemetry {
  const effectiveSpeedC =
    params.warpMode === 'subluminal'
      ? Math.min(0.95, Math.max(0.1, params.speedC))
      : Math.max(0.1, params.speedC);

  const energyScaleRelative = effectiveSpeedC * effectiveSpeedC * params.sharpnessSigma;
  const proximaCentauriYears = PROXIMA_CENTAURI_LY / effectiveSpeedC;
  const proximaCentauriDays = proximaCentauriYears * 365.25;
  const standardLorentzGamma =
    effectiveSpeedC < 0.999 ? computeLorentzFactor(effectiveSpeedC) : null;

  if (params.warpMode === 'subluminal') {
    return {
      effectiveSpeedC,
      energySign: 'positive',
      energyScaleLabel: `Materi Positif (~2,5 M_Jupiter · T₀₀ ≥ 0)`,
      energyScaleRelative,
      localTimeDilationLabel: `dτ ≈ dt di pusat · 0 G (Fuchs 2024)`,
      standardLorentzGamma,
      causalityStatus: 'safe',
      causalityLabel: 'Kausalitas Aman (Sub-Luminal)',
      causalityDetail:
        'v < c menjaga garis dunia tetap di dalam kerucut cahaya 45°; tidak ada horizon Krasnikov maupun paradoks waktu.',
      proximaCentauriYears,
      proximaCentauriDays,
    };
  }

  if (params.warpMode === 'collapse') {
    return {
      effectiveSpeedC,
      energySign: 'collapsing',
      energyScaleLabel: `Emisi Gelombang Gravitasi (Clough 2024)`,
      energyScaleRelative,
      localTimeDilationLabel: `Instabilitas Dinding · Riak Metrik`,
      standardLorentzGamma,
      causalityStatus: 'gw_burst',
      causalityLabel: 'Runtuhnya Gelembung (GW Burst)',
      causalityDetail:
        'Simulasi relativitas numerik Clough, Dietrich & Khan (2024) menunjukkan gagalnya penahanan gelembung memancarkan pulsa gelombang gravitasi frekuensi tinggi.',
      proximaCentauriYears,
      proximaCentauriDays,
    };
  }

  const isFtl = effectiveSpeedC > 1.0;
  const isNatario = params.warpMode === 'natario';

  return {
    effectiveSpeedC,
    energySign: 'negative',
    energyScaleLabel: isNatario
      ? `Energi Negatif Geser (θ = 0 · ${energyScaleRelative.toFixed(1)}×)`
      : `Energi Negatif Torus (T₀₀ < 0 · ${energyScaleRelative.toFixed(1)}×)`,
    energyScaleRelative,
    localTimeDilationLabel: `dτ = dt di pusat · 0 G jatuh bebas`,
    standardLorentzGamma,
    causalityStatus: isFtl ? 'ctc_risk' : 'safe',
    causalityLabel: isFtl
      ? 'Horizon Krasnikov & Risiko CTC'
      : 'Sub-Luminal (Aman Kausalitas)',
    causalityDetail: isFtl
      ? 'Di atas 1,0c, dinding depan terputus secara kausal (Horizon Krasnikov) dan dua gelembung warp berpotensi membentuk Closed Timelike Curve (paradoks waktu).'
      : 'Pada kecepatan di bawah c, pengemudi masih dapat mengirim sinyal cahaya ke dinding depan tanpa membentuk kurva waktu tertutup.',
    proximaCentauriYears,
    proximaCentauriDays,
  };
}

// ============================================================================
// LOG-SCALE ENERGY REDUCTION MILESTONES (1997 – 2024, ~60+ ORDERS OF MAGNITUDE)
// ============================================================================
export interface WarpEnergyMilestone {
  id: string;
  year: string;
  authors: string;
  shortLabel: string;
  log10Kg: number; // log10(|mass-energy equivalent in kg|)
  energyType: 'negative' | 'positive';
  massEquivalentLabel: string;
  note: string;
  accentHex: string;
}

export const WARP_ENERGY_HISTORY: WarpEnergyMilestone[] = [
  {
    id: 'pfenning-ford-1997',
    year: '1997',
    authors: 'Pfenning & Ford',
    shortLabel: 'Pfenning & Ford (1997)',
    log10Kg: 62, // ~10^62 kg (~10^10× massa seluruh alam semesta teramati!)
    energyType: 'negative',
    massEquivalentLabel: '−10⁶² kg (> Massa Alam Semesta)',
    note: 'Menghitung batas ketebalan dinding kuantum Alcubierre asli: energi negatif melampaui seluruh energi alam semesta teramati.',
    accentHex: '#FB7185',
  },
  {
    id: 'vandenbroeck-1999',
    year: '1999',
    authors: 'Chris Van Den Broeck',
    shortLabel: 'Van Den Broeck (1999)',
    log10Kg: 31, // ~few solar masses (~10^31 kg) — >30 orders of magnitude drop!
    energyType: 'negative',
    massEquivalentLabel: '−10³¹ kg (~Beberapa Massa Matahari)',
    note: 'Memperkecil luas permukaan luar gelembung sambil menjaga ruang dalam tetap lega ("TARDIS metric"), memangkas energi >30 orde besaran.',
    accentHex: '#F97316',
  },
  {
    id: 'white-2012',
    year: '2012',
    authors: 'Harold "Sonny" White',
    shortLabel: 'Harold White (2012)',
    log10Kg: 2.85, // ~700 kg (Voyager 1 mass equivalent)
    energyType: 'negative',
    massEquivalentLabel: '−700 kg (~Massa Wahana Voyager 1)',
    note: 'Menebalkan cincin toroidal (memperkecil σ) & osilasi dinding secara teoritis menurunkan estimasi energi ke skala massa wahana antariksa (tetap energi negatif).',
    accentHex: '#F59E0B',
  },
  {
    id: 'bobrick-martire-2021',
    year: '2021',
    authors: 'Bobrick & Martire',
    shortLabel: 'Bobrick & Martire (2021)',
    log10Kg: 28, // Positive energy sub-luminal proof (~Jupiter-stellar shell scale)
    energyType: 'positive',
    massEquivalentLabel: '+Energi Positif (Bukti Sub-Luminal)',
    note: 'Terobosan Applied Physics: membuktikan kelas warp drive sub-luminal (v < c) TIDAK membutuhkan energi negatif sama sekali.',
    accentHex: '#38BDF8',
  },
  {
    id: 'fuchs-2024',
    year: '2024',
    authors: 'Fuchs et al. (Warp Factory)',
    shortLabel: 'Fuchs et al. (2024)',
    log10Kg: 27.67, // ~2.36 Jupiter masses ≈ 4.5 × 10^27 kg (positive ordinary matter)
    energyType: 'positive',
    massEquivalentLabel: '+2,4 M_Jupiter (Materi Biasa, v < c)',
    note: 'Solusi eksplisit Constant Velocity Physical Warp Drive berkecepatan konstan memakai cangkang materi positif biasa tanpa melanggar kondisi energi klasik.',
    accentHex: '#34D399',
  },
];

// ============================================================================
// 6 COSMOLOGICAL MODELS OF THE UNIVERSE (3D EXPLORER + TELEMETRY)
// ============================================================================
export type UniverseModelId =
  | 'flat'
  | 'closed'
  | 'open'
  | 'torus'
  | 'holographic'
  | 'multiverse';

export interface CosmologyModelMeta {
  id: UniverseModelId;
  title: string;
  shortTitle: string;
  omegaLabel: string;
  curvatureK: string;
  triangleSum: string;
  triangleDegValue: number;
  topology: string;
  fate: string;
  accentHex: string;
  summary: string;
  laserTestNote: string;
}

export const COSMOLOGY_MODELS: CosmologyModelMeta[] = [
  {
    id: 'flat',
    title: 'Alam Semesta Datar / Euclidean (Standar ΛCDM)',
    shortTitle: 'Datar (ΛCDM)',
    omegaLabel: 'Ω₀ = 1.000 ± 0.002',
    curvatureK: 'k = 0 (Datar)',
    triangleSum: 'Σθ = 180°',
    triangleDegValue: 180,
    topology: 'Tak terbatas (Euclidean 3D)',
    fate: 'Ekspansi dipercepat abadi (Big Freeze)',
    accentHex: '#38BDF8',
    summary:
      'Model kosmologi standar berdasarkan pengamatan satelit Planck CMB: kerapatan energi total tepat sama dengan kerapatan kritis sehingga garis sejajar tidak pernah berpotongan.',
    laserTestNote:
      'Tiga sinar laser kosmik membentuk segitiga raksasa dengan jumlah sudut tepat 180,0°.',
  },
  {
    id: 'closed',
    title: 'Alam Semesta Tertutup / Hypersphere (S³)',
    shortTitle: 'Tertutup (Bola)',
    omegaLabel: 'Ω₀ > 1',
    curvatureK: 'k = +1 (Positif)',
    triangleSum: 'Σθ > 180° (~214°)',
    triangleDegValue: 214,
    topology: 'Berhingga tanpa tepi (Bola-3D)',
    fate: 'Potensi kolaps ulang (Big Crunch) tanpa energi gelap dominan',
    accentHex: '#F59E0B',
    summary:
      'Ruang melengkung positif seperti permukaan bola berdimensi lebih tinggi. Terbang lurus cukup jauh akan membawa Anda kembali ke titik awal dari arah berlawanan.',
    laserTestNote:
      'Sinar laser sejajar saling mendekat dan berpotongan; jumlah sudut segitiga kosmik melebihi 180°.',
  },
  {
    id: 'open',
    title: 'Alam Semesta Terbuka / Pelana Hiperbolik',
    shortTitle: 'Terbuka (Pelana)',
    omegaLabel: 'Ω₀ < 1',
    curvatureK: 'k = −1 (Negatif)',
    triangleSum: 'Σθ < 180° (~142°)',
    triangleDegValue: 142,
    topology: 'Tak terbatas (Geometri Hiperbolik)',
    fate: 'Ekspansi abadi cepat (Big Chill / Big Rip)',
    accentHex: '#EC4899',
    summary:
      'Kerapatan materi lebih kecil dari kerapatan kritis sehingga ruang melengkung negatif seperti pelana kuda atau keripik Pringle—volume ruang tumbuh eksponensial terhadap radius.',
    laserTestNote:
      'Sinar laser sejajar terus menjauh (divergen); segitiga raksasa memiliki sudut total di bawah 180°.',
  },
  {
    id: 'torus',
    title: 'Alam Semesta 3-Torus / Donat (Datar Berhingga)',
    shortTitle: '3-Torus (Donat)',
    omegaLabel: 'Ω₀ = 1',
    curvatureK: 'k = 0 (Datar Periodik)',
    triangleSum: 'Σθ = 180° (Lokal)',
    triangleDegValue: 180,
    topology: 'Berhingga periodik (Topologi T³)',
    fate: 'Ekspansi berhingga; cahaya dapat mengelilingi ruang berkali-kali',
    accentHex: '#34D399',
    summary:
      'Ruang secara lokal tetap datar Euclidean (180°), tetapi batas-batasnya terhubung periodik seperti layar gim klasik Pac-Man—sehingga alam semesta berhingga namun tetap datar.',
    laserTestNote:
      'Segitiga lokal tetap 180°, tetapi sinar yang menempuh jarak cukup jauh melingkari donat dan kembali ke belakang Anda.',
  },
  {
    id: 'holographic',
    title: 'Prinsip Holografik & AdS/CFT (Maldacena 1997 / ER = EPR)',
    shortTitle: 'Holografik AdS/CFT',
    omegaLabel: 'Dual Gravitasi–Kuantum',
    curvatureK: 'Bulk AdS ↔ Batas CFT',
    triangleSum: 'Geometri Emergen',
    triangleDegValue: 162,
    topology: 'Ruang-waktu bulk diproyeksikan dari batas kuantum',
    fate: 'Jembatan lubang cacing (ER) = keterikatan kuantum (EPR)',
    accentHex: '#A78BFA',
    summary:
      'Seluruh informasi ruang-waktu 3D beserta gravitasinya di dalam volume (bulk) secara matematis setara dengan teori medan kuantum tanpa gravitasi pada kulit batas 2D. Dua lubang hitam terikat kuantum terhubung lewat jembatan Einstein–Rosen.',
    laserTestNote:
      'Geodesik bulk melengkung masuk dari batas kuantum; keterikatan antar titik batas merajut konektivitas ruang.',
  },
  {
    id: 'multiverse',
    title: 'Multiverse Inflasi Abadi (Eternal Inflation)',
    shortTitle: 'Multiverse Inflasi',
    omegaLabel: 'Ω₀ ≈ 1 per Gelembung',
    curvatureK: 'Busa Vakum Kuantum',
    triangleSum: '≈ 180° di Tiap Kantong',
    triangleDegValue: 180,
    topology: 'Gelembung alam semesta kantong (Pocket Universes)',
    fate: 'Inflasi berhenti lokal, namun terus melahirkan gelembung baru abadi',
    accentHex: '#22D3EE',
    summary:
      'Medan vakum kuantum berenergi tinggi terus mengembang eksponensial; fluktuasi kuantum menyebabkan daerah tertentu meluruh keluar dari inflasi dan membentuk "alam semesta kantong" terpisah.',
    laserTestNote:
      'Pengamat di dalam satu gelembung melihat geometri datar lokal (~180°), sementara ruang antar-gelembung mengembang lebih cepat dari c.',
  },
];

// ============================================================================
// "WHAT IS SPACE?" — 5 HISTORICAL & MODERN PHYSICS ERAS
// ============================================================================
export interface SpaceEraItem {
  id: string;
  era: string;
  figure: string;
  conceptTitle: string;
  accentHex: string;
  summary: string;
  experimentOrProof: string;
}

export const WHAT_IS_SPACE_ERAS: SpaceEraItem[] = [
  {
    id: 'newton',
    era: '1687 · Mekanika Klasik',
    figure: 'Isaac Newton',
    conceptTitle: 'Ruang Absolut (Panggung Kosmik Tetap)',
    accentHex: '#38BDF8',
    summary:
      'Ruang dipandang sebagai wadah kosong tak kasat mata yang mutlak, kaku, dan tidak dipengaruhi benda di dalamnya.',
    experimentOrProof:
      'Eksperimen Ember Newton (Bucket Experiment): permukaan air melengkung cekung saat berputar terhadap ruang absolut, meski ember berhenti.',
  },
  {
    id: 'leibniz',
    era: '1715 · Kritik Relasional',
    figure: 'Gottfried W. Leibniz',
    conceptTitle: 'Ruang Relasional (Jaringan Hubungan)',
    accentHex: '#2DD4BF',
    summary:
      'Menolak "kotak kosong absolut": ruang bukanlah benda tersendiri, melainkan sekadar sistem relasi jarak dan posisi antar objek materi.',
    experimentOrProof:
      'Prinsip Identitas Tak Terbedakan: menggeser seluruh alam semesta 1 meter ke kanan tidak mengubah apa pun yang dapat diukur secara fisik.',
  },
  {
    id: 'einstein',
    era: '1915 · Relativitas Umum',
    figure: 'Albert Einstein',
    conceptTitle: 'Ruang-Waktu Dinamis (Aktor Fisik Aktif)',
    accentHex: '#F59E0B',
    summary:
      'Ruang dan waktu menyatu menjadi jaring 4D fleksibel yang dapat melengkung, meregang, bergetar, dan menyeret frame akibat massa-energi.',
    experimentOrProof:
      'Deteksi Gelombang Gravitasi LIGO (2015): riak ruang-waktu nyata yang merambat dengan kecepatan c dari tabrakan lubang hitam.',
  },
  {
    id: 'qft',
    era: '1948+ · Teori Medan Kuantum',
    figure: 'QFT & Hendrik Casimir',
    conceptTitle: 'Vakum Kuantum Penuh Fluktuasi Medan',
    accentHex: '#EC4899',
    summary:
      'Ruang "kosong" ternyata tidak pernah benar-benar kosong—ia dipenuhi medan kuantum dasar yang terus berfluktuasi pada energi titik-nol.',
    experimentOrProof:
      'Efek Casimir (terukur presisi di lab): dua pelat logam superdekat saling tarik-menarik akibat pembatasan mode fluktuasi vakum di celahnya.',
  },
  {
    id: 'quantum-gravity',
    era: '1997–2026 · Gravitasi Kuantum',
    figure: 'Bekenstein, Hawking & Maldacena',
    conceptTitle: 'Ruang Emergen, Skala Planck & Holografi',
    accentHex: '#A78BFA',
    summary:
      'Pada skala panjang Planck (ℓ_P ≈ 1,6×10⁻³⁵ m), ruang mulus pecah. Entropi Bekenstein–Hawking bergantung pada luas permukaan, memicu korespondensi Holografik AdS/CFT dan gagasan ER = EPR (keterikatan kuantum merajut ruang).',
    experimentOrProof:
      'S_BH = (k_B c³ A) / (4 G ħ) — kapasitas informasi ruang berskala luas batas (2D), bukan volume (3D).',
  },
];
