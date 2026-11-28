export type ReactionCategory =
  | 'redoks'
  | 'asam_basa'
  | 'pembakaran'
  | 'biokimia'
  | 'dekomposisi_sintesis';

export type ReactionCategoryFilter = 'all' | ReactionCategory;
export type ReactionThermodynamics = 'exothermic' | 'endothermic';
export type ReactionVisualMode = '3d' | '2d';
export type ReactionPhaseKey = 'initial' | 'reacting' | 'product';

export type ReactionSoundCue =
  | 'fizz_acid'
  | 'combustion'
  | 'swirl_liquid'
  | 'vapor_gas'
  | 'disinfect'
  | 'indicator_shift'
  | 'sizzle_pop';

export interface EverydayReaction {
  id: string;
  number: number;
  titleId: string;
  subtitleEn: string;
  category: ReactionCategory;
  reactionTypeId: string;
  equation: string;
  thermodynamics: ReactionThermodynamics;
  deltaHHint: string;
  visualMode: ReactionVisualMode;
  accentHex: string;
  durationSec: number;
  soundCue: ReactionSoundCue;
  everydayContextId: string;
  molecularSummaryId: string;
  phases: {
    initial: string;
    reacting: string;
    product: string;
  };
  keySpecies: string[];
}

export interface ReactionCategoryMeta {
  id: ReactionCategoryFilter;
  labelId: string;
  accentHex: string;
}

export const REACTION_CATEGORIES: ReactionCategoryMeta[] = [
  { id: 'all', labelId: 'Semua', accentHex: '#286BFF' },
  { id: 'redoks', labelId: 'Redoks', accentHex: '#F97316' },
  { id: 'asam_basa', labelId: 'Asam-Basa', accentHex: '#38BDF8' },
  { id: 'pembakaran', labelId: 'Pembakaran', accentHex: '#EF4444' },
  { id: 'biokimia', labelId: 'Biokimia', accentHex: '#32C48D' },
  { id: 'dekomposisi_sintesis', labelId: 'Dekomposisi & Sintesis', accentHex: '#A78BFA' },
];

export interface ReactionPhaseInfo {
  key: ReactionPhaseKey;
  stepNumber: 1 | 2 | 3;
  labelId: string;
  rangeLabel: string;
  accentHex: string;
}

export function getReactionPhase(progressPercent: number): ReactionPhaseInfo {
  if (progressPercent < 25) {
    return {
      key: 'initial',
      stepNumber: 1,
      labelId: 'Tahap Awal (Reaktan)',
      rangeLabel: '0%–25%',
      accentHex: '#38BDF8',
    };
  }
  if (progressPercent < 85) {
    return {
      key: 'reacting',
      stepNumber: 2,
      labelId: 'Reaksi Berlangsung',
      rangeLabel: '25%–85%',
      accentHex: '#FF8733',
    };
  }
  return {
    key: 'product',
    stepNumber: 3,
    labelId: 'Produk Akhir',
    rangeLabel: '85%–100%',
    accentHex: '#32C48D',
  };
}

export interface BunsenCombustionMetrics {
  temperatureC: number;
  regime: 'incomplete' | 'transition' | 'complete';
  labelId: string;
  equation: string;
  noteId: string;
  flameAccentHex: string;
}

export function computeBunsenCombustionMetrics(
  progressPercent: number,
  airVentPercent: number
): BunsenCombustionMetrics {
  const p = Math.max(0, Math.min(1, progressPercent / 100));
  const vent = Math.max(0, Math.min(1, airVentPercent / 100));
  const ignite = Math.max(0, Math.min(1, (p - 0.02) / 0.36));
  const targetPeakC = 550 + vent * 950; // 550°C (closed yellow) -> 1500°C (open roaring blue)
  const temperatureC = Math.round(25 + ignite * (targetPeakC - 25));

  if (airVentPercent < 35) {
    return {
      temperatureC,
      regime: 'incomplete',
      labelId: 'Pembakaran Tidak Sempurna',
      equation: '2C₃H₈ + 7O₂ → 6CO + 8H₂O (dan jelaga C)',
      noteId:
        'Suplai O₂ terbatas saat ventilasi tertutup: api kuning-jingga bergelombang lebih dingin (~550 °C) serta menghasilkan gas CO beracun dan jelaga karbon (C).',
      flameAccentHex: '#F59E0B',
    };
  }
  if (airVentPercent < 70) {
    return {
      temperatureC,
      regime: 'transition',
      labelId: 'Pembakaran Transisi (O₂ Parsial)',
      equation: 'C₃H₈ + O₂ (Parsial) → CO₂ + CO + H₂O + sedikit jelaga C',
      noteId:
        'Ventilasi terbuka sebagian: pangkal api mulai membiru sementara ujungnya masih jingga bergoyang. Buka ventilasi hingga 100% untuk pembakaran sempurna.',
      flameAccentHex: '#FB923C',
    };
  }
  return {
    temperatureC,
    regime: 'complete',
    labelId: 'Pembakaran Sempurna',
    equation: 'C₃H₈ + 5O₂ → 3CO₂ + 4H₂O',
    noteId:
      'Ventilasi terbuka penuh memasok oksigen melimpah: api biru stabil berkerucut ganda mencapai ~1500 °C tanpa jelaga, hanya menghasilkan CO₂ dan uap H₂O.',
    flameAccentHex: '#38BDF8',
  };
}

export interface StomachPhGaugeMetrics {
  ph: number;
  needleAngleDeg: number;
  zone: 'acidic' | 'transition' | 'neutral';
  statusId: string;
}

export function computeStomachPhGaugeMetrics(progress: number): StomachPhGaugeMetrics {
  const p = Math.max(0, Math.min(1, progress));
  const ph = 2.0 + p * 5.0; // pH 2.0 (far left) -> pH 4.5 (straight up) -> pH 7.0 (far right)
  const needleAngleDeg = -82 + p * 164; // -82° (red) -> 0° (yellow) -> +82° (green)

  if (ph < 3.6) {
    return { ph, needleAngleDeg, zone: 'acidic', statusId: 'Asam Lambung Berlebih' };
  }
  if (ph < 5.6) {
    return { ph, needleAngleDeg, zone: 'transition', statusId: 'Netralisasi Berlangsung' };
  }
  return { ph, needleAngleDeg, zone: 'neutral', statusId: 'Lambung Nyaman & Netral' };
}

export const EVERYDAY_REACTIONS: EverydayReaction[] = [
  {
    id: 'iron_rusting',
    number: 1,
    titleId: 'Perkaratan Besi',
    subtitleEn: 'Iron Rusting (Corrosion)',
    category: 'redoks',
    reactionTypeId: 'Oksidasi Redoks',
    equation: '4Fe + 3O₂ + xH₂O → 2Fe₂O₃·xH₂O',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Pelepasan panas perlahan',
    visualMode: '3d',
    accentHex: '#EA580C',
    durationSec: 6.5,
    soundCue: 'swirl_liquid',
    everydayContextId: 'Pagar besi, paku, dan rantai sepeda yang terpapar hujan serta udara lembap.',
    molecularSummaryId:
      'Atom besi (Fe) melepaskan elektron menjadi ion Fe³⁺ saat bertemu oksigen terlarut dalam lapisan tipis air, membentuk oksida besi terhidrasi berwarna jingga kemerahan yang rapuh.',
    phases: {
      initial:
        'Batang besi murni (Fe) berkilau metalik mulai dilapisi embun air (H₂O) yang melarutkan oksigen (O₂) dari udara sekitar.',
      reacting:
        'Terjadi sel elektrokimia mikro di permukaan logam: besi teroksidasi (Fe → Fe²⁺ → Fe³⁺) sementara oksigen tereduksi membentuk ion OH⁻.',
      product:
        'Terbentuk kerak karat Fe₂O₃·xH₂O berwarna cokelat-jingga yang berpori dan rapuh, sehingga tidak melindungi besi di bawahnya dari korosi lanjutan.',
    },
    keySpecies: ['Fe', 'O₂', 'H₂O', 'Fe₂O₃·xH₂O'],
  },
  {
    id: 'baking_soda_vinegar',
    number: 2,
    titleId: 'Baking Soda + Cuka',
    subtitleEn: 'Baking Soda & Vinegar Effervescence',
    category: 'asam_basa',
    reactionTypeId: 'Netralisasi + Penguraian Asam Karbonat',
    equation: 'NaHCO₃ + CH₃COOH → CH₃COONa + H₂O + CO₂↑',
    thermodynamics: 'endothermic',
    deltaHHint: 'ΔH > 0 · Larutan terasa sedikit dingin',
    visualMode: '3d',
    accentHex: '#38BDF8',
    durationSec: 6.0,
    soundCue: 'fizz_acid',
    everydayContextId: 'Pembersih saluran dapur alami dan eksperimen gunung berapi mini di rumah.',
    molecularSummaryId:
      'Ion bikarbonat (HCO₃⁻) menerima proton (H⁺) dari asam asetat membentuk asam karbonat (H₂CO₃) tak stabil yang seketika terurai menjadi air dan gelembung gas CO₂.',
    phases: {
      initial:
        'Serbuk natrium bikarbonat (NaHCO₃) berada di dasar gelas kimia berisi larutan asam asetat encer (CH₃COOH).',
      reacting:
        'Proton H⁺ bereaksi cepat dengan HCO₃⁻ membentuk H₂CO₃ yang langsung pecah melepaskan gelembung gas CO₂ berdesis dan busa meluap.',
      product:
        'Serbuk larut sempurna meninggalkan larutan natrium asetat (CH₃COONa) dan air yang lebih dingin karena reaksi menyerap kalor.',
    },
    keySpecies: ['NaHCO₃', 'CH₃COOH', 'CH₃COONa', 'CO₂↑'],
  },
  {
    id: 'photosynthesis',
    number: 3,
    titleId: 'Fotosintesis Tumbuhan',
    subtitleEn: 'Plant Photosynthesis',
    category: 'biokimia',
    reactionTypeId: 'Anabolisme Fotokimia',
    equation: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂',
    thermodynamics: 'endothermic',
    deltaHHint: 'ΔH > 0 · Menyerap energi foton matahari',
    visualMode: '2d',
    accentHex: '#22C55E',
    durationSec: 7.0,
    soundCue: 'indicator_shift',
    everydayContextId: 'Daun hijau di bawah sinar matahari yang menghasilkan oksigen dan cadangan pangan.',
    molecularSummaryId:
      'Klorofil di dalam kloroplas menyerap foton cahaya untuk memecah air (fotolisis) dan mengikat karbon dioksida melalui siklus Calvin menjadi glukosa berenergi tinggi serta gas oksigen.',
    phases: {
      initial:
        'Stomata daun menyerap gas CO₂ dari udara, akar memasok air (H₂O), dan pigmen klorofil siap menangkap foton cahaya matahari.',
      reacting:
        'Energi cahaya memecah molekul H₂O melepaskan elektron dan O₂, lalu ATP & NADPH mereduksi CO₂ menyusun kerangka karbon 6-atom.',
      product:
        'Molekul glukosa (C₆H₁₂O₆) tersimpan sebagai energi kimia tumbuhan, sementara gas oksigen (O₂) dilepaskan ke atmosfer.',
    },
    keySpecies: ['CO₂', 'H₂O', 'C₆H₁₂O₆', 'O₂'],
  },
  {
    id: 'cellular_respiration',
    number: 4,
    titleId: 'Respirasi Seluler',
    subtitleEn: 'Aerobic Cellular Respiration',
    category: 'biokimia',
    reactionTypeId: 'Katabolisme Redoks Biologis',
    equation: 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + Energi',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Menghasilkan ~36–38 ATP',
    visualMode: '2d',
    accentHex: '#F59E0B',
    durationSec: 7.0,
    soundCue: 'indicator_shift',
    everydayContextId: 'Pembakaran gula di dalam sel otot dan organ tubuh saat bernapas dan beraktivitas.',
    molecularSummaryId:
      'Glukosa dioksidasi secara bertahap lewat glikolisis, siklus Krebs, dan rantai transpor elektron di mitokondria menggunakan oksigen untuk mensintesis energi seluler ATP.',
    phases: {
      initial:
        'Molekul glukosa (C₆H₁₂O₆) dari makanan dan oksigen (O₂) dari pernapasan memasuki sel menuju mitokondria.',
      reacting:
        'Ikatan C–H pada glukosa dipecah bertahap di matriks mitokondria; elektron mengalir menuju O₂ memicu sintesis paket energi ATP.',
      product:
        'Energi ATP siap dipakai sel untuk bergerak dan berpikir, sedangkan produk samping CO₂ dan uap H₂O diembuskan lewat paru-paru.',
    },
    keySpecies: ['C₆H₁₂O₆', 'O₂', 'ATP', 'CO₂'],
  },
  {
    id: 'lpg_combustion',
    number: 5,
    titleId: 'Pembakaran Gas LPG (Propana)',
    subtitleEn: 'LPG Propane Combustion',
    category: 'pembakaran',
    reactionTypeId: 'Pembakaran Sempurna Hidrokarbon',
    equation: 'C₃H₈ + 5O₂ → 3CO₂ + 4H₂O',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH = −2220 kJ/mol · Api biru panas',
    visualMode: '3d',
    accentHex: '#3B82F6',
    durationSec: 6.0,
    soundCue: 'combustion',
    everydayContextId: 'Kompor gas rumah tangga yang menghasilkan nyala api biru untuk memasak.',
    molecularSummaryId:
      'Gas propana (C₃H₈) bereaksi cepat dengan suplai oksigen berlebih pada suhu pemantik, memutus ikatan C–C dan C–H lalu membentuk ikatan C=O dan O–H yang sangat stabil sambil melepas panas tinggi.',
    phases: {
      initial:
        'Gas propana (C₃H₈) mengalir dari nosel kompor dan bercampur merata dengan oksigen udara di sekitar cincin burner.',
      reacting:
        'Percikan pemantik melampaui energi aktivasi; reaksi rantai radikal membakar hidrokarbon menghasilkan inti nyala biru bersuhu tinggi.',
      product:
        'Pembakaran sempurna melepas kalor besar untuk memasak dengan emisi utama gas CO₂ dan uap air (H₂O) tanpa jelaga.',
    },
    keySpecies: ['C₃H₈', 'O₂', 'CO₂', 'H₂O'],
  },
  {
    id: 'antacid_stomach',
    number: 6,
    titleId: 'Obat Maag (Antasida) + Asam Lambung',
    subtitleEn: 'Antacid Neutralization of Stomach Acid',
    category: 'asam_basa',
    reactionTypeId: 'Netralisasi Asam-Basa',
    equation: 'Mg(OH)₂ + 2HCl → MgCl₂ + 2H₂O',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Menaikkan pH lambung 2 → 7',
    visualMode: '2d',
    accentHex: '#06B6D4',
    durationSec: 6.5,
    soundCue: 'fizz_acid',
    everydayContextId: 'Tablet kunyah atau sirup obat maag yang meredakan perih lambung akibat asam berlebih.',
    molecularSummaryId:
      'Basa lemah magnesium hidroksida (Mg(OH)₂) melepaskan ion hidroksida (OH⁻) yang menangkap ion H⁺ berlebih dari asam klorida lambung membentuk air netral dan garam MgCl₂.',
    phases: {
      initial:
        'Kondisi lambung sangat asam (pH ~2,0) karena konsentrasi ion H⁺ dari HCl tinggi; tablet antasida Mg(OH)₂ mulai masuk.',
      reacting:
        'Ion OH⁻ dari tablet antasida bergabung langsung dengan ion H⁺ membentuk molekul air (H₂O), membuat jarum pH naik stabil.',
      product:
        'Keasaman lambung ternetralkan mendekati pH aman (~6,5–7,0) dengan hasil garam larut MgCl₂ dan air sehingga nyeri mereda.',
    },
    keySpecies: ['Mg(OH)₂', 'HCl', 'MgCl₂', 'H₂O'],
  },
  {
    id: 'yeast_fermentation',
    number: 7,
    titleId: 'Fermentasi Gula oleh Ragi',
    subtitleEn: 'Alcoholic Yeast Fermentation',
    category: 'biokimia',
    reactionTypeId: 'Respirasi Anaerob (Fermentasi)',
    equation: 'C₆H₁₂O₆ → 2C₂H₅OH + 2CO₂↑',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Pengembang adonan roti & tapai',
    visualMode: '2d',
    accentHex: '#FBBF24',
    durationSec: 7.0,
    soundCue: 'swirl_liquid',
    everydayContextId: 'Adonan roti yang mengembang empuk serta pembuatan tapai singkong dengan ragi Saccharomyces.',
    molecularSummaryId:
      'Tanpa oksigen, enzim zimase pada sel ragi memecah glukosa menjadi piruvat lalu mengubahnya menjadi etanol (C₂H₅OH) dan gas CO₂ yang terperangkap sebagai rongga udara.',
    phases: {
      initial:
        'Sel ragi aktif dicampurkan ke larutan gula glukosa hangat dalam kondisi minim oksigen (anaerob).',
      reacting:
        'Enzim ragi memetabolisme glukosa, melepaskan aliran gelembung CO₂ yang mulai mengembangkan balon dan menghasilkan tetes etanol.',
      product:
        'Gas CO₂ memenuhi ruang atas (membuat adonan mengembang), sementara etanol memberi aroma khas hasil fermentasi.',
    },
    keySpecies: ['C₆H₁₂O₆', 'C₂H₅OH', 'CO₂↑'],
  },
  {
    id: 'saponification',
    number: 8,
    titleId: 'Pembuatan Sabun (Saponifikasi)',
    subtitleEn: 'Soap Making (Alkaline Ester Hydrolysis)',
    category: 'asam_basa',
    reactionTypeId: 'Hidrolisis Basa (Saponifikasi)',
    equation: 'Trigliserida + 3NaOH → Gliserol + 3Sabun',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Menghasilkan molekul amfifilik',
    visualMode: '2d',
    accentHex: '#EC4899',
    durationSec: 7.0,
    soundCue: 'swirl_liquid',
    everydayContextId: 'Reaksi minyak nabati dan soda api (NaOH) menjadi sabun mandi yang mengangkat minyak.',
    molecularSummaryId:
      'Ion hidroksida dari NaOH memutus tiga ikatan ester pada molekul trigliserida minyak, menghasilkan gliserol dan garam natrium asam lemak (sabun) berkepala hidrofilik dan berekor hidrofobik.',
    phases: {
      initial:
        'Molekul trigliserida (tiga rantai asam lemak pada tulang gliserol) bertemu tiga pasang ion Na⁺ dan OH⁻ dari soda api.',
      reacting:
        'Ion OH⁻ menyerang gugus karbonil ester dan memutus ketiga rantai lemak satu per satu menjadi ion karboksilat bebas.',
      product:
        'Terbentuk gliserol pelembap dan molekul sabun amfifilik yang menyusun misel bulat untuk menjebak kotoran minyak dalam air.',
    },
    keySpecies: ['Trigliserida', 'NaOH', 'Gliserol', 'RCOO⁻Na⁺'],
  },
  {
    id: 'voltaic_cell',
    number: 9,
    titleId: 'Baterai / Sel Volta (Elektrokimia)',
    subtitleEn: 'Galvanic / Voltaic Electrochemical Cell',
    category: 'redoks',
    reactionTypeId: 'Redoks Spontan Penghasil Listrik',
    equation: 'Zn + Cu²⁺ → Zn²⁺ + Cu',
    thermodynamics: 'exothermic',
    deltaHHint: 'E°sel = +1,10 V · Energi kimia → listrik',
    visualMode: '2d',
    accentHex: '#FACC15',
    durationSec: 7.0,
    soundCue: 'indicator_shift',
    everydayContextId: 'Prinsip dasar baterai kering, aki kendaraan, dan sel energi portabel modern.',
    molecularSummaryId:
      'Logam seng (Zn) di anoda lebih mudah teroksidasi melepas elektron yang mengalir melalui kawat luar menyalakan lampu menuju katoda tembaga (Cu), tempat ion Cu²⁺ tereduksi mengendap.',
    phases: {
      initial:
        'Batang Zn (anoda) dan Cu (katoda) tercelup pada larutan elektrolit masing-masing dan terhubung jembatan garam serta lampu.',
      reacting:
        'Zn teroksidasi melepas 2 elektron yang mengalir lewat rangkaian luar; lampu menyala terang 1,10 V dan ion jembatan garam menjaga netralitas.',
      product:
        'Anoda Zn semakin menipis terlarut menjadi Zn²⁺, sedangkan endapan tembaga murni (Cu) menebal di permukaan katoda.',
    },
    keySpecies: ['Zn', 'Cu²⁺', 'Zn²⁺', 'Cu', '2e⁻'],
  },
  {
    id: 'bleach_stain',
    number: 10,
    titleId: 'Pemutih Pakaian + Noda',
    subtitleEn: 'Sodium Hypochlorite Stain Oxidation',
    category: 'redoks',
    reactionTypeId: 'Oksidasi Kromofor',
    equation: 'NaClO + Kromofor Noda → Molekul Tak Berwarna',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Pemutusan ikatan rangkap terkonjugasi',
    visualMode: '2d',
    accentHex: '#60A5FA',
    durationSec: 6.5,
    soundCue: 'disinfect',
    everydayContextId: 'Larutan pemutih klorin yang menghilangkan noda kopi, teh, atau tinta pada kain putih.',
    molecularSummaryId:
      'Ion hipoklorit (ClO⁻) merupakan oksidator kuat yang memutus ikatan rangkap terkonjugasi pada gugus kromofor penyebab warna noda sehingga tidak lagi menyerap cahaya tampak.',
    phases: {
      initial:
        'Serat kain tertutup molekul kromofor noda berikatan rangkap terkonjugasi yang memantulkan warna cokelat-ungu pekat.',
      reacting:
        'Ion oksidator ClO⁻ menyerang ikatan rangkap C=C pada pigmen noda, memecah struktur penyerap cahaya tersebut.',
      product:
        'Fragmen molekul teroksidasi tidak lagi menyerap cahaya tampak sehingga noda lenyap dan serat kain kembali putih bersih.',
    },
    keySpecies: ['NaClO', 'ClO⁻', 'Kromofor', 'Cl⁻'],
  },
  {
    id: 'apple_browning',
    number: 11,
    titleId: 'Pencoklatan Buah Apel',
    subtitleEn: 'Enzymatic Browning of Apple Slices',
    category: 'biokimia',
    reactionTypeId: 'Oksidasi Enzimatik (PPO)',
    equation: 'Polifenol + O₂ → Melanin Cokelat',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Dikatalisis enzim polifenol oksidase',
    visualMode: '3d',
    accentHex: '#B45309',
    durationSec: 6.5,
    soundCue: 'swirl_liquid',
    everydayContextId: 'Potongan buah apel, pir, atau pisang yang berubah kecokelatan bila dibiarkan di udara terbuka.',
    molecularSummaryId:
      'Saat jaringan buah teriris, enzim polifenol oksidase (PPO) bertemu senyawa fenolik dan oksigen udara, mengoksidasinya menjadi o-kuinon yang berpolimerisasi menjadi pigmen melanin cokelat.',
    phases: {
      initial:
        'Irisan apel segar berwarna putih krem cerah; dinding sel yang terpotong baru saja membuka akses oksigen (O₂) dari udara.',
      reacting:
        'Enzim PPO mengatalisis oksidasi polifenol menjadi senyawa o-kuinon reaktif; warna daging buah mulai merona kecokelatan.',
      product:
        'Polimerisasi o-kuinon membentuk lapisan pigmen melanin cokelat di permukaan irisan apel sebagai respons alami buah.',
    },
    keySpecies: ['Polifenol', 'O₂', 'Enzim PPO', 'Melanin'],
  },
  {
    id: 'elephant_toothpaste',
    number: 12,
    titleId: 'Pasta Gigi Gajah (Penguraian H₂O₂)',
    subtitleEn: 'Elephant Toothpaste Catalytic Decomposition',
    category: 'dekomposisi_sintesis',
    reactionTypeId: 'Dekomposisi Katalitik',
    equation: '2H₂O₂ → 2H₂O + O₂↑',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH = −196 kJ/mol · Erupsi busa hangat',
    visualMode: '3d',
    accentHex: '#F472B6',
    durationSec: 6.5,
    soundCue: 'vapor_gas',
    everydayContextId: 'Demonstrasi populer laboratorium kimia menggunakan hidrogen peroksida, sabun cair, dan katalis KI/ragi.',
    molecularSummaryId:
      'Katalis kalium iodida (KI) menurunkan energi aktivasi penguraian H₂O₂ secara drastis sehingga gas oksigen (O₂) dilepaskan dalam hitungan detik dan terperangkap dalam sabun membentuk kolom busa raksasa.',
    phases: {
      initial:
        'Labu Erlenmeyer berisi campuran hidrogen peroksida (H₂O₂) pekat dan sabun cair menunggu penambahan katalis KI.',
      reacting:
        'Katalis KI memecah H₂O₂ seketika; semburan gas O₂ dan uap panas mendorong busa berwarna keluar meluap dari leher labu.',
      product:
        'Kolom busa tebal hangat penuh gelembung O₂ membubung tinggi disertai uap air eksotermis dari reaksi penguraian sempurna.',
    },
    keySpecies: ['H₂O₂', 'KI (Katalis)', 'H₂O', 'O₂↑'],
  },
  {
    id: 'limescale_vinegar',
    number: 13,
    titleId: 'Pelarutan Kerak Kapur dengan Cuka',
    subtitleEn: 'Limescale Descaling with Vinegar',
    category: 'asam_basa',
    reactionTypeId: 'Reaksi Asam + Karbonat',
    equation: 'CaCO₃ + 2CH₃COOH → Ca(CH₃COO)₂ + H₂O + CO₂↑',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Melarutkan kerak ketel & keran',
    visualMode: '3d',
    accentHex: '#38BDF8',
    durationSec: 6.5,
    soundCue: 'fizz_acid',
    everydayContextId: 'Membersihkan kerak putih keras pada teko pemanas air, kepala shower, dan keramik kamar mandi.',
    molecularSummaryId:
      'Asam asetat dalam cuka bereaksi dengan endapan kalsium karbonat (CaCO₃) yang tak larut air, mengubahnya menjadi kalsium asetat yang larut sambil membebaskan gelembung gas CO₂.',
    phases: {
      initial:
        'Bongkahan kerak kapur putih (CaCO₃) keras terendam di dalam gelas berisi larutan asam cuka (CH₃COOH).',
      reacting:
        'Ion H⁺ dari cuka mengikis kristal CaCO₃ lapis demi lapis; permukaan kerak mengecil hebat sambil menyemburkan gelembung CO₂.',
      product:
        'Kerak kapur larut menjadi kalsium asetat (Ca(CH₃COO)₂) yang mudah dibilas bersama air bersih.',
    },
    keySpecies: ['CaCO₃', 'CH₃COOH', 'Ca(CH₃COO)₂', 'CO₂↑'],
  },
  {
    id: 'fireworks_combustion',
    number: 14,
    titleId: 'Pembakaran Kembang Api',
    subtitleEn: 'Fireworks Metal Emission Combustion',
    category: 'pembakaran',
    reactionTypeId: 'Pembakaran + Emisi Spektrum Atom',
    equation: 'Logam + Oksidator → Cahaya Emisi Warna-warni',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH ≪ 0 · Eksitasi elektron garam logam',
    visualMode: '3d',
    accentHex: '#A855F7',
    durationSec: 6.0,
    soundCue: 'sizzle_pop',
    everydayContextId: 'Pertunjukan kembang api perayaan dengan kilau merah (Sr), hijau (Ba), biru (Cu), dan emas (Na).',
    molecularSummaryId:
      'Oksidator (seperti KClO₄) membakar bahan bakar pada suhu >1500 °C sehingga elektron garam logam tereksitasi lalu memancarkan foton berwarna khas saat kembali ke tingkat energi dasar.',
    phases: {
      initial:
        'Peluru kembang api berisi bubuk mesiu oksidator dan butiran garam logam (Sr, Ba, Cu, Na) siap meluncur dari tabung mortar.',
      reacting:
        'Muatan peluncur menyala melontarkan kapsul ke udara, lalu sumbu waktu memicu ledakan panas yang mengeksitasi elektron atom logam.',
      product:
        'Elektron turun ke kulit dasar sambil memancarkan semburan cahaya spektrum warna-warni (merah Sr, hijau Ba, biru Cu, kuning Na).',
    },
    keySpecies: ['Sr²⁺ (Merah)', 'Ba²⁺ (Hijau)', 'Cu⁺ (Biru)', 'Na⁺ (Emas)'],
  },
  {
    id: 'acid_rain',
    number: 15,
    titleId: 'Pembentukan Hujan Asam',
    subtitleEn: 'Atmospheric Acid Rain Synthesis',
    category: 'dekomposisi_sintesis',
    reactionTypeId: 'Sintesis Oksida Asam Atmosfer',
    equation: 'SO₃ + H₂O → H₂SO₄',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Menurunkan pH air hujan < 5,0',
    visualMode: '2d',
    accentHex: '#84CC16',
    durationSec: 7.0,
    soundCue: 'vapor_gas',
    everydayContextId: 'Emisi asap industri batu bara yang bereaksi dengan awan hujan dan merusak bangunan serta tanaman.',
    molecularSummaryId:
      'Gas sulfur dioksida hasil pembakaran bahan bakar fosil teroksidasi menjadi SO₃ di atmosfer, kemudian bereaksi dengan uap air awan membentuk asam sulfat (H₂SO₄) yang turun sebagai hujan asam.',
    phases: {
      initial:
        'Cerobong industri melepaskan oksida belerang (SO₂/SO₃) yang naik menuju lapisan awan berkelembapan tinggi (pH hujan normal ~5,6).',
      reacting:
        'Molekul gas SO₃ bergabung dengan butiran air awan (H₂O) membentuk larutan asam sulfat kuat (H₂SO₄).',
      product:
        'Tetesan hujan asam ber-pH ~4,2 jatuh ke tanah, mempercepat pelapukan batuan kapur dan mengganggu ekosistem perairan.',
    },
    keySpecies: ['SO₃', 'H₂O', 'H₂SO₄', 'pH 4,2'],
  },
  {
    id: 'ozone_formation',
    number: 16,
    titleId: 'Pembentukan Lapisan Ozon',
    subtitleEn: 'Stratospheric Ozone Photochemical Cycle',
    category: 'dekomposisi_sintesis',
    reactionTypeId: 'Sintesis Fotokimia (Siklus Chapman)',
    equation: '3O₂ ⇌ 2O₃',
    thermodynamics: 'endothermic',
    deltaHHint: 'ΔH = +285 kJ/mol · Dipicu radiasi UV-C',
    visualMode: '2d',
    accentHex: '#38BDF8',
    durationSec: 7.0,
    soundCue: 'indicator_shift',
    everydayContextId: 'Perisai alami di stratosfer Bumi (ketinggian 15–35 km) yang menyaring radiasi UV berbahaya.',
    molecularSummaryId:
      'Sinar ultraviolet berenergi tinggi memecah ikatan rangkap O₂ menjadi dua atom oksigen radikal (O•) yang segera bergabung dengan molekul O₂ lain membentuk gas ozon (O₃).',
    phases: {
      initial:
        'Molekul oksigen diatomik (O₂) di stratosfer atas terpapar sinar ultraviolet (UV-C) berenergi tinggi dari matahari.',
      reacting:
        'Foton UV memutus O₂ → 2O•; atom oksigen bebas yang sangat reaktif bertumbukan dengan O₂ di sekitarnya membentuk O₃.',
      product:
        'Terbentuk lapisan perisai ozon (O₃) berwarna biru tipis yang efektif menyerap radiasi UV berbahaya sebelum mencapai permukaan Bumi.',
    },
    keySpecies: ['O₂', 'UV', 'O•', 'O₃'],
  },
  {
    id: 'maillard_bread',
    number: 17,
    titleId: 'Reaksi Maillard (Memanggang Roti)',
    subtitleEn: 'Maillard Browning in Toasted Bread',
    category: 'biokimia',
    reactionTypeId: 'Kondensasi Non-Enzimatik Termal',
    equation: 'Gula Pereduksi + Asam Amino → Senyawa Aroma & Cokelat',
    thermodynamics: 'endothermic',
    deltaHHint: 'ΔH > 0 · Aktif pada suhu 140–165 °C',
    visualMode: '3d',
    accentHex: '#D97706',
    durationSec: 6.5,
    soundCue: 'combustion',
    everydayContextId: 'Kerak roti panggang cokelat keemasan, aroma kopi sangrai, dan permukaan steak yang gurih.',
    molecularSummaryId:
      'Pada suhu pemanggangan >140 °C, gugus karbonil gula pereduksi bereaksi dengan gugus amino protein menghasilkan ratusan senyawa volatil harum dan polimer melanoidin cokelat keemasan.',
    phases: {
      initial:
        'Irisan roti pucat mengandung gula pereduksi (glukosa/maltosa) dan asam amino tepung di atas rak pemanggang panas.',
      reacting:
        'Panas >140 °C memicu kondensasi gula–asam amino (penataan ulang Amadori); permukaan roti mengering dan mulai menguning harum.',
      product:
        'Terbentuk kerak cokelat keemasan kaya melanoidin dengan kepulan senyawa aroma panggang (pirazin & furan) yang menggugah selera.',
    },
    keySpecies: ['Gula Pereduksi', 'Asam Amino', 'Melanoidin'],
  },
  {
    id: 'car_airbag',
    number: 18,
    titleId: 'Pengembangan Airbag Mobil',
    subtitleEn: 'Sodium Azide Airbag Inflation',
    category: 'dekomposisi_sintesis',
    reactionTypeId: 'Dekomposisi Termal Supercepat',
    equation: '2NaN₃ → 2Na + 3N₂↑',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Mengembang penuh dalam ~30 ms',
    visualMode: '3d',
    accentHex: '#E2E8F0',
    durationSec: 5.5,
    soundCue: 'sizzle_pop',
    everydayContextId: 'Sistem keselamatan kantung udara di setir mobil yang melindungi pengemudi saat tabrakan.',
    molecularSummaryId:
      'Sensor benturan memicu pemanas listrik yang menguraikan pelet padat natrium azida (NaN₃) secara instan menghasilkan volume besar gas nitrogen (N₂) tak beracun yang menggembungkan kantung udara.',
    phases: {
      initial:
        'Pelet padat NaN₃ tersimpan rapat di dalam modul inflator di tengah setir kemudi dalam kondisi siaga.',
      reacting:
        'Sinyal sensor benturan memicu dekomposisi eksplosif 2NaN₃ → 2Na + 3N₂↑; tutup setir terbuka dan gas N₂ bertekanan menyembur cepat.',
      product:
        'Kantung udara mengembang penuh oleh ~60 liter gas nitrogen dalam sekejap untuk meredam benturan kepala dan dada pengemudi.',
    },
    keySpecies: ['NaN₃', 'Na', 'N₂↑'],
  },
  {
    id: 'water_chlorination',
    number: 19,
    titleId: 'Penjernihan Air dengan Klorin',
    subtitleEn: 'Water Disinfection by Chlorination',
    category: 'redoks',
    reactionTypeId: 'Disproporsionasi Redoks (Disinfeksi)',
    equation: 'Cl₂ + H₂O → HCl + HClO',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · HClO membasmi patogen air',
    visualMode: '2d',
    accentHex: '#0EA5E9',
    durationSec: 6.5,
    soundCue: 'disinfect',
    everydayContextId: 'Pengolahan air bersih PDAM dan perawatan kolam renang agar bebas bakteri berbahaya.',
    molecularSummaryId:
      'Gas klorin mengalami reaksi autoredoks dalam air menghasilkan asam klorida (HCl) dan asam hipoklorit (HClO) yang menembus dinding sel bakteri lalu mengoksidasi enzim vitalnya.',
    phases: {
      initial:
        'Air baku masih mengandung mikroba/bakteri patogen; dosis terukur klorin (Cl₂) mulai dilarutkan ke dalam bak disinfeksi.',
      reacting:
        'Cl₂ terdisproporsionasi menjadi HCl dan HClO aktif; molekul HClO menembus membran bakteri dan melumpuhkan metabolismenya.',
      product:
        'Populasi bakteri ternetralkan sehingga air menjadi higienis, jernih, dan aman dialirkan ke rumah tangga.',
    },
    keySpecies: ['Cl₂', 'H₂O', 'HCl', 'HClO'],
  },
  {
    id: 'copper_patina',
    number: 20,
    titleId: 'Korosi Tembaga / Patina Hijau',
    subtitleEn: 'Copper Patina (Verdigris) Formation',
    category: 'redoks',
    reactionTypeId: 'Oksidasi & Karbonasi Atmosfer',
    equation: '2Cu + O₂ + CO₂ + H₂O → Cu₂(OH)₂CO₃',
    thermodynamics: 'exothermic',
    deltaHHint: 'ΔH < 0 · Lapisan pelindung hijau malakit',
    visualMode: '3d',
    accentHex: '#10B981',
    durationSec: 6.5,
    soundCue: 'swirl_liquid',
    everydayContextId: 'Patung Liberty, atap kubah katedral, dan koin tembaga tua yang berubah hijau toska.',
    molecularSummaryId:
      'Berbeda dari karat besi yang rapuh, logam tembaga (Cu) bereaksi bertahap dengan O₂, CO₂, dan uap air membentuk lapisan padat tembaga(II) hidroksida karbonat (patina) yang justru melindungi logam di dalamnya.',
    phases: {
      initial:
        'Batang tembaga murni (Cu) berkilau jingga kemerahan terpapar udara terbuka yang mengandung O₂, CO₂, dan kelembapan.',
      reacting:
        'Permukaan tembaga teroksidasi menjadi oksida tembaga kecokelatan lalu mengikat CO₂ dan H₂O membentuk kristal karbonat basa.',
      product:
        'Lapisan patina hijau malakit Cu₂(OH)₂CO₃ menyelimuti seluruh permukaan secara rapat dan melindungi inti tembaga ratusan tahun.',
    },
    keySpecies: ['Cu', 'O₂', 'CO₂', 'Cu₂(OH)₂CO₃'],
  },
];
