import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Building2,
  Columns2,
  Layers,
  Play,
  RotateCcw,
  Shield,
  Square,
  Zap,
} from 'lucide-react';
import {
  BuildingConfig,
  DEFAULT_BUILDING_A,
  DEFAULT_BUILDING_B,
  DEFAULT_EARTHQUAKE_PARAMS,
  EARTHQUAKE_PRESETS,
  EarthquakeParams,
  EarthquakePreset,
  EarthquakePresetId,
  MATERIAL_SPECS,
  SOIL_SPECS,
  SeismographSample,
  SoilType,
  StructuralMaterial,
  StructureStatus,
  WaveMode,
  WavePhase,
  computeMmiFromPga,
  computeNaturalFrequencyHz,
  computePgaFromMw,
  createBuildingRuntimeState,
  getStructureStatusMeta,
  stepBuildingMDOF,
  synthesizeGroundMotion,
} from './earthquakePhysics';
import { EarthquakeStage2D, EarthquakeStageSharedRef } from './EarthquakeStage2D';
import { EarthquakeStage3D } from './EarthquakeStage3D';
import { EarthquakeSeismograph } from './EarthquakeSeismograph';
import { SeismicAudioEngine } from './earthquakeAudio';

export interface EarthquakeTheorySyncPayload {
  earthquakeFreqHz: number;
  buildingAFreqHz: number;
  buildingBFreqHz: number;
  soil: SoilType;
  mw: number;
}

export interface EarthquakeLabViewProps {
  viewMode: '2d' | '3d';
  onViewModeChange: (mode: '2d' | '3d') => void;
  onTheorySync?: (payload: EarthquakeTheorySyncPayload) => void;
}

interface TelemetrySnapshot {
  livePgaG: number;
  peakPgaG: number;
  effectiveFreqHz: number;
  phase: WavePhase;
  roofACm: number;
  peakRoofACm: number;
  damageA: number;
  statusA: StructureStatus;
  maxDriftAPct: number;
  tiltADeg: number;
  roofBCm: number;
  peakRoofBCm: number;
  damageB: number;
  statusB: StructureStatus;
  maxDriftBPct: number;
  tiltBDeg: number;
}

const WAVE_MODE_OPTIONS: Array<{ id: WaveMode; label: string }> = [
  { id: 'sequence', label: 'Urutan P → S → Permukaan' },
  { id: 'p-wave', label: 'Gelombang P (Primer)' },
  { id: 's-wave', label: 'Gelombang S (Geser)' },
  { id: 'surface', label: 'Gelombang Permukaan' },
  { id: 'resonance', label: 'Mode Resonansi (Hz)' },
];

export const EarthquakeLabView: React.FC<EarthquakeLabViewProps> = ({
  viewMode,
  onViewModeChange,
  onTheorySync,
}) => {
  // Confirmed default: Side-by-Side Comparison ON (Standard vs Base Isolation + TMD)
  const [compareMode, setCompareMode] = useState<boolean>(true);
  const [activeEditorTab, setActiveEditorTab] = useState<'A' | 'B'>('A');
  const [activePresetId, setActivePresetId] = useState<EarthquakePresetId | null>(null);

  const [eqParams, setEqParams] = useState<EarthquakeParams>(DEFAULT_EARTHQUAKE_PARAMS);
  const [configA, setConfigA] = useState<BuildingConfig>(DEFAULT_BUILDING_A);
  const [configB, setConfigB] = useState<BuildingConfig>(DEFAULT_BUILDING_B);
  const [isQuakeRunning, setIsQuakeRunning] = useState<boolean>(false);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    livePgaG: 0,
    peakPgaG: 0,
    effectiveFreqHz: DEFAULT_EARTHQUAKE_PARAMS.freqHz,
    phase: 'idle',
    roofACm: 0,
    peakRoofACm: 0,
    damageA: 0,
    statusA: 'safe',
    maxDriftAPct: 0,
    tiltADeg: 0,
    roofBCm: 0,
    peakRoofBCm: 0,
    damageB: 0,
    statusB: 'safe',
    maxDriftBPct: 0,
    tiltBDeg: 0,
  });

  // High-frequency refs driving 60 FPS 3D/2D canvases + 3-channel seismograph
  const eqParamsRef = useRef(eqParams);
  eqParamsRef.current = eqParams;
  const configARef = useRef(configA);
  configARef.current = configA;
  const configBRef = useRef(configB);
  configBRef.current = configB;
  const compareModeRef = useRef(compareMode);
  compareModeRef.current = compareMode;
  const isRunningRef = useRef(isQuakeRunning);
  isRunningRef.current = isQuakeRunning;

  const simRef = useRef<EarthquakeStageSharedRef>({
    buildingA: createBuildingRuntimeState(DEFAULT_BUILDING_A),
    buildingB: createBuildingRuntimeState(DEFAULT_BUILDING_B),
    ground: synthesizeGroundMotion(DEFAULT_EARTHQUAKE_PARAMS, 0, false),
    simTime: 0,
    isRunning: false,
  });
  const peakPgaRef = useRef<number>(0);
  const samplesRef = useRef<SeismographSample[]>([]);
  const audioRef = useRef<SeismicAudioEngine | null>(null);
  const prevCollapsedARef = useRef<boolean>(false);
  const prevCollapsedBRef = useRef<boolean>(false);

  const fnA = computeNaturalFrequencyHz(configA);
  const fnB = computeNaturalFrequencyHz(configB);

  // Sync live parameters up to Theory Panel Response Spectrum chart
  useEffect(() => {
    onTheorySync?.({
      earthquakeFreqHz: telemetry.effectiveFreqHz,
      buildingAFreqHz: fnA,
      buildingBFreqHz: fnB,
      soil: eqParams.soil,
      mw: eqParams.mw,
    });
  }, [telemetry.effectiveFreqHz, fnA, fnB, eqParams.soil, eqParams.mw, onTheorySync]);

  // Reset structure whenever floor count changes so MDOF arrays stay sized cleanly
  useEffect(() => {
    if (simRef.current.buildingA.floors !== configA.floors) {
      simRef.current.buildingA = createBuildingRuntimeState(configA);
      prevCollapsedARef.current = false;
    }
  }, [configA]);

  useEffect(() => {
    if (simRef.current.buildingB.floors !== configB.floors) {
      simRef.current.buildingB = createBuildingRuntimeState(configB);
      prevCollapsedBRef.current = false;
    }
  }, [configB]);

  // Initialize & cleanly dispose procedural seismic audio engine
  useEffect(() => {
    const engine = new SeismicAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  const resetStructures = useCallback(
    (stopQuake = true) => {
      if (stopQuake) {
        setIsQuakeRunning(false);
        isRunningRef.current = false;
        simRef.current.isRunning = false;
        audioRef.current?.updateRumble(0, false);
      }
      simRef.current.simTime = 0;
      simRef.current.buildingA = createBuildingRuntimeState(configARef.current);
      simRef.current.buildingB = createBuildingRuntimeState(configBRef.current);
      simRef.current.ground = synthesizeGroundMotion(eqParamsRef.current, 0, false);
      peakPgaRef.current = 0;
      samplesRef.current = [];
      prevCollapsedARef.current = false;
      prevCollapsedBRef.current = false;

      setTelemetry({
        livePgaG: 0,
        peakPgaG: 0,
        effectiveFreqHz: eqParamsRef.current.freqHz,
        phase: 'idle',
        roofACm: 0,
        peakRoofACm: 0,
        damageA: 0,
        statusA: 'safe',
        maxDriftAPct: 0,
        tiltADeg: 0,
        roofBCm: 0,
        peakRoofBCm: 0,
        damageB: 0,
        statusB: 'safe',
        maxDriftBPct: 0,
        tiltBDeg: 0,
      });
    },
    []
  );

  const triggerEarthquake = useCallback(() => {
    // If buildings already collapsed, automatically rebuild them on a fresh trigger
    if (simRef.current.buildingA.collapsed || simRef.current.buildingB.collapsed) {
      simRef.current.buildingA = createBuildingRuntimeState(configARef.current);
      simRef.current.buildingB = createBuildingRuntimeState(configBRef.current);
      prevCollapsedARef.current = false;
      prevCollapsedBRef.current = false;
    }
    simRef.current.simTime = 0;
    simRef.current.isRunning = true;
    peakPgaRef.current = 0;
    isRunningRef.current = true;
    setIsQuakeRunning(true);
    audioRef.current?.startRumble();
  }, []);

  const stopEarthquake = useCallback(() => {
    isRunningRef.current = false;
    simRef.current.isRunning = false;
    setIsQuakeRunning(false);
    audioRef.current?.updateRumble(0, false);
  }, []);

  const applyHistoricalPreset = useCallback((preset: EarthquakePreset) => {
    setActivePresetId(preset.id);
    setEqParams(preset.params);
    eqParamsRef.current = preset.params;

    // Reset damage & immediately trigger the historical scenario
    simRef.current.buildingA = createBuildingRuntimeState(configARef.current);
    simRef.current.buildingB = createBuildingRuntimeState(configBRef.current);
    prevCollapsedARef.current = false;
    prevCollapsedBRef.current = false;
    simRef.current.simTime = 0;
    simRef.current.isRunning = true;
    peakPgaRef.current = 0;
    samplesRef.current = [];
    isRunningRef.current = true;
    setIsQuakeRunning(true);
    audioRef.current?.startRumble();
  }, []);

  // Main Shared Physics Loop (60 FPS MDOF Solver + Seismograph Buffer + Audio Modulation)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let sampleAccum = 0;
    let uiAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const params = eqParamsRef.current;
      const running = isRunningRef.current;

      if (running) {
        simRef.current.simTime += dt;
      }

      const ground = synthesizeGroundMotion(params, simRef.current.simTime, running);
      simRef.current.ground = ground;
      simRef.current.isRunning = running;

      // Auto-stop timed seismic sequence smoothly after decay completes
      if (
        running &&
        params.waveMode !== 'resonance' &&
        simRef.current.simTime > ground.durationSec + 4.5
      ) {
        isRunningRef.current = false;
        simRef.current.isRunning = false;
        setIsQuakeRunning(false);
        audioRef.current?.updateRumble(0, false);
      }

      // Step Building A & Building B through shared coupled MDOF solver
      stepBuildingMDOF(
        simRef.current.buildingA,
        configARef.current,
        ground.accelX,
        ground.accelY,
        params.soil,
        params.mw,
        dt
      );

      if (compareModeRef.current) {
        stepBuildingMDOF(
          simRef.current.buildingB,
          configBRef.current,
          ground.accelX,
          ground.accelY,
          params.soil,
          params.mw,
          dt
        );
      }

      peakPgaRef.current = Math.max(peakPgaRef.current, ground.pgaG);

      // Procedural Web Audio modulation (rumble + creak + collapse burst)
      const audio = audioRef.current;
      if (audio) {
        audio.updateRumble(ground.pgaG, running);

        const maxStressA = Math.max(0, ...simRef.current.buildingA.storyStress);
        const maxStressB = compareModeRef.current
          ? Math.max(0, ...simRef.current.buildingB.storyStress)
          : 0;
        const maxStress = Math.max(maxStressA, maxStressB);
        if (running && maxStress > 0.62 && (!simRef.current.buildingA.collapsed || !simRef.current.buildingB.collapsed)) {
          audio.playStructuralCreak(maxStress);
        }

        if (simRef.current.buildingA.collapsed && !prevCollapsedARef.current) {
          prevCollapsedARef.current = true;
          audio.playCollapseBurst();
        }
        if (compareModeRef.current && simRef.current.buildingB.collapsed && !prevCollapsedBRef.current) {
          prevCollapsedBRef.current = true;
          audio.playCollapseBurst();
        }
      }

      // Append seismograph ring buffer at ~30 Hz
      sampleAccum += dt;
      if (sampleAccum >= 0.033) {
        sampleAccum = 0;
        const signedGroundG = ground.accelX / 9.81;
        const buf = samplesRef.current;
        buf.push({
          t: simRef.current.simTime,
          groundG: signedGroundG,
          roofACm: simRef.current.buildingA.currentRoofCm,
          roofBCm: simRef.current.buildingB.currentRoofCm,
          phase: ground.phase,
        });
        if (buf.length > 240) {
          buf.shift();
        }
      }

      // Throttled React Telemetry HUD update (~14 Hz)
      uiAccum += dt;
      if (uiAccum >= 0.072) {
        uiAccum = 0;
        const bA = simRef.current.buildingA;
        const bB = simRef.current.buildingB;
        setTelemetry({
          livePgaG: ground.pgaG,
          peakPgaG: peakPgaRef.current,
          effectiveFreqHz: ground.effectiveFreqHz,
          phase: ground.phase,
          roofACm: bA.currentRoofCm,
          peakRoofACm: bA.peakRoofCm,
          damageA: bA.damageIndex,
          statusA: bA.status,
          maxDriftAPct: bA.maxDriftPct,
          tiltADeg: (bA.liquefactionTiltRad * 180) / Math.PI,
          roofBCm: bB.currentRoofCm,
          peakRoofBCm: bB.peakRoofCm,
          damageB: bB.damageIndex,
          statusB: bB.status,
          maxDriftBPct: bB.maxDriftPct,
          tiltBDeg: (bB.liquefactionTiltRad * 180) / Math.PI,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Derived Telemetry Display Values
  const predictedPgaG = computePgaFromMw(eqParams.mw, eqParams.soil, eqParams.freqHz);
  const displayPgaG = Math.max(telemetry.peakPgaG, telemetry.livePgaG);
  const mmiInfo = computeMmiFromPga(isQuakeRunning || displayPgaG > 0.005 ? displayPgaG : predictedPgaG);
  const statusMetaA = getStructureStatusMeta(telemetry.statusA);
  const statusMetaB = getStructureStatusMeta(telemetry.statusB);

  const activeConfig = compareMode && activeEditorTab === 'B' ? configB : configA;
  const updateActiveConfig = (patch: Partial<BuildingConfig>) => {
    if (compareMode && activeEditorTab === 'B') {
      setConfigB((prev) => ({ ...prev, ...patch }));
    } else {
      setConfigA((prev) => ({ ...prev, ...patch }));
    }
  };

  // Position helpers for natural frequency markers along 0.2 - 5.0 Hz slider
  const freqPct = (f: number) => `${Math.max(0, Math.min(100, ((f - 0.2) / 4.8) * 100)).toFixed(1)}%`;

  const isResonantA = Math.abs(telemetry.effectiveFreqHz - fnA) / Math.max(0.25, fnA) < 0.16;
  const isResonantB =
    compareMode && Math.abs(telemetry.effectiveFreqHz - fnB) / Math.max(0.25, fnB) < 0.16;

  return (
    <section
      className={`rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4 ${
        viewMode === '3d' ? 'bg-slate-950/84' : 'bg-slate-950/65 backdrop-blur-md'
      }`}
    >
      {/* Top Sub-Header + Mode Toggles + Primary Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
            Earthquake &amp; Structural Resilience Simulator
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Dinamika MDOF multi-lantai, gelombang P/S/Permukaan, likuifaksi &amp; komparasi peredam gempa modern.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Side-by-Side Comparison Toggle */}
          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer border transition-colors ${
              compareMode
                ? 'bg-[#10B981]/18 text-[#6EE7B7] border-[#34D399]/55'
                : 'bg-slate-900/80 text-[#94A3B8] border-white/12 hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Mode Bandingkan 2 Gedung</span>
          </button>

          {/* 2D Cutaway / 3D WebGL Segmented Switch */}
          <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onViewModeChange('2d')}
              className={`px-3 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === '2d'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2D Cutaway</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('3d')}
              className={`px-3 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === '3d'
                  ? 'bg-[#F59E0B] text-slate-950 font-bold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D WebGL</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1-Click Historical Presets Bar + Primary Trigger / Reset Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        <div className="xl:col-span-8 grid grid-cols-2 lg:grid-cols-4 gap-2">
          {EARTHQUAKE_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyHistoricalPreset(preset)}
                className={`text-left p-2.5 rounded-xl border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#F59E0B]/16 border-[#F59E0B]/65'
                    : 'bg-slate-900/65 border-white/10 hover:border-white/25 hover:bg-slate-900/85'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-xs font-bold text-[#F4F1EA] leading-tight">
                    {preset.title}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#F59E0B] shrink-0">
                    {preset.badge}
                  </span>
                </div>
                <div className="text-[10.5px] text-[#94A3B8] mt-1 leading-snug">{preset.subtitle}</div>
              </button>
            );
          })}
        </div>

        <div className="xl:col-span-4 flex items-stretch gap-2">
          <button
            type="button"
            onClick={isQuakeRunning ? stopEarthquake : triggerEarthquake}
            className={`flex-1 px-4 py-2.5 rounded-xl font-display text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors border ${
              isQuakeRunning
                ? 'bg-[#EF4444]/22 text-[#FCA5A5] border-[#EF4444]/60 hover:bg-[#EF4444]/30'
                : 'bg-[#F59E0B] text-slate-950 border-[#FBBF24] hover:bg-[#FBBF24]'
            }`}
          >
            {isQuakeRunning ? (
              <>
                <Square className="w-4 h-4 fill-current" />
                <span>Hentikan Gempa</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Picu Gempa!</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => resetStructures(true)}
            className="px-4 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/15 text-[#E2E8F0] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Struktur</span>
          </button>
        </div>
      </div>

      {/* Main Viewport + Control Console Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT 8 COLS: 3D/2D Stage + Live 3-Channel Seismograph + Telemetry HUD */}
        <div className="xl:col-span-8 space-y-3.5">
          {viewMode === '3d' ? (
            <EarthquakeStage3D
              simRef={simRef}
              configA={configA}
              configB={configB}
              soil={eqParams.soil}
              compareMode={compareMode}
            />
          ) : (
            <EarthquakeStage2D
              simRef={simRef}
              configA={configA}
              configB={configB}
              soil={eqParams.soil}
              compareMode={compareMode}
            />
          )}

          {/* Live 3-Channel Scrolling Seismograph */}
          <EarthquakeSeismograph
            samplesRef={samplesRef}
            compareMode={compareMode}
            livePgaG={telemetry.livePgaG}
            peakPgaG={telemetry.peakPgaG}
            roofACm={telemetry.roofACm}
            roofBCm={telemetry.roofBCm}
            phase={telemetry.phase}
          />

          {/* Live Telemetry HUD Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {/* Metric 1: PGA & MMI */}
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
              <div className="text-[10.5px] font-mono text-[#94A3B8]">PGA &amp; SKALA MMI</div>
              <div className="flex items-baseline justify-between gap-1 font-mono tabular-nums">
                <span className="text-base font-bold text-[#F59E0B]">
                  {(isQuakeRunning || displayPgaG > 0 ? displayPgaG : predictedPgaG).toFixed(2)} g
                </span>
                <span className="text-xs font-bold" style={{ color: mmiInfo.colorHex }}>
                  MMI {mmiInfo.roman}
                </span>
              </div>
              <div className="text-[11px] text-[#CBD5E1] truncate">{mmiInfo.label}</div>
            </div>

            {/* Metric 2: Earthquake Freq vs Building fn */}
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
              <div className="text-[10.5px] font-mono text-[#94A3B8]">FREKUENSI vs fn GEDUNG</div>
              <div className="font-mono tabular-nums text-base font-bold text-[#F4F1EA]">
                {telemetry.effectiveFreqHz.toFixed(2)} Hz
              </div>
              <div className="text-[10.5px] font-mono tabular-nums text-[#CBD5E1] flex flex-wrap gap-x-2">
                <span className={isResonantA ? 'text-[#FB7185] font-bold' : 'text-[#38BDF8]'}>
                  fnA {fnA.toFixed(2)}Hz{isResonantA ? ' (RESONANSI)' : ''}
                </span>
                {compareMode && (
                  <span className={isResonantB ? 'text-[#FB7185] font-bold' : 'text-[#34D399]'}>
                    fnB {fnB.toFixed(2)}Hz
                  </span>
                )}
              </div>
            </div>

            {/* Metric 3: Building A Status & Drift */}
            <div className={`rounded-xl border p-3 space-y-1 ${statusMetaA.bgClass} ${statusMetaA.borderClass}`}>
              <div className="flex items-center justify-between text-[10.5px] font-mono">
                <span className="text-[#CBD5E1] font-semibold">
                  {compareMode ? 'GEDUNG A' : 'STRUKTUR'}
                </span>
                <span className="font-bold" style={{ color: statusMetaA.colorHex }}>
                  {statusMetaA.label}
                </span>
              </div>
              <div className="flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-base font-bold text-[#F4F1EA]">
                  {telemetry.peakRoofACm.toFixed(1)} cm
                </span>
                <span className="text-xs font-bold" style={{ color: statusMetaA.colorHex }}>
                  Rusak {telemetry.damageA}%
                </span>
              </div>
              <div className="text-[10.5px] font-mono tabular-nums text-[#94A3B8]">
                Drift {telemetry.maxDriftAPct.toFixed(2)}%
                {Math.abs(telemetry.tiltADeg) > 0.5 ? ` · Miring ${Math.abs(telemetry.tiltADeg).toFixed(1)}°` : ''}
              </div>
            </div>

            {/* Metric 4: Building B Status & Drift (or Soil Info in Single Mode) */}
            {compareMode ? (
              <div className={`rounded-xl border p-3 space-y-1 ${statusMetaB.bgClass} ${statusMetaB.borderClass}`}>
                <div className="flex items-center justify-between text-[10.5px] font-mono">
                  <span className="text-[#CBD5E1] font-semibold">GEDUNG B</span>
                  <span className="font-bold" style={{ color: statusMetaB.colorHex }}>
                    {statusMetaB.label}
                  </span>
                </div>
                <div className="flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-base font-bold text-[#F4F1EA]">
                    {telemetry.peakRoofBCm.toFixed(1)} cm
                  </span>
                  <span className="text-xs font-bold" style={{ color: statusMetaB.colorHex }}>
                    Rusak {telemetry.damageB}%
                  </span>
                </div>
                <div className="text-[10.5px] font-mono tabular-nums text-[#94A3B8]">
                  Drift {telemetry.maxDriftBPct.toFixed(2)}%
                  {Math.abs(telemetry.tiltBDeg) > 0.5 ? ` · Miring ${Math.abs(telemetry.tiltBDeg).toFixed(1)}°` : ''}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
                <div className="text-[10.5px] font-mono text-[#94A3B8]">KONDISI TANAH</div>
                <div className="text-sm font-display font-bold text-[#F4F1EA]">
                  {SOIL_SPECS[eqParams.soil].shortLabel}
                </div>
                <div className="text-[10.5px] font-mono text-[#CBD5E1]">
                  Amplifikasi {SOIL_SPECS[eqParams.soil].amplification.toFixed(2)}×
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT 4 COLS: Earthquake Parameters + Independent Building A/B Engineering Panel */}
        <div className="xl:col-span-4 space-y-3.5">
          {/* Control Panel 1: Earthquake & Soil */}
          <div className="rounded-xl bg-slate-900/75 border border-white/12 p-3.5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-xs font-bold text-[#F4F1EA]">
                <Activity className="w-4 h-4 text-[#F59E0B]" />
                <span>Parameter Gempa &amp; Geologi</span>
              </div>
              <span className="font-mono text-[11px] font-bold text-[#F59E0B] tabular-nums">
                Mw {eqParams.mw.toFixed(1)}
              </span>
            </div>

            {/* Moment Magnitude Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] text-[#CBD5E1]">
                <span>Magnitudo Momen (Mw)</span>
                <span className="font-mono tabular-nums text-[#FDE68A]">
                  {eqParams.mw.toFixed(1)} · ~{predictedPgaG.toFixed(2)} g
                </span>
              </div>
              <input
                type="range"
                min={4.0}
                max={9.0}
                step={0.1}
                value={eqParams.mw}
                onChange={(e) => {
                  setActivePresetId(null);
                  setEqParams((p) => ({ ...p, mw: Number(e.target.value) }));
                }}
                className="w-full accent-[#F59E0B]"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                <span>4.0 (Ringan)</span>
                <span>7.0 (Kuat)</span>
                <span>9.0 (Megathrust)</span>
              </div>
            </div>

            {/* Earthquake Frequency Slider with live fn A & fn B markers */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-[11px] text-[#CBD5E1]">
                <span>Frekuensi Gempa</span>
                <span className="font-mono tabular-nums text-[#38BDF8]">
                  {telemetry.effectiveFreqHz.toFixed(2)} Hz
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={5.0}
                step={0.05}
                value={eqParams.freqHz}
                onChange={(e) => {
                  setActivePresetId(null);
                  setEqParams((p) => ({ ...p, freqHz: Number(e.target.value), autoSweep: false }));
                }}
                className="w-full accent-[#38BDF8]"
              />
              {/* Live Building Natural Frequency Markers Ruler */}
              <div className="relative h-5 rounded bg-slate-950/90 border border-white/10 overflow-hidden">
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#38BDF8]"
                  style={{ left: freqPct(fnA) }}
                  title={`Frekuensi Alami Gedung A: ${fnA} Hz`}
                />
                {compareMode && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#34D399]"
                    style={{ left: freqPct(fnB) }}
                    title={`Frekuensi Alami Gedung B: ${fnB} Hz`}
                  />
                )}
                <div className="absolute inset-0 flex items-center justify-between px-1.5 text-[9.5px] font-mono text-[#94A3B8] pointer-events-none">
                  <span>0.2 Hz</span>
                  <span className="text-[#38BDF8]">fnA:{fnA.toFixed(1)}</span>
                  {compareMode && <span className="text-[#34D399]">fnB:{fnB.toFixed(1)}</span>}
                  <span>5.0 Hz</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setEqParams((p) => ({
                      ...p,
                      freqHz: Number(Math.max(0.2, Math.min(5.0, fnA)).toFixed(2)),
                      waveMode: 'resonance',
                      autoSweep: false,
                    }))
                  }
                  className="text-[10.5px] font-mono text-[#7DD3FC] hover:text-white cursor-pointer flex items-center gap-1"
                >
                  <Zap className="w-3 h-3" />
                  <span>Kunci ke Resonansi fn A ({fnA.toFixed(2)} Hz)</span>
                </button>
                {eqParams.waveMode === 'resonance' && (
                  <label className="flex items-center gap-1.5 text-[10.5px] text-[#CBD5E1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eqParams.autoSweep}
                      onChange={(e) => setEqParams((p) => ({ ...p, autoSweep: e.target.checked }))}
                      className="accent-[#A78BFA]"
                    />
                    <span>Auto-Sweep</span>
                  </label>
                )}
              </div>
            </div>

            {/* Wave Mode Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] text-[#CBD5E1]">Mode Gelombang Seismik</div>
              <div className="grid grid-cols-1 gap-1">
                <select
                  value={eqParams.waveMode}
                  onChange={(e) => {
                    setActivePresetId(null);
                    const next = e.target.value as WaveMode;
                    setEqParams((p) => ({
                      ...p,
                      waveMode: next,
                      autoSweep: next === 'resonance' ? p.autoSweep : false,
                    }));
                  }}
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-[#F4F1EA] focus:outline-none focus:border-[#F59E0B]"
                >
                  {WAVE_MODE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Soil Type Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] text-[#CBD5E1]">Tipe Tanah &amp; Kondisi Geologi</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['bedrock', 'soft-soil', 'liquefaction'] as SoilType[]).map((s) => {
                  const active = eqParams.soil === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setActivePresetId(null);
                        setEqParams((p) => ({ ...p, soil: s }));
                      }}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                        active
                          ? 'bg-[#F59E0B]/20 text-[#FDE68A] border-[#F59E0B]/60'
                          : 'bg-slate-950/75 text-[#94A3B8] border-white/10 hover:text-white'
                      }`}
                    >
                      {SOIL_SPECS[s].shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] text-[#94A3B8] leading-snug">
                {SOIL_SPECS[eqParams.soil].description}
              </p>
            </div>
          </div>

          {/* Control Panel 2: Independent Building A & B Structural Engineering Controls */}
          <div className="rounded-xl bg-slate-900/75 border border-white/12 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-xs font-bold text-[#F4F1EA]">
                <Building2 className="w-4 h-4 text-[#38BDF8]" />
                <span>Rekayasa Struktur Gedung</span>
              </div>
              <span className="font-mono text-[10.5px] text-[#94A3B8] tabular-nums">
                fn = {computeNaturalFrequencyHz(activeConfig).toFixed(2)} Hz
              </span>
            </div>

            {/* Independent Building A / Building B Switcher */}
            {compareMode && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950/90 border border-white/10">
                <button
                  type="button"
                  onClick={() => setActiveEditorTab('A')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    activeEditorTab === 'A'
                      ? 'bg-[#0284C7]/30 text-[#7DD3FC] border border-[#38BDF8]/55'
                      : 'text-[#94A3B8] hover:text-white border border-transparent'
                  }`}
                >
                  Gedung A · {configA.floors} Lt
                </button>
                <button
                  type="button"
                  onClick={() => setActiveEditorTab('B')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    activeEditorTab === 'B'
                      ? 'bg-[#059669]/30 text-[#6EE7B7] border border-[#34D399]/55'
                      : 'text-[#94A3B8] hover:text-white border border-transparent'
                  }`}
                >
                  Gedung B · {configB.floors} Lt
                </button>
              </div>
            )}

            {/* Floor Count Slider (2 - 15 Floors) */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-[#CBD5E1]">
                <span>Jumlah Lantai ({compareMode ? `Gedung ${activeEditorTab}` : 'Struktur'})</span>
                <strong className="font-mono tabular-nums text-[#F4F1EA]">
                  {activeConfig.floors} Lantai
                </strong>
              </div>
              <input
                type="range"
                min={2}
                max={15}
                step={1}
                value={activeConfig.floors}
                onChange={(e) => updateActiveConfig({ floors: Number(e.target.value) })}
                className="w-full accent-[#38BDF8]"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                <span>2 Lt (Kaku ~5 Hz)</span>
                <span>8 Lt</span>
                <span>15 Lt (Lentur ~0.7 Hz)</span>
              </div>
            </div>

            {/* Structural Material Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] text-[#CBD5E1]">Material Struktur</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  ['unreinforced-concrete', 'reinforced-concrete', 'flexible-steel'] as StructuralMaterial[]
                ).map((matId) => {
                  const active = activeConfig.material === matId;
                  return (
                    <button
                      key={matId}
                      type="button"
                      onClick={() => updateActiveConfig({ material: matId })}
                      className={`px-2 py-1.5 rounded-lg text-[10.5px] font-semibold cursor-pointer border transition-colors ${
                        active
                          ? 'bg-[#38BDF8]/18 text-[#7DD3FC] border-[#38BDF8]/55'
                          : 'bg-slate-950/75 text-[#94A3B8] border-white/10 hover:text-white'
                      }`}
                    >
                      {MATERIAL_SPECS[matId].shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] text-[#94A3B8] leading-snug">
                {MATERIAL_SPECS[activeConfig.material].description}
              </p>
            </div>

            {/* Combinable Anti-Seismic Retrofit Toggles */}
            <div className="space-y-1.5 pt-1 border-t border-white/10">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#CBD5E1]">
                <Shield className="w-3.5 h-3.5 text-[#34D399]" />
                <span>Teknologi Peredam Gempa (Dapat Dikombinasi)</span>
              </div>

              <div className="space-y-1.5">
                {[
                  {
                    key: 'baseIsolation' as const,
                    title: 'Base Isolation (Bantalan Karet-Timbal)',
                    desc: 'Memutus gaya geser tanah −70% & menahan miring likuifaksi.',
                    accent: '#38BDF8',
                  },
                  {
                    key: 'crossBracing' as const,
                    title: 'Cross-Bracing (Rangka X-Brace Baja)',
                    desc: 'Mengunci kolom diagonal untuk mencegah keruntuhan geser.',
                    accent: '#F59E0B',
                  },
                  {
                    key: 'tmd' as const,
                    title: 'Tuned Mass Damper (Bandul Emas TMD)',
                    desc: 'Bandul puncak anti-fase ala Taipei 101 peredam resonansi.',
                    accent: '#FACC15',
                  },
                ].map((tech) => {
                  const enabled = activeConfig[tech.key];
                  return (
                    <button
                      key={tech.key}
                      type="button"
                      onClick={() => updateActiveConfig({ [tech.key]: !enabled })}
                      className={`w-full text-left px-3 py-2 rounded-xl border cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                        enabled
                          ? 'bg-emerald-500/14 border-emerald-400/50'
                          : 'bg-slate-950/70 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F4F1EA]">{tech.title}</div>
                        <div className="text-[10.5px] text-[#94A3B8] leading-snug">{tech.desc}</div>
                      </div>
                      <span
                        className={`font-mono text-[10.5px] font-bold shrink-0 px-2 py-0.5 rounded ${
                          enabled ? 'bg-emerald-500/25 text-[#6EE7B7]' : 'bg-slate-800 text-[#64748B]'
                        }`}
                      >
                        {enabled ? 'AKTIF' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
