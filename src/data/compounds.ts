export type CompoundCategory =
  | 'household'
  | 'acid_base'
  | 'gas'
  | 'industrial'
  | 'organic';

export type CompoundPhysicalState = 'liquid' | 'solid' | 'gas';

export type ContainerArchetype =
  | 'jerrycan'
  | 'reagent_bottle'
  | 'jar_shaker'
  | 'gas_cylinder'
  | 'powder_tub';

export type CompoundActionType =
  | 'disinfect_bacteria'
  | 'dissolve_water'
  | 'evaporate_vapor'
  | 'ph_reaction'
  | 'combustion_flame'
  | 'gas_property';

export interface CompoundPackagingProfile {
  containerType: ContainerArchetype;
  containerColor: string;
  capColor: string;
  labelAccent: string;
  sampleColor: string;
  solutionColor?: string;
  hazardLabel: string;
  netContentLabel: string;
  containerNameId: string;
}

export interface CompoundInteractionProfile {
  actionType: CompoundActionType;
  buttonLabelId: string;
  pHValue?: number;
  pHStripHex?: string;
  fizzing?: boolean;
  gasBehavior?: 'dense_sink' | 'buoyant_rise' | 'oxidizer_flare' | 'tinted_plume' | 'inert_stream';
  equation: string;
  observationIdleId: string;
  observationActiveId: string;
  observationCompleteId: string;
}

export interface ChemicalCompound {
  id: string;
  formula: string;
  nameEn: string;
  nameId: string;
  category: CompoundCategory;
  physicalState: CompoundPhysicalState;
  molarMassGmol: number;
  compoundType: string;
  meltingPointC: number | null;
  boilingPointC: number | null;
  waterSolubility: string;
  elements: number[];
  description: string;
  packaging: CompoundPackagingProfile;
  interaction: CompoundInteractionProfile;
}

export const COMPOUND_CATEGORIES: Array<{
  id: CompoundCategory;
  labelId: string;
  labelEn: string;
}> = [
  { id: 'household', labelId: 'Rumah Tangga', labelEn: 'Household' },
  { id: 'acid_base', labelId: 'Asam & Basa', labelEn: 'Acids & Bases' },
  { id: 'gas', labelId: 'Gas', labelEn: 'Gases' },
  { id: 'industrial', labelId: 'Industri & Mineral', labelEn: 'Industrial' },
  { id: 'organic', labelId: 'Organik & Biokimia', labelEn: 'Organic & Biochem' },
];

export const COMPOUNDS_DATABASE: ChemicalCompound[] = [
  // =========================================================================
  // 1. HOUSEHOLD / DAILY (10 Compounds)
  // =========================================================================
  {
    id: 'h2o',
    formula: 'H₂O',
    nameEn: 'Water',
    nameId: 'Air',
    category: 'household',
    physicalState: 'liquid',
    molarMassGmol: 18.015,
    compoundType: 'Polar Covalent Solvent',
    meltingPointC: 0.0,
    boilingPointC: 100.0,
    waterSolubility: 'Miscible (Reference Solvent)',
    elements: [1, 8],
    description:
      'Universal polar solvent exhibiting strong hydrogen bonding and anomalous solid-liquid density.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#DCEEFF',
      capColor: '#2563EB',
      labelAccent: '#38BDF8',
      sampleColor: '#7DD3FC',
      hazardLabel: 'NON-HAZARDOUS',
      netContentLabel: '1000 mL · Distilled',
      containerNameId: 'Botol Reagen Kaca Borosilikat',
    },
    interaction: {
      actionType: 'evaporate_vapor',
      buttonLabelId: 'Uji Penguapan',
      equation: 'H₂O(l) + kalor ⇌ H₂O(g)',
      observationIdleId:
        'Genangan air suling jernih di atas kaca arloji dengan tegangan permukaan tinggi akibat ikatan hidrogen.',
      observationActiveId:
        'Molekul permukaan menyerap energi kinetik untuk memutus ikatan hidrogen dan naik menjadi uap air.',
      observationCompleteId:
        'Penguapan air berlangsung stabil (titik didih 100°C), jauh lebih lambat dibanding pelarut organik volatil seperti aseton.',
    },
  },
  {
    id: 'nacl',
    formula: 'NaCl',
    nameEn: 'Sodium Chloride',
    nameId: 'Natrium Klorida (Garam Dapur)',
    category: 'household',
    physicalState: 'solid',
    molarMassGmol: 58.44,
    compoundType: 'Ionic Halide Salt',
    meltingPointC: 801.0,
    boilingPointC: 1465.0,
    waterSolubility: '360 g/L (20°C)',
    elements: [11, 17],
    description:
      'Face-centered cubic ionic crystal lattice; primary electrolyte in marine and biological systems.',
    packaging: {
      containerType: 'jar_shaker',
      containerColor: '#E2E8F0',
      capColor: '#94A3B8',
      labelAccent: '#60A5FA',
      sampleColor: '#F8FAFC',
      solutionColor: '#BAE6FD',
      hazardLabel: 'FOOD / LAB GRADE',
      netContentLabel: '500 g · 99.9% Pure',
      containerNameId: 'Wadah Kaca Penabur Garam',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'NaCl(s) → Na⁺(aq) + Cl⁻(aq)',
      observationIdleId:
        'Tumpukan kristal kubik putih NaCl tersusun dari kisi ion Na⁺ dan Cl⁻ yang terikat gaya elektrostatis kuat.',
      observationActiveId:
        'Tetesan air polar (H₂O) mengelilingi dan menghidrasi ion Na⁺ dan Cl⁻, meruntuhkan kisi kristal padat.',
      observationCompleteId:
        'Kristal NaCl larut sempurna membentuk larutan elektrolit kuat jernih yang mampu menghantarkan arus listrik.',
    },
  },
  {
    id: 'c2h5oh',
    formula: 'C₂H₅OH',
    nameEn: 'Ethanol (Alcohol 70%)',
    nameId: 'Etanol (Alkohol Disinfektan)',
    category: 'household',
    physicalState: 'liquid',
    molarMassGmol: 46.069,
    compoundType: 'Primary Alcohol Disinfectant',
    meltingPointC: -114.1,
    boilingPointC: 78.37,
    waterSolubility: 'Miscible (100%)',
    elements: [1, 6, 8],
    description:
      'Volatile polar-amphiphilic alcohol widely used as an antiseptic disinfectant, biofuel, and laboratory solvent.',
    packaging: {
      containerType: 'jerrycan',
      containerColor: '#E2E8F0',
      capColor: '#DC2626',
      labelAccent: '#38BDF8',
      sampleColor: '#BAE6FD',
      hazardLabel: 'FLAMMABLE · ANTISEPTIC',
      netContentLabel: '1000 mL · 70% v/v',
      containerNameId: 'Jerigen HDPE Alkohol Medis',
    },
    interaction: {
      actionType: 'disinfect_bacteria',
      buttonLabelId: 'Taburkan Bakteri',
      equation: 'C₂H₅OH(aq) + Membran Lipid/Protein → Denaturasi & Lisis Sel',
      observationIdleId:
        'Jerigen etanol 70% dengan genangan alkohol jernih yang sedikit menguap di atas kaca arloji.',
      observationActiveId:
        'Etanol melarutkan lapisan fosfolipid membran bakteri dan mendenaturasi protein enzim sehingga sel membengkak dan pecah (lisis).',
      observationCompleteId:
        'Sel bakteri mengalami lisis dan hancur dalam hitungan detik; kadar 70% paling efektif karena air memperlambat penguapan dan membantu penetrasi membran.',
    },
  },
  {
    id: 'ch3cooh',
    formula: 'CH₃COOH',
    nameEn: 'Acetic Acid (Vinegar)',
    nameId: 'Asam Asetat (Cuka)',
    category: 'household',
    physicalState: 'liquid',
    molarMassGmol: 60.052,
    compoundType: 'Weak Carboxylic Acid',
    meltingPointC: 16.6,
    boilingPointC: 118.1,
    waterSolubility: 'Miscible',
    elements: [1, 6, 8],
    description:
      'Organic carboxylic acid giving household vinegar its pungent aroma and sour taste; partially ionizes in water.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#FDE68A',
      capColor: '#D97706',
      labelAccent: '#F59E0B',
      sampleColor: '#FEF3C7',
      hazardLabel: 'WEAK ACID · CORROSIVE',
      netContentLabel: '500 mL · 5% Solution',
      containerNameId: 'Botol Kaca Reagen Cuka',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 2.9,
      pHStripHex: '#F97316',
      fizzing: true,
      equation: 'CH₃COOH(aq) ⇌ CH₃COO⁻(aq) + H⁺(aq)  (pH ≈ 2,9)',
      observationIdleId:
        'Larutan asam asetat jernih siap diuji tingkat keasamannya menggunakan strip indikator pH universal.',
      observationActiveId:
        'Strip indikator pH dicelupkan ke larutan cuka; ion H⁺ hasil ionisasi parsial mengubah indikator menjadi jingga-merah.',
      observationCompleteId:
        'Indikator menunjukkan pH ≈ 2,9 (asam lemah organik), jauh lebih ringan dibanding HCl pekat namun tetap reaktif terhadap bikarbonat.',
    },
  },
  {
    id: 'nahco3',
    formula: 'NaHCO₃',
    nameEn: 'Sodium Bicarbonate (Baking Soda)',
    nameId: 'Natrium Bikarbonat (Soda Kue)',
    category: 'household',
    physicalState: 'solid',
    molarMassGmol: 84.007,
    compoundType: 'Amphoteric Hydrogen Carbonate Salt',
    meltingPointC: 50.0,
    boilingPointC: null,
    waterSolubility: '96 g/L (20°C)',
    elements: [1, 6, 8, 11],
    description:
      'Mild alkaline household salt used for baking leavening, acid neutralization, and fire suppression.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#F1F5F9',
      capColor: '#F59E0B',
      labelAccent: '#F59E0B',
      sampleColor: '#F8FAFC',
      solutionColor: '#E0F2FE',
      hazardLabel: 'MILD ALKALI · pH 8.3',
      netContentLabel: '500 g · Fine Powder',
      containerNameId: 'Tabung Serbuk HDPE Soda Kue',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'NaHCO₃(s) → Na⁺(aq) + HCO₃⁻(aq)  (Basa Lemah)',
      observationIdleId:
        'Serbuk kristal putih halus NaHCO₃ siap dilarutkan untuk mengamati kelarutan garam bikarbonat.',
      observationActiveId:
        'Air membasahi serbuk soda kue; ion Na⁺ dan HCO₃⁻ terdisosiasi perlahan membentuk larutan basa lemah.',
      observationCompleteId:
        'NaHCO₃ larut menghasilkan larutan jernih pH ~8,3 yang bekerja sebagai penyangga asam (antasida) dan pelepas CO₂ saat bertemu asam.',
    },
  },
  {
    id: 'c12h22o11',
    formula: 'C₁₂H₂₂O₁₁',
    nameEn: 'Sucrose (Table Sugar)',
    nameId: 'Sukrosa (Gula Pasir)',
    category: 'household',
    physicalState: 'solid',
    molarMassGmol: 342.3,
    compoundType: 'Disaccharide Carbohydrate',
    meltingPointC: 186.0,
    boilingPointC: null,
    waterSolubility: '2000 g/L (25°C)',
    elements: [1, 6, 8],
    description:
      'Non-reducing disaccharide composed of glucose and fructose linked by an α,β-1,2-glycosidic bond.',
    packaging: {
      containerType: 'jar_shaker',
      containerColor: '#FFFBEB',
      capColor: '#D97706',
      labelAccent: '#FBBF24',
      sampleColor: '#FEF9C3',
      solutionColor: '#FEF3C7',
      hazardLabel: 'NON-ELECTROLYTE',
      netContentLabel: '500 g · Granulated',
      containerNameId: 'Stoples Kaca Kristal Gula',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'C₁₂H₂₂O₁₁(s) → C₁₂H₂₂O₁₁(aq)  (Non-Elektrolit)',
      observationIdleId:
        'Tumpukan kristal sukrosa kaya gugus hidroksil (-OH) yang mudah membentuk ikatan hidrogen dengan air.',
      observationActiveId:
        'Molekul air menarik molekul sukrosa utuh keluar dari kisi kristal tanpa memecahnya menjadi ion.',
      observationCompleteId:
        'Sukrosa larut sangat tinggi membentuk larutan sirup jernih yang bersifat non-elektrolit (tidak menghantarkan listrik).',
    },
  },
  {
    id: 'naclo',
    formula: 'NaClO',
    nameEn: 'Sodium Hypochlorite (Bleach)',
    nameId: 'Natrium Hipoklorit (Pemutih)',
    category: 'household',
    physicalState: 'liquid',
    molarMassGmol: 74.442,
    compoundType: 'Oxidizing Disinfectant Solution',
    meltingPointC: 18.0,
    boilingPointC: 101.0,
    waterSolubility: '293 g/L (0°C)',
    elements: [8, 11, 17],
    description:
      'Powerful chlorine-based oxidizing agent used for household surface disinfection, bleaching, and water sanitation.',
    packaging: {
      containerType: 'jerrycan',
      containerColor: '#FEF9C3',
      capColor: '#1D4ED8',
      labelAccent: '#EAB308',
      sampleColor: '#FEF08A',
      hazardLabel: 'OXIDIZER · CORROSIVE',
      netContentLabel: '1000 mL · 5.25% NaClO',
      containerNameId: 'Jerigen HDPE Pemutih Klorin',
    },
    interaction: {
      actionType: 'disinfect_bacteria',
      buttonLabelId: 'Taburkan Bakteri',
      equation: 'ClO⁻(aq) + H₂O ⇌ HClO + OH⁻  (Oksidasi Sel Mikroba)',
      observationIdleId:
        'Jerigen natrium hipoklorit kuning pucat dengan genangan larutan pemutih oksidatif di kaca arloji.',
      observationActiveId:
        'Ion hipoklorit (ClO⁻) dan asam hipoklorit (HClO) mengoksidasi dinding sel, lipid, dan asam nukleat bakteri dengan cepat.',
      observationCompleteId:
        'Sel bakteri teroksidasi total dan terurai; reaksi ini juga memutus ikatan kromofor pigmen sehingga bersifat memutihkan.',
    },
  },
  {
    id: 'nh3',
    formula: 'NH₃',
    nameEn: 'Ammonia',
    nameId: 'Amonia',
    category: 'household',
    physicalState: 'liquid',
    molarMassGmol: 17.031,
    compoundType: 'Trigonal Pyramidal Weak Base',
    meltingPointC: -77.73,
    boilingPointC: -33.34,
    waterSolubility: '540 g/L (20°C)',
    elements: [1, 7],
    description:
      'Key industrial nitrogen feedstock synthesized via Haber-Bosch and common household glass cleaner in aqueous solution.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#E0F2FE',
      capColor: '#0284C7',
      labelAccent: '#38BDF8',
      sampleColor: '#BAE6FD',
      hazardLabel: 'TOXIC VAPOR · IRRITANT',
      netContentLabel: '500 mL · 25% NH₃(aq)',
      containerNameId: 'Botol Reagen Kaca Tutup Rapat',
    },
    interaction: {
      actionType: 'evaporate_vapor',
      buttonLabelId: 'Uji Penguapan',
      equation: 'NH₃(aq) ⇌ NH₃(g)↑  (Titik Didih -33,3°C)',
      observationIdleId:
        'Larutan amonia berbau tajam dengan tekanan uap tinggi pada suhu ruang.',
      observationActiveId:
        'Gas NH₃ yang sangat volatil cepat terlepas dari permukaan larutan membentuk kabut uap basa yang naik ke udara.',
      observationCompleteId:
        'Penguapan berlangsung cepat karena titik didih amonia sangat rendah (-33,3°C); di laboratorium wajib ditangani di lemari asam.',
    },
  },
  {
    id: 'h2o2',
    formula: 'H₂O₂',
    nameEn: 'Hydrogen Peroxide',
    nameId: 'Hidrogen Peroksida',
    category: 'household',
    physicalState: 'liquid',
    molarMassGmol: 34.015,
    compoundType: 'Peroxide Antiseptic Oxidizer',
    meltingPointC: -0.43,
    boilingPointC: 150.2,
    waterSolubility: 'Miscible',
    elements: [1, 8],
    description:
      'Reactive peroxide containing an unstable O–O single bond; releases oxygen gas when exposed to catalase enzymes.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#78350F',
      capColor: '#F8FAFC',
      labelAccent: '#38BDF8',
      sampleColor: '#E0F2FE',
      hazardLabel: 'OXIDIZER · LIGHT-SENSITIVE',
      netContentLabel: '500 mL · 3% Antiseptic',
      containerNameId: 'Botol Amber Anti-UV H₂O₂',
    },
    interaction: {
      actionType: 'disinfect_bacteria',
      buttonLabelId: 'Taburkan Bakteri',
      equation: '2 H₂O₂(aq) → 2 H₂O(l) + O₂(g)↑  (Radikal Oksigen)',
      observationIdleId:
        'Disimpan dalam botol kaca amber gelap agar cahaya UV tidak menguraikan ikatan peroksida O–O.',
      observationActiveId:
        'Enzim katalase mikroba memicu pelepasan radikal bebas oksigen & gelembung O₂ yang merusak membran sel bakteri.',
      observationCompleteId:
        'Bakteri mengalami lisis oksidatif disertai gelembung gas O₂ halus, hanya menyisakan air dan oksigen bersih.',
    },
  },
  {
    id: 'ch3coch3',
    formula: 'CH₃COCH₃',
    nameEn: 'Acetone',
    nameId: 'Aseton (Propanon)',
    category: 'household',
    physicalState: 'liquid',
    molarMassGmol: 58.08,
    compoundType: 'Volatile Ketone Solvent',
    meltingPointC: -94.7,
    boilingPointC: 56.05,
    waterSolubility: 'Miscible',
    elements: [1, 6, 8],
    description:
      'Simplest ketone with high vapor pressure; widely used as a fast-evaporating lab glassware rinse and nail polish remover.',
    packaging: {
      containerType: 'jerrycan',
      containerColor: '#F1F5F9',
      capColor: '#E11D48',
      labelAccent: '#F43F5E',
      sampleColor: '#E2E8F0',
      hazardLabel: 'HIGHLY FLAMMABLE · VOLATILE',
      netContentLabel: '1000 mL · Technical Grade',
      containerNameId: 'Jerigen Pelarut Volatil Aseton',
    },
    interaction: {
      actionType: 'evaporate_vapor',
      buttonLabelId: 'Uji Penguapan',
      equation: 'CH₃COCH₃(l) → CH₃COCH₃(g)↑  (Tb = 56,1°C)',
      observationIdleId:
        'Genangan aseton jernih tanpa ikatan hidrogen antar-molekul sehingga gaya tarik antar-molekulnya lemah.',
      observationActiveId:
        'Aseton menguap sangat cepat pada suhu ruang, menyerap panas laten dan menimbulkan sensasi dingin di permukaan.',
      observationCompleteId:
        'Hampir seluruh genangan menguap dalam sekejap menjadi uap organik volatil yang mudah terbakar jika terkena percikan api.',
    },
  },

  // =========================================================================
  // 2. ACIDS & BASES (7 Compounds)
  // =========================================================================
  {
    id: 'hcl',
    formula: 'HCl',
    nameEn: 'Hydrochloric Acid',
    nameId: 'Asam Klorida',
    category: 'acid_base',
    physicalState: 'liquid',
    molarMassGmol: 36.46,
    compoundType: 'Strong Monoprotic Acid',
    meltingPointC: -114.2,
    boilingPointC: -85.05,
    waterSolubility: '720 g/L (20°C)',
    elements: [1, 17],
    description:
      'Strong mineral acid that ionizes completely in water into H₃O⁺ and Cl⁻; naturally secreted in human gastric juice.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#CBD5E1',
      capColor: '#DC2626',
      labelAccent: '#EF4444',
      sampleColor: '#F1F5F9',
      hazardLabel: 'CORROSIVE · STRONG ACID',
      netContentLabel: '500 mL · 37% fuming',
      containerNameId: 'Botol Reagen Kaca Asam Kuat',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 0.8,
      pHStripHex: '#DC2626',
      fizzing: true,
      equation: 'HCl(aq) + H₂O(l) → H₃O⁺(aq) + Cl⁻(aq)  (pH < 1)',
      observationIdleId:
        'Larutan asam klorida pekat dalam botol reagen bertutup merah tahan korosi.',
      observationActiveId:
        'Kertas indikator pH universal langsung berubah merah pekat saat menyentuh larutan kaya proton H⁺ ini.',
      observationCompleteId:
        'Terukur pH ≈ 0,8—mengonfirmasi HCl terionisasi 100% sebagai asam kuat monoprotik yang sangat korosif.',
    },
  },
  {
    id: 'h2so4',
    formula: 'H₂SO₄',
    nameEn: 'Sulfuric Acid',
    nameId: 'Asam Sulfat',
    category: 'acid_base',
    physicalState: 'liquid',
    molarMassGmol: 98.079,
    compoundType: 'Strong Diprotic Mineral Acid',
    meltingPointC: 10.31,
    boilingPointC: 337.0,
    waterSolubility: 'Miscible (Exothermic)',
    elements: [1, 8, 16],
    description:
      'Dense, oily industrial acid used in fertilizers, mineral processing, and lead-acid storage batteries.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#92400E',
      capColor: '#EAB308',
      labelAccent: '#F59E0B',
      sampleColor: '#FEF3C7',
      hazardLabel: 'DANGER · CORROSIVE & EXOTHERMIC',
      netContentLabel: '500 mL · 98% Conc.',
      containerNameId: 'Botol Reagen Kaca Berat H₂SO₄',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 0.3,
      pHStripHex: '#B91C1C',
      fizzing: true,
      equation: 'H₂SO₄(aq) → 2 H⁺(aq) + SO₄²⁻(aq)  (Eksotermik)',
      observationIdleId:
        'Cairan kental asam sulfat pekat dengan sifat higroskopis dan daya dehidrasi kuat.',
      observationActiveId:
        'Strip pH langsung berubah merah tua ekstrem disertai gelembung panas mikro saat menyentuh asam diprotik kuat.',
      observationCompleteId:
        'pH < 1 terkonfirmasi; pengenceran H₂SO₄ melepaskan kalor besar sehingga aturan keselamatan wajib: tuang asam ke air, bukan sebaliknya.',
    },
  },
  {
    id: 'hno3',
    formula: 'HNO₃',
    nameEn: 'Nitric Acid',
    nameId: 'Asam Nitrat',
    category: 'acid_base',
    physicalState: 'liquid',
    molarMassGmol: 63.012,
    compoundType: 'Strong Oxidizing Mineral Acid',
    meltingPointC: -42.0,
    boilingPointC: 83.0,
    waterSolubility: 'Miscible',
    elements: [1, 7, 8],
    description:
      'Strong oxidizing acid capable of dissolving copper and silver; key precursor for ammonium nitrate fertilizers.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#78350F',
      capColor: '#EF4444',
      labelAccent: '#F97316',
      sampleColor: '#FEF08A',
      hazardLabel: 'OXIDIZER · CORROSIVE ACID',
      netContentLabel: '500 mL · 68% Azeotrope',
      containerNameId: 'Botol Amber Reagen Asam Nitrat',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 1.0,
      pHStripHex: '#DC2626',
      fizzing: true,
      equation: 'HNO₃(aq) → H⁺(aq) + NO₃⁻(aq)  (Asam Oksidator)',
      observationIdleId:
        'Asam nitrat pekat berwarna kekuningan tipis karena penguraian fotokimia menghasilkan sedikit gas NO₂.',
      observationActiveId:
        'Ujung strip pH berubah merah cerah disertai lepasan uap oksidator tipis di permukaan sampel.',
      observationCompleteId:
        'pH ≈ 1,0 terkonfirmasi; selain asam kuat, ion nitrat (NO₃⁻) menjadikannya oksidator kuat yang mampu melarutkan tembaga.',
    },
  },
  {
    id: 'naoh',
    formula: 'NaOH',
    nameEn: 'Sodium Hydroxide',
    nameId: 'Natrium Hidroksida (Soda Api)',
    category: 'acid_base',
    physicalState: 'solid',
    molarMassGmol: 39.997,
    compoundType: 'Strong Alkali Base',
    meltingPointC: 323.0,
    boilingPointC: 1388.0,
    waterSolubility: '1110 g/L (20°C)',
    elements: [1, 8, 11],
    description:
      'Deliquescent caustic strong base used in soap saponification, paper pulping, and drain cleaning.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#E2E8F0',
      capColor: '#7C3AED',
      labelAccent: '#A855F7',
      sampleColor: '#F8FAFC',
      solutionColor: '#DDD6FE',
      hazardLabel: 'CAUSTIC · STRONG BASE',
      netContentLabel: '500 g · Pellets',
      containerNameId: 'Tabung HDPE Pelet Soda Api',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 13.8,
      pHStripHex: '#6D28D9',
      fizzing: false,
      equation: 'NaOH(s) → Na⁺(aq) + OH⁻(aq)  (pH ≈ 13,8)',
      observationIdleId:
        'Pelet putih NaOH yang higroskopis (mudah menyerap uap air dari udara menjadi licin).',
      observationActiveId:
        'Indikator pH basah menyentuh pelet NaOH; ion OH⁻ berkonsentrasi tinggi mengubah kertas menjadi ungu-biru tua.',
      observationCompleteId:
        'pH ≈ 13,8 menandakan basa kuat kaustik yang terdisosiasi sempurna dan bereaksi saponifikasi dengan lemak.',
    },
  },
  {
    id: 'koh',
    formula: 'KOH',
    nameEn: 'Potassium Hydroxide',
    nameId: 'Kalium Hidroksida',
    category: 'acid_base',
    physicalState: 'solid',
    molarMassGmol: 56.106,
    compoundType: 'Strong Alkali Base',
    meltingPointC: 360.0,
    boilingPointC: 1327.0,
    waterSolubility: '1210 g/L (25°C)',
    elements: [1, 8, 19],
    description:
      'Highly soluble strong alkali base used as the electrolyte in alkaline batteries and for manufacturing liquid soaps.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#E2E8F0',
      capColor: '#6366F1',
      labelAccent: '#818CF8',
      sampleColor: '#F8FAFC',
      solutionColor: '#E0E7FF',
      hazardLabel: 'CAUSTIC · ALKALINE BASE',
      netContentLabel: '500 g · Flakes',
      containerNameId: 'Tabung HDPE Serpihan KOH',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 13.9,
      pHStripHex: '#4F46E5',
      fizzing: false,
      equation: 'KOH(s) → K⁺(aq) + OH⁻(aq)  (pH ≈ 13,9)',
      observationIdleId:
        'Serpihan kristal putih KOH yang sangat larut dalam air dan digunakan dalam baterai alkalin.',
      observationActiveId:
        'Strip pH universal langsung bergeser ke warna ungu-nila pekat akibat konsentrasi tinggi ion hidroksida (OH⁻).',
      observationCompleteId:
        'pH ≈ 13,9 terkonfirmasi; KOH merupakan basa kuat yang melepaskan kalor hidrasi tinggi saat dilarutkan.',
    },
  },
  {
    id: 'caoh2',
    formula: 'Ca(OH)₂',
    nameEn: 'Calcium Hydroxide (Slaked Lime)',
    nameId: 'Kalsium Hidroksida (Kapur Mati)',
    category: 'acid_base',
    physicalState: 'solid',
    molarMassGmol: 74.093,
    compoundType: 'Alkaline Earth Hydroxide',
    meltingPointC: 580.0,
    boilingPointC: null,
    waterSolubility: '1.73 g/L (20°C)',
    elements: [1, 8, 20],
    description:
      'Sparingly soluble white base forming limewater, classically used to detect CO₂ gas via white CaCO₃ precipitation.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#F1F5F9',
      capColor: '#0EA5E9',
      labelAccent: '#38BDF8',
      sampleColor: '#F8FAFC',
      solutionColor: '#E2E8F0',
      hazardLabel: 'IRRITANT · ALKALINE',
      netContentLabel: '500 g · Hydrated Lime',
      containerNameId: 'Tabung Serbuk Kapur Mati',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 12.4,
      pHStripHex: '#2563EB',
      fizzing: false,
      equation: 'Ca(OH)₂(aq) ⇌ Ca²⁺(aq) + 2 OH⁻(aq)  (pH ≈ 12,4)',
      observationIdleId:
        'Serbuk putih kalsium hidroksida yang membentuk air kapur jernih saat dijenuhkan dalam air.',
      observationActiveId:
        'Kertas indikator pH berubah biru terang, mengonfirmasi sifat basa kuat dari ion hidroksida yang terlarut.',
      observationCompleteId:
        'pH ≈ 12,4 terukur; air kapur Ca(OH)₂ akan segera keruh membentuk endapan CaCO₃ jika dialiri gas CO₂.',
    },
  },
  {
    id: 'h3po4',
    formula: 'H₃PO₄',
    nameEn: 'Phosphoric Acid',
    nameId: 'Asam Fosfat',
    category: 'acid_base',
    physicalState: 'liquid',
    molarMassGmol: 97.994,
    compoundType: 'Triprotic Mineral Acid',
    meltingPointC: 42.35,
    boilingPointC: 158.0,
    waterSolubility: 'Miscible',
    elements: [1, 8, 15],
    description:
      'Syrupy triprotic acid used in phosphate fertilizers, rust conversion, dental etchants, and cola acidification.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#E2E8F0',
      capColor: '#EA580C',
      labelAccent: '#FB923C',
      sampleColor: '#F1F5F9',
      hazardLabel: 'CORROSIVE · TRIPROTIC ACID',
      netContentLabel: '500 mL · 85% Syrupy',
      containerNameId: 'Botol Reagen Kaca Asam Fosfat',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 1.5,
      pHStripHex: '#EA580C',
      fizzing: true,
      equation: 'H₃PO₄(aq) ⇌ H⁺(aq) + H₂PO₄⁻(aq)  (3 Tahap Ionisasi)',
      observationIdleId:
        'Cairan kental bening asam fosfat 85% dengan ikatan hidrogen kuat antar-molekul.',
      observationActiveId:
        'Strip indikator pH berubah merah-jingga terang saat menyentuh asam triprotik berdaya korosi sedang ini.',
      observationCompleteId:
        'Terukur pH ≈ 1,5; H₃PO₄ melepaskan tiga proton secara bertahap dan mampu mengubah karat Fe₂O₃ menjadi lapisan fosfat.',
    },
  },

  // =========================================================================
  // 3. GASES (10 Compounds)
  // =========================================================================
  {
    id: 'co2',
    formula: 'CO₂',
    nameEn: 'Carbon Dioxide',
    nameId: 'Karbon Dioksida',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 44.01,
    compoundType: 'Linear Covalent Oxide Gas',
    meltingPointC: -56.6,
    boilingPointC: -78.5,
    waterSolubility: '1.45 g/L (25°C)',
    elements: [6, 8],
    description:
      'Dense, non-flammable linear gas essential for photosynthesis and widely used in fire extinguishers and carbonation.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#475569',
      capColor: '#CBD5E1',
      labelAccent: '#94A3B8',
      sampleColor: '#E2E8F0',
      hazardLabel: 'COMPRESSED GAS · NON-FLAMMABLE',
      netContentLabel: '50 bar · Liquefied CO₂',
      containerNameId: 'Tabung Baja Bertekanan CO₂',
    },
    interaction: {
      actionType: 'gas_property',
      buttonLabelId: 'Uji Sifat Gas',
      gasBehavior: 'dense_sink',
      equation: 'CO₂(g)  (ρ = 1,98 g/L > ρ udara · Memadamkan Api)',
      observationIdleId:
        'Tabung bertekanan CO₂ siap melepaskan kabut gas dingin melalui katup kuningan ke cawan uji.',
      observationActiveId:
        'Karena massa molarnya lebih besar dari udara (44 vs 29 g/mol), kabut CO₂ mengalir turun dan menyelimuti permukaan meja.',
      observationCompleteId:
        'Gas CO₂ tenggelam menggantikan oksigen di lapisan bawah—prinsip utama alat pemadam api ringan (APAR) jenis CO₂.',
    },
  },
  {
    id: 'o2',
    formula: 'O₂',
    nameEn: 'Oxygen',
    nameId: 'Oksigen',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 31.998,
    compoundType: 'Paramagnetic Diatomic Oxidizer',
    meltingPointC: -218.79,
    boilingPointC: -182.96,
    waterSolubility: '43 mg/L (20°C)',
    elements: [8],
    description:
      'Essential atmospheric oxidizer supporting cellular respiration and combustion; paramagnetic due to two unpaired π* electrons.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#0284C7',
      capColor: '#F8FAFC',
      labelAccent: '#38BDF8',
      sampleColor: '#BAE6FD',
      hazardLabel: 'OXIDIZER · MEDICAL / LAB O₂',
      netContentLabel: '150 bar · 99.5% O₂',
      containerNameId: 'Tabung Gas Oksigen Bertekanan',
    },
    interaction: {
      actionType: 'gas_property',
      buttonLabelId: 'Uji Sifat Gas',
      gasBehavior: 'oxidizer_flare',
      equation: 'C(bara) + O₂(g) → CO₂(g)  (Bara Menyala Terang)',
      observationIdleId:
        'Tabung oksigen bertekanan dengan aliran gas pengoksidasi menuju cawan uji bara api.',
      observationActiveId:
        'Aliran O₂ murni mempercepat oksidasi secara drastis sehingga bara uji langsung menyala putih-emas terang!',
      observationCompleteId:
        'Oksigen sendiri tidak terbakar, tetapi merupakan oksidator kuat yang menyokong dan memperhebat pembakaran.',
    },
  },
  {
    id: 'n2',
    formula: 'N₂',
    nameEn: 'Nitrogen',
    nameId: 'Nitrogen',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 28.014,
    compoundType: 'Inert Triple-Bonded Diatomic Gas',
    meltingPointC: -210.0,
    boilingPointC: -195.79,
    waterSolubility: '20 mg/L (20°C)',
    elements: [7],
    description:
      'Makes up 78% of Earth’s atmosphere; exceptionally unreactive due to its strong N≡N triple bond (945 kJ/mol).',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#1E293B',
      capColor: '#38BDF8',
      labelAccent: '#60A5FA',
      sampleColor: '#CBD5E1',
      hazardLabel: 'INERT GAS · COMPRESSED',
      netContentLabel: '200 bar · Ultra-Pure N₂',
      containerNameId: 'Tabung Baja Nitrogen Inert',
    },
    interaction: {
      actionType: 'gas_property',
      buttonLabelId: 'Uji Sifat Gas',
      gasBehavior: 'inert_stream',
      equation: 'N≡N  (Energi Ikatan 945 kJ/mol · Atmosfer Inert)',
      observationIdleId:
        'Tabung gas nitrogen murni digunakan untuk menciptakan atmosfer bebas oksigen di laboratorium.',
      observationActiveId:
        'Aliran gas N₂ menyapu oksigen secara tenang tanpa bereaksi, menjaga sampel sensitif tetap terlindungi dari oksidasi.',
      observationCompleteId:
        'Ikatan rangkap tiga N≡N sangat stabil sehingga gas N₂ dipakai untuk pengemasan makanan, ban, dan sintesis bebas udara.',
    },
  },
  {
    id: 'ch4',
    formula: 'CH₄',
    nameEn: 'Methane',
    nameId: 'Metana (Gas Alam)',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 16.043,
    compoundType: 'Tetrahedral Alkane Fuel Gas',
    meltingPointC: -182.5,
    boilingPointC: -161.5,
    waterSolubility: '22.7 mg/L',
    elements: [1, 6],
    description:
      'Simplest hydrocarbon and primary component of natural gas with sp³ tetrahedral geometry and clean blue combustion.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#991B1B',
      capColor: '#F59E0B',
      labelAccent: '#EF4444',
      sampleColor: '#93C5FD',
      hazardLabel: 'EXTREMELY FLAMMABLE GAS',
      netContentLabel: '120 bar · Natural Gas',
      containerNameId: 'Tabung Baja Gas Metana',
    },
    interaction: {
      actionType: 'combustion_flame',
      buttonLabelId: 'Uji Pembakaran',
      equation: 'CH₄(g) + 2 O₂(g) → CO₂(g) + 2 H₂O(g) + 890 kJ',
      observationIdleId:
        'Tabung gas metana merah dengan katup pelepas mikro siap untuk uji pembakaran terkendali.',
      observationActiveId:
        'Pemantik menyalakan aliran CH₄: nyala biru terang muncul menandakan pembakaran sempurna berenergi tinggi.',
      observationCompleteId:
        'Pembakaran sempurna metana melepaskan 890 kJ/mol kalor dengan residu jelaga sangat rendah dibanding hidrokarbon rantai panjang.',
    },
  },
  {
    id: 'c3h8',
    formula: 'C₃H₈',
    nameEn: 'Propane (LPG)',
    nameId: 'Propana (Gas LPG)',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 44.097,
    compoundType: 'Liquefied Petroleum Alkane',
    meltingPointC: -187.7,
    boilingPointC: -42.1,
    waterSolubility: '62 mg/L (20°C)',
    elements: [1, 6],
    description:
      'Three-carbon alkane easily liquefied under moderate pressure; primary component of cooking LPG cylinders.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#B91C1C',
      capColor: '#FBBF24',
      labelAccent: '#F97316',
      sampleColor: '#FDBA74',
      hazardLabel: 'FLAMMABLE LPG · PRESSURIZED',
      netContentLabel: '8 bar · Liquefied C₃H₈',
      containerNameId: 'Tabung Baja Gas LPG Propana',
    },
    interaction: {
      actionType: 'combustion_flame',
      buttonLabelId: 'Uji Pembakaran',
      equation: 'C₃H₈(g) + 5 O₂(g) → 3 CO₂(g) + 4 H₂O(g) + 2220 kJ',
      observationIdleId:
        'Tabung propana bertekanan sedang menyimpan hidrokarbon cair yang segera menguap saat katup dibuka.',
      observationActiveId:
        'Gas propana menyala dengan inti biru panas dan ujung jingga cerah melepaskan energi pembakaran besar.',
      observationCompleteId:
        'Setiap mol propana menghasilkan 2.220 kJ energi panas, menjadikannya bahan bakar dapur dan pemanas laboratorium yang efisien.',
    },
  },
  {
    id: 'so2',
    formula: 'SO₂',
    nameEn: 'Sulfur Dioxide',
    nameId: 'Belerang Dioksida',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 64.066,
    compoundType: 'Bent Acidic Oxide Gas',
    meltingPointC: -72.0,
    boilingPointC: -10.0,
    waterSolubility: '94 g/L (25°C)',
    elements: [8, 16],
    description:
      'Pungent bent-geometry volcanic and industrial gas that dissolves in rainwater to form sulfurous acid (acid rain).',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#A16207',
      capColor: '#FDE047',
      labelAccent: '#EAB308',
      sampleColor: '#FEF08A',
      hazardLabel: 'TOXIC · ACIDIC OXIDE GAS',
      netContentLabel: '3.5 bar · Liquefied SO₂',
      containerNameId: 'Tabung Baja Gas SO₂',
    },
    interaction: {
      actionType: 'gas_property',
      buttonLabelId: 'Uji Sifat Gas',
      gasBehavior: 'tinted_plume',
      equation: 'SO₂(g) + H₂O(l) ⇌ H₂SO₃(aq)  (Hujan Asam)',
      observationIdleId:
        'Tabung gas belerang dioksida bertekanan rendah yang berbau tajam menyengat seperti korek api terbakar.',
      observationActiveId:
        'Kabut gas SO₂ kuning-pucat menyebar dan bereaksi cepat dengan kelembapan udara membentuk aerosol asam sulfit.',
      observationCompleteId:
        'SO₂ bersifat oksida asam kuat—emisi berlebih dari gunung api dan pembakaran batu bara memicu terjadinya hujan asam.',
    },
  },
  {
    id: 'no2',
    formula: 'NO₂',
    nameEn: 'Nitrogen Dioxide',
    nameId: 'Nitrogen Dioksida',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 46.006,
    compoundType: 'Paramagnetic Radical Oxide Gas',
    meltingPointC: -11.2,
    boilingPointC: 21.15,
    waterSolubility: 'Reacts (Forms HNO₃/HNO₂)',
    elements: [7, 8],
    description:
      'Reddish-brown paramagnetic free-radical gas in equilibrium with colorless N₂O₄; major contributor to photochemical smog.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#7C2D12',
      capColor: '#FB923C',
      labelAccent: '#EA580C',
      sampleColor: '#D97706',
      hazardLabel: 'TOXIC OXIDIZER · BROWN GAS',
      netContentLabel: '2 bar · NO₂ / N₂O₄',
      containerNameId: 'Tabung Baja Gas NO₂',
    },
    interaction: {
      actionType: 'gas_property',
      buttonLabelId: 'Uji Sifat Gas',
      gasBehavior: 'tinted_plume',
      equation: '2 NO₂(g, cokelat) ⇌ N₂O₄(g, tak berwarna)',
      observationIdleId:
        'Salah satu dari sedikit gas anorganik berwarna cokelat kemerahan pekat pada suhu ruang.',
      observationActiveId:
        'Gumpalan gas cokelat-jingga NO₂ menyebar dari nosel; warna cokelat berasal dari elektron tak berpasangan pada molekul radikalnya.',
      observationCompleteId:
        'NO₂ berada dalam kesetimbangan termal dengan dimer N₂O₄ dan bereaksi dengan air membentuk asam nitrat di atmosfer.',
    },
  },
  {
    id: 'o3',
    formula: 'O₃',
    nameEn: 'Ozone',
    nameId: 'Ozon',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 47.998,
    compoundType: 'Triatomic Resonance Oxidizer',
    meltingPointC: -192.2,
    boilingPointC: -111.9,
    waterSolubility: '1.05 g/L (0°C)',
    elements: [8],
    description:
      'Pale-blue triatomic oxygen allotrope shielding Earth from solar UV radiation in the stratosphere and sanitizing water.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#1E3A8A',
      capColor: '#38BDF8',
      labelAccent: '#60A5FA',
      sampleColor: '#60A5FA',
      hazardLabel: 'STRONG OXIDIZER · UV SHIELD',
      netContentLabel: 'Lab Ozonator Feed',
      containerNameId: 'Tabung Generator Ozon Lab',
    },
    interaction: {
      actionType: 'gas_property',
      buttonLabelId: 'Uji Sifat Gas',
      gasBehavior: 'tinted_plume',
      equation: '3 O₂(g) ⇌ 2 O₃(g)  (Menyerap Sinar UV-B/UV-C)',
      observationIdleId:
        'Alotrop oksigen triatomik (O₃) berwarna biru pucat dengan struktur resonansi bengkok 116,8°.',
      observationActiveId:
        'Awan gas biru pucat O₃ menyebar dengan daya oksidasi jauh lebih kuat daripada O₂ biasa.',
      observationCompleteId:
        'Ozon stratosfer menyerap radiasi ultraviolet berbahaya, sedangkan di fasilitas pengolahan air O₃ dipakai sebagai disinfektan tanpa residu klorin.',
    },
  },
  {
    id: 'he',
    formula: 'He',
    nameEn: 'Helium',
    nameId: 'Helium',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 4.003,
    compoundType: 'Monatomic Noble Gas',
    meltingPointC: -272.2,
    boilingPointC: -268.93,
    waterSolubility: '1.5 mg/L (20°C)',
    elements: [2],
    description:
      'Lightest noble gas with closed 1s² shell; completely chemically inert, non-flammable, and used for MRI cryogenics and balloons.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#4C1D95',
      capColor: '#C4B5FD',
      labelAccent: '#A78BFA',
      sampleColor: '#DDD6FE',
      hazardLabel: 'INERT NOBLE GAS · LIGHTER THAN AIR',
      netContentLabel: '180 bar · 99.999% He',
      containerNameId: 'Tabung Gas Mulia Helium',
    },
    interaction: {
      actionType: 'gas_property',
      buttonLabelId: 'Uji Sifat Gas',
      gasBehavior: 'buoyant_rise',
      equation: 'He(1s²)  (ρ = 0,178 g/L ≪ ρ udara · Mengapung Cepat)',
      observationIdleId:
        'Tabung gas mulia helium bertekanan tinggi; atom monoatomik dengan konfigurasi duplet sempurna.',
      observationActiveId:
        'Saat dilepaskan, aliran helium melesat cepat ke atas karena massa jenisnya hanya 1/7 dari udara ambien.',
      observationCompleteId:
        'Helium tidak mudah terbakar (berbeda dari H₂) dan memiliki titik didih terendah dari semua unsur (-268,9°C) untuk pendingin magnet MRI.',
    },
  },
  {
    id: 'co',
    formula: 'CO',
    nameEn: 'Carbon Monoxide',
    nameId: 'Karbon Monoksida',
    category: 'gas',
    physicalState: 'gas',
    molarMassGmol: 28.01,
    compoundType: 'Triple-Bonded Reducing Gas',
    meltingPointC: -205.02,
    boilingPointC: -191.5,
    waterSolubility: '27.6 mg/L (25°C)',
    elements: [6, 8],
    description:
      'Colorless, odorless flammable reducing gas produced by incomplete combustion; binds strongly to hemoglobin.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#7F1D1D',
      capColor: '#EAB308',
      labelAccent: '#F87171',
      sampleColor: '#93C5FD',
      hazardLabel: 'TOXIC · FLAMMABLE REDUCTANT',
      netContentLabel: '100 bar · Calibration CO',
      containerNameId: 'Tabung Gas Kalibrasi CO',
    },
    interaction: {
      actionType: 'combustion_flame',
      buttonLabelId: 'Uji Pembakaran',
      equation: '2 CO(g) + O₂(g) → 2 CO₂(g) + 566 kJ',
      observationIdleId:
        'Gas karbon monoksida hasil pembakaran tak sempurna yang masih dapat teroksidasi lanjut menjadi CO₂.',
      observationActiveId:
        'Aliran CO menyala dengan lidah api biru khas saat bereaksi cepat dengan oksigen membentuk karbon dioksida.',
      observationCompleteId:
        'CO merupakan reduktor industri penting dalam tanur tinggi peleburan besi (Fe₂O₃ + 3 CO → 2 Fe + 3 CO₂).',
    },
  },

  // =========================================================================
  // 4. INDUSTRIAL & MINERALS (12 Compounds)
  // =========================================================================
  {
    id: 'caco3',
    formula: 'CaCO₃',
    nameEn: 'Calcium Carbonate',
    nameId: 'Kalsium Karbonat (Batu Kapur)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 100.087,
    compoundType: 'Ionic Carbonate Mineral',
    meltingPointC: 825.0,
    boilingPointC: null,
    waterSolubility: '0.013 g/L (25°C)',
    elements: [6, 8, 20],
    description:
      'Primary mineral in limestone, marble, chalk, and seashells; fizzing briskly with acids to release CO₂.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#E2E8F0',
      capColor: '#64748B',
      labelAccent: '#CBD5E1',
      sampleColor: '#F1F5F9',
      hazardLabel: 'MINERAL · ACID-REACTIVE',
      netContentLabel: '500 g · Calcite Powder',
      containerNameId: 'Tabung Mineral Kalsium Karbonat',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 9.4,
      pHStripHex: '#0EA5E9',
      fizzing: true,
      equation: 'CaCO₃(s) + 2 H⁺(aq) → Ca²⁺(aq) + H₂O(l) + CO₂(g)↑',
      observationIdleId:
        'Serbuk kalsit CaCO₃ yang hampir tidak larut dalam air murni namun sangat reaktif terhadap tetesan asam.',
      observationActiveId:
        'Uji reaksi memicu buih gelembung gas CO₂ cepat dari permukaan mineral disertai sifat basa ringan pada indikator.',
      observationCompleteId:
        'Reaksi karbonat dengan asam melepaskan gas CO₂—metode klasik geologi untuk mengidentifikasi batu gamping dan marmer.',
    },
  },
  {
    id: 'sio2',
    formula: 'SiO₂',
    nameEn: 'Silicon Dioxide (Quartz)',
    nameId: 'Silikon Dioksida (Kuarsa/Silika)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 60.08,
    compoundType: 'Covalent Network Solid',
    meltingPointC: 1713.0,
    boilingPointC: 2950.0,
    waterSolubility: 'Insoluble',
    elements: [8, 14],
    description:
      'Three-dimensional tetrahedral covalent network crystal forming quartz sand, borosilicate glass, and silicon wafers.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#E7E5E4',
      capColor: '#D97706',
      labelAccent: '#F59E0B',
      sampleColor: '#FEF3C7',
      hazardLabel: 'CHEMICALLY INERT · NETWORK SOLID',
      netContentLabel: '500 g · Quartz Sand',
      containerNameId: 'Tabung Kristal Silika Kuarsa',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 7.0,
      pHStripHex: '#22C55E',
      fizzing: false,
      equation: 'SiO₂(s) + H₂O(l) → Tidak Bereaksi (Jaringan Kovalen Kuat)',
      observationIdleId:
        'Butiran kristal kuarsa SiO₂ yang memiliki titik leleh sangat tinggi (1713°C) akibat jaringan ikatan kovalen Si–O.',
      observationActiveId:
        'Strip pH tetap hijau netral (pH 7) dan kristal kuarsa sama sekali tidak terurai maupun larut.',
      observationCompleteId:
        'Kestabilan kimia SiO₂ membuatnya ideal sebagai bahan kaca laboratorium, serat optik, dan isolator semikonduktor.',
    },
  },
  {
    id: 'fe2o3',
    formula: 'Fe₂O₃',
    nameEn: 'Iron(III) Oxide (Hematite)',
    nameId: 'Besi(III) Oksida (Karat/Hematit)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 159.69,
    compoundType: 'Transition Metal Oxide',
    meltingPointC: 1565.0,
    boilingPointC: null,
    waterSolubility: 'Insoluble',
    elements: [8, 26],
    description:
      'Red-brown paramagnetic hematite mineral; primary iron ore for steelmaking and main oxide component of rust.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#7C2D12',
      capColor: '#1E293B',
      labelAccent: '#EA580C',
      sampleColor: '#B45309',
      hazardLabel: 'METAL OXIDE · PIGMENT',
      netContentLabel: '500 g · Red Hematite',
      containerNameId: 'Tabung Serbuk Oksida Besi',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 7.2,
      pHStripHex: '#22C55E',
      fizzing: false,
      equation: 'Fe₂O₃(s) + 6 HCl(aq) → 2 FeCl₃(aq) + 3 H₂O(l)',
      observationIdleId:
        'Serbuk merah bata besi(III) oksida yang tak larut air dan memberi warna merah pada karat serta permukaan Planet Mars.',
      observationActiveId:
        'Dalam air netral pH tetap ~7 tanpa pelarutan, namun oksida basa ini bereaksi lambat bila ditetesi asam kuat.',
      observationCompleteId:
        'Fe₂O₃ adalah bijih utama pembuatan baja melalui reduksi karbon monoksida dalam tanur tinggi.',
    },
  },
  {
    id: 'cuso4',
    formula: 'CuSO₄',
    nameEn: 'Copper(II) Sulfate',
    nameId: 'Tembaga(II) Sulfat (Terusi)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 159.609,
    compoundType: 'Transition Metal Sulfate Salt',
    meltingPointC: 110.0,
    boilingPointC: null,
    waterSolubility: '203 g/L (20°C)',
    elements: [8, 16, 29],
    description:
      'Forms iconic bright blue pentahydrate crystals; used in electroplating, fungicides, and Benedict reagent tests.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#1E3A8A',
      capColor: '#38BDF8',
      labelAccent: '#38BDF8',
      sampleColor: '#0284C7',
      solutionColor: '#0EA5E9',
      hazardLabel: 'HARMFUL · AQUATIC HAZARD',
      netContentLabel: '500 g · CuSO₄·5H₂O',
      containerNameId: 'Tabung Kristal Tembaga(II) Sulfat',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'CuSO₄(s) + 6 H₂O(l) → [Cu(H₂O)₆]²⁺(aq, biru) + SO₄²⁻(aq)',
      observationIdleId:
        'Kristal biru terang terusi siap dilarutkan untuk membentuk ion kompleks akuo-tembaga(II).',
      observationActiveId:
        'Air melarutkan kristal CuSO₄ dan langsung membentuk genangan larutan biru cerah yang indah.',
      observationCompleteId:
        'Warna biru mencolok berasal dari kompleks [Cu(H₂O)₆]²⁺ yang menyerap cahaya merah melalui transisi orbital d–d.',
    },
  },
  {
    id: 'agno3',
    formula: 'AgNO₃',
    nameEn: 'Silver Nitrate',
    nameId: 'Perak Nitrat',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 169.87,
    compoundType: 'Ionic Analytical Nitrate Salt',
    meltingPointC: 212.0,
    boilingPointC: 440.0,
    waterSolubility: '2560 g/L (25°C)',
    elements: [7, 8, 47],
    description:
      'Photosensitive analytical reagent used to precipitate halide ions (Cl⁻, Br⁻, I⁻) in qualitative inorganic analysis.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#334155',
      capColor: '#CBD5E1',
      labelAccent: '#94A3B8',
      sampleColor: '#E2E8F0',
      solutionColor: '#CBD5E1',
      hazardLabel: 'OXIDIZER · LIGHT-SENSITIVE',
      netContentLabel: '100 g · Analytical Grade',
      containerNameId: 'Tabung Gelap Reagen Perak Nitrat',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'AgNO₃(s) → Ag⁺(aq) + NO₃⁻(aq)  (Uji Ion Halida)',
      observationIdleId:
        'Kristal perak nitrat putih-perak yang sangat mudah larut dalam air dan peka terhadap cahaya.',
      observationActiveId:
        'Kristal AgNO₃ segera terdisosiasi sempurna dalam tetesan air membentuk larutan reagen ion Ag⁺ jernih.',
      observationCompleteId:
        'Larutan AgNO₃ dipakai mendeteksi klorida: begitu bertemu ion Cl⁻ akan segera terbentuk endapan putih AgCl.',
    },
  },
  {
    id: 'kmno4',
    formula: 'KMnO₄',
    nameEn: 'Potassium Permanganate',
    nameId: 'Kalium Permanganat (PK)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 158.034,
    compoundType: 'Strong Oxidizing Salt',
    meltingPointC: 240.0,
    boilingPointC: null,
    waterSolubility: '64 g/L (20°C)',
    elements: [8, 19, 25],
    description:
      'Deep purple metallic-sheen oxidizing agent used in redox titrations, antiseptic washes, and water treatment.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#3B0764',
      capColor: '#A855F7',
      labelAccent: '#C084FC',
      sampleColor: '#7E22CE',
      solutionColor: '#A855F7',
      hazardLabel: 'STRONG OXIDIZER · STAINING',
      netContentLabel: '250 g · Deep Purple Crystals',
      containerNameId: 'Tabung Reagen Kalium Permanganat',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'KMnO₄(s) → K⁺(aq) + MnO₄⁻(aq, ungu pekat)',
      observationIdleId:
        'Kristal ungu kehitaman berkilau logam KMnO₄ dengan bilangan oksidasi Mangan tertinggi (+7).',
      observationActiveId:
        'Begitu terkena tetesan air, sedikit kristal langsung mewarnai seluruh genangan menjadi ungu magenta pekat!',
      observationCompleteId:
        'Ion MnO₄⁻ menyerap cahaya hijau-kuning melalui transfer muatan O→Mn sehingga warna ungunya tetap kuat walau sangat encer.',
    },
  },
  {
    id: 'al2o3',
    formula: 'Al₂O₃',
    nameEn: 'Aluminum Oxide (Corundum)',
    nameId: 'Aluminium Oksida (Alumina)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 101.961,
    compoundType: 'Amphoteric Ceramic Oxide',
    meltingPointC: 2072.0,
    boilingPointC: 2977.0,
    waterSolubility: 'Insoluble',
    elements: [8, 13],
    description:
      'Ultra-hard ceramic mineral (Mohs 9, basis of ruby and sapphire) and primary intermediate refined from bauxite ore.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#CBD5E1',
      capColor: '#475569',
      labelAccent: '#94A3B8',
      sampleColor: '#F8FAFC',
      hazardLabel: 'CERAMIC · AMPHOTERIC',
      netContentLabel: '500 g · α-Alumina',
      containerNameId: 'Tabung Serbuk Keramik Alumina',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 7.0,
      pHStripHex: '#22C55E',
      fizzing: false,
      equation: 'Al₂O₃(s) — Amfoter (Bereaksi dengan Asam & Basa Kuat)',
      observationIdleId:
        'Serbuk keramik putih Al₂O₃ berstruktur korundum yang sangat keras dan tahan suhu ekstrem hingga 2072°C.',
      observationActiveId:
        'Dalam kondisi air netral indikator tetap hijau (pH 7), menunjukkan ketidaklarutan lapisan pelindung alumina.',
      observationCompleteId:
        'Lapisan tipis Al₂O₃ di permukaan logam aluminium melindunginya dari korosi udara, sementara pada suhu tinggi dipakai sebagai keramik tahan api.',
    },
  },
  {
    id: 'tio2',
    formula: 'TiO₂',
    nameEn: 'Titanium Dioxide',
    nameId: 'Titanium Dioksida',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 79.866,
    compoundType: 'Photocatalytic Oxide Pigment',
    meltingPointC: 1843.0,
    boilingPointC: 2972.0,
    waterSolubility: 'Insoluble',
    elements: [8, 22],
    description:
      'Brightest white pigment with ultra-high refractive index; widely used in paints, UV sunscreens, and photocatalysis.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#F8FAFC',
      capColor: '#0284C7',
      labelAccent: '#38BDF8',
      sampleColor: '#FFFFFF',
      hazardLabel: 'UV BLOCKER · PIGMENT',
      netContentLabel: '500 g · Rutile Grade',
      containerNameId: 'Tabung Pigmen Titanium Dioksida',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 7.0,
      pHStripHex: '#22C55E',
      fizzing: false,
      equation: 'TiO₂(s) + hν(UV) → e⁻ + h⁺  (Fotokatalis Stabil)',
      observationIdleId:
        'Serbuk putih cemerlang TiO₂ dengan indeks bias sangat tinggi (2,7) sehingga mampu memantulkan hampir seluruh cahaya tampak.',
      observationActiveId:
        'Strip pH menunjukkan sifat kimia netral dan sangat stabil, tidak larut dalam air maupun pelarut biasa.',
      observationCompleteId:
        'TiO₂ aman dan stabil sehingga digunakan sebagai tabir surya fisik penyerap UV serta pigmen cat putih paling terang di dunia.',
    },
  },
  {
    id: 'caso4',
    formula: 'CaSO₄',
    nameEn: 'Calcium Sulfate (Gypsum)',
    nameId: 'Kalsium Sulfat (Gipsum)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 136.14,
    compoundType: 'Ionic Sulfate Mineral',
    meltingPointC: 1460.0,
    boilingPointC: null,
    waterSolubility: '2.1 g/L (20°C)',
    elements: [8, 16, 20],
    description:
      'Hydrate-forming mineral used for Plaster of Paris medical casts, architectural drywall, and blackboard chalk.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#E2E8F0',
      capColor: '#0D9488',
      labelAccent: '#2DD4BF',
      sampleColor: '#F1F5F9',
      solutionColor: '#E2E8F0',
      hazardLabel: 'MINERAL · HYDRATING SOLID',
      netContentLabel: '500 g · Gypsum Powder',
      containerNameId: 'Tabung Serbuk Gipsum CaSO₄',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 7.1,
      pHStripHex: '#22C55E',
      fizzing: false,
      equation: 'CaSO₄·½H₂O(s) + 1½ H₂O(l) → CaSO₄·2H₂O(s, mengeras)',
      observationIdleId:
        'Serbuk gipsum putih yang hanya sedikit larut dalam air namun mengikat molekul air membentuk kristal keras.',
      observationActiveId:
        'Indikator menunjukkan pH netral (~7,1) saat serbuk mengalami hidrasi menjadi pasta gipsum.',
      observationCompleteId:
        'Reaksi hidrasi CaSO₄ menjadi gipsum dihidrat dimanfaatkan secara luas untuk gips ortopedi dan papan plafon bangunan.',
    },
  },
  {
    id: 'mgso4',
    formula: 'MgSO₄',
    nameEn: 'Magnesium Sulfate (Epsom Salt)',
    nameId: 'Magnesium Sulfat (Garam Inggris)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 120.366,
    compoundType: 'Soluble Sulfate Salt',
    meltingPointC: 1124.0,
    boilingPointC: null,
    waterSolubility: '351 g/L (20°C)',
    elements: [8, 12, 16],
    description:
      'Soluble magnesium salt widely used in agriculture to correct magnesium-deficient soils, lab drying agents, and soothing bath salts.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#ECFDF5',
      capColor: '#10B981',
      labelAccent: '#34D399',
      sampleColor: '#F8FAFC',
      solutionColor: '#CCFBF1',
      hazardLabel: 'DESICCANT · SOLUBLE SALT',
      netContentLabel: '500 g · Epsom Crystals',
      containerNameId: 'Tabung Kristal Garam Inggris',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'MgSO₄(s) → Mg²⁺(aq) + SO₄²⁻(aq)',
      observationIdleId:
        'Kristal putih garam Inggris (MgSO₄) yang sangat higroskopis dan mudah larut dalam air.',
      observationActiveId:
        'Tetesan air langsung menghidrasi ion Mg²⁺ dan SO₄²⁻ sehingga butiran kristal menyusut cepat menjadi larutan bening.',
      observationCompleteId:
        'Bentuk anhidrat MgSO₄ sering dipakai ahli kimia organik untuk mengeringkan sisa air dari pelarut sebelum destilasi.',
    },
  },
  {
    id: 'na2co3',
    formula: 'Na₂CO₃',
    nameEn: 'Sodium Carbonate (Soda Ash)',
    nameId: 'Natrium Karbonat (Soda Cuci)',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 105.988,
    compoundType: 'Alkaline Carbonate Salt',
    meltingPointC: 851.0,
    boilingPointC: null,
    waterSolubility: '215 g/L (20°C)',
    elements: [6, 8, 11],
    description:
      'Key industrial alkali used in glass manufacturing, water softening (precipitating Ca²⁺/Mg²⁺), and detergent formulation.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#F1F5F9',
      capColor: '#2563EB',
      labelAccent: '#3B82F6',
      sampleColor: '#F8FAFC',
      solutionColor: '#DBEAFE',
      hazardLabel: 'IRRITANT · WATER SOFTENER',
      netContentLabel: '500 g · Soda Ash',
      containerNameId: 'Tabung Serbuk Soda Cuci',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'Na₂CO₃(s) → 2 Na⁺(aq) + CO₃²⁻(aq)  (pH ≈ 11,5)',
      observationIdleId:
        'Serbuk putih soda abu Na₂CO₃ yang mengalami hidrolisis parsial menjadi larutan basa kuat di dalam air.',
      observationActiveId:
        'Air melarutkan kristal Na₂CO₃ dengan cepat melepaskan ion karbonat yang mampu mengendapkan ion kesadahan Ca²⁺.',
      observationCompleteId:
        'Larutan soda cuci bersifat basa (pH ~11,5), menjadikannya bahan utama pelunak air sadah dan pelebur kaca.',
    },
  },
  {
    id: 'nh4no3',
    formula: 'NH₄NO₃',
    nameEn: 'Ammonium Nitrate',
    nameId: 'Amonium Nitrat',
    category: 'industrial',
    physicalState: 'solid',
    molarMassGmol: 80.043,
    compoundType: 'Endothermic Nitrate Fertilizer Salt',
    meltingPointC: 169.6,
    boilingPointC: 210.0,
    waterSolubility: '1900 g/L (20°C)',
    elements: [1, 7, 8],
    description:
      'High-nitrogen agricultural fertilizer salt whose dissolution in water is strongly endothermic (basis of instant cold packs).',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#E2E8F0',
      capColor: '#F97316',
      labelAccent: '#FB923C',
      sampleColor: '#F8FAFC',
      solutionColor: '#BAE6FD',
      hazardLabel: 'OXIDIZER · ENDOTHERMIC',
      netContentLabel: '500 g · Prilled Solid',
      containerNameId: 'Tabung Pelet Amonium Nitrat',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'NH₄NO₃(s) + kalor → NH₄⁺(aq) + NO₃⁻(aq)  (ΔH = +25,7 kJ/mol)',
      observationIdleId:
        'Butiran putih amonium nitrat yang memiliki pelarutan endotermik kuat saat dicampur dengan air.',
      observationActiveId:
        'Kristal larut sangat cepat sambil menyerap energi panas dari air sehingga suhu larutan turun drastis (terasa dingin).',
      observationCompleteId:
        'Sifat endotermik (+25,7 kJ/mol) inilah yang membuat NH₄NO₃ dimanfaatkan dalam kantong kompres dingin instan (cold pack).',
    },
  },

  // =========================================================================
  // 5. ORGANIC & BIOCHEM (11 Compounds)
  // =========================================================================
  {
    id: 'c6h12o6',
    formula: 'C₆H₁₂O₆',
    nameEn: 'Glucose',
    nameId: 'Glukosa',
    category: 'organic',
    physicalState: 'solid',
    molarMassGmol: 180.156,
    compoundType: 'Monosaccharide Biomolecule',
    meltingPointC: 146.0,
    boilingPointC: null,
    waterSolubility: '909 g/L (25°C)',
    elements: [1, 6, 8],
    description:
      'Primary cellular energy carbohydrate oxidized during aerobic respiration and synthesized in plant photosynthesis.',
    packaging: {
      containerType: 'jar_shaker',
      containerColor: '#F8FAFC',
      capColor: '#10B981',
      labelAccent: '#34D399',
      sampleColor: '#FFFFFF',
      solutionColor: '#E0F2FE',
      hazardLabel: 'BIOCHEM · D-GLUCOSE',
      netContentLabel: '500 g · Monohydrate',
      containerNameId: 'Stoples Kaca D-Glukosa',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'C₆H₁₂O₆(s) → C₆H₁₂O₆(aq)  (Sumber ATP Sel)',
      observationIdleId:
        'Serbuk kristal glukosa murni dengan lima gugus hidroksil (-OH) yang sangat ramah air (hidrofilik).',
      observationActiveId:
        'Air segera membentuk ikatan hidrogen dengan molekul glukosa, melarutkan kristal menjadi larutan infus jernih.',
      observationCompleteId:
        'Kelarutan tinggi (909 g/L) memungkinkan glukosa diangkut dengan efisien melalui plasma darah ke seluruh sel tubuh.',
    },
  },
  {
    id: 'c8h10n4o2',
    formula: 'C₈H₁₀N₄O₂',
    nameEn: 'Caffeine',
    nameId: 'Kafeina',
    category: 'organic',
    physicalState: 'solid',
    molarMassGmol: 194.19,
    compoundType: 'Purine Alkaloid Biomolecule',
    meltingPointC: 235.0,
    boilingPointC: null,
    waterSolubility: '21.6 g/L (25°C)',
    elements: [1, 6, 7, 8],
    description:
      'Central nervous system stimulant alkaloid naturally occurring in coffee beans, tea leaves, and cacao pods.',
    packaging: {
      containerType: 'jar_shaker',
      containerColor: '#FEF3C7',
      capColor: '#78350F',
      labelAccent: '#D97706',
      sampleColor: '#F8FAFC',
      solutionColor: '#FEF3C7',
      hazardLabel: 'ALKALOID · STIMULANT',
      netContentLabel: '100 g · Anhydrous',
      containerNameId: 'Botol Kaca Kristal Kafeina',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'C₈H₁₀N₄O₂(s) ⇌ C₈H₁₀N₄O₂(aq)  (Ekstraksi Seduhan)',
      observationIdleId:
        'Kristal jarum putih kafeina murni yang berasa pahit dan bertindak sebagai antagonis reseptor adenosin.',
      observationActiveId:
        'Tetesan air melarutkan kristal kafeina perlahan; kelarutannya meningkat tajam hingga 660 g/L dalam air mendidih.',
      observationCompleteId:
        'Kenaikan kelarutan pada suhu tinggi inilah yang membuat penyeduhan kopi dan teh panas mengekstrak kafeina dengan cepat.',
    },
  },
  {
    id: 'c9h8o4',
    formula: 'C₉H₈O₄',
    nameEn: 'Aspirin (Acetylsalicylic Acid)',
    nameId: 'Aspirin (Asam Asetilsalisilat)',
    category: 'organic',
    physicalState: 'solid',
    molarMassGmol: 180.159,
    compoundType: 'Aromatic Ester Analgesic',
    meltingPointC: 135.0,
    boilingPointC: 140.0,
    waterSolubility: '3.0 g/L (20°C)',
    elements: [1, 6, 8],
    description:
      'Classic non-steroidal anti-inflammatory drug (NSAID) synthesized via esterification of salicylic acid.',
    packaging: {
      containerType: 'jar_shaker',
      containerColor: '#F1F5F9',
      capColor: '#0284C7',
      labelAccent: '#38BDF8',
      sampleColor: '#FFFFFF',
      solutionColor: '#E0F2FE',
      hazardLabel: 'PHARMACEUTICAL · WEAK ACID',
      netContentLabel: '100 g · USP Grade',
      containerNameId: 'Botol Farmasi Kristal Aspirin',
    },
    interaction: {
      actionType: 'ph_reaction',
      buttonLabelId: 'Uji pH / Reaksi',
      pHValue: 3.5,
      pHStripHex: '#F59E0B',
      fizzing: false,
      equation: 'C₉H₈O₄(aq) ⇌ C₉H₇O₄⁻(aq) + H⁺(aq)  (pKa ≈ 3,5)',
      observationIdleId:
        'Kristal putih asam asetilsalisilat dengan gugus karboksilat dan ester aromatik.',
      observationActiveId:
        'Uji strip pH pada sampel lembap bergeser ke warna kuning-jingga (pH ~3,5), menandakan sifat asam organik lemah.',
      observationCompleteId:
        'Gugus asam karboksilat memberi aspirin sifat asam lemah; di dalam lambung bentuk tak terionisasinya lebih mudah terserap.',
    },
  },
  {
    id: 'c6h8o7',
    formula: 'C₆H₈O₇',
    nameEn: 'Citric Acid',
    nameId: 'Asam Sitrat',
    category: 'organic',
    physicalState: 'solid',
    molarMassGmol: 192.124,
    compoundType: 'Triprotic Organic Acid',
    meltingPointC: 156.0,
    boilingPointC: 310.0,
    waterSolubility: '592 g/L (20°C)',
    elements: [1, 6, 8],
    description:
      'Natural tricarboxylic acid abundant in citrus fruits and central intermediate in the cellular Krebs (citric acid) cycle.',
    packaging: {
      containerType: 'jar_shaker',
      containerColor: '#FEFCE8',
      capColor: '#EAB308',
      labelAccent: '#FACC15',
      sampleColor: '#FEF9C3',
      solutionColor: '#FEF08A',
      hazardLabel: 'ORGANIC ACID · FOOD GRADE',
      netContentLabel: '500 g · Anhydrous',
      containerNameId: 'Stoples Kristal Asam Sitrat',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'C₆H₈O₇(s) → H⁺(aq) + C₆H₇O₇⁻(aq)  (pH ≈ 2,2)',
      observationIdleId:
        'Kristal bening asam sitrat yang berperan penting dalam siklus Krebs metabolisme energi sel.',
      observationActiveId:
        'Tetesan air dengan cepat melarutkan kristal asam sitrat membentuk larutan asam segar ber-pH ~2,2.',
      observationCompleteId:
        'Asam sitrat memiliki tiga gugus -COOH sehingga efektif sebagai pengawet alami, pengkelat ion logam, dan pembersih kerak kapur.',
    },
  },
  {
    id: 'c6h6',
    formula: 'C₆H₆',
    nameEn: 'Benzene',
    nameId: 'Benzena',
    category: 'organic',
    physicalState: 'liquid',
    molarMassGmol: 78.114,
    compoundType: 'Aromatic Cyclic Hydrocarbon',
    meltingPointC: 5.53,
    boilingPointC: 80.1,
    waterSolubility: '1.79 g/L (25°C)',
    elements: [1, 6],
    description:
      'Archetypal planar 6-carbon aromatic ring stabilized by delocalized π electrons (Hückel 4n+2 rule).',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#78350F',
      capColor: '#DC2626',
      labelAccent: '#EF4444',
      sampleColor: '#E2E8F0',
      hazardLabel: 'FLAMMABLE · CARCINOGEN',
      netContentLabel: '500 mL · Aromatic Solvent',
      containerNameId: 'Botol Reagen Amber Benzena',
    },
    interaction: {
      actionType: 'evaporate_vapor',
      buttonLabelId: 'Uji Penguapan',
      equation: 'C₆H₆(l) → C₆H₆(g)↑  (Cincin Aromatik Nonpolar)',
      observationIdleId:
        'Cairan nonpolar jernih dengan stabilitas resonansi cincin π terdelokalisasi.',
      observationActiveId:
        'Karena hanya memiliki gaya dispersi London yang lemah antar-molekul, benzena menguap cepat membentuk uap aromatik.',
      observationCompleteId:
        'Uap benzena bersifat toksik dan mudah terbakar sehingga seluruh penanganannya di laboratorium wajib menggunakan lemari asam.',
    },
  },
  {
    id: 'ch3oh',
    formula: 'CH₃OH',
    nameEn: 'Methanol',
    nameId: 'Metanol (Alkohol Kayu)',
    category: 'organic',
    physicalState: 'liquid',
    molarMassGmol: 32.042,
    compoundType: 'Volatile Primary Alcohol',
    meltingPointC: -97.6,
    boilingPointC: 64.7,
    waterSolubility: 'Miscible',
    elements: [1, 6, 8],
    description:
      'Simplest aliphatic alcohol used as a racing fuel, chemical feedstock for formaldehyde, and laboratory HPLC solvent.',
    packaging: {
      containerType: 'jerrycan',
      containerColor: '#E2E8F0',
      capColor: '#B91C1C',
      labelAccent: '#EF4444',
      sampleColor: '#DBEAFE',
      hazardLabel: 'FLAMMABLE · TOXIC',
      netContentLabel: '1000 mL · HPLC Grade',
      containerNameId: 'Jerigen HDPE Metanol Lab',
    },
    interaction: {
      actionType: 'evaporate_vapor',
      buttonLabelId: 'Uji Penguapan',
      equation: 'CH₃OH(l) → CH₃OH(g)↑  (Tb = 64,7°C)',
      observationIdleId:
        'Pelarut metanol jernih bertitik didih lebih rendah dari etanol (64,7°C vs 78,4°C).',
      observationActiveId:
        'Awan uap metanol naik pesat dari genangan cair sambil menyusutkan volume cairan dengan cepat.',
      observationCompleteId:
        'Metanol menguap cepat dan sangat beracun bila terhirup atau tertelan karena dimetabolisme menjadi asam format.',
    },
  },
  {
    id: 'c3h8o3',
    formula: 'C₃H₈O₃',
    nameEn: 'Glycerol (Glycerin)',
    nameId: 'Gliserol (Gliserin)',
    category: 'organic',
    physicalState: 'liquid',
    molarMassGmol: 92.094,
    compoundType: 'Trihydric Polyol Humectant',
    meltingPointC: 17.8,
    boilingPointC: 290.0,
    waterSolubility: 'Miscible',
    elements: [1, 6, 8],
    description:
      'Viscous, sweet-tasting triol forming the backbone of biological triglycerides; prized in cosmetics and pharmaceuticals.',
    packaging: {
      containerType: 'reagent_bottle',
      containerColor: '#E0F2FE',
      capColor: '#14B8A6',
      labelAccent: '#2DD4BF',
      sampleColor: '#BAE6FD',
      hazardLabel: 'VISCOUS · HUMECTANT',
      netContentLabel: '500 mL · 99.5% USP',
      containerNameId: 'Botol Reagen Kaca Gliserol',
    },
    interaction: {
      actionType: 'evaporate_vapor',
      buttonLabelId: 'Uji Penguapan',
      equation: 'C₃H₈O₃(l)  (3 Gugus –OH · Tb = 290°C · Sangat Kental)',
      observationIdleId:
        'Genangan gliserol kental berkilau karena tiga gugus -OH membentuk jaringan ikatan hidrogen rapat.',
      observationActiveId:
        'Hanya sedikit uap tipis yang terlepas; genangan gliserol hampir tidak menyusut karena titik didihnya sangat tinggi (290°C).',
      observationCompleteId:
        'Penguapan sangat lambat dan sifat higroskopisnya membuat gliserol unggul sebagai pelembap kulit dan pelarut obat.',
    },
  },
  {
    id: 'conh22',
    formula: 'CO(NH₂)₂',
    nameEn: 'Urea (Carbamide)',
    nameId: 'Urea (Karbamida)',
    category: 'organic',
    physicalState: 'solid',
    molarMassGmol: 60.056,
    compoundType: 'Nitrogenous Amide Biomolecule',
    meltingPointC: 133.0,
    boilingPointC: null,
    waterSolubility: '1079 g/L (20°C)',
    elements: [1, 6, 7, 8],
    description:
      'First organic compound synthesized from inorganic precursors (Wöhler 1828); world’s highest-nitrogen solid fertilizer.',
    packaging: {
      containerType: 'powder_tub',
      containerColor: '#F1F5F9',
      capColor: '#16A34A',
      labelAccent: '#22C55E',
      sampleColor: '#FFFFFF',
      solutionColor: '#DCFCE7',
      hazardLabel: '46% NITROGEN · FERTILIZER',
      netContentLabel: '500 g · Prills',
      containerNameId: 'Tabung Butiran Pupuk Urea',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'CO(NH₂)₂(s) → CO(NH₂)₂(aq)  (Kelarutan 1079 g/L)',
      observationIdleId:
        'Butiran prill putih urea dengan kandungan nitrogen 46%—senyawa organik pertama yang disintesis secara buatan (Wöhler, 1828).',
      observationActiveId:
        'Tetesan air melarutkan butiran urea dengan cepat dan sedikit menyerap panas (endotermik ringan).',
      observationCompleteId:
        'Kelarutan sangat tinggi memudahkan akar tanaman menyerap nitrogen secara efektif setelah hidrolisis oleh enzim urease tanah.',
    },
  },
  {
    id: 'c2h4',
    formula: 'C₂H₄',
    nameEn: 'Ethylene (Ethene)',
    nameId: 'Etilena (Etena)',
    category: 'organic',
    physicalState: 'gas',
    molarMassGmol: 28.054,
    compoundType: 'Planar Alkene Monomer Gas',
    meltingPointC: -169.2,
    boilingPointC: -103.7,
    waterSolubility: '131 mg/L (25°C)',
    elements: [1, 6],
    description:
      'Simplest alkene with a planar C=C double bond; acts as a natural fruit-ripening plant hormone and polyethylene monomer.',
    packaging: {
      containerType: 'gas_cylinder',
      containerColor: '#15803D',
      capColor: '#FDE047',
      labelAccent: '#4ADE80',
      sampleColor: '#BBF7D0',
      hazardLabel: 'FLAMMABLE ALKENE · MONOMER',
      netContentLabel: '60 bar · Polymer Grade',
      containerNameId: 'Tabung Gas Etilena (Etena)',
    },
    interaction: {
      actionType: 'combustion_flame',
      buttonLabelId: 'Uji Pembakaran',
      equation: 'C₂H₄(g) + 3 O₂(g) → 2 CO₂(g) + 2 H₂O(g) + 1411 kJ',
      observationIdleId:
        'Gas tak jenuh C=C yang berfungsi alami sebagai hormon pematangan buah sekaligus bahan baku plastik polietilena.',
      observationActiveId:
        'Etilena terbakar dengan lidah api jingga-kuning bercahaya terang karena rasio karbon terhadap hidrogennya lebih tinggi dari metana.',
      observationCompleteId:
        'Ikatan rangkap C=C membuat etilena jauh lebih reaktif dibanding alkana, mudah menjalani polimerisasi adisi.',
    },
  },
  {
    id: 'c8h18',
    formula: 'C₈H₁₈',
    nameEn: 'Octane',
    nameId: 'Oktana (Komponen Bensin)',
    category: 'organic',
    physicalState: 'liquid',
    molarMassGmol: 114.232,
    compoundType: 'Aliphatic Hydrocarbon Fuel',
    meltingPointC: -56.8,
    boilingPointC: 125.6,
    waterSolubility: 'Insoluble (0.66 mg/L)',
    elements: [1, 6],
    description:
      'Eight-carbon liquid alkane benchmark for gasoline anti-knock performance (octane rating) in internal combustion engines.',
    packaging: {
      containerType: 'jerrycan',
      containerColor: '#B91C1C',
      capColor: '#FACC15',
      labelAccent: '#F59E0B',
      sampleColor: '#FDE68A',
      hazardLabel: 'FLAMMABLE LIQUID · FUEL',
      netContentLabel: '1000 mL · n-Octane',
      containerNameId: 'Jerigen Bahan Bakar Oktana',
    },
    interaction: {
      actionType: 'combustion_flame',
      buttonLabelId: 'Uji Pembakaran',
      equation: '2 C₈H₁₈(l) + 25 O₂(g) → 16 CO₂(g) + 18 H₂O(g)',
      observationIdleId:
        'Jerigen bahan bakar oktana dengan genangan hidrokarbon nonpolar yang tak bercampur dengan air.',
      observationActiveId:
        'Uap oktana langsung menyala menghasilkan semburan api kuning-jingga berenergi tinggi (5.470 kJ/mol).',
      observationCompleteId:
        'Kepadatan energi kimia tinggi pada ikatan C–H dan C–C menjadikan oktana dan isooktana standar utama bahan bakar mesin bensin.',
    },
  },
  {
    id: 'c6h8o6',
    formula: 'C₆H₈O₆',
    nameEn: 'Vitamin C (Ascorbic Acid)',
    nameId: 'Vitamin C (Asam Askorbat)',
    category: 'organic',
    physicalState: 'solid',
    molarMassGmol: 176.124,
    compoundType: 'Water-Soluble Antioxidant Vitamin',
    meltingPointC: 190.0,
    boilingPointC: null,
    waterSolubility: '330 g/L (20°C)',
    elements: [1, 6, 8],
    description:
      'Essential water-soluble antioxidant micronutrient required for collagen biosynthesis, immunity, and neutralizing free radicals.',
    packaging: {
      containerType: 'jar_shaker',
      containerColor: '#FFF7ED',
      capColor: '#F97316',
      labelAccent: '#FB923C',
      sampleColor: '#FEF3C7',
      solutionColor: '#FDE68A',
      hazardLabel: 'ANTIOXIDANT · VITAMIN C',
      netContentLabel: '250 g · L-Ascorbic Acid',
      containerNameId: 'Botol Kaca Kristal Vitamin C',
    },
    interaction: {
      actionType: 'dissolve_water',
      buttonLabelId: 'Beri Air (Larutkan)',
      equation: 'C₆H₈O₆(s) → C₆H₈O₆(aq)  (Vitamin Larut Air · pH ≈ 2,5)',
      observationIdleId:
        'Kristal putih-krem asam askorbat (Vitamin C) yang kaya gugus hidroksil dan berperan sebagai reduktor biologis.',
      observationActiveId:
        'Tetesan air cepat melarutkan kristal Vitamin C membentuk larutan kuning pucat jernih yang asam ringan.',
      observationCompleteId:
        'Karena larut air (330 g/L), kelebihan Vitamin C tidak menumpuk di jaringan lemak tubuh dan bertindak sebagai antioksidan pelindung sel.',
    },
  },
];
