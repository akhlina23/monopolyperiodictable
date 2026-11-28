import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Box,
  Compass,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Route,
  Trash2,
} from 'lucide-react';
import {
  CelestialBody,
  GRAVITY_PRESETS,
  GravityPresetId,
  GravityTelemetry,
  computeAccelerations,
  computeGravityTelemetry,
  createGravityPreset,
} from './gravityPhysics';
import { GravityLab2D } from './GravityLab2D';
import { GravityLab3D } from './GravityLab3D';

export interface GravityLabViewProps {
  viewMode: '2d' | '3d';
  onViewModeChange: (mode: '2d' | '3d') => void;
}

export const GravityLabView: React.FC<GravityLabViewProps> = ({
  viewMode,
  onViewModeChange,
}) => {
  const initialPreset = useMemo(() => createGravityPreset('solar_system'), []);

  const bodiesRef = useRef<CelestialBody[]>(initialPreset.bodies);
  const launchCounterRef = useRef<number>(0);

  const [activePreset, setActivePreset] = useState<GravityPresetId>('solar_system');
  const [centralMass, setCentralMass] = useState<number>(initialPreset.centralMass);
  const [simSpeed, setSimSpeed] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [trackedId, setTrackedId] = useState<string | null>(initialPreset.trackedId);
  const [bodyRoster, setBodyRoster] = useState<Array<{ id: string; name: string; colorHex: string }>>(
    () =>
      initialPreset.bodies
        .filter((b) => b.kind !== 'black_hole')
        .map((b) => ({ id: b.id, name: b.name, colorHex: b.colorHex }))
  );
  const [telemetry, setTelemetry] = useState<GravityTelemetry>(() =>
    computeGravityTelemetry(initialPreset.bodies, initialPreset.trackedId)
  );

  const syncRoster = useCallback(() => {
    setBodyRoster(
      bodiesRef.current
        .filter((b) => b.kind !== 'black_hole')
        .map((b) => ({ id: b.id, name: b.name, colorHex: b.colorHex }))
    );
  }, []);

  const loadPreset = (presetId: GravityPresetId) => {
    const next = createGravityPreset(presetId);
    bodiesRef.current = next.bodies;
    launchCounterRef.current = 0;
    setActivePreset(presetId);
    setCentralMass(next.centralMass);
    setTrackedId(next.trackedId);
    setIsPlaying(true);
    setTelemetry(computeGravityTelemetry(next.bodies, next.trackedId));
    syncRoster();
  };

  const handleCentralMassChange = (newMass: number) => {
    setCentralMass(newMass);
    const bodies = bodiesRef.current;
    const primary =
      bodies.find((b) => b.isPrimaryCentral) ??
      bodies.find((b) => b.kind === 'star' || b.kind === 'black_hole');
    if (primary) {
      primary.mass = newMass;
      // Gently adjust visual radius to reflect stellar/black hole mass
      primary.radius =
        primary.kind === 'black_hole'
          ? 0.65 + Math.pow(newMass, 0.25) * 0.24
          : 0.62 + Math.pow(newMass, 0.24) * 0.22;
      computeAccelerations(bodies);
    }
    setTelemetry(computeGravityTelemetry(bodies, trackedId));
  };

  const handleClearSatellites = () => {
    bodiesRef.current = bodiesRef.current.filter((b) => b.kind !== 'satellite');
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
            Gravity &amp; Spacetime Lab
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {viewMode === '2d'
              ? 'Sandbox mekanika orbital N-Body 2D: klik-seret untuk meluncurkan satelit, amati vektor kecepatan, gravitasi & apsis.'
              : 'Visualisasi 3D kelengkungan jaring ruang-waktu real-time di bawah bintang & lubang hitam beserta piringan akresi.'}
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
            <Orbit className="w-3.5 h-3.5" />
            <span>2D Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('3d')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === '3d'
                ? 'bg-[#F59E0B] text-slate-950 font-bold shadow-[0_4px_14px_rgba(245,158,11,0.4)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D Mode</span>
          </button>
        </div>
      </div>

      {/* Presets & Action Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {GRAVITY_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadPreset(preset.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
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
            onClick={() => setShowTrails((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer whitespace-nowrap ${
              showTrails
                ? 'bg-[#38BDF8]/20 border-[#38BDF8]/55 text-[#E0F2FE]'
                : 'bg-slate-900/70 border-white/10 text-[#94A3B8]'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span>Jejak Orbit</span>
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
              <span>Vektor v / a</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleClearSatellites}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-white/10 text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>Hapus Satelit</span>
          </button>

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
          trackedId={trackedId}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          showTrails={showTrails}
          showVectors={showVectors}
          launchCounterRef={launchCounterRef}
          onSelectTracked={setTrackedId}
          onTelemetryUpdate={handleTelemetryUpdate}
          onBodyLaunched={handleBodyLaunched}
        />
      ) : (
        <GravityLab3D
          bodiesRef={bodiesRef}
          trackedId={trackedId}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          showTrails={showTrails}
          launchCounterRef={launchCounterRef}
          onSelectTracked={setTrackedId}
          onTelemetryUpdate={handleTelemetryUpdate}
          onBodyLaunched={handleBodyLaunched}
        />
      )}

      {/* Bottom Parameter Controls: Star Mass | Sim Speed | Tracked Celestial Body Selector */}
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
            max={10.0}
            step={0.1}
            value={centralMass}
            onChange={(e) => handleCentralMassChange(Number(e.target.value))}
            className="w-full accent-[#F59E0B] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-[#94A3B8]">
            <span>0.2 M☉ (Katai Merah)</span>
            <span>1.0 M☉</span>
            <span>10.0 M☉ (Raksasa / BH)</span>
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
          <div className="flex flex-wrap gap-1.5">
            {bodyRoster.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTrackedId(item.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors whitespace-nowrap ${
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
    </section>
  );
};
