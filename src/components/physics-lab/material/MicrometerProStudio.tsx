import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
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
  MICROMETER_TEST_OBJECTS,
  MicrometerCameraPreset,
  MicrometerDepthRodMm,
  MicrometerInstrumentType,
  MicrometerMode,
  MicrometerScrewType,
  MicrometerTestObject,
  computeMicrometerDetailedReading,
  formatMicroId,
  getMicrometerPartsByType,
  snapMicrometerMm,
} from './micrometerData';
import { Micrometer2DCanvas } from './Micrometer2DCanvas';
import { Micrometer3DViewport } from './Micrometer3DViewport';
import { MicrometerEncyclopedia } from './MicrometerEncyclopedia';

const QUICK_PRESETS_MM = [2.48, 5.76, 8.35, 10.96, 15.62];

function randomScrewMm(): number {
  return snapMicrometerMm(1.25 + Math.random() * 21.5);
}

export const MicrometerProStudio: React.FC = () => {
  const studioTopRef = useRef<HTMLDivElement | null>(null);
  const encyclopediaRef = useRef<HTMLDivElement | null>(null);

  // Core Micrometer State
  const [mode, setMode] = useState<MicrometerMode>('simulate');
  const [instrumentType, setInstrumentType] =
    useState<MicrometerInstrumentType>('outside');
  const [screwType, setScrewType] = useState<MicrometerScrewType>('0.5x50');
  const [depthRodMm, setDepthRodMm] = useState<MicrometerDepthRodMm>(0);
  const [viewDim, setViewDim] = useState<'2d' | '3d'>('2d');
  const [screwTravelMm, setScrewTravelMm] = useState<number>(5.76);
  const [zeroErrorEnabled, setZeroErrorEnabled] = useState<boolean>(false);
  const [zeroErrorMm, setZeroErrorMm] = useState<number>(0.03);

  // Viewport tools
  const [showZoom, setShowZoom] = useState<boolean>(true);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [activeObject, setActiveObject] = useState<MicrometerTestObject | null>(
    null
  );
  const [objectPickerOpen, setObjectPickerOpen] = useState<boolean>(false);
  const [showGuideOverlay, setShowGuideOverlay] = useState<boolean>(false);
  const [guideStep, setGuideStep] = useState<number>(0);

  // 3D Camera & Parallax
  const [cameraPreset, setCameraPreset] =
    useState<MicrometerCameraPreset>('whole');
  const [parallaxAngleDeg, setParallaxAngleDeg] = useState<number>(0);

  // Encyclopedia Anatomy Part Highlight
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
      computeMicrometerDetailedReading({
        instrumentType,
        screwTravelMm,
        screwType,
        depthRodMm,
        zeroErrorMm: effectiveZeroError,
        parallaxAngleDeg:
          viewDim === '3d' && cameraPreset === 'parallax' ? parallaxAngleDeg : 0,
      }),
    [
      instrumentType,
      screwTravelMm,
      screwType,
      depthRodMm,
      effectiveZeroError,
      viewDim,
      cameraPreset,
      parallaxAngleDeg,
    ]
  );

  const filteredObjects = useMemo(
    () =>
      MICROMETER_TEST_OBJECTS.filter(
        (obj) => obj.instrumentType === instrumentType
      ),
    [instrumentType]
  );

  const partsList = useMemo(
    () => getMicrometerPartsByType(instrumentType),
    [instrumentType]
  );
  const activePartMeta = useMemo(
    () => partsList.find((p) => p.id === activePartId) ?? partsList[0],
    [partsList, activePartId]
  );

  const isAssessmentMode = mode === 'practice' || mode === 'quiz';
  const hideAnswers = isAssessmentMode && !revealed;

  const handleModeChange = (nextMode: MicrometerMode) => {
    setMode(nextMode);
    setRevealed(false);
    setFeedback(null);
    setAnswerInput('');
    if (nextMode === 'practice' || nextMode === 'quiz') {
      setIsLocked(false);
      setActiveObject(null);
      setScrewTravelMm(randomScrewMm());
    }
  };

  const handleInstrumentTypeChange = (nextType: MicrometerInstrumentType) => {
    setInstrumentType(nextType);
    setActiveObject(null);
    setActivePartId(1);
    setRevealed(false);
    setFeedback(null);
    if (nextType !== 'outside') {
      setScrewType('0.5x50');
    }
  };

  const handleScrewChange = (nextMm: number) => {
    if (isLocked) return;
    const snapped = snapMicrometerMm(nextMm);
    setScrewTravelMm(snapped);
    if (activeObject && Math.abs(snapped - activeObject.defaultScrewMm) > 0.005) {
      setActiveObject(null);
    }
    if (isAssessmentMode) {
      setRevealed(false);
      setFeedback(null);
    }
  };

  const handleStep = (deltaMm: number) => {
    if (isLocked) return;
    handleScrewChange(screwTravelMm + deltaMm);
  };

  const handleSelectObject = (obj: MicrometerTestObject) => {
    setIsLocked(false);
    setActiveObject(obj);
    setScrewTravelMm(snapMicrometerMm(obj.defaultScrewMm));
    setObjectPickerOpen(false);
    if (isAssessmentMode) {
      setRevealed(false);
      setFeedback(null);
      setAnswerInput('');
    }
  };

  const handleRandomObject = () => {
    const pool = filteredObjects.length > 0 ? filteredObjects : MICROMETER_TEST_OBJECTS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const randSize = snapMicrometerMm(
      pick.minMm + Math.random() * (pick.maxMm - pick.minMm)
    );
    handleSelectObject({ ...pick, defaultScrewMm: randSize });
  };

  const handleNewQuestion = () => {
    setIsLocked(false);
    setActiveObject(null);
    setScrewTravelMm(randomScrewMm());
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
        message: 'Masukkan angka hasil pengukuran dalam mm terlebih dahulu (contoh: 5,76).',
      });
      return;
    }

    const expectedVal = reading.correctedMm;
    const isCorrect = Math.abs(parsed - expectedVal) <= 0.015;

    if (!revealed) {
      setScoreTotal((t) => t + 1);
      if (isCorrect) setScoreCorrect((c) => c + 1);
    }
    setRevealed(true);

    setFeedback({
      correct: isCorrect,
      message: isCorrect
        ? `Tepat sekali! Hasil pengukuran benar adalah ${formatMicroId(expectedVal, 2)} mm.`
        : `Belum tepat. Jawaban benar adalah ${formatMicroId(expectedVal, 2)} mm (${
            reading.baseOffsetMm > 0
              ? `Offset ${formatMicroId(reading.baseOffsetMm, 2)} + `
              : ''
          }SU ${formatMicroId(reading.msrMm, 2)} + SP ${reading.csrIndex} × 0,01${
            effectiveZeroError !== 0
              ? `, koreksi zero error ${effectiveZeroError > 0 ? '+' : ''}${formatMicroId(
                  effectiveZeroError,
                  2
                )} mm`
              : ''
          }).`,
    });
  };

  const scrollToStudio = () => {
    studioTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const formulaHeading =
    instrumentType === 'depth'
      ? 'KEDALAMAN = BATANG + SU + (SP × NST)'
      : instrumentType === 'inside'
      ? 'BORE = RAHANG (5,00) + SU + (SP × NST)'
      : 'HASIL = SU + (SP × NST)';

  const guideSteps = [
    {
      title: `Langkah 1 — Baca Skala Utama (SU / MSR)${
        instrumentType !== 'outside' ? ' (Skala Terbalik Kanan → Kiri)' : ''
      }`,
      desc:
        instrumentType === 'outside'
          ? `Amati garis terakhir pada selubung utama tepat di sebelah KIRI tepi miring thimble. Di posisi ini terbaca SU = ${formatMicroId(
              reading.msrMm,
              2
            )} mm (${
              reading.hasHalfMm
                ? 'garis bawah +0,5 mm sudah terlihat!'
                : 'tepat setelah garis atas utuh.'
            })`
          : `Pada mikrometer ${
              instrumentType === 'depth' ? 'kedalaman' : 'dalam'
            }, angka skala utama bertambah dari KANAN ke KIRI (0 → 25). Angka terakhir yang baru saja dilewati tepi thimble adalah SU = ${formatMicroId(
              reading.msrMm,
              2
            )} mm.`,
    },
    {
      title: 'Langkah 2 — Baca Skala Putar (SP / CSR) pada Garis Datum',
      desc: `Cari garis skala melingkar pada tepi miring thimble yang tepat segaris lurus dengan garis datum horizontal. Di posisi ini garis ke-${reading.csrIndex} sejajar datum, sehingga SP = ${reading.csrIndex} × 0,01 mm = ${formatMicroId(
        reading.csrMm,
        2
      )} mm.`,
    },
    {
      title: 'Langkah 3 — Jumlahkan Offset, SU, SP & Koreksi Zero Error',
      desc: `${
        reading.baseOffsetMm > 0
          ? `Tambahkan offset dasar (${reading.baseOffsetLabel} = ${formatMicroId(
              reading.baseOffsetMm,
              2
            )} mm): `
          : ''
      }${
        reading.baseOffsetMm > 0
          ? `${formatMicroId(reading.baseOffsetMm, 2)} + `
          : ''
      }${formatMicroId(reading.msrMm, 2)} + ${formatMicroId(
        reading.csrMm,
        2
      )} = ${formatMicroId(reading.totalObservedMm, 2)} mm${
        effectiveZeroError !== 0
          ? `. Koreksi zero error (${effectiveZeroError > 0 ? '+' : ''}${formatMicroId(
              effectiveZeroError,
              2
            )} mm) → Hasil Sebenarnya = ${formatMicroId(reading.correctedMm, 2)} mm.`
          : '.'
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

          {/* INSTRUMENT TYPE switcher (Outside / Depth / Inside) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Instrumen
            </span>
            <div className="inline-flex items-center rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-xs">
              {(
                [
                  { id: 'outside', label: 'Luar (Outside)' },
                  { id: 'depth', label: 'Kedalaman (Depth)' },
                  { id: 'inside', label: 'Dalam (Inside)' },
                ] as const
              ).map((inst) => (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => handleInstrumentTypeChange(inst.id)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    instrumentType === inst.id
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {inst.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Second Row: Screw Pitch OR Depth Rod OR Inside Jaw Badge + Zero Error + Encyclopedia */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/8">
          <div className="flex flex-wrap items-center gap-3">
            {/* Instrument-specific config */}
            {instrumentType === 'outside' && (
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Ulir
                </span>
                <div className="inline-flex items-center rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-xs font-mono">
                  <button
                    type="button"
                    onClick={() => setScrewType('0.5x50')}
                    className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer whitespace-nowrap ${
                      screwType === '0.5x50'
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    0,5 mm × 50
                  </button>
                  <button
                    type="button"
                    onClick={() => setScrewType('1.0x100')}
                    className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer whitespace-nowrap ${
                      screwType === '1.0x100'
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    1 mm × 100
                  </button>
                </div>
              </div>
            )}

            {instrumentType === 'depth' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Batang
                </span>
                <div className="inline-flex items-center rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-xs font-mono">
                  {([0, 25, 50, 75] as MicrometerDepthRodMm[]).map((rod) => (
                    <button
                      key={rod}
                      type="button"
                      onClick={() => setDepthRodMm(rod)}
                      className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer whitespace-nowrap ${
                        depthRodMm === rod
                          ? 'bg-sky-500 text-slate-950 font-bold'
                          : 'text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {rod}–{rod + 25} mm
                    </button>
                  ))}
                </div>
              </div>
            )}

            {instrumentType === 'inside' && (
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Rentang Rahang
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-sky-500/18 border border-sky-400/45 text-xs font-mono font-bold text-sky-200">
                  5–30 mm (Offset +5,00 mm)
                </span>
              </div>
            )}

            {/* Zero Error Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                Zero Error
              </span>
              <div className="inline-flex items-center rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setZeroErrorEnabled(false)}
                  className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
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
                  className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                    zeroErrorEnabled
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  On
                </button>
              </div>

              {zeroErrorEnabled && (
                <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono">
                  {[-0.05, -0.02, 0.02, 0.05].map((off) => {
                    const active = Math.abs(zeroErrorMm - off) < 0.002;
                    return (
                      <button
                        key={off}
                        type="button"
                        onClick={() => setZeroErrorMm(off)}
                        className={`px-2 py-0.5 rounded border cursor-pointer tabular-nums ${
                          active
                            ? off > 0
                              ? 'bg-rose-500/25 border-rose-400/70 text-rose-200 font-bold'
                              : 'bg-sky-500/25 border-sky-400/70 text-sky-200 font-bold'
                            : 'bg-slate-950/80 border-white/10 text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {off > 0 ? `+${formatMicroId(off, 2)}` : formatMicroId(off, 2)} mm
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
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
            <span>Ensiklopedia ({partsList.length} Bagian)</span>
          </button>
        </div>
      </div>

      {/* 2. Main Interactive 2D / 3D Viewport Shell */}
      <div className="relative rounded-xl bg-[#070B14] border border-white/12 p-2.5 sm:p-3 space-y-2.5">
        {/* Top Controls Row (Zero backdrop-blur over WebGL) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-[#94A3B8] flex items-center gap-2">
            {activeObject ? (
              <span className="px-2.5 py-1 rounded-md bg-sky-500/18 border border-sky-400/45 text-sky-200 font-semibold">
                Objek: {activeObject.nameId}
              </span>
            ) : mode === 'explore' ? (
              <span className="px-2.5 py-1 rounded-md bg-emerald-500/18 border border-emerald-400/45 text-emerald-200 font-semibold">
                Mode Eksplorasi — Klik bagian mikrometer untuk melihat penjelasan detail
              </span>
            ) : (
              <span>
                {viewDim === '2d'
                  ? 'Seret thimble untuk memutar poros · Klik langsung tuas pengunci untuk mengunci/membuka.'
                  : 'Seret untuk memutar 3D · Klik langsung tuas pengunci pada model 3D untuk mengunci/membuka.'}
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

            {/* Zoom Toggle (2D only) */}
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

            {/* Locked Status Chip (Lock/unlock done directly on the physical Lock Lever!) */}
            {isLocked && (
              <span className="px-2.5 py-1.5 rounded-lg border bg-amber-500/20 border-amber-400/70 text-amber-200 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Terkunci · Klik tuas pengunci</span>
              </span>
            )}
          </div>
        </div>

        {/* Active Canvas (2D SVG or 3D Three.js) */}
        <div className="relative">
          {viewDim === '2d' ? (
            <Micrometer2DCanvas
              reading={reading}
              mode={mode}
              showZoom={showZoom}
              isLocked={isLocked}
              activeObject={activeObject}
              highlightedPartId={mode === 'explore' ? activePartId : null}
              onDragChangeMm={handleScrewChange}
              onToggleLock={() => setIsLocked((v) => !v)}
              onSelectPart={(id) => setActivePartId(id)}
            />
          ) : (
            <Micrometer3DViewport
              reading={reading}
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

          {/* Action Buttons: Ukur Objek & Tunjukkan Cara Membaca */}
          <div className="flex flex-wrap items-center justify-end gap-2 mt-2.5">
            {activeObject && (
              <button
                type="button"
                onClick={() => setActiveObject(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-rose-400/55 cursor-pointer"
              >
                Lepas Objek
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

          {/* Object Picker Popover (Filtered to active Micrometer type) */}
          {objectPickerOpen && (
            <div className="mt-2.5 rounded-xl bg-[#0D1528] border border-sky-400/45 p-3.5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Pilih Objek Uji — Mikrometer{' '}
                    {instrumentType === 'depth'
                      ? 'Kedalaman'
                      : instrumentType === 'inside'
                      ? 'Dalam'
                      : 'Luar'}
                  </h4>
                  <p className="text-[11px] text-[#94A3B8]">
                    Klik objek untuk langsung menjepit / memposisikan pada alat ukur.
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {filteredObjects.map((obj) => {
                  const selected = activeObject?.id === obj.id;
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => handleSelectObject(obj)}
                      className={`text-left rounded-lg p-3 border transition-colors cursor-pointer space-y-1 ${
                        selected
                          ? 'bg-sky-500/22 border-sky-400/80'
                          : 'bg-slate-950/85 border-white/10 hover:border-sky-400/50'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#F4F1EA]">
                        {obj.nameId}
                      </div>
                      <p className="text-[11px] text-[#94A3B8] leading-snug">
                        {obj.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Guided Walkthrough Card */}
          {showGuideOverlay && (
            <div className="mt-2.5 rounded-xl bg-[#0D1528] border border-emerald-400/45 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Panduan Interaktif Membaca Mikrometer ({guideStep + 1} / 3)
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

          {/* Explore Mode Live Inspector */}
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
                Lihat Diagram ({partsList.length} Bagian) ↓
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. Precision Slider + Fine/Coarse Steppers + Presets */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-950/75 border border-white/10 p-3">
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleStep(-0.5)}
          className="px-2 py-1.5 rounded-lg bg-slate-900 border border-white/12 text-[11px] font-mono text-[#CBD5E1] hover:text-white hover:border-amber-400/60 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          −0,50
        </button>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleStep(-0.01)}
          aria-label="Kurangi 0,01 mm"
          className="px-2 py-1.5 rounded-lg bg-slate-900 border border-white/12 text-xs font-mono text-[#CBD5E1] hover:text-white hover:border-sky-400/60 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
          <span>0,01</span>
        </button>

        <input
          type="range"
          disabled={isLocked}
          min={0}
          max={25}
          step={0.01}
          value={screwTravelMm}
          onChange={(e) => handleScrewChange(Number(e.target.value))}
          aria-label="Slider presisi Mikrometer Sekrup"
          className="flex-1 min-w-[160px] accent-amber-400 cursor-pointer disabled:opacity-50"
        />

        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleStep(0.01)}
          aria-label="Tambah 0,01 mm"
          className="px-2 py-1.5 rounded-lg bg-slate-900 border border-white/12 text-xs font-mono text-[#CBD5E1] hover:text-white hover:border-sky-400/60 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>0,01</span>
        </button>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleStep(0.5)}
          className="px-2 py-1.5 rounded-lg bg-slate-900 border border-white/12 text-[11px] font-mono text-[#CBD5E1] hover:text-white hover:border-amber-400/60 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          +0,50
        </button>

        <button
          type="button"
          onClick={() => {
            setIsLocked(false);
            setActiveObject(null);
            handleScrewChange(randomScrewMm());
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
              onClick={() => handleScrewChange(mm)}
              className="px-2 py-1 rounded-md text-[11px] font-mono tabular-nums bg-slate-900 border border-white/10 text-[#CBD5E1] hover:border-amber-400/60 disabled:opacity-40 cursor-pointer"
            >
              {formatMicroId(mm, 2)} mm
            </button>
          ))}
        </div>
      </div>

      {/* 4. Digital Emerald LED Readout + SU / SP / NST Cards + Dynamic Formula Breakdown */}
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
            {hideAnswers ? '?.??' : formatMicroId(reading.correctedMm, 2)}
          </div>
          <div className="text-xs font-semibold text-emerald-300/85 mt-1">
            mm
            {!hideAnswers && reading.baseOffsetMm > 0 && (
              <span className="text-[#94A3B8] ml-1.5">
                ({reading.baseOffsetLabel})
              </span>
            )}
          </div>
        </div>

        {/* 3 Top-Accented Readout Cards: SU, SP, NST */}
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
              {formatMicroId(reading.msrMm, 2)}
            </div>
            <div className="text-[10px] text-[#94A3B8] mt-0.5">
              mm {reading.hasHalfMm ? '(+0,5)' : ''}
            </div>
          </div>

          {/* SP / CSR */}
          <div className="rounded-xl bg-[#0B1222] border border-white/10 border-t-2 border-t-emerald-400 p-3 flex flex-col items-center justify-center text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              SP (CSR)
            </div>
            <div
              className={`text-xl sm:text-2xl font-black text-[#F4F1EA] mt-1 transition-all ${
                hideAnswers ? 'blur-md select-none opacity-65' : ''
              }`}
            >
              {reading.csrIndex}
            </div>
            <div className="text-[10px] text-[#94A3B8] mt-0.5">
              strip ({reading.thimbleDivisions} bag.)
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
              0,01
            </div>
            <div className="text-[10px] text-[#94A3B8] mt-0.5">mm</div>
          </div>
        </div>

        {/* Formula Breakdown + Laporan + KR & Ketelitian */}
        <div className="lg:col-span-5 rounded-xl bg-[#0B1222] border border-white/10 p-3.5 flex flex-col justify-between gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2">
            <span className="text-xs font-bold text-sky-300">
              {formulaHeading}
            </span>
            <span className="text-[10px] text-[#94A3B8]">
              Pitch {formatMicroId(reading.pitchMm, 1)} mm · Δx = 0,005 mm
            </span>
          </div>

          <div
            className={`space-y-1 text-xs transition-all ${
              hideAnswers ? 'blur-md select-none opacity-60 pointer-events-none' : ''
            }`}
          >
            <div className="text-[#CBD5E1]">
              ={' '}
              {reading.baseOffsetMm > 0 && (
                <span className="text-sky-300">
                  {formatMicroId(reading.baseOffsetMm, 2)} +{' '}
                </span>
              )}
              {formatMicroId(reading.msrMm, 2)} + ({reading.csrIndex} × 0,01)
            </div>
            <div className="text-[#CBD5E1]">
              ={' '}
              {reading.baseOffsetMm > 0 && (
                <span className="text-sky-300">
                  {formatMicroId(reading.baseOffsetMm, 2)} +{' '}
                </span>
              )}
              {formatMicroId(reading.msrMm, 2)} + {formatMicroId(reading.csrMm, 2)}
              {effectiveZeroError !== 0 && (
                <span className="text-rose-300">
                  {' '}
                  − ({effectiveZeroError > 0 ? '+' : ''}
                  {formatMicroId(effectiveZeroError, 2)})
                </span>
              )}
            </div>
            <div className="text-sm font-black text-amber-300">
              = {formatMicroId(reading.correctedMm, 2)} mm
            </div>

            <div className="pt-1.5 mt-1 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#F4F1EA]">
                Laporan: ({formatMicroId(reading.correctedMm, 2)}0 ± 0,005) mm
              </span>
              <span className="text-[#94A3B8]">
                KR:{' '}
                <strong className="text-amber-200">
                  {formatMicroId(reading.krPct, 2)}%
                </strong>{' '}
                · Teliti:{' '}
                <strong className="text-emerald-300">
                  {formatMicroId(reading.accuracyPct, 2)}%
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Practice & Quiz Interactive Answer Bar */}
      {isAssessmentMode && (
        <div className="rounded-xl bg-[#0B1222] border border-amber-400/35 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <label
                htmlFor="micro-practice-input"
                className="text-xs font-bold text-amber-200 whitespace-nowrap"
              >
                Jawaban (mm):
              </label>
              <input
                id="micro-practice-input"
                type="text"
                inputMode="decimal"
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCheckAnswer();
                }}
                placeholder="Contoh: 5,76"
                className="w-36 sm:w-44 px-3 py-1.5 rounded-lg bg-slate-950 border border-white/20 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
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

            <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-white/12 text-xs font-mono font-bold text-[#F4F1EA] tabular-nums">
              Skor: <span className="text-emerald-300">{scoreCorrect}</span> /{' '}
              {scoreTotal}
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-lg px-3.5 py-2.5 text-xs border ${
                feedback.correct
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
              }`}
            >
              {feedback.message}
            </div>
          )}
        </div>
      )}

      {/* 6. Complete 5-Tab Micrometer Encyclopedia */}
      <div ref={encyclopediaRef}>
        <MicrometerEncyclopedia
          instrumentType={instrumentType}
          activePartId={activePartId}
          onSelectPart={setActivePartId}
          onSelectInstrumentType={(nextType) => {
            handleInstrumentTypeChange(nextType);
            scrollToStudio();
          }}
          onApplyScrewType={(nextScrew) => {
            setInstrumentType('outside');
            setScrewType(nextScrew);
            scrollToStudio();
          }}
          onSimulateZeroError={(offset) => {
            if (offset === 0) {
              setZeroErrorEnabled(false);
              setZeroErrorMm(0);
            } else {
              setZeroErrorEnabled(true);
              setZeroErrorMm(offset);
            }
            scrollToStudio();
          }}
          onOpenParallax3D={() => {
            setViewDim('3d');
            setCameraPreset('parallax');
            setParallaxAngleDeg(12);
            scrollToStudio();
          }}
          onOpenCutaway3D={() => {
            setViewDim('3d');
            setCameraPreset('cutaway');
            scrollToStudio();
          }}
        />
      </div>
    </div>
  );
};
