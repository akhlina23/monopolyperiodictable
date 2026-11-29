import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Box,
  Compass,
  Flame,
  Globe2,
  Orbit,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Route,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ArenaBoundaryMode,
  CelestialBody,
  GRAVITY_PRESETS,
  GravityFxEvent,
  GravityPresetId,
  GravityTelemetry,
  SANDBOX_SPAWNERS,
  SandboxSpawnKind,
  computeAccelerations,
  computeBlackHoleRadius,
  computeGravityTelemetry,
  computeStarRadius,
  createGravityPreset,
  triggerStellarDeath,
} from './gravityPhysics';
import { GravityLab2D, type GravitySpawnConfig } from './GravityLab2D';
import { GravityLab3D } from './GravityLab3D';
import { SpaceWarpDrive3D } from './SpaceWarpDrive3D';
import { CosmologyUniverse3D } from './CosmologyUniverse3D';
import {
  DEFAULT_WARP_PARAMS,
  GravityLabSubMode,
  WarpSimParams,
} from './warpCosmologyPhysics';

export interface GravityLabViewProps {
  viewMode: '2d' | '3d';
  onViewModeChange: (mode: '2d' | '3d') => void;
  subMode?: GravityLabSubMode;
  onSubModeChange?: (mode: GravityLabSubMode) => void;
  warpParams?: WarpSimParams;
  onWarpParamsChange?: (patch: Partial<WarpSimParams>) => void;
}

export const GravityLabView: React.FC<GravityLabViewProps> = ({
  viewMode,
  onViewModeChange,
  subMode,
  onSubModeChange,
  warpParams,
  onWarpParamsChange,
}) => {
  const [localSubMode, setLocalSubMode] = useState<GravityLabSubMode>('orbit');
  const [localWarpParams, setLocalWarpParams] = useState<WarpSimParams>(DEFAULT_WARP_PARAMS);
  const activeSubMode = subMode ?? localSubMode;
  const activeWarpParams = warpParams ?? localWarpParams;

  const handleSubModeChange = (next: GravityLabSubMode) => {
    if (onSubModeChange) onSubModeChange(next);
    else setLocalSubMode(next);
  };

  const handleWarpParamsChange = (patch: Partial<WarpSimParams>) => {
    if (onWarpParamsChange) onWarpParamsChange(patch);
    else setLocalWarpParams((prev) => ({ ...prev, ...patch }));
  };
  const initialPreset = useMemo(() => createGravityPreset('solar_system'), []);

  const bodiesRef = useRef<CelestialBody[]>(initialPreset.bodies);
  const fxEventsRef = useRef<GravityFxEvent[]>([]);
  const launchCounterRef = useRef<number>(0);

  const [activePreset, setActivePreset] = useState<GravityPresetId>('solar_system');
  const [centralMass, setCentralMass] = useState<number>(initialPreset.centralMass);
  const [simSpeed, setSimSpeed] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [boundaryMode, setBoundaryMode] = useState<ArenaBoundaryMode>('bounce');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Sandbox Spawner Palette state (usable in Sandbox Bebas and optionally in any preset)
  const [spawnKind, setSpawnKind] = useState<SandboxSpawnKind>('rocky');
  const [spawnMass, setSpawnMass] = useState<number>(SANDBOX_SPAWNERS[0].defaultMass);

  const [trackedId, setTrackedId] = useState<string | null>(initialPreset.trackedId);
  const [bodyRoster, setBodyRoster] = useState<Array<{ id: string; name: string; colorHex: string }>>(
    () =>
      initialPreset.bodies
        .filter((b) => b.kind !== 'debris')
        .map((b) => ({ id: b.id, name: b.name, colorHex: b.colorHex }))
  );
  const [telemetry, setTelemetry] = useState<GravityTelemetry>(() =>
    computeGravityTelemetry(initialPreset.bodies, initialPreset.trackedId)
  );

  const activeSpawnerSpec = useMemo(
    () => SANDBOX_SPAWNERS.find((s) => s.id === spawnKind) ?? SANDBOX_SPAWNERS[0],
    [spawnKind]
  );

  const spawnConfig: GravitySpawnConfig = useMemo(
    () => ({ kind: spawnKind, mass: spawnMass }),
    [spawnKind, spawnMass]
  );

  const syncRoster = useCallback(() => {
    setBodyRoster(
      bodiesRef.current
        .filter((b) => b.kind !== 'debris')
        .map((b) => ({ id: b.id, name: b.name, colorHex: b.colorHex }))
    );
  }, []);

  const loadPreset = (presetId: GravityPresetId) => {
    const next = createGravityPreset(presetId);
    bodiesRef.current = next.bodies;
    fxEventsRef.current = [];
    launchCounterRef.current = 0;
    setActivePreset(presetId);
    setCentralMass(next.centralMass);
    setTrackedId(next.trackedId);
    setIsPlaying(true);
    setStatusBanner(null);
    setTelemetry(computeGravityTelemetry(next.bodies, next.trackedId));
    syncRoster();
  };

  const handleSelectSpawner = (kind: SandboxSpawnKind) => {
    setSpawnKind(kind);
    const spec = SANDBOX_SPAWNERS.find((s) => s.id === kind);
    if (spec) setSpawnMass(spec.defaultMass);
  };

  const handleCentralMassChange = (newMass: number) => {
    setCentralMass(newMass);
    const bodies = bodiesRef.current;
    const primary =
      bodies.find((b) => b.isPrimaryCentral) ??
      bodies.find((b) => b.kind === 'star' || b.kind === 'black_hole');
    if (primary) {
      primary.mass = newMass;
      if (primary.kind === 'black_hole') {
        primary.radius = computeBlackHoleRadius(newMass);
      } else if (primary.kind === 'star') {
        primary.radius = computeStarRadius(newMass);
        if (newMass >= 8) {
          primary.colorHex = '#60A5FA';
          primary.emissiveHex = '#2563EB';
          primary.textureId = 'blue_giant';
        } else {
          primary.colorHex = '#FDE047';
          primary.emissiveHex = '#F59E0B';
          primary.textureId = 'sun';
        }
      }
      computeAccelerations(bodies);
    }
    setTelemetry(computeGravityTelemetry(bodies, trackedId));
  };

  const handleTriggerSupernova = () => {
    const result = triggerStellarDeath(bodiesRef.current, trackedId);
    bodiesRef.current = result.bodies;
    if (result.events.length > 0) {
      fxEventsRef.current.push(...result.events);
    }
    setStatusBanner(result.outcomeLabel);
    if (result.remnantId) {
      setTrackedId(result.remnantId);
      const remnant = result.bodies.find((b) => b.id === result.remnantId);
      if (remnant) setCentralMass(remnant.mass);
    }
    syncRoster();
    setTelemetry(computeGravityTelemetry(result.bodies, result.remnantId ?? trackedId));
  };

  const handleClearAll = () => {
    bodiesRef.current = [];
    fxEventsRef.current = [];
    setTrackedId(null);
    setStatusBanner('Arena dikosongkan. Klik & seret untuk membangun sistem tata surya baru.');
    syncRoster();
    setTelemetry(computeGravityTelemetry([], null));
  };

  const handleClearSatellites = () => {
    bodiesRef.current = bodiesRef.current.filter(
      (b) => b.kind !== 'satellite' && b.kind !== 'debris'
    );
    const fallback =
      bodiesRef.current.find((b) => b.kind === 'planet')?.id ??
      bodiesRef.current[0]?.id ??
      null;
    if (!bodiesRef.current.some((b) => b.id === trackedId)) {
      setTrackedId(fallback);
    }
    syncRoster();
    setTelemetry(computeGravityTelemetry(bodiesRef.current, fallback));
  };

  const handleBodyLaunched = useCallback(
    (newId: string) => {
      setTrackedId(newId);
      syncRoster();
      setTelemetry(computeGravityTelemetry(bodiesRef.current, newId));
    },
    [syncRoster]
  );

  const handleTelemetryUpdate = useCallback((nextTel: GravityTelemetry) => {
    setTelemetry(nextTel);
  }, []);

  const handleStatusBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
  }, []);

  const hasAnyStar = bodyRoster.some((item) => {
    const b = bodiesRef.current.find((x) => x.id === item.id);
    return b?.kind === 'star';
  });

  const isWebGLActive = activeSubMode !== 'orbit' || viewMode === '3d';

  return (
    <section
      className={`rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4 ${
        isWebGLActive ? 'bg-slate-950/84' : 'bg-slate-950/60 backdrop-blur-md'
      }`}
    >
      {/* Header + 3 Interactive Sub-Modes Switcher + 2D/3D Toggle (in Orbit mode) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
            Gravity &amp; Spacetime Lab
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {activeSubMode === 'warp'
              ? 'Simulator 3D Gelembung Warp Alcubierre, Natário, Physical Warp Sub-Luminal & Gelombang Gravitasi Runtuhnya Gelembung (Clough 2024).'
              : activeSubMode === 'cosmology'
                ? 'Penjelajah 3D 6 Model Geometri Alam Semesta: Datar ΛCDM, Bola Tertutup, Pelana Hiperbolik, 3-Torus, Holografik AdS/CFT & Multiverse.'
                : viewMode === '2d'
                  ? 'Sandbox N-Body 2D diperluas (±22) dengan batas pantul elastis, akresi lubang hitam, tumbukan berenergi & evolusi supernova.'
                  : 'Visualisasi 3D jaring ruang-waktu (±22) bertekstur planet realistis, pulsar jet, piringan akresi bertumbuh & gelombang kejut 3D.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 3-Mode Top Switcher */}
          <div className="inline-flex flex-wrap rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold gap-1">
            <button
              type="button"
              onClick={() => handleSubModeChange('orbit')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                activeSubMode === 'orbit'
                  ? 'bg-[#F59E0B] text-slate-950 font-bold shadow-[0_4px_14px_rgba(245,158,11,0.35)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Orbit className="w-3.5 h-3.5" />
              <span>Orbit &amp; Black Hole</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubModeChange('warp')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                activeSubMode === 'warp'
                  ? 'bg-[#38BDF8] text-slate-950 font-bold shadow-[0_4px_14px_rgba(56,189,248,0.38)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>3D Space Warp Drive</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubModeChange('cosmology')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                activeSubMode === 'cosmology'
                  ? 'bg-[#A78BFA] text-slate-950 font-bold shadow-[0_4px_14px_rgba(167,139,250,0.38)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>3D Model Alam Semesta</span>
            </button>
          </div>

          {activeSubMode === 'orbit' && (
            <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onViewModeChange('2d')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  viewMode === '2d'
                    ? 'bg-[#2563EB] text-white shadow-[0_4px_14px_rgba(37,99,235,0.45)]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Orbit className="w-3.5 h-3.5" />
                <span>2D</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('3d')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  viewMode === '3d'
                    ? 'bg-[#F59E0B] text-slate-950 font-bold shadow-[0_4px_14px_rgba(245,158,11,0.4)]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sub-Mode 2: 3D Space Warp Drive Simulator */}
      {activeSubMode === 'warp' && (
        <SpaceWarpDrive3D
          params={activeWarpParams}
          onParamsChange={handleWarpParamsChange}
        />
      )}

      {/* Sub-Mode 3: 3D Model Alam Semesta (Cosmology) */}
      {activeSubMode === 'cosmology' && <CosmologyUniverse3D />}

      {/* Sub-Mode 1: Orbit & Black Hole Sandbox */}
      {activeSubMode === 'orbit' && (
        <>

      {/* Presets & Simulation Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {GRAVITY_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadPreset(preset.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F59E0B]/22 border-[#F59E0B]/70 text-[#FEF3C7]'
                    : 'bg-slate-900/70 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer whitespace-nowrap ${
              isPlaying
                ? 'bg-[#2563EB]/25 border-[#38BDF8]/60 text-white'
                : 'bg-[#10B981]/25 border-[#34D399]/60 text-[#D1FAE5]'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Jeda' : 'Lanjut'}</span>
          </button>

          <button
            type="button"
            onClick={() => setBoundaryMode((m) => (m === 'bounce' ? 'open' : 'bounce'))}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer whitespace-nowrap ${
              boundaryMode === 'bounce'
                ? 'bg-[#06B6D4]/22 border-[#22D3EE]/65 text-[#CFFAFE]'
                : 'bg-slate-900/70 border-white/12 text-[#94A3B8] hover:text-white'
            }`}
            title="Pantul Elastis menjaga benda tetap di dalam arena; Lepas membiarkan benda keluar arena"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Batas: {boundaryMode === 'bounce' ? 'Pantul' : 'Lepas'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTrails((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer whitespace-nowrap ${
              showTrails
                ? 'bg-[#38BDF8]/20 border-[#38BDF8]/55 text-[#E0F2FE]'
                : 'bg-slate-900/70 border-white/10 text-[#94A3B8]'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span>Jejak</span>
          </button>

          {viewMode === '2d' && (
            <button
              type="button"
              onClick={() => setShowVectors((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer whitespace-nowrap ${
                showVectors
                  ? 'bg-[#38BDF8]/20 border-[#38BDF8]/55 text-[#E0F2FE]'
                  : 'bg-slate-900/70 border-white/10 text-[#94A3B8]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Vektor</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => loadPreset(activePreset)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-white/10 text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Sandbox Spawner Palette + Supernova Trigger Bar */}
      <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#94A3B8] mr-1 inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Palet Peluncuran:</span>
            </span>
            {SANDBOX_SPAWNERS.map((sp) => {
              const active = spawnKind === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => handleSelectSpawner(sp.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#38BDF8]/22 border-[#38BDF8]/70 text-white'
                      : 'bg-slate-950/65 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                  }`}
                >
                  {sp.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleTriggerSupernova}
              disabled={!hasAnyStar}
              className={`px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer whitespace-nowrap transition-colors ${
                hasAnyStar
                  ? 'bg-gradient-to-r from-[#F97316]/30 to-[#EF4444]/30 border-[#FB923C]/70 text-[#FFEDD5] hover:from-[#F97316]/45 hover:to-[#EF4444]/45'
                  : 'bg-slate-900/60 border-white/10 text-[#64748B] cursor-not-allowed'
              }`}
              title="< 8 M☉ → Katai Putih · 8–20 M☉ → Bintang Neutron (Pulsar) · > 20 M☉ → Lubang Hitam"
            >
              <Flame className="w-3.5 h-3.5 text-[#FB923C]" />
              <span>Picu Supernova</span>
            </button>

            <button
              type="button"
              onClick={handleClearSatellites}
              className="px-2.5 py-1 rounded-lg bg-slate-950/75 hover:bg-slate-800 border border-white/10 text-[11px] font-medium text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3 text-amber-400" />
              <span>Hapus Satelit</span>
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              className="px-2.5 py-1 rounded-lg bg-slate-950/75 hover:bg-rose-950/60 border border-rose-500/30 text-[11px] font-medium text-rose-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3 text-rose-400" />
              <span>Hapus Semua</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/8 text-xs">
          <div className="flex items-center gap-3 flex-1 min-w-[220px]">
            <span className="text-[11px] text-[#94A3B8] whitespace-nowrap">
              Massa {activeSpawnerSpec.label}:
            </span>
            <input
              type="range"
              min={activeSpawnerSpec.minMass}
              max={activeSpawnerSpec.maxMass}
              step={activeSpawnerSpec.step}
              value={spawnMass}
              onChange={(e) => setSpawnMass(Number(e.target.value))}
              className="flex-1 accent-[#38BDF8] cursor-pointer"
            />
            <span className="font-mono tabular-nums font-bold text-[#38BDF8] w-20 text-right">
              {spawnMass >= 1 ? `${spawnMass.toFixed(1)} M☉` : `${(spawnMass * 1000).toFixed(1)} m⊕`}
            </span>
          </div>

          {statusBanner && (
            <div className="px-2.5 py-1 rounded-lg bg-[#F97316]/18 border border-[#FB923C]/45 text-[11px] font-medium text-[#FFEDD5]">
              {statusBanner}
            </div>
          )}
        </div>
      </div>

      {/* Live 6-Metric Orbital Mechanics Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Kecepatan Orbit (v)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#38BDF8]">
            {telemetry.orbitalSpeedKms.toFixed(1)} km/s
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Escape Velocity (v_esc)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#FDE68A]">
            {telemetry.escapeVelocityKms.toFixed(1)} km/s
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Eksentrisitas (e)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#34D399]">
            {telemetry.eccentricity.toFixed(3)} ·{' '}
            <span className="text-xs font-sans font-semibold text-[#CBD5E1]">
              {telemetry.orbitClass}
            </span>
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Energi Kinetik (Ek)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#7DD3FC]">
            +{telemetry.kineticEnergyMjKg.toFixed(0)} MJ/kg
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Energi Potensial (Ep)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#FB7185]">
            {telemetry.potentialEnergyMjKg.toFixed(0)} MJ/kg
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Jarak / Fokus ({telemetry.trackedName})</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#F4F1EA]">
            {telemetry.distanceAu.toFixed(2)} AU
          </div>
        </div>
      </div>

      {/* Main Viewport Stage: 2D Orbital Mechanics OR 3D Deformed Spacetime Grid */}
      {viewMode === '2d' ? (
        <GravityLab2D
          bodiesRef={bodiesRef}
          fxEventsRef={fxEventsRef}
          trackedId={trackedId}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          showTrails={showTrails}
          showVectors={showVectors}
          boundaryMode={boundaryMode}
          spawnConfig={spawnConfig}
          launchCounterRef={launchCounterRef}
          onSelectTracked={setTrackedId}
          onTelemetryUpdate={handleTelemetryUpdate}
          onBodyLaunched={handleBodyLaunched}
          onRosterSync={syncRoster}
          onStatusBanner={handleStatusBanner}
        />
      ) : (
        <GravityLab3D
          bodiesRef={bodiesRef}
          fxEventsRef={fxEventsRef}
          trackedId={trackedId}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          showTrails={showTrails}
          boundaryMode={boundaryMode}
          spawnConfig={spawnConfig}
          launchCounterRef={launchCounterRef}
          onSelectTracked={setTrackedId}
          onTelemetryUpdate={handleTelemetryUpdate}
          onBodyLaunched={handleBodyLaunched}
          onRosterSync={syncRoster}
          onStatusBanner={handleStatusBanner}
        />
      )}

      {/* Bottom Parameter Controls: Star Mass (0.2–25 M☉) | Sim Speed | Tracked Celestial Body Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">
              Massa Bintang / Lubang Hitam Pusat
            </span>
            <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
              {centralMass.toFixed(1)} M☉
            </span>
          </div>
          <input
            type="range"
            min={0.2}
            max={25.0}
            step={0.2}
            value={centralMass}
            onChange={(e) => handleCentralMassChange(Number(e.target.value))}
            className="w-full accent-[#F59E0B] cursor-pointer"
          />
          <div className="flex justify-between text-[10.5px] font-mono text-[#94A3B8]">
            <span>&lt;8 M☉ Katai Putih</span>
            <span>8–20 M☉ Pulsar</span>
            <span>&gt;20 M☉ BH</span>
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">Kecepatan Simulasi</span>
            <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
              {simSpeed.toFixed(1)}×
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={3.0}
            step={0.1}
            value={simSpeed}
            onChange={(e) => setSimSpeed(Number(e.target.value))}
            className="w-full accent-[#38BDF8] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-[#94A3B8]">
            <span>0.1× (Presisi)</span>
            <span>1.0× (Real-Time)</span>
            <span>3.0× (Cepat)</span>
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">Objek Telemetri Aktif</span>
            <span className="font-mono tabular-nums text-[11px] text-[#94A3B8]">
              Rp {telemetry.perihelionAu.toFixed(2)} · Ra {telemetry.aphelionAu.toFixed(2)} AU
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
            {bodyRoster.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTrackedId(item.id)}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                  trackedId === item.id
                    ? 'bg-[#38BDF8]/22 border-[#38BDF8]/70 text-white'
                    : 'bg-slate-950/65 border-white/10 text-[#CBD5E1] hover:text-white'
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
      </div>
        </>
      )}
    </section>
  );
};
