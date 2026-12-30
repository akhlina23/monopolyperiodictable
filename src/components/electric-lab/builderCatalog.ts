// SiliconForge PC, AI Server & Datacenter Hardware Catalog (100% Original Brands)
// Progressive 5-Tier Facility Rules + Per-Model AI Skill Unlocks + Realistic Hardware Dependencies

export type BuilderMode = 'tycoon' | 'sandbox';

export type PartCategory =
  | 'graphics'
  | 'cases'
  | 'boards'
  | 'cpus'
  | 'memory'
  | 'storage'
  | 'psus'
  | 'cooling'
  | 'cables'
  | 'servers'
  | 'racks'
  | 'readyBuilt'
  | 'furniture';

export type RigFormFactor = 'pc-mini' | 'pc-mid' | 'open-frame' | 'server-air' | 'server-liquid';

export type SiteTierId =
  | 'home-room'
  | 'apartment-studio'
  | 'small-warehouse'
  | 'large-warehouse'
  | 'desert-hall';

export type AISkillKey = 'talk' | 'homework' | 'code' | 'reading' | 'planning' | 'ideas';

export interface CatalogPart {
  id: string;
  name: string;
  brand: string;
  category: PartCategory;
  price: number;
  watts: number;
  summary: string;
  accentHex: string;
  unlockGen?: number;
  minSiteTier?: SiteTierId;

  // Graphics / AI Accelerator specs
  teraflops?: number;
  minRamGB?: number;
  gpuTarget?:
    | 'pc-or-open'
    | 'workstation-or-server'
    | 'server-air'
    | 'server-liquid'
    | 'hydro-8x'
    | 'hydro-8z';

  // Case / Server Chassis specs
  formFactor?: RigFormFactor;
  maxDriveBays?: number;
  maxFanMounts?: number;
  maxPsuBays?: number;
  maxGpuBays?: number;
  chassisCoolingBonusW?: number;
  requiresRackType?: 'monolith-r4-air' | 'monolith-r4-hydro';

  // Motherboard specs
  boardGpuSlots?: number;
  boardRamSlots?: number;
  boardTarget?: 'pc-mini' | 'pc-mid' | 'open-frame' | 'server';

  // CPU specs
  cpuTarget?: 'pc-or-open' | 'server';

  // Memory specs
  ramGB?: number;
  isEccServerRam?: boolean;

  // Storage specs
  storageGB?: number;
  isServerSled?: boolean;

  // PSU specs
  psuWatts?: number;
  isServerPsu?: boolean;

  // Cooling specs
  coolingWatts?: number;
  coolingRole?: 'cpu-cooler' | 'case-fan' | 'server-fan' | 'room-cooler';
  ambientTempDeltaC?: number;
  roomCoolerType?: 'box-fan' | 'crac-30' | 'industrial-fan';

  // Cable / Network specs
  cableRole?: 'power' | 'network' | 'switch' | 'rack-power' | 'coolant-hose' | 'fiber';
  switchPorts?: number;

  // Rack specs
  rackSlots?: number;
  isLiquidRack?: boolean;
  rackCoolingWattsPerNode?: number;

  // Ready-built server node bundle
  readyBuiltSpec?: {
    chassisId: string;
    boardId: string;
    cpuId: string;
    gpuId: string;
    gpuCount: number;
    ramId: string;
    ramCount: number;
    storageId: string;
    psuId: string;
    psuCount: number;
    fanId?: string;
    fanCount?: number;
  };

  // Movable 3D Room Furniture specs (Roblox Build an AI style room customization)
  furnitureSpec?: {
    width: number;
    depth: number;
    height: number;
    walkable?: boolean;
  };
}

export interface SiteTierSpec {
  id: SiteTierId;
  order: number;
  name: string;
  shortName: string;
  price: number;
  // Facility progression caps (in Sandbox all caps become generous/unlimited!)
  allowsOpenFrame: boolean;
  allowsAirServers: boolean;
  allowsLiquidServers: boolean;
  requiresFiberSpine: boolean;
  hasIndustrialWallFans: boolean;
  maxPcs: number; // PCs / Open-frames
  maxServerNodes: number; // e.g., Small Warehouse = 8 servers max; Large Warehouse = 240 (60 racks * 4); Desert = 600+
  maxRacks: number; // e.g., 0 / 0 / 2 (8 nodes) / 60 / 120
  maxBoxFans: number;
  maxCracUnits: number; // e.g., Small Warehouse max 4 CRAC
  maxIndustrialFans: number;
  basePowerLimitW: number;
  baseAmbientC: number;
  hasCoolantTap: boolean;
  unlockGen: number;
  description: string;
}

export interface AIGenerationSpec {
  gen: number;
  name: string;
  title: string;
  targetSmarts: number;
  trainingWorkTFs: number;
  revenuePerTFPerMin: number;
  newlyLearnedSkill: AISkillKey | 'multimodal' | 'research' | 'singularity';
  unlockedSkills: AISkillKey[];
  unlockNote: string;
  sampleAnswers: Record<string, string>;
}

export const SITE_TIERS: SiteTierSpec[] = [
  {
    id: 'home-room',
    order: 0,
    name: 'Rumah (Kamar Belajar)',
    shortName: 'Rumah',
    price: 0,
    allowsOpenFrame: false,
    allowsAirServers: false,
    allowsLiquidServers: false,
    requiresFiberSpine: false,
    hasIndustrialWallFans: false,
    maxPcs: 12,
    maxServerNodes: 0,
    maxRacks: 0,
    maxBoxFans: 4,
    maxCracUnits: 0,
    maxIndustrialFans: 0,
    basePowerLimitW: 2400,
    baseAmbientC: 27,
    hasCoolantTap: false,
    unlockGen: 1,
    description:
      'Kamar rumah dengan listrik 2.4 kW. Khusus PC desktop & pendingin AeroBox Fan. Cocok membangun AI pertama.',
  },
  {
    id: 'apartment-studio',
    order: 1,
    name: 'Apartemen Studio',
    shortName: 'Apartemen',
    price: 2200,
    allowsOpenFrame: true,
    allowsAirServers: false,
    allowsLiquidServers: false,
    requiresFiberSpine: false,
    hasIndustrialWallFans: false,
    maxPcs: 24,
    maxServerNodes: 0,
    maxRacks: 0,
    maxBoxFans: 8,
    maxCracUnits: 0,
    maxIndustrialFans: 0,
    basePowerLimitW: 11000,
    baseAmbientC: 26,
    hasCoolantTap: false,
    unlockGen: 2,
    description:
      'Studio lebih luas (11 kW). Membuka rangka terbuka Vektor Frame-6 (6 GPU) dengan pendingin kipas ruangan.',
  },
  {
    id: 'small-warehouse',
    order: 2,
    name: 'Small Warehouse (Air Server)',
    shortName: 'Small Warehouse',
    price: 28000,
    allowsOpenFrame: true,
    allowsAirServers: true,
    allowsLiquidServers: false,
    requiresFiberSpine: false,
    hasIndustrialWallFans: false,
    maxPcs: 24,
    maxServerNodes: 8, // Strict user spec: terbatas 8 server saja (2 racks x 4 nodes)
    maxRacks: 2,
    maxBoxFans: 8,
    maxCracUnits: 4, // Strict user spec: AeroCryo 30kW CRAC max 4
    maxIndustrialFans: 0,
    basePowerLimitW: 65000,
    baseAmbientC: 25,
    hasCoolantTap: false,
    unlockGen: 3,
    description:
      'Gudang kecil 65 kW. Membuka Air-Cooled Server (maks 8 server / 2 rak) & AeroCryo 30kW CRAC (maks 4 unit).',
  },
  {
    id: 'large-warehouse',
    order: 3,
    name: 'Large Warehouse (Liquid 60 Racks)',
    shortName: 'Large Warehouse',
    price: 280000,
    allowsOpenFrame: true,
    allowsAirServers: true,
    allowsLiquidServers: true,
    requiresFiberSpine: false,
    hasIndustrialWallFans: true,
    maxPcs: 36,
    maxServerNodes: 240, // 60 racks * 4 nodes
    maxRacks: 60, // Strict user spec: max 60 liquid racks
    maxBoxFans: 12,
    maxCracUnits: 12,
    maxIndustrialFans: 6,
    basePowerLimitW: 1_800_000,
    baseAmbientC: 23,
    hasCoolantTap: true,
    unlockGen: 5,
    description:
      'Gudang industri 1.8 MW dengan kipas dinding raksasa & pipa chilled water. Mendukung hingga 60 Liquid Rack (240 server)!',
  },
  {
    id: 'desert-hall',
    order: 4,
    name: 'Desert AI Hall (Maxed Liquid + Fiber)',
    shortName: 'Desert Hall',
    price: 2_500_000,
    allowsOpenFrame: true,
    allowsAirServers: true,
    allowsLiquidServers: true,
    requiresFiberSpine: true,
    hasIndustrialWallFans: true,
    maxPcs: 60,
    maxServerNodes: 480, // 120 racks * 4 nodes (scalable hall)
    maxRacks: 120,
    maxBoxFans: 16,
    maxCracUnits: 24,
    maxIndustrialFans: 12,
    basePowerLimitW: 12_000_000,
    baseAmbientC: 21,
    hasCoolantTap: true,
    unlockGen: 7,
    description:
      'Aula hyperscale gurun 12 MW — Liquid Cooling penuh dengan jalur OptiLink Fiber Spine berkecepatan tinggi!',
  },
];

export const BREAKER_UPGRADE_TIERS: Array<{
  level: number;
  label: string;
  multiplier: number;
  price: number;
}> = [
  { level: 0, label: 'Panel Listrik Standar (1.0×)', multiplier: 1.0, price: 0 },
  { level: 1, label: 'MCB Heavy Duty Lv.1 (1.6×)', multiplier: 1.6, price: 600 },
  { level: 2, label: 'Trafo 3-Fasa Lv.2 (2.5×)', multiplier: 2.5, price: 9500 },
  { level: 3, label: 'Busway 480V Lv.3 (4.0×)', multiplier: 4.0, price: 110000 },
  { level: 4, label: 'Gardu Induk AI Lv.4 (8.0×)', multiplier: 8.0, price: 1400000 },
];

// Progressive Per-Model Skill Learning:
// Model 1 = ONLY TALK
// Model 2 = TALK + HOMEWORK
// Model 3 = TALK + HOMEWORK + CODE
// Model 4 = + READING
// Model 5 = + PLANNING
// Model 6 = + IDEAS
// Model 7–9 = Frontier Mastery & Flagship Unlocks
export const AI_GENERATIONS: AIGenerationSpec[] = [
  {
    gen: 1,
    name: 'PROTO-1',
    title: 'Benih Percakapan',
    targetSmarts: 120,
    trainingWorkTFs: 140,
    revenuePerTFPerMin: 8.0,
    newlyLearnedSkill: 'talk',
    unlockedSkills: ['talk'],
    unlockNote: 'Model 1 baru belajar TALK (percakapan dasar). Ilmu lain masih terkunci.',
    sampleAnswers: {
      default: 'Halo! Saya Proto-1. Saya baru belajar berbicara (TALK) kalimat sederhana!',
      code: '[TERKUNCI] Maaf, Proto-1 belum belajar CODE. Latih sampai Model 3 (Coder-3) dulu!',
      science: 'Halo! Saya cuma tahu sedikit percakapan. Latih saya ke generasi berikutnya ya!',
    },
  },
  {
    gen: 2,
    name: 'SCHOLAR-2',
    title: 'Asisten Tugas',
    targetSmarts: 340,
    trainingWorkTFs: 480,
    revenuePerTFPerMin: 12.0,
    newlyLearnedSkill: 'homework',
    unlockedSkills: ['talk', 'homework'],
    unlockNote: 'Belajar ilmu baru: HOMEWORK! Membuka Apartemen Studio (Lattice Rig).',
    sampleAnswers: {
      default: 'Halo! Scholar-2 sekarang bisa TALK dan bantu kerjakan HOMEWORK (matematika & ringkasan dasar).',
      code: '[TERKUNCI] Scholar-2 baru bisa tugas umum, belum belajar CODE (terbuka di Model 3).',
      science: 'Tugas Fisika: Daya listrik P = V × I, dan kipas membuang panas lewat konveksi udara.',
    },
  },
  {
    gen: 3,
    name: 'CODER-3',
    title: 'Sintesis Kode',
    targetSmarts: 780,
    trainingWorkTFs: 1700,
    revenuePerTFPerMin: 17.0,
    newlyLearnedSkill: 'code',
    unlockedSkills: ['talk', 'homework', 'code'],
    unlockNote: 'Belajar ilmu baru: CODE! Membuka Small Warehouse (Air Server maks 8 & CRAC maks 4).',
    sampleAnswers: {
      default: 'Coder-3 aktif! Sekarang saya menguasai TALK, HOMEWORK, dan penulisan CODE.',
      code: 'function calcPower(volts: number, amps: number): number {\n  return volts * amps;\n} // Coder-3 siap bantu ngoding!',
      science: 'Saya bisa menulis simulasi kode hukum termodinamika & manajemen suhu kipas server.',
    },
  },
  {
    gen: 4,
    name: 'READER-4',
    title: 'Analis Dokumen',
    targetSmarts: 1450,
    trainingWorkTFs: 6200,
    revenuePerTFPerMin: 23.0,
    newlyLearnedSkill: 'reading',
    unlockedSkills: ['talk', 'homework', 'code', 'reading'],
    unlockNote: 'Belajar ilmu baru: READING! Mampu mencerna jurnal ilmiah & dokumen panjang.',
    sampleAnswers: {
      default: 'Reader-4 siap membaca ribuan halaman dokumentasi, makalah riset, dan log server dalam sekejap.',
      code: 'export const parseTelemetry = (rows: number[]) => rows.reduce((a, b) => a + b, 0) / rows.length;',
      science: 'Dari literatur datacenter: batas efektif air-cooling ada di ~15–20 kW per rak; di atas itu wajib liquid.',
    },
  },
  {
    gen: 5,
    name: 'STRATEGIST-5',
    title: 'Arsitek Rencana',
    targetSmarts: 2350,
    trainingWorkTFs: 24000,
    revenuePerTFPerMin: 31.0,
    newlyLearnedSkill: 'planning',
    unlockedSkills: ['talk', 'homework', 'code', 'reading', 'planning'],
    unlockNote: 'Belajar ilmu baru: PLANNING! Membuka Large Warehouse (maks 60 Liquid Rack + kipas industri).',
    sampleAnswers: {
      default: 'Strategist-5 aktif. Saya dapat menyusun rencana ekspansi klaster, jadwal proyek, dan mitigasi risiko.',
      code: '// Strategist-5: Orkestrasi job training terdistribusi antar 60 rak liquid-cooled.',
      science: 'Rencana termal: gabungkan chilled water manifold untuk GPU + kipas exhaust industri untuk panas sisa PSU.',
    },
  },
  {
    gen: 6,
    name: 'MUSE-6',
    title: 'Kreativitas & Ide',
    targetSmarts: 3450,
    trainingWorkTFs: 110000,
    revenuePerTFPerMin: 42.0,
    newlyLearnedSkill: 'ideas',
    unlockedSkills: ['talk', 'homework', 'code', 'reading', 'planning', 'ideas'],
    unlockNote: 'Belajar ilmu ke-6: IDEAS! Semua 6 ilmu inti kini terbuka penuh + Monolith Hydro-8X.',
    sampleAnswers: {
      default: 'Muse-6 online! Seluruh 6 ilmu dasar (TALK → IDEAS) kini menyala. Mari rancang inovasi baru!',
      code: '// Muse-6: Sintesis shader & arsitektur sistem kreatif lintas domain secara otonom.',
      science: 'Ide baru: memanfaatkan panas buangan loop air datacenter untuk memanaskan fasilitas sekitar (heat reuse).',
    },
  },
  {
    gen: 7,
    name: 'ARCHITECT-7',
    title: 'Penalaran Lintas Domain',
    targetSmarts: 4650,
    trainingWorkTFs: 450000,
    revenuePerTFPerMin: 56.0,
    newlyLearnedSkill: 'multimodal',
    unlockedSkills: ['talk', 'homework', 'code', 'reading', 'planning', 'ideas'],
    unlockNote: 'Membuka Desert AI Hall (Maxed Liquid Racks + OptiLink Fiber Spine)!',
    sampleAnswers: {
      default: 'Architect-7 beroperasi. Koneksi fiber optik berkecepatan tinggi memungkinkan penalaran skala raksasa.',
      code: '// Architect-7: Pipeline tensor-parallel nol-bottleneck lintas ratusan node Hydro-8X.',
      science: 'Interkoneksi serat optik menurunkan latensi sinkronisasi gradien antar rak hingga hitungan mikrodetik.',
    },
  },
  {
    gen: 8,
    name: 'SOVEREIGN-8',
    title: 'Riset Otonom Frontier',
    targetSmarts: 5600,
    trainingWorkTFs: 1550000,
    revenuePerTFPerMin: 76.0,
    newlyLearnedSkill: 'research',
    unlockedSkills: ['talk', 'homework', 'code', 'reading', 'planning', 'ideas'],
    unlockNote: 'Membuka flagship Monolith Hydro-8Z & akselerator Kinetix Zenith 6400!',
    sampleAnswers: {
      default: 'Sovereign-8 online. Klaster liquid-fiber Anda kini menjalankan riset sains dan rekayasa tingkat frontier.',
      code: '// Sovereign-8: Optimasi kernel komputasi otomatis dengan penyeimbangan termal prediktif.',
      science: 'Pada skala multi-megawatt, pemantauan ΔT coldplate per kartu mencegah hotspot mikroskopis.',
    },
  },
  {
    gen: 9,
    name: 'APEX-SINGULARITY',
    title: 'Kecerdasan Puncak',
    targetSmarts: 6500,
    trainingWorkTFs: 4200000,
    revenuePerTFPerMin: 105.0,
    newlyLearnedSkill: 'singularity',
    unlockedSkills: ['talk', 'homework', 'code', 'reading', 'planning', 'ideas'],
    unlockNote: 'Evolusi puncak SiliconForge — seluruh 6 ilmu & kecerdasan frontier mencapai 100%!',
    sampleAnswers: {
      default: 'APEX-SINGULARITY aktif sepenuhnya. Seluruh ilmu TALK, HOMEWORK, CODE, READING, PLANNING, dan IDEAS berada di puncak absolut.',
      code: '// APEX-SINGULARITY: Verifikasi formal + sintesis sistem penuh secara real-time.',
      science: 'Sinergi penuh antara liquid cooling loop tertutup dan jaringan fiber optik mencapai efisiensi komputasi ideal.',
    },
  },
];

export const HARDWARE_CATALOG: CatalogPart[] = [
  // ==================== GRAPHICS / AI ACCELERATORS (KINETIX) ====================
  {
    id: 'kinetix-spark-4',
    name: 'Kinetix Spark 4',
    brand: 'Kinetix',
    category: 'graphics',
    price: 120,
    watts: 150,
    teraflops: 4,
    minRamGB: 8,
    gpuTarget: 'pc-or-open',
    accentHex: '#38BDF8',
    summary: 'GPU pemula 4 TF untuk PC AI rumah. Syarat minimal 8 GB RAM.',
  },
  {
    id: 'kinetix-pulse-12',
    name: 'Kinetix Pulse 12',
    brand: 'Kinetix',
    category: 'graphics',
    price: 580,
    watts: 250,
    teraflops: 12,
    minRamGB: 16,
    gpuTarget: 'pc-or-open',
    accentHex: '#22D3EE',
    summary: 'GPU menengah dual-fan 12 TF. Syarat minimal 16 GB RAM.',
  },
  {
    id: 'kinetix-nova-40',
    name: 'Kinetix Nova 40',
    brand: 'Kinetix',
    category: 'graphics',
    price: 2400,
    watts: 450,
    teraflops: 40,
    minRamGB: 32,
    gpuTarget: 'pc-or-open',
    accentHex: '#06B6D4',
    summary: 'GPU triple-fan flagship desktop 40 TF (450 W). Wajib minimal 32 GB RAM.',
  },
  {
    id: 'kinetix-studio-110',
    name: 'Kinetix Studio 110',
    brand: 'Kinetix',
    category: 'graphics',
    price: 8800,
    watts: 300,
    teraflops: 110,
    minRamGB: 40,
    gpuTarget: 'workstation-or-server',
    accentHex: '#A855F7',
    summary: 'Akselerator workstation/open-frame 110 TF hemat daya (300 W). Minimal 40 GB RAM.',
  },
  {
    id: 'kinetix-blade-400',
    name: 'Kinetix Blade 400',
    brand: 'Kinetix',
    category: 'graphics',
    price: 29000,
    watts: 500,
    teraflops: 400,
    minRamGB: 96,
    gpuTarget: 'server-air',
    minSiteTier: 'small-warehouse',
    accentHex: '#F97316',
    summary: 'Akselerator khusus server udara (Monolith Air-4U). 400 TF, butuh 96 GB ECC RAM.',
  },
  {
    id: 'kinetix-cryo-1600',
    name: 'Kinetix Cryo 1600',
    brand: 'Kinetix',
    category: 'graphics',
    price: 115000,
    watts: 650,
    teraflops: 1600,
    minRamGB: 128,
    gpuTarget: 'server-liquid',
    minSiteTier: 'large-warehouse',
    accentHex: '#0EA5E9',
    summary: 'Kartu coldplate cair 1.600 TF khusus node liquid (Monolith Hydro-8A). Butuh 128 GB ECC.',
  },
  {
    id: 'kinetix-hyper-3200',
    name: 'Kinetix Hyper 3200',
    brand: 'Kinetix',
    category: 'graphics',
    price: 3800000,
    watts: 700,
    teraflops: 3200,
    minRamGB: 128,
    gpuTarget: 'hydro-8x',
    unlockGen: 6,
    minSiteTier: 'large-warehouse',
    accentHex: '#EC4899',
    summary: 'Akselerator klaster 3.200 TF khusus Monolith Hydro-8X (liquid rack). Buka di Model 6.',
  },
  {
    id: 'kinetix-zenith-6400',
    name: 'Kinetix Zenith 6400',
    brand: 'Kinetix',
    category: 'graphics',
    price: 45000000,
    watts: 700,
    teraflops: 6400,
    minRamGB: 256,
    gpuTarget: 'hydro-8z',
    unlockGen: 8,
    minSiteTier: 'desert-hall',
    accentHex: '#F43F5E',
    summary: 'Flagship 6.400 TF khusus Monolith Hydro-8Z. Wajib 256 GB ECC RAM. Buka di Model 8.',
  },

  // ==================== CASES & OPEN FRAMES (VEKTOR) ====================
  {
    id: 'vektor-compact',
    name: 'Vektor Compact',
    brand: 'Vektor',
    category: 'cases',
    price: 40,
    watts: 0,
    formFactor: 'pc-mini',
    maxDriveBays: 1,
    maxFanMounts: 2,
    maxPsuBays: 1,
    maxGpuBays: 1,
    chassisCoolingBonusW: 130,
    accentHex: '#64748B',
    summary: 'Casing PC mini tower: 1 slot GPU, 1 SSD bay, 2 kipas. Cocok untuk Rumah.',
  },
  {
    id: 'vektor-pro-tower',
    name: 'Vektor Pro Tower',
    brand: 'Vektor',
    category: 'cases',
    price: 95,
    watts: 0,
    formFactor: 'pc-mid',
    maxDriveBays: 2,
    maxFanMounts: 3,
    maxPsuBays: 1,
    maxGpuBays: 2,
    chassisCoolingBonusW: 190,
    accentHex: '#D97706',
    summary: 'Mid-tower hitam aksen tembaga & panel mesh: 2 slot GPU, 2 SSD, 3 dudukan kipas.',
  },
  {
    id: 'vektor-frame-6',
    name: 'Vektor Frame-6 (Lattice)',
    brand: 'Vektor',
    category: 'cases',
    price: 360,
    watts: 0,
    formFactor: 'open-frame',
    maxDriveBays: 1,
    maxFanMounts: 0,
    maxPsuBays: 2,
    maxGpuBays: 6,
    chassisCoolingBonusW: 2000,
    minSiteTier: 'apartment-studio',
    accentHex: '#94A3B8',
    summary: 'Rangka aluminium terbuka 6 GPU vertikal & 2 PSU. Terbuka mulai Apartemen Studio.',
  },

  // ==================== MOTHERBOARDS (NEXBOARD) ====================
  {
    id: 'nexboard-m1',
    name: 'NexBoard M1',
    brand: 'NexBoard',
    category: 'boards',
    price: 50,
    watts: 25,
    boardGpuSlots: 1,
    boardRamSlots: 2,
    boardTarget: 'pc-mini',
    accentHex: '#2563EB',
    summary: 'Motherboard mATX (1 PCIe GPU, 2 slot RAM). Pasang pertama di casing!',
  },
  {
    id: 'nexboard-d2',
    name: 'NexBoard D2',
    brand: 'NexBoard',
    category: 'boards',
    price: 145,
    watts: 35,
    boardGpuSlots: 2,
    boardRamSlots: 4,
    boardTarget: 'pc-mid',
    accentHex: '#3B82F6',
    summary: 'Motherboard ATX dual-GPU (2 PCIe GPU, 4 slot RAM) untuk Vektor Pro Tower.',
  },
  {
    id: 'nexboard-hex-6',
    name: 'NexBoard Hex-6',
    brand: 'NexBoard',
    category: 'boards',
    price: 580,
    watts: 55,
    boardGpuSlots: 6,
    boardRamSlots: 4,
    boardTarget: 'open-frame',
    minSiteTier: 'apartment-studio',
    accentHex: '#F59E0B',
    summary: 'Board 6-GPU + 4 slot RAM khusus rangka terbuka Vektor Frame-6.',
  },
  {
    id: 'nexboard-dualserver',
    name: 'NexBoard DualServer',
    brand: 'NexBoard',
    category: 'boards',
    price: 2900,
    watts: 90,
    boardGpuSlots: 8,
    boardRamSlots: 8,
    boardTarget: 'server',
    minSiteTier: 'small-warehouse',
    accentHex: '#8B5CF6',
    summary: 'Motherboard server PCIe Gen5: 8 slot ECC RAM & hingga 8 akselerator Monolith.',
  },

  // ==================== CPUS (AURON) ====================
  {
    id: 'auron-core-4',
    name: 'Auron Core-4',
    brand: 'Auron',
    category: 'cpus',
    price: 60,
    watts: 45,
    cpuTarget: 'pc-or-open',
    accentHex: '#38BDF8',
    summary: 'Prosesor desktop 45 W. Pasang setelah Motherboard terpasang!',
  },
  {
    id: 'auron-xeon-32',
    name: 'Auron Xeon-32',
    brand: 'Auron',
    category: 'cpus',
    price: 1400,
    watts: 120,
    cpuTarget: 'server',
    minSiteTier: 'small-warehouse',
    accentHex: '#EC4899',
    summary: 'CPU server 32-core khusus NexBoard DualServer & node Monolith.',
  },

  // ==================== MEMORY (MEMCORE) ====================
  {
    id: 'memcore-8',
    name: 'MemCore 8 GB',
    brand: 'MemCore',
    category: 'memory',
    price: 25,
    watts: 5,
    ramGB: 8,
    isEccServerRam: false,
    accentHex: '#10B981',
    summary: 'Modul DDR5 8 GB (5 W) untuk PC dasar.',
  },
  {
    id: 'memcore-16',
    name: 'MemCore 16 GB',
    brand: 'MemCore',
    category: 'memory',
    price: 60,
    watts: 6,
    ramGB: 16,
    isEccServerRam: false,
    accentHex: '#10B981',
    summary: 'Modul DDR5 16 GB (6 W) — memenuhi syarat Kinetix Pulse 12.',
  },
  {
    id: 'memcore-32',
    name: 'MemCore 32 GB',
    brand: 'MemCore',
    category: 'memory',
    price: 140,
    watts: 7,
    ramGB: 32,
    isEccServerRam: false,
    accentHex: '#14B8A6',
    summary: 'Modul DDR5 32 GB (7 W) — memenuhi syarat Kinetix Nova 40.',
  },
  {
    id: 'memcore-64',
    name: 'MemCore 64 GB',
    brand: 'MemCore',
    category: 'memory',
    price: 310,
    watts: 8,
    ramGB: 64,
    isEccServerRam: false,
    accentHex: '#06B6D4',
    summary: 'Modul DDR5 64 GB (8 W) — ideal untuk Vektor Frame-6 & Studio 110.',
  },
  {
    id: 'memcore-128-ecc',
    name: 'MemCore 128 GB ECC',
    brand: 'MemCore',
    category: 'memory',
    price: 900,
    watts: 4,
    ramGB: 128,
    isEccServerRam: true,
    minSiteTier: 'small-warehouse',
    accentHex: '#8B5CF6',
    summary: 'RAM server ECC 128 GB khusus node Monolith. Syarat Blade 400 / Cryo 1600.',
  },
  {
    id: 'memcore-256-ecc',
    name: 'MemCore 256 GB ECC',
    brand: 'MemCore',
    category: 'memory',
    price: 2000,
    watts: 4,
    ramGB: 256,
    isEccServerRam: true,
    minSiteTier: 'large-warehouse',
    accentHex: '#EC4899',
    summary: 'RAM server ECC 256 GB khusus Monolith. Syarat wajib Kinetix Zenith 6400.',
  },

  // ==================== STORAGE (VAULTSSD) ====================
  {
    id: 'vault-250g',
    name: 'VaultSSD 250 GB',
    brand: 'VaultSSD',
    category: 'storage',
    price: 30,
    watts: 10,
    storageGB: 250,
    isServerSled: false,
    accentHex: '#94A3B8',
    summary: 'SSD 250 GB untuk OS & bobot model awal.',
  },
  {
    id: 'vault-1t',
    name: 'VaultSSD 1 TB',
    brand: 'VaultSSD',
    category: 'storage',
    price: 80,
    watts: 10,
    storageGB: 1000,
    isServerSled: false,
    accentHex: '#A855F7',
    summary: 'SSD NVMe 1 TB berkecepatan tinggi.',
  },
  {
    id: 'vault-4t',
    name: 'VaultSSD 4 TB',
    brand: 'VaultSSD',
    category: 'storage',
    price: 230,
    watts: 10,
    storageGB: 4000,
    isServerSled: false,
    accentHex: '#C084FC',
    summary: 'SSD NVMe 4 TB untuk workstation & rig multi-GPU.',
  },
  {
    id: 'vault-bay-4t',
    name: 'VaultBay 4 TB HotSwap',
    brand: 'VaultSSD',
    category: 'storage',
    price: 400,
    watts: 5,
    storageGB: 4000,
    isServerSled: true,
    minSiteTier: 'small-warehouse',
    accentHex: '#E2E8F0',
    summary: 'Sled NVMe 4 TB hot-swap khusus server Monolith.',
  },

  // ==================== POWER SUPPLIES (VOLTFORGE) ====================
  {
    id: 'voltforge-300',
    name: 'VoltForge 300 W',
    brand: 'VoltForge',
    category: 'psus',
    price: 30,
    watts: 0,
    psuWatts: 300,
    isServerPsu: false,
    accentHex: '#EF4444',
    summary: 'PSU 300 W ekonomis untuk 1× Kinetix Spark 4.',
  },
  {
    id: 'voltforge-550',
    name: 'VoltForge 550 W',
    brand: 'VoltForge',
    category: 'psus',
    price: 60,
    watts: 0,
    psuWatts: 550,
    isServerPsu: false,
    accentHex: '#EF4444',
    summary: 'PSU 550 W untuk PC AI kelas menengah.',
  },
  {
    id: 'voltforge-850',
    name: 'VoltForge 850 W',
    brand: 'VoltForge',
    category: 'psus',
    price: 130,
    watts: 0,
    psuWatts: 850,
    isServerPsu: false,
    accentHex: '#F97316',
    summary: 'PSU 850 W Gold untuk Kinetix Nova 40 atau dual-GPU.',
  },
  {
    id: 'voltforge-1200',
    name: 'VoltForge 1200 W OLED',
    brand: 'VoltForge',
    category: 'psus',
    price: 260,
    watts: 0,
    psuWatts: 1200,
    isServerPsu: false,
    accentHex: '#F43F5E',
    summary: 'PSU 1200 W dengan layar watt digital untuk dual Nova 40.',
  },
  {
    id: 'voltforge-1600',
    name: 'VoltForge 1600 W Plat',
    brand: 'VoltForge',
    category: 'psus',
    price: 420,
    watts: 0,
    psuWatts: 1600,
    isServerPsu: false,
    accentHex: '#FB7185',
    summary: 'PSU 1600 W Platinum — pasang 2 unit di Vektor Frame-6 (3.200 W).',
  },
  {
    id: 'voltforge-2400-srv',
    name: 'VoltForge 2400 W Server',
    brand: 'VoltForge',
    category: 'psus',
    price: 1100,
    watts: 0,
    psuWatts: 2400,
    isServerPsu: true,
    minSiteTier: 'small-warehouse',
    accentHex: '#38BDF8',
    summary: 'PSU hot-swap 2.400 W khusus server udara Monolith Air-4U.',
  },
  {
    id: 'voltforge-6000-srv',
    name: 'VoltForge 6000 W Hydro',
    brand: 'VoltForge',
    category: 'psus',
    price: 2500,
    watts: 0,
    psuWatts: 6000,
    isServerPsu: true,
    minSiteTier: 'large-warehouse',
    accentHex: '#0EA5E9',
    summary: 'PSU industri 6.000 W untuk menopang 8 akselerator node cair Monolith Hydro.',
  },

  // ==================== COOLING (AEROCHILL) ====================
  {
    id: 'aerochill-tower',
    name: 'AeroChill Tower CPU',
    brand: 'AeroChill',
    category: 'cooling',
    price: 20,
    watts: 5,
    coolingWatts: 160,
    coolingRole: 'cpu-cooler',
    accentHex: '#22D3EE',
    summary: 'Menara heatsink 4-heatpipe tembaga + kipas cyan. Pasang setelah CPU!',
  },
  {
    id: 'aerochill-120',
    name: 'AeroChill 120 mm',
    brand: 'AeroChill',
    category: 'cooling',
    price: 10,
    watts: 5,
    coolingWatts: 300,
    coolingRole: 'case-fan',
    accentHex: '#22D3EE',
    summary: 'Kipas casing 120 mm (5 W), membuang 300 W panas internal.',
  },
  {
    id: 'aerochill-140',
    name: 'AeroChill 140 mm Pro',
    brand: 'AeroChill',
    category: 'cooling',
    price: 25,
    watts: 5,
    coolingWatts: 520,
    coolingRole: 'case-fan',
    accentHex: '#06B6D4',
    summary: 'Kipas high-airflow 140 mm (5 W), membuang 520 W panas casing.',
  },
  {
    id: 'aerochill-wall-80',
    name: 'AeroChill Wall-80 Server',
    brand: 'AeroChill',
    category: 'cooling',
    price: 150,
    watts: 40,
    coolingWatts: 920,
    coolingRole: 'server-fan',
    minSiteTier: 'small-warehouse',
    accentHex: '#38BDF8',
    summary: 'Modul dinding kipas tekanan statis tinggi untuk node Monolith Air-4U.',
  },
  {
    id: 'aerobox-fan',
    name: 'AeroBox Floor Fan',
    brand: 'AeroChill',
    category: 'cooling',
    price: 45,
    watts: 60,
    coolingWatts: 600,
    coolingRole: 'room-cooler',
    roomCoolerType: 'box-fan',
    ambientTempDeltaC: -3,
    accentHex: '#94A3B8',
    summary: 'Kipas ruangan Box Fan (60 W): menurunkan suhu ruang -3°C. Pendingin utama Rumah & Apartemen.',
  },
  {
    id: 'aerocryo-30',
    name: 'AeroCryo 30 kW (CRAC AC)',
    brand: 'AeroChill',
    category: 'cooling',
    price: 42000,
    watts: 8500,
    coolingWatts: 30000,
    coolingRole: 'room-cooler',
    roomCoolerType: 'crac-30',
    ambientTempDeltaC: -6,
    minSiteTier: 'small-warehouse',
    accentHex: '#0EA5E9',
    summary: 'Unit AC Datacenter 30 kW (maks 4 unit di Small Warehouse). Wajib untuk server udara!',
  },
  {
    id: 'aerocyclone-wall',
    name: 'AeroCyclone Kipas Industri',
    brand: 'AeroChill',
    category: 'cooling',
    price: 18000,
    watts: 2200,
    coolingWatts: 45000,
    coolingRole: 'room-cooler',
    roomCoolerType: 'industrial-fan',
    ambientTempDeltaC: -4,
    minSiteTier: 'large-warehouse',
    accentHex: '#38BDF8',
    summary: 'Kipas exhaust dinding raksasa gudang untuk sirkulasi udara di Large Warehouse & Desert Hall.',
  },

  // ==================== CABLES & NETWORK (OPTILINK) ====================
  {
    id: 'optilink-power',
    name: 'OptiLink Power Cord',
    brand: 'OptiLink',
    category: 'cables',
    price: 8,
    watts: 0,
    cableRole: 'power',
    accentHex: '#475569',
    summary: 'Kabel daya AC menghubungkan PC / Frame-6 ke stopkontak dinding.',
  },
  {
    id: 'optilink-lan',
    name: 'OptiLink Cat6 LAN',
    brand: 'OptiLink',
    category: 'cables',
    price: 6,
    watts: 0,
    cableRole: 'network',
    accentHex: '#2563EB',
    summary: 'Kabel LAN biru menghubungkan PC ke jaringan pelatihan AI.',
  },
  {
    id: 'optilink-switch',
    name: 'OptiLink NetSwitch 4-Port',
    brand: 'OptiLink',
    category: 'cables',
    price: 60,
    watts: 15,
    cableRole: 'switch',
    switchPorts: 4,
    accentHex: '#3B82F6',
    summary: 'Menambah +4 port LAN untuk menyambungkan banyak PC sekaligus.',
  },
  {
    id: 'optilink-rack-bus',
    name: 'OptiLink 208V Rack Bus',
    brand: 'OptiLink',
    category: 'cables',
    price: 150,
    watts: 0,
    cableRole: 'rack-power',
    minSiteTier: 'small-warehouse',
    accentHex: '#F59E0B',
    summary: 'Jalur daya 208V dari busway plafon ke PDU rak server Monolith.',
  },
  {
    id: 'optilink-fiber',
    name: 'OptiLink Fiber Spine',
    brand: 'OptiLink',
    category: 'cables',
    price: 320,
    watts: 0,
    cableRole: 'fiber',
    minSiteTier: 'small-warehouse',
    accentHex: '#38BDF8',
    summary: 'Kabel serat optik berkecepatan tinggi — wajib untuk klaster rak & Desert AI Hall!',
  },
  {
    id: 'optilink-hydrohose',
    name: 'HydroFlex Coolant Hose',
    brand: 'OptiLink',
    category: 'cables',
    price: 500,
    watts: 0,
    cableRole: 'coolant-hose',
    minSiteTier: 'large-warehouse',
    accentHex: '#06B6D4',
    summary: 'Selang supply/return cairan dingin ke manifold Monolith R4-Hydro.',
  },

  // ==================== SERVER CHASSIS & RACKS (MONOLITH) ====================
  {
    id: 'monolith-air-4u',
    name: 'Monolith Air-4U Node',
    brand: 'Monolith',
    category: 'servers',
    price: 2500,
    watts: 0,
    formFactor: 'server-air',
    maxDriveBays: 2,
    maxFanMounts: 4,
    maxPsuBays: 2,
    maxGpuBays: 4,
    chassisCoolingBonusW: 450,
    requiresRackType: 'monolith-r4-air',
    minSiteTier: 'small-warehouse',
    accentHex: '#F97316',
    summary: 'Chassis server udara 4-GPU untuk rak Monolith R4-Air (Small Warehouse+).',
  },
  {
    id: 'monolith-hydro-8a',
    name: 'Monolith Hydro-8A Node',
    brand: 'Monolith',
    category: 'servers',
    price: 10000,
    watts: 0,
    formFactor: 'server-liquid',
    maxDriveBays: 2,
    maxFanMounts: 0,
    maxPsuBays: 1,
    maxGpuBays: 8,
    chassisCoolingBonusW: 6800,
    requiresRackType: 'monolith-r4-hydro',
    minSiteTier: 'large-warehouse',
    accentHex: '#0EA5E9',
    summary: 'Node liquid-cooled 8× Kinetix Cryo 1600 untuk rak Monolith R4-Hydro.',
  },
  {
    id: 'monolith-hydro-8x',
    name: 'Monolith Hydro-8X Node',
    brand: 'Monolith',
    category: 'servers',
    price: 240000,
    watts: 0,
    formFactor: 'server-liquid',
    maxDriveBays: 2,
    maxFanMounts: 0,
    maxPsuBays: 1,
    maxGpuBays: 8,
    chassisCoolingBonusW: 7400,
    requiresRackType: 'monolith-r4-hydro',
    unlockGen: 6,
    minSiteTier: 'large-warehouse',
    accentHex: '#EC4899',
    summary: 'Node cair 8× Kinetix Hyper 3200. Buka di Model 6 (Muse-6).',
  },
  {
    id: 'monolith-hydro-8z',
    name: 'Monolith Hydro-8Z Flagship',
    brand: 'Monolith',
    category: 'servers',
    price: 600000,
    watts: 0,
    formFactor: 'server-liquid',
    maxDriveBays: 2,
    maxFanMounts: 0,
    maxPsuBays: 1,
    maxGpuBays: 8,
    chassisCoolingBonusW: 8000,
    requiresRackType: 'monolith-r4-hydro',
    unlockGen: 8,
    minSiteTier: 'desert-hall',
    accentHex: '#F43F5E',
    summary: 'Node cair putih-hitam puncak untuk 8× Kinetix Zenith 6400 (51.200 TF/node!).',
  },

  // RACKS
  {
    id: 'monolith-r4-air',
    name: 'Monolith R4-Air (Rak 4 Node)',
    brand: 'Monolith',
    category: 'racks',
    price: 7500,
    watts: 120,
    rackSlots: 4,
    isLiquidRack: false,
    rackCoolingWattsPerNode: 520,
    minSiteTier: 'small-warehouse',
    accentHex: '#64748B',
    summary: 'Rak server udara 4 rail untuk Monolith Air-4U. Terbuka mulai Small Warehouse.',
  },
  {
    id: 'monolith-r4-hydro',
    name: 'Monolith R4-Hydro (Liquid 4 Node)',
    brand: 'Monolith',
    category: 'racks',
    price: 38000,
    watts: 350,
    rackSlots: 4,
    isLiquidRack: true,
    rackCoolingWattsPerNode: 7800,
    minSiteTier: 'large-warehouse',
    accentHex: '#06B6D4',
    summary: 'Rak cair 4 node ber-manifold chilled water. Maks 60 rak di Large Warehouse, maxed di Desert Hall!',
  },

  // READY-BUILT SERVER NODES
  {
    id: 'ready-air-4u',
    name: 'Monolith Air-4U Siap Pakai (1.600 TF)',
    brand: 'Monolith',
    category: 'readyBuilt',
    price: 162000,
    watts: 2350,
    teraflops: 1600,
    requiresRackType: 'monolith-r4-air',
    minSiteTier: 'small-warehouse',
    accentHex: '#F97316',
    summary: 'Siap masuk ke R4-Air: 4× Blade 400, 128 GB ECC, 2× VoltForge 2400W, 4× Wall-80.',
    readyBuiltSpec: {
      chassisId: 'monolith-air-4u',
      boardId: 'nexboard-dualserver',
      cpuId: 'auron-xeon-32',
      gpuId: 'kinetix-blade-400',
      gpuCount: 4,
      ramId: 'memcore-128-ecc',
      ramCount: 1,
      storageId: 'vault-bay-4t',
      psuId: 'voltforge-2400-srv',
      psuCount: 2,
      fanId: 'aerochill-wall-80',
      fanCount: 4,
    },
  },
  {
    id: 'ready-hydro-8a',
    name: 'Monolith Hydro-8A Siap Pakai (12.800 TF)',
    brand: 'Monolith',
    category: 'readyBuilt',
    price: 1_180_000,
    watts: 5450,
    teraflops: 12800,
    requiresRackType: 'monolith-r4-hydro',
    minSiteTier: 'large-warehouse',
    accentHex: '#0EA5E9',
    summary: 'Siap masuk ke R4-Hydro: 8× Cryo 1600, 256 GB ECC, VoltForge 6000W, coldplate cair.',
    readyBuiltSpec: {
      chassisId: 'monolith-hydro-8a',
      boardId: 'nexboard-dualserver',
      cpuId: 'auron-xeon-32',
      gpuId: 'kinetix-cryo-1600',
      gpuCount: 8,
      ramId: 'memcore-128-ecc',
      ramCount: 2,
      storageId: 'vault-bay-4t',
      psuId: 'voltforge-6000-srv',
      psuCount: 1,
    },
  },
  {
    id: 'ready-hydro-8x',
    name: 'Monolith Hydro-8X Siap Pakai (25.600 TF)',
    brand: 'Monolith',
    category: 'readyBuilt',
    price: 38_000_000,
    watts: 5850,
    teraflops: 25600,
    requiresRackType: 'monolith-r4-hydro',
    unlockGen: 6,
    minSiteTier: 'large-warehouse',
    accentHex: '#EC4899',
    summary: 'Siap masuk ke R4-Hydro: 8× Hyper 3200, 256 GB ECC, VoltForge 6000W.',
    readyBuiltSpec: {
      chassisId: 'monolith-hydro-8x',
      boardId: 'nexboard-dualserver',
      cpuId: 'auron-xeon-32',
      gpuId: 'kinetix-hyper-3200',
      gpuCount: 8,
      ramId: 'memcore-128-ecc',
      ramCount: 2,
      storageId: 'vault-bay-4t',
      psuId: 'voltforge-6000-srv',
      psuCount: 1,
    },
  },
  {
    id: 'ready-hydro-8z',
    name: 'Monolith Hydro-8Z Siap Pakai (51.200 TF)',
    brand: 'Monolith',
    category: 'readyBuilt',
    price: 440_000_000,
    watts: 5850,
    teraflops: 51200,
    requiresRackType: 'monolith-r4-hydro',
    unlockGen: 8,
    minSiteTier: 'desert-hall',
    accentHex: '#F43F5E',
    summary: 'Flagship penuh Desert AI Hall: 8× Zenith 6400, 512 GB ECC, VoltForge 6000W.',
    readyBuiltSpec: {
      chassisId: 'monolith-hydro-8z',
      boardId: 'nexboard-dualserver',
      cpuId: 'auron-xeon-32',
      gpuId: 'kinetix-zenith-6400',
      gpuCount: 8,
      ramId: 'memcore-256-ecc',
      ramCount: 2,
      storageId: 'vault-bay-4t',
      psuId: 'voltforge-6000-srv',
      psuCount: 1,
    },
  },

  // ==================== MOVABLE ROOM FURNITURE (WORKSHOP & DATACENTER) ====================
  {
    id: 'furn-pc-desk',
    name: 'Meja Rakit Tech Desk',
    brand: 'SiliconForge',
    category: 'furniture',
    price: 85,
    watts: 0,
    accentHex: '#38BDF8',
    summary: 'Meja kerja baja-kayu modern dengan lampu aksen LED untuk area perakitan PC.',
    furnitureSpec: { width: 1.8, depth: 0.9, height: 0.78 },
  },
  {
    id: 'furn-storage-shelf',
    name: 'Rak Penyimpanan Parts',
    brand: 'SiliconForge',
    category: 'furniture',
    price: 110,
    watts: 0,
    accentHex: '#F59E0B',
    summary: 'Rak besi 4 susun berisi boks GPU, SSD, dan peralatan teknisi datacenter.',
    furnitureSpec: { width: 1.3, depth: 0.6, height: 1.9 },
  },
  {
    id: 'furn-ai-console',
    name: 'Konsol Monitor AI NOC',
    brand: 'SiliconForge',
    category: 'furniture',
    price: 320,
    watts: 35,
    accentHex: '#06B6D4',
    summary: 'Stasiun operator 3 layar melengkung untuk memantau grafik training & suhu klaster.',
    furnitureSpec: { width: 1.6, depth: 0.85, height: 1.25 },
  },
  {
    id: 'furn-power-strip',
    name: 'PDU Power Strip Lantai',
    brand: 'OptiLink',
    category: 'furniture',
    price: 45,
    watts: 0,
    accentHex: '#EF4444',
    summary: 'Terminal colokan surge-protector industrial untuk merapikan jalur listrik lantai.',
    furnitureSpec: { width: 0.65, depth: 0.35, height: 0.14 },
  },
  {
    id: 'furn-esd-mat',
    name: 'Karpet Anti-Statis ESD',
    brand: 'SiliconForge',
    category: 'furniture',
    price: 35,
    watts: 0,
    accentHex: '#10B981',
    summary: 'Alas lantai anti-statis biru-hijau yang aman diinjak avatar & diletakkan di bawah rig.',
    furnitureSpec: { width: 2.2, depth: 1.4, height: 0.04, walkable: true },
  },
  {
    id: 'furn-floor-lamp',
    name: 'Lampu Studio LED Tower',
    brand: 'SiliconForge',
    category: 'furniture',
    price: 65,
    watts: 15,
    accentHex: '#EAB308',
    summary: 'Lampu tiang minimalis studio untuk menerangi sudut ruangan rak server.',
    furnitureSpec: { width: 0.5, depth: 0.5, height: 1.85 },
  },
  {
    id: 'furn-mini-fridge',
    name: 'Mini Fridge Teknisi',
    brand: 'AeroChill',
    category: 'furniture',
    price: 160,
    watts: 40,
    accentHex: '#94A3B8',
    summary: 'Kulkas mini kaca transparan khas ruang developer & operator malam hari.',
    furnitureSpec: { width: 0.68, depth: 0.65, height: 0.96 },
  },
];

export const PART_BY_ID: Record<string, CatalogPart> = Object.fromEntries(
  HARDWARE_CATALOG.map((p) => [p.id, p])
);

export const SITE_BY_ID: Record<SiteTierId, SiteTierSpec> = Object.fromEntries(
  SITE_TIERS.map((s) => [s.id, s])
) as Record<SiteTierId, SiteTierSpec>;

export function getPart(id: string | null | undefined): CatalogPart | undefined {
  if (!id) return undefined;
  return PART_BY_ID[id];
}

export function isSiteAtLeast(current: SiteTierId, required?: SiteTierId): boolean {
  if (!required) return true;
  return (SITE_BY_ID[current]?.order ?? 0) >= (SITE_BY_ID[required]?.order ?? 0);
}

export function formatMoney(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatTF(tf: number): string {
  if (tf >= 1_000_000) return `${(tf / 1_000_000).toFixed(2)} EF`;
  if (tf >= 1_000) return `${(tf / 1_000).toFixed(2)} PF`;
  return `${tf.toFixed(tf < 10 ? 1 : 0)} TF`;
}

export function formatWatts(w: number): string {
  if (w >= 1_000_000) return `${(w / 1_000_000).toFixed(2)} MW`;
  if (w >= 1_000) return `${(w / 1_000).toFixed(2)} kW`;
  return `${Math.round(w)} W`;
}

export function formatCountdown(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  if (seconds > 99 * 3600) return '>99h';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
