import { describe, expect, it } from 'vitest';
import {
  BASE_QUANTITIES_7,
  CHAPTER_1_SCIENTISTS,
  CHAPTER_2_SCIENTISTS,
  CHAPTER_3_SCIENTISTS,
  DERIVED_QUANTITIES_14,
  PhysicsChapterId,
  SPECIAL_ANGLES_TABLE,
  analyzeSignificantFigures,
  computeMicrometerReading,
  computeThreeVectorAnalytical,
  computeTwoVectorGraphic,
  computeVernierReading,
  convertPhysicsUnit,
  evaluateTrigQuick,
} from '../components/physics-lab/material/physicsMaterialData';
import {
  QuizDifficultyLevel,
  generatePhysicsQuiz,
} from '../components/physics-lab/material/physicsQuizGenerator';
import {
  TRIANGLE_PRESETS,
  computeTriangleGeometry,
} from '../components/physics-lab/material/TriangleTrigVisualizer';
import {
  evaluateScientificExpression,
  toSimpleFraction,
} from '../components/ui/calculatorEngine';
import { searchScienceHub } from '../types/hub';

describe('Materi Fisika — Chapter 1: Besaran, Satuan, Dimensi & Konversi', () => {
  it('contains all 7 base quantities, 14 derived quantities, and Fourier portrait metadata', () => {
    expect(BASE_QUANTITIES_7).toHaveLength(7);
    expect(DERIVED_QUANTITIES_14).toHaveLength(14);
    expect(CHAPTER_1_SCIENTISTS.map((s) => s.name)).toContain('Joseph Fourier');

    // Verify equal-dimension pairs
    const energyGroup = DERIVED_QUANTITIES_14.filter(
      (q) => q.sharedDimGroup === 'energy-torque'
    );
    expect(energyGroup.map((q) => q.name)).toEqual([
      'Usaha',
      'Energi Kinetik',
      'Energi Potensial',
      'Momen Gaya / Torsi',
    ]);
    energyGroup.forEach((q) => expect(q.dimension).toBe('[M][L]²[T]⁻²'));

    const momentumGroup = DERIVED_QUANTITIES_14.filter(
      (q) => q.sharedDimGroup === 'momentum-impulse'
    );
    expect(momentumGroup.map((q) => q.name)).toEqual(['Momentum', 'Impuls']);
    momentumGroup.forEach((q) => expect(q.dimension).toBe('[M][L][T]⁻¹'));
  });

  it('converts speed, density, area, and volume accurately with step-by-step explanations', () => {
    const speed = convertPhysicsUnit('kmh-to-ms', 72);
    expect(speed.resultValue).toBeCloseTo(20, 6);
    expect(speed.steps.length).toBeGreaterThanOrEqual(2);

    const speedBack = convertPhysicsUnit('ms-to-kmh', 20);
    expect(speedBack.resultValue).toBeCloseTo(72, 6);

    const density = convertPhysicsUnit('gcm3-to-kgm3', 1.2);
    expect(density.resultValue).toBeCloseTo(1200, 6);

    const area = convertPhysicsUnit('cm2-to-m2', 250);
    expect(area.resultValue).toBeCloseTo(0.025, 8);

    const volCm3 = convertPhysicsUnit('cm3-to-m3', 500);
    expect(volCm3.resultValue).toBeCloseTo(5e-4, 9);

    const volL = convertPhysicsUnit('liter-to-m3', 25);
    expect(volL.resultValue).toBeCloseTo(0.025, 8);
  });
});

describe('Materi Fisika — Chapter 2: Angka Penting, Notasi Ilmiah & Alat Ukur', () => {
  it('includes Vernier, Gascoigne, and Palmer scientist entries', () => {
    expect(CHAPTER_2_SCIENTISTS.map((s) => s.name)).toEqual([
      'Pierre Vernier',
      'William Gascoigne',
      'Jean Laurent Palmer',
    ]);
  });

  it('evaluates all 5 Significant Figures rules & scientific notation accurately', () => {
    expect(analyzeSignificantFigures('245').apCount).toBe(3);
    expect(analyzeSignificantFigures('1302').apCount).toBe(4);
    expect(analyzeSignificantFigures('2,050').apCount).toBe(4);

    const small = analyzeSignificantFigures('0,006030');
    expect(small.apCount).toBe(4);
    expect(small.scientificExponent).toBe(-3);
    expect(small.scientificNotationText).toBe('6,030 × 10^-3');

    expect(analyzeSignificantFigures('180').apCount).toBe(2);

    // Underlined trailing zero: 1500_000 -> index 3 gives 4 AP
    const plainBig = analyzeSignificantFigures('1500000');
    expect(plainBig.apCount).toBe(2);
    expect(plainBig.hasTrailingIntegerZeros).toBe(true);

    const underlinedBig = analyzeSignificantFigures('1500000', 3);
    expect(underlinedBig.apCount).toBe(4);
    expect(underlinedBig.scientificNotationText).toBe('1,500 × 10^6');
  });

  it('computes Jangka Sorong and Mikrometer Sekrup SU, SN, Δx, KR%, and accuracy%', () => {
    const caliper = computeVernierReading(2.37);
    expect(caliper.suCm).toBeCloseTo(2.3, 6);
    expect(caliper.snIndex).toBe(7);
    expect(caliper.snCm).toBeCloseTo(0.07, 6);
    expect(caliper.totalCm).toBeCloseTo(2.37, 6);
    expect(caliper.deltaCm).toBeCloseTo(0.005, 6);
    expect(caliper.krPct).toBeCloseTo((0.005 / 2.37) * 100, 5);
    expect(caliper.accuracyPct).toBeCloseTo(100 - caliper.krPct, 5);

    const micro = computeMicrometerReading(4.78);
    expect(micro.suMm).toBeCloseTo(4.5, 6);
    expect(micro.hasHalfMm).toBe(true);
    expect(micro.snIndex).toBe(28);
    expect(micro.snMm).toBeCloseTo(0.28, 6);
    expect(micro.totalMm).toBeCloseTo(4.78, 6);
    expect(micro.deltaMm).toBeCloseTo(0.005, 6);
  });
});

describe('Materi Fisika — Chapter 3: Vektor & Trigonometri Sudut Istimewa', () => {
  it('includes Hamilton and Gibbs metadata and all 9 special angles (0°–270°) including 37° & 53°', () => {
    expect(CHAPTER_3_SCIENTISTS.map((s) => s.name)).toEqual([
      'William Rowan Hamilton',
      'Josiah Willard Gibbs',
    ]);
    expect(SPECIAL_ANGLES_TABLE.map((r) => r.deg)).toEqual([
      0, 30, 37, 45, 53, 60, 90, 180, 270,
    ]);

    const t37 = evaluateTrigQuick(37);
    expect(t37.sinVal).toBeCloseTo(0.6, 6);
    expect(t37.cosVal).toBeCloseTo(0.8, 6);
    expect(t37.tanVal).toBeCloseTo(0.75, 6);

    const t53 = evaluateTrigQuick(53);
    expect(t53.sinVal).toBeCloseTo(0.8, 6);
    expect(t53.cosVal).toBeCloseTo(0.6, 6);
    expect(t53.tanVal).toBeCloseTo(4 / 3, 6);
  });

  it('computes 2-vector graphic modes & Cosine Law identity accurately across special angles', () => {
    // 0° same direction
    const r0 = computeTwoVectorGraphic(8, 0, 6, 0, 'parallelogram');
    expect(r0.resultantMag).toBeCloseTo(14, 6);
    expect(r0.cosineCheckMag).toBeCloseTo(14, 6);

    // 90° perpendicular (3-4-5 scaled)
    const r90 = computeTwoVectorGraphic(6, 0, 8, 90, 'polygon');
    expect(r90.resultantMag).toBeCloseTo(10, 6);
    expect(r90.cosineCheckMag).toBeCloseTo(10, 6);

    // 180° opposite
    const r180 = computeTwoVectorGraphic(12, 0, 5, 180, 'parallelogram');
    expect(r180.resultantMag).toBeCloseTo(7, 6);

    // Subtraction A - B at 60°: sqrt(8² + 8² - 2*8*8*0.5) = 8
    const rSub = computeTwoVectorGraphic(8, 0, 8, 60, 'subtract');
    expect(rSub.resultantMag).toBeCloseTo(8, 6);
    expect(rSub.cosineCheckMag).toBeCloseTo(8, 6);
  });

  it('resolves 3-vector analytical components and exact quadrants (II, III, IV)', () => {
    // Sum = (-6, +8) => R = 10, Quadrant II
    const resQ2 = computeThreeVectorAnalytical([
      { id: '1', label: 'F₁', mag: 6, angleDeg: 180, colorHex: '#38BDF8' },
      { id: '2', label: 'F₂', mag: 8, angleDeg: 90, colorHex: '#F59E0B' },
      { id: '3', label: 'F₃', mag: 0, angleDeg: 0, colorHex: '#F472B6' },
    ]);
    expect(resQ2.sumFx).toBeCloseTo(-6, 5);
    expect(resQ2.sumFy).toBeCloseTo(8, 5);
    expect(resQ2.resultantMag).toBeCloseTo(10, 5);
    expect(resQ2.quadrantLabel).toContain('Kuadran II');
    expect(resQ2.angleDeg).toBeGreaterThan(90);
    expect(resQ2.angleDeg).toBeLessThan(180);
  });
});

describe('Materi Fisika — Procedural 3-Level × 10-Question Quiz Generator & Global Search', () => {
  const chapters: PhysicsChapterId[] = ['besaran', 'pengukuran', 'vektor'];
  const levels: QuizDifficultyLevel[] = [1, 2, 3];

  it('generates exactly 10 valid, unique-option questions for every chapter × difficulty level', () => {
    for (const ch of chapters) {
      for (const lvl of levels) {
        const setA = generatePhysicsQuiz(ch, lvl, 1);
        const setB = generatePhysicsQuiz(ch, lvl, 42);

        expect(setA).toHaveLength(10);
        expect(setB).toHaveLength(10);

        setA.forEach((q) => {
          expect(q.chapter).toBe(ch);
          expect(q.level).toBe(lvl);
          expect(q.prompt.length).toBeGreaterThan(10);
          expect(q.explanation.length).toBeGreaterThan(10);
          expect(q.options).toHaveLength(4);
          expect(new Set(q.options).size).toBe(4);
          expect(q.correctIndex).toBeGreaterThanOrEqual(0);
          expect(q.correctIndex).toBeLessThan(4);
        });

        // Fresh seed should vary question IDs/ordering/parameters
        expect(setA.map((q) => q.id)).not.toEqual(setB.map((q) => q.id));
      }
    }
  });

  it('exposes all 3 Materi Fisika chapters in Unified Global Science Hub Search', () => {
    const q1 = searchScienceHub('dimensi');
    expect(q1.some((r) => r.id === 'materi-phys-besaran')).toBe(true);

    const q2 = searchScienceHub('jangka sorong');
    expect(q2.some((r) => r.id === 'materi-phys-pengukuran')).toBe(true);

    const q3 = searchScienceHub('angka penting');
    expect(q3.some((r) => r.id === 'materi-phys-pengukuran')).toBe(true);

    const q4 = searchScienceHub('vektor');
    expect(q4.some((r) => r.id === 'materi-phys-vektor')).toBe(true);
  });
});

describe('Interactive Triangle Trig Visualizer Geometry Engine', () => {
  it('computes exact angles and DeMi/SaMi/DeSa for all 3 right-triangle presets', () => {
    // 1. Default 45°-45°-90° Isosceles Right Triangle
    const p45 = TRIANGLE_PRESETS.isosceles45;
    const g45 = computeTriangleGeometry(p45.A, p45.B, p45.C);
    expect(g45.rightAngleVertex).toBe('C');
    expect(g45.angleC).toBeCloseTo(90, 1);
    expect(g45.angleA).toBeCloseTo(45, 1);
    expect(g45.angleB).toBeCloseTo(45, 1);
    expect(g45.angleA + g45.angleB + g45.angleC).toBeCloseTo(180, 3);
    expect(g45.sinVal).toBeCloseTo(Math.SQRT1_2, 3);
    expect(g45.cosVal).toBeCloseTo(Math.SQRT1_2, 3);
    expect(g45.tanVal).toBeCloseTo(1, 3);

    // 2. 3-4-5 Right Triangle (37° / 53° / 90°)
    const p345 = TRIANGLE_PRESETS.pythagorean345;
    const g345 = computeTriangleGeometry(p345.A, p345.B, p345.C);
    expect(g345.rightAngleVertex).toBe('C');
    expect(g345.angleC).toBeCloseTo(90, 1);
    expect(g345.sinVal).toBeCloseTo(0.6, 2);
    expect(g345.cosVal).toBeCloseTo(0.8, 2);
    expect(g345.tanVal).toBeCloseTo(0.75, 2);

    // 3. 30° / 60° / 90° Right Triangle
    const p3060 = TRIANGLE_PRESETS.special3060;
    const g3060 = computeTriangleGeometry(p3060.A, p3060.B, p3060.C);
    expect(g3060.rightAngleVertex).toBe('C');
    expect(g3060.angleA).toBeCloseTo(30, 1);
    expect(g3060.angleB).toBeCloseTo(60, 1);
    expect(g3060.sinVal).toBeCloseTo(0.5, 2);
  });

  it('computes all 3 interior angles summing to 180° for arbitrary non-right triangles', () => {
    const gFree = computeTriangleGeometry(
      { x: 80, y: 240 },
      { x: 260, y: 80 },
      { x: 380, y: 240 }
    );
    expect(gFree.rightAngleVertex).toBeNull();
    expect(gFree.angleA + gFree.angleB + gFree.angleC).toBeCloseTo(180, 4);
  });
});

describe('Global Floating Universal Scientific Calculator Engine (Safe Recursive-Descent)', () => {
  it('evaluates DEG and RAD trigonometry, inverse trig, powers, roots, and factorials', () => {
    expect(evaluateScientificExpression('sin(30)', 'DEG', {}, 0).value).toBeCloseTo(0.5, 8);
    expect(evaluateScientificExpression('cos(60)', 'DEG', {}, 0).value).toBeCloseTo(0.5, 8);
    expect(evaluateScientificExpression('tan(45)', 'DEG', {}, 0).value).toBeCloseTo(1, 8);
    expect(evaluateScientificExpression('sin(pi/2)', 'RAD', {}, 0).value).toBeCloseTo(1, 8);
    expect(evaluateScientificExpression('sin⁻¹(0.5)', 'DEG', {}, 0).value).toBeCloseTo(30, 6);
    expect(evaluateScientificExpression('cos⁻¹(0.5)', 'DEG', {}, 0).value).toBeCloseTo(60, 6);
    expect(evaluateScientificExpression('tan⁻¹(1)', 'DEG', {}, 0).value).toBeCloseTo(45, 6);
    expect(evaluateScientificExpression('sqrt(3^2 + 4^2)', 'DEG', {}, 0).value).toBeCloseTo(5, 8);
    expect(evaluateScientificExpression('nthroot(3, 27)', 'DEG', {}, 0).value).toBeCloseTo(3, 8);
    expect(evaluateScientificExpression('5!', 'DEG', {}, 0).value).toBe(120);
    expect(evaluateScientificExpression('|-7| + 3', 'DEG', {}, 0).value).toBe(10);
  });

  it('supports variable assignments, ans recall, combinatorics, statistics, and fraction conversion', () => {
    const assign = evaluateScientificExpression('a = 5', 'DEG', {}, 0);
    expect(assign.assignedVar).toBe('a');
    expect(assign.value).toBe(5);

    const vars = { a: assign.value! };
    expect(evaluateScientificExpression('2a + 3', 'DEG', vars, 10).value).toBe(13);
    expect(evaluateScientificExpression('ans * 2', 'DEG', vars, 13).value).toBe(26);
    expect(evaluateScientificExpression('nPr(5, 2)', 'DEG', {}, 0).value).toBe(20);
    expect(evaluateScientificExpression('nCr(5, 2)', 'DEG', {}, 0).value).toBe(10);
    expect(evaluateScientificExpression('mean(2, 4, 6, 8)', 'DEG', {}, 0).value).toBe(5);
    expect(evaluateScientificExpression('stdevp(2, 4, 4, 4, 5, 5, 7, 9)', 'DEG', {}, 0).value).toBeCloseTo(2, 6);
    expect(evaluateScientificExpression('stdev(2, 4, 6)', 'DEG', {}, 0).value).toBeCloseTo(2, 6);
    expect(toSimpleFraction(0.75)).toBe('3/4');
    expect(toSimpleFraction(1 / 3)).toBe('1/3');

    // Safe error handling without throwing
    const divZero = evaluateScientificExpression('1 / 0', 'DEG', {}, 0);
    expect(divZero.ok).toBe(false);
    expect(divZero.errorHint).toBeTruthy();

    const incomplete = evaluateScientificExpression('sin(', 'DEG', {}, 0);
    expect(incomplete.ok).toBe(false);
    expect(incomplete.errorHint).toBeTruthy();
  });
});

describe('Vernier Caliper Pro Metrology Engine (0.1 / 0.05 / 0.02 mm, Zero Error, Parallax & 12 Parts)', () => {
  it('computes accurate MSR, VSR, and NST across 0.1 mm (SMA), 0.05 mm, and 0.02 mm precision modes', async () => {
    const {
      computeVernierDetailedReading,
      VERNIER_12_PARTS,
      VERNIER_TEST_OBJECTS,
    } = await import('../components/physics-lab/material/vernierCaliperData');

    // 0.1 mm (10 divisions, SMA standard): 23.7 mm -> MSR=23, VSR=7
    const r01 = computeVernierDetailedReading({
      trueValueMm: 23.7,
      precisionMm: 0.1,
    });
    expect(r01.divisions).toBe(10);
    expect(r01.msrMm).toBe(23);
    expect(r01.vsrIndex).toBe(7);
    expect(r01.correctedMm).toBeCloseTo(23.7, 4);
    expect(r01.deltaMm).toBeCloseTo(0.05, 4);

    // 0.05 mm (20 divisions): 41.35 mm -> MSR=41, VSR=7
    const r005 = computeVernierDetailedReading({
      trueValueMm: 41.35,
      precisionMm: 0.05,
    });
    expect(r005.divisions).toBe(20);
    expect(r005.msrMm).toBe(41);
    expect(r005.vsrIndex).toBe(7);
    expect(r005.correctedMm).toBeCloseTo(41.35, 4);

    // 0.02 mm (50 divisions): 67.02 mm -> MSR=67, VSR=1; 56.94 mm -> MSR=56, VSR=47
    const r002a = computeVernierDetailedReading({
      trueValueMm: 67.02,
      precisionMm: 0.02,
    });
    expect(r002a.divisions).toBe(50);
    expect(r002a.msrMm).toBe(67);
    expect(r002a.vsrIndex).toBe(1);
    expect(r002a.correctedMm).toBeCloseTo(67.02, 4);

    const r002b = computeVernierDetailedReading({
      trueValueMm: 56.94,
      precisionMm: 0.02,
    });
    expect(r002b.msrMm).toBe(56);
    expect(r002b.vsrIndex).toBe(47);

    // Positive & Negative Zero Error correction: Corrected = Observed - ZeroError
    const rPosZero = computeVernierDetailedReading({
      trueValueMm: 25.0,
      precisionMm: 0.1,
      zeroErrorMm: 0.3,
    });
    expect(rPosZero.totalObservedMm).toBeCloseTo(25.3, 4);
    expect(rPosZero.correctedMm).toBeCloseTo(25.0, 4);

    const rNegZero = computeVernierDetailedReading({
      trueValueMm: 25.0,
      precisionMm: 0.1,
      zeroErrorMm: -0.2,
    });
    expect(rNegZero.totalObservedMm).toBeCloseTo(24.8, 4);
    expect(rNegZero.correctedMm).toBeCloseTo(25.0, 4);

    // Parallax shift at 0° vs +14° on 0.02 mm caliper
    const rPar0 = computeVernierDetailedReading({
      trueValueMm: 67.02,
      precisionMm: 0.02,
      parallaxAngleDeg: 0,
    });
    expect(rPar0.parallaxDivisionsOff).toBe(0);
    expect(rPar0.parallaxApparentMm).toBeCloseTo(67.02, 4);

    const rPar14 = computeVernierDetailedReading({
      trueValueMm: 67.02,
      precisionMm: 0.02,
      parallaxAngleDeg: 14,
    });
    expect(rPar14.parallaxDivisionsOff).toBeGreaterThan(0);
    expect(rPar14.parallaxApparentMm).toBeGreaterThan(67.02);

    // All 12 numbered Vernier Caliper parts present & complete
    expect(VERNIER_12_PARTS).toHaveLength(12);
    expect(VERNIER_12_PARTS.map((p) => p.id)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    VERNIER_12_PARTS.forEach((p) => {
      expect(p.nameId.length).toBeGreaterThan(3);
      expect(p.detailedDesc.length).toBeGreaterThan(20);
      expect(p.usageStep.length).toBeGreaterThan(10);
      expect(p.accuracyTip.length).toBeGreaterThan(10);
    });

    // All 12 workshop objects covering outside, inside, and depth measurement zones
    expect(VERNIER_TEST_OBJECTS).toHaveLength(12);
    expect(VERNIER_TEST_OBJECTS.filter((o) => o.zone === 'outside')).toHaveLength(8);
    expect(VERNIER_TEST_OBJECTS.filter((o) => o.zone === 'inside')).toHaveLength(1);
    expect(VERNIER_TEST_OBJECTS.filter((o) => o.zone === 'depth')).toHaveLength(3);
  });
});

describe('Micrometer Pro Metrology Engine (Outside / Depth / Inside, Pitch, Zero Error, Parallax & Anatomy)', () => {
  it('computes accurate MSR, CSR, offsets, zero error, and parallax across all 3 micrometer instruments', async () => {
    const {
      computeMicrometerDetailedReading,
      OUTSIDE_MICROMETER_PARTS,
      DEPTH_MICROMETER_PARTS,
      INSIDE_MICROMETER_PARTS,
      MICROMETER_TEST_OBJECTS,
    } = await import('../components/physics-lab/material/micrometerData');

    // 1. Outside 0.5 mm x 50: 5.76 mm -> MSR=5.50 (hasHalfMm=true), CSR=26
    const outHalf = computeMicrometerDetailedReading({
      instrumentType: 'outside',
      screwTravelMm: 5.76,
      screwType: '0.5x50',
    });
    expect(outHalf.pitchMm).toBe(0.5);
    expect(outHalf.thimbleDivisions).toBe(50);
    expect(outHalf.msrMm).toBeCloseTo(5.5, 4);
    expect(outHalf.hasHalfMm).toBe(true);
    expect(outHalf.csrIndex).toBe(26);
    expect(outHalf.correctedMm).toBeCloseTo(5.76, 4);
    expect(outHalf.deltaMm).toBeCloseTo(0.005, 5);

    // 2. Outside 1.0 mm x 100: 5.76 mm -> MSR=5.00 (hasHalfMm=false), CSR=76
    const outFull = computeMicrometerDetailedReading({
      instrumentType: 'outside',
      screwTravelMm: 5.76,
      screwType: '1.0x100',
    });
    expect(outFull.pitchMm).toBe(1.0);
    expect(outFull.thimbleDivisions).toBe(100);
    expect(outFull.msrMm).toBeCloseTo(5.0, 4);
    expect(outFull.hasHalfMm).toBe(false);
    expect(outFull.csrIndex).toBe(76);
    expect(outFull.correctedMm).toBeCloseTo(5.76, 4);

    // 3. Depth Micrometer with 25-50 mm rod + 10.96 mm travel = 35.96 mm
    const depthRead = computeMicrometerDetailedReading({
      instrumentType: 'depth',
      screwTravelMm: 10.96,
      depthRodMm: 25,
    });
    expect(depthRead.baseOffsetMm).toBe(25);
    expect(depthRead.msrMm).toBeCloseTo(10.5, 4);
    expect(depthRead.csrIndex).toBe(46);
    expect(depthRead.correctedMm).toBeCloseTo(35.96, 4);

    // 4. Inside Micrometer with +5.00 mm jaw offset + 10.96 mm travel = 15.96 mm
    const insideRead = computeMicrometerDetailedReading({
      instrumentType: 'inside',
      screwTravelMm: 10.96,
    });
    expect(insideRead.baseOffsetMm).toBe(5);
    expect(insideRead.correctedMm).toBeCloseTo(15.96, 4);

    // 5. Positive & Negative Zero Error correction
    const posZe = computeMicrometerDetailedReading({
      instrumentType: 'outside',
      screwTravelMm: 8.0,
      zeroErrorMm: 0.03,
    });
    expect(posZe.totalObservedMm).toBeCloseTo(8.03, 4);
    expect(posZe.correctedMm).toBeCloseTo(8.0, 4);

    const negZe = computeMicrometerDetailedReading({
      instrumentType: 'outside',
      screwTravelMm: 8.0,
      zeroErrorMm: -0.04,
    });
    expect(negZe.totalObservedMm).toBeCloseTo(7.96, 4);
    expect(negZe.correctedMm).toBeCloseTo(8.0, 4);

    // 6. Parallax optics shift at +12 deg
    const par12 = computeMicrometerDetailedReading({
      instrumentType: 'outside',
      screwTravelMm: 10.96,
      parallaxAngleDeg: 12,
    });
    expect(par12.parallaxDivisionsOff).toBeGreaterThan(0);
    expect(par12.parallaxApparentMm).toBeGreaterThan(10.96);

    // 7. Complete anatomy datasets (10 Outside, 9 Depth, 8 Inside) & 12 test objects
    expect(OUTSIDE_MICROMETER_PARTS).toHaveLength(10);
    expect(DEPTH_MICROMETER_PARTS).toHaveLength(9);
    expect(INSIDE_MICROMETER_PARTS).toHaveLength(8);
    expect(MICROMETER_TEST_OBJECTS).toHaveLength(12);
    expect(MICROMETER_TEST_OBJECTS.filter((o) => o.instrumentType === 'outside')).toHaveLength(6);
    expect(MICROMETER_TEST_OBJECTS.filter((o) => o.instrumentType === 'depth')).toHaveLength(3);
    expect(MICROMETER_TEST_OBJECTS.filter((o) => o.instrumentType === 'inside')).toHaveLength(3);
  });
});


