export type DiagnosticTestId = 'flame' | 'ph' | 'solubility' | 'spectrum' | 'acid';
export type DetectiveDifficulty = 'normal' | 'hard';
export type SamplePhysicalForm = 'crystal' | 'powder' | 'liquid';

export interface FlameTestProfile {
  hasDistinctColor: boolean;
  colorNameId: string;
  flameOuterHex: string;
  flameInnerHex: string;
  cationLabel: string;
  observationId: string;
}

export interface PhTestProfile {
  value: number; // 0..14
  classificationId: 'Asam Kuat' | 'Asam Lemah' | 'Netral' | 'Basa Lemah' | 'Basa Kuat';
  indicatorHex: string;
  observationId: string;
}

export interface SolubilityTestProfile {
  soluble: 'soluble' | 'slightly_soluble' | 'insoluble';
  labelId: string;
  solutionHex: string;
  solutionOpacity: number;
  precipitateHex?: string;
  observationId: string;
}

export interface SpectrumPhysicalProfile {
  stateLabelId: string;
  appearanceId: string;
  odorId: string;
  emissionLinesNm: Array<{ nm: number; hex: string; label: string }>;
  observationId: string;
}

export interface AcidReactionProfile {
  producesGas: boolean;
  gasFormula?: string;
  reactionTypeId: 'effervescence' | 'neutralization' | 'oxygen_bubbles' | 'none';
  observationId: string;
}

export interface MysterySubstance {
  id: string;
  formulaPlain: string;
  formulaDisplay: string;
  nameId: string;
  nameEn: string;
  categoryId: string;
  aliases: string[];
  form: SamplePhysicalForm;
  vialContentHex: string;
  vialContentOpacity: number;
  flame: FlameTestProfile;
  ph: PhTestProfile;
  solubility: SolubilityTestProfile;
  spectrum: SpectrumPhysicalProfile;
  acid: AcidReactionProfile;
  forensicSummaryId: string;
}

export const MYSTERY_SUBSTANCES: MysterySubstance[] = [
  {
    id: 'nacl',
    formulaPlain: 'NaCl',
    formulaDisplay: 'NaCl',
    nameId: 'Natrium Klorida (Garam Dapur)',
    nameEn: 'Sodium Chloride',
    categoryId: 'Garam Halida',
    aliases: ['nacl', 'natrium klorida', 'garam dapur', 'sodium chloride'],
    form: 'crystal',
    vialContentHex: '#F1F5F9',
    vialContentOpacity: 0.94,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Kuning Emas Terang',
      flameOuterHex: '#FACC15',
      flameInnerHex: '#FEF08A',
      cationLabel: 'Na⁺',
      observationId: 'Nyala berubah kuning emas terang yang intens — ciri khas kation Natrium (Na⁺) pada garis D 589 nm.',
    },
    ph: {
      value: 7.0,
      classificationId: 'Netral',
      indicatorHex: '#22C55E',
      observationId: 'Indikator universal berwarna hijau netral (pH 7,0), menandakan garam dari asam kuat & basa kuat.',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut Sempurna (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.25,
      observationId: 'Kristal kubik putih larut sempurna dalam air menghasilkan larutan tak berwarna dan jernih.',
    },
    spectrum: {
      stateLabelId: 'Padatan Kristal Kubik',
      appearanceId: 'Kristal kubik putih bening',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 589, hex: '#FACC15', label: 'Na-D1 589 nm' },
        { nm: 590, hex: '#FDE047', label: 'Na-D2 590 nm' },
      ],
      observationId: 'Kristal putih tak berbau dengan garis emisi doublet kuning kuat pada 589 nm.',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak ada gelembung gas saat ditetesi asam encer — bukan senyawa karbonat.',
    },
    forensicSummaryId:
      'Nyala kuning emas (589 nm) memastikan ion Na⁺, pH netral 7,0, kelarutan jernih, dan ketiadaan gas CO₂ dengan asam membedakannya dari NaOH maupun NaHCO₃.',
  },
  {
    id: 'cuso4',
    formulaPlain: 'CuSO4',
    formulaDisplay: 'CuSO₄',
    nameId: 'Tembaga(II) Sulfat',
    nameEn: 'Copper(II) Sulfate',
    categoryId: 'Garam Transisi',
    aliases: ['cuso4', 'cuso4.5h2o', 'tembaga sulfat', 'tembaga(ii) sulfat', 'copper sulfate'],
    form: 'crystal',
    vialContentHex: '#0284C7',
    vialContentOpacity: 0.92,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Biru-Hijau Zamrud',
      flameOuterHex: '#10B981',
      flameInnerHex: '#38BDF8',
      cationLabel: 'Cu²⁺',
      observationId: 'Nyala berpendar biru-hijau terang, tanda kuat keberadaan ion Tembaga(II) (Cu²⁺).',
    },
    ph: {
      value: 4.2,
      classificationId: 'Asam Lemah',
      indicatorHex: '#F97316',
      observationId: 'Larutan sedikit asam (pH 4,2) akibat hidrolisis ion Cu²⁺ di dalam air.',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut (Larutan Biru Langit)',
      solutionHex: '#0EA5E9',
      solutionOpacity: 0.68,
      observationId: 'Kristal biru larut sempurna membentuk larutan biru langit khas kompleks [Cu(H₂O)₆]²⁺.',
    },
    spectrum: {
      stateLabelId: 'Padatan Kristal Biru',
      appearanceId: 'Kristal biru cerah (pentahidrat)',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 510, hex: '#10B981', label: 'Cu 510 nm' },
        { nm: 522, hex: '#34D399', label: 'Cu 522 nm' },
        { nm: 578, hex: '#A3E635', label: 'Cu 578 nm' },
      ],
      observationId: 'Kristal biru tak berbau dengan garis emisi hijau-biru khas Tembaga di 510–522 nm.',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak menghasilkan gelembung gas saat ditetesi cuka/HCl encer.',
    },
    forensicSummaryId:
      'Kristal biru yang larut menjadi biru langit (bukan hijau zamrud seperti CuCl₂) disertai nyala biru-hijau Cu²⁺ dan pH asam lemah 4,2 mengidentifikasi CuSO₄.',
  },
  {
    id: 'licl',
    formulaPlain: 'LiCl',
    formulaDisplay: 'LiCl',
    nameId: 'Litium Klorida',
    nameEn: 'Lithium Chloride',
    categoryId: 'Garam Halida',
    aliases: ['licl', 'litium klorida', 'lithium chloride'],
    form: 'crystal',
    vialContentHex: '#E2E8F0',
    vialContentOpacity: 0.94,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Merah Krimson Pekat',
      flameOuterHex: '#E11D48',
      flameInnerHex: '#FB7185',
      cationLabel: 'Li⁺',
      observationId: 'Nyala berubah merah krimson tajam (671 nm) — penanda klasik ion Litium (Li⁺).',
    },
    ph: {
      value: 7.0,
      classificationId: 'Netral',
      indicatorHex: '#22C55E',
      observationId: 'Indikator menunjukkan hijau netral (pH 7,0).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Sangat Larut (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.24,
      observationId: 'Kristal putih higroskopis langsung larut sempurna membentuk larutan bening.',
    },
    spectrum: {
      stateLabelId: 'Padatan Kristal Putih',
      appearanceId: 'Butiran kristal putih higroskopis',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 671, hex: '#E11D48', label: 'Li 671 nm' },
        { nm: 610, hex: '#FB7185', label: 'Li 610 nm' },
      ],
      observationId: 'Kristal putih tak berbau dengan garis emisi merah tua dominan pada 671 nm.',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak ada buih atau gas CO₂ saat bereaksi dengan asam encer.',
    },
    forensicSummaryId:
      'Nyala merah krimson khas pada 671 nm menunjuk langsung ke Li⁺, sementara pH netral 7,0 dan kelarutan jernih memastikannya sebagai garam LiCl.',
  },
  {
    id: 'kmno4',
    formulaPlain: 'KMnO4',
    formulaDisplay: 'KMnO₄',
    nameId: 'Kalium Permanganat',
    nameEn: 'Potassium Permanganate',
    categoryId: 'Oksidator Kuat',
    aliases: ['kmno4', 'kalium permanganat', 'potassium permanganate', 'pk'],
    form: 'crystal',
    vialContentHex: '#581C87',
    vialContentOpacity: 0.96,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Ungu Muda (Lilac)',
      flameOuterHex: '#C084FC',
      flameInnerHex: '#E9D5FF',
      cationLabel: 'K⁺',
      observationId: 'Nyala berwarna ungu lilac lembut — ciri khas ion Kalium (K⁺).',
    },
    ph: {
      value: 7.2,
      classificationId: 'Netral',
      indicatorHex: '#22C55E',
      observationId: 'Larutan bersifat netral (pH ~7,2), meski warna ungu ion MnO₄⁻ sangat pekat.',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut (Ungu Magenta Pekat)',
      solutionHex: '#9333EA',
      solutionOpacity: 0.85,
      observationId: 'Sedikit kristal langsung mewarnai seluruh air menjadi ungu magenta sangat pekat.',
    },
    spectrum: {
      stateLabelId: 'Padatan Kristal Ungu Gelap',
      appearanceId: 'Jarum kristal ungu kehitaman berkilau',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 404, hex: '#A855F7', label: 'K 404 nm' },
        { nm: 766, hex: '#C084FC', label: 'K 766 nm' },
      ],
      observationId: 'Kristal jarum ungu tua metalik dengan garis emisi Kalium (404 nm).',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak menghasilkan gas CO₂ dengan cuka encer; tetap berupa larutan oksidator ungu.',
    },
    forensicSummaryId:
      'Kristal ungu gelap yang melarut menjadi ungu magenta sangat pekat (ion MnO₄⁻) ditambah nyala ungu lilac K⁺ adalah identitas tak tertukar dari KMnO₄.',
  },
  {
    id: 'hcl',
    formulaPlain: 'HCl',
    formulaDisplay: 'HCl',
    nameId: 'Asam Klorida',
    nameEn: 'Hydrochloric Acid',
    categoryId: 'Asam Kuat',
    aliases: ['hcl', 'asam klorida', 'hydrochloric acid'],
    form: 'liquid',
    vialContentHex: '#E0F2FE',
    vialContentOpacity: 0.34,
    flame: {
      hasDistinctColor: false,
      colorNameId: 'Tidak Ada Warna Nyala Khas',
      flameOuterHex: '#38BDF8',
      flameInnerHex: '#93C5FD',
      cationLabel: 'H⁺',
      observationId: 'Tidak ada warna nyala logam khas — api Bunsen tetap biru pucat.',
    },
    ph: {
      value: 1.0,
      classificationId: 'Asam Kuat',
      indicatorHex: '#EF4444',
      observationId: 'Indikator langsung berubah merah tua menyala (pH 1,0 — Asam Kuat!).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Bercampur Sempurna (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.22,
      observationId: 'Cairan tak berwarna bercampur sempurna dengan air (eksoterm ringan).',
    },
    spectrum: {
      stateLabelId: 'Cairan Bening Berasap Tipis',
      appearanceId: 'Cairan tak berwarna jernih',
      odorId: 'Menyengat tajam (uap asam klorida)',
      emissionLinesNm: [],
      observationId: 'Cairan bening berbau sangat menyengat tanpa garis emisi logam khas.',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Sudah berupa asam kuat — tidak bereaksi menghasilkan gas dengan cuka/HCl.',
    },
    forensicSummaryId:
      'Cairan bening dengan pH ekstrem 1,0 (merah tua), bau menyengat tajam, dan tanpa warna nyala logam mengonfirmasi Asam Klorida (HCl).',
  },
  {
    id: 'naoh',
    formulaPlain: 'NaOH',
    formulaDisplay: 'NaOH',
    nameId: 'Natrium Hidroksida (Soda Api)',
    nameEn: 'Sodium Hydroxide',
    categoryId: 'Basa Kuat',
    aliases: ['naoh', 'natrium hidroksida', 'soda api', 'sodium hydroxide'],
    form: 'powder',
    vialContentHex: '#F8FAFC',
    vialContentOpacity: 0.96,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Kuning Emas Terang',
      flameOuterHex: '#FACC15',
      flameInnerHex: '#FEF08A',
      cationLabel: 'Na⁺',
      observationId: 'Nyala kuning emas sangat kuat — membuktikan keberadaan kation Natrium (Na⁺).',
    },
    ph: {
      value: 13.5,
      classificationId: 'Basa Kuat',
      indicatorHex: '#7C3AED',
      observationId: 'Indikator berubah ungu pekat (pH 13,5 — Basa Kuat!).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut Eksoterm (Jernih & Licin)',
      solutionHex: '#F1F5F9',
      solutionOpacity: 0.28,
      observationId: 'Pelet/serbuk putih larut cepat dalam air sambil melepaskan panas, membentuk larutan licin.',
    },
    spectrum: {
      stateLabelId: 'Padatan Pelet/Serbuk Putih',
      appearanceId: 'Pelet putih higroskopis',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 589, hex: '#FACC15', label: 'Na 589 nm' },
      ],
      observationId: 'Padatan putih dengan garis emisi Natrium kuat di 589 nm.',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'neutralization',
      observationId: 'Netralisasi eksoterm terasa hangat tanpa pembentukan gelembung gas CO₂.',
    },
    forensicSummaryId:
      'Kombinasi nyala kuning emas (Na⁺) dengan pH basa sangat kuat 13,5 (ungu pekat) dan netralisasi tanpa gas CO₂ membedakan NaOH dari NaCl dan NaHCO₃.',
  },
  {
    id: 'caco3',
    formulaPlain: 'CaCO3',
    formulaDisplay: 'CaCO₃',
    nameId: 'Kalsium Karbonat (Batu Kapur)',
    nameEn: 'Calcium Carbonate',
    categoryId: 'Karbonat',
    aliases: ['caco3', 'kalsium karbonat', 'kapur', 'batu kapur', 'calcium carbonate'],
    form: 'powder',
    vialContentHex: '#F5F5F4',
    vialContentOpacity: 0.98,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Merah Bata (Jingga-Merah)',
      flameOuterHex: '#EA580C',
      flameInnerHex: '#FB923C',
      cationLabel: 'Ca²⁺',
      observationId: 'Nyala berubah merah bata / jingga-merah — ciri khas ion Kalsium (Ca²⁺).',
    },
    ph: {
      value: 8.8,
      classificationId: 'Basa Lemah',
      indicatorHex: '#0EA5E9',
      observationId: 'Suspensi berair menunjukkan biru muda (pH ~8,8, basa sangat lemah).',
    },
    solubility: {
      soluble: 'insoluble',
      labelId: 'Tidak Larut (Endapan Putih)',
      solutionHex: '#CBD5E1',
      solutionOpacity: 0.45,
      precipitateHex: '#F8FAFC',
      observationId: 'Serbuk putih tidak larut dalam air — mengendap di dasar gelas kimia membentuk suspensi keruh.',
    },
    spectrum: {
      stateLabelId: 'Serbuk Halus Putih Kapur',
      appearanceId: 'Serbuk putih seperti kapur',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 423, hex: '#6366F1', label: 'Ca 423 nm' },
        { nm: 616, hex: '#F97316', label: 'Ca 616 nm' },
      ],
      observationId: 'Serbuk putih kapur tak berbau dengan emisi merah-jingga Kalsium (616 nm).',
    },
    acid: {
      producesGas: true,
      gasFormula: 'CO₂',
      reactionTypeId: 'effervescence',
      observationId: 'MENDESIS HEBAT! Terbentuk banyak gelembung gas CO₂ dan padatan kapur larut dalam asam.',
    },
    forensicSummaryId:
      'Tidak larut dalam air, mendesis hebat mengeluarkan gas CO₂ dengan asam (ion CO₃²⁻), dan menyala merah bata (Ca²⁺) secara pasti menunjuk pada CaCO₃.',
  },
  {
    id: 'c2h5oh',
    formulaPlain: 'C2H5OH',
    formulaDisplay: 'C₂H₅OH',
    nameId: 'Etanol (Alkohol)',
    nameEn: 'Ethanol',
    categoryId: 'Organik (Alkohol)',
    aliases: ['c2h5oh', 'ch3ch2oh', 'etanol', 'ethanol', 'alkohol'],
    form: 'liquid',
    vialContentHex: '#F0F9FF',
    vialContentOpacity: 0.3,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Biru Bersih (Mudah Terbakar)',
      flameOuterHex: '#2563EB',
      flameInnerHex: '#93C5FD',
      cationLabel: 'Organik',
      observationId: 'Cairan mudah menyala dengan nyala biru bersih lembut tanpa warna logam.',
    },
    ph: {
      value: 7.0,
      classificationId: 'Netral',
      indicatorHex: '#22C55E',
      observationId: 'Indikator tetap hijau netral (pH 7,0).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Bercampur Sempurna (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.2,
      observationId: 'Larut sempurna dalam air pada segala perbandingan karena ikatan hidrogen gugus –OH.',
    },
    spectrum: {
      stateLabelId: 'Cairan Bening Volatil',
      appearanceId: 'Cairan jernih mudah menguap',
      odorId: 'Aroma khas alkohol antiseptik',
      emissionLinesNm: [],
      observationId: 'Cairan volatil beraroma khas alkohol antiseptik, tanpa garis emisi logam.',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak ada gelembung gas maupun perubahan warna saat dicampur asam encer.',
    },
    forensicSummaryId:
      'Cairan jernih volatil dengan pH netral 7,0, bau khas alkohol antiseptik, dan terbakar dengan nyala biru bersih adalah ciri khas Etanol (C₂H₅OH).',
  },
  {
    id: 'nahco3',
    formulaPlain: 'NaHCO3',
    formulaDisplay: 'NaHCO₃',
    nameId: 'Natrium Bikarbonat (Soda Kue)',
    nameEn: 'Sodium Bicarbonate',
    categoryId: 'Bikarbonat',
    aliases: ['nahco3', 'natrium bikarbonat', 'soda kue', 'baking soda', 'sodium bicarbonate'],
    form: 'powder',
    vialContentHex: '#F8FAFC',
    vialContentOpacity: 0.96,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Kuning Emas Terang',
      flameOuterHex: '#FACC15',
      flameInnerHex: '#FEF08A',
      cationLabel: 'Na⁺',
      observationId: 'Nyala kuning emas terang membuktikan adanya kation Natrium (Na⁺).',
    },
    ph: {
      value: 8.3,
      classificationId: 'Basa Lemah',
      indicatorHex: '#14B8A6',
      observationId: 'Indikator berubah hijau-kebiruan (pH 8,3 — Basa Lemah).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut dalam Air (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.28,
      observationId: 'Serbuk putih halus larut dalam air membentuk larutan jernih.',
    },
    spectrum: {
      stateLabelId: 'Serbuk Kristal Halus Putih',
      appearanceId: 'Serbuk putih halus',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 589, hex: '#FACC15', label: 'Na 589 nm' },
      ],
      observationId: 'Serbuk putih tak berbau dengan garis emisi Natrium 589 nm.',
    },
    acid: {
      producesGas: true,
      gasFormula: 'CO₂',
      reactionTypeId: 'effervescence',
      observationId: 'BERBUIH SANGAT KUAT! Reaksi langsung menghasilkan semburan gelembung gas CO₂.',
    },
    forensicSummaryId:
      'Nyala kuning (Na⁺), sifat basa lemah pH 8,3, larut dalam air, serta reaksi berbuih hebat menghasilkan CO₂ dengan cuka/HCl mengidentifikasi NaHCO₃.',
  },
  {
    id: 'fecl3',
    formulaPlain: 'FeCl3',
    formulaDisplay: 'FeCl₃',
    nameId: 'Besi(III) Klorida',
    nameEn: 'Iron(III) Chloride',
    categoryId: 'Garam Transisi',
    aliases: ['fecl3', 'besi klorida', 'besi(iii) klorida', 'iron chloride', 'ferric chloride'],
    form: 'crystal',
    vialContentHex: '#B45309',
    vialContentOpacity: 0.95,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Percikan Emas-Kuning Halus',
      flameOuterHex: '#D97706',
      flameInnerHex: '#FCD34D',
      cationLabel: 'Fe³⁺',
      observationId: 'Muncul percikan kilau emas-kuning lembut khas ion Besi (Fe³⁺).',
    },
    ph: {
      value: 2.2,
      classificationId: 'Asam Kuat',
      indicatorHex: '#F97316',
      observationId: 'Larutan sangat asam (pH 2,2) karena hidrolisis kuat ion Fe³⁺.',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut (Larutan Kuning-Cokelat)',
      solutionHex: '#D97706',
      solutionOpacity: 0.72,
      observationId: 'Padatan cokelat-kuning larut cepat membentuk larutan kuning kecokelatan (seperti teh pekat).',
    },
    spectrum: {
      stateLabelId: 'Kristal Kuning-Cokelat',
      appearanceId: 'Kristal kuning kecokelatan higroskopis',
      odorId: 'Sedikit tajam (mirip HCl tipis)',
      emissionLinesNm: [
        { nm: 438, hex: '#60A5FA', label: 'Fe 438 nm' },
        { nm: 527, hex: '#4ADE80', label: 'Fe 527 nm' },
      ],
      observationId: 'Kristal kuning-cokelat berbau asam tipis dengan garis emisi Besi (438 & 527 nm).',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak ada gelembung gas CO₂ saat ditambahkan asam encer.',
    },
    forensicSummaryId:
      'Kristal kuning-cokelat yang melarut membentuk larutan kecokelatan asam kuat (pH 2,2) dan percikan emas Fe³⁺ menunjuk pada Besi(III) Klorida (FeCl₃).',
  },
  {
    id: 'bacl2',
    formulaPlain: 'BaCl2',
    formulaDisplay: 'BaCl₂',
    nameId: 'Barium Klorida',
    nameEn: 'Barium Chloride',
    categoryId: 'Garam Halida',
    aliases: ['bacl2', 'barium klorida', 'barium chloride'],
    form: 'crystal',
    vialContentHex: '#F1F5F9',
    vialContentOpacity: 0.94,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Hijau Apel Pucat',
      flameOuterHex: '#84CC16',
      flameInnerHex: '#BEF264',
      cationLabel: 'Ba²⁺',
      observationId: 'Nyala berubah hijau apel kekuningan (524 nm) — ciri khas kation Barium (Ba²⁺).',
    },
    ph: {
      value: 6.9,
      classificationId: 'Netral',
      indicatorHex: '#22C55E',
      observationId: 'Larutan menunjukkan warna hijau netral (pH 6,9).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut Sempurna (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.24,
      observationId: 'Kristal putih larut baik dalam air membentuk larutan bening.',
    },
    spectrum: {
      stateLabelId: 'Padatan Kristal Putih',
      appearanceId: 'Kristal putih berkilau',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 524, hex: '#84CC16', label: 'Ba 524 nm' },
        { nm: 553, hex: '#A3E635', label: 'Ba 553 nm' },
      ],
      observationId: 'Kristal putih tak berbau dengan garis emisi hijau apel Barium pada 524 & 553 nm.',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak ada gelembung gas saat ditetesi asam encer.',
    },
    forensicSummaryId:
      'Kristal putih netral (pH 6,9) yang melarut jernih namun memancarkan nyala hijau apel khas (524 nm) adalah penanda kuat Barium Klorida (BaCl₂).',
  },
  {
    id: 'h2o2',
    formulaPlain: 'H2O2',
    formulaDisplay: 'H₂O₂',
    nameId: 'Hidrogen Peroksida',
    nameEn: 'Hydrogen Peroxide',
    categoryId: 'Peroksida / Oksidator',
    aliases: ['h2o2', 'hidrogen peroksida', 'hydrogen peroxide'],
    form: 'liquid',
    vialContentHex: '#E0F2FE',
    vialContentOpacity: 0.35,
    flame: {
      hasDistinctColor: false,
      colorNameId: 'Tidak Ada Warna Nyala Khas',
      flameOuterHex: '#38BDF8',
      flameInnerHex: '#BAE6FD',
      cationLabel: 'Non-logam',
      observationId: 'Tidak memberikan warna nyala khas; justru melepaskan uap oksigen halus saat dipanaskan.',
    },
    ph: {
      value: 5.5,
      classificationId: 'Asam Lemah',
      indicatorHex: '#A3E635',
      observationId: 'Indikator berwarna kuning-kehijauan (pH 5,5 — sangat sedikit asam).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Bercampur Sempurna (Gelembung O₂ Halus)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.25,
      observationId: 'Cairan bening bercampur sempurna dengan air dan perlahan memunculkan gelembung mikro O₂.',
    },
    spectrum: {
      stateLabelId: 'Cairan Bening Agak Kental',
      appearanceId: 'Cairan jernih tak berwarna',
      odorId: 'Sedikit tajam khas antiseptik ozon',
      emissionLinesNm: [],
      observationId: 'Cairan bening berbau tipis tajam antiseptik, tanpa garis emisi logam.',
    },
    acid: {
      producesGas: true,
      gasFormula: 'O₂',
      reactionTypeId: 'oxygen_bubbles',
      observationId: 'Muncul gelembung halus gas O₂ akibat dekomposisi perlahan 2H₂O₂ → 2H₂O + O₂ (bukan desis CO₂ keras).',
    },
    forensicSummaryId:
      'Cairan jernih sedikit asam (pH 5,5) tanpa warna nyala logam yang melepaskan gelembung mikro O₂ dan beraroma antiseptik ozon mengidentifikasi H₂O₂.',
  },
  {
    id: 'ch3cooh',
    formulaPlain: 'CH3COOH',
    formulaDisplay: 'CH₃COOH',
    nameId: 'Asam Asetat (Cuka)',
    nameEn: 'Acetic Acid',
    categoryId: 'Asam Lemah Organik',
    aliases: ['ch3cooh', 'c2h4o2', 'asam asetat', 'cuka', 'acetic acid'],
    form: 'liquid',
    vialContentHex: '#F8FAFC',
    vialContentOpacity: 0.32,
    flame: {
      hasDistinctColor: false,
      colorNameId: 'Tidak Ada Warna Nyala Khas',
      flameOuterHex: '#38BDF8',
      flameInnerHex: '#93C5FD',
      cationLabel: 'Organik',
      observationId: 'Tidak ada warna nyala logam khas pada kawat uji.',
    },
    ph: {
      value: 2.9,
      classificationId: 'Asam Lemah',
      indicatorHex: '#FB923C',
      observationId: 'Indikator berubah jingga-merah (pH 2,9 — Asam Lemah).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Bercampur Sempurna (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.22,
      observationId: 'Cairan jernih bercampur sempurna dengan air.',
    },
    spectrum: {
      stateLabelId: 'Cairan Bening',
      appearanceId: 'Cairan jernih tak berwarna',
      odorId: 'Aroma khas cuka asam menyengat',
      emissionLinesNm: [],
      observationId: 'Cairan bening dengan bau cuka yang sangat mudah dikenali, tanpa emisi logam.',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak bereaksi dengan asam karena sampel sendiri adalah asam asetat.',
    },
    forensicSummaryId:
      'Cairan jernih dengan pH asam lemah 2,9 (lebih tinggi dari HCl pH 1,0) dan aroma khas cuka yang kuat secara langsung menandakan Asam Asetat (CH₃COOH).',
  },
  {
    id: 'k2cr2o7',
    formulaPlain: 'K2Cr2O7',
    formulaDisplay: 'K₂Cr₂O₇',
    nameId: 'Kalium Dikromat',
    nameEn: 'Potassium Dichromate',
    categoryId: 'Oksidator Transisi',
    aliases: ['k2cr2o7', 'kalium dikromat', 'potassium dichromate'],
    form: 'crystal',
    vialContentHex: '#EA580C',
    vialContentOpacity: 0.96,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Ungu Muda (Lilac)',
      flameOuterHex: '#C084FC',
      flameInnerHex: '#E9D5FF',
      cationLabel: 'K⁺',
      observationId: 'Nyala berpendar ungu lilac pucat — menandakan adanya ion Kalium (K⁺).',
    },
    ph: {
      value: 4.0,
      classificationId: 'Asam Lemah',
      indicatorHex: '#F97316',
      observationId: 'Larutan bersifat asam lemah (pH 4,0).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut (Larutan Jingga Terang)',
      solutionHex: '#F97316',
      solutionOpacity: 0.78,
      observationId: 'Kristal jingga-merah larut membentuk larutan jingga terang khas ion dikromat Cr₂O₇²⁻.',
    },
    spectrum: {
      stateLabelId: 'Kristal Jingga-Merah Cerah',
      appearanceId: 'Kristal jingga-merah mencolok',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 404, hex: '#A855F7', label: 'K 404 nm' },
        { nm: 520, hex: '#22C55E', label: 'Cr 520 nm' },
      ],
      observationId: 'Kristal jingga cerah tak berbau dengan emisi Kalium (404 nm) & Kromium (520 nm).',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak menghasilkan gas; warna larutan tetap jingga terang dalam suasana asam.',
    },
    forensicSummaryId:
      'Kristal jingga-merah yang membentuk larutan jingga terang (Cr₂O₇²⁻) dan menghasilkan nyala ungu lilac K⁺ memastikan senyawa ini adalah K₂Cr₂O₇.',
  },
  {
    id: 'cucl2',
    formulaPlain: 'CuCl2',
    formulaDisplay: 'CuCl₂',
    nameId: 'Tembaga(II) Klorida',
    nameEn: 'Copper(II) Chloride',
    categoryId: 'Garam Transisi',
    aliases: ['cucl2', 'tembaga klorida', 'tembaga(ii) klorida', 'copper chloride'],
    form: 'crystal',
    vialContentHex: '#0D9488',
    vialContentOpacity: 0.94,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Biru-Hijau Intens (Turquoise)',
      flameOuterHex: '#06B6D4',
      flameInnerHex: '#10B981',
      cationLabel: 'Cu²⁺ (Halida)',
      observationId: 'Nyala biru-hijau turquoise sangat cemerlang (lebih biru dari CuSO₄ karena adanya Cl⁻).',
    },
    ph: {
      value: 3.8,
      classificationId: 'Asam Lemah',
      indicatorHex: '#F97316',
      observationId: 'Larutan bersifat asam lemah (pH 3,8).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut (Larutan Hijau-Toska)',
      solutionHex: '#14B8A6',
      solutionOpacity: 0.72,
      observationId: 'Kristal hijau kebiruan larut membentuk larutan hijau-toska khas kompleks kloro-tembaga.',
    },
    spectrum: {
      stateLabelId: 'Kristal Hijau Kebiruan',
      appearanceId: 'Kristal hijau-biru (dihidrat)',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 435, hex: '#38BDF8', label: 'CuCl 435 nm' },
        { nm: 510, hex: '#10B981', label: 'Cu 510 nm' },
      ],
      observationId: 'Kristal hijau-toska dengan pita emisi biru-hijau kuat (435 & 510 nm).',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak menghasilkan gelembung gas dengan asam encer.',
    },
    forensicSummaryId:
      'Kristal hijau-toska yang melarut hijau-kebiruan (berbeda dari biru murni CuSO₄) dan nyala turquoise sangat intens memastikan CuCl₂.',
  },
  {
    id: 'srcl2',
    formulaPlain: 'SrCl2',
    formulaDisplay: 'SrCl₂',
    nameId: 'Stronsium Klorida',
    nameEn: 'Strontium Chloride',
    categoryId: 'Garam Halida',
    aliases: ['srcl2', 'stronsium klorida', 'strontium chloride'],
    form: 'crystal',
    vialContentHex: '#F8FAFC',
    vialContentOpacity: 0.94,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Merah Menyala (Scarlet)',
      flameOuterHex: '#DC2626',
      flameInnerHex: '#FCA5A5',
      cationLabel: 'Sr²⁺',
      observationId: 'Nyala merah scarlet menyala (606 & 687 nm) — bahan klasik kembang api merah (Sr²⁺).',
    },
    ph: {
      value: 7.0,
      classificationId: 'Netral',
      indicatorHex: '#22C55E',
      observationId: 'Larutan netral berwarna hijau pada indikator universal (pH 7,0).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut Sempurna (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.24,
      observationId: 'Kristal putih larut cepat menghasilkan larutan jernih tak berwarna.',
    },
    spectrum: {
      stateLabelId: 'Kristal Jarum Putih',
      appearanceId: 'Kristal putih bersih',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 461, hex: '#3B82F6', label: 'Sr 461 nm' },
        { nm: 606, hex: '#EF4444', label: 'Sr 606 nm' },
        { nm: 687, hex: '#DC2626', label: 'Sr 687 nm' },
      ],
      observationId: 'Kristal putih dengan garis biru 461 nm + pita merah ganda 606 & 687 nm (membedakannya dari Li 671 nm).',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak ada gelembung gas saat ditetesi asam encer.',
    },
    forensicSummaryId:
      'Nyala merah scarlet terang bersama garis spektrum unik 461 nm (biru) dan 606/687 nm (merah) serta pH netral 7,0 mengidentifikasi Stronsium Klorida (SrCl₂).',
  },
  {
    id: 'kcl',
    formulaPlain: 'KCl',
    formulaDisplay: 'KCl',
    nameId: 'Kalium Klorida',
    nameEn: 'Potassium Chloride',
    categoryId: 'Garam Halida',
    aliases: ['kcl', 'kalium klorida', 'potassium chloride'],
    form: 'crystal',
    vialContentHex: '#F1F5F9',
    vialContentOpacity: 0.94,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Ungu Muda (Lilac)',
      flameOuterHex: '#C084FC',
      flameInnerHex: '#F3E8FF',
      cationLabel: 'K⁺',
      observationId: 'Nyala ungu lilac khas kation Kalium (K⁺).',
    },
    ph: {
      value: 7.0,
      classificationId: 'Netral',
      indicatorHex: '#22C55E',
      observationId: 'Indikator menunjukkan hijau netral (pH 7,0).',
    },
    solubility: {
      soluble: 'soluble',
      labelId: 'Larut Sempurna (Jernih)',
      solutionHex: '#E0F2FE',
      solutionOpacity: 0.24,
      observationId: 'Kristal putih larut sempurna menjadi larutan jernih (berbeda dari KMnO₄ ungu atau K₂Cr₂O₇ jingga).',
    },
    spectrum: {
      stateLabelId: 'Kristal Kubik Putih',
      appearanceId: 'Kristal putih tak berwarna',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 404, hex: '#A855F7', label: 'K 404 nm' },
        { nm: 766, hex: '#C084FC', label: 'K 766 nm' },
      ],
      observationId: 'Kristal putih netral dengan garis emisi violet Kalium (404 nm).',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'none',
      observationId: 'Tidak bereaksi menghasilkan gas dengan cuka/HCl encer.',
    },
    forensicSummaryId:
      'Nyala ungu lilac menunjuk ion K⁺, sementara kristal putih, kelarutan bening, dan pH netral 7,0 memastikan garam ini adalah KCl.',
  },
  {
    id: 'caoh2',
    formulaPlain: 'Ca(OH)2',
    formulaDisplay: 'Ca(OH)₂',
    nameId: 'Kalsium Hidroksida (Air Kapur)',
    nameEn: 'Calcium Hydroxide',
    categoryId: 'Basa',
    aliases: ['ca(oh)2', 'caoh2', 'kalsium hidroksida', 'air kapur', 'kapur tohor', 'calcium hydroxide'],
    form: 'powder',
    vialContentHex: '#F8FAFC',
    vialContentOpacity: 0.96,
    flame: {
      hasDistinctColor: true,
      colorNameId: 'Merah Bata (Jingga-Merah)',
      flameOuterHex: '#EA580C',
      flameInnerHex: '#FDBA74',
      cationLabel: 'Ca²⁺',
      observationId: 'Nyala merah bata khas ion Kalsium (Ca²⁺).',
    },
    ph: {
      value: 12.4,
      classificationId: 'Basa Kuat',
      indicatorHex: '#6366F1',
      observationId: 'Indikator berubah biru-ungu tua (pH 12,4 — Basa Kuat).',
    },
    solubility: {
      soluble: 'slightly_soluble',
      labelId: 'Sedikit Larut (Keruh Susu)',
      solutionHex: '#E2E8F0',
      solutionOpacity: 0.48,
      precipitateHex: '#F8FAFC',
      observationId: 'Hanya sebagian kecil yang larut — membentuk air kapur agak keruh dengan endapan putih tipis.',
    },
    spectrum: {
      stateLabelId: 'Serbuk Putih Halus',
      appearanceId: 'Serbuk putih lembut',
      odorId: 'Tidak berbau',
      emissionLinesNm: [
        { nm: 423, hex: '#6366F1', label: 'Ca 423 nm' },
        { nm: 616, hex: '#F97316', label: 'Ca 616 nm' },
      ],
      observationId: 'Serbuk putih dengan emisi khas Kalsium (423 & 616 nm).',
    },
    acid: {
      producesGas: false,
      reactionTypeId: 'neutralization',
      observationId: 'Padatan larut lewat netralisasi hangat TANPA gelembung gas CO₂ (membedakannya dari CaCO₃!).',
    },
    forensicSummaryId:
      'Nyala merah bata (Ca²⁺) dan kelarutan terbatas mirip CaCO₃, tetapi pH basa tinggi 12,4 dan ketiadaan gelembung gas CO₂ saat bereaksi dengan asam memastikannya sebagai Ca(OH)₂.',
  },
];

export const DIAGNOSTIC_TESTS_META: Array<{
  id: DiagnosticTestId;
  shortLabel: string;
  fullTitleId: string;
  descriptionId: string;
}> = [
  {
    id: 'flame',
    shortLabel: 'Uji Nyala Api',
    fullTitleId: 'Uji Nyala Api (Flame Test)',
    descriptionId: 'Bakar sampel di kawat nikrom untuk mengamati warna nyala kation',
  },
  {
    id: 'ph',
    shortLabel: 'Uji pH',
    fullTitleId: 'Uji pH (Indikator Universal)',
    descriptionId: 'Teteskan indikator universal untuk membaca nilai & skala pH 0–14',
  },
  {
    id: 'solubility',
    shortLabel: 'Kelarutan Air',
    fullTitleId: 'Uji Kelarutan Air',
    descriptionId: 'Larutkan dalam air murni untuk melihat warna larutan atau endapan',
  },
  {
    id: 'spectrum',
    shortLabel: 'Spektrum & Fisik',
    fullTitleId: 'Uji Spektrum, Bau & Wujud',
    descriptionId: 'Periksa wujud fisik, aroma, dan garis emisi spektrum 380–750 nm',
  },
  {
    id: 'acid',
    shortLabel: 'Reaksi Asam',
    fullTitleId: 'Uji Reaksi Cuka / HCl',
    descriptionId: 'Uji pembebasan gas CO₂ (desis karbonat) atau netralisasi basa',
  },
];

export function normalizeChemicalGuess(raw: string): string {
  const subMap: Record<string, string> = {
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
    .toLowerCase()
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => subMap[ch] || ch)
    .replace(/\s+/g, ' ');
}

export function matchesMysterySubstanceGuess(
  substance: MysterySubstance,
  guessRaw: string
): boolean {
  const normalized = normalizeChemicalGuess(guessRaw);
  if (!normalized) return false;
  const compact = normalized.replace(/\s+/g, '');

  const candidates = [
    substance.formulaPlain,
    substance.formulaDisplay,
    substance.nameId,
    substance.nameEn,
    ...substance.aliases,
  ];

  return candidates.some((c) => {
    const nc = normalizeChemicalGuess(c);
    return nc === normalized || nc.replace(/\s+/g, '') === compact;
  });
}

export function pickMysteryCase(
  excludeIds: string[] = [],
  seed?: number
): { target: MysterySubstance; choices: MysterySubstance[] } {
  const pool = MYSTERY_SUBSTANCES.filter((s) => !excludeIds.includes(s.id));
  const usable = pool.length > 0 ? pool : MYSTERY_SUBSTANCES;

  let s = seed !== undefined ? seed : Math.floor(Math.random() * 100000) + 1;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const target = usable[Math.floor(nextRand() * usable.length)];

  // Prefer plausible distractors sharing physical form first so guessing requires tests
  const others = MYSTERY_SUBSTANCES.filter((item) => item.id !== target.id);
  const sameForm = others.filter((item) => item.form === target.form);
  const diffForm = others.filter((item) => item.form !== target.form);

  const shuffleList = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const pickedDistractors = [
    ...shuffleList(sameForm).slice(0, 2),
    ...shuffleList(diffForm),
  ].slice(0, 3);

  const choices = shuffleList([target, ...pickedDistractors]);
  return { target, choices };
}

export interface DetectiveScoreBreakdown {
  basePoints: number;
  efficiencyBonus: number;
  streakBonus: number;
  totalPoints: number;
  unusedTests: number;
}

export function computeDetectiveScore(
  testsUsedCount: number,
  difficulty: DetectiveDifficulty,
  currentStreak: number
): DetectiveScoreBreakdown {
  const clampedUsed = Math.max(0, Math.min(5, testsUsedCount));
  const unusedTests = Math.max(0, 5 - clampedUsed);
  const basePoints = difficulty === 'hard' ? 160 : 100;
  // Reward solving with fewer diagnostic tests (max +100 when solving with 1 test or fewer)
  const efficiencyBonus = Math.min(100, unusedTests * 25);
  const streakBonus = Math.max(0, currentStreak) * 15;
  return {
    basePoints,
    efficiencyBonus,
    streakBonus,
    totalPoints: basePoints + efficiencyBonus + streakBonus,
    unusedTests,
  };
}
