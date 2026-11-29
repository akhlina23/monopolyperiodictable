import React, { useMemo, useState } from 'react';
import {
  Box,
  Compass,
  Eye,
  Plus,
  Puzzle,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  LaserSourceState,
  OPTICAL_MEDIA_LIST,
  OPTICS_PRESETS,
  OpticalElement,
  OpticalElementKind,
  OpticalMediumId,
  OpticsPresetId,
  buildOpticsPreset,
  traceOpticalScene,
  wavelengthToHex,
} from './opticsPhysics';
import { OpticsBench2D } from './OpticsBench2D';
import { OpticsBench3D } from './OpticsBench3D';
import { LaserMazePuzzle } from './LaserMazePuzzle';

export type OpticsViewMode = '2d' | '3d' | 'maze';

export interface OpticsLabViewProps {
  viewMode: OpticsViewMode;
  onViewModeChange: (mode: OpticsViewMode) => void;
}

const ELEMENT_ADD_OPTIONS: Array<{ kind: OpticalElementKind; label: string }> = [
  { kind: 'prism', label: 'Prisma' },
  { kind: 'convex_lens', label: 'Lensa Cembung' },
  { kind: 'concave_lens', label: 'Lensa Cekung' },
  { kind: 'flat_mirror', label: 'Cermin Datar' },
  { kind: 'curved_mirror', label: 'Cermin Lengkung' },
  { kind: 'fiber_core', label: 'Serat Optik' },
];

export const OpticsLabView: React.FC<OpticsLabViewProps> = ({
  viewMode,
  onViewModeChange,
}) => {
  const initial = useMemo(() => buildOpticsPreset('prism'), []);

  const [activePreset, setActivePreset] = useState<OpticsPresetId>('prism');
  const [laser, setLaser] = useState<LaserSourceState>(initial.laser);
  const [elements, setElements] = useState<OpticalElement[]>(initial.elements);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    initial.elements[0]?.id ?? null
  );
  const [n1Medium, setN1Medium] = useState<OpticalMediumId>(initial.n1Medium);
  const [n2Medium, setN2Medium] = useState<OpticalMediumId>(initial.n2Medium);
  const [n1Value, setN1Value] = useState<number>(initial.n1Value);
  const [n2Value, setN2Value] = useState<number>(initial.n2Value);
  const [showProtractor, setShowProtractor] = useState<boolean>(true);
  const [showNormals, setShowNormals] = useState<boolean>(true);

  const traceResult = useMemo(
    () => traceOpticalScene(laser, elements, n1Value, n2Value),
    [laser, elements, n1Value, n2Value]
  );

  const selectedElement = useMemo(
    () => elements.find((e) => e.id === selectedElementId) ?? null,
    [elements, selectedElementId]
  );

  const loadPreset = (presetId: OpticsPresetId) => {
    const next = buildOpticsPreset(presetId);
    setActivePreset(presetId);
    setLaser(next.laser);
    setElements(next.elements);
    setSelectedElementId(next.elements[0]?.id ?? null);
    setN1Medium(next.n1Medium);
    setN2Medium(next.n2Medium);
    setN1Value(next.n1Value);
    setN2Value(next.n2Value);
  };

  const handleUpdateLaser = (patch: Partial<LaserSourceState>) => {
    setLaser((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateElement = (id: string, patch: Partial<OpticalElement>) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...patch } : el)));
  };

  const handleAddElement = (kind: OpticalElementKind) => {
    const id = `${kind}-${Date.now().toString(36)}`;
    const offset = ((elements.length % 4) - 1.5) * 0.65;
    const baseByKind: Record<OpticalElementKind, Omit<OpticalElement, 'id'>> = {
      prism: {
        kind: 'prism',
        label: 'Prisma Kaca',
        x: 0.4 + offset,
        y: 0.0,
        angleDeg: 0,
        size: 1.35,
        thickness: 0.7,
        curvatureR: 3.0,
        useMediumN2: true,
      },
      convex_lens: {
        kind: 'convex_lens',
        label: 'Lensa Cembung',
        x: 0.5 + offset,
        y: 0.0,
        angleDeg: 0,
        size: 1.35,
        thickness: 0.46,
        curvatureR: 2.5,
        useMediumN2: true,
      },
      concave_lens: {
        kind: 'concave_lens',
        label: 'Lensa Cekung',
        x: 1.2 + offset,
        y: 0.0,
        angleDeg: 0,
        size: 1.35,
        thickness: 0.42,
        curvatureR: 2.4,
        useMediumN2: true,
      },
      flat_mirror: {
        kind: 'flat_mirror',
        label: 'Cermin Datar',
        x: 2.2 + offset * 0.4,
        y: 0.1,
        angleDeg: -22,
        size: 1.25,
        thickness: 0.1,
        curvatureR: 5.0,
        useMediumN2: false,
      },
      curved_mirror: {
        kind: 'curved_mirror',
        label: 'Cermin Cekung',
        x: 2.8,
        y: 0.0,
        angleDeg: 0,
        size: 1.45,
        thickness: 0.14,
        curvatureR: 3.4,
        useMediumN2: false,
      },
      fiber_core: {
        kind: 'fiber_core',
        label: 'Blok Serat Optik',
        x: 0.6,
        y: 0.0,
        angleDeg: 0,
        size: 2.4,
        thickness: 0.86,
        curvatureR: 4.0,
        useMediumN2: true,
      },
    };

    const nextEl: OpticalElement = { id, ...baseByKind[kind] };
    setElements((prev) => [...prev, nextEl]);
    setSelectedElementId(id);
  };

  const handleRemoveSelected = () => {
    if (!selectedElementId) return;
    setElements((prev) => {
      const remaining = prev.filter((e) => e.id !== selectedElementId);
      setSelectedElementId(remaining[0]?.id ?? null);
      return remaining;
    });
  };

  const { telemetry } = traceResult;
  const activeHex = laser.isWhiteLight ? '#F8FAFC' : wavelengthToHex(laser.wavelengthNm);

  return (
    <section
      className={`rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4 ${
        viewMode === '3d' ? 'bg-slate-950/82' : 'bg-slate-950/60 backdrop-blur-md'
      }`}
    >
      {/* Header & 2D / 3D Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
            Optics &amp; Laser Bench Lab
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {viewMode === '2d'
              ? 'Ray-tracing optik real-time 2D dengan busur derajat, garis normal, dispersi pelangi Cauchy, dan elemen optik interaktif.'
              : viewMode === '3d'
                ? 'Meja optik 3D WebGL dengan prisma & lensa kaca transparan, cermin reflektif, dudukan mekanis presisi, dan berkas laser volumetrik.'
                : 'Labirin Cermin & Laser Puzzle acak prosedural (Mudah 8×6, Sedang 10×8, Sulit 10×8): susun pantulan cermin atau tebak pintu keluar laser!'}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onViewModeChange('2d')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === '2d'
                ? 'bg-[#2563EB] text-white shadow-[0_4px_14px_rgba(37,99,235,0.45)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>2D Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('3d')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === '3d'
                ? 'bg-[#38BDF8] text-slate-950 font-bold shadow-[0_4px_14px_rgba(56,189,248,0.4)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('maze')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === 'maze'
                ? 'bg-[#10B981] text-slate-950 font-bold shadow-[0_4px_14px_rgba(16,185,129,0.4)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Puzzle className="w-3.5 h-3.5" />
            <span>Laser Maze</span>
          </button>
        </div>
      </div>

      {viewMode === 'maze' ? (
        <LaserMazePuzzle />
      ) : (
        <>
          {/* Preset Selector & Add Element Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {OPTICS_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadPreset(preset.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#38BDF8]/20 border-[#38BDF8]/70 text-[#E0F2FE]'
                    : 'bg-slate-900/70 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-[#94A3B8] mr-0.5">Tambah:</span>
          {ELEMENT_ADD_OPTIONS.map((opt) => (
            <button
              key={opt.kind}
              type="button"
              onClick={() => handleAddElement(opt.kind)}
              className="px-2.5 py-1 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-white/10 text-[11px] font-medium text-[#E2E8F0] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Plus className="w-3 h-3 text-[#38BDF8]" />
              <span>{opt.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => loadPreset(activePreset)}
            title="Reset Preset"
            className="px-2.5 py-1 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-white/10 text-[11px] font-medium text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Live 6-Metric Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Sudut Datang (θ₁)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#7DD3FC]">
            {telemetry.incidentAngleDeg.toFixed(1)}°
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Sudut Bias (θ₂)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#6EE7B7]">
            {telemetry.isTirOccurred
              ? 'TIR (Pantul)'
              : telemetry.refractedAngleDeg !== null
                ? `${telemetry.refractedAngleDeg.toFixed(1)}°`
                : '—'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Sudut Kritis (θc)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#FDE68A]">
            {telemetry.criticalAngleDeg !== null ? `${telemetry.criticalAngleDeg.toFixed(1)}°` : '—'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Jarak Fokus (f)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#F59E0B]">
            {telemetry.focalLengthCm !== null
              ? `${telemetry.focalLengthCm > 0 ? '+' : ''}${telemetry.focalLengthCm.toFixed(1)} cm`
              : '—'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Indeks Bias (n₁ → n₂)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#F4F1EA]">
            {n1Value.toFixed(2)} → {n2Value.toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">
            {laser.isWhiteLight ? 'Sebaran Dispersi' : 'Status Berkas'}
          </div>
          <div className="font-mono tabular-nums text-base font-bold text-[#C4B5FD]">
            {laser.isWhiteLight
              ? `${telemetry.dispersionSpreadDeg.toFixed(1)}° (7λ)`
              : telemetry.isTirOccurred
                ? `TIR ×${telemetry.tirBounceCount}`
                : `${laser.wavelengthNm} nm`}
          </div>
        </div>
      </div>

      {/* Main Viewport Stage: 2D Ray-Tracing Canvas OR 3D WebGL Optical Bench */}
      {viewMode === '2d' ? (
        <OpticsBench2D
          laser={laser}
          elements={elements}
          selectedElementId={selectedElementId}
          n1Value={n1Value}
          n2Value={n2Value}
          showProtractor={showProtractor}
          showNormals={showNormals}
          traceResult={traceResult}
          onSelectElement={setSelectedElementId}
          onUpdateElement={handleUpdateElement}
          onUpdateLaser={handleUpdateLaser}
        />
      ) : (
        <OpticsBench3D
          laser={laser}
          elements={elements}
          selectedElementId={selectedElementId}
          traceResult={traceResult}
          onSelectElement={setSelectedElementId}
        />
      )}

      {/* Control Grid: Laser & Spectrum | Medium n1/n2 | Selected Optical Element */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        {/* 1. Laser Source & Spectrum Controls */}
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-display font-bold text-[#F4F1EA]">
              Sumber Laser &amp; Spektrum
            </h3>
            <button
              type="button"
              onClick={() => handleUpdateLaser({ isWhiteLight: !laser.isWhiteLight })}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors whitespace-nowrap ${
                laser.isWhiteLight
                  ? 'bg-gradient-to-r from-violet-500/30 via-emerald-400/30 to-rose-500/30 border-white/40 text-white'
                  : 'bg-slate-950/75 border-white/12 text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>White Light (Pelangi)</span>
            </button>
          </div>

          {/* Wavelength Slider (400-700 nm) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD5E1]">Panjang Gelombang (λ)</span>
              <span className="font-mono tabular-nums font-bold" style={{ color: activeHex }}>
                {laser.isWhiteLight ? 'Polikromatik (400–700 nm)' : `${laser.wavelengthNm} nm`}
              </span>
            </div>
            <input
              type="range"
              min={400}
              max={700}
              step={1}
              value={laser.wavelengthNm}
              onChange={(e) =>
                handleUpdateLaser({
                  wavelengthNm: Number(e.target.value),
                  isWhiteLight: false,
                })
              }
              className="w-full accent-[#38BDF8] cursor-pointer"
            />
            <div
              className="h-1.5 w-full rounded-full opacity-90"
              style={{
                background:
                  'linear-gradient(90deg, #6D28D9 0%, #2563EB 20%, #06B6D4 38%, #22C55E 56%, #EAB308 72%, #F97316 86%, #EF4444 100%)',
              }}
            />
          </div>

          {/* Incident / Launch Angle Slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD5E1]">Sudut Tembak Laser (θ₁)</span>
              <span className="font-mono tabular-nums text-[#7DD3FC] font-bold">
                {laser.angleDeg.toFixed(1)}°
              </span>
            </div>
            <input
              type="range"
              min={-55}
              max={55}
              step={0.5}
              value={laser.angleDeg}
              onChange={(e) => handleUpdateLaser({ angleDeg: Number(e.target.value) })}
              className="w-full accent-[#38BDF8] cursor-pointer"
            />
          </div>

          {/* Beam Count & 2D Overlays */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/8">
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-[#94A3B8] mr-1">Sinar:</span>
              {([1, 3, 5] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => handleUpdateLaser({ beamCount: cnt, isWhiteLight: false })}
                  className={`px-2 py-1 rounded text-[11px] font-mono font-bold cursor-pointer ${
                    !laser.isWhiteLight && laser.beamCount === cnt
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-950/70 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {cnt}×
                </button>
              ))}
            </div>

            {viewMode === '2d' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowProtractor((v) => !v)}
                  className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 border cursor-pointer ${
                    showProtractor
                      ? 'bg-[#38BDF8]/20 border-[#38BDF8]/50 text-[#E0F2FE]'
                      : 'bg-slate-950/60 border-white/10 text-[#94A3B8]'
                  }`}
                >
                  <Compass className="w-3 h-3" />
                  <span>Busur</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNormals((v) => !v)}
                  className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                    showNormals
                      ? 'bg-[#38BDF8]/20 border-[#38BDF8]/50 text-[#E0F2FE]'
                      : 'bg-slate-950/60 border-white/10 text-[#94A3B8]'
                  }`}
                >
                  Garis Normal
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 2. Optical Medium Refractive Indices (n1 & n2) */}
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-3">
          <h3 className="text-xs font-display font-bold text-[#F4F1EA]">
            Indeks Bias Medium (n₁ &amp; n₂)
          </h3>

          {/* n1 Environment Medium */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD5E1]">Medium Lingkungan (n₁)</span>
              <span className="font-mono tabular-nums font-bold text-[#7DD3FC]">
                n₁ = {n1Value.toFixed(3)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {OPTICAL_MEDIA_LIST.slice(0, 4).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setN1Medium(m.id);
                    setN1Value(m.nBase);
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                    n1Medium === m.id && Math.abs(n1Value - m.nBase) < 0.015
                      ? 'bg-[#2563EB]/30 border-[#38BDF8]/70 text-white'
                      : 'bg-slate-950/65 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {m.nameId}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={1.0}
              max={2.42}
              step={0.01}
              value={n1Value}
              onChange={(e) => setN1Value(Number(e.target.value))}
              className="w-full accent-[#38BDF8] cursor-pointer"
            />
          </div>

          {/* n2 Optical Element Medium */}
          <div className="space-y-1.5 pt-1 border-t border-white/8">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD5E1]">Medium Prisma / Lensa (n₂)</span>
              <span className="font-mono tabular-nums font-bold text-[#FDE68A]">
                n₂ = {n2Value.toFixed(3)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {OPTICAL_MEDIA_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setN2Medium(m.id);
                    setN2Value(m.nBase);
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                    n2Medium === m.id && Math.abs(n2Value - m.nBase) < 0.015
                      ? 'bg-[#F59E0B]/25 border-[#F59E0B]/70 text-[#FEF3C7]'
                      : 'bg-slate-950/65 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {m.nameId}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={1.0}
              max={2.45}
              step={0.01}
              value={n2Value}
              onChange={(e) => setN2Value(Number(e.target.value))}
              className="w-full accent-[#F59E0B] cursor-pointer"
            />
          </div>
        </div>

        {/* 3. Selected Element Inspector (Works cleanly in both 2D and 3D modes) */}
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-display font-bold text-[#F4F1EA]">
              Elemen Optik Terpilih
            </h3>
            {selectedElement && (
              <button
                type="button"
                onClick={handleRemoveSelected}
                className="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Hapus</span>
              </button>
            )}
          </div>

          {/* Quick element pills for selection in 3D or crowded 2D benches */}
          <div className="flex flex-wrap gap-1">
            {elements.map((el) => (
              <button
                key={el.id}
                type="button"
                onClick={() => setSelectedElementId(el.id)}
                className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                  el.id === selectedElementId
                    ? 'bg-[#F59E0B]/25 border-[#F59E0B]/70 text-[#FEF3C7]'
                    : 'bg-slate-950/65 border-white/10 text-[#94A3B8] hover:text-white'
                }`}
              >
                {el.label}
              </button>
            ))}
          </div>

          {selectedElement ? (
            <div className="space-y-2.5 pt-1 border-t border-white/8">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1]">Rotasi Elemen</span>
                  <span className="font-mono tabular-nums text-[#FDE68A] font-bold">
                    {selectedElement.angleDeg.toFixed(0)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={selectedElement.angleDeg}
                  onChange={(e) =>
                    handleUpdateElement(selectedElement.id, { angleDeg: Number(e.target.value) })
                  }
                  className="w-full accent-[#F59E0B] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#94A3B8]">Posisi X</span>
                    <span className="font-mono tabular-nums text-[#CBD5E1]">
                      {(selectedElement.x * 10).toFixed(0)} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-4.5}
                    max={4.5}
                    step={0.1}
                    value={selectedElement.x}
                    onChange={(e) =>
                      handleUpdateElement(selectedElement.id, { x: Number(e.target.value) })
                    }
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#94A3B8]">Posisi Y</span>
                    <span className="font-mono tabular-nums text-[#CBD5E1]">
                      {(selectedElement.y * 10).toFixed(0)} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-2.5}
                    max={2.5}
                    step={0.1}
                    value={selectedElement.y}
                    onChange={(e) =>
                      handleUpdateElement(selectedElement.id, { y: Number(e.target.value) })
                    }
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                </div>
              </div>

              {(selectedElement.kind === 'convex_lens' ||
                selectedElement.kind === 'concave_lens' ||
                selectedElement.kind === 'curved_mirror') && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#CBD5E1]">Jari-jari Kelengkungan (R)</span>
                    <span className="font-mono tabular-nums text-[#7DD3FC] font-bold">
                      {(selectedElement.curvatureR * 10).toFixed(0)} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.8}
                    max={6.0}
                    step={0.1}
                    value={selectedElement.curvatureR}
                    onChange={(e) =>
                      handleUpdateElement(selectedElement.id, {
                        curvatureR: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8] pt-2">
              Klik salah satu elemen optik pada meja atau tambahkan elemen baru di atas untuk
              mengatur posisi dan rotasinya.
            </p>
          )}
        </div>
      </div>
        </>
      )}
    </section>
  );
};
