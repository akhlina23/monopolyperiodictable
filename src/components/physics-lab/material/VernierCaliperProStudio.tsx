import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  Crosshair,
  HelpCircle,
  Lock,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  VERNIER_12_PARTS,
  VERNIER_TEST_OBJECTS,
  VernierCameraPreset,
  VernierMode,
  VernierPrecisionMm,
  VernierTestObject,
  VernierUnit,
  computeVernierDetailedReading,
  formatIdNumber,
  getVernierScaleConfig,
  snapToPrecision,
} from './vernierCaliperData';
import { VernierCaliper2DCanvas } from './VernierCaliper2DCanvas';
import { VernierCaliper3DViewport } from './VernierCaliper3DViewport';
import { VernierCaliperEncyclopedia } from './VernierCaliperEncyclopedia';

const QUICK_PRESETS_MM = [14.7, 23.6, 41.8, 56.9, 67.2];

function randomReadingForPrecision(precisionMm: VernierPrecisionMm): number {
  const raw = 6 + Math.random() * 76;
  return snapToPrecision(raw, precisionMm);
}

export const VernierCaliperProStudio: React.FC = () => {
  const studioTopRef = useRef<HTMLDivElement | null>(null);
  const encyclopediaRef = useRef<HTMLDivElement | null>(null);

  // Core metrology state (Default: 0.1 mm / 0.01 cm Standar SMA)
  const [mode, setMode] = useState<VernierMode>('simulate');
  const [precisionMm, setPrecisionMm] = useState<VernierPrecisionMm>(0.1);
  const [unit, setUnit] = useState<VernierUnit>('mm');
  const [viewDim, setViewDim] = useState<'2d' | '3d'>('2d');
  const [trueValueMm, setTrueValueMm] = useState<number>(23.6);
  const [zeroErrorEnabled, setZeroErrorEnabled] = useState<boolean>(false);
  const [zeroErrorMm, setZeroErrorMm] = useState<number>(0.2);

  // Viewport tools
  const [showCoincidence, setShowCoincidence] = useState<boolean>(true);
  const [showZoom, setShowZoom] = useState<boolean>(true);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [activeObject, setActiveObject] = useState<VernierTestObject | null>(null);
  const [objectPickerOpen, setObjectPickerOpen] = useState<boolean>(false);
  const [showGuideOverlay, setShowGuideOverlay] = useState<boolean>(false);
  const [guideStep, setGuideStep] = useState<number>(0);

  // 3D Camera & Parallax
  const [cameraPreset, setCameraPreset] = useState<VernierCameraPreset>('whole');
  const [parallaxAngleDeg, setParallaxAngleDeg] = useState<number>(0);

  // 12-Part Anatomy highlight state
  const [activePartId, setActivePartId] = useState<number>(1);

  // Practice / Quiz state
  const [answerInput, setAnswerInput] = useState<string>('');
  const [revealed, setRevealed] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    message: string;
  } | null>(null);
  const [scoreCorrect, setScoreCorrect] = useState<number>(0);
  const [scoreTotal, setScoreTotal] = useState<number>(0);

  const effectiveZeroError = zeroErrorEnabled ? zeroErrorMm : 0;

  const reading = useMemo(
    () =>
      computeVernierDetailedReading({
        trueValueMm,
        precisionMm,
        zeroErrorMm: effectiveZeroError,
        parallaxAngleDeg: viewDim === '3d' && cameraPreset === 'parallax' ? parallaxAngleDeg : 0,
      }),
    [trueValueMm, precisionMm, effectiveZeroError, viewDim, cameraPreset, parallaxAngleDeg]
  );

  const cfg = useMemo(() => getVernierScaleConfig(precisionMm), [precisionMm]);

  const isAssessmentMode = mode === 'practice' || mode === 'quiz';
  const hideAnswers = isAssessmentMode && !revealed;

  const handleModeChange = (nextMode: VernierMode) => {
    setMode(nextMode);
    setRevealed(false);
    setFeedback(null);
    setAnswerInput('');
    if (nextMode === 'practice' || nextMode === 'quiz') {
      setIsLocked(false);
      setTrueValueMm(randomReadingForPrecision(precisionMm));
      setShowCoincidence(nextMode === 'practice');
    } else {
      setShowCoincidence(true);
    }
  };

  const handlePrecisionChange = (nextPrecision: VernierPrecisionMm) => {
    setPrecisionMm(nextPrecision);
    setTrueValueMm((prev) => snapToPrecision(prev, nextPrecision));
    setZeroErrorMm((prev) => {
      const snapped = Math.round(prev / nextPrecision) * nextPrecision;
      return Number(snapped.toFixed(4));
    });
    setRevealed(false);
    setFeedback(null);
  };

  const handleValueChange = (nextMm: number) => {
    if (isLocked) return;
    const snapped = snapToPrecision(nextMm, precisionMm);
    setTrueValueMm(snapped);
    if (activeObject) {
      // Detach fixed object if user manually moves far away from object size
      if (Math.abs(snapped - activeObject.defaultSizeMm) > 0.001) {
        setActiveObject(null);
      }
    }
    if (isAssessmentMode) {
      setRevealed(false);
      setFeedback(null);
    }
  };

  const handleStep = (dir: -1 | 1) => {
    if (isLocked) return;
    handleValueChange(trueValueMm + dir * precisionMm);
  };

  const handleSelectObject = (obj: VernierTestObject) => {
    setIsLocked(false);
    setActiveObject(obj);
    const snapped = snapToPrecision(obj.defaultSizeMm, precisionMm);
    setTrueValueMm(snapped);
    setObjectPickerOpen(false);
    if (viewDim === '3d') {
      setCameraPreset('measure');
    }
    if (isAssessmentMode) {
      setRevealed(false);
      setFeedback(null);
      setAnswerInput('');
    }
  };

  const handleRandomObject = () => {
    const pick =
      VERNIER_TEST_OBJECTS[Math.floor(Math.random() * VERNIER_TEST_OBJECTS.length)];
    const randSize = snapToPrecision(
      pick.minMm + Math.random() * (pick.maxMm - pick.minMm),
      precisionMm
    );
    const randomizedObj: VernierTestObject = {
      ...pick,
      defaultSizeMm: randSize,
    };
    handleSelectObject(randomizedObj);
  };

  const handleNewQuestion = () => {
    setIsLocked(false);
    setActiveObject(null);
    setTrueValueMm(randomReadingForPrecision(precisionMm));
    setAnswerInput('');
    setRevealed(false);
    setFeedback(null);
  };

  const handleCheckAnswer = () => {
    const cleaned = answerInput.trim().replace(',', '.');
    const parsed = Number.parseFloat(cleaned);
    if (!Number.isFinite(parsed)) {
      setFeedback({
        correct: false,
        message: `Masukkan angka hasil pengukuran dalam satuan ${unit} terlebih dahulu (contoh: ${
          unit === 'mm' ? '23,6' : '2,36'
        }).`,
      });
      return;
    }

    const expectedVal =
      unit === 'mm' ? reading.correctedMm : reading.correctedMm / 10;
    const tol = unit === 'mm' ? precisionMm * 0.55 : (precisionMm / 10) * 0.55;
    const isCorrect = Math.abs(parsed - expectedVal) <= tol;

    if (!revealed) {
      setScoreTotal((t) => t + 1);
      if (isCorrect) setScoreCorrect((c) => c + 1);
    }
    setRevealed(true);

    const expectedStr =
      unit === 'mm'
        ? `${formatIdNumber(reading.correctedMm, cfg.decimalsMm)} mm`
        : `${formatIdNumber(reading.correctedMm / 10, cfg.decimalsCm)} cm`;

    setFeedback({
      correct: isCorrect,
      message: isCorrect
        ? `Tepat sekali! Hasil pengukuran benar adalah ${expectedStr}.`
        : `Belum tepat. Jawaban benar adalah ${expectedStr} (SU = ${reading.msrMm} mm, SN = garis ke-${reading.vsrIndex} × ${formatIdNumber(
            precisionMm,
            cfg.decimalsMm
          )} mm${
            effectiveZeroError !== 0
              ? `, koreksi zero error ${effectiveZeroError > 0 ? '+' : ''}${formatIdNumber(
                  effectiveZeroError,
                  cfg.decimalsMm
                )} mm`
              : ''
          }).`,
    });
  };

  const handleSelectPartFromCanvas = (partId: number) => {
    setActivePartId(partId);
  };

  const scrollToStudio = () => {
    studioTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activePartMeta = useMemo(
    () => VERNIER_12_PARTS.find((p) => p.id === activePartId) ?? VERNIER_12_PARTS[0],
    [activePartId]
  );

  // Formatted display strings
  const displayResultNum =
    unit === 'mm'
      ? formatIdNumber(reading.correctedMm, cfg.decimalsMm)
      : formatIdNumber(reading.correctedMm / 10, cfg.decimalsCm);

  const displayMsr =
    unit === 'mm'
      ? `${reading.msrMm}`
      : formatIdNumber(reading.msrMm / 10, 1);

  const displayLc =
    unit === 'mm'
      ? formatIdNumber(precisionMm, cfg.decimalsMm)
      : formatIdNumber(precisionMm / 10, cfg.decimalsCm);

  const displayDelta =
    unit === 'mm'
      ? formatIdNumber(reading.deltaMm, cfg.decimalsMm + 1)
      : formatIdNumber(reading.deltaMm / 10, cfg.decimalsCm + 1);

  const guideSteps = [
    {
      title: 'Langkah 1 — Baca Skala Utama (SU / MSR)',
      desc: `Cari posisi garis nol (0) pada Skala Nonius. Garis milimeter terakhir pada Skala Utama tepat di sebelah KIRI angka 0 nonius adalah SU = ${reading.msrMm} mm (${formatIdNumber(
        reading.msrMm / 10,
        1
      )} cm).`,
    },
    {
      title: 'Langkah 2 — Cari Garis Berimpit pada Skala Nonius (SN / VSR)',
      desc: `Telusuri garis Skala Nonius dari 0 ke kanan hingga menemukan 1 garis yang paling segaris lurus dengan garis Skala Utama (sorotan kuning). Di posisi ini, garis ke-${reading.vsrIndex} (${reading.vsrSubLabel}) berimpit sehingga SN = ${reading.vsrIndex} × ${formatIdNumber(
        precisionMm,
        cfg.decimalsMm
      )} mm = ${formatIdNumber(reading.vsrMm, cfg.decimalsMm)} mm.`,
    },
    {
      title: 'Langkah 3 — Jumlahkan & Koreksi Kesalahan Nol',
      desc: `Hasil Terbaca = SU + (SN × NST) = ${reading.msrMm} + ${formatIdNumber(
        reading.vsrMm,
        cfg.decimalsMm
      )} = ${formatIdNumber(reading.totalObservedMm, cfg.decimalsMm)} mm${
        effectiveZeroError !== 0
          ? `. Karena Zero Error = ${effectiveZeroError > 0 ? '+' : ''}${formatIdNumber(
              effectiveZeroError,
              cfg.decimalsMm
            )} mm, maka Hasil Sebenarnya = ${formatIdNumber(
              reading.totalObservedMm,
              cfg.decimalsMm
            )} − (${formatIdNumber(effectiveZeroError, cfg.decimalsMm)}) = ${formatIdNumber(
              reading.correctedMm,
              cfg.decimalsMm
            )} mm.`
          : ` (${formatIdNumber(reading.correctedMm / 10, cfg.decimalsCm)} cm).`
      }`,
    },
  ];

  return (
    <div ref={studioTopRef} className="space-y-4">
      {/* 1. Top MechSimulator-Style Control Ribbon */}
      <div className="rounded-xl bg-[#0B1222]/95 border border-white/12 p-3 sm:p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* MODE switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Mode
            </span>
            <div className="inline-flex items-center rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-xs">
              {(
                [
                  { id: 'simulate', label: 'Simulasi' },
                  { id: 'explore', label: 'Eksplorasi' },
                  { id: 'practice', label: 'Latihan' },
                  { id: 'quiz', label: 'Kuis' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeChange(m.id)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    mode === m.id
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* PRECISION (NST / LC) switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Ketelitian (NST)
            </span>
            <div className="inline-flex items-center rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-xs font-mono">
              {(
                [
                  { val: 0.1 as VernierPrecisionMm, label: '0,1 mm (SMA)' },
                  { val: 0.05 as VernierPrecisionMm, label: '0,05 mm' },
                  { val: 0.02 as VernierPrecisionMm, label: '0,02 mm' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => handlePrecisionChange(opt.val)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    precisionMm === opt.val
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Second Row: Zero Error Control + Active Mode Hint */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Zero Error
            </span>
            <div className="inline-flex items-center rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setZeroErrorEnabled(false)}
                className={`px-2.5 py-0.5 rounded-md font-semibold cursor-pointer whitespace-nowrap ${
                  !zeroErrorEnabled
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                Off
              </button>
              <button
                type="button"
                onClick={() => setZeroErrorEnabled(true)}
                className={`px-2.5 py-0.5 rounded-md font-semibold cursor-pointer whitespace-nowrap ${
                  zeroErrorEnabled
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                On
              </button>
            </div>

            {zeroErrorEnabled && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                {[-0.3, -0.2, -0.1, 0.1, 0.2, 0.3].map((offset) => {
                  const active = Math.abs(zeroErrorMm - offset) < 0.005;
                  return (
                    <button
                      key={offset}
                      type="button"
                      onClick={() =>
                        setZeroErrorMm(
                          Number(
                            (Math.round(offset / precisionMm) * precisionMm).toFixed(4)
                          )
                        )
                      }
                      className={`px-2 py-0.5 rounded border cursor-pointer tabular-nums ${
                        active
                          ? offset > 0
                            ? 'bg-rose-500/25 border-rose-400/70 text-rose-200 font-bold'
                            : 'bg-sky-500/25 border-sky-400/70 text-sky-200 font-bold'
                          : 'bg-slate-950/80 border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {offset > 0 ? `+${formatIdNumber(offset, 1)}` : formatIdNumber(offset, 1)} mm
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              encyclopediaRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              })
            }
            className="px-2.5 py-1 rounded-lg bg-amber-400/18 border border-amber-400/55 text-[11px] font-bold text-amber-200 hover:bg-amber-400/28 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Ensiklopedia 12 Bagian</span>
          </button>
        </div>
      </div>

      {/* 2. Main Interactive 2D / 3D Viewport Shell */}
      <div className="relative rounded-xl bg-[#070B14] border border-white/12 p-2.5 sm:p-3 space-y-2.5">
        {/* Top-Right Floating Controls Bar (solid dark-slate, zero backdrop-blur over WebGL) */}
        <div className="flex flex-wrap items-center justify-between gap-2 z-20 relative">
          <div className="text-[11px] text-[#94A3B8] flex items-center gap-2">
            {activeObject ? (
              <span className="px-2.5 py-1 rounded-md bg-sky-500/18 border border-sky-400/45 text-sky-200 font-semibold">
                Objek: {activeObject.nameId} ({activeObject.zoneLabel})
              </span>
            ) : mode === 'explore' ? (
              <span className="px-2.5 py-1 rounded-md bg-emerald-500/18 border border-emerald-400/45 text-emerald-200 font-semibold">
                Mode Eksplorasi — Klik bagian jangka sorong pada kanvas untuk melihat penjelasan
              </span>
            ) : (
              <span>
                {viewDim === '2d'
                  ? 'Seret rahang geser pada kanvas · Klik langsung sekrup pengunci di atas rel untuk mengunci/membuka.'
                  : 'Seret untuk memutar 3D · Klik langsung sekrup pengunci pada model 3D untuk mengunci/membuka.'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {/* 2D | 3D Toggle */}
            <div className="inline-flex items-center rounded-lg bg-[#0D1528] border border-white/15 p-0.5 font-bold">
              <button
                type="button"
                onClick={() => setViewDim('2d')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  viewDim === '2d'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                2D
              </button>
              <button
                type="button"
                onClick={() => setViewDim('3d')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  viewDim === '3d'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                3D
              </button>
            </div>

            {/* Coincidence Toggle */}
            <button
              type="button"
              onClick={() => setShowCoincidence((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                showCoincidence
                  ? 'bg-amber-500/22 border-amber-400/70 text-amber-200'
                  : 'bg-[#0D1528] border-white/15 text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>Coincidence</span>
            </button>

            {/* Zoom Loupe Toggle (2D only) */}
            {viewDim === '2d' && (
              <button
                type="button"
                onClick={() => setShowZoom((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  showZoom
                    ? 'bg-sky-500/22 border-sky-400/70 text-sky-200'
                    : 'bg-[#0D1528] border-white/15 text-[#CBD5E1] hover:text-white'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                <span>Zoom</span>
              </button>
            )}

            {/* mm | cm Unit Switch */}
            <div className="inline-flex items-center rounded-lg bg-[#0D1528] border border-white/15 p-0.5 font-mono font-bold">
              <button
                type="button"
                onClick={() => setUnit('mm')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  unit === 'mm'
                    ? 'bg-sky-500/30 text-sky-200'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                mm
              </button>
              <button
                type="button"
                onClick={() => setUnit('cm')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  unit === 'cm'
                    ? 'bg-sky-500/30 text-sky-200'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                cm
              </button>
            </div>

            {/* Locked status indicator (locking/unlocking is done by clicking the locking screw directly) */}
            {isLocked && (
              <span className="px-2.5 py-1.5 rounded-lg border bg-amber-500/20 border-amber-400/70 text-amber-200 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Terkunci · Klik sekrup</span>
              </span>
            )}
          </div>
        </div>

        {/* Viewport Stage (2D SVG or 3D Three.js) */}
        <div className="relative">
          {viewDim === '2d' ? (
            <VernierCaliper2DCanvas
              reading={reading}
              unit={unit}
              mode={mode}
              showCoincidence={showCoincidence}
              showZoom={showZoom}
              isLocked={isLocked}
              activeObject={activeObject}
              highlightedPartId={mode === 'explore' ? activePartId : null}
              onDragChangeMm={handleValueChange}
              onToggleLock={() => setIsLocked((v) => !v)}
              onSelectPart={handleSelectPartFromCanvas}
            />
          ) : (
            <VernierCaliper3DViewport
              reading={reading}
              unit={unit}
              showCoincidence={showCoincidence}
              isLocked={isLocked}
              activeObject={activeObject}
              cameraPreset={cameraPreset}
              onChangeCameraPreset={setCameraPreset}
              parallaxAngleDeg={parallaxAngleDeg}
              onChangeParallaxAngle={setParallaxAngleDeg}
              onToggleLock={() => setIsLocked((v) => !v)}
              hideReadingBadge={hideAnswers}
            />
          )}

          {/* Action Buttons Bar: "Ukur Objek" & "Tunjukkan Cara Membaca" */}
          <div className="flex flex-wrap items-center justify-end gap-2 mt-2.5">
            {activeObject && (
              <button
                type="button"
                onClick={() => setActiveObject(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-rose-400/55 cursor-pointer"
              >
                Kosongkan Rahang
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setObjectPickerOpen((v) => !v);
                setShowGuideOverlay(false);
              }}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                objectPickerOpen || activeObject
                  ? 'bg-sky-500/22 border-sky-400/75 text-sky-100'
                  : 'bg-[#10182B] border-white/18 text-[#F4F1EA] hover:border-sky-400/60'
              }`}
            >
              <Box className="w-3.5 h-3.5 text-sky-300" />
              <span>Ukur Objek</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowGuideOverlay((v) => !v);
                setObjectPickerOpen(false);
                setGuideStep(0);
              }}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                showGuideOverlay
                  ? 'bg-emerald-500/22 border-emerald-400/75 text-emerald-100'
                  : 'bg-[#10182B] border-white/18 text-[#F4F1EA] hover:border-emerald-400/60'
              }`}
            >
              <Play className="w-3.5 h-3.5 text-emerald-300" />
              <span>Tunjukkan Cara Membaca</span>
            </button>
          </div>

          {/* 12-Object Workshop Picker Popover */}
          {objectPickerOpen && (
            <div className="mt-2.5 rounded-xl bg-[#0D1528] border border-sky-400/45 p-3.5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Pilih Objek Bengkel untuk Diukur (12 Benda)
                  </h4>
                  <p className="text-[11px] text-[#94A3B8]">
                    8 objek Rahang Luar (biru), 1 objek Rahang Dalam (hijau), dan 3 objek Tangkai Kedalaman (amber).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setObjectPickerOpen(false)}
                  aria-label="Tutup pemilih objek"
                  className="p-1.5 rounded-lg bg-slate-900 border border-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {VERNIER_TEST_OBJECTS.map((obj) => {
                  const selected = activeObject?.id === obj.id;
                  const zoneDot =
                    obj.zone === 'outside'
                      ? 'bg-sky-400'
                      : obj.zone === 'inside'
                      ? 'bg-emerald-400'
                      : 'bg-amber-400';
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => handleSelectObject(obj)}
                      className={`text-left rounded-lg p-2.5 border transition-colors cursor-pointer space-y-1 ${
                        selected
                          ? 'bg-sky-500/22 border-sky-400/80'
                          : 'bg-slate-950/85 border-white/10 hover:border-sky-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#F4F1EA] leading-tight">
                          {obj.nameId}
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${zoneDot}`}
                          title={obj.zoneLabel}
                        />
                      </div>
                      <div className="text-[10px] text-[#94A3B8]">{obj.zoneLabel}</div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveObject(null);
                  setObjectPickerOpen(false);
                }}
                className="w-full py-2 rounded-lg bg-slate-950/90 border border-white/12 text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-white/30 cursor-pointer"
              >
                Kosongkan Rahang (Lepas Objek)
              </button>
            </div>
          )}

          {/* Guided "Tunjukkan Cara Membaca" Walkthrough Card */}
          {showGuideOverlay && (
            <div className="mt-2.5 rounded-xl bg-[#0D1528] border border-emerald-400/45 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Panduan Interaktif Membaca Posisi Saat Ini ({guideStep + 1} / 3)
                </span>
                <button
                  type="button"
                  onClick={() => setShowGuideOverlay(false)}
                  aria-label="Tutup panduan"
                  className="p-1 rounded-md text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <h5 className="text-sm font-bold text-[#F4F1EA]">
                  {guideSteps[guideStep].title}
                </h5>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {guideSteps[guideStep].desc}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  {guideSteps.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setGuideStep(idx)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        guideStep === idx
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-900 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Langkah {idx + 1}
                    </button>
                  ))}
                </div>
                {guideStep < 2 ? (
                  <button
                    type="button"
                    onClick={() => setGuideStep((s) => Math.min(2, s + 1))}
                    className="px-3 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/60 text-xs font-bold text-emerald-100 hover:bg-emerald-500/35 cursor-pointer"
                  >
                    Lanjut →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowGuideOverlay(false)}
                    className="px-3 py-1 rounded-lg bg-sky-500/25 border border-sky-400/60 text-xs font-bold text-sky-100 hover:bg-sky-500/35 cursor-pointer"
                  >
                    Selesai
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Explore Mode Live Inspector Strip */}
          {mode === 'explore' && (
            <div className="mt-2.5 rounded-xl bg-sky-500/12 border border-sky-400/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <div className="text-xs font-bold text-sky-300">
                  Bagian #{activePartMeta.id}: {activePartMeta.nameId} ({activePartMeta.nameEn})
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {activePartMeta.shortDesc} {activePartMeta.detailedDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  encyclopediaRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/60 text-xs font-bold text-sky-100 hover:bg-sky-500/35 cursor-pointer whitespace-nowrap"
              >
                Lihat di Diagram 12 Bagian ↓
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. Precision Slider + Fine Steppers + Presets */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-slate-950/75 border border-white/10 p-3">
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleStep(-1)}
          aria-label="Kurangi 1 NST"
          className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/12 text-xs font-mono text-[#CBD5E1] hover:text-white hover:border-sky-400/60 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
          <span>1 NST</span>
        </button>

        <input
          type="range"
          disabled={isLocked}
          min={0}
          max={100}
          step={precisionMm}
          value={trueValueMm}
          onChange={(e) => handleValueChange(Number(e.target.value))}
          aria-label="Slider presisi Jangka Sorong"
          className="flex-1 min-w-[180px] accent-sky-400 cursor-pointer disabled:opacity-50"
        />

        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleStep(1)}
          aria-label="Tambah 1 NST"
          className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/12 text-xs font-mono text-[#CBD5E1] hover:text-white hover:border-sky-400/60 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>1 NST</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsLocked(false);
            setActiveObject(null);
            handleValueChange(randomReadingForPrecision(precisionMm));
          }}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-white/12 text-[#CBD5E1] hover:text-white hover:border-sky-400/60 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>Acak</span>
        </button>

        <div className="flex flex-wrap items-center gap-1">
          {QUICK_PRESETS_MM.map((mm) => (
            <button
              key={mm}
              type="button"
              disabled={isLocked}
              onClick={() => handleValueChange(mm)}
              className="px-2 py-1 rounded-md text-[11px] font-mono tabular-nums bg-slate-900 border border-white/10 text-[#CBD5E1] hover:border-sky-400/60 disabled:opacity-40 cursor-pointer"
            >
              {unit === 'mm'
                ? `${formatIdNumber(mm, 1)} mm`
                : `${formatIdNumber(mm / 10, 2)} cm`}
            </button>
          ))}
        </div>
      </div>

      {/* 4. MechSimulator-Style Digital LED Readout + SU / SN / NST Cards + Formula Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 font-mono tabular-nums">
        {/* Glowing Green Digital LED Card */}
        <div className="lg:col-span-3 rounded-xl bg-[#050C09] border border-emerald-500/35 p-4 flex flex-col items-center justify-center text-center shadow-inner">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400/80">
            {hideAnswers ? 'JAWABAN KAMU' : 'HASIL UKUR'}
          </div>
          <div
            className={`text-3xl sm:text-4xl font-black tracking-tight mt-1 ${
              hideAnswers
                ? 'text-emerald-400/65'
                : 'text-[#34F588] drop-shadow-[0_0_12px_rgba(52,245,136,0.45)]'
            }`}
          >
            {hideAnswers ? '??,??' : displayResultNum}
          </div>
          <div className="text-xs font-semibold text-emerald-300/85 mt-1">
            {unit}
            {!hideAnswers && (
              <span className="text-[#94A3B8] ml-1.5">
                (
                {unit === 'mm'
                  ? `${formatIdNumber(reading.correctedMm / 10, cfg.decimalsCm)} cm`
                  : `${formatIdNumber(reading.correctedMm, cfg.decimalsMm)} mm`}
                )
              </span>
            )}
          </div>
        </div>

        {/* 3 Top-Accented Readout Cards: SU, SN, NST */}
        <div className="lg:col-span-4 grid grid-cols-3 gap-2.5">
          {/* SU / MSR */}
          <div className="rounded-xl bg-[#0B1222] border border-white/10 border-t-2 border-t-sky-400 p-3 flex flex-col items-center justify-center text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
              SU (MSR)
            </div>
            <div
              className={`text-xl sm:text-2xl font-black text-[#F4F1EA] mt-1 transition-all ${
                hideAnswers ? 'blur-md select-none opacity-65' : ''
              }`}
            >
              {displayMsr}
            </div>
            <div className="text-[10px] text-[#94A3B8] mt-0.5">{unit}</div>
          </div>

          {/* SN / VSR */}
          <div className="rounded-xl bg-[#0B1222] border border-white/10 border-t-2 border-t-emerald-400 p-3 flex flex-col items-center justify-center text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              SN (VSR)
            </div>
            <div
              className={`text-xl sm:text-2xl font-black text-[#F4F1EA] mt-1 transition-all ${
                hideAnswers ? 'blur-md select-none opacity-65' : ''
              }`}
            >
              {reading.vsrIndex}
            </div>
            <div
              className={`text-[10px] text-[#94A3B8] mt-0.5 leading-tight ${
                hideAnswers ? 'blur-sm select-none opacity-60' : ''
              }`}
            >
              {reading.vsrSubLabel}
            </div>
          </div>

          {/* NST / LC */}
          <div className="rounded-xl bg-[#0B1222] border border-white/10 border-t-2 border-t-amber-400 p-3 flex flex-col items-center justify-center text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              NST (LC)
            </div>
            <div
              className={`text-xl sm:text-2xl font-black text-[#F4F1EA] mt-1 transition-all ${
                hideAnswers ? 'blur-md select-none opacity-65' : ''
              }`}
            >
              {displayLc}
            </div>
            <div className="text-[10px] text-[#94A3B8] mt-0.5">{unit}</div>
          </div>
        </div>

        {/* Formula Breakdown + Laporan + KR & Ketelitian Card */}
        <div className="lg:col-span-5 rounded-xl bg-[#0B1222] border border-white/10 p-3.5 flex flex-col justify-between gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2">
            <span className="text-xs font-bold text-sky-300">
              Hasil = SU + (SN × NST)
            </span>
            <span className="text-[10px] text-[#94A3B8]">
              SU: Skala Utama · SN: Skala Nonius · NST: Ketelitian
            </span>
          </div>

          <div
            className={`space-y-1 text-xs transition-all ${
              hideAnswers ? 'blur-md select-none opacity-60 pointer-events-none' : ''
            }`}
          >
            <div className="text-[#CBD5E1]">
              = {displayMsr} + ({reading.vsrIndex} × {displayLc})
            </div>
            <div className="text-[#CBD5E1]">
              = {displayMsr} +{' '}
              {unit === 'mm'
                ? formatIdNumber(reading.vsrMm, cfg.decimalsMm)
                : formatIdNumber(reading.vsrMm / 10, cfg.decimalsCm)}
              {effectiveZeroError !== 0 && (
                <span className="text-rose-300">
                  {' '}
                  − ({effectiveZeroError > 0 ? '+' : ''}
                  {unit === 'mm'
                    ? formatIdNumber(effectiveZeroError, cfg.decimalsMm)
                    : formatIdNumber(effectiveZeroError / 10, cfg.decimalsCm)}
                  )
                </span>
              )}
            </div>
            <div className="text-sm font-black text-amber-300">
              = {displayResultNum} {unit}
            </div>

            <div className="pt-1.5 mt-1 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#F4F1EA]">
                Laporan: ({displayResultNum} ± {displayDelta}) {unit}
              </span>
              <span className="text-[#94A3B8]">
                KR: <strong className="text-amber-200">{formatIdNumber(reading.krPct, 2)}%</strong> ·
                Teliti:{' '}
                <strong className="text-emerald-300">
                  {formatIdNumber(reading.accuracyPct, 2)}%
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Practice & Quiz Interactive Answer Bar */}
      {isAssessmentMode && (
        <div className="rounded-xl bg-[#0B1222] border border-sky-400/35 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <label
                htmlFor="vernier-practice-input"
                className="text-xs font-bold text-sky-200 whitespace-nowrap"
              >
                Jawaban ({unit}):
              </label>
              <input
                id="vernier-practice-input"
                type="text"
                inputMode="decimal"
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCheckAnswer();
                }}
                placeholder={unit === 'mm' ? 'Contoh: 23,6' : 'Contoh: 2,36'}
                className="w-36 sm:w-44 px-3 py-1.5 rounded-lg bg-slate-950 border border-white/20 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={handleCheckAnswer}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Periksa</span>
              </button>
              <button
                type="button"
                onClick={handleNewQuestion}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-sky-400/55 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Soal Baru</span>
              </button>
              <button
                type="button"
                onClick={handleRandomObject}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-sky-400/55 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Box className="w-3.5 h-3.5 text-sky-300" />
                <span>Ukur Objek Acak</span>
              </button>
            </div>

            <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-white/12 text-xs font-mono font-bold text-[#F4F1EA] tabular-nums whitespace-nowrap">
              Skor: <span className="text-emerald-300">{scoreCorrect}</span> / {scoreTotal}
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-lg p-3 text-xs font-medium border ${
                feedback.correct
                  ? 'bg-emerald-500/15 border-emerald-400/55 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/55 text-rose-200'
              }`}
            >
              {feedback.message}
            </div>
          )}
        </div>
      )}

      {/* 6. Complete 5-Tab Vernier Caliper Encyclopedia (12 Parts + Types + LC + Zero Error + Reading) */}
      <div ref={encyclopediaRef} className="pt-2">
        <VernierCaliperEncyclopedia
          activePartId={activePartId}
          onSelectPart={(id) => setActivePartId(id)}
          onApplyPrecision={(p) => {
            handlePrecisionChange(p);
            scrollToStudio();
          }}
          onSimulateZeroError={(offsetMm) => {
            setZeroErrorEnabled(true);
            setZeroErrorMm(offsetMm);
            setTrueValueMm(0);
            setActiveObject(null);
            setMode('simulate');
            scrollToStudio();
          }}
          onOpenParallax3D={() => {
            setViewDim('3d');
            setCameraPreset('parallax');
            setParallaxAngleDeg(14);
            setShowCoincidence(true);
            scrollToStudio();
          }}
        />
      </div>
    </div>
  );
};
