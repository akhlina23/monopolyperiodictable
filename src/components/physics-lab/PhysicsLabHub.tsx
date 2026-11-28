import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Box,
  Eye,
  Magnet,
  Orbit,
  Sparkles,
  Waves,
  Wind,
} from 'lucide-react';
import { PhysicsModuleId } from '../../types/hub';
import { Point2D } from './windTunnel2DSolver';
import { WindTunnel2D } from './WindTunnel2D';
import { WindTunnel3D } from './WindTunnel3D';
import { OpticsLabView } from './OpticsLabView';
import { GravityLabView } from './GravityLabView';

export interface PhysicsLabHubProps {
  initialModuleId?: PhysicsModuleId;
  initialWindTunnelMode?: '2d' | '3d';
  launchNonce?: number;
  onHeavy3DChange?: (isHeavy3D: boolean) => void;
}

interface UpcomingPhysicsSpec {
  id: Exclude<PhysicsModuleId, 'wind-tunnel' | 'optics' | 'gravity'>;
  title: string;
  shortTitle: string;
  tagline: string;
  equation: string;
  equationLabel: string;
  accentHex: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  plannedControls: string[];
  plannedTelemetry: string[];
  conceptSummary: string;
}

const UPCOMING_PHYSICS_MODULES: UpcomingPhysicsSpec[] = [
  {
    id: 'waves',
    title: 'Wave Tank & Doppler',
    shortTitle: 'Wave & Doppler',
    tagline: 'Tangki riak 2D untuk interferensi celah ganda Young, difraksi & gelombang kejut Mach.',
    equation: 'f′ = f · (v ± v_o) / (v ∓ v_s)   ·   d sin θ = mλ',
    equationLabel: 'Efek Doppler & Interferensi Celah Ganda',
    accentHex: '#2DD4BF',
    icon: Waves,
    plannedControls: [
      'Frekuensi Sumber (Hz) & Kecepatan Sumber (Mach 0 – 1.8)',
      'Mode Sumber Tunggal, Ganda & Celah Difraksi',
      'Peredaman Medium & Dinding Pantul',
      'Mikrofon Probe Gelombang (Osiloskop Live)',
    ],
    plannedTelemetry: [
      'Frekuensi Terdengar (f′) & Pergeseran Doppler (Δf)',
      'Angka Mach (M) & Sudut Kerucut Mach',
      'Pola Intensitas Konstruktif vs Destruktif',
    ],
    conceptSummary:
      'Simulasi persamaan gelombang 2D secara langsung untuk melihat lingkaran interferensi, bayangan difraksi, hingga terbentuknya ledakan sonik saat sumber melampaui kecepatan suara.',
  },
  {
    id: 'electromagnetism',
    title: 'Electromagnetism & Lorentz',
    shortTitle: 'EM & Lorentz',
    tagline: 'Lintasan partikel bermuatan dalam medan B/E, solenoida & induksi Faraday.',
    equation: 'F = q(E + v × B)   ·   ε = −N (dΦ_B / dt)',
    equationLabel: 'Gaya Lorentz & Hukum Induksi Faraday',
    accentHex: '#A855F7',
    icon: Magnet,
    plannedControls: [
      'Kuat Medan Magnet B (Tesla) & Medan Listrik E (V/m)',
      'Jenis Partikel (Elektron, Proton, Partikel Alfa)',
      'Kecepatan Awal & Sudut Tembak Partikel',
      'Mode Spektrometer Massa & Siklotron',
    ],
    plannedTelemetry: [
      'Radius Larmor / Siklotron (r = mv / qB)',
      'Besar Gaya Lorentz (N) & Arah Kaidah Tangan Kanan',
      'GGL Induksi Faraday (Volt) & Fluks Magnetik (Wb)',
    ],
    conceptSummary:
      'Memvisualisasikan pembelokan partikel bermuatan berbentuk heliks dalam ruang medan magnet 3D serta demonstrasi kaidah tangan kanan dan induksi arus listrik.',
  },
];

export const PhysicsLabHub: React.FC<PhysicsLabHubProps> = ({
  initialModuleId = 'wind-tunnel',
  initialWindTunnelMode = '2d',
  launchNonce = 0,
  onHeavy3DChange,
}) => {
  const [activeModule, setActiveModule] = useState<PhysicsModuleId>(initialModuleId);
  const [windTunnelMode, setWindTunnelMode] = useState<'2d' | '3d'>(initialWindTunnelMode);
  const [opticsMode, setOpticsMode] = useState<'2d' | '3d'>('2d');
  const [gravityMode, setGravityMode] = useState<'2d' | '3d'>('3d');

  // Shared Wind Tunnel environment state bridging 2D CFD grid and 3D WebGL chamber
  const [windSpeedMs, setWindSpeedMs] = useState<number>(45);
  const [ambientTempC, setAmbientTempC] = useState<number>(20);
  const [rideHeightMm, setRideHeightMm] = useState<number>(30);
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
      setActiveModule(initialModuleId);
      setWindTunnelMode(initialWindTunnelMode);
    }
  }, [initialModuleId, initialWindTunnelMode, launchNonce]);

  // Notify GPU guard whenever any Physics Lab 3D WebGL viewport is active
  useEffect(() => {
    const isAny3DActive =
      (activeModule === 'wind-tunnel' && windTunnelMode === '3d') ||
      (activeModule === 'optics' && opticsMode === '3d') ||
      (activeModule === 'gravity' && gravityMode === '3d');
    onHeavy3DChange?.(isAny3DActive);
    return () => onHeavy3DChange?.(false);
  }, [activeModule, windTunnelMode, opticsMode, gravityMode, onHeavy3DChange]);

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

  const selectedUpcoming = UPCOMING_PHYSICS_MODULES.find((m) => m.id === activeModule) ?? null;

  return (
    <div className="max-w-[1480px] mx-auto w-full px-3 sm:px-5 pt-2 pb-8 space-y-4">
      {/* Top Translucent Glass Physics Lab Header + Module Selector Strip */}
      <section className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[#7DD3FC]">
              <span>Physics Lab</span>
              <span aria-hidden="true">·</span>
              <span>Simulasi Interaktif 2D &amp; 3D WebGL</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F4F1EA]">
              Laboratorium Fisika Komputasi
            </h1>
          </div>

          <div className="text-xs text-[#CBD5E1] font-mono tabular-nums flex items-center gap-2">
            <span className="text-[#32C48D] font-semibold">3 Modul Aktif</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#94A3B8]">2 Modul Berikutnya</span>
          </div>
        </div>

        {/* Module Navigation Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {/* Active Module 1: Aerodynamics & Wind Tunnel */}
          <button
            type="button"
            onClick={() => setActiveModule('wind-tunnel')}
            className={`text-left p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
              activeModule === 'wind-tunnel'
                ? 'bg-[#2563EB]/24 border-[#38BDF8]/70 shadow-[0_8px_24px_rgba(37,99,235,0.28)]'
                : 'bg-slate-900/55 border-white/10 hover:border-[#38BDF8]/40 hover:bg-slate-900/75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <Wind className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span className="text-[10px] font-mono font-bold text-[#32C48D]">Aktif · 2D/3D</span>
            </div>
            <div className="mt-2 font-display text-sm font-bold text-[#F4F1EA] leading-snug">
              Aerodynamics &amp; Wind Tunnel
            </div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
              2D CFD Fluid Grid · 3D WebGL Live
            </div>
          </button>

          {/* Active Module 2: Optics & Laser Bench */}
          <button
            type="button"
            onClick={() => setActiveModule('optics')}
            className={`text-left p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
              activeModule === 'optics'
                ? 'bg-[#0284C7]/24 border-[#38BDF8]/75 shadow-[0_8px_24px_rgba(56,189,248,0.28)]'
                : 'bg-slate-900/55 border-white/10 hover:border-[#38BDF8]/40 hover:bg-slate-900/75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <Eye className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span className="text-[10px] font-mono font-bold text-[#32C48D]">Aktif · 2D/3D</span>
            </div>
            <div className="mt-2 font-display text-sm font-bold text-[#F4F1EA] leading-snug">
              Optics &amp; Laser Bench
            </div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
              Dispersi Prisma · Lensa · TIR 3D
            </div>
          </button>

          {/* Active Module 3: Gravity & Spacetime Lab */}
          <button
            type="button"
            onClick={() => setActiveModule('gravity')}
            className={`text-left p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
              activeModule === 'gravity'
                ? 'bg-[#D97706]/24 border-[#F59E0B]/75 shadow-[0_8px_24px_rgba(245,158,11,0.28)]'
                : 'bg-slate-900/55 border-white/10 hover:border-[#F59E0B]/45 hover:bg-slate-900/75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <Orbit className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span className="text-[10px] font-mono font-bold text-[#32C48D]">Aktif · 2D/3D</span>
            </div>
            <div className="mt-2 font-display text-sm font-bold text-[#F4F1EA] leading-snug">
              Gravity &amp; Spacetime Lab
            </div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
              Orbit N-Body · Grid Ruang-Waktu 3D
            </div>
          </button>

          {/* 2 Remaining Upcoming Module Tabs */}
          {UPCOMING_PHYSICS_MODULES.map((mod) => {
            const Icon = mod.icon;
            const isSelected = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveModule(mod.id)}
                className={`text-left p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
                  isSelected
                    ? 'bg-slate-900/90 border-white/35 shadow-[0_8px_24px_rgba(2,6,23,0.45)]'
                    : 'bg-slate-900/45 border-white/10 hover:border-white/25 hover:bg-slate-900/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className="w-4 h-4 shrink-0" style={{ color: mod.accentHex }} />
                  <span className="text-[10px] font-mono text-[#94A3B8]">Segera Hadir</span>
                </div>
                <div className="mt-2 font-display text-sm font-bold text-[#F4F1EA] leading-snug">
                  {mod.title}
                </div>
                <div className="mt-0.5 text-[11px] text-[#94A3B8] truncate">{mod.shortTitle}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ACTIVE MODULE STAGE: Flagship 2D & 3D CFD Aerodynamics & Wind Tunnel */}
      {activeModule === 'wind-tunnel' && (
        <section
          className={`rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4 ${
            windTunnelMode === '3d'
              ? 'bg-slate-950/78'
              : 'bg-slate-950/60 backdrop-blur-md'
          }`}
        >
          {/* Sub-header & Crisp 2D Mode / 3D Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
                Aerodynamics &amp; Wind Tunnel CFD Lab
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {windTunnelMode === '2d'
                  ? 'Solver fluida Eulerian 2D real-time: pilih preset kendaraan, gambar bentuk bebas, atau unggah gambar PNG/JPG/SVG.'
                  : 'Terowongan angin 3D WebGL interaktif: pita streamline kecepatan pelangi, vorteks belakang, extrude 2D, dan unggah model .GLB/.OBJ/.STL.'}
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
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
            />
          )}
        </section>
      )}

      {/* ACTIVE MODULE STAGE: 2D & 3D Optics & Laser Bench */}
      {activeModule === 'optics' && (
        <OpticsLabView viewMode={opticsMode} onViewModeChange={setOpticsMode} />
      )}

      {/* ACTIVE MODULE STAGE: 2D & 3D Gravity & Spacetime Lab */}
      {activeModule === 'gravity' && (
        <GravityLabView viewMode={gravityMode} onViewModeChange={setGravityMode} />
      )}

      {/* UPCOMING PHYSICS MODULE SPECIFICATION VIEW */}
      {selectedUpcoming && (
        <section className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/10">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-mono" style={{ color: selectedUpcoming.accentHex }}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Modul Fisika Siap Dikembangkan</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F4F1EA]">
                {selectedUpcoming.title}
              </h2>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">{selectedUpcoming.tagline}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveModule('wind-tunnel');
                setWindTunnelMode('2d');
              }}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <span>Buka Wind Tunnel 2D</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-2">
              <div className="text-[11px] font-mono text-[#94A3B8]">{selectedUpcoming.equationLabel}</div>
              <div
                className="font-mono text-sm sm:text-base font-bold py-2 px-3 rounded-lg bg-slate-950/80 border border-white/8"
                style={{ color: selectedUpcoming.accentHex }}
              >
                {selectedUpcoming.equation}
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed pt-1">
                {selectedUpcoming.conceptSummary}
              </p>
            </div>

            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-2.5">
              <h3 className="text-xs font-display font-bold text-[#F4F1EA]">
                Kontrol Interaktif Terencana
              </h3>
              <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                {selectedUpcoming.plannedControls.map((ctrl) => (
                  <li key={ctrl} className="flex items-start gap-2">
                    <span className="text-[#38BDF8] font-mono">·</span>
                    <span>{ctrl}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-2.5">
              <h3 className="text-xs font-display font-bold text-[#F4F1EA]">
                Telemetri &amp; Pengukuran
              </h3>
              <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                {selectedUpcoming.plannedTelemetry.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="text-[#F59E0B] font-mono">·</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
