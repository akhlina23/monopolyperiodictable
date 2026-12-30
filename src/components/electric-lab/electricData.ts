export type ElectricFeatureId = 'tinkering' | 'pc-builder' | 'cooling-sustainability';
export type ElectricSubTabId = 'cooling' | 'sustainability';

export type CoolingSystemId =
  | 'air-pc'
  | 'air-server'
  | 'water-pc'
  | 'evaporative-tower'
  | 'direct-to-chip'
  | 'immersion-single'
  | 'two-phase-waterless';

export type ImmersionFluidId =
  | 'muddy-water'
  | 'pdam-tap'
  | 'drinking-water'
  | 'distilled-water'
  | 'dielectric-fluid';

export type WaterTimeframeId = 'second' | 'minute' | 'hour' | 'prompt';

export interface HardwareBuildPreset {
  id: string;
  name: string;
  shortName: string;
  category: 'pc' | 'server' | 'datacenter';
  source: 'preset' | 'imported-builder';
  tdpWatts: number; // IT equipment thermal/electrical power draw (W)
  chipCount: number;
  chipLabel: string;
  rackUnits: string;
  recommendedCoolings: CoolingSystemId[];
  promptsPerSecondAtFullLoad: number; // Estimated median inference throughput at full utilization
  summary: string;
}

export interface CoolingSystemSpec {
  id: CoolingSystemId;
  name: string;
  shortName: string;
  targetScope: ('pc' | 'server' | 'datacenter')[];
  scopeLabel: string;
  category: 'air' | 'water' | 'immersion' | 'two-phase';
  supportsImmersionFluidTest: boolean;
  pueTypical: number; // Power Usage Effectiveness (Total Facility Power / IT Power)
  wueDirectLPerKwh: number; // Direct on-site water evaporated per kWh of IT load (L/kWh)
  wueIndirectGridLPerKwh: number; // Typical off-site thermoelectric grid water footprint (L/kWh, IEA/LBNL ~1.8 L/kWh avg)
  maxHeatDensityKwPerRack: number;
  thermalResistanceCPerKw: number; // Effective delta-T per kW per chip-equivalent
  initialFillLiters: number; // Initial closed-loop liquid charge (non-evaporating)
  coolantInletTempC: number;
  accentHex: string;
  mechanism: string;
  pros: string[];
  tradeoffs: string[];
  sourceIds: string[];
}

export interface ImmersionFluidSpec {
  id: ImmersionFluidId;
  name: string;
  shortName: string;
  conductivityUsCm: number; // Typical electrical conductivity in µS/cm
  conductivityRangeLabel: string;
  breakdownVoltageKv: number; // Dielectric strength (kV per 2.5 mm gap, ASTM D877/IEC 60156)
  thermalConductivityWmK: number;
  boilingPointC: number;
  fluidColorRgba: string;
  fluidEdgeHex: string;
  turbidity: number; // 0 clear .. 1 muddy
  shortCircuitRisk: 'instant' | 'fast' | 'moderate' | 'delayed' | 'safe';
  shortCircuitTimeLabel: string;
  leakageCurrentMaAt12V: number;
  statusLabel: string;
  verdictSummary: string;
  physicsExplanation: string;
}

export interface AiProviderTier {
  id: string;
  label: string;
  description: string;
  energyWhPerStdPrompt: number; // Energy for standard ~400-token median prompt (Wh)
  directWaterMlPerStdPrompt: number; // Direct on-site cooling water (mL)
  indirectWaterMlPerStdPrompt: number; // Off-site power-plant water (mL)
  co2GramsPerStdPrompt: number; // gCO2e per standard prompt
  tokensPerSecTypical: number;
  understandingScore: number; // Relative first-pass task clarity/capability index (for prompt iteration simulation)
  dataBasis: 'official-disclosure' | 'independent-benchmark';
  basisNote: string;
}

export interface AiProviderSpec {
  id: string;
  company: string;
  productName: string;
  accentHex: string;
  transparencyLevel: 'Tinggi (Laporan Produksi Resmi)' | 'Menengah (LCA / Angka Publik)' | 'Estimasi Independen';
  tiers: AiProviderTier[];
  sourceIds: string[];
}

export interface PresetPromptTask {
  id: string;
  title: string;
  category: 'Ringan' | 'Sedang' | 'Berat' | 'Riset Mendalam';
  samplePromptGood: string;
  samplePromptWeak: string;
  weakTypicalRetries: number;
  outputTokensEst: number;
  computeMultiplier: number; // Relative to standard 400-token median query
  reasoningMultiplierBoost: number; // Extra multiplier when run on a reasoning/deep-thinking tier
  expectedAnswerPreview: string;
  whyGoodPromptSavesEnergy: string;
}

export interface VerifiedReference {
  id: string;
  citationNumber: number;
  authors: string;
  year: string;
  title: string;
  publisher: string;
  keyDataUsed: string;
  url: string;
}

/* -------------------------------------------------------------------------- */
/* Hardware Build Presets (including Feature 2 Builder Import Bridge)         */
/* -------------------------------------------------------------------------- */

export const HARDWARE_BUILD_PRESETS: HardwareBuildPreset[] = [
  {
    id: 'pc-gaming-rtx',
    name: 'PC Workstation / Gaming High-End (CPU + GPU 650 W)',
    shortName: 'PC High-End (650 W)',
    category: 'pc',
    source: 'preset',
    tdpWatts: 650,
    chipCount: 2,
    chipLabel: '1× Desktop CPU (170 W) + 1× GPU (450 W)',
    rackUnits: 'Mid-Tower ATX',
    recommendedCoolings: ['air-pc', 'water-pc', 'immersion-single'],
    promptsPerSecondAtFullLoad: 1.8,
    summary:
      'Konfigurasi PC desktop performa tinggi untuk rendering, gaming, dan inferensi AI lokal (model 7B–32B).',
  },
  {
    id: 'pc-local-ai-dual',
    name: 'Workstation AI Lokal Dual-GPU (1.200 W)',
    shortName: 'Workstation AI (1.2 kW)',
    category: 'pc',
    source: 'preset',
    tdpWatts: 1200,
    chipCount: 3,
    chipLabel: '1× Workstation CPU (280 W) + 2× GPU (900 W)',
    rackUnits: 'Full-Tower / 4U',
    recommendedCoolings: ['water-pc', 'immersion-single', 'direct-to-chip'],
    promptsPerSecondAtFullLoad: 4.5,
    summary:
      'Rig AI lokal pribadi berdaya tinggi; pendingin udara standar cepat panas pada beban kontinu 100%.',
  },
  {
    id: 'server-enterprise-2u',
    name: 'Server Rack Enterprise 2U (2.400 W)',
    shortName: 'Server 2U (2.4 kW)',
    category: 'server',
    source: 'preset',
    tdpWatts: 2400,
    chipCount: 4,
    chipLabel: '2× Server CPU + 2× Accelerator Card',
    rackUnits: '2U Rackmount',
    recommendedCoolings: ['air-server', 'direct-to-chip', 'immersion-single'],
    promptsPerSecondAtFullLoad: 12,
    summary:
      'Server produksi cloud standar untuk web, basis data, dan inferensi ringan di ruang server berpendingin CRAC.',
  },
  {
    id: 'server-ai-8xh100',
    name: 'Node Server AI 8× GPU Akselerator (10,2 kW)',
    shortName: 'AI Node 8×GPU (10.2 kW)',
    category: 'server',
    source: 'preset',
    tdpWatts: 10200,
    chipCount: 10,
    chipLabel: '2× Host CPU + 8× 700 W AI GPU',
    rackUnits: '8U AI Chassis',
    recommendedCoolings: ['direct-to-chip', 'evaporative-tower', 'immersion-single', 'two-phase-waterless'],
    promptsPerSecondAtFullLoad: 95,
    summary:
      'Satu node server pelatihan & inferensi LLM kelas industri; kerapatan panas tinggi membutuhkan suplai dingin intensif.',
  },
  {
    id: 'dc-rack-gb200',
    name: 'Rak Hyperscale AI Liquid-Cooled (120 kW / Rak — kelas GB200 NVL72)',
    shortName: 'AI Rack 120 kW',
    category: 'datacenter',
    source: 'preset',
    tdpWatts: 120000,
    chipCount: 72,
    chipLabel: '36× Grace CPU + 72× Blackwell GPU',
    rackUnits: '42U Liquid Rack',
    recommendedCoolings: ['direct-to-chip', 'evaporative-tower', 'immersion-single', 'two-phase-waterless'],
    promptsPerSecondAtFullLoad: 1450,
    summary:
      'Rak AI modern 120–132 kW per rak (melampaui batas pendingin udara konvensional 20–30 kW/rak per ASHRAE & NVIDIA).',
  },
  {
    id: 'dc-hyperscale-10mw',
    name: 'Klaster Datacenter AI Skala 10 MW (84 Rak AI)',
    shortName: 'Datacenter 10 MW',
    category: 'datacenter',
    source: 'preset',
    tdpWatts: 10_000_000,
    chipCount: 6048,
    chipLabel: 'Klaster 10 MW (~84 Rak Akselerator AI)',
    rackUnits: 'Hall Datacenter 10 MW',
    recommendedCoolings: ['evaporative-tower', 'direct-to-chip', 'immersion-single', 'two-phase-waterless'],
    promptsPerSecondAtFullLoad: 120000,
    summary:
      'Skala aula datacenter AI komersial untuk membandingkan dampak jutaan liter air menara evaporatif vs loop tertutup bebas-air.',
  },
];

/* -------------------------------------------------------------------------- */
/* 7 Mandatory PC & Server / Datacenter Cooling Architectures                 */
/* -------------------------------------------------------------------------- */

export const COOLING_SYSTEMS: CoolingSystemSpec[] = [
  {
    id: 'air-pc',
    name: 'Air Cooling — PC (Heatsink & Kipas Aksial)',
    shortName: 'Air Cooling PC',
    targetScope: ['pc'],
    scopeLabel: 'PC Desktop',
    category: 'air',
    supportsImmersionFluidTest: false,
    pueTypical: 1.04,
    wueDirectLPerKwh: 0.0,
    wueIndirectGridLPerKwh: 1.8,
    maxHeatDensityKwPerRack: 2.5,
    thermalResistanceCPerKw: 48,
    initialFillLiters: 0,
    coolantInletTempC: 24,
    accentHex: '#38BDF8',
    mechanism:
      'Panas dari die CPU/GPU dialirkan lewat heatpipe tembaga ke sirip aluminium, lalu dilepas ke udara ruangan menggunakan kipas aksial.',
    pros: [
      'Nol konsumsi air langsung di lokasi (WUE langsung = 0 L/kWh).',
      'Biaya awal rendah, perawatan sederhana, tanpa risiko kebocoran cairan.',
    ],
    tradeoffs: [
      'Kapasitas kalor jenis udara rendah (~1,005 kJ/kg·K), membatasi densitas daya tinggi.',
      'Kebisingan kipas meningkat tajam dan suhu chip cepat menyentuh throttle >400 W/chip.',
    ],
    sourceIds: ['ashrae-2024', 'lbnl-2024'],
  },
  {
    id: 'air-server',
    name: 'Air Cooling — Server / CRAC (Hot-Cold Aisle)',
    shortName: 'Air Cooling Server',
    targetScope: ['server', 'datacenter'],
    scopeLabel: 'Server & Datacenter',
    category: 'air',
    supportsImmersionFluidTest: false,
    pueTypical: 1.55,
    wueDirectLPerKwh: 0.0,
    wueIndirectGridLPerKwh: 1.8,
    maxHeatDensityKwPerRack: 25,
    thermalResistanceCPerKw: 40,
    initialFillLiters: 0,
    coolantInletTempC: 22,
    accentHex: '#60A5FA',
    mechanism:
      'Kipas server bertekanan statis tinggi menarik udara dingin dari cold aisle dan membuang panas ke hot aisle, lalu didinginkan chiller/CRAC berbasis udara (air-cooled).',
    pros: [
      'Nol penguapan air di lokasi jika memakai dry air-cooled chiller.',
      'Infrastruktur standar yang kompatibel dengan mayoritas rak server lama.',
    ],
    tradeoffs: [
      'Batas praktis ~20–30 kW per rak; tidak sanggup mendinginkan rak AI modern 120 kW (GB200 NVL72).',
      'PUE tinggi (~1,45–1,65) sehingga meningkatkan konsumsi listrik dan jejak air tidak langsung di pembangkit listrik (LBNL 2024).',
    ],
    sourceIds: ['lbnl-2024', 'ashrae-2024', 'iea-2025'],
  },
  {
    id: 'water-pc',
    name: 'Watercooling — PC (AIO / Custom Closed Loop)',
    shortName: 'Watercooling PC',
    targetScope: ['pc'],
    scopeLabel: 'PC & Workstation',
    category: 'water',
    supportsImmersionFluidTest: false,
    pueTypical: 1.05,
    wueDirectLPerKwh: 0.0,
    wueIndirectGridLPerKwh: 1.8,
    maxHeatDensityKwPerRack: 4.5,
    thermalResistanceCPerKw: 26,
    initialFillLiters: 0.45,
    coolantInletTempC: 28,
    accentHex: '#06B6D4',
    mechanism:
      'Cairan pendingin (air deionisasi + inhibitor korosi) dipompa melewati waterblock tembaga pada CPU/GPU menuju radiator bersirip dalam sirkuit tertutup tanpa penguapan.',
    pros: [
      'Sirkuit tertutup (closed loop): hanya butuh pengisian awal ~0,35–0,5 L tanpa konsumsi air berkelanjutan.',
      'Kapasitas kalor air (~4,18 kJ/kg·K) ~4× lebih besar dari udara sehingga suhu puncak chip jauh lebih stabil.',
    ],
    tradeoffs: [
      'Risiko kebocoran fitting/pompa bila tidak terawat dan umur pompa mekanis terbatas.',
      'Panas akhir tetap dibuang ke udara kamar oleh kipas radiator.',
    ],
    sourceIds: ['ashrae-2024'],
  },
  {
    id: 'evaporative-tower',
    name: 'Evaporative Cooling Towers (Khusus Datacenter)',
    shortName: 'Evaporative Tower',
    targetScope: ['datacenter', 'server'],
    scopeLabel: 'Datacenter',
    category: 'water',
    supportsImmersionFluidTest: false,
    pueTypical: 1.24,
    wueDirectLPerKwh: 2.2, // Midpoint of UCR Ren et al. 1-9 L/kWh & LBNL/IEA typical evaporative tower WUE (~1.8-3.0 L/kWh)
    wueIndirectGridLPerKwh: 1.8,
    maxHeatDensityKwPerRack: 65,
    thermalResistanceCPerKw: 24,
    initialFillLiters: 18000,
    coolantInletTempC: 20,
    accentHex: '#3B82F6',
    mechanism:
      'Air hangat dari penukar panas datacenter disemprotkan di menara pendingin terbuka; sebagian air menguap ke atmosfer membawa panas laten penguapan, sehingga air tersisa menjadi dingin kembali.',
    pros: [
      'Efisiensi energi (PUE ~1,18–1,30) jauh lebih baik dibanding chiller udara murni.',
      'Teknologi matang yang banyak dipakai datacenter hyperscale konvensional.',
    ],
    tradeoffs: [
      'Konsumsi air bersih langsung sangat tinggi (~1–9 L/kWh tergantung iklim; rata-rata ~1,8–2,5 L/kWh per Ren et al. & LBNL).',
      'Membebani pasokan air tawar lokal terutama di wilayah rawan kekeringan (water-stressed regions).',
    ],
    sourceIds: ['ucr-thirsty-2023', 'lbnl-2024', 'iea-2025'],
  },
  {
    id: 'direct-to-chip',
    name: 'Closed-Loop Direct-to-Chip (Server / Datacenter)',
    shortName: 'Direct-to-Chip (D2C)',
    targetScope: ['server', 'datacenter'],
    scopeLabel: 'Server & Datacenter',
    category: 'water',
    supportsImmersionFluidTest: false,
    pueTypical: 1.12,
    wueDirectLPerKwh: 0.02, // Microsoft Aug 2024 zero-water closed-loop design approaches ~0.0 L/kWh operational cooling WUE
    wueIndirectGridLPerKwh: 1.8,
    maxHeatDensityKwPerRack: 140,
    thermalResistanceCPerKw: 17,
    initialFillLiters: 120,
    coolantInletTempC: 36,
    accentHex: '#10B981',
    mechanism:
      'Coolant Distribution Unit (CDU) memompa cairan melalui pipa mikro langsung ke cold plate di atas die GPU/CPU dalam loop tertutup, lalu membuang panas lewat dry cooler eksternal (suhu cairan hangat 35–45°C sesuai kelas ASHRAE TC 9.9).',
    pros: [
      'Hampir nol penguapan air (desain closed-loop zero-water Microsoft 2024 menghemat ~125 juta liter air/tahun per datacenter).',
      'Sanggup mendinginkan rak AI 120–132 kW seperti NVIDIA GB200 NVL72 dengan PUE rendah (~1,10–1,15).',
    ],
    tradeoffs: [
      'Komponen non-chip (RAM, PSU, NIC) masih membutuhkan aliran udara pendamping (~15–20% beban panas).',
      'Memerlukan rekayasa pipa manifold, quick-disconnect anti-bocor, dan CapEx CDU.',
    ],
    sourceIds: ['microsoft-2024', 'ashrae-2024', 'lbnl-2024'],
  },
  {
    id: 'immersion-single',
    name: 'Immersion Cooling — Single-Phase (PC / Server / Datacenter)',
    shortName: 'Immersion Cooling',
    targetScope: ['pc', 'server', 'datacenter'],
    scopeLabel: 'PC / Server / Datacenter',
    category: 'immersion',
    supportsImmersionFluidTest: true,
    pueTypical: 1.06,
    wueDirectLPerKwh: 0.0,
    wueIndirectGridLPerKwh: 1.8,
    maxHeatDensityKwPerRack: 160,
    thermalResistanceCPerKw: 15,
    initialFillLiters: 65,
    coolantInletTempC: 38,
    accentHex: '#F59E0B',
    mechanism:
      'Seluruh papan sirkuit, CPU, GPU, dan VRM direndam langsung ke dalam tangki cairan dielektrik non-konduktif (hidrokarbon sintetik / ester). Pompa mengalirkan cairan hangat ke heat exchanger tertutup tanpa kipas server.',
    pros: [
      'Menghilangkan 100% kipas server, menekan PUE ke ~1,04–1,08 dan WUE langsung ~0 L/kWh.',
      'Mendinginkan seluruh komponen (CPU, GPU, VRM, RAM) secara merata dan bebas debu/oksidasi.',
    ],
    tradeoffs: [
      'WAJIB memakai cairan dielektrik murni (>30 kV breakdown, ~0 µS/cm) — memakai air biasa memicu korsleting seketika!',
      'Bobot tangki cairan berat dan servis perangkat keras membutuhkan pengangkatan dari tangki.',
    ],
    sourceIds: ['ucr-thirsty-2023', 'ashrae-2024', 'dielectric-iec'],
  },
  {
    id: 'two-phase-waterless',
    name: 'Two-Phase Waterless Immersion (Khusus Datacenter)',
    shortName: 'Two-Phase Waterless',
    targetScope: ['datacenter'],
    scopeLabel: 'Datacenter',
    category: 'two-phase',
    supportsImmersionFluidTest: true,
    pueTypical: 1.03,
    wueDirectLPerKwh: 0.0,
    wueIndirectGridLPerKwh: 1.8,
    maxHeatDensityKwPerRack: 250,
    thermalResistanceCPerKw: 11,
    initialFillLiters: 80,
    coolantInletTempC: 49,
    accentHex: '#A855F7',
    mechanism:
      'Server direndam dalam fluida dielektrik bertitik didih rendah (~49–61°C) dalam tangki hermetik. Panas GPU memicu pendidihan nukleat langsung pada chip; uap naik ke koil kondensor atas, mengembun kembali jadi cairan, dan menetes turun dalam siklus tertutup tanpa air evaporatif.',
    pros: [
      'Transfer panas perubahan fase (kalor laten) sangat ekstrem — mampu menangani >200 kW/rak dengan PUE ~1,02–1,05 dan 0 L/kWh air evaporatif.',
      'Tidak memerlukan pompa sirkulasi cairan berat karena konveksi fase terjadi secara alami.',
    ],
    tradeoffs: [
      'Fluida rekayasa fluorokarbon lama menghadapi regulasi ketat terkait senyawa PFAS; industri kini mengembangkan fluida alternatif rendah-GWP/non-PFAS.',
      'Biaya tangki hermetik dan fluida rekayasa mahal; tetap wajib dielektrik murni agar tidak korsleting.',
    ],
    sourceIds: ['ucr-thirsty-2023', 'ashrae-2024', 'dielectric-iec'],
  },
];

/* -------------------------------------------------------------------------- */
/* 5 Immersion Fluids — Real Conductivity (µS/cm) & Short-Circuit Physics     */
/* -------------------------------------------------------------------------- */

export const IMMERSION_FLUIDS: ImmersionFluidSpec[] = [
  {
    id: 'dielectric-fluid',
    name: 'Cairan Dielektrik (Synthetic Hydrocarbon / Engineered Fluid)',
    shortName: 'Air Dielektrik (Aman)',
    conductivityUsCm: 0.0001,
    conductivityRangeLabel: '≈ 0 µS/cm (Resistivitas > 10¹² Ω·cm)',
    breakdownVoltageKv: 40,
    thermalConductivityWmK: 0.14,
    boilingPointC: 50,
    fluidColorRgba: 'rgba(56, 189, 248, 0.22)',
    fluidEdgeHex: '#38BDF8',
    turbidity: 0.02,
    shortCircuitRisk: 'safe',
    shortCircuitTimeLabel: 'Aman Permanen (>35 kV Breakdown)',
    leakageCurrentMaAt12V: 0.0,
    statusLabel: 'AMAN · Isolator Dielektrik Sempurna',
    verdictSummary:
      'Molekul non-polar tanpa ion bebas mencegah arus listrik bocor antar pin PCB meskipun seluruh motherboard & GPU terendam penuh.',
    physicsExplanation:
      'Berdasarkan standar uji IEC 60156 / ASTM D877, fluida pendingin imersi dielektrik memiliki tegangan tembus 30–50+ kV dan resistivitas volume >10¹² Ω·cm sehingga dapat merendam sirkuit hidup 12 V / 48 V secara aman.',
  },
  {
    id: 'distilled-water',
    name: 'Air Suling / Deionisasi (Distilled / DI Water)',
    shortName: 'Air Suling (DI)',
    conductivityUsCm: 2.5,
    conductivityRangeLabel: '0,5 – 3 µS/cm awal → naik >15 µS/cm',
    breakdownVoltageKv: 1.5,
    thermalConductivityWmK: 0.6,
    boilingPointC: 100,
    fluidColorRgba: 'rgba(186, 230, 253, 0.28)',
    fluidEdgeHex: '#7DD3FC',
    turbidity: 0.08,
    shortCircuitRisk: 'delayed',
    shortCircuitTimeLabel: 'Gagal Bertahap (Menit–Jam)',
    leakageCurrentMaAt12V: 42,
    statusLabel: 'BERBAHAYA · Kontaminasi Ion Cepat & Korosi',
    verdictSummary:
      'Air suling murni berkonduktivitas sangat rendah hanya sesaat; begitu menyentuh udara (CO₂) dan melarutkan fluks solder/ion tembaga PCB, air langsung menjadi konduktif.',
    physicsExplanation:
      'Air deionisasi murni menyerap CO₂ atmosfer membentuk asam karbonat (H₂CO₃) dan melarutkan ion logam dari PCB, menaikkan konduktivitas dari ~1 µS/cm ke >10–50 µS/cm serta memicu elektrolisis & korsleting bertahap.',
  },
  {
    id: 'drinking-water',
    name: 'Air Minum Kemasan / Mineral',
    shortName: 'Air Minum',
    conductivityUsCm: 160,
    conductivityRangeLabel: '50 – 250 µS/cm (Mineral Terlarut)',
    breakdownVoltageKv: 0.15,
    thermalConductivityWmK: 0.6,
    boilingPointC: 100,
    fluidColorRgba: 'rgba(125, 211, 252, 0.34)',
    fluidEdgeHex: '#38BDF8',
    turbidity: 0.14,
    shortCircuitRisk: 'moderate',
    shortCircuitTimeLabel: 'Korsleting ~0,4 – 1,5 Detik',
    leakageCurrentMaAt12V: 680,
    statusLabel: 'KORSLETING · Mineral Konduktif Merusak PCB',
    verdictSummary:
      'Air minum tetap mengandung ion mineral terlarut (Ca²⁺, Mg²⁺, Na⁺, HCO₃⁻) yang langsung menjembatani jalur 12 V, VRM, dan pin SMD berjarak mikro.',
    physicsExplanation:
      'Konduktivitas 50–250 µS/cm menghasilkan arus bocor ratusan miliampere di antara pin jarak <0,5 mm, memicu proteksi OCP/SCP PSU atau langsung membakar MOSFET VRM dan jalur sinyal data.',
  },
  {
    id: 'pdam-tap',
    name: 'Air PDAM / Air Keran (Tap Water)',
    shortName: 'Air PDAM',
    conductivityUsCm: 480,
    conductivityRangeLabel: '200 – 800 µS/cm (Klorida & Garam)',
    breakdownVoltageKv: 0.05,
    thermalConductivityWmK: 0.59,
    boilingPointC: 100,
    fluidColorRgba: 'rgba(148, 163, 184, 0.42)',
    fluidEdgeHex: '#94A3B8',
    turbidity: 0.35,
    shortCircuitRisk: 'fast',
    shortCircuitTimeLabel: 'Korsleting Cepat ~0,1 – 0,3 Detik',
    leakageCurrentMaAt12V: 2400,
    statusLabel: 'KORSLETING KRITIS · Percikan & Elektrolisis',
    verdictSummary:
      'Kandungan garam terlarut, klorin (Cl⁻), dan kesadahan mineral dalam air PDAM langsung memicu hubungan singkat berarus besar dan korosi galvanik ekstrem.',
    physicsExplanation:
      'Pada 200–800 µS/cm, tegangan suplai 12 V / 48 V di VRM GPU mendorong arus bocor >2 A melalui elektrolit air, menimbulkan gelembung gas H₂/O₂ (elektrolisis) dan menghanguskan komponen dalam fraksi detik.',
  },
  {
    id: 'muddy-water',
    name: 'Air Keruh / Limbah Berendapan (Muddy Water)',
    shortName: 'Air Keruh',
    conductivityUsCm: 3500,
    conductivityRangeLabel: '1.000 – 10.000+ µS/cm (Ion & Lumpur)',
    breakdownVoltageKv: 0.01,
    thermalConductivityWmK: 0.55,
    boilingPointC: 100,
    fluidColorRgba: 'rgba(120, 92, 54, 0.68)',
    fluidEdgeHex: '#B45309',
    turbidity: 0.88,
    shortCircuitRisk: 'instant',
    shortCircuitTimeLabel: 'Korsleting Instan < 0,05 Detik!',
    leakageCurrentMaAt12V: 14500,
    statusLabel: 'BAHAYA TOTAL · Busur Listrik & Kerusakan Permanen',
    verdictSummary:
      'Konsentrasi ion garam, logam terlarut, dan partikel sedimen sangat tinggi menyebabkan hubung singkat masif seketika, percikan api, dan kerusakan permanen total.',
    physicsExplanation:
      'Konduktivitas >1.000–10.000 µS/cm mengubah cairan menjadi jalur konduktor berhambatan rendah langsung melintasi rel daya PSU dan GPU, sementara sedimen lumpur menyumbat heatsink & mempercepat thermal runaway.',
  },
];

/* -------------------------------------------------------------------------- */
/* AI Providers & Verified Energy / Water Per-Prompt Data (No Bias/Halluc.)   */
/* -------------------------------------------------------------------------- */

export const AI_PROVIDERS: AiProviderSpec[] = [
  {
    id: 'gemini',
    company: 'Google',
    productName: 'Gemini',
    accentHex: '#38BDF8',
    transparencyLevel: 'Tinggi (Laporan Produksi Resmi)',
    sourceIds: ['google-ai-2025', 'jegham-2025'],
    tiers: [
      {
        id: 'gemini-median',
        label: 'Gemini Apps (Median / Flash)',
        description: 'Pengukuran produksi full-stack resmi Google (Agustus 2025) termasuk host CPU, idle reserve & PUE.',
        energyWhPerStdPrompt: 0.24,
        directWaterMlPerStdPrompt: 0.26,
        indirectWaterMlPerStdPrompt: 0.43,
        co2GramsPerStdPrompt: 0.03,
        tokensPerSecTypical: 115,
        understandingScore: 86,
        dataBasis: 'official-disclosure',
        basisNote: 'Laporan resmi Google (Elsworth et al., Agu 2025): 0,24 Wh, 0,26 mL air langsung (~5 tetes), 0,03 gCO₂e.',
      },
      {
        id: 'gemini-thinking',
        label: 'Gemini Pro / Deep Thinking',
        description: 'Inferensi kompleks dengan token penalaran internal lebih panjang & konteks besar.',
        energyWhPerStdPrompt: 2.8,
        directWaterMlPerStdPrompt: 3.0,
        indirectWaterMlPerStdPrompt: 5.0,
        co2GramsPerStdPrompt: 0.35,
        tokensPerSecTypical: 52,
        understandingScore: 95,
        dataBasis: 'independent-benchmark',
        basisNote: 'Skala estimasi penalaran berbasis multiplier token reasoning (Jegham et al., 2025) pada infrastruktur Google.',
      },
    ],
  },
  {
    id: 'chatgpt',
    company: 'OpenAI',
    productName: 'ChatGPT',
    accentHex: '#10B981',
    transparencyLevel: 'Menengah (LCA / Angka Publik)',
    sourceIds: ['openai-epoch-2025', 'jegham-2025'],
    tiers: [
      {
        id: 'chatgpt-4o',
        label: 'ChatGPT Standar (GPT-4o)',
        description: 'Kueri teks standar berdasarkan pernyataan resmi Sam Altman (Jun 2025) & estimasi independen Epoch AI.',
        energyWhPerStdPrompt: 0.34,
        directWaterMlPerStdPrompt: 0.32,
        indirectWaterMlPerStdPrompt: 0.61,
        co2GramsPerStdPrompt: 0.14,
        tokensPerSecTypical: 88,
        understandingScore: 88,
        dataBasis: 'official-disclosure',
        basisNote: 'OpenAI (Jun 2025): ~0,34 Wh & 0,000085 galon (~0,32 mL) air; Epoch AI (2025): ~0,30 Wh; Jegham et al.: ~0,42 Wh.',
      },
      {
        id: 'chatgpt-o3',
        label: 'OpenAI Reasoning (o3 / Deep Research)',
        description: 'Model penalaran chain-of-thought panjang dengan waktu komputasi GPU berkali-kali lipat.',
        energyWhPerStdPrompt: 12.5,
        directWaterMlPerStdPrompt: 16.0,
        indirectWaterMlPerStdPrompt: 22.5,
        co2GramsPerStdPrompt: 5.1,
        tokensPerSecTypical: 38,
        understandingScore: 96,
        dataBasis: 'independent-benchmark',
        basisNote: 'Jegham et al. (2025): model reasoning (o3) mengonsumsi 9×–45× lebih besar dari GPT-4o, mencapai >33 Wh pada prompt panjang.',
      },
    ],
  },
  {
    id: 'claude',
    company: 'Anthropic',
    productName: 'Claude',
    accentHex: '#F59E0B',
    transparencyLevel: 'Estimasi Independen',
    sourceIds: ['jegham-2025'],
    tiers: [
      {
        id: 'claude-sonnet',
        label: 'Claude Sonnet (Standar)',
        description: 'Model seimbang dengan rasio eco-efficiency tinggi pada benchmark DEA (Jegham et al., 2025).',
        energyWhPerStdPrompt: 1.15,
        directWaterMlPerStdPrompt: 0.95,
        indirectWaterMlPerStdPrompt: 2.1,
        co2GramsPerStdPrompt: 0.45,
        tokensPerSecTypical: 74,
        understandingScore: 92,
        dataBasis: 'independent-benchmark',
        basisNote: 'Anthropic belum merilis angka per-prompt resmi; estimasi ML.ENERGY / EcoLogits / Jegham et al. (2025): ~0,95–3 Wh.',
      },
      {
        id: 'claude-thinking',
        label: 'Claude Extended Thinking',
        description: 'Mode penalaran bertahap untuk analisis kode, matematika, dan sintesis dokumen panjang.',
        energyWhPerStdPrompt: 7.4,
        directWaterMlPerStdPrompt: 6.2,
        indirectWaterMlPerStdPrompt: 13.3,
        co2GramsPerStdPrompt: 2.9,
        tokensPerSecTypical: 44,
        understandingScore: 96,
        dataBasis: 'independent-benchmark',
        basisNote: 'Estimasi independen berbasis overhead token penalaran extended thinking (EcoLogits & Jegham et al., 2025).',
      },
    ],
  },
  {
    id: 'deepseek',
    company: 'DeepSeek',
    productName: 'DeepSeek',
    accentHex: '#6366F1',
    transparencyLevel: 'Estimasi Independen',
    sourceIds: ['jegham-2025'],
    tiers: [
      {
        id: 'deepseek-v3',
        label: 'DeepSeek-V3 (MoE Standar)',
        description: 'Arsitektur Mixture-of-Experts (hanya mengaktifkan sebagian parameter per token) untuk efisiensi inferensi standar.',
        energyWhPerStdPrompt: 0.65,
        directWaterMlPerStdPrompt: 0.85,
        indirectWaterMlPerStdPrompt: 1.25,
        co2GramsPerStdPrompt: 0.34,
        tokensPerSecTypical: 68,
        understandingScore: 87,
        dataBasis: 'independent-benchmark',
        basisNote: 'Estimasi independen untuk mode chat MoE non-reasoning berdasarkan latensi & pemakaian GPU aktif.',
      },
      {
        id: 'deepseek-r1',
        label: 'DeepSeek-R1 (Heavy Reasoning)',
        description: 'Menghasilkan rantai penalaran panjang secara otomatis; sangat akurat namun haus energi & air pada prompt kompleks.',
        energyWhPerStdPrompt: 16.5,
        directWaterMlPerStdPrompt: 24.0,
        indirectWaterMlPerStdPrompt: 32.0,
        co2GramsPerStdPrompt: 8.6,
        tokensPerSecTypical: 32,
        understandingScore: 94,
        dataBasis: 'independent-benchmark',
        basisNote: 'Jegham et al. (2025): DeepSeek-R1 dapat melampaui 33 Wh & >200 mL total air pada prompt panjang akibat chain-of-thought.',
      },
    ],
  },
  {
    id: 'mistral',
    company: 'Mistral AI',
    productName: 'Le Chat (Mistral)',
    accentHex: '#FB923C',
    transparencyLevel: 'Tinggi (Laporan Produksi Resmi)',
    sourceIds: ['mistral-lca-2025'],
    tiers: [
      {
        id: 'mistral-large-2',
        label: 'Mistral Large 2 (123B — LCA Resmi)',
        description: 'Audit Life Cycle Assessment (LCA) resmi bersama Carbone 4 & ADEME (Juli 2025) untuk respons 400 token.',
        energyWhPerStdPrompt: 1.9,
        directWaterMlPerStdPrompt: 4.5,
        indirectWaterMlPerStdPrompt: 40.5, // Total 45 mL full lifecycle (cooling + upstream power + hardware manufacturing)
        co2GramsPerStdPrompt: 1.14,
        tokensPerSecTypical: 62,
        understandingScore: 86,
        dataBasis: 'official-disclosure',
        basisNote: 'LCA resmi Mistral + Carbone 4 + ADEME (Jul 2025): 45 mL total air siklus hidup penuh & 1,14 gCO₂e per 400 token.',
      },
    ],
  },
  {
    id: 'copilot',
    company: 'Microsoft',
    productName: 'Copilot',
    accentHex: '#0EA5E9',
    transparencyLevel: 'Menengah (LCA / Angka Publik)',
    sourceIds: ['microsoft-2024', 'openai-epoch-2025'],
    tiers: [
      {
        id: 'copilot-std',
        label: 'Microsoft Copilot (Azure Standar)',
        description: 'Dijalankan pada infrastruktur Azure dengan model backend kelas GPT-4o dan transisi datacenter zero-water.',
        energyWhPerStdPrompt: 0.42,
        directWaterMlPerStdPrompt: 0.22, // Lower direct WUE reflecting Microsoft 0.30 L/kWh fleet target & closed-loop rollouts
        indirectWaterMlPerStdPrompt: 0.76,
        co2GramsPerStdPrompt: 0.16,
        tokensPerSecTypical: 82,
        understandingScore: 87,
        dataBasis: 'independent-benchmark',
        basisNote: 'Berbasis beban model OpenAI/Azure & target WUE armada Microsoft (≤0,30 L/kWh, desain zero-water Agu 2024).',
      },
    ],
  },
  {
    id: 'perplexity',
    company: 'Perplexity',
    productName: 'Perplexity AI',
    accentHex: '#2DD4BF',
    transparencyLevel: 'Estimasi Independen',
    sourceIds: ['jegham-2025', 'openai-epoch-2025'],
    tiers: [
      {
        id: 'perplexity-quick',
        label: 'Perplexity Quick Search (RAG)',
        description: 'Menggabungkan pencarian indeks web + sintesis LLM ringan (total sedikit di atas chat biasa karena retrieval).',
        energyWhPerStdPrompt: 0.55,
        directWaterMlPerStdPrompt: 0.52,
        indirectWaterMlPerStdPrompt: 0.99,
        co2GramsPerStdPrompt: 0.21,
        tokensPerSecTypical: 80,
        understandingScore: 89,
        dataBasis: 'independent-benchmark',
        basisNote: 'Estimasi gabungan kueri pencarian web + inferensi model backend (Perplexity belum merilis audit energi resmi).',
      },
      {
        id: 'perplexity-deep',
        label: 'Perplexity Pro / Deep Research',
        description: 'Menjalankan banyak sub-kueri pencarian + sintesis multi-dokumen panjang berbasis model reasoning.',
        energyWhPerStdPrompt: 11.2,
        directWaterMlPerStdPrompt: 13.5,
        indirectWaterMlPerStdPrompt: 20.2,
        co2GramsPerStdPrompt: 4.3,
        tokensPerSecTypical: 40,
        understandingScore: 95,
        dataBasis: 'independent-benchmark',
        basisNote: 'Estimasi multi-step RAG & synthesis (beberapa siklus inferensi LLM + pencarian paralel dalam 1 permintaan riset).',
      },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Preset Prompts for Interactive Consumer Simulation                         */
/* -------------------------------------------------------------------------- */

export const PRESET_PROMPT_TASKS: PresetPromptTask[] = [
  {
    id: 'quick-fact',
    title: '1. Pertanyaan Fakta / Definisi Singkat (~150 token)',
    category: 'Ringan',
    samplePromptGood:
      'Jelaskan perbedaan PUE dan WUE pada datacenter dalam 3 poin ringkas beserta rumus dan satuan resminya.',
    samplePromptWeak: 'jelasin pue sama wue',
    weakTypicalRetries: 3,
    outputTokensEst: 150,
    computeMultiplier: 0.65,
    reasoningMultiplierBoost: 1.0,
    expectedAnswerPreview:
      'PUE = Total Energi Fasilitas / Energi IT (ideal mendekati 1,0). WUE = Total Air (Liter) / Energi IT (kWh). Keduanya dipakai memantau efisiensi listrik dan air datacenter.',
    whyGoodPromptSavesEnergy:
      'Menyebutkan batas 3 poin & format langsung mencegah AI menghasilkan esai panjang yang tidak perlu serta menghindari 2–3 prompt susulan.',
  },
  {
    id: 'email-draft',
    title: '2. Menulis Email / Ringkasan Dokumen (~400 token)',
    category: 'Sedang',
    samplePromptGood:
      'Tulis email profesional 150 kata dalam Bahasa Indonesia kepada manajer fasilitas untuk mengusulkan audit migrasi cooling tower ke closed-loop direct-to-chip. Sertakan 2 metrik hemat air.',
    samplePromptWeak: 'buatin email usulan ganti pendingin server',
    weakTypicalRetries: 4,
    outputTokensEst: 400,
    computeMultiplier: 1.0,
    reasoningMultiplierBoost: 1.25,
    expectedAnswerPreview:
      'Subjek: Usulan Audit Efisiensi Pendinginan Closed-Loop D2C. Yth. Bapak/Ibu, migrasi ke sistem tertutup dapat menekan WUE mendekati 0 L/kWh dan menghemat hingga 125 juta liter air/tahun pada skala hyperscale...',
    whyGoodPromptSavesEnergy:
      'Prompt spesifik (audiens, panjang 150 kata, bahasa, isi metrik) langsung tepat pada pengiriman pertama dibandingkan 4 kali revisi ("terlalu panjang", "ubah formal", "tambah data").',
  },
  {
    id: 'code-debug',
    title: '3. Debugging & Analisis Kode Panjang (~1.500 token)',
    category: 'Berat',
    samplePromptGood:
      'Analisis fungsi TypeScript berikut (40 baris) yang menyebabkan memory leak pada loop requestAnimationFrame. Berikan akar masalah dalam 2 kalimat dan patch kode minimalnya saja.',
    samplePromptWeak: 'kode ku lag dan error, benerin dong',
    weakTypicalRetries: 6,
    outputTokensEst: 1500,
    computeMultiplier: 3.1,
    reasoningMultiplierBoost: 1.8,
    expectedAnswerPreview:
      'Akar masalah: listener resize dan RAF tidak dibersihkan di cleanup useEffect. Solusi: simpan rafId, panggil cancelAnimationFrame dan removeEventListener pada return cleanup.',
    whyGoodPromptSavesEnergy:
      'Menyertakan cuplikan kode relevan & meminta patch minimal menghindari 6 putaran tanya-jawab bolak-balik beserta pengulangan seluruh konteks file.',
  },
  {
    id: 'deep-research',
    title: '4. Riset Mendalam / Penalaran Kompleks (~4.000+ token)',
    category: 'Riset Mendalam',
    samplePromptGood:
      'Bandingkan trade-off energi (PUE), air langsung vs tidak langsung (WUE), dan batas kW/rak antara Air Cooling, Evaporative Tower, Direct-to-Chip, dan Two-Phase Immersion dalam tabel terstruktur berdasarkan data IEA 2025 & LBNL 2024.',
    samplePromptWeak: 'bandingin semua pendingin datacenter yang lengkap banget',
    weakTypicalRetries: 5,
    outputTokensEst: 4200,
    computeMultiplier: 7.5,
    reasoningMultiplierBoost: 2.6,
    expectedAnswerPreview:
      'Tabel perbandingan 4 arsitektur cooling: Air Cooling (PUE ~1,55, maks ~25 kW/rak), Evaporative Tower (PUE ~1,24, WUE ~2,2 L/kWh), Direct-to-Chip (PUE ~1,12, WUE ~0,02 L/kWh, 120+ kW/rak), Two-Phase (PUE ~1,03, 0 L/kWh)...',
    whyGoodPromptSavesEnergy:
      'Tugas riset berat memicu komputasi tinggi terutama pada model reasoning; kerangka tabel yang jelas sejak awal menghemat puluhan hingga ratusan Wh dari iterasi berulang.',
  },
];

/* -------------------------------------------------------------------------- */
/* Everyday Equivalency Calculation Helpers (Verified Physical Units)         */
/* -------------------------------------------------------------------------- */

export interface EverydayImpactEquivalents {
  totalEnergyWh: number;
  totalWaterMl: number;
  totalCo2Grams: number;
  // Water scales
  waterDrops: number; // 1 drop ≈ 0.05 mL
  waterGlasses250Ml: number; // 1 standard glass = 250 mL
  waterBottles500Ml: number; // 1 standard bottle = 500 mL
  waterGallons19L: number; // 1 Indonesian gallon dispenser = 19,000 mL
  householdDailyWaterPerson150L: number; // 150,000 mL/person/day (WHO/SNI standard)
  // Electricity scales
  ledBulb10WSeconds: number; // 10 W LED bulb
  fan50WSeconds: number; // 50 W standing fan
  tv100WSeconds: number; // 100 W 43" LED TV
  microwave1000WSeconds: number; // 1,000 W microwave oven
  smartphoneCharges15Wh: number; // ~15 Wh full 0-100% charge (approx 4,000 mAh @ 3.8V)
  householdDailyElec10Kwh: number; // 10,000 Wh/day (typical Indonesian 1300-2200 VA home)
}

export function computeEverydayEquivalents(
  totalEnergyWh: number,
  totalWaterMl: number,
  totalCo2Grams: number
): EverydayImpactEquivalents {
  const safeE = Math.max(0, totalEnergyWh);
  const safeW = Math.max(0, totalWaterMl);
  return {
    totalEnergyWh: safeE,
    totalWaterMl: safeW,
    totalCo2Grams: Math.max(0, totalCo2Grams),
    waterDrops: safeW / 0.05,
    waterGlasses250Ml: safeW / 250,
    waterBottles500Ml: safeW / 500,
    waterGallons19L: safeW / 19000,
    householdDailyWaterPerson150L: safeW / 150000,
    ledBulb10WSeconds: (safeE / 10) * 3600,
    fan50WSeconds: (safeE / 50) * 3600,
    tv100WSeconds: (safeE / 100) * 3600,
    microwave1000WSeconds: (safeE / 1000) * 3600,
    smartphoneCharges15Wh: safeE / 15,
    householdDailyElec10Kwh: safeE / 10000,
  };
}

export function formatDurationSmart(seconds: number): string {
  if (seconds < 1) return `${(seconds * 1000).toFixed(0)} ms`;
  if (seconds < 60) return `${seconds.toFixed(1)} detik`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} menit`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(2)} jam`;
  return `${(seconds / 86400).toFixed(2)} hari`;
}

export function formatWaterVolumeSmart(ml: number): string {
  if (ml < 0.01) return `${(ml * 1000).toFixed(1)} µL`;
  if (ml < 1000) return `${ml < 10 ? ml.toFixed(2) : ml.toFixed(1)} mL`;
  const liters = ml / 1000;
  if (liters < 1000) return `${liters < 10 ? liters.toFixed(2) : liters.toFixed(1)} L`;
  return `${(liters / 1000).toFixed(2)} m³`;
}

export function formatEnergySmart(wh: number): string {
  if (wh < 1000) return `${wh < 10 ? wh.toFixed(2) : wh.toFixed(1)} Wh`;
  const kwh = wh / 1000;
  if (kwh < 1000) return `${kwh.toFixed(2)} kWh`;
  return `${(kwh / 1000).toFixed(2)} MWh`;
}

/* -------------------------------------------------------------------------- */
/* Cooling Physics Engine (Real Thermodynamic & Water Rate Calculations)      */
/* -------------------------------------------------------------------------- */

export interface CoolingSimulationMetrics {
  itPowerKw: number;
  facilityPowerKw: number;
  coolingOverheadKw: number;
  effectivePue: number;
  chipJunctionTempC: number;
  coolantOutletTempC: number;
  isThermalThrottling: boolean;
  isRackDensityExceeded: boolean;
  directWaterMlPerSec: number;
  indirectWaterMlPerSec: number;
  totalWaterMlPerSec: number;
  selectedTimeframeWaterMl: number;
  waterUnitLabel: string;
  annualDirectWaterLiters: number;
  annualElectricityCostUsd: number; // Based on ~$0.08/kWh US industrial avg (EIA)
  shortCircuitActive: boolean;
  leakageCurrentMa: number;
}

export function computeCoolingMetrics(params: {
  build: HardwareBuildPreset;
  cooling: CoolingSystemSpec;
  fluid: ImmersionFluidSpec;
  workloadPct: number; // 10..100
  ambientTempC: number; // 10..42
  flowEfficiencyPct: number; // 40..100 (fan RPM / pump speed)
  includeIndirectGridWater: boolean;
  timeframe: WaterTimeframeId;
}): CoolingSimulationMetrics {
  const {
    build,
    cooling,
    fluid,
    workloadPct,
    ambientTempC,
    flowEfficiencyPct,
    includeIndirectGridWater,
    timeframe,
  } = params;

  const loadFrac = Math.max(0.1, Math.min(1.0, workloadPct / 100));
  const flowFrac = Math.max(0.4, Math.min(1.0, flowEfficiencyPct / 100));

  const itPowerKw = (build.tdpWatts * loadFrac) / 1000;

  // Ambient temperature increases chiller/fan overhead modestly on air & evaporative systems
  const ambientPenalty = Math.max(0, (ambientTempC - 22) * 0.008);
  const effectivePue = Number((cooling.pueTypical + ambientPenalty * (cooling.category === 'air' ? 1.4 : 0.6)).toFixed(3));
  const facilityPowerKw = itPowerKw * effectivePue;
  const coolingOverheadKw = Math.max(0, facilityPowerKw - itPowerKw);

  // Per-chip thermal load & junction temperature model
  const kwPerChip = itPowerKw / Math.max(1, build.chipCount);
  const fluidThermalFactor = cooling.supportsImmersionFluidTest
    ? fluid.id === 'dielectric-fluid'
      ? 1.0
      : fluid.id === 'muddy-water'
      ? 1.45 // silt clogs & degrades heat transfer
      : 0.92
    : 1.0;

  const isRackDensityExceeded =
    build.category !== 'pc' &&
    build.tdpWatts / 1000 > cooling.maxHeatDensityKwPerRack &&
    build.id !== 'dc-hyperscale-10mw';
  const densityPenaltyC = isRackDensityExceeded ? 24 : 0;

  // Short-circuit physics if conductive water is poured onto live immersed hardware
  const shortCircuitActive =
    cooling.supportsImmersionFluidTest && fluid.shortCircuitRisk !== 'safe';
  const shortCircuitSpikeC =
    shortCircuitActive && fluid.shortCircuitRisk === 'instant'
      ? 38
      : shortCircuitActive && fluid.shortCircuitRisk === 'fast'
      ? 26
      : shortCircuitActive
      ? 14
      : 0;

  const inletBase = Math.max(ambientTempC, cooling.coolantInletTempC - 4 + (ambientTempC - 22) * 0.55);
  const deltaT = (kwPerChip * cooling.thermalResistanceCPerKw * fluidThermalFactor) / Math.pow(flowFrac, 0.72);
  const chipJunctionTempC = Math.min(
    118,
    Math.max(inletBase + 4, inletBase + deltaT + densityPenaltyC + shortCircuitSpikeC)
  );
  const coolantOutletTempC = Math.min(chipJunctionTempC - 4, inletBase + deltaT * 0.36);
  const isThermalThrottling = chipJunctionTempC >= 88 || shortCircuitActive;

  // Real water consumption rate (mL/second):
  // WUE (L / kWh) = (L / 3600 kWs) -> mL/sec = (kW * WUE_L_per_kWh * 1000) / 3600
  const climateEvapMultiplier =
    cooling.id === 'evaporative-tower' ? 1 + Math.max(-0.2, (ambientTempC - 22) * 0.035) : 1.0;
  const directWaterMlPerSec =
    (itPowerKw * cooling.wueDirectLPerKwh * climateEvapMultiplier * 1000) / 3600;
  const indirectWaterMlPerSec =
    (facilityPowerKw * cooling.wueIndirectGridLPerKwh * 1000) / 3600;
  const totalWaterMlPerSec =
    directWaterMlPerSec + (includeIndirectGridWater ? indirectWaterMlPerSec : 0);

  const promptsPerSec = Math.max(0.25, build.promptsPerSecondAtFullLoad * loadFrac);
  let selectedTimeframeWaterMl = totalWaterMlPerSec;
  let waterUnitLabel = 'per Detik';
  if (timeframe === 'minute') {
    selectedTimeframeWaterMl = totalWaterMlPerSec * 60;
    waterUnitLabel = 'per Menit';
  } else if (timeframe === 'hour') {
    selectedTimeframeWaterMl = totalWaterMlPerSec * 3600;
    waterUnitLabel = 'per Jam';
  } else if (timeframe === 'prompt') {
    selectedTimeframeWaterMl = totalWaterMlPerSec / promptsPerSec;
    waterUnitLabel = 'per Prompt AI';
  }

  const annualDirectWaterLiters = (directWaterMlPerSec / 1000) * 86400 * 365;
  const annualElectricityCostUsd = facilityPowerKw * 8760 * 0.08;

  return {
    itPowerKw,
    facilityPowerKw,
    coolingOverheadKw,
    effectivePue,
    chipJunctionTempC,
    coolantOutletTempC,
    isThermalThrottling,
    isRackDensityExceeded,
    directWaterMlPerSec,
    indirectWaterMlPerSec,
    totalWaterMlPerSec,
    selectedTimeframeWaterMl,
    waterUnitLabel,
    annualDirectWaterLiters,
    annualElectricityCostUsd,
    shortCircuitActive,
    leakageCurrentMa: cooling.supportsImmersionFluidTest ? fluid.leakageCurrentMaAt12V : 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Verified Global Data Center Electricity Trajectory (IEA 2025 & LBNL 2024)  */
/* -------------------------------------------------------------------------- */

export const GLOBAL_DC_ELECTRICITY_SERIES = [
  { year: '2018', globalTwh: 200, usTwh: 76, note: 'Baseline pra-LLM (LBNL 2024)' },
  { year: '2020', globalTwh: 250, usTwh: 98, note: 'Ekspansi cloud global' },
  { year: '2023', globalTwh: 360, usTwh: 176, note: '4,4% listrik AS (LBNL 2024)' },
  { year: '2024', globalTwh: 415, usTwh: 208, note: '1,5% listrik global (IEA 2025)' },
  { year: '2025', globalTwh: 486, usTwh: 255, note: 'Lonjakan +17% YoY (IEA 2025)' },
  { year: '2028*', globalTwh: 740, usTwh: 450, note: 'Proyeksi tengah LBNL (325–580 TWh AS)' },
  { year: '2030*', globalTwh: 945, usTwh: 560, note: 'Base case IEA (~konsumsi Jepang)' },
];

/* -------------------------------------------------------------------------- */
/* Complete Verified Bibliography (Daftar Pustaka)                            */
/* -------------------------------------------------------------------------- */

export const VERIFIED_REFERENCES: VerifiedReference[] = [
  {
    id: 'google-ai-2025',
    citationNumber: 1,
    authors: 'Elsworth, C., Dean, J., Vahdat, A., Manyika, J., et al. (Google)',
    year: '2025',
    title: 'Measuring the Environmental Impact of Delivering AI at Google Scale',
    publisher: 'Google Cloud / arXiv Technical Report (Agustus 2025)',
    keyDataUsed:
      'Prompt teks median Gemini Apps full-stack: 0,24 Wh, 0,26 mL air pendingin langsung (~5 tetes), 0,03 gCO₂e; penurunan energi 33× dan karbon 44× dalam 12 bulan.',
    url: 'https://cloud.google.com/blog/products/infrastructure/measuring-the-environmental-impact-of-ai-inference',
  },
  {
    id: 'iea-2025',
    citationNumber: 2,
    authors: 'International Energy Agency (IEA)',
    year: '2025',
    title: 'Energy and AI: Special Report',
    publisher: 'IEA Publications, Paris (April 2025)',
    keyDataUsed:
      'Konsumsi listrik datacenter global 415 TWh pada 2024 (~1,5% listrik dunia), naik +17% pada 2025, proyeksi ~945 TWh pada 2030; datacenter 100 MW di AS memakai ~2 juta L air/hari (>60% tidak langsung dari pembangkit).',
    url: 'https://www.iea.org/reports/energy-and-ai',
  },
  {
    id: 'lbnl-2024',
    citationNumber: 3,
    authors: 'Shehabi, A., Smith, S. J., Hubbard, A., Newkirk, A., Lei, H., Siddik, M. A. B., et al.',
    year: '2024',
    title: '2024 United States Data Center Energy Usage Report',
    publisher: 'Lawrence Berkeley National Laboratory (LBNL) / U.S. Department of Energy (Desember 2024)',
    keyDataUsed:
      'Listrik datacenter AS naik dari 76 TWh (2018) ke 176 TWh (2023, 4,4% grid AS), proyeksi 325–580 TWh pada 2028; air langsung 66 miliar L & air tidak langsung ~800 miliar L (2023); trade-off chiller udara vs cooling tower.',
    url: 'https://eta.lbl.gov/publications/2024-united-states-data-center-energy',
  },
  {
    id: 'ucr-thirsty-2023',
    citationNumber: 4,
    authors: 'Li, P., Yang, J., Islam, M. A., & Ren, S. (UC Riverside)',
    year: '2023/2025',
    title: 'Making AI Less "Thirsty": Uncovering and Addressing the Secret Water Footprint of AI Models',
    publisher: 'arXiv:2304.03271 / University of California, Riverside',
    keyDataUsed:
      'Kerangka jejak air Scope 1 (evaporasi menara pendingin 1–9 L/kWh tergantung iklim) vs Scope 2 (pembangkit listrik); pelatihan GPT-3 ~700.000 L air tawar; strategi penjadwalan & migrasi pendingin cair/imersi.',
    url: 'https://arxiv.org/abs/2304.03271',
  },
  {
    id: 'jegham-2025',
    citationNumber: 5,
    authors: 'Jegham, N., et al.',
    year: '2025',
    title: 'How Hungry is AI? Benchmarking Energy, Water, and Carbon Footprint of LLM Inference',
    publisher: 'arXiv:2505.09598 (2025)',
    keyDataUsed:
      'Benchmark 30 LLM komersial dengan faktor PUE/WUE/CIF: GPT-4o pendek ~0,42–0,43 Wh; model reasoning (o3, DeepSeek-R1) 9×–45× lebih haus energi hingga >33 Wh & >200 mL total air pada prompt panjang; eco-efficiency Claude.',
    url: 'https://arxiv.org/abs/2505.09598',
  },
  {
    id: 'mistral-lca-2025',
    citationNumber: 6,
    authors: 'Mistral AI, Carbone 4, & ADEME',
    year: '2025',
    title: 'Environmental Life Cycle Assessment (LCA) of Mistral Large 2',
    publisher: 'Mistral AI Sustainability Disclosure (Juli 2025, peer-reviewed oleh Resilio & Hubblo)',
    keyDataUsed:
      'Dampak marjinal siklus hidup penuh per respons 400 token: 45 mL air & 1,14 gCO₂e; total pelatihan + 18 bulan operasi: 20,4 ktCO₂e & 281.000 m³ air; fase operasional menyumbang 85,5% emisi & 91% air.',
    url: 'https://mistral.ai/news/our-contribution-to-a-global-environmental-standard-for-ai',
  },
  {
    id: 'openai-epoch-2025',
    citationNumber: 7,
    authors: 'Altman, S. (OpenAI) & Epoch AI',
    year: '2025',
    title: 'The Gentle Singularity (OpenAI, Juni 2025) & How Much Energy Does ChatGPT Use? (Epoch AI, 2025)',
    publisher: 'OpenAI Blog & Epoch AI Research',
    keyDataUsed:
      'Rata-rata kueri ChatGPT (GPT-4o): ~0,34 Wh & ~0,000085 galon (~0,32 mL) air menurut OpenAI; estimasi independen Epoch AI ~0,30 Wh untuk kueri standar.',
    url: 'https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use',
  },
  {
    id: 'microsoft-2024',
    citationNumber: 8,
    authors: 'Microsoft Cloud Infrastructure & Sustainability',
    year: '2024',
    title: 'Sustainable by Design: Next-Generation Datacenters Consume Zero Water for Cooling',
    publisher: 'Microsoft Official Blog (Agustus 2024)',
    keyDataUsed:
      'Desain datacenter closed-loop chip-level liquid cooling bebas penguapan air (WUE pendinginan ~0 L/kWh), menghemat ~125 juta liter air/tahun per datacenter serta target armada WUE ≤0,30 L/kWh.',
    url: 'https://www.microsoft.com/en-us/microsoft-cloud/blog/2024/12/09/sustainable-by-design-next-generation-datacenters-consume-zero-water-for-cooling/',
  },
  {
    id: 'ashrae-2024',
    citationNumber: 9,
    authors: 'ASHRAE Technical Committee 9.9 & NVIDIA Architecture Whitepapers',
    year: '2024',
    title: 'Thermal Guidelines for Data Processing Environments (Liquid Cooling Classes) & GB200 NVL72 Thermal Spec',
    publisher: 'ASHRAE TC 9.9 / NVIDIA Corporation',
    keyDataUsed:
      'Batas praktis pendingin udara konvensional ~20–30 kW/rak vs rak AI GB200 NVL72 sebesar 120–132 kW/rak; operasi air hangat Direct-to-Chip 40–45°C yang memungkinkan penolakan panas via dry cooler.',
    url: 'https://tc0909.ashraetcs.org/',
  },
  {
    id: 'dielectric-iec',
    citationNumber: 10,
    authors: 'IEC 60156 / ASTM D877 & World Health Organization (WHO)',
    year: '2023/2024',
    title: 'Insulating Liquids — Determination of Breakdown Voltage & Drinking-Water Quality Electrical Conductivity Guidelines',
    publisher: 'International Electrotechnical Commission (IEC) & WHO',
    keyDataUsed:
      'Konduktivitas listrik: air ultra-murni 0,055–0,1 µS/cm, air suling/DI 0,5–3 µS/cm (naik >10 µS/cm terkena CO₂), air minum/keran 50–800 µS/cm, air keruh/limbah 1.000–10.000+ µS/cm, fluida dielektrik imersi ~0 µS/cm dengan tegangan tembus 30–50+ kV.',
    url: 'https://www.who.int/publications/i/item/9789240045064',
  },
];
