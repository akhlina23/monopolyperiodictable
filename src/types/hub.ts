import { ELEMENTS_118 } from '../data/elements';
import { COMPOUNDS_DATABASE } from '../data/compounds';

export type HubTab = 'home' | 'chemistry' | 'physics' | 'electric' | 'math' | 'monopoly';
export type ElectricFeatureLaunchId = 'tinkering' | 'pc-builder' | 'cooling-sustainability';
export type ElectricSubTabLaunchId = 'cooling' | 'sustainability';

export type FluidThemeId =
  | 'auto'
  | 'cosmic-cyan'
  | 'nebula-violet'
  | 'emerald-lab'
  | 'solar-amber'
  | 'crimson-plasma'
  | 'midnight-gold';

export type PhysicsModuleId =
  | 'wind-tunnel'
  | 'optics'
  | 'gravity'
  | 'waves'
  | 'electromagnetism'
  | 'mechanics'
  | 'thermodynamics'
  | 'earthquake';

export type ChemistryToolLaunchId =
  | 'flame'
  | 'bond'
  | 'compare'
  | 'spectrum'
  | 'molar_mass'
  | 'everyday_reactions'
  | 'nuclear_fusion'
  | 'nuclear_pltn'
  | 'mystery_lab'
  | 'titration_3d'
  | 'phase_chamber'
  | 'radiometric_lab';

export type PhysicsSectionMode = 'simulasi' | 'materi';
export type PhysicsChapterLaunchId = 'besaran' | 'pengukuran' | 'vektor';

export interface HubLaunchIntent {
  nonce: number;
  elementAtomicNumber?: number;
  compoundId?: string;
  chemistryTab?: 'properties' | 'electrons' | 'isotopes' | 'compounds' | 'materi';
  chemistryTool?: ChemistryToolLaunchId;
  physicsModule?: PhysicsModuleId;
  physicsSection?: PhysicsSectionMode;
  physicsChapter?: PhysicsChapterLaunchId;
  windTunnelMode?: '2d' | '3d';
  electricFeature?: ElectricFeatureLaunchId;
  electricSubTab?: ElectricSubTabLaunchId;
  monopolyAction?: 'resume' | 'new-game';
}

export interface FluidTriBandHex {
  primary: string;
  depth: string;
  highlight: string;
}

export interface FluidThemeOption {
  id: FluidThemeId;
  label: string;
  subtitle: string;
  swatchHex: string;
  secondarySwatchHex: string;
  colors?: FluidTriBandHex;
}

export const FLUID_THEME_STORAGE_KEY = 'nexus_fluid_theme_v1';

export const FLUID_THEME_OPTIONS: FluidThemeOption[] = [
  {
    id: 'auto',
    label: 'Auto (Adaptif)',
    subtitle: 'Sinkron disiplin & kategori SPU',
    swatchHex: '#38BDF8',
    secondarySwatchHex: '#7C3AED',
  },
  {
    id: 'cosmic-cyan',
    label: 'Cosmic Cyan',
    subtitle: 'Sian elektrik & biru dalam',
    swatchHex: '#06B6D4',
    secondarySwatchHex: '#2563EB',
    colors: {
      primary: '#06B6D4',
      depth: '#1D4ED8',
      highlight: '#38BDF8',
    },
  },
  {
    id: 'nebula-violet',
    label: 'Nebula Violet',
    subtitle: 'Ungu galaksi & indigo kosmik',
    swatchHex: '#8B5CF6',
    secondarySwatchHex: '#C026D3',
    colors: {
      primary: '#8B5CF6',
      depth: '#312E81',
      highlight: '#C026D3',
    },
  },
  {
    id: 'emerald-lab',
    label: 'Emerald Lab',
    subtitle: 'Zamrud sintesis & teal terang',
    swatchHex: '#10B981',
    secondarySwatchHex: '#14B8A6',
    colors: {
      primary: '#10B981',
      depth: '#065F46',
      highlight: '#2DD4BF',
    },
  },
  {
    id: 'solar-amber',
    label: 'Solar Amber',
    subtitle: 'Jingga fusi & emas hangat',
    swatchHex: '#F59E0B',
    secondarySwatchHex: '#EA580C',
    colors: {
      primary: '#F59E0B',
      depth: '#7C2D12',
      highlight: '#FB923C',
    },
  },
  {
    id: 'crimson-plasma',
    label: 'Crimson Plasma',
    subtitle: 'Merah plasma & magenta panas',
    swatchHex: '#EF4444',
    secondarySwatchHex: '#EC4899',
    colors: {
      primary: '#EF4444',
      depth: '#7F1D1D',
      highlight: '#F43F5E',
    },
  },
  {
    id: 'midnight-gold',
    label: 'Midnight Gold',
    subtitle: 'Biru kerajaan & emas metalik',
    swatchHex: '#EAB308',
    secondarySwatchHex: '#1E3A8A',
    colors: {
      primary: '#EAB308',
      depth: '#1E3A8A',
      highlight: '#FACC15',
    },
  },
];

// SPU Category -> Adaptive Fluid 3-Band Color Map
const SPU_CATEGORY_FLUID_MAP: Record<string, FluidTriBandHex> = {
  'Logam alkali': {
    primary: '#EF4444', // Warm Red
    depth: '#9A3412', // Deep Ember Orange
    highlight: '#FB923C', // Warm Orange
  },
  'Logam alkali tanah': {
    primary: '#F97316', // Warm Orange
    depth: '#7C2D12', // Burnt Copper
    highlight: '#FBBF24', // Warm Amber
  },
  'Logam transisi': {
    primary: '#06B6D4', // Cyan
    depth: '#1D4ED8', // Deep Cobalt Blue
    highlight: '#38BDF8', // Electric Sky Blue
  },
  'Logam pascatransisi': {
    primary: '#0EA5E9', // Sky Blue
    depth: '#0F766E', // Deep Teal
    highlight: '#2DD4BF', // Aqua Mint
  },
  Metaloid: {
    primary: '#14B8A6', // Teal
    depth: '#115E59', // Deep Lab Teal
    highlight: '#22D3EE', // Bright Cyan-Teal
  },
  Nonlogam: {
    primary: '#10B981', // Emerald
    depth: '#065F46', // Deep Forest Emerald
    highlight: '#34D399', // Mint Green
  },
  Halogen: {
    primary: '#22C55E', // Emerald Green
    depth: '#15803D', // Deep Bio Green
    highlight: '#A3E635', // Vibrant Lime
  },
  'Gas mulia': {
    primary: '#8B5CF6', // Violet
    depth: '#4C1D95', // Deep Royal Purple
    highlight: '#C084FC', // Luminous Lavender
  },
  Lantanida: {
    primary: '#EC4899', // Magenta Pink
    depth: '#86198F', // Deep Fuchsia
    highlight: '#F472B6', // Bright Rose-Pink
  },
  Aktinida: {
    primary: '#F43F5E', // Radioactive Crimson-Magenta
    depth: '#881337', // Deep Rose-Wine
    highlight: '#E879F9', // Bright Magenta
  },
};

const TAB_DEFAULT_FLUID_MAP: Record<HubTab, FluidTriBandHex> = {
  home: {
    primary: '#06B6D4', // Cyan
    depth: '#312E81', // Deep Indigo
    highlight: '#7C3AED', // Violet
  },
  chemistry: {
    primary: '#06B6D4', // Default Transition Metal Cyan/Blue
    depth: '#1D4ED8',
    highlight: '#38BDF8',
  },
  physics: {
    primary: '#2563EB', // Electric Blue
    depth: '#1E3A8A', // Deep Aerospace Blue
    highlight: '#F59E0B', // Telemetry Amber/Orange
  },
  electric: {
    primary: '#0EA5E9', // Electric Cyan
    depth: '#0F172A', // Deep Server Slate
    highlight: '#F59E0B', // High-Voltage Amber
  },
  math: {
    primary: '#10B981', // Arcade Emerald
    depth: '#0F172A', // Deep Cartesian Slate
    highlight: '#38BDF8', // Neon Cyan
  },
  monopoly: {
    primary: '#1D4ED8', // Royal Blue
    depth: '#1E3A8A', // Midnight Royal
    highlight: '#EAB308', // Warm Gold
  },
};

export function resolveFluidPalette(
  themeId: FluidThemeId,
  activeTab: HubTab,
  activeSpuCategory?: string | null
): FluidTriBandHex {
  if (themeId !== 'auto') {
    const found = FLUID_THEME_OPTIONS.find((opt) => opt.id === themeId);
    if (found?.colors) return found.colors;
  }

  if (activeTab === 'chemistry' && activeSpuCategory) {
    const exact = SPU_CATEGORY_FLUID_MAP[activeSpuCategory];
    if (exact) return exact;
    const normalized = activeSpuCategory.trim().toLowerCase();
    const matchedKey = Object.keys(SPU_CATEGORY_FLUID_MAP).find(
      (k) => k.toLowerCase() === normalized
    );
    if (matchedKey) return SPU_CATEGORY_FLUID_MAP[matchedKey];
  }

  return TAB_DEFAULT_FLUID_MAP[activeTab];
}

export function loadStoredFluidTheme(): FluidThemeId {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(FLUID_THEME_STORAGE_KEY);
    if (raw && FLUID_THEME_OPTIONS.some((opt) => opt.id === raw)) {
      return raw as FluidThemeId;
    }
  } catch {
    // ignore storage access issues
  }
  return 'auto';
}

export function saveStoredFluidTheme(themeId: FluidThemeId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FLUID_THEME_STORAGE_KEY, themeId);
  } catch {
    // ignore storage access issues
  }
}

/* -------------------------------------------------------------------------- */
/* Unified Global Science Hub Search Engine                                   */
/* -------------------------------------------------------------------------- */

export interface HubSearchResult {
  id: string;
  title: string;
  subtitle: string;
  group:
    | 'Simulasi & Lab'
    | 'Fisika'
    | 'Electric'
    | 'Math Arena'
    | 'Unsur SPU'
    | 'Senyawa 3D'
    | 'Monopoly';
  tab: HubTab;
  intent: Omit<HubLaunchIntent, 'nonce'>;
  keywords: string;
}

const SUBSCRIPT_MAP: Record<string, string> = {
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

function normalizeQuery(str: string): string {
  return str
    .replace(/[₀-₉]/g, (c) => SUBSCRIPT_MAP[c] ?? c)
    .toLowerCase()
    .trim();
}

const STATIC_MODULE_RESULTS: HubSearchResult[] = [
  {
    id: 'lab-tokamak',
    title: 'Simulasi Fusi Nuklir & Tokamak 3D',
    subtitle: 'Plasma D-T, medan magnet Tesla & MHD Tokamak WebGL',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'nuclear_fusion' },
    keywords: 'tokamak fusi nuklir fusion plasma deuterium tritium nuclear lab 3d',
  },
  {
    id: 'lab-pltn',
    title: 'PLTN Simulator (Reaktor Nuklir 3D)',
    subtitle: 'Ruang kendali reaktor fisi, batang kendali, pendingin & turbin',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'nuclear_pltn' },
    keywords: 'pltn reaktor nuklir fisi nuclear power plant meltdown generator',
  },
  {
    id: 'lab-titration',
    title: 'Titrasi Asam-Basa 3D',
    subtitle: 'Buret presisi, labu Erlenmeyer, indikator fenolftalein & kurva pH',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'titration_3d' },
    keywords: 'titrasi titration asam basa naoh hcl ph buret erlenmeyer 3d',
  },
  {
    id: 'lab-mystery',
    title: 'Detektif Kimia (Mystery Substance Lab)',
    subtitle: 'Investigasi forensik sampel misterius lewat 5 uji diagnostik',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'mystery_lab' },
    keywords: 'detektif kimia mystery substance forensik uji nyala ph kelarutan',
  },
  {
    id: 'lab-phase',
    title: 'Ruang Fase Ekstrem (Phase Chamber)',
    subtitle: 'Diagram P-T, titik tripel, fluida superkritis & transisi fase 3D',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'phase_chamber' },
    keywords: 'ruang fase phase chamber tekanan suhu superkritis tripel co2 h2o',
  },
  {
    id: 'lab-radiometric',
    title: 'Lab Waktu Paruh & Fosil (Radiometrik)',
    subtitle: 'Peluruhan 100 atom C-14 / U-238 & penentuan umur fosil 3D',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'radiometric_lab' },
    keywords: 'fosil radiometrik waktu paruh half life karbon c14 u238 peluruhan',
  },
  {
    id: 'lab-reactions',
    title: '20 Reaksi Kimia Sehari-hari',
    subtitle: 'Eksperimen reaksi pembakaran, asam-basa, redoks & pengendapan',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'everyday_reactions' },
    keywords: 'reaksi kimia sehari hari everyday reactions eksperimen',
  },
  {
    id: 'lab-flame',
    title: 'Uji Nyala Api (Flame Test)',
    subtitle: 'Spektrum warna nyala kation logam Li, Na, K, Cu, Ba, Sr',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'flame' },
    keywords: 'uji nyala api flame test warna api',
  },
  {
    id: 'lab-spectrum',
    title: 'Spektrum Emisi Atom',
    subtitle: 'Garis spektrum emisi & absorpsi cahaya tiap unsur',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'spectrum' },
    keywords: 'spektrum emisi atom spectrum panjang gelombang',
  },
  {
    id: 'lab-bond',
    title: 'Bond Builder (Pembuat Ikatan Kimia)',
    subtitle: 'Simulasi pembentukan ikatan ionik & kovalen antar unsur',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'bond' },
    keywords: 'bond builder ikatan kimia ionik kovalen',
  },
  {
    id: 'lab-molar',
    title: 'Kalkulator Massa Molar',
    subtitle: 'Hitung massa molekul relatif (Mr) & komposisi persen massa',
    group: 'Simulasi & Lab',
    tab: 'chemistry',
    intent: { chemistryTool: 'molar_mass' },
    keywords: 'massa molar mr kalkulator stoikiometri',
  },
  {
    id: 'phys-wind-tunnel',
    title: 'Aerodynamics & Wind Tunnel (2D & 3D)',
    subtitle: 'Simulasi aliran udara airfoil NACA, sudut serang, gaya angkat & stall',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsModule: 'wind-tunnel', windTunnelMode: '2d' },
    keywords: 'wind tunnel terowongan angin aerodinamika aerodynamics airfoil naca lift drag 2d 3d fisika',
  },
  {
    id: 'phys-optics',
    title: 'Optics & Laser Bench',
    subtitle: 'Pembiasan lensa, prisma dispersi & hukum Snellius',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsModule: 'optics' },
    keywords: 'optics optik laser lensa prisma cahaya snellius fisika',
  },
  {
    id: 'phys-gravity',
    title: 'Gravity & Spacetime 3D',
    subtitle: 'Lengkungan ruang-waktu, orbit planet & hukum Kepler',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsModule: 'gravity' },
    keywords: 'gravity gravitasi spacetime orbit planet kepler relativitas fisika',
  },
  {
    id: 'phys-waves',
    title: 'Wave & Ocean Hydrodynamics Lab (2D & 3D)',
    subtitle: 'Rogue Wave Draupner, Tsunami Shoaling, Crossing Seas, Celah Ganda & Doppler',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsModule: 'waves' },
    keywords:
      'wave gelombang ocean laut rogue wave draupner tsunami soliton crossing seas benjamin feir doppler interferensi difraksi akustik hidrodinamika 2d 3d fisika',
  },
  {
    id: 'phys-em',
    title: 'Electromagnetism & Lorentz',
    subtitle: 'Medan magnet solenoida, gaya Lorentz & induksi Faraday',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsModule: 'electromagnetism' },
    keywords: 'electromagnetism elektromagnetik lorentz faraday medan magnet listrik siklotron fisika',
  },
  {
    id: 'phys-mechanics',
    title: 'Mechanics, Ballistics & Chaos',
    subtitle: 'Gerak parabola lintas planet & pendulum ganda teori chaos (2D/3D)',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsModule: 'mechanics' },
    keywords: 'mechanics mekanika ballistics parabola proyektil chaos pendulum ganda gravitasi planet fisika',
  },
  {
    id: 'phys-thermo',
    title: 'Thermodynamics & Ideal Gas Piston',
    subtitle: 'Hukum gas ideal PV=nRT, diagram P-V & distribusi Maxwell-Boltzmann',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsModule: 'thermodynamics' },
    keywords: 'thermodynamics termodinamika gas ideal piston pv nrt isotermal adiabatik maxwell boltzmann fisika',
  },
  {
    id: 'phys-earthquake',
    title: 'Earthquake & Structural Resilience Lab (2D & 3D)',
    subtitle: 'Simulasi gempa MDOF, likuifaksi, resonansi, Base Isolation, Cross-Bracing & TMD',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsModule: 'earthquake', physicsSection: 'simulasi' },
    keywords:
      'earthquake gempa bumi seismik seismograf likuifaksi liquefaction resonansi mdof base isolation cross bracing tmd tuned mass damper taipei 101 palu lombok tohoku mexico city pga mmi bmkg usgs struktur gedung 2d 3d fisika',
  },
  {
    id: 'materi-phys-besaran',
    title: 'Materi Fisika Bab 1: Besaran, Satuan, Dimensi & Konversi',
    subtitle: '7 Besaran Pokok, 14 Besaran Turunan, Joseph Fourier, SI 2019 & Kalkulator Konversi',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsSection: 'materi', physicsChapter: 'besaran' },
    keywords:
      'materi fisika besaran pokok turunan satuan si dimensi analisis dimensi fourier konversi km/jam m/s massa jenis torsi momentum impuls usaha energi',
  },
  {
    id: 'materi-phys-pengukuran',
    title: 'Materi Fisika Bab 2: Angka Penting, Notasi Ilmiah & Alat Ukur',
    subtitle: 'Cek AP Interaktif, Simulator SVG Jangka Sorong & Mikrometer Sekrup, NST & KR',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsSection: 'materi', physicsChapter: 'pengukuran' },
    keywords:
      'materi fisika angka penting notasi ilmiah jangka sorong mikrometer sekrup mistar vernier gascoigne palmer skala utama nonius nst ketidakpastian relatif pengukuran',
  },
  {
    id: 'materi-phys-vektor',
    title: 'Materi Fisika Bab 3: Vektor & Trigonometri Sudut Istimewa',
    subtitle: 'Grafik Vektor 2D, 3-Vektor Analitis, Rumus Kosinus, Kalkulator Trig & Sudut 37°/53°',
    group: 'Fisika',
    tab: 'physics',
    intent: { physicsSection: 'materi', physicsChapter: 'vektor' },
    keywords:
      'materi fisika vektor skalar resultan jajargenjang poligon analitis uraian komponen trigonometri sin cos tan sudut istimewa 37 53 hamilton gibbs rumus kosinus',
  },
  {
    id: 'math-function-wars',
    title: 'Function Wars (Math Arena 2D)',
    subtitle: 'Artileri kurva f(x) ala Graphwar: Solo Target, Vs AI 3v3 & 2P Hotseat',
    group: 'Math Arena',
    tab: 'math',
    intent: {},
    keywords: 'function wars graphwar math arena matematika fungsi kurva kartesius artileri sin cos tan parabola',
  },
  {
    id: 'electric-cooling',
    title: 'Simulasi Cooling PC, Server & Datacenter',
    subtitle: 'Air Cooling, Watercooling, Evaporative Tower, Direct-to-Chip, Immersion & Uji Cairan',
    group: 'Electric',
    tab: 'electric',
    intent: { electricFeature: 'cooling-sustainability', electricSubTab: 'cooling' },
    keywords:
      'electric cooling pendingin pc server datacenter watercooling evaporative tower direct to chip immersion two phase dielektrik air pdam keruh korsleting pue wue',
  },
  {
    id: 'electric-ai-sustainability',
    title: 'Sustainability of AI & Simulator Dampak Prompt',
    subtitle: 'Bandingkan air & listrik harian Gemini, ChatGPT, Claude, DeepSeek, Mistral, Copilot, Perplexity',
    group: 'Electric',
    tab: 'electric',
    intent: { electricFeature: 'cooling-sustainability', electricSubTab: 'sustainability' },
    keywords:
      'sustainability ai keberlanjutan prompt gemini chatgpt claude deepseek mistral copilot perplexity air listrik datacenter energi konsumen daftar pustaka',
  },
  {
    id: 'electric-tinkering',
    title: 'Electronics Tinkering Lab (2D & 3D)',
    subtitle: 'Workbench elektronika ESP32, Arduino, breadboard, sensor & kode C++ ala Tinkercad, Wokwi & BenchTwin',
    group: 'Electric',
    tab: 'electric',
    intent: { electricFeature: 'tinkering' },
    keywords: 'electric tinkering tinkercad wokwi benchtwin esp32 rangkaian elektronika breadboard arduino osiloskop multimeter',
  },
  {
    id: 'electric-pc-builder',
    title: '3D PC & AI Server Builder (Sandbox & Tycoon)',
    subtitle: 'Rakit PC lokal, server AI & cloud rack 3D dengan manajemen panas, training AI & ekspor ke Cooling Lab',
    group: 'Electric',
    tab: 'electric',
    intent: { electricFeature: 'pc-builder' },
    keywords: 'pc builder buildcores server ai cloud rack 3d tycoon sandbox wiring custom hardware electric',
  },
  {
    id: 'monopoly-play',
    title: 'Periodic Monopoly 3D (Mode Klasik & AI)',
    subtitle: 'Papan 3D 130 petak unsur kimia, lelang, kuis & strategi AI',
    group: 'Monopoly',
    tab: 'monopoly',
    intent: { monopolyAction: 'resume' },
    keywords: 'monopoly monopoli board game papan 3d main play ai klasik',
  },
];

let cachedFullCatalog: HubSearchResult[] | null = null;

function getFullSearchCatalog(): HubSearchResult[] {
  if (cachedFullCatalog) return cachedFullCatalog;

  const compoundItems: HubSearchResult[] = COMPOUNDS_DATABASE.map((c) => {
    const asciiFormula = normalizeQuery(c.formula);
    return {
      id: `compound-${c.id}`,
      title: `${c.formula} · ${c.nameId}`,
      subtitle: `${c.nameEn} · ${c.compoundType} (${c.molarMassGmol.toFixed(1)} g/mol)`,
      group: 'Senyawa 3D',
      tab: 'chemistry',
      intent: { chemistryTab: 'compounds', compoundId: c.id },
      keywords: `${asciiFormula} ${c.id} ${c.nameId} ${c.nameEn} ${c.compoundType} senyawa compound 3d`.toLowerCase(),
    };
  });

  const elementItems: HubSearchResult[] = ELEMENTS_118.map((el) => ({
    id: `el-${el.atomicNumber}`,
    title: `${el.symbol} — ${el.nameId} (Z = ${el.atomicNumber})`,
    subtitle: `${el.nameEn} · ${el.category} · ${el.atomicMassDisplay} u`,
    group: 'Unsur SPU',
    tab: 'chemistry',
    intent: { chemistryTab: 'properties', elementAtomicNumber: el.atomicNumber },
    keywords: `${el.symbol} ${el.nameId} ${el.nameEn} ${el.atomicNumber} ${el.category} unsur spu periodik`.toLowerCase(),
  }));

  cachedFullCatalog = [...STATIC_MODULE_RESULTS, ...compoundItems, ...elementItems];
  return cachedFullCatalog;
}

export function searchScienceHub(rawQuery: string, limit = 10): HubSearchResult[] {
  const q = normalizeQuery(rawQuery);
  const catalog = getFullSearchCatalog();

  if (!q) {
    return STATIC_MODULE_RESULTS.slice(0, 6);
  }

  const scored: Array<{ item: HubSearchResult; score: number }> = [];

  for (const item of catalog) {
    const titleNorm = normalizeQuery(item.title);
    let score = 0;

    if (item.group === 'Unsur SPU') {
      const symbolPart = titleNorm.split(' — ')[0];
      if (symbolPart === q) score += 120;
      else if (titleNorm.includes(q)) score += 60;
      else if (item.keywords.includes(q)) score += 25;
    } else if (item.group === 'Senyawa 3D') {
      const formulaPart = titleNorm.split(' · ')[0];
      if (formulaPart === q || item.id === `compound-${q}`) score += 115;
      else if (formulaPart.startsWith(q)) score += 70;
      else if (titleNorm.includes(q)) score += 50;
      else if (item.keywords.includes(q)) score += 22;
    } else {
      if (titleNorm.startsWith(q)) score += 100;
      else if (titleNorm.includes(q)) score += 80;
      else if (item.keywords.includes(q)) score += 45;
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}
