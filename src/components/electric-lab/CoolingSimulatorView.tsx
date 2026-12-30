import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Cpu,
  Droplets,
  Flame,
  Import,
  Layers,
  Pause,
  Play,
  ShieldAlert,
  Thermometer,
  Wind,
  Zap,
} from 'lucide-react';
import { CoolingCutawayCanvas } from './CoolingCutawayCanvas';
import { Cooling3DViewport } from './Cooling3DViewport';
import { WaterUnitsVisualizer } from './WaterUnitsVisualizer';
import {
  COOLING_SYSTEMS,
  CoolingSystemId,
  HARDWARE_BUILD_PRESETS,
  HardwareBuildPreset,
  IMMERSION_FLUIDS,
  ImmersionFluidId,
  WaterTimeframeId,
  computeCoolingMetrics,
  formatWaterVolumeSmart,
} from './electricData';

export interface CoolingSimulatorViewProps {
  importedBuild: HardwareBuildPreset | null;
  onJumpToBuilderPreview: () => void;
  onHeavy3DChange?: (active: boolean) => void;
}

const TIMEFRAMES: Array<{ id: WaterTimeframeId; label: string }> = [
  { id: 'second', label: 'Per Detik' },
  { id: 'minute', label: 'Per Menit' },
  { id: 'hour', label: 'Per Jam' },
  { id: 'prompt', label: 'Per Prompt AI' },
];

export const CoolingSimulatorView: React.FC<CoolingSimulatorViewProps> = ({
  importedBuild,
  onJumpToBuilderPreview,
  onHeavy3DChange,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    importedBuild ? importedBuild.id : 'pc-gaming-rtx'
  );
  const [useImported, setUseImported] = useState<boolean>(Boolean(importedBuild));
  const [coolingId, setCoolingId] = useState<CoolingSystemId>('air-pc');
  const [fluidId, setFluidId] = useState<ImmersionFluidId>('dielectric-fluid');
  const [workloadPct, setWorkloadPct] = useState<number>(85);
  const [ambientTempC, setAmbientTempC] = useState<number>(26);
  const [flowEfficiencyPct, setFlowEfficiencyPct] = useState<number>(80);
  const [includeIndirectGridWater, setIncludeIndirectGridWater] = useState<boolean>(true);
  const [timeframe, setTimeframe] = useState<WaterTimeframeId>('hour');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [isPaused, setIsPaused] = useState<boolean>(false);

  useEffect(() => {
    onHeavy3DChange?.(viewMode === '3d');
    return () => {
      onHeavy3DChange?.(false);
    };
  }, [viewMode, onHeavy3DChange]);

  const activeBuild = useMemo<HardwareBuildPreset>(() => {
    if (useImported && importedBuild) return importedBuild;
    return (
      HARDWARE_BUILD_PRESETS.find((b) => b.id === selectedPresetId) ?? HARDWARE_BUILD_PRESETS[4]
    );
  }, [useImported, importedBuild, selectedPresetId]);

  const activeCooling = useMemo(
    () => COOLING_SYSTEMS.find((c) => c.id === coolingId) ?? COOLING_SYSTEMS[3],
    [coolingId]
  );

  const activeFluid = useMemo(
    () => IMMERSION_FLUIDS.find((f) => f.id === fluidId) ?? IMMERSION_FLUIDS[0],
    [fluidId]
  );

  const metrics = useMemo(
    () =>
      computeCoolingMetrics({
        build: activeBuild,
        cooling: activeCooling,
        fluid: activeFluid,
        workloadPct,
        ambientTempC,
        flowEfficiencyPct,
        includeIndirectGridWater,
        timeframe,
      }),
    [
      activeBuild,
      activeCooling,
      activeFluid,
      workloadPct,
      ambientTempC,
      flowEfficiencyPct,
      includeIndirectGridWater,
      timeframe,
    ]
  );

  const comparisonRows = useMemo(
    () =>
      COOLING_SYSTEMS.map((sys) => ({
        sys,
        m: computeCoolingMetrics({
          build: activeBuild,
          cooling: sys,
          fluid: activeFluid,
          workloadPct,
          ambientTempC,
          flowEfficiencyPct,
          includeIndirectGridWater,
          timeframe,
        }),
      })),
    [
      activeBuild,
      activeFluid,
      workloadPct,
      ambientTempC,
      flowEfficiencyPct,
      includeIndirectGridWater,
      timeframe,
    ]
  );

  const findBestPresetForCooling = (sysId: CoolingSystemId): HardwareBuildPreset => {
    const sys = COOLING_SYSTEMS.find((c) => c.id === sysId) ?? COOLING_SYSTEMS[0];
    return (
      HARDWARE_BUILD_PRESETS.find(
        (p) => sys.targetScope.includes(p.category) && p.recommendedCoolings.includes(sys.id)
      ) ??
      HARDWARE_BUILD_PRESETS.find((p) => sys.targetScope.includes(p.category)) ??
      HARDWARE_BUILD_PRESETS[0]
    );
  };

  const handleSelectPreset = (id: string) => {
    const nextPreset = HARDWARE_BUILD_PRESETS.find((b) => b.id === id) ?? HARDWARE_BUILD_PRESETS[0];
    setUseImported(false);
    setSelectedPresetId(nextPreset.id);

    // Synchronize cooling architecture if the currently selected cooling doesn't fit this hardware class
    if (!activeCooling.targetScope.includes(nextPreset.category)) {
      const nextCooling = nextPreset.recommendedCoolings[0] ?? 'air-pc';
      setCoolingId(nextCooling);
    }
  };

  const handleSelectCooling = (nextCoolingId: CoolingSystemId) => {
    const nextCooling = COOLING_SYSTEMS.find((c) => c.id === nextCoolingId) ?? COOLING_SYSTEMS[0];
    setCoolingId(nextCooling.id);

    // Synchronize hardware preset if the currently active build doesn't match this cooling architecture's scope
    if (!nextCooling.targetScope.includes(activeBuild.category)) {
      const syncedPreset = findBestPresetForCooling(nextCooling.id);
      setUseImported(false);
      setSelectedPresetId(syncedPreset.id);
    }
  };

  const handleUseImportedBuild = () => {
    if (!importedBuild) return;
    setUseImported(true);
    if (!activeCooling.targetScope.includes(importedBuild.category)) {
      const nextCooling = importedBuild.recommendedCoolings[0] ?? 'air-pc';
      setCoolingId(nextCooling);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Build Source Bar: Preset Hardware OR Import from Feature 2 (3D PC & Server Builder) */}
      <section className="rounded-xl bg-[#0B1120] border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-slate-400">
              Sumber Konfigurasi Perangkat Keras · Preset atau Import Fitur 2
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-100 mt-0.5">
              {activeBuild.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {importedBuild && (
              <button
                type="button"
                onClick={handleUseImportedBuild}
                className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  useImported
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 border border-emerald-500/40 text-emerald-300 hover:bg-slate-800'
                }`}
              >
                <Import className="w-3.5 h-3.5" />
                <span>Build Fitur 2 ({importedBuild.shortName})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onJumpToBuilderPreview}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Import dari Fitur 2 (PC/Server Builder)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {HARDWARE_BUILD_PRESETS.map((preset) => {
            const active = !useImported && activeBuild.id === preset.id;
            const compatibleWithCurrent = activeCooling.targetScope.includes(preset.category);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400 text-white'
                    : compatibleWithCurrent
                    ? 'bg-slate-950/70 border-slate-700/80 text-slate-200 hover:border-cyan-500/60'
                    : 'bg-slate-950/45 border-slate-800/80 text-slate-400 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold truncate">{preset.shortName}</span>
                  <span
                    className={`text-[9px] font-mono uppercase shrink-0 ${
                      active
                        ? 'text-cyan-300'
                        : compatibleWithCurrent
                        ? 'text-emerald-400/90'
                        : 'text-slate-500'
                    }`}
                  >
                    {preset.category === 'pc' ? 'PC' : preset.category === 'server' ? 'SRV' : 'DC'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-0.5 truncate">
                  {preset.rackUnits}
                </div>
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{activeBuild.chipLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{activeBuild.summary}</span>
        </div>
      </section>

      {/* 2. Selector for All 7 Cooling Architectures */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-100">
            Pilih Arsitektur Pendinginan (7 Sistem PC, Server &amp; Datacenter)
          </h3>
          <span className="text-xs font-mono text-slate-400">
            Tersinkron otomatis dengan perangkat keras ({activeBuild.shortName})
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2">
          {COOLING_SYSTEMS.map((sys) => {
            const active = coolingId === sys.id;
            const nativeMatch = sys.targetScope.includes(activeBuild.category);
            return (
              <button
                key={sys.id}
                type="button"
                onClick={() => handleSelectCooling(sys.id)}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-slate-900 border-cyan-400 text-white'
                    : nativeMatch
                    ? 'bg-[#0B1120] border-slate-700/80 text-slate-200 hover:border-cyan-500/60'
                    : 'bg-[#0B1120]/65 border-slate-800/80 text-slate-400 hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                    <span className="text-slate-400 truncate">{sys.scopeLabel}</span>
                    {nativeMatch && !active && (
                      <span className="text-emerald-400 shrink-0">Cocok</span>
                    )}
                  </div>
                  <div className="text-xs font-bold mt-0.5 leading-snug">{sys.shortName}</div>
                </div>
                <div className="font-mono text-[11px] tabular-nums text-slate-400 space-y-0.5 pt-1 border-t border-slate-800/80">
                  <div>PUE {sys.pueTypical.toFixed(2)}</div>
                  <div className={sys.wueDirectLPerKwh > 0.5 ? 'text-amber-400' : 'text-emerald-400'}>
                    WUE {sys.wueDirectLPerKwh.toFixed(2)} L/kWh
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Main Asymmetric Split Console: Cutaway Viewport + Live Controls & Immersion Fluid Tester */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Center Main Stage (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl bg-[#0B1120] border border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-slate-100">
                  {activeCooling.name}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{activeCooling.mechanism}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      viewMode === '3d'
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>3D WebGL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('2d')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      viewMode === '2d'
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>2D Skema</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{isPaused ? 'Lanjutkan' : 'Jeda'}</span>
                </button>
              </div>
            </div>

            {viewMode === '3d' ? (
              <Cooling3DViewport
                build={activeBuild}
                cooling={activeCooling}
                fluid={activeFluid}
                metrics={metrics}
                workloadPct={workloadPct}
                flowEfficiencyPct={flowEfficiencyPct}
                isPaused={isPaused}
              />
            ) : (
              <CoolingCutawayCanvas
                build={activeBuild}
                cooling={activeCooling}
                fluid={activeFluid}
                metrics={metrics}
                workloadPct={workloadPct}
                flowEfficiencyPct={flowEfficiencyPct}
                isPaused={isPaused}
              />
            )}

            {/* Primary Live Engineering Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-[11px] font-mono text-slate-400">Suhu Chip (Tj)</div>
                <div
                  className={`text-xl font-mono font-bold tabular-nums mt-0.5 ${
                    metrics.chipJunctionTempC >= 88
                      ? 'text-rose-400'
                      : metrics.chipJunctionTempC >= 72
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                  }`}
                >
                  {metrics.chipJunctionTempC.toFixed(1)}
                  <span className="text-xs font-normal text-slate-400 ml-1">°C</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {metrics.shortCircuitActive
                    ? '✖ Thermal Runaway'
                    : metrics.isThermalThrottling
                    ? '▲ Throttling >88°C'
                    : '● Nominal'}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-[11px] font-mono text-slate-400">Efisiensi PUE</div>
                <div className="text-xl font-mono font-bold tabular-nums text-cyan-300 mt-0.5">
                  {metrics.effectivePue.toFixed(2)}
                </div>
                <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                  Overhead +{metrics.coolingOverheadKw.toFixed(2)} kW
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-[11px] font-mono text-slate-400">Batas Kerapatan Rak</div>
                <div
                  className={`text-xl font-mono font-bold tabular-nums mt-0.5 ${
                    metrics.isRackDensityExceeded ? 'text-rose-400' : 'text-slate-100'
                  }`}
                >
                  {activeCooling.maxHeatDensityKwPerRack}
                  <span className="text-xs font-normal text-slate-400 ml-1">kW/rak</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {metrics.isRackDensityExceeded ? '✖ Terlampaui' : '● Tercukupi'}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-[11px] font-mono text-slate-400">Biaya Listrik / Thn</div>
                <div className="text-xl font-mono font-bold tabular-nums text-amber-300 mt-0.5">
                  ${metrics.annualElectricityCostUsd >= 1000
                    ? `${(metrics.annualElectricityCostUsd / 1000).toFixed(1)}k`
                    : metrics.annualElectricityCostUsd.toFixed(0)}
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  Tarif industri ~$0,08/kWh
                </div>
              </div>
            </div>

            {/* Pros & Engineering Trade-offs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
              <div className="space-y-1.5">
                <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Keunggulan Rekayasa</span>
                </div>
                <ul className="space-y-1 text-slate-300 list-disc pl-4 leading-relaxed">
                  {activeCooling.pros.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Batasan &amp; Trade-off Nyata</span>
                </div>
                <ul className="space-y-1 text-slate-300 list-disc pl-4 leading-relaxed">
                  {activeCooling.tradeoffs.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* 4. Immersion Fluid Conductivity & Short-Circuit Experiment Panel */}
          <div className="rounded-xl bg-[#0B1120] border border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <span>Uji Konduktivitas Cairan Rendaman Langsung (Direct Immersion)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Apa yang terjadi jika chip hidup direndam air keruh, air PDAM, air minum, air suling, vs cairan dielektrik?
                </p>
              </div>
              {!activeCooling.supportsImmersionFluidTest && (
                <button
                  type="button"
                  onClick={() => handleSelectCooling('immersion-single')}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                >
                  Aktifkan Tangki Immersion
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {IMMERSION_FLUIDS.map((fl) => {
                const selected = fluidId === fl.id;
                const isSafe = fl.shortCircuitRisk === 'safe';
                return (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => {
                      setFluidId(fl.id);
                      if (!activeCooling.supportsImmersionFluidTest) {
                        handleSelectCooling('immersion-single');
                      }
                      setViewMode('3d');
                    }}
                    className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                      selected
                        ? isSafe
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : 'bg-rose-500/15 border-rose-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold leading-snug">{fl.shortName}</div>
                    <div className="font-mono text-[10px] text-slate-400 tabular-nums mt-1">
                      {fl.conductivityUsCm < 0.01 ? '≈0 µS/cm' : `${fl.conductivityUsCm} µS/cm`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Scientific Verdict Box for Selected Immersion Fluid */}
            <div
              className={`rounded-lg border p-3.5 space-y-2 ${
                activeFluid.shortCircuitRisk === 'safe'
                  ? 'bg-emerald-950/30 border-emerald-500/40'
                  : 'bg-rose-950/35 border-rose-500/45'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`text-xs font-mono font-bold ${
                    activeFluid.shortCircuitRisk === 'safe' ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {activeFluid.statusLabel}
                </div>
                <div className="text-xs font-mono text-slate-300 tabular-nums">
                  Konduktivitas: {activeFluid.conductivityRangeLabel} · Tegangan Tembus:{' '}
                  {activeFluid.breakdownVoltageKv} kV
                </div>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{activeFluid.verdictSummary}</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {activeFluid.physicsExplanation}
              </p>
              <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px] tabular-nums">
                <div className="bg-slate-950/80 border border-slate-800 rounded px-2.5 py-1.5">
                  <div className="text-slate-400">Waktu Korsleting</div>
                  <div className="text-slate-100 font-semibold mt-0.5">
                    {activeFluid.shortCircuitTimeLabel}
                  </div>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded px-2.5 py-1.5">
                  <div className="text-slate-400">Arus Bocor (Rel 12V)</div>
                  <div
                    className={`font-semibold mt-0.5 ${
                      activeFluid.leakageCurrentMaAt12V > 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {activeFluid.leakageCurrentMaAt12V.toFixed(1)} mA
                  </div>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded px-2.5 py-1.5">
                  <div className="text-slate-400">Titik Didih</div>
                  <div className="text-slate-100 font-semibold mt-0.5">
                    {activeFluid.boilingPointC} °C
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Control & Interactive Water Consumption Visualizer Column (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Interactive Water Consumption Meter (per Detik / Menit / Jam / Prompt) */}
          <div className="rounded-xl bg-[#0B1120] border border-slate-800 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-100 flex items-center gap-2">
                <Droplets className="w-4 h-4 text-cyan-400" />
                <span>Konsumsi Air Pendinginan</span>
              </h3>
              <span className="text-xs font-mono text-slate-400">
                {includeIndirectGridWater ? 'Scope 1 + 2' : 'Scope 1 Langsung'}
              </span>
            </div>

            {/* Interactive Timeframe Switcher */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`py-1.5 px-2 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    timeframe === tf.id
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            {/* Proportional Multi-Unit Water Visualizer (Exact Drops / Glasses / Bottles / Gallons / Households) */}
            <WaterUnitsVisualizer
              volumeMl={metrics.selectedTimeframeWaterMl}
              title={`Total Air ${metrics.waterUnitLabel}`}
              subtitle={`${activeCooling.shortName} · ${activeBuild.shortName}`}
              compact
              idPrefix="cool-sim-w"
            />

            {/* Direct On-Site vs Indirect Power-Plant Breakdown */}
            <div className="space-y-2 text-xs font-mono tabular-nums">
              <div className="flex items-center justify-between text-slate-300">
                <span>Air Langsung di Datacenter (Scope 1)</span>
                <span className="text-cyan-300 font-semibold">
                  {formatWaterVolumeSmart(
                    metrics.directWaterMlPerSec *
                      (timeframe === 'hour'
                        ? 3600
                        : timeframe === 'minute'
                        ? 60
                        : timeframe === 'prompt'
                        ? 1 / Math.max(0.25, activeBuild.promptsPerSecondAtFullLoad * (workloadPct / 100))
                        : 1)
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Air Pembangkit Listrik (Scope 2 · ~1,8 L/kWh)</span>
                <span className={includeIndirectGridWater ? 'text-amber-300 font-semibold' : 'text-slate-500'}>
                  {includeIndirectGridWater
                    ? formatWaterVolumeSmart(
                        metrics.indirectWaterMlPerSec *
                          (timeframe === 'hour'
                            ? 3600
                            : timeframe === 'minute'
                            ? 60
                            : timeframe === 'prompt'
                            ? 1 / Math.max(0.25, activeBuild.promptsPerSecondAtFullLoad * (workloadPct / 100))
                            : 1)
                      )
                    : 'Nonaktif (Filter Scope 1)'}
                </span>
              </div>
              {activeCooling.initialFillLiters > 0 && (
                <div className="flex items-center justify-between text-slate-400 pt-1 border-t border-slate-800">
                  <span>Isi Awal Loop Tertutup (Sekali Isi)</span>
                  <span>{activeCooling.initialFillLiters.toLocaleString('id-ID')} L</span>
                </div>
              )}
              <div className="flex items-center justify-between text-slate-300 pt-1 border-t border-slate-800">
                <span>Estimasi Penguapan Langsung / Tahun</span>
                <span className="font-semibold text-slate-100">
                  {metrics.annualDirectWaterLiters >= 1_000_000
                    ? `${(metrics.annualDirectWaterLiters / 1_000_000).toFixed(2)} Juta L`
                    : `${metrics.annualDirectWaterLiters.toFixed(0)} L`}
                </span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 pt-2 border-t border-slate-800 cursor-pointer text-xs text-slate-300">
              <input
                type="checkbox"
                checked={includeIndirectGridWater}
                onChange={(e) => setIncludeIndirectGridWater(e.target.checked)}
                className="mt-0.5 accent-cyan-500 cursor-pointer"
              />
              <span>
                Sertakan <strong>air tidak langsung pembangkit listrik (Scope 2)</strong> — sesuai
                temuan IEA (2025) &amp; LBNL (2024) bahwa &gt;60% jejak air datacenter berasal dari
                pembangkit listrik termal.
              </span>
            </label>
          </div>

          {/* Interactive Operating Parameters */}
          <div className="rounded-xl bg-[#0B1120] border border-slate-800 p-4 space-y-4">
            <h3 className="font-display text-sm font-bold text-slate-100">
              Parameter Operasi Termodinamika
            </h3>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span>Beban Komputasi (Workload)</span>
                  </span>
                  <span className="font-mono font-bold text-slate-100 tabular-nums">
                    {workloadPct}% ({metrics.itPowerKw.toFixed(2)} kW)
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={workloadPct}
                  onChange={(e) => setWorkloadPct(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Thermometer className="w-3.5 h-3.5 text-rose-400" />
                    <span>Suhu Lingkungan / Iklim Lokal</span>
                  </span>
                  <span className="font-mono font-bold text-slate-100 tabular-nums">
                    {ambientTempC} °C
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={42}
                  step={1}
                  value={ambientTempC}
                  onChange={(e) => setAmbientTempC(Number(e.target.value))}
                  className="w-full accent-rose-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Wind className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Kecepatan Kipas / Pompa Sirkulasi</span>
                  </span>
                  <span className="font-mono font-bold text-slate-100 tabular-nums">
                    {flowEfficiencyPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  step={5}
                  value={flowEfficiencyPct}
                  onChange={(e) => setFlowEfficiencyPct(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Side-by-Side Comparison Table of All 7 Cooling Technologies on Current Build */}
      <section className="rounded-xl bg-[#0B1120] border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
            <Zap className="w-4 h-4 text-cyan-400" />
            <span>
              Komparasi 7 Teknologi Pendinginan pada {activeBuild.shortName} ({workloadPct}% beban)
            </span>
          </h3>
          <span className="text-xs font-mono text-slate-400">
            Klik baris untuk langsung memindahkan simulasi
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-2 pr-3">Sistem Pendingin</th>
                <th className="py-2 px-3">Target</th>
                <th className="py-2 px-3 text-right">PUE</th>
                <th className="py-2 px-3 text-right">Daya Total</th>
                <th className="py-2 px-3 text-right">Suhu Chip</th>
                <th className="py-2 px-3 text-right">Air ({metrics.waterUnitLabel})</th>
                <th className="py-2 pl-3 text-right">Maks kW/Rak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
              {comparisonRows.map(({ sys, m }) => {
                const isActive = sys.id === coolingId;
                return (
                  <tr
                    key={sys.id}
                    onClick={() => handleSelectCooling(sys.id)}
                    className={`cursor-pointer transition-colors ${
                      isActive ? 'bg-cyan-500/12 text-white' : 'text-slate-300 hover:bg-slate-900/80'
                    }`}
                  >
                    <td className="py-2.5 pr-3 font-sans font-semibold">{sys.shortName}</td>
                    <td className="py-2.5 px-3 text-slate-400 font-sans">{sys.scopeLabel}</td>
                    <td className="py-2.5 px-3 text-right">{m.effectivePue.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right">{m.facilityPowerKw.toFixed(2)} kW</td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        m.chipJunctionTempC >= 88
                          ? 'text-rose-400'
                          : m.chipJunctionTempC >= 72
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {m.chipJunctionTempC.toFixed(1)} °C
                    </td>
                    <td className="py-2.5 px-3 text-right text-cyan-300">
                      {formatWaterVolumeSmart(m.selectedTimeframeWaterMl)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-slate-400">
                      {sys.maxHeatDensityKwPerRack} kW
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
