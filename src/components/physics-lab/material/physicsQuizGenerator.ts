import {
  BASE_QUANTITIES_7,
  DERIVED_QUANTITIES_14,
  PhysicsChapterId,
  analyzeSignificantFigures,
  computeMicrometerReading,
  computeVernierReading,
} from './physicsMaterialData';

export type QuizDifficultyLevel = 1 | 2 | 3;

export interface PhysicsQuizQuestion {
  id: string;
  chapter: PhysicsChapterId;
  level: QuizDifficultyLevel;
  topic: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/* -------------------------------------------------------------------------- */
/* Seeded PRNG (Mulberry32) so each seed produces a fresh, reproducible set   */
/* -------------------------------------------------------------------------- */

function createRng(seed: number): () => number {
  let a = (seed >>> 0) || 1337;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

function shuffle<T>(rng: () => number, items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestion(
  rng: () => number,
  id: string,
  chapter: PhysicsChapterId,
  level: QuizDifficultyLevel,
  topic: string,
  prompt: string,
  correctOption: string,
  distractors: string[],
  explanation: string
): PhysicsQuizQuestion {
  const uniqueDistractors = Array.from(
    new Set(distractors.filter((d) => d && d !== correctOption))
  ).slice(0, 3);

  // Defensive guarantee: always supply 4 distinct options across all seeds
  let fallbackStep = 1;
  while (uniqueDistractors.length < 3) {
    const numMatch = correctOption.match(/^([+-]?\d+(?:[.,]\d+)?)(.*)$/);
    const candidate = numMatch
      ? `${(Number(numMatch[1].replace(',', '.')) + fallbackStep * 3).toString().replace('.', ',')}${numMatch[2]}`
      : `Pilihan alternatif ${fallbackStep}`;
    if (candidate !== correctOption && !uniqueDistractors.includes(candidate)) {
      uniqueDistractors.push(candidate);
    }
    fallbackStep++;
  }

  const allOptions = shuffle(rng, [correctOption, ...uniqueDistractors]);
  return {
    id,
    chapter,
    level,
    topic,
    prompt,
    options: allOptions,
    correctIndex: allOptions.indexOf(correctOption),
    explanation,
  };
}

/* -------------------------------------------------------------------------- */
/* CHAPTER 1 GENERATOR: Besaran, Satuan, Dimensi & Konversi                   */
/* -------------------------------------------------------------------------- */

function generateChapter1Questions(
  rng: () => number,
  level: QuizDifficultyLevel,
  nonce: number
): PhysicsQuizQuestion[] {
  const qs: PhysicsQuizQuestion[] = [];

  if (level === 1) {
    // 1-2: Besaran Pokok -> Satuan SI & Dimensi
    const basePool = shuffle(rng, [...BASE_QUANTITIES_7]);
    const b1 = basePool[0];
    qs.push(
      buildQuestion(
        rng,
        `c1-l1-1-${nonce}`,
        'besaran',
        1,
        'Besaran Pokok',
        `Manakah satuan SI dan lambang dimensi yang tepat untuk besaran pokok "${b1.name}"?`,
        `${b1.siUnit} (${b1.unitSymbol}) · ${b1.dimension}`,
        basePool.slice(1, 4).map((x) => `${x.siUnit} (${x.unitSymbol}) · ${x.dimension}`),
        `Dalam Sistem Internasional (SI), besaran pokok ${b1.name} bersatuan ${b1.siUnit} (${b1.unitSymbol}) dengan dimensi ${b1.dimension}.`
      )
    );

    const b2 = basePool[4];
    qs.push(
      buildQuestion(
        rng,
        `c1-l1-2-${nonce}`,
        'besaran',
        1,
        'Identifikasi Besaran Pokok',
        `Di antara kelompok besaran berikut, manakah yang seluruhnya merupakan BESARAN POKOK?`,
        `${b1.name}, ${b2.name}, dan ${basePool[2].name}`,
        [
          `${b1.name}, Kecepatan, dan Gaya`,
          `Massa Jenis, ${b2.name}, dan Usaha`,
          `Luas, Volume, dan ${basePool[3].name}`,
        ],
        `Hanya ada 7 besaran pokok (Panjang, Massa, Waktu, Suhu, Kuat Arus Listrik, Intensitas Cahaya, Jumlah Zat). Kecepatan, Gaya, Massa Jenis, dan Usaha adalah besaran turunan.`
      )
    );

    // 3-5: Derived Quantities Dimensions (Basic)
    const easyDerived = shuffle(rng, DERIVED_QUANTITIES_14.slice(0, 7));
    for (let i = 0; i < 3; i++) {
      const d = easyDerived[i];
      const wrongDims = shuffle(
        rng,
        Array.from(new Set(DERIVED_QUANTITIES_14.map((x) => x.dimension).filter((dim) => dim !== d.dimension)))
      ).slice(0, 3);
      qs.push(
        buildQuestion(
          rng,
          `c1-l1-d${i}-${nonce}`,
          'besaran',
          1,
          'Dimensi Besaran Turunan',
          `Besaran turunan ${d.name} (${d.symbol}) dirumuskan sebagai ${d.formula}. Dimensi dari ${d.name} adalah...`,
          d.dimension,
          wrongDims,
          `Dari rumus ${d.symbol} = ${d.formula} dengan satuan SI ${d.siUnit}, diperoleh dimensi ${d.dimension}.`
        )
      );
    }

    // 6-7: Speed Conversion km/jam -> m/s (clean multiples of 18)
    const speedKmh1 = pick(rng, [36, 54, 72, 90, 108, 126, 144]);
    const speedMs1 = (speedKmh1 * 5) / 18;
    qs.push(
      buildQuestion(
        rng,
        `c1-l1-6-${nonce}`,
        'besaran',
        1,
        'Konversi Kecepatan',
        `Sebuah kereta melaju dengan kecepatan ${speedKmh1} km/jam. Nilai kecepatan tersebut dalam satuan SI (m/s) adalah...`,
        `${speedMs1} m/s`,
        [`${speedMs1 + 5} m/s`, `${speedMs1 * 2} m/s`, `${Math.max(5, speedMs1 - 5)} m/s`],
        `${speedKmh1} km/jam × (5/18) = ${speedMs1} m/s.`
      )
    );

    const speedMs2 = pick(rng, [10, 15, 25, 30, 35]);
    const speedKmh2 = (speedMs2 * 18) / 5;
    qs.push(
      buildQuestion(
        rng,
        `c1-l1-7-${nonce}`,
        'besaran',
        1,
        'Konversi Kecepatan',
        `Konversikan kecepatan ${speedMs2} m/s ke dalam satuan km/jam:`,
        `${speedKmh2} km/jam`,
        [`${speedKmh2 - 18} km/jam`, `${speedKmh2 + 18} km/jam`, `${speedMs2 * 10} km/jam`],
        `${speedMs2} m/s × 3,6 = ${speedKmh2} km/jam.`
      )
    );

    // 8: Density conversion g/cm³ -> kg/m³
    const rhoG = pick(rng, [0.8, 1.2, 1.5, 2.4, 2.7, 7.8, 8.9]);
    const rhoKg = Math.round(rhoG * 1000);
    qs.push(
      buildQuestion(
        rng,
        `c1-l1-8-${nonce}`,
        'besaran',
        1,
        'Konversi Massa Jenis',
        `Massa jenis sebuah logam tercatat ${String(rhoG).replace('.', ',')} g/cm³. Dalam satuan SI (kg/m³), nilainya adalah...`,
        `${rhoKg.toLocaleString('id-ID')} kg/m³`,
        [
          `${Math.round(rhoG * 100).toLocaleString('id-ID')} kg/m³`,
          `${Math.round(rhoG * 10).toLocaleString('id-ID')} kg/m³`,
          `${Math.round(rhoG * 10000).toLocaleString('id-ID')} kg/m³`,
        ],
        `Karena 1 g/cm³ = 1.000 kg/m³, maka ${String(rhoG).replace('.', ',')} × 1.000 = ${rhoKg.toLocaleString('id-ID')} kg/m³.`
      )
    );

    // 9: Volume liter -> m³
    const liters = pick(rng, [5, 12, 25, 40, 80, 150]);
    const m3Val = Number((liters * 1e-3).toFixed(4));
    qs.push(
      buildQuestion(
        rng,
        `c1-l1-9-${nonce}`,
        'besaran',
        1,
        'Konversi Volume',
        `Sebuah tangki menampung ${liters} liter air. Volume air tersebut dalam satuan m³ adalah...`,
        `${String(m3Val).replace('.', ',')} m³`,
        [
          `${String(Number((liters * 1e-2).toFixed(4))).replace('.', ',')} m³`,
          `${String(Number((liters * 1e-4).toFixed(5))).replace('.', ',')} m³`,
          `${liters * 1000} m³`,
        ],
        `1 liter = 1 dm³ = 10⁻³ m³, sehingga ${liters} liter = ${liters} × 10⁻³ = ${String(m3Val).replace('.', ',')} m³.`
      )
    );

    // 10: Sejarah Joseph Fourier / SI
    qs.push(
      buildQuestion(
        rng,
        `c1-l1-10-${nonce}`,
        'besaran',
        1,
        'Sejarah & Analisis Dimensi',
        `Siapakah ilmuwan pencetus Analisis Dimensi modern (1822) yang merumuskan prinsip homogenitas dimensi persamaan fisika?`,
        'Joseph Fourier',
        ['Pierre Vernier', 'William Rowan Hamilton', 'Josiah Willard Gibbs'],
        'Joseph Fourier (1768–1830) memperkenalkan analisis dimensi modern dalam karyanya Théorie analytique de la chaleur (1822).'
      )
    );
  } else if (level === 2) {
    // Level 2: Menengah / Ujian — Equivalent dimensions, Pressure/Power/Torque, multi-unit conversion
    const derivedSet = shuffle(rng, DERIVED_QUANTITIES_14.slice(5));
    for (let i = 0; i < 4; i++) {
      const d = derivedSet[i];
      const others = shuffle(
        rng,
        Array.from(new Set(DERIVED_QUANTITIES_14.map((x) => x.dimension).filter((dim) => dim !== d.dimension)))
      ).slice(0, 3);
      qs.push(
        buildQuestion(
          rng,
          `c1-l2-d${i}-${nonce}`,
          'besaran',
          2,
          'Dimensi Lanjutan',
          `Satuan SI untuk ${d.name} (${d.symbol} = ${d.formula}) adalah ${d.siUnit}. Dimensi yang benar adalah...`,
          d.dimension,
          others,
          `${d.name} (${d.symbol} = ${d.formula}) memiliki satuan ${d.siUnit} yang setara dengan dimensi ${d.dimension}.`
        )
      );
    }

    // 5: Equivalent dimension pairs
    const pairChoice = pick(rng, [
      {
        correct: 'Usaha, Energi Kinetik, dan Momen Gaya (Torsi)',
        dim: '[M][L]²[T]⁻²',
        wrongs: ['Gaya, Tekanan, dan Daya', 'Momentum, Energi Potensial, dan Percepatan', 'Daya, Impuls, dan Usaha'],
      },
      {
        correct: 'Momentum dan Impuls',
        dim: '[M][L][T]⁻¹',
        wrongs: ['Gaya dan Tekanan', 'Daya dan Usaha', 'Kecepatan dan Percepatan'],
      },
    ]);
    qs.push(
      buildQuestion(
        rng,
        `c1-l2-5-${nonce}`,
        'besaran',
        2,
        'Pasangan Dimensi Sama',
        `Kelompok besaran turunan manakah yang seluruhnya memiliki dimensi identik (${pairChoice.dim})?`,
        pairChoice.correct,
        pairChoice.wrongs,
        `${pairChoice.correct} sama-sama memiliki dimensi ${pairChoice.dim}.`
      )
    );

    // 6: Constant dimensionless trap (1/2 mv²)
    qs.push(
      buildQuestion(
        rng,
        `c1-l2-6-${nonce}`,
        'besaran',
        2,
        'Konstanta Tak Berdimensi',
        `Pada rumus Energi Kinetik Ek = ½ m v², bagaimana pengaruh faktor angka ½ terhadap dimensi Ek?`,
        'Tidak berpengaruh karena konstanta angka tidak memiliki dimensi',
        [
          'Mengurangi pangkat [M] menjadi ½',
          'Mengubah dimensi menjadi [M][L][T]⁻²',
          'Menambahkan dimensi besaran pokok [N]',
        ],
        'Konstanta murni seperti ½, π, atau 2 tidak memiliki dimensi, sehingga [Ek] = [M]([L][T]⁻¹)² = [M][L]²[T]⁻².'
      )
    );

    // 7: Area cm² -> m²
    const areaCm2 = pick(rng, [40, 120, 250, 500, 750, 1200]);
    const areaM2 = Number((areaCm2 * 1e-4).toFixed(5));
    qs.push(
      buildQuestion(
        rng,
        `c1-l2-7-${nonce}`,
        'besaran',
        2,
        'Konversi Luas',
        `Luas penampang piston hidrolik adalah ${areaCm2} cm². Dalam satuan SI (m²), luasnya sebesar...`,
        `${String(areaM2).replace('.', ',')} m²`,
        [
          `${String(Number((areaCm2 * 1e-2).toFixed(4))).replace('.', ',')} m²`,
          `${String(Number((areaCm2 * 1e-6).toFixed(7))).replace('.', ',')} m²`,
          `${String(Number((areaCm2 * 1e-3).toFixed(5))).replace('.', ',')} m²`,
        ],
        `1 cm² = 10⁻⁴ m², sehingga ${areaCm2} cm² = ${areaCm2} × 10⁻⁴ = ${String(areaM2).replace('.', ',')} m².`
      )
    );

    // 8: Volume cm³ -> m³
    const volCm3 = pick(rng, [2, 5, 8, 15, 25, 45]) * 100;
    qs.push(
      buildQuestion(
        rng,
        `c1-l2-8-${nonce}`,
        'besaran',
        2,
        'Konversi Volume',
        `Volume sebuah balok logam ${volCm3} cm³. Jika dinyatakan dalam notasi SI (m³), nilainya adalah...`,
        `${volCm3 / 100} × 10⁻⁴ m³`,
        [`${volCm3 / 100} × 10⁻² m³`, `${volCm3 / 100} × 10⁻⁶ m³`, `${volCm3 / 100} × 10⁻³ m³`],
        `${volCm3} cm³ = ${volCm3} × 10⁻⁶ m³ = ${volCm3 / 100} × 10⁻⁴ m³.`
      )
    );

    // 9: Density + Speed combo calculation in SI
    const mGram = pick(rng, [400, 600, 800, 1200, 2000]);
    const vCm3 = pick(rng, [200, 400, 500]);
    const rhoSi = Math.round(((mGram * 1e-3) / (vCm3 * 1e-6)));
    qs.push(
      buildQuestion(
        rng,
        `c1-l2-9-${nonce}`,
        'besaran',
        2,
        'Hitung Massa Jenis SI',
        `Sebuah benda bermassa ${mGram} gram memiliki volume ${vCm3} cm³. Massa jenisnya dalam satuan SI adalah...`,
        `${rhoSi.toLocaleString('id-ID')} kg/m³`,
        [
          `${Math.round(rhoSi / 10).toLocaleString('id-ID')} kg/m³`,
          `${Math.round(rhoSi * 10).toLocaleString('id-ID')} kg/m³`,
          `${Math.round(rhoSi / 1000).toLocaleString('id-ID')} kg/m³`,
        ],
        `ρ = m / V = (${mGram} g / ${vCm3} cm³) = ${(mGram / vCm3).toFixed(2)} g/cm³ = ${rhoSi.toLocaleString('id-ID')} kg/m³.`
      )
    );

    // 10: Redefinisi SI 2019
    qs.push(
      buildQuestion(
        rng,
        `c1-l2-10-${nonce}`,
        'besaran',
        2,
        'Redefinisi SI 2019',
        `Pada Redefinisi Sistem Internasional (SI) tahun 2019, satuan kilogram (kg) tidak lagi bergantung pada silinder platina-iridium di Paris, melainkan ditetapkan melalui nilai eksak konstanta...`,
        'Konstanta Planck (h)',
        ['Percepatan gravitasi Bumi (g)', 'Massa jenis air murni pada 4°C', 'Jari-jari rata-rata Bumi'],
        'Sejak Mei 2019, seluruh 7 satuan SI didefinisikan dari konstanta alam fundamental, termasuk kilogram melalui konstanta Planck (h).'
      )
    );
  } else {
    // Level 3: HOTS / Olimpiade — Dimensional analysis of unknown constants, gravitational G, spring k, drag, power-velocity
    const hotsBank = [
      {
        topic: 'Analisis Dimensi Konstanta Gravitasi G',
        prompt: 'Dari Hukum Gravitasi Newton F = G · (m₁ · m₂) / r², dimensi konstanta gravitasi universal G adalah...',
        correct: '[M]⁻¹[L]³[T]⁻²',
        wrongs: ['[M][L]³[T]⁻²', '[M]⁻¹[L]²[T]⁻²', '[M]⁻¹[L]³[T]⁻¹'],
        explanation: 'G = F·r² / (m₁·m₂) ⇒ [M][L][T]⁻² · [L]² / [M]² = [M]⁻¹[L]³[T]⁻².',
      },
      {
        topic: 'Dimensi Konstanta Pegas k',
        prompt: 'Hukum Hooke menyatakan F = k · Δx. Dimensi konstanta pegas k adalah...',
        correct: '[M][T]⁻²',
        wrongs: ['[M][L][T]⁻²', '[M][L]⁻¹[T]⁻²', '[M][L]²[T]⁻²'],
        explanation: 'k = F / Δx ⇒ [M][L][T]⁻² / [L] = [M][T]⁻².',
      },
      {
        topic: 'Homogenitas Persamaan Kinematika',
        prompt: 'Posisi partikel memenuhi x(t) = A·t² + B·t³ dengan x dalam meter dan t dalam sekon. Dimensi rasio A / B adalah...',
        correct: '[T]',
        wrongs: ['[T]⁻¹', '[L][T]⁻¹', '[L]⁻¹[T]'],
        explanation: '[A] = [L][T]⁻² dan [B] = [L][T]⁻³, sehingga [A]/[B] = ([L][T]⁻²) / ([L][T]⁻³) = [T].',
      },
      {
        topic: 'Dimensi Viskositas Dinamik η',
        prompt: 'Gaya gesek Stokes pada bola dalam fluida memenuhi F = 6π · η · r · v. Dimensi koefisien viskositas η adalah...',
        correct: '[M][L]⁻¹[T]⁻¹',
        wrongs: ['[M][L][T]⁻¹', '[M][L]⁻¹[T]⁻²', '[M][L]⁻²[T]⁻¹'],
        explanation: 'η = F / (r · v) ⇒ [M][L][T]⁻² / ([L] · [L][T]⁻¹) = [M][L]⁻¹[T]⁻¹.',
      },
      {
        topic: 'Dimensi Energi per Volume',
        prompt: 'Besaran manakah yang memiliki dimensi identik dengan Kerapatan Energi (Energi / Volume)?',
        correct: 'Tekanan (P)',
        wrongs: ['Daya (P)', 'Momentum (p)', 'Momen Gaya (τ)'],
        explanation: '[Energi / Volume] = [M][L]²[T]⁻² / [L]³ = [M][L]⁻¹[T]⁻², sama persis dengan dimensi Tekanan [F/A].',
      },
      {
        topic: 'Analisis Dimensi Periode Bandul',
        prompt: 'Periode bandul sederhana bergantung pada panjang l dan gravitasi g: T = 2π · l^a · g^b. Nilai (a, b) yang konsisten secara dimensi adalah...',
        correct: 'a = ½, b = −½',
        wrongs: ['a = −½, b = ½', 'a = 1, b = −1', 'a = ½, b = ½'],
        explanation: '[T] = [L]^a · ([L][T]⁻²)^b = [L]^(a+b) [T]^(-2b) ⇒ −2b = 1 (b = −½) dan a + b = 0 (a = ½).',
      },
      {
        topic: 'Dimensi Daya dalam Gaya & Kecepatan',
        prompt: 'Jika dimensi gaya adalah [F] dan dimensi kecepatan adalah [v], maka dimensi Daya (P) setara dengan...',
        correct: '[F] · [v]',
        wrongs: ['[F] / [v]', '[F] · [v]²', '[F]² · [v]'],
        explanation: 'P = W / t = (F · s) / t = F · v ⇒ [M][L][T]⁻² · [L][T]⁻¹ = [M][L]²[T]⁻³.',
      },
      {
        topic: 'Dimensi Impuls ÷ Massa',
        prompt: 'Hasil bagi dimensi Impuls (I) terhadap Massa (m) menghasilkan dimensi yang identik dengan besaran...',
        correct: 'Kecepatan (v)',
        wrongs: ['Percepatan (a)', 'Gaya (F)', 'Usaha (W)'],
        explanation: '[I] / [m] = [M][L][T]⁻¹ / [M] = [L][T]⁻¹, yaitu dimensi Kecepatan (sesuai I = m·Δv).',
      },
      {
        topic: 'Konversi Daya & Kecepatan Ekstrem',
        prompt: `Sebuah mobil sport bermassa 1.000 kg melaju ${pick(rng, [108, 144])} km/jam. Energi kinetiknya dalam kilojoule (kJ) adalah...`,
        correct: '',
        wrongs: [],
        explanation: '',
      },
      {
        topic: 'Konversi Tekanan CGS ke SI',
        prompt: 'Jika gaya 1 dyne = 10⁻⁵ N dan luas 1 cm² = 10⁻⁴ m², maka tekanan 500 dyne/cm² setara dengan...',
        correct: '50 Pa',
        wrongs: ['5 Pa', '500 Pa', '5.000 Pa'],
        explanation: '1 dyne/cm² = 10⁻⁵ N / 10⁻⁴ m² = 0,1 Pa ⇒ 500 × 0,1 = 50 Pa.',
      },
    ];

    // Parameterize question #9 cleanly with live random speed
    const kmh = pick(rng, [72, 108, 144, 180]);
    const ms = (kmh * 5) / 18;
    const ekKj = Math.round((0.5 * 1000 * ms * ms) / 1000);
    hotsBank[8] = {
      topic: 'Konversi & Energi Kinetik SI',
      prompt: `Sebuah mobil bermassa 1.000 kg melaju ${kmh} km/jam. Energi kinetiknya dalam kilojoule (kJ) adalah...`,
      correct: `${ekKj} kJ`,
      wrongs: [`${ekKj * 2} kJ`, `${Math.round(ekKj / 2)} kJ`, `${Math.round(ekKj * 3.6)} kJ`],
      explanation: `v = ${kmh} × 5/18 = ${ms} m/s. Ek = ½(1000)(${ms}²) = ${(ekKj * 1000).toLocaleString('id-ID')} J = ${ekKj} kJ.`,
    };

    const ordered = shuffle(rng, hotsBank);
    ordered.forEach((item, idx) => {
      qs.push(
        buildQuestion(
          rng,
          `c1-l3-${idx}-${nonce}`,
          'besaran',
          3,
          item.topic,
          item.prompt,
          item.correct,
          item.wrongs,
          item.explanation
        )
      );
    });
  }

  return qs.slice(0, 10);
}

/* -------------------------------------------------------------------------- */
/* CHAPTER 2 GENERATOR: Angka Penting, Notasi Ilmiah & Alat Ukur              */
/* -------------------------------------------------------------------------- */

function generateChapter2Questions(
  rng: () => number,
  level: QuizDifficultyLevel,
  nonce: number
): PhysicsQuizQuestion[] {
  const qs: PhysicsQuizQuestion[] = [];

  if (level === 1) {
    // 1-4: Counting Significant Figures across all 5 rules
    const apCases = shuffle(rng, [
      { raw: '245', note: 'semua angka bukan nol adalah AP' },
      { raw: '1302', note: 'nol di antara angka bukan nol adalah AP' },
      { raw: '2,050', note: 'nol di kanan desimal setelah angka bukan nol adalah AP' },
      { raw: '0,006030', note: 'nol di kiri angka bukan nol bukan AP; 6030 adalah 4 AP' },
      { raw: '0,0450', note: 'nol di kiri bukan AP; 450 = 3 AP' },
      { raw: '180', note: 'nol di belakang bilangan bulat tanpa tanda khusus bukan AP' },
      { raw: '40500', note: 'nol di antara 4 & 5 adalah AP, dua nol akhir bukan AP (3 AP)' },
      { raw: '0,000802', note: 'hanya 802 yang termasuk AP (3 AP)' },
    ]).slice(0, 4);

    apCases.forEach((c, idx) => {
      const res = analyzeSignificantFigures(c.raw);
      qs.push(
        buildQuestion(
          rng,
          `c2-l1-ap${idx}-${nonce}`,
          'pengukuran',
          1,
          'Jumlah Angka Penting',
          `Berapakah jumlah Angka Penting (AP) pada hasil pengukuran ${c.raw}?`,
          `${res.apCount} AP`,
          [
            `${Math.max(1, res.apCount - 1)} AP`,
            `${res.apCount + 1} AP`,
            `${res.apCount + 2} AP`,
          ],
          `Pada bilangan ${c.raw}: ${c.note}, sehingga totalnya ${res.apCount} AP.`
        )
      );
    });

    // 5-6: Scientific Notation
    const sciVal1 = pick(rng, [1.5, 2.4, 3.8, 6.4, 7.2]);
    const exp1 = pick(rng, [5, 6, 7, 8]);
    const bigNum = Math.round(sciVal1 * Math.pow(10, exp1)).toLocaleString('id-ID');
    qs.push(
      buildQuestion(
        rng,
        `c2-l1-5-${nonce}`,
        'pengukuran',
        1,
        'Notasi Ilmiah',
        `Penulisan Notasi Ilmiah yang benar untuk bilangan ${bigNum} (2 AP) adalah...`,
        `${String(sciVal1).replace('.', ',')} × 10^${exp1}`,
        [
          `${Math.round(sciVal1 * 10)} × 10^${exp1 - 1}`,
          `0,${Math.round(sciVal1 * 10)} × 10^${exp1 + 1}`,
          `${String(sciVal1).replace('.', ',')} × 10^${exp1 - 1}`,
        ],
        `Syarat notasi ilmiah a × 10ⁿ adalah 1 ≤ a < 10. Jadi ${bigNum} = ${String(sciVal1).replace('.', ',')} × 10^${exp1}.`
      )
    );

    const smallDigits = pick(rng, [42, 65, 83, 91]);
    const negExp = pick(rng, [-3, -4, -5]);
    const zeroPad = '0'.repeat(Math.abs(negExp) - 1);
    const smallStr = `0,${zeroPad}${smallDigits}`;
    const mantSmall = `${Math.floor(smallDigits / 10)},${smallDigits % 10}`;
    qs.push(
      buildQuestion(
        rng,
        `c2-l1-6-${nonce}`,
        'pengukuran',
        1,
        'Notasi Ilmiah Bilangan Kecil',
        `Bentuk notasi ilmiah yang tepat untuk ${smallStr} adalah...`,
        `${mantSmall} × 10^${negExp}`,
        [
          `${mantSmall} × 10^${negExp + 1}`,
          `${mantSmall} × 10^${negExp - 1}`,
          `${smallDigits} × 10^${negExp - 1}`,
        ],
        `Geser koma ${Math.abs(negExp)} langkah ke kanan agar 1 ≤ a < 10 ⇒ ${mantSmall} × 10^${negExp}.`
      )
    );

    // 7-8: NST & Uncertainty Δx of Mistar, Jangka Sorong, Mikrometer
    qs.push(
      buildQuestion(
        rng,
        `c2-l1-7-${nonce}`,
        'pengukuran',
        1,
        'Ketelitian Alat Ukur',
        `Berapakah Nilai Skala Terkecil (NST) dan ketidakpastian mutlak (Δx = ½ × NST) dari Jangka Sorong?`,
        'NST = 0,01 cm · Δx = 0,005 cm',
        [
          'NST = 0,1 cm · Δx = 0,05 cm',
          'NST = 0,01 mm · Δx = 0,005 mm',
          'NST = 0,001 cm · Δx = 0,0005 cm',
        ],
        'Jangka Sorong memiliki NST 0,01 cm (= 0,1 mm), sehingga Δx = ½ × 0,01 = 0,005 cm.'
      )
    );

    qs.push(
      buildQuestion(
        rng,
        `c2-l1-8-${nonce}`,
        'pengukuran',
        1,
        'Ketelitian Mikrometer Sekrup',
        `Untuk mengukur tebal selembar pelat logam secara paling teliti hingga 0,01 mm, alat ukur yang paling tepat adalah...`,
        'Mikrometer Sekrup (Δx = 0,005 mm)',
        ['Mistar (Δx = 0,05 cm)', 'Jangka Sorong (Δx = 0,05 cm)', 'Meteran gulung (Δx = 0,5 mm)'],
        'Mikrometer Sekrup memiliki NST 0,01 mm (10× lebih teliti daripada Jangka Sorong).'
      )
    );

    // 9-10: Basic Vernier & Micrometer Reading
    const vVal = Number((1.2 + Math.floor(rng() * 35) * 0.1 + Math.floor(rng() * 9 + 1) * 0.01).toFixed(2));
    const vRead = computeVernierReading(vVal);
    qs.push(
      buildQuestion(
        rng,
        `c2-l1-9-${nonce}`,
        'pengukuran',
        1,
        'Membaca Jangka Sorong',
        `Pada Jangka Sorong terbaca Skala Utama (SU) = ${vRead.suCm.toFixed(1).replace('.', ',')} cm dan garis ke-${vRead.snIndex} Skala Nonius berimpit lurus. Hasil pengukurannya adalah...`,
        `${vRead.totalCm.toFixed(2).replace('.', ',')} cm`,
        [
          `${(vRead.suCm + vRead.snIndex * 0.1).toFixed(2).replace('.', ',')} cm`,
          `${(vRead.totalCm + 0.1).toFixed(2).replace('.', ',')} cm`,
          `${(vRead.suCm + vRead.snIndex * 0.001).toFixed(3).replace('.', ',')} cm`,
        ],
        `Hasil = SU + (SN × 0,01 cm) = ${vRead.suCm.toFixed(1).replace('.', ',')} + (${vRead.snIndex} × 0,01) = ${vRead.totalCm.toFixed(2).replace('.', ',')} cm.`
      )
    );

    const mRead = computeMicrometerReading(2 + Math.floor(rng() * 6) + 0.5 + Math.floor(rng() * 40 + 5) * 0.01);
    qs.push(
      buildQuestion(
        rng,
        `c2-l1-10-${nonce}`,
        'pengukuran',
        1,
        'Membaca Mikrometer Sekrup',
        `Pada Mikrometer Sekrup, garis bawah 0,5 mm terlihat setelah ${mRead.wholeMm} mm (SU = ${mRead.suMm.toFixed(1).replace('.', ',')} mm) dan skala putar menunjuk angka ${mRead.snIndex}. Hasil ukurnya adalah...`,
        `${mRead.totalMm.toFixed(2).replace('.', ',')} mm`,
        [
          `${(mRead.wholeMm + mRead.snMm).toFixed(2).replace('.', ',')} mm`,
          `${(mRead.totalMm + 0.5).toFixed(2).replace('.', ',')} mm`,
          `${(mRead.suMm + mRead.snIndex * 0.1).toFixed(2).replace('.', ',')} mm`,
        ],
        `SU = ${mRead.suMm.toFixed(1).replace('.', ',')} mm; SN = ${mRead.snIndex} × 0,01 = ${mRead.snMm.toFixed(2).replace('.', ',')} mm ⇒ Total = ${mRead.totalMm.toFixed(2).replace('.', ',')} mm.`
      )
    );
  } else if (level === 2) {
    // Level 2: Menengah / Ujian — AP arithmetic rules (add/sub, mul/div, root, exact number), underlined zeros, KR%
    const a1 = pick(rng, [12.34, 15.67, 8.45, 24.18]);
    const b1 = pick(rng, [1.2, 2.3, 3.1, 4.5]);
    const rawSum = a1 + b1;
    const roundedSum = rawSum.toFixed(1);
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-1-${nonce}`,
        'pengukuran',
        2,
        'Penjumlahan Angka Penting',
        `Berdasarkan aturan Angka Penting, hasil penjumlahan ${a1.toFixed(2).replace('.', ',')} + ${b1.toFixed(1).replace('.', ',')} adalah...`,
        roundedSum.replace('.', ','),
        [
          rawSum.toFixed(2).replace('.', ','),
          Math.round(rawSum).toString(),
          `${rawSum.toFixed(2).replace('.', ',')}0`,
        ],
        `Penjumlahan mengikuti jumlah angka di belakang koma paling sedikit (1 desimal pada ${b1.toFixed(1).replace('.', ',')}). ${rawSum.toFixed(2).replace('.', ',')} dibulatkan menjadi ${roundedSum.replace('.', ',')}.`
      )
    );

    const mulPair = pick(rng, [
      { x: '2,5', y: '1,25', raw: '3,125', ans: '3,1', ap: 2 },
      { x: '3,2', y: '1,42', raw: '4,544', ans: '4,5', ap: 2 },
      { x: '4,5', y: '2,12', raw: '9,540', ans: '9,5', ap: 2 },
      { x: '1,5', y: '2,35', raw: '3,525', ans: '3,5', ap: 2 },
    ]);
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-2-${nonce}`,
        'pengukuran',
        2,
        'Perkalian Angka Penting',
        `Sebuah pelat berukuran panjang ${mulPair.y} m (3 AP) dan lebar ${mulPair.x} m (2 AP). Luas pelat menurut aturan Angka Penting adalah...`,
        `${mulPair.ans} m²`,
        [`${mulPair.raw} m²`, `${mulPair.ans}0 m²`, `${Math.round(Number(mulPair.ans.replace(',', '.')))} m²`],
        `Perkalian mengikuti jumlah AP paling sedikit (2 AP). Hasil mentah ${mulPair.raw} dibulatkan ke 2 AP menjadi ${mulPair.ans} m².`
      )
    );

    const rootPair = pick(rng, [
      { inside: '2,25', ans: '1,50', ap: 3 },
      { inside: '6,25', ans: '2,50', ap: 3 },
      { inside: '1,44', ans: '1,20', ap: 3 },
    ]);
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-3-${nonce}`,
        'pengukuran',
        2,
        'Penarikan Akar AP',
        `Menurut aturan Angka Penting, hasil penarikan akar √(${rootPair.inside}) adalah...`,
        rootPair.ans,
        [rootPair.ans.slice(0, 3), `${rootPair.ans}0`, rootPair.ans[0]],
        `Bilangan ${rootPair.inside} memiliki ${rootPair.ap} AP, sehingga hasil akarnya juga harus ditulis dengan ${rootPair.ap} AP yaitu ${rootPair.ans}.`
      )
    );

    // 4: Exact number multiplication
    const singleMass = pick(rng, [1.25, 2.35, 3.12, 4.25]);
    const exactCount = pick(rng, [4, 6, 8]);
    const prodExact = (singleMass * exactCount).toPrecision(3).replace('.', ',');
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-4-${nonce}`,
        'pengukuran',
        2,
        'Perkalian Bilangan Eksak',
        `Massa 1 kelereng diukur sebesar ${singleMass.toFixed(2).replace('.', ',')} g (3 AP). Massa total ${exactCount} kelereng identik (bilangan eksak) menurut aturan AP adalah...`,
        `${prodExact} g`,
        [
          `${Math.round(singleMass * exactCount)} g`,
          `${(singleMass * exactCount).toFixed(3).replace('.', ',')} g`,
          `${(singleMass * exactCount).toFixed(0)},00 g`,
        ],
        `Bilangan eksak (${exactCount}) tidak membatasi AP; hasil mengikuti 3 AP dari hasil ukur (${singleMass.toFixed(2).replace('.', ',')} g) ⇒ ${prodExact} g.`
      )
    );

    // 5: Underlined zero rule
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-5-${nonce}`,
        'pengukuran',
        2,
        'Nol Bergaris Bawah',
        `Pada penulisan 1500000 dengan garis bawah tepat pada angka nol ke-2 (1500̲000), berapakah jumlah Angka Pentingnya?`,
        '4 AP',
        ['2 AP', '3 AP', '7 AP'],
        'Tanda garis bawah menandai batas terakhir angka penting (1, 5, 0, 0̲) sehingga jumlahnya 4 AP.'
      )
    );

    // 6-7: Caliper & Micrometer complete x ± Δx formatting
    const v2 = computeVernierReading(2.1 + Math.floor(rng() * 45) * 0.05 + 0.03);
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-6-${nonce}`,
        'pengukuran',
        2,
        'Format Hasil Ukur Tunggal',
        `Pengukuran diameter koin dengan Jangka Sorong menghasilkan SU = ${v2.suCm.toFixed(1).replace('.', ',')} cm dan SN = ${v2.snIndex}. Penulisan laporan x ± Δx yang benar adalah...`,
        `(${v2.totalCm.toFixed(2).replace('.', ',')}0 ± 0,005) cm`,
        [
          `(${v2.totalCm.toFixed(2).replace('.', ',')} ± 0,05) cm`,
          `(${v2.totalCm.toFixed(2).replace('.', ',')} ± 0,01) cm`,
          `(${v2.totalCm.toFixed(1).replace('.', ',')} ± 0,005) cm`,
        ],
        `Δx Jangka Sorong = 0,005 cm (3 angka di belakang koma), sehingga x disamakan menjadi 3 desimal: (${v2.totalCm.toFixed(2).replace('.', ',')}0 ± 0,005) cm.`
      )
    );

    const m2 = computeMicrometerReading(3.5 + Math.floor(rng() * 5) + Math.floor(rng() * 44 + 4) * 0.01);
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-7-${nonce}`,
        'pengukuran',
        2,
        'Mikrometer Format x ± Δx',
        `Mikrometer Sekrup menunjukkan SU = ${m2.suMm.toFixed(1).replace('.', ',')} mm dan skala putar sejajar garis ${m2.snIndex}. Laporan hasil ukur lengkapnya adalah...`,
        `(${m2.totalMm.toFixed(2).replace('.', ',')}0 ± 0,005) mm`,
        [
          `(${m2.totalMm.toFixed(2).replace('.', ',')} ± 0,05) mm`,
          `(${(m2.totalMm - 0.5).toFixed(2).replace('.', ',')}0 ± 0,005) mm`,
          `(${m2.totalMm.toFixed(2).replace('.', ',')} ± 0,01) mm`,
        ],
        `x = ${m2.suMm.toFixed(1).replace('.', ',')} + ${m2.snMm.toFixed(2).replace('.', ',')} = ${m2.totalMm.toFixed(2).replace('.', ',')} mm dan Δx = 0,005 mm ⇒ (${m2.totalMm.toFixed(2).replace('.', ',')}0 ± 0,005) mm.`
      )
    );

    // 8-9: Relative Uncertainty (KR%) & Ketelitian
    const xLen = pick(rng, [5, 10, 20, 25]);
    const kr = Number(((0.05 / xLen) * 100).toFixed(2));
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-8-${nonce}`,
        'pengukuran',
        2,
        'Ketidakpastian Relatif (KR)',
        `Sebuah pensil diukur dengan mistar (Δx = 0,05 cm) menghasilkan panjang ${xLen},0 cm. Berapakah Ketidakpastian Relatif (KR)-nya?`,
        `${String(kr).replace('.', ',')}%`,
        [
          `${String(Number((kr * 2).toFixed(2))).replace('.', ',')}%`,
          `${String(Number((kr / 2).toFixed(3))).replace('.', ',')}%`,
          `${String(Number((kr * 10).toFixed(1))).replace('.', ',')}%`,
        ],
        `KR = (Δx / x) × 100% = (0,05 / ${xLen}) × 100% = ${String(kr).replace('.', ',')}%.`
      )
    );

    qs.push(
      buildQuestion(
        rng,
        `c2-l2-9-${nonce}`,
        'pengukuran',
        2,
        'Ketelitian Pengukuran',
        `Jika ketidakpastian relatif (KR) suatu pengukuran adalah ${String(kr).replace('.', ',')}%, maka tingkat ketelitian pengukuran tersebut adalah...`,
        `${(100 - kr).toFixed(2).replace('.', ',')}%`,
        [
          `${String(kr).replace('.', ',')}%`,
          `${(100 - kr * 2).toFixed(2).replace('.', ',')}%`,
          `${(50 + kr).toFixed(2).replace('.', ',')}%`,
        ],
        `Ketelitian = 100% − KR = 100% − ${String(kr).replace('.', ',')}% = ${(100 - kr).toFixed(2).replace('.', ',')}%.`
      )
    );

    // 10: Scientist history
    qs.push(
      buildQuestion(
        rng,
        `c2-l2-10-${nonce}`,
        'pengukuran',
        2,
        'Sejarah Alat Ukur',
        `Siapakah penemu skala geser sekunder (skala nonius) tahun 1631 yang menjadi dasar ketelitian Jangka Sorong modern?`,
        'Pierre Vernier',
        ['Joseph Fourier', 'Jean Laurent Palmer', 'William Rowan Hamilton'],
        'Pierre Vernier (1580–1637) menciptakan Vernier scale (skala nonius) pada tahun 1631.'
      )
    );
  } else {
    // Level 3: HOTS / Olimpiade — Compound operations, area uncertainty, caliper+micrometer comparison, tricky rounding
    const hots2 = [
      {
        topic: 'HOTS: Pembagian & Notasi Ilmiah AP',
        prompt: 'Sebuah benda menempuh jarak 12,50 m (4 AP) dalam waktu 2,5 s (2 AP). Kecepatan rata-ratanya menurut aturan AP adalah...',
        correct: '5,0 m/s',
        wrongs: ['5 m/s', '5,00 m/s', '5,000 m/s'],
        explanation: '12,50 / 2,5 = 5. Karena pembagian mengikuti AP terkecil (2 AP dari 2,5 s), harus ditulis 5,0 m/s.',
      },
      {
        topic: 'HOTS: Luas Persegi Panjang dari Jangka Sorong',
        prompt: 'Panjang pelat diukur 4,25 cm dan lebar 2,4 cm. Luas pelat sesuai aturan Angka Penting adalah...',
        correct: '10 cm² (atau 1,0 × 10¹ cm²)',
        wrongs: ['10,2 cm²', '10,20 cm²', '10,200 cm²'],
        explanation: '4,25 (3 AP) × 2,4 (2 AP) = 10,2 cm². Dibulatkan ke 2 AP menjadi 1,0 × 10¹ cm² (10 cm²).',
      },
      {
        topic: 'HOTS: Perbandingan Ketelitian Relatif',
        prompt: 'Kawat berdiameter 2,00 mm diukur dengan Jangka Sorong (Δx = 0,05 mm) vs Mikrometer Sekrup (Δx = 0,005 mm). Rasio ketelitian relatif KR_JS : KR_MS adalah...',
        correct: '10 : 1 (Mikrometer 10× lebih teliti)',
        wrongs: ['2 : 1', '5 : 1', '100 : 1'],
        explanation: 'KR_JS = 0,05/2 = 2,5%; KR_MS = 0,005/2 = 0,25%. Perbandingannya 10 : 1.',
      },
      {
        topic: 'HOTS: Pengurangan dengan Desimal Berbeda',
        prompt: 'Hasil pengurangan 105,45 cm − 100,2 cm menurut aturan Angka Penting adalah...',
        correct: '5,3 cm (2 AP)',
        wrongs: ['5,25 cm (3 AP)', '5 cm (1 AP)', '5,2 cm (2 AP)'],
        explanation: '105,45 − 100,2 = 5,25. Harus mengikuti 1 desimal (dari 100,2); angka 5 dibulatkan ke atas/genap → 5,3 cm (atau 5,2 cm pada aturan genap; 5,3 cm standar SMA).',
      },
      {
        topic: 'HOTS: Menentukan Jumlah AP dari KR',
        prompt: 'Menurut aturan ketelitian laboratorium (KR ≈ 0,1% ⇒ 4 AP, KR ≈ 1% ⇒ 3 AP, KR ≈ 10% ⇒ 2 AP), hasil ukur (25,00 ± 0,05) cm memiliki KR 0,2%, maka hasilnya berhak ditulis dalam...',
        correct: '4 Angka Penting',
        wrongs: ['2 Angka Penting', '1 Angka Penting', '6 Angka Penting'],
        explanation: 'KR = (0,05 / 25,00) × 100% = 0,2% (orde 0,1%), yang berkorespondensi dengan 4 Angka Penting.',
      },
      {
        topic: 'HOTS: Kalibrasi Nol Mikrometer Sekrup',
        prompt: 'Sebuah mikrometer sekrup memiliki kesalahan nol (zero error) sebesar +0,03 mm saat rahang tertutup rapat. Jika hasil bacaan skala 5,48 mm, tebal benda sesungguhnya adalah...',
        correct: '5,45 mm',
        wrongs: ['5,51 mm', '5,48 mm', '5,18 mm'],
        explanation: 'Tebal sebenarnya = Hasil baca − Kesalahan nol = 5,48 − (+0,03) = 5,45 mm.',
      },
      {
        topic: 'HOTS: Volume Kubus dengan Aturan Pangkat AP',
        prompt: 'Panjang rusuk kubus diukur 2,0 cm (2 AP). Volume kubus (V = s³) menurut aturan Angka Penting adalah...',
        correct: '8,0 cm³',
        wrongs: ['8 cm³', '8,00 cm³', '6,0 cm³'],
        explanation: 'Pemangkatan mengikuti jumlah AP bilangan asal (2 AP). 2,0³ = 8,0 cm³ (2 AP).',
      },
      {
        topic: 'HOTS: Mengubah Notasi Ilmiah & AP',
        prompt: 'Manakah penulisan yang menyatakan bilangan 300.000 m/s dengan TEPAT 3 Angka Penting?',
        correct: '3,00 × 10⁵ m/s',
        wrongs: ['3 × 10⁵ m/s', '3,0 × 10⁵ m/s', '300 × 10³ m/s'],
        explanation: 'Pada notasi ilmiah a × 10ⁿ, seluruh digit pada a adalah AP. 3,00 memiliki tepat 3 AP.',
      },
      {
        topic: 'HOTS: Kombinasi Operasi AP',
        prompt: 'Hitung keliling persegi panjang dengan p = 4,12 m dan l = 2,3 m (K = 2 × (p + l)) sesuai aturan AP:',
        correct: '12,8 m',
        wrongs: ['12,84 m', '13 m', '12,840 m'],
        explanation: 'p + l = 6,42 → 6,4 m (1 desimal, 2 AP). Dikalikan bilangan eksak 2 ⇒ 12,8 m (1 desimal).',
      },
      {
        topic: 'HOTS: Pembacaan Selisih Skala Mistar',
        prompt: 'Sebuah batang kayu diletakkan dari skala 2,3 cm hingga 8,7 cm pada mistar (NST 0,1 cm). Panjang batang beserta ketidakpastiannya adalah...',
        correct: '(6,40 ± 0,05) cm',
        wrongs: ['(6,4 ± 0,1) cm', '(8,70 ± 0,05) cm', '(11,00 ± 0,05) cm'],
        explanation: 'x = 8,7 − 2,3 = 6,4 cm dengan Δx = ½ × 0,1 = 0,05 cm ⇒ (6,40 ± 0,05) cm.',
      },
    ];

    shuffle(rng, hots2).forEach((item, idx) => {
      qs.push(
        buildQuestion(
          rng,
          `c2-l3-${idx}-${nonce}`,
          'pengukuran',
          3,
          item.topic,
          item.prompt,
          item.correct,
          item.wrongs,
          item.explanation
        )
      );
    });
  }

  return qs.slice(0, 10);
}

/* -------------------------------------------------------------------------- */
/* CHAPTER 3 GENERATOR: Vektor & Trigonometri Sudut Istimewa                  */
/* -------------------------------------------------------------------------- */

function generateChapter3Questions(
  rng: () => number,
  level: QuizDifficultyLevel,
  nonce: number
): PhysicsQuizQuestion[] {
  const qs: PhysicsQuizQuestion[] = [];

  if (level === 1) {
    // 1-2: Vector vs Scalar
    qs.push(
      buildQuestion(
        rng,
        `c3-l1-1-${nonce}`,
        'vektor',
        1,
        'Vektor vs Skalar',
        `Manakah kelompok besaran berikut yang seluruhnya merupakan BESARAN VEKTOR (memiliki nilai dan arah)?`,
        'Perpindahan, Kecepatan, Gaya, dan Momentum',
        [
          'Jarak, Laju, Massa, dan Waktu',
          'Energi, Daya, Usaha, dan Suhu',
          'Luas, Volume, Muatan Listrik, dan Massa Jenis',
        ],
        'Perpindahan, Kecepatan, Percepatan, Gaya, Momentum, dan Kuat Medan Magnet adalah besaran vektor.'
      )
    );

    qs.push(
      buildQuestion(
        rng,
        `c3-l1-2-${nonce}`,
        'vektor',
        1,
        'Vektor Negatif',
        `Vektor A memiliki besar 15 N ke arah Timur (0°). Bagaimanakah karakteristik vektor negatif (−A)?`,
        'Besar tetap 15 N, arah berlawanan 180° (ke Barat)',
        [
          'Besar menjadi 0 N, arah tetap ke Timur',
          'Besar tetap 15 N, arah tegak lurus 90° (ke Utara)',
          'Besar menjadi 7,5 N, arah ke Barat',
        ],
        'Vektor negatif (−A) memiliki panjang/besar yang sama persis, tetapi arahnya dibalik 180°.'
      )
    );

    // 3-4: Special angle trigonometry (including 37° & 53°)
    const trigQ1 = pick(rng, [
      { q: 'sin 37° dan cos 37°', a: '3/5 (0,6) dan 4/5 (0,8)', w: ['4/5 (0,8) dan 3/5 (0,6)', '½ dan ½√3', '½√2 dan ½√2'] },
      { q: 'sin 53° dan cos 53°', a: '4/5 (0,8) dan 3/5 (0,6)', w: ['3/5 (0,6) dan 4/5 (0,8)', '½√3 dan ½', '3/4 dan 4/3'] },
      { q: 'sin 30° dan cos 60°', a: '½ dan ½', w: ['½√3 dan ½', '½√2 dan ½√2', '1 dan 0'] },
    ]);
    qs.push(
      buildQuestion(
        rng,
        `c3-l1-3-${nonce}`,
        'vektor',
        1,
        'Sudut Istimewa Trigonometri',
        `Nilai eksak berturut-turut untuk ${trigQ1.q} adalah...`,
        trigQ1.a,
        trigQ1.w,
        `Dari tabel sudut istimewa (segitiga siku-siku 3-4-5 untuk 37°/53°), diperoleh ${trigQ1.q} = ${trigQ1.a}.`
      )
    );

    const tanQ = pick(rng, [
      { deg: 37, ans: '3/4', wrongs: ['4/3', '3/5', '4/5'] },
      { deg: 53, ans: '4/3', wrongs: ['3/4', '4/5', '3/5'] },
      { deg: 45, ans: '1', wrongs: ['½√2', '√3', '⅓√3'] },
      { deg: 60, ans: '√3', wrongs: ['⅓√3', '½√3', '½'] },
    ]);
    qs.push(
      buildQuestion(
        rng,
        `c3-l1-4-${nonce}`,
        'vektor',
        1,
        'Nilai Tangen Sudut Istimewa',
        `Berapakah nilai eksak dari tan ${tanQ.deg}°?`,
        tanQ.ans,
        tanQ.wrongs,
        `tan θ = sin θ / cos θ ⇒ tan ${tanQ.deg}° = ${tanQ.ans}.`
      )
    );

    // 5-7: Special Cases (0°, 180°, 90° Pythagorean)
    const fA = pick(rng, [6, 8, 10, 12, 15]);
    const fB = pick(rng, [4, 5, 7, 9]);
    qs.push(
      buildQuestion(
        rng,
        `c3-l1-5-${nonce}`,
        'vektor',
        1,
        'Kasus Khusus Searah (0°)',
        `Dua gaya searah (θ = 0°) masing-masing A = ${fA} N dan B = ${fB} N bekerja pada benda. Resultannya adalah...`,
        `${fA + fB} N`,
        [`${Math.abs(fA - fB)} N`, `${fA * fB} N`, `${fA + fB + 2} N`],
        `Karena searah (θ = 0°, cos 0° = 1), R = A + B = ${fA} + ${fB} = ${fA + fB} N.`
      )
    );

    qs.push(
      buildQuestion(
        rng,
        `c3-l1-6-${nonce}`,
        'vektor',
        1,
        'Kasus Khusus Berlawanan (180°)',
        `Dua gaya berlawanan arah (θ = 180°) masing-masing A = ${fA} N dan B = ${fB} N. Besar resultannya adalah...`,
        `${Math.abs(fA - fB)} N`,
        [`${fA + fB} N`, `${Math.round(Math.hypot(fA, fB))} N`, '0 N'],
        `Karena berlawanan arah (θ = 180°), R = |A − B| = |${fA} − ${fB}| = ${Math.abs(fA - fB)} N.`
      )
    );

    const pyth = pick(rng, [
      { a: 3, b: 4, r: 5 },
      { a: 6, b: 8, r: 10 },
      { a: 9, b: 12, r: 15 },
      { a: 5, b: 12, r: 13 },
    ]);
    qs.push(
      buildQuestion(
        rng,
        `c3-l1-7-${nonce}`,
        'vektor',
        1,
        'Kasus Khusus Tegak Lurus (90°)',
        `Seorang pelari bergerak ${pyth.a} m ke Timur lalu berbelok tegak lurus (90°) sejauh ${pyth.b} m ke Utara. Besar vektor PERPINDAHANNYA adalah...`,
        `${pyth.r} m`,
        [`${pyth.a + pyth.b} m`, `${Math.abs(pyth.b - pyth.a)} m`, `${pyth.r * 2} m`],
        `Perpindahan adalah garis lurus terpendek: R = √(${pyth.a}² + ${pyth.b}²) = √(${pyth.a * pyth.a + pyth.b * pyth.b}) = ${pyth.r} m (sedangkan jarak = ${pyth.a + pyth.b} m).`
      )
    );

    // 8-9: Single Vector Decomposition Fx / Fy using 37° / 53°
    const fMag = pick(rng, [10, 20, 25, 30, 50]);
    const is37 = rng() > 0.5;
    const ang = is37 ? 37 : 53;
    const fx = Math.round(fMag * (is37 ? 0.8 : 0.6));
    const fy = Math.round(fMag * (is37 ? 0.6 : 0.8));
    qs.push(
      buildQuestion(
        rng,
        `c3-l1-8-${nonce}`,
        'vektor',
        1,
        'Uraian Komponen Sumbu X',
        `Sebuah gaya F = ${fMag} N membentuk sudut ${ang}° terhadap sumbu X+. Komponen horizontal Fx = F cos ${ang}° adalah...`,
        `${fx} N`,
        [`${fy} N`, `${fMag} N`, `${Math.round(fMag * 0.5)} N`],
        `Fx = F cos ${ang}° = ${fMag} × ${is37 ? '0,8' : '0,6'} = ${fx} N.`
      )
    );

    qs.push(
      buildQuestion(
        rng,
        `c3-l1-9-${nonce}`,
        'vektor',
        1,
        'Uraian Komponen Sumbu Y',
        `Untuk gaya F = ${fMag} N pada sudut ${ang}° terhadap sumbu X+, komponen vertikal Fy = F sin ${ang}° adalah...`,
        `${fy} N`,
        [`${fx} N`, `${fMag} N`, `${Math.round(fMag * 0.5)} N`],
        `Fy = F sin ${ang}° = ${fMag} × ${is37 ? '0,6' : '0,8'} = ${fy} N.`
      )
    );

    // 10: Graphic method definition
    qs.push(
      buildQuestion(
        rng,
        `c3-l1-10-${nonce}`,
        'vektor',
        1,
        'Metode Grafis Poligon vs Jajargenjang',
        `Pada metode Poligon (segi banyak), bagaimana cara menggambar penjumlahan vektor A + B + C?`,
        'Sambungkan pangkal vektor berikutnya ke ujung vektor sebelumnya; R ditarik dari pangkal pertama ke ujung terakhir',
        [
          'Satukan semua pangkal vektor di satu titik dan tarik garis di antara ujung-ujungnya',
          'Balik arah semua vektor terlebih dahulu lalu jumlahkan panjangnya secara aljabar',
          'Kalikan besar semua vektor lalu bagi dengan sin θ',
        ],
        'Metode Poligon menyambung ujung-ke-pangkal secara berurutan; resultan R ditarik dari pangkal vektor pertama menuju ujung vektor terakhir.'
      )
    );
  } else if (level === 2) {
    // Level 2: Cosine Law (60°, 120°), Subtraction A-B, 3-vector analytical sums
    const cos60Case = pick(rng, [
      { a: 3, b: 5, r: 7 },
      { a: 6, b: 10, r: 14 },
      { a: 5, b: 8, r: Math.sqrt(129) },
      { a: 8, b: 8, r: 8 * Math.sqrt(3) },
    ]);
    // Always pick clean integer or exact radical for clarity
    const clean60 = pick(rng, [
      { a: 3, b: 5, rText: '7 N', rSq: 49 },
      { a: 6, b: 10, rText: '14 N', rSq: 196 },
      { a: 7, b: 8, rText: '13 N', rSq: 169 },
      { a: 9, b: 15, rText: '21 N', rSq: 441 },
    ]);
    void cos60Case;
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-1-${nonce}`,
        'vektor',
        2,
        'Rumus Kosinus (θ = 60°)',
        `Dua vektor gaya A = ${clean60.a} N dan B = ${clean60.b} N saling mengapit sudut θ = 60° (cos 60° = ½). Besar resultan R = |A + B| adalah...`,
        clean60.rText,
        [
          `${clean60.a + clean60.b} N`,
          `${Math.abs(clean60.b - clean60.a)} N`,
          `${Number(clean60.rText.split(' ')[0]) + 2} N`,
        ],
        `R = √(${clean60.a}² + ${clean60.b}² + 2·${clean60.a}·${clean60.b}·½) = √(${clean60.rSq}) = ${clean60.rText}.`
      )
    );

    // 2: Equal vectors at 120° -> R = F!
    const f120 = pick(rng, [10, 12, 16, 20, 25]);
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-2-${nonce}`,
        'vektor',
        2,
        'Rumus Kosinus (θ = 120°)',
        `Dua gaya sama besar A = B = ${f120} N mengapit sudut 120° (cos 120° = −½). Besar resultan penjumlahannya adalah...`,
        `${f120} N`,
        [`${f120 * 2} N`, '0 N', `${f120}√3 N`],
        `R = √(F² + F² + 2F²(−½)) = √(F²) = F = ${f120} N.`
      )
    );

    // 3: Subtraction A - B at 60° when A = B -> R = F!
    const fSub = pick(rng, [8, 14, 18, 24]);
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-3-${nonce}`,
        'vektor',
        2,
        'Selisih 2 Vektor (A − B)',
        `Dua vektor sama besar A = B = ${fSub} N mengapit sudut 60°. Besar SELISIH kedua vektor |A − B| adalah...`,
        `${fSub} N`,
        [`${fSub}√3 N`, `${fSub * 2} N`, '0 N'],
        `R = √(F² + F² − 2F² cos 60°) = √(2F² − F²) = F = ${fSub} N.`
      )
    );

    // 4: 3-Vector Analytical Sum yielding clean 3-4-5 triangle
    const scale = pick(rng, [1, 2, 3]);
    // F1 = 10*s at 37° (Fx=8s, Fy=6s), F2 = 5*s at 180° (Fx=-5s, Fy=0), F3 = 2*s at 270° (Fx=0, Fy=-2s) -> sumFx=3s, sumFy=4s -> R=5s!
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-4-${nonce}`,
        'vektor',
        2,
        'Resultan 3 Vektor (Metode Analitis)',
        `Tiga gaya bekerja di titik O: F₁ = ${10 * scale} N (37°), F₂ = ${5 * scale} N (180° / kiri), dan F₃ = ${2 * scale} N (270° / bawah). Besar resultan totalnya adalah...`,
        `${5 * scale} N`,
        [`${7 * scale} N`, `${10 * scale} N`, `${17 * scale} N`],
        `ΣFx = ${8 * scale} − ${5 * scale} = ${3 * scale} N; ΣFy = ${6 * scale} − ${2 * scale} = ${4 * scale} N ⇒ R = √((${3 * scale})² + (${4 * scale})²) = ${5 * scale} N.`
      )
    );

    // 5: Direction angle of resultant from ΣFx and ΣFy
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-5-${nonce}`,
        'vektor',
        2,
        'Arah Resultan Vektor',
        `Dari hasil uraian komponen diperoleh ΣFx = +8 N dan ΣFy = +6 N. Arah sudut resultan θ terhadap sumbu X+ adalah...`,
        '37° (Kuadran I)',
        ['53° (Kuadran I)', '45° (Kuadran I)', '143° (Kuadran II)'],
        'tan θ = ΣFy / ΣFx = 6 / 8 = 3/4 ⇒ θ = 37° di Kuadran I (karena ΣFx > 0 dan ΣFy > 0).'
      )
    );

    // 6: Quadrant II negative X check
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-6-${nonce}`,
        'vektor',
        2,
        'Penentuan Kuadran Resultan',
        `Jika hasil analitis menunjukkan ΣFx = −10 N dan ΣFy = +10 N, di kuadran manakah vektor resultan berada dan berapa sudutnya dari X+?`,
        'Kuadran II · θ = 135°',
        ['Kuadran I · θ = 45°', 'Kuadran III · θ = 225°', 'Kuadran IV · θ = 315°'],
        'ΣFx negatif (kiri) dan ΣFy positif (atas) berada di Kuadran II. |tan α| = 10/10 = 1 (45°), sehingga θ = 180° − 45° = 135°.'
      )
    );

    // 7: Distance vs Displacement multi-leg walk
    const east1 = pick(rng, [4, 6, 8]);
    const north = pick(rng, [3, 8, 6]);
    // Ensure Pythagorean pair
    const leg = pick(rng, [
      { e1: 10, n: 8, w: 4, disp: 10, dist: 22 },
      { e1: 9, n: 4, w: 6, disp: 5, dist: 19 },
      { e1: 15, n: 12, w: 6, disp: 15, dist: 33 },
    ]);
    void east1;
    void north;
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-7-${nonce}`,
        'vektor',
        2,
        'Jarak vs Perpindahan',
        `Seseorang berjalan ${leg.e1} m ke Timur, ${leg.n} m ke Utara, lalu ${leg.w} m ke Barat. Perbandingan Jarak dan Perpindahannya adalah...`,
        `Jarak = ${leg.dist} m · Perpindahan = ${leg.disp} m`,
        [
          `Jarak = ${leg.disp} m · Perpindahan = ${leg.dist} m`,
          `Jarak = ${leg.dist} m · Perpindahan = ${leg.e1 - leg.w} m`,
          `Jarak = ${leg.e1 + leg.n} m · Perpindahan = ${leg.disp} m`,
        ],
        `Jarak (skalar) = ${leg.e1} + ${leg.n} + ${leg.w} = ${leg.dist} m. Δx = ${leg.e1} − ${leg.w} = ${leg.e1 - leg.w} m, Δy = ${leg.n} m ⇒ Perpindahan = √(${leg.e1 - leg.w}² + ${leg.n}²) = ${leg.disp} m.`
      )
    );

    // 8: 45° component check
    const f45 = pick(rng, [10, 14, 20]);
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-8-${nonce}`,
        'vektor',
        2,
        'Uraian Sudut 45°',
        `Gaya F = ${f45}√2 N diarahkan pada sudut 45° terhadap sumbu X+. Nilai (Fx, Fy) adalah...`,
        `(${f45} N, ${f45} N)`,
        [`(${f45 * 2} N, ${f45 * 2} N)`, `(${f45 / 2} N, ${f45 / 2} N)`, `(${f45}√2 N, 0 N)`],
        `Fx = ${f45}√2 · (½√2) = ${f45} N dan Fy = ${f45}√2 · (½√2) = ${f45} N.`
      )
    );

    // 9: Equal magnitude vectors at 60°
    const fEq = pick(rng, [6, 10, 12, 18]);
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-9-${nonce}`,
        'vektor',
        2,
        'Resultan Gaya Kembar 60°',
        `Dua vektor sama besar A = B = ${fEq} N mengapit sudut 60°. Besar resultan A + B adalah...`,
        `${fEq}√3 N`,
        [`${fEq} N`, `${fEq}√2 N`, `${fEq * 2} N`],
        `R = √(F² + F² + 2F²·½) = √(3F²) = F√3 = ${fEq}√3 N.`
      )
    );

    // 10: History Hamilton & Gibbs
    qs.push(
      buildQuestion(
        rng,
        `c3-l2-10-${nonce}`,
        'vektor',
        2,
        'Sejarah Analisis Vektor',
        `Istilah "skalar" dan "vektor" pertama kali diperkenalkan oleh ___ (1843), lalu disempurnakan menjadi notasi analisis vektor modern oleh ___.`,
        'William Rowan Hamilton · Josiah Willard Gibbs',
        [
          'Joseph Fourier · Pierre Vernier',
          'Isaac Newton · Albert Einstein',
          'Josiah Willard Gibbs · Charles Richter',
        ],
        'William Rowan Hamilton mencetuskan istilah skalar & vektor (1843), dan Josiah Willard Gibbs merumuskan notasi vektor 3D modern.'
      )
    );
  } else {
    // Level 3: HOTS / Olimpiade — Inverse Cosine Law (finding angle), Equilibrium (ΣF = 0), Ratio |A+B|/|A-B|
    const hots3 = [
      {
        topic: 'HOTS: Mencari Sudut Apit dari Resultan',
        prompt: 'Dua vektor sama besar F menghasilkan resultan R = F√2. Berapakah sudut apit θ antara kedua vektor tersebut?',
        correct: '90°',
        wrongs: ['60°', '120°', '45°'],
        explanation: 'R² = F² + F² + 2F² cos θ ⇒ 2F² = 2F² + 2F² cos θ ⇒ cos θ = 0 ⇒ θ = 90°.',
      },
      {
        topic: 'HOTS: Rasio |A + B| = |A − B|',
        prompt: 'Jika dua vektor tak nol A dan B memenuhi |A + B| = |A − B|, maka sudut apit θ antara A dan B PASTI sebesar...',
        correct: '90° (saling tegak lurus)',
        wrongs: ['0° (searah)', '60°', '180° (berlawanan)'],
        explanation: 'A² + B² + 2AB cos θ = A² + B² − 2AB cos θ ⇒ 4AB cos θ = 0 ⇒ cos θ = 0 ⇒ θ = 90°.',
      },
      {
        topic: 'HOTS: Rasio |A + B| = √3 |A − B|',
        prompt: 'Dua vektor sama besar F memenuhi |A + B| = √3 · |A − B|. Sudut apit θ antara keduanya adalah...',
        correct: '60°',
        wrongs: ['30°', '90°', '120°'],
        explanation: '2F²(1 + cos θ) = 3 · 2F²(1 − cos θ) ⇒ 1 + cos θ = 3 − 3 cos θ ⇒ 4 cos θ = 2 ⇒ cos θ = ½ ⇒ θ = 60°.',
      },
      {
        topic: 'HOTS: Kesetimbangan 3 Vektor (ΣF = 0)',
        prompt: 'Tiga gaya setimbang (resultan = 0): F₁ = 20 N di sudut 37° dan F₂ = 16 N ke kiri (180°). Agar benda setimbang sempurna, F₃ harus sebesar...',
        correct: '12 N ke arah bawah (270°)',
        wrongs: ['12 N ke atas (90°)', '16 N ke bawah (270°)', '20 N ke kiri (180°)'],
        explanation: 'F₁x = 20(0,8) = +16 N meniadakan F₂ = −16 N (ΣFx = 0). F₁y = 20(0,6) = +12 N, sehingga F₃ wajib −12 N (ke bawah 270°).',
      },
      {
        topic: 'HOTS: Resultan 3 Vektor Simetris 120°',
        prompt: 'Tiga vektor gaya sama besar masing-masing 25 N bertitik tangkap sama dan saling membentuk sudut 120° satu sama lain. Besar resultan totalnya adalah...',
        correct: '0 N',
        wrongs: ['25 N', '25√3 N', '75 N'],
        explanation: 'Resultan 2 vektor 25 N bersudut 120° adalah 25 N tepat berlawanan 180° dengan vektor ketiga, sehingga saling meniadakan (0 N).',
      },
      {
        topic: 'HOTS: Menentukan Sudut Apit Bukan Kembar',
        prompt: 'Gaya A = 3 N dan B = 5 N menghasilkan resultan R = √19 N. Sudut apit θ antara A dan B adalah...',
        correct: '120°',
        wrongs: ['60°', '90°', '150°'],
        explanation: '19 = 9 + 25 + 2(3)(5) cos θ ⇒ 30 cos θ = −15 ⇒ cos θ = −½ ⇒ θ = 120°.',
      },
      {
        topic: 'HOTS: Resultan 3 Vektor dengan Sudut Kuadran II & III',
        prompt: 'F₁ = 10 N (0°), F₂ = 10 N (120°), dan F₃ = 10 N (240°). Jika F₁ digandakan menjadi 20 N (0°), besar resultan barunya adalah...',
        correct: '10 N ke arah 0° (X+)',
        wrongs: ['20 N ke arah 0°', '0 N', '10√3 N ke arah 60°'],
        explanation: 'Tiga gaya 10 N simetris berjumlah 0; menggandakan F₁ menyisakan kelebihan vektor murni +10 N ke arah 0°.',
      },
      {
        topic: 'HOTS: Perpindahan Pesawat & Angin Samping',
        prompt: 'Pesawat terbang ke Utara dengan kecepatan 400 km/jam sementara angin bertiup dari Barat ke Timur 300 km/jam. Laju resultan dan sudut simpangannya dari Utara adalah...',
        correct: '500 km/jam · 37° ke Timur dari Utara',
        wrongs: ['700 km/jam · 45°', '500 km/jam · 53° ke Timur dari Utara', '100 km/jam · 37°'],
        explanation: 'R = √(400² + 300²) = 500 km/jam. tan α = v_timur / v_utara = 300/400 = 3/4 ⇒ α = 37° dari Utara.',
      },
      {
        topic: 'HOTS: Batas Minimum & Maksimum Resultan',
        prompt: 'Dua gaya masing-masing 7 N dan 12 N bekerja pada satu titik. Manakah nilai resultan yang TIDAK MUNGKIN dihasilkan?',
        correct: '4 N',
        wrongs: ['5 N', '12 N', '19 N'],
        explanation: 'Rentang resultan yang mungkin adalah |A − B| ≤ R ≤ A + B ⇒ 5 N ≤ R ≤ 19 N. Nilai 4 N di luar batas minimum.',
      },
      {
        topic: 'HOTS: Komponen Vektor terhadap Bidang Miring 37°',
        prompt: 'Balok bermassa 5 kg (g = 10 m/s², W = 50 N) berada di bidang miring dengan kemiringan 37°. Komponen gaya berat sejajar bidang (W sin 37°) dan tegak lurus bidang (W cos 37°) adalah...',
        correct: '30 N dan 40 N',
        wrongs: ['40 N dan 30 N', '25 N dan 25√3 N', '50 N dan 0 N'],
        explanation: 'W_sejajar = 50 × sin 37° = 50(0,6) = 30 N; W_normal = 50 × cos 37° = 50(0,8) = 40 N.',
      },
    ];

    shuffle(rng, hots3).forEach((item, idx) => {
      qs.push(
        buildQuestion(
          rng,
          `c3-l3-${idx}-${nonce}`,
          'vektor',
          3,
          item.topic,
          item.prompt,
          item.correct,
          item.wrongs,
          item.explanation
        )
      );
    });
  }

  return qs.slice(0, 10);
}

/**
 * Procedurally generate a fresh 10-question quiz for any chapter & difficulty level (1, 2, or 3).
 */
export function generatePhysicsQuiz(
  chapter: PhysicsChapterId,
  level: QuizDifficultyLevel,
  seedNonce: number
): PhysicsQuizQuestion[] {
  const chapterSalt = chapter === 'besaran' ? 101 : chapter === 'pengukuran' ? 202 : 303;
  const rng = createRng(seedNonce * 7919 + level * 997 + chapterSalt);

  if (chapter === 'besaran') return generateChapter1Questions(rng, level, seedNonce);
  if (chapter === 'pengukuran') return generateChapter2Questions(rng, level, seedNonce);
  return generateChapter3Questions(rng, level, seedNonce);
}
