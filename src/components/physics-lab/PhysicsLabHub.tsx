import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Box,
  Crosshair,
  Eye,
  Flame,
  FlaskConical,
  Magnet,
  Orbit,
  Waves,
  Wind,
} from 'lucide-react';
import {
  PhysicsChapterLaunchId,
  PhysicsModuleId,
  PhysicsSectionMode,
} from '../../types/hub';
import { Point2D } from './windTunnel2DSolver';
import { WindTunnel2D } from './WindTunnel2D';
import { WindTunnel3D } from './WindTunnel3D';
import {
  LiveAeroTelemetry,
  WindTunnelAnalyticsDeck,
} from './WindTunnelAnalyticsDeck';
import {
  CARBON_FIBER_UI_STYLE,
  WindTunnelMaterialId,
} from './windTunnelMaterials';
import { OpticsLabView, OpticsViewMode } from './OpticsLabView';
import { GravityLabView } from './GravityLabView';
import { WaveTankLabView } from './WaveTankLabView';
import { ElectromagnetismLabView } from './ElectromagnetismLabView';
import { MechanicsLabView } from './MechanicsLabView';
import { ThermodynamicsLabView } from './ThermodynamicsLabView';
import {
  EarthquakeLabView,
  EarthquakeTheorySyncPayload,
} from './EarthquakeLabView';
import { PhysicsTheoryPanel } from './PhysicsTheoryPanel';
import { PhysicsMaterialModule } from './material/PhysicsMaterialModule';
import {
  DEFAULT_WARP_PARAMS,
  GravityLabSubMode,
  WarpSimParams,
} from './warpCosmologyPhysics';

export interface PhysicsLabHubProps {
  initialModuleId?: PhysicsModuleId;
  initialWindTunnelMode?: '2d' | '3d';
  initialSection?: PhysicsSectionMode;
  initialChapter?: PhysicsChapterLaunchId;
  launchNonce?: number;
  onHeavy3DChange?: (isHeavy3D: boolean) => void;
}

interface ActivePhysicsModuleMeta {
  id: PhysicsModuleId;
  title: string;
  subtitle: string;
  accentHex: string;
  activeCardClass: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

const ACTIVE_PHYSICS_MODULES: ActivePhysicsModuleMeta[] = [
  {
    id: 'wind-tunnel',
    title: 'Aerodynamics & Wind Tunnel',
    subtitle: '2D CFD Fluid · 3D WebGL',
    accentHex: '#38BDF8',
    activeCardClass:
      'bg-[#2563EB]/24 border-[#38BDF8]/70 shadow-[0_8px_24px_rgba(37,99,235,0.28)]',
    icon: Wind,
  },
  {
    id: 'optics',
    title: 'Optics & Laser Bench',
    subtitle: 'Prisma · Lensa · Laser Maze',
    accentHex: '#38BDF8',
    activeCardClass:
      'bg-[#0284C7]/24 border-[#38BDF8]/75 shadow-[0_8px_24px_rgba(56,189,248,0.28)]',
    icon: Eye,
  },
  {
    id: 'gravity',
    title: 'Gravity & Spacetime',
    subtitle: 'Orbit N-Body · Ruang-Waktu',
    accentHex: '#F59E0B',
    activeCardClass:
      'bg-[#D97706]/24 border-[#F59E0B]/75 shadow-[0_8px_24px_rgba(245,158,11,0.28)]',
    icon: Orbit,
  },
  {
    id: 'waves',
    title: 'Wave & Ocean Hydrodynamics',
    subtitle: 'Rogue Wave · Tsunami · Doppler',
    accentHex: '#2DD4BF',
    activeCardClass:
      'bg-[#0D9488]/24 border-[#2DD4BF]/75 shadow-[0_8px_24px_rgba(45,212,191,0.28)]',
    icon: Waves,
  },
  {
    id: 'electromagnetism',
    title: 'EM & Lorentz Force',
    subtitle: 'Siklotron · Solenoida · Faraday',
    accentHex: '#A855F7',
    activeCardClass:
      'bg-[#7E22CE]/24 border-[#A855F7]/75 shadow-[0_8px_24px_rgba(168,85,247,0.28)]',
    icon: Magnet,
  },
  {
    id: 'mechanics',
    title: 'Mechanics & Chaos',
    subtitle: 'Balistik Planet · Double Pendulum',
    accentHex: '#EC4899',
    activeCardClass:
      'bg-[#BE185D]/24 border-[#F472B6]/75 shadow-[0_8px_24px_rgba(236,72,153,0.28)]',
    icon: Crosshair,
  },
  {
    id: 'thermodynamics',
    title: 'Thermodynamics & Gas',
    subtitle: 'PV=nRT · Piston 3D · Maxwell',
    accentHex: '#FB923C',
    activeCardClass:
      'bg-[#C2410C]/24 border-[#FB923C]/75 shadow-[0_8px_24px_rgba(251,146,60,0.28)]',
    icon: Flame,
  },
  {
    id: 'earthquake',
    title: 'Earthquake & Structural',
    subtitle: 'MDOF · Likuifaksi · TMD 3D',
    accentHex: '#F59E0B',
    activeCardClass:
      'bg-[#B45309]/26 border-[#F59E0B]/75 shadow-[0_8px_24px_rgba(245,158,11,0.28)]',
    icon: Activity,
  },
];

export const PhysicsLabHub: React.FC<PhysicsLabHubProps> = ({
  initialModuleId = 'wind-tunnel',
  initialWindTunnelMode = '2d',
  initialSection = 'simulasi',
  initialChapter = 'besaran',
  launchNonce = 0,
  onHeavy3DChange,
}) => {
  const [activeSection, setActiveSection] = useState<PhysicsSectionMode>(initialSection);
  const [activeModule, setActiveModule] = useState<PhysicsModuleId>(initialModuleId);
  const [windTunnelMode, setWindTunnelMode] = useState<'2d' | '3d'>(initialWindTunnelMode);
  const [opticsMode, setOpticsMode] = useState<OpticsViewMode>('2d');
  const [gravityMode, setGravityMode] = useState<'2d' | '3d'>('3d');
  const [gravitySubMode, setGravitySubMode] = useState<GravityLabSubMode>('orbit');
  const [warpParams, setWarpParams] = useState<WarpSimParams>(DEFAULT_WARP_PARAMS);
  const [wavesMode, setWavesMode] = useState<'2d' | '3d'>('3d');
  const [emMode, setEmMode] = useState<'2d' | '3d'>('2d');
  const [mechanicsMode, setMechanicsMode] = useState<'2d' | '3d'>('2d');
  const [thermoMode, setThermoMode] = useState<'2d' | '3d'>('2d');
  const [earthquakeMode, setEarthquakeMode] = useState<'2d' | '3d'>('3d');
  const [earthquakeSync, setEarthquakeSync] = useState<EarthquakeTheorySyncPayload>({
    earthquakeFreqHz: 1.05,
    buildingAFreqHz: 1.0,
    buildingBFreqHz: 0.41,
    soil: 'soft-soil',
    mw: 7.4,
  });

  const handleWarpParamsChange = useCallback((patch: Partial<WarpSimParams>) => {
    setWarpParams((prev) => ({ ...prev, ...patch }));
  }, []);

  // Shared Wind Tunnel environment state bridging 2D CFD grid, 3D WebGL chamber & live Analytics Deck
  const [windSpeedMs, setWindSpeedMs] = useState<number>(45);
  const [ambientTempC, setAmbientTempC] = useState<number>(20);
  const [rideHeightMm, setRideHeightMm] = useState<number>(30);
  const [materialId, setMaterialId] = useState<WindTunnelMaterialId>('carbon');
  const [altitudeM, setAltitudeM] = useState<number>(0);
  const [liveAeroTelemetry, setLiveAeroTelemetry] = useState<LiveAeroTelemetry>({
    windSpeedMs: 45,
    ambientTempC: 20,
    cd: 0.78,
    cl: -2.25,
    dragForceN: 1470,
    liftForceN: -4241,
    reynolds: 1.6e7,
    frontalAreaM2: 1.52,
    characteristicLengthM: 5.4,
    pitchDeg: 0,
    isGroundVehicle: true,
    groundEffectIntensity: 0.78,
    modelLabel: '2026 Red Bull RB22 (Formula 1)',
    mode: initialWindTunnelMode,
  });
  const [latest2DContour, setLatest2DContour] = useState<Point2D[]>([]);
  const [latest2DLabel, setLatest2DLabel] = useState<string>('Mobil F1');
  const [extrudeSignal, setExtrudeSignal] = useState<{
    contour: Point2D[];
    label: string;
    nonce: number;
  } | null>(null);

  // Sync deep-link launch intents into Physics Lab
  useEffect(() => {
    if (launchNonce > 0) {
      setActiveSection(initialSection);
      setActiveModule(initialModuleId);
      setWindTunnelMode(initialWindTunnelMode);
    }
  }, [initialModuleId, initialWindTunnelMode, initialSection, launchNonce]);

  // Notify GPU guard whenever any Physics Lab 3D WebGL viewport is active
  useEffect(() => {
    const isAny3DActive =
      activeSection === 'simulasi' &&
      ((activeModule === 'wind-tunnel' && windTunnelMode === '3d') ||
        (activeModule === 'optics' && opticsMode === '3d') ||
        (activeModule === 'gravity' && (gravityMode === '3d' || gravitySubMode !== 'orbit')) ||
        (activeModule === 'waves' && wavesMode === '3d') ||
        (activeModule === 'electromagnetism' && emMode === '3d') ||
        (activeModule === 'mechanics' && mechanicsMode === '3d') ||
        (activeModule === 'thermodynamics' && thermoMode === '3d') ||
        (activeModule === 'earthquake' && earthquakeMode === '3d'));
    onHeavy3DChange?.(isAny3DActive);
    return () => onHeavy3DChange?.(false);
  }, [
    activeSection,
    activeModule,
    windTunnelMode,
    opticsMode,
    gravityMode,
    gravitySubMode,
    wavesMode,
    emMode,
    mechanicsMode,
    thermoMode,
    earthquakeMode,
    onHeavy3DChange,
  ]);

  const handleContourSnapshotChange = useCallback((contour: Point2D[], label: string) => {
    setLatest2DContour(contour);
    setLatest2DLabel(label);
  }, []);

  const handleExtrudeTo3D = useCallback((contour: Point2D[], label: string) => {
    setLatest2DContour(contour);
    setLatest2DLabel(label);
    setExtrudeSignal((prev) => ({
      contour,
      label,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    setWindTunnelMode('3d');
  }, []);

  return (
    <div className="max-w-[1480px] mx-auto w-full px-3 sm:px-5 pt-2 pb-8 space-y-4">
      {/* Top Translucent Glass Physics Lab Header + Simulasi vs Materi Switch */}
      <section className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[#7DD3FC]">
              <span>Physics Lab</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeSection === 'simulasi'
                  ? 'Simulasi Interaktif 2D & 3D WebGL'
                  : 'Materi Fisika · 3 Bab Interaktif & Mini-Quiz'}
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F4F1EA]">
              Laboratorium Fisika Komputasi
            </h1>
          </div>

          {/* Top Header Switch: Simulasi Lab vs Materi Fisika */}
          <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/15 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveSection('simulasi')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
                activeSection === 'simulasi'
                  ? 'bg-[#2563EB] text-white shadow-[0_4px_16px_rgba(37,99,235,0.42)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5 shrink-0" />
              <span>Simulasi Lab</span>
              <span className="font-mono text-[10px] opacity-85">8</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('materi')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
                activeSection === 'materi'
                  ? 'bg-[#0284C7] text-white shadow-[0_4px_16px_rgba(2,132,199,0.42)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Materi Fisika</span>
              <span className="font-mono text-[10px] opacity-85">3 Bab</span>
            </button>
          </div>
        </div>

        {/* 8 Active Module Navigation Grid (only visible in Simulasi Lab mode) */}
        {activeSection === 'simulasi' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
            {ACTIVE_PHYSICS_MODULES.map((mod) => {
              const Icon = mod.icon;
              const isSelected = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModule(mod.id)}
                  className={`text-left p-2.5 rounded-xl border cursor-pointer transition-all duration-150 ${
                    isSelected
                      ? mod.activeCardClass
                      : 'bg-slate-900/55 border-white/10 hover:border-white/30 hover:bg-slate-900/75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <Icon className="w-4 h-4 shrink-0" style={{ color: mod.accentHex }} />
                    <span className="text-[10px] font-mono font-bold text-[#32C48D]">2D/3D</span>
                  </div>
                  <div className="mt-1.5 font-display text-xs font-bold text-[#F4F1EA] leading-snug">
                    {mod.title}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#94A3B8] truncate">{mod.subtitle}</div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {activeSection === 'materi' ? (
        <PhysicsMaterialModule
          initialChapter={initialChapter}
          chapterNonce={launchNonce}
        />
      ) : (
        <>

      {/* ACTIVE MODULE 1: Flagship 2D & 3D CFD Aerodynamics & Wind Tunnel */}
      {activeModule === 'wind-tunnel' && (
        <section
          className={`rounded-2xl border border-slate-500/30 p-4 sm:p-5 space-y-4 ${
            windTunnelMode === '3d'
              ? 'bg-[#070C18]/92'
              : 'bg-slate-950/75 backdrop-blur-md'
          }`}
        >
          {/* Carbon-Fiber Sub-header & Crisp 2D Mode / 3D Mode Toggle */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080E1C]/90 px-3.5 py-2.5"
            style={CARBON_FIBER_UI_STYLE}
          >
            <div>
              <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
                Aerodynamics &amp; Wind Tunnel CFD Lab
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {windTunnelMode === '2d'
                  ? 'Solver fluida Eulerian 2D real-time: pilih material permukaan, aliran kolong, sketsa bebas, atau unggah siluet PNG/JPG/SVG.'
                  : 'Terowongan angin 3D WebGL: 8 model GLB polos (Carbon/Steel/Aluminium/Clay), rotasi 360° X/Y/Z, aliran kolong, extrude 2D & unggah .GLB/.OBJ/.STL/.BLEND.'}
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/15 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setWindTunnelMode('2d')}
                className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  windTunnelMode === '2d'
                    ? 'bg-[#2563EB] text-white shadow-[0_4px_14px_rgba(37,99,235,0.45)]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Wind className="w-3.5 h-3.5" />
                <span>2D Mode</span>
              </button>
              <button
                type="button"
                onClick={() => setWindTunnelMode('3d')}
                className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  windTunnelMode === '3d'
                    ? 'bg-[#F59E0B] text-slate-950 font-bold shadow-[0_4px_14px_rgba(245,158,11,0.4)]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D Mode</span>
              </button>
            </div>
          </div>

          {windTunnelMode === '2d' ? (
            <WindTunnel2D
              windSpeedMs={windSpeedMs}
              onWindSpeedChange={setWindSpeedMs}
              ambientTempC={ambientTempC}
              onAmbientTempChange={setAmbientTempC}
              rideHeightMm={rideHeightMm}
              onRideHeightChange={setRideHeightMm}
              onExtrudeTo3D={handleExtrudeTo3D}
              onContourSnapshotChange={handleContourSnapshotChange}
              materialId={materialId}
              onMaterialChange={setMaterialId}
              onTelemetryChange={setLiveAeroTelemetry}
            />
          ) : (
            <WindTunnel3D
              windSpeedMs={windSpeedMs}
              onWindSpeedChange={setWindSpeedMs}
              ambientTempC={ambientTempC}
              onAmbientTempChange={setAmbientTempC}
              rideHeightMm={rideHeightMm}
              onRideHeightChange={setRideHeightMm}
              latest2DContour={latest2DContour}
              latest2DLabel={latest2DLabel}
              extrudeSignal={extrudeSignal}
              materialId={materialId}
              onMaterialChange={setMaterialId}
              onTelemetryChange={setLiveAeroTelemetry}
            />
          )}

          {/* Live Analytical Charts (Cp, Forces, Boundary Profile, Drag Polar, Cl-alpha) & ISA Lab Setup */}
          <WindTunnelAnalyticsDeck
            telemetry={liveAeroTelemetry}
            materialId={materialId}
            altitudeM={altitudeM}
            onAltitudeChange={setAltitudeM}
            onWindSpeedChange={setWindSpeedMs}
            onAmbientTempChange={setAmbientTempC}
          />
        </section>
      )}

      {/* ACTIVE MODULE 2: 2D & 3D Optics & Laser Bench */}
      {activeModule === 'optics' && (
        <OpticsLabView viewMode={opticsMode} onViewModeChange={setOpticsMode} />
      )}

      {/* ACTIVE MODULE 3: 2D & 3D Gravity & Spacetime Lab */}
      {activeModule === 'gravity' && (
        <GravityLabView
          viewMode={gravityMode}
          onViewModeChange={setGravityMode}
          subMode={gravitySubMode}
          onSubModeChange={setGravitySubMode}
          warpParams={warpParams}
          onWarpParamsChange={handleWarpParamsChange}
        />
      )}

      {/* ACTIVE MODULE 4: 2D & 3D Wave Tank & Doppler Lab */}
      {activeModule === 'waves' && (
        <WaveTankLabView viewMode={wavesMode} onViewModeChange={setWavesMode} />
      )}

      {/* ACTIVE MODULE 5: 2D & 3D Electromagnetism & Lorentz Force Lab */}
      {activeModule === 'electromagnetism' && (
        <ElectromagnetismLabView viewMode={emMode} onViewModeChange={setEmMode} />
      )}

      {/* ACTIVE MODULE 6: 2D & 3D Mechanics, Ballistics & Chaos Lab */}
      {activeModule === 'mechanics' && (
        <MechanicsLabView viewMode={mechanicsMode} onViewModeChange={setMechanicsMode} />
      )}

      {/* ACTIVE MODULE 7: 2D & 3D Thermodynamics & Ideal Gas Piston Lab */}
      {activeModule === 'thermodynamics' && (
        <ThermodynamicsLabView viewMode={thermoMode} onViewModeChange={setThermoMode} />
      )}

      {/* ACTIVE MODULE 8: 2D & 3D Earthquake & Structural Resilience Simulator */}
      {activeModule === 'earthquake' && (
        <EarthquakeLabView
          viewMode={earthquakeMode}
          onViewModeChange={setEarthquakeMode}
          onTheorySync={setEarthquakeSync}
        />
      )}

      {/* Rich Educational Reference Deck for Every Active Physics Lab Module */}
      <PhysicsTheoryPanel
        moduleId={activeModule}
        warpParams={warpParams}
        onWarpParamsChange={handleWarpParamsChange}
        earthquakeSync={earthquakeSync}
      />
        </>
      )}
    </div>
  );
};

