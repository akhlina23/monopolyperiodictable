import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DIAGNOSTIC_TESTS_META,
  DetectiveDifficulty,
  DetectiveScoreBreakdown,
  DiagnosticTestId,
  MYSTERY_SUBSTANCES,
  MysterySubstance,
  computeDetectiveScore,
  matchesMysterySubstanceGuess,
  pickMysteryCase,
} from './mysterySubstanceData';
import { MysterySampleVial3D } from './MysterySampleVial3D';
import { MysteryTestStation2D } from './MysteryTestStation2D';
import {
  playCompoundReactionSound,
  playFlameDipSizzleSound,
  soundManager,
} from '../../utils/sound';
import {
  ArrowRight,
  Beaker,
  CheckCircle2,
  ClipboardList,
  Droplets,
  Flame,
  RotateCcw,
  ScanLine,
  SearchCheck,
  TestTube2,
  X,
  XCircle,
} from 'lucide-react';

interface MysterySubstanceLabProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CaseVerdict {
  isCorrect: boolean;
  submittedLabel: string;
  scoreBreakdown: DetectiveScoreBreakdown | null;
}

function getTestIcon(testId: DiagnosticTestId) {
  switch (testId) {
    case 'flame':
      return Flame;
    case 'ph':
      return Droplets;
    case 'solubility':
      return Beaker;
    case 'spectrum':
      return ScanLine;
    case 'acid':
      return TestTube2;
  }
}

function getClueHeadline(substance: MysterySubstance, testId: DiagnosticTestId): string {
  switch (testId) {
    case 'flame':
      return `${substance.flame.colorNameId} (${substance.flame.cationLabel})`;
    case 'ph':
      return `pH ${substance.ph.value.toFixed(1)} · ${substance.ph.classificationId}`;
    case 'solubility':
      return substance.solubility.labelId;
    case 'spectrum':
      return `${substance.spectrum.stateLabelId} · ${substance.spectrum.odorId}`;
    case 'acid':
      return substance.acid.producesGas
        ? `Menghasilkan gas ${substance.acid.gasFormula || 'CO₂'}`
        : substance.acid.reactionTypeId === 'neutralization'
          ? 'Netralisasi hangat · Tanpa gas'
          : 'Tidak ada gelembung gas';
  }
}

function getClueDetail(substance: MysterySubstance, testId: DiagnosticTestId): string {
  switch (testId) {
    case 'flame':
      return substance.flame.observationId;
    case 'ph':
      return substance.ph.observationId;
    case 'solubility':
      return substance.solubility.observationId;
    case 'spectrum':
      return substance.spectrum.observationId;
    case 'acid':
      return substance.acid.observationId;
  }
}

export const MysterySubstanceLab: React.FC<MysterySubstanceLabProps> = ({
  isOpen,
  onClose,
}) => {
  // All hooks MUST stay unconditionally above `if (!isOpen) return null;`
  const [caseNumber, setCaseNumber] = useState(1);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [currentCase, setCurrentCase] = useState(() => pickMysteryCase([]));
  const [difficulty, setDifficulty] = useState<DetectiveDifficulty>('normal');

  const [completedTests, setCompletedTests] = useState<DiagnosticTestId[]>([]);
  const [activeTest, setActiveTest] = useState<DiagnosticTestId | null>(null);
  const [animKey, setAnimKey] = useState(0);

  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [hardInput, setHardInput] = useState('');
  const [verdict, setVerdict] = useState<CaseVerdict | null>(null);

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);

  const { target, choices } = currentCase;

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const potentialScore = useMemo(
    () => computeDetectiveScore(completedTests.length, difficulty, streak),
    [completedTests.length, difficulty, streak]
  );

  const playTestSound = useCallback(
    (testId: DiagnosticTestId, substance: MysterySubstance) => {
      if (testId === 'flame') {
        playFlameDipSizzleSound(substance.flame.hasDistinctColor);
      } else if (testId === 'ph') {
        playCompoundReactionSound('indicator_shift');
      } else if (testId === 'solubility') {
        playCompoundReactionSound('dissolve_water');
      } else if (testId === 'spectrum') {
        soundManager.play('land');
      } else if (testId === 'acid') {
        if (substance.acid.producesGas) {
          playCompoundReactionSound('ph_reaction');
        } else {
          soundManager.play('hop');
        }
      }
    },
    []
  );

  const handleRunTest = useCallback(
    (testId: DiagnosticTestId) => {
      setActiveTest(testId);
      setAnimKey((prev) => prev + 1);
      playTestSound(testId, target);
      setCompletedTests((prev) => (prev.includes(testId) ? prev : [...prev, testId]));
    },
    [playTestSound, target]
  );

  const handleReplayActiveTest = useCallback(() => {
    if (!activeTest) return;
    setAnimKey((prev) => prev + 1);
    playTestSound(activeTest, target);
  }, [activeTest, playTestSound, target]);

  const finalizeGuess = useCallback(
    (isCorrect: boolean, submittedLabel: string) => {
      if (verdict) return;

      if (isCorrect) {
        const breakdown = computeDetectiveScore(completedTests.length, difficulty, streak);
        const nextStreak = streak + 1;
        setScore((prev) => prev + breakdown.totalPoints);
        setStreak(nextStreak);
        setBestStreak((prev) => Math.max(prev, nextStreak));
        setSolvedCount((prev) => prev + 1);
        setVerdict({
          isCorrect: true,
          submittedLabel,
          scoreBreakdown: breakdown,
        });
        soundManager.play('quizSuccess');
      } else {
        setStreak(0);
        setVerdict({
          isCorrect: false,
          submittedLabel,
          scoreBreakdown: null,
        });
        soundManager.play('alert');
      }
    },
    [verdict, completedTests.length, difficulty, streak]
  );

  const handleSubmitNormal = useCallback(() => {
    if (!selectedChoiceId || verdict) return;
    const picked = choices.find((c) => c.id === selectedChoiceId);
    if (!picked) return;
    finalizeGuess(picked.id === target.id, `${picked.formulaDisplay} (${picked.nameId})`);
  }, [selectedChoiceId, verdict, choices, target.id, finalizeGuess]);

  const handleSubmitHard = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      const trimmed = hardInput.trim();
      if (!trimmed || verdict) return;
      const isCorrect = matchesMysterySubstanceGuess(target, trimmed);
      finalizeGuess(isCorrect, trimmed);
    },
    [hardInput, verdict, target, finalizeGuess]
  );

  const handleNextCase = useCallback(() => {
    const updatedRecent = [...recentIds, target.id].slice(-6);
    setRecentIds(updatedRecent);
    setCurrentCase(pickMysteryCase(updatedRecent));
    setCaseNumber((prev) => prev + 1);
    setCompletedTests([]);
    setActiveTest(null);
    setAnimKey(0);
    setSelectedChoiceId(null);
    setHardInput('');
    setVerdict(null);
    soundManager.play('hop');
  }, [recentIds, target.id]);

  const handleResetSession = useCallback(() => {
    setRecentIds([]);
    setCurrentCase(pickMysteryCase([]));
    setCaseNumber(1);
    setCompletedTests([]);
    setActiveTest(null);
    setAnimKey(0);
    setSelectedChoiceId(null);
    setHardInput('');
    setVerdict(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setSolvedCount(0);
    soundManager.play('hop');
  }, []);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060C]/90 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Detektif Kimia — Lab Identifikasi Sampel Misterius"
    >
      <div className="w-full max-w-[1180px] max-h-[94vh] bg-[#090B14] border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[#F4F1EA]">
        {/* Top Bar: Clean Unboxed Telemetry */}
        <header className="px-4 py-3 border-b border-white/10 bg-[#0D101D] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0E2233] border border-[#38BDF8]/35 flex items-center justify-center shrink-0">
              <SearchCheck className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-[#F8FAFC] truncate">
                Detektif Kimia · Lab Identifikasi Sampel
              </h2>
              <div className="text-[11px] font-mono tabular-nums text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>Kasus #{String(caseNumber).padStart(2, '0')}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Skor <strong className="text-[#38BDF8]">{score}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Streak <strong className="text-[#4ADE80]">{streak}</strong>
                  {bestStreak > 0 ? ` (Rekor ${bestStreak})` : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Terpecahkan <strong className="text-[#E2E8F0]">{solvedCount}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>Pool {MYSTERY_SUBSTANCES.length} zat</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetSession}
              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-[#CBD5E1] flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Mulai ulang sesi skor & kasus"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset Sesi</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer transition-colors"
              aria-label="Tutup Detektif Kimia"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Split Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT WORKSPACE: 3D Vial + 2D Animated Test Station + 5 Diagnostic Controls */}
          <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
            {/* Dual Optical Viewport: 3D Sample Vial + 2D Test Bench */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              {/* 3D Unlabeled Mystery Sample Vial */}
              <div className="sm:col-span-5 h-[255px] sm:h-[280px] flex flex-col">
                <MysterySampleVial3D
                  form={target.form}
                  contentHex={target.vialContentHex}
                  contentOpacity={target.vialContentOpacity}
                  caseNumber={caseNumber}
                  pulseKey={animKey}
                />
              </div>

              {/* Animated 2D Diagnostic Station */}
              <div className="sm:col-span-7 h-[255px] sm:h-[280px] flex flex-col">
                <MysteryTestStation2D
                  substance={target}
                  activeTest={activeTest}
                  animKey={animKey}
                  onReplay={handleReplayActiveTest}
                />
              </div>
            </div>

            {/* Diagnostic Test Controls Deck */}
            <div className="p-3 rounded-xl bg-[#0D101D] border border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#E2E8F0]">
                  Uji Diagnostik Laboratorium
                </span>
                <span className="font-mono tabular-nums text-[#94A3B8]">
                  Uji digunakan <strong className="text-[#F8FAFC]">{completedTests.length}/5</strong>
                  {' · '}
                  Potensi skor{' '}
                  <strong className="text-[#4ADE80]">+{potentialScore.totalPoints}</strong>
                  {' '}(Efisiensi +{potentialScore.efficiencyBonus})
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {DIAGNOSTIC_TESTS_META.map((meta) => {
                  const Icon = getTestIcon(meta.id);
                  const isDone = completedTests.includes(meta.id);
                  const isActive = activeTest === meta.id;
                  return (
                    <button
                      key={meta.id}
                      type="button"
                      onClick={() => handleRunTest(meta.id)}
                      className={`px-2.5 py-2.5 rounded-xl border text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#0F273B] border-[#38BDF8] text-[#F8FAFC]'
                          : isDone
                            ? 'bg-[#0E1B1A] border-[#34D399]/40 text-[#E2E8F0] hover:border-[#34D399]'
                            : 'bg-[#121627] border-white/10 text-[#CBD5E1] hover:bg-[#192038] hover:border-white/25'
                      }`}
                      title={meta.descriptionId}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive
                              ? 'text-[#38BDF8]'
                              : isDone
                                ? 'text-[#34D399]'
                                : 'text-[#94A3B8]'
                          }`}
                        />
                        {isDone && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-[#34D399] shrink-0"
                            aria-label="Uji selesai"
                          />
                        )}
                      </div>
                      <div className="text-[11px] font-bold leading-tight">
                        {meta.shortLabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-[#64748B] leading-relaxed">
                Klik ulang tombol uji yang sudah dicentang untuk memutar ulang animasi tanpa mengurangi bonus efisiensi.
              </p>
            </div>
          </div>

          {/* RIGHT DESK: Detective Clues Notebook + Identification Panel */}
          <div className="lg:col-span-5 flex flex-col gap-3 min-w-0">
            {/* Detective Clues Notebook */}
            <section className="p-3.5 rounded-xl bg-[#0D101D] border border-white/10 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#FBBF24]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9]">
                    Buku Catatan Detektif
                  </h3>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
                  {completedTests.length} temuan
                </span>
              </div>

              {completedTests.length === 0 ? (
                <div className="p-3 rounded-lg bg-[#080A12] border border-dashed border-white/15 text-[11px] text-[#94A3B8] leading-relaxed">
                  Belum ada petunjuk tercatat. Jalankan <strong className="text-[#E2E8F0]">Uji Nyala Api</strong>, <strong className="text-[#E2E8F0]">Uji pH</strong>, <strong className="text-[#E2E8F0]">Kelarutan Air</strong>, <strong className="text-[#E2E8F0]">Spektrum &amp; Fisik</strong>, atau <strong className="text-[#E2E8F0]">Reaksi Asam</strong> untuk mencatat bukti forensik.
                </div>
              ) : (
                <ul className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                  {completedTests.map((testId) => {
                    const meta = DIAGNOSTIC_TESTS_META.find((m) => m.id === testId)!;
                    const Icon = getTestIcon(testId);
                    const isCurrent = activeTest === testId;
                    return (
                      <li
                        key={testId}
                        onClick={() => handleRunTest(testId)}
                        className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-[#101C2C] border-[#38BDF8]/50'
                            : 'bg-[#080B14] border-white/10 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F8FAFC]">
                            <Icon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                            <span>{meta.shortLabel}</span>
                          </div>
                          <span className="text-[10.5px] font-mono text-[#FBBF24] truncate">
                            {getClueHeadline(target, testId)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">
                          {getClueDetail(target, testId)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Identifikasi Sampel Panel */}
            <section className="p-3.5 rounded-xl bg-[#0D101D] border border-white/10 flex-1 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9]">
                  Identifikasi Sampel
                </h3>

                {/* Normal (4 Pilihan) vs Sulit (Ketik Rumus) Toggle */}
                <div
                  className="inline-flex rounded-lg bg-[#070912] border border-white/10 p-0.5"
                  role="group"
                  aria-label="Mode kesulitan identifikasi"
                >
                  <button
                    type="button"
                    disabled={verdict !== null}
                    onClick={() => setDifficulty('normal')}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold transition-colors ${
                      difficulty === 'normal'
                        ? 'bg-[#38BDF8] text-[#050811]'
                        : 'text-[#94A3B8] hover:text-white'
                    } ${verdict !== null ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    Normal (4 Pilihan)
                  </button>
                  <button
                    type="button"
                    disabled={verdict !== null}
                    onClick={() => setDifficulty('hard')}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold transition-colors ${
                      difficulty === 'hard'
                        ? 'bg-[#F59E0B] text-[#050811]'
                        : 'text-[#94A3B8] hover:text-white'
                    } ${verdict !== null ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    Sulit (Ketik Rumus)
                  </button>
                </div>
              </div>

              {verdict === null ? (
                difficulty === 'normal' ? (
                  <div className="flex flex-col gap-2.5 flex-1 justify-between">
                    <div className="grid grid-cols-2 gap-2">
                      {choices.map((option) => {
                        const isPicked = selectedChoiceId === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setSelectedChoiceId(option.id)}
                            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              isPicked
                                ? 'bg-[#10253A] border-[#38BDF8] text-white'
                                : 'bg-[#090C16] border-white/10 hover:bg-[#12182A] hover:border-white/25 text-[#E2E8F0]'
                            }`}
                          >
                            <div className="text-sm font-bold font-mono text-[#F8FAFC]">
                              {option.formulaDisplay}
                            </div>
                            <div className="text-[11px] font-semibold text-[#CBD5E1] mt-0.5 leading-snug">
                              {option.nameId}
                            </div>
                            <div className="text-[10px] text-[#64748B] mt-0.5">
                              {option.categoryId}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={!selectedChoiceId}
                      onClick={handleSubmitNormal}
                      className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                        selectedChoiceId
                          ? 'bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#050811] cursor-pointer'
                          : 'bg-white/5 text-[#64748B] border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <SearchCheck className="w-4 h-4" />
                      <span>Kirim Identifikasi Sampel</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitHard} className="flex flex-col gap-2.5 flex-1 justify-between">
                    <div className="space-y-2">
                      <label
                        htmlFor="mystery-hard-guess"
                        className="block text-[11px] text-[#94A3B8]"
                      >
                        Ketik rumus kimia atau nama senyawa (mis. <span className="font-mono text-[#E2E8F0]">CuSO4</span>, <span className="font-mono text-[#E2E8F0]">NaHCO3</span>, atau <span className="text-[#E2E8F0]">Asam Klorida</span>):
                      </label>
                      <input
                        id="mystery-hard-guess"
                        type="text"
                        value={hardInput}
                        onChange={(e) => setHardInput(e.target.value)}
                        placeholder="Ketik rumus kimia atau nama zat..."
                        autoComplete="off"
                        className="w-full px-3 py-2.5 rounded-xl bg-[#070912] border border-white/15 focus:border-[#F59E0B] focus:outline-none text-sm font-mono text-[#F8FAFC] placeholder:text-[#64748B]"
                      />
                      <div className="text-[10.5px] font-mono text-[#94A3B8]">
                        Mode Sulit: skor dasar <strong className="text-[#FBBF24]">+160</strong> + bonus efisiensi hingga <strong className="text-[#4ADE80]">+100</strong>.
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={!hardInput.trim()}
                      className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                        hardInput.trim()
                          ? 'bg-[#F59E0B] hover:bg-[#FBBF24] text-[#050811] cursor-pointer'
                          : 'bg-white/5 text-[#64748B] border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <SearchCheck className="w-4 h-4" />
                      <span>Kirim Dugaan Rumus</span>
                    </button>
                  </form>
                )
              ) : (
                /* Verdict & Scientific Forensic Breakdown */
                <div className="flex flex-col gap-3 flex-1 justify-between">
                  <div
                    className={`p-3 rounded-xl border space-y-2 ${
                      verdict.isCorrect
                        ? 'bg-[#091F18] border-[#34D399]/50'
                        : 'bg-[#210D14] border-[#FB7185]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {verdict.isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[#FB7185] shrink-0" />
                        )}
                        <span
                          className={`text-xs font-bold ${
                            verdict.isCorrect ? 'text-[#6EE7B7]' : 'text-[#FDA4AF]'
                          }`}
                        >
                          {verdict.isCorrect
                            ? 'Identifikasi Tepat!'
                            : 'Identifikasi Belum Tepat'}
                        </span>
                      </div>

                      {verdict.scoreBreakdown ? (
                        <span className="text-xs font-mono tabular-nums font-bold text-[#4ADE80]">
                          +{verdict.scoreBreakdown.totalPoints} poin
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-[#FDA4AF]">
                          Streak direset
                        </span>
                      )}
                    </div>

                    {/* True Identity */}
                    <div className="pt-1 border-t border-white/10">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
                        Identitas Sampel Sebenarnya
                      </div>
                      <div className="text-sm font-bold text-[#F8FAFC] mt-0.5">
                        <span className="font-mono text-[#38BDF8]">{target.formulaDisplay}</span>
                        {' — '}
                        {target.nameId}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {target.nameEn} · {target.categoryId}
                      </div>
                      {!verdict.isCorrect && (
                        <div className="text-[11px] text-[#FDA4AF] mt-1">
                          Jawabanmu: <span className="font-mono">{verdict.submittedLabel}</span>
                        </div>
                      )}
                    </div>

                    {verdict.scoreBreakdown && (
                      <div className="text-[10.5px] font-mono tabular-nums text-[#A7F3D0] pt-1 border-t border-white/10">
                        Dasar +{verdict.scoreBreakdown.basePoints} · Efisiensi ({completedTests.length}/5 uji) +{verdict.scoreBreakdown.efficiencyBonus} · Streak +{verdict.scoreBreakdown.streakBonus}
                      </div>
                    )}
                  </div>

                  {/* Scientific Breakdown */}
                  <div className="p-3 rounded-xl bg-[#080B14] border border-white/10 space-y-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#38BDF8]">
                      Analisis Forensik Kimia
                    </div>
                    <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                      {target.forensicSummaryId}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextCase}
                    className="w-full py-2.5 rounded-xl bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#050811] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>Kasus Berikutnya</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
