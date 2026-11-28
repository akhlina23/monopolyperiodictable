import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Box,
  Cpu,
  Droplets,
  Flame,
  Gauge,
  Layers,
  PlugZap,
  Power,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Thermometer,
  Waves,
  Zap,
} from 'lucide-react';
import {
  COOLANT_BOILING_POINT_C,
  ReactorPhysicsState,
  WIRE_TERMINALS_7,
  WireTerminalSpec,
  createShuffledRightTerminals,
  stepReactorPhysics,
} from './nuclearPhysics';
import { ServerSkillCheckModal } from './ServerSkillCheckModal';
import { GeneratorWireModal } from './GeneratorWireModal';
import { PowerPlant3D } from './PowerPlant3D';
import { soundManager } from '../../../utils/sound';

interface NuclearPowerPlantTabProps {
  onNestedModalOpenChange?: (isOpen: boolean) => void;
}

type PlantViewMode = '2d' | '3d';

const TOTAL_GEN_WIRES = WIRE_TERMINALS_7.length; // 7 pairs

const INITIAL_REACTOR_STATE: ReactorPhysicsState = {
  isRunning: false,
  coreTempC: 32,
  coolantTempC: 32,
  coolantLevel: 100,
  isBoiling: false,
  powerOutputMW: 0,
  coolantFlow: 70,
  controlRodDepth: 85,
  serverCrashed: false,
  generatorOffline: false,
  status: 'OFFLINE',
};

export const NuclearPowerPlantTab: React.FC<NuclearPowerPlantTabProps> = ({
  onNestedModalOpenChange,
}) => {
  const [plantViewMode, setPlantViewMode] = useState<PlantViewMode>('2d');
  const [reactor, setReactor] = useState<ReactorPhysicsState>(INITIAL_REACTOR_STATE);
  const [serverCrashTimerSec, setServerCrashTimerSec] = useState<number>(60);
  const [serverCooldownSec, setServerCooldownSec] = useState<number>(0);
  const [isSkillCheckOpen, setIsSkillCheckOpen] = useState<boolean>(false);
  const [isWireModalOpen, setIsWireModalOpen] = useState<boolean>(false);

  // Lifted 7-Wire Generator Repair Minigame State (persists across modal close/reopen!)
  const [shuffledRightTerminals, setShuffledRightTerminals] = useState<WireTerminalSpec[]>(() =>
    createShuffledRightTerminals()
  );
  const [connectedWires, setConnectedWires] = useState<number[]>([]);

  const [eventLog, setEventLog] = useState<string>(
    'Reaktor dalam kondisi OFFLINE. Klik "Nyalakan Reaktor" untuk memulai pembangkitan daya.'
  );

  const tickCountRef = useRef<number>(0);
  const secondsSinceLastEventRef = useRef<number>(0);
  const nextEventTargetSecRef = useRef<number>(22);
  const generatorFinishTimeoutRef = useRef<number | null>(null);

  const resetGeneratorWireState = () => {
    if (generatorFinishTimeoutRef.current !== null) {
      window.clearTimeout(generatorFinishTimeoutRef.current);
      generatorFinishTimeoutRef.current = null;
    }
    setConnectedWires([]);
    setShuffledRightTerminals(createShuffledRightTerminals());
  };

  useEffect(() => {
    onNestedModalOpenChange?.(isSkillCheckOpen || isWireModalOpen);
  }, [isSkillCheckOpen, isWireModalOpen, onNestedModalOpenChange]);

  useEffect(() => {
    return () => {
      if (generatorFinishTimeoutRef.current !== null) {
        window.clearTimeout(generatorFinishTimeoutRef.current);
      }
    };
  }, []);

  // Main PLTN Physics & Random Failure Tick (200ms smooth loop)
  useEffect(() => {
    const interval = window.setInterval(() => {
      tickCountRef.current += 1;
      const dt = 0.2;

      setReactor((prev) => {
        if (prev.status === 'MELTDOWN') return prev;
        const next = stepReactorPhysics(prev, dt, tickCountRef.current * 0.2);

        if (next.status === 'MELTDOWN') {
          soundManager.play('alert');
          setIsSkillCheckOpen(false);
          setIsWireModalOpen(false);
          setEventLog('MELTDOWN! Suhu teras melampaui batas kritis 1200 °C!');
        } else if (next.isBoiling && !prev.isBoiling) {
          setEventLog(
            `AIR PENDINGIN MENDIDIH (${Math.round(
              next.coolantTempC
            )}°C)! Level air mulai menguap — tambah Coolant Flow atau turunkan Control Rods!`
          );
        }
        return next;
      });

      // Countdown timers (1s cadence every 5 ticks)
      if (tickCountRef.current % 5 === 0) {
        setServerCooldownSec((cd) => (cd > 0 ? cd - 1 : 0));

        setReactor((current) => {
          if (current.status === 'MELTDOWN' || !current.isRunning) {
            return current;
          }

          // Server crash 60-second critical window
          if (current.serverCrashed) {
            setServerCrashTimerSec((rem) => {
              if (rem <= 1) {
                soundManager.play('alert');
                setIsSkillCheckOpen(false);
                setIsWireModalOpen(false);
                setEventLog('MELTDOWN! Server driver tidak diperbaiki dalam 60 detik kritis!');
                setReactor((r) => ({ ...r, coreTempC: Math.max(r.coreTempC, 1280), status: 'MELTDOWN' }));
                return 0;
              }
              return rem - 1;
            });
          }

          // Automatic Random Failure Scheduler when reactor is running & healthy
          if (!current.serverCrashed && !current.generatorOffline) {
            secondsSinceLastEventRef.current += 1;
            if (secondsSinceLastEventRef.current >= nextEventTargetSecRef.current) {
              secondsSinceLastEventRef.current = 0;
              nextEventTargetSecRef.current = 20 + Math.floor(Math.random() * 14);
              const triggerServer = Math.random() < 0.5;
              soundManager.play('alert');
              if (triggerServer) {
                setServerCrashTimerSec(60);
                setEventLog(
                  'PERINGATAN KRITIS: Computer Server Driver Crash! Batang kendali & pendingin bergerak liar — segera perbaiki dalam 60 detik!'
                );
                return { ...current, serverCrashed: true, status: 'WARNING' };
              } else {
                // Brand-new generator failure -> generate fresh 7-wire puzzle
                resetGeneratorWireState();
                setEventLog(
                  'GANGGUAN DAYA: Generator Offline! Output daya anjlok & kapasitas pendinginan melemah — sambungkan ulang 7 pasang kabel!'
                );
                return { ...current, generatorOffline: true, status: 'WARNING' };
              }
            }
          }
          return current;
        });
      }
    }, 200);

    return () => window.clearInterval(interval);
  }, []);

  const handleToggleReactor = () => {
    if (reactor.status === 'MELTDOWN') return;
    if (reactor.isRunning) {
      soundManager.play('payment');
      setIsSkillCheckOpen(false);
      setIsWireModalOpen(false);
      resetGeneratorWireState();
      setReactor((prev) => ({
        ...prev,
        isRunning: false,
        controlRodDepth: 100,
        coolantFlow: Math.max(prev.coolantFlow, 85),
        serverCrashed: false,
        generatorOffline: false,
        status: 'OFFLINE',
      }));
      setServerCrashTimerSec(60);
      setServerCooldownSec(0);
      setEventLog('SCRAM DARURAT DIAKTIFKAN! Semua batang kendali diturunkan penuh (100%) untuk menghentikan fisi.');
    } else {
      soundManager.play('purchase');
      secondsSinceLastEventRef.current = 0;
      nextEventTargetSecRef.current = 20;
      setReactor((prev) => ({
        ...prev,
        isRunning: true,
        coreTempC: Math.max(prev.coreTempC, 270),
        coolantTempC: Math.max(prev.coolantTempC, 128),
        coolantLevel: Math.max(prev.coolantLevel, 100),
        controlRodDepth: 58,
        coolantFlow: 74,
        status: 'STABLE',
      }));
      setEventLog('Reaktor PLTN AKTIF. Pantau suhu teras, air pendingin, level air, dan batang kendali.');
    }
  };

  const handleRestartAfterMeltdown = () => {
    soundManager.play('land');
    setIsSkillCheckOpen(false);
    setIsWireModalOpen(false);
    setServerCrashTimerSec(60);
    setServerCooldownSec(0);
    resetGeneratorWireState();
    secondsSinceLastEventRef.current = 0;
    setReactor({
      ...INITIAL_REACTOR_STATE,
      isRunning: true,
      coreTempC: 270,
      coolantTempC: 128,
      coolantLevel: 100,
      isBoiling: false,
      controlRodDepth: 58,
      coolantFlow: 74,
      status: 'STABLE',
    });
    setEventLog('Reaktor berhasil dibangun ulang dan kembali beroperasi dalam kondisi STABIL.');
  };

  const handleSetCoolant = (val: number) => {
    if (reactor.status === 'MELTDOWN') return;
    setReactor((prev) => ({ ...prev, coolantFlow: Math.max(0, Math.min(100, val)) }));
  };

  const handleSetRodDepth = (val: number) => {
    if (reactor.status === 'MELTDOWN') return;
    setReactor((prev) => ({ ...prev, controlRodDepth: Math.max(0, Math.min(100, val)) }));
  };

  const handleDemoTriggerServerCrash = () => {
    if (reactor.status === 'MELTDOWN') return;
    soundManager.play('alert');
    setServerCrashTimerSec(60);
    setServerCooldownSec(0);
    setReactor((prev) => ({
      ...prev,
      isRunning: true,
      coreTempC: Math.max(prev.coreTempC, 420),
      serverCrashed: true,
      status: 'WARNING',
    }));
    setEventLog(
      'DEMO GANGGUAN: Computer Server Driver Crash aktif! Klik "Fix Server Driver" untuk memulai 360° Skill-Check.'
    );
  };

  const handleDemoTriggerGenerator = () => {
    if (reactor.status === 'MELTDOWN') return;
    soundManager.play('alert');
    // Reset wire puzzle only when transitioning into a new generator failure
    if (!reactor.generatorOffline) {
      resetGeneratorWireState();
    }
    setReactor((prev) => ({
      ...prev,
      isRunning: true,
      coreTempC: Math.max(prev.coreTempC, 390),
      generatorOffline: true,
      status: 'WARNING',
    }));
    setEventLog(
      'DEMO GANGGUAN: Generator Offline aktif! Klik "Fix Generator" untuk menyambung 7 pasang kabel.'
    );
  };

  const handleServerRepaired = () => {
    setIsSkillCheckOpen(false);
    setServerCrashTimerSec(60);
    setServerCooldownSec(0);
    setReactor((prev) => ({
      ...prev,
      serverCrashed: false,
      controlRodDepth: Math.max(prev.controlRodDepth, 58),
      coolantFlow: Math.max(prev.coolantFlow, 75),
      status: prev.generatorOffline ? 'WARNING' : 'STABLE',
    }));
    setEventLog('DRIVER SERVER PULIH! Kendali batang nuklir & pendingin kembali normal dan stabil.');
  };

  const handleServerCooldown = () => {
    setIsSkillCheckOpen(false);
    setServerCooldownSec(30);
    setEventLog(
      'PERBAIKAN GAGAL 3×! Minigame driver dikunci cooldown 30 detik — tahan suhu dengan pendingin manual!'
    );
  };

  const handleConnectWire = (wireId: number) => {
    setConnectedWires((prev) => {
      if (prev.includes(wireId)) return prev;
      const next = [...prev, wireId];
      if (next.length >= TOTAL_GEN_WIRES) {
        if (generatorFinishTimeoutRef.current !== null) {
          window.clearTimeout(generatorFinishTimeoutRef.current);
        }
        generatorFinishTimeoutRef.current = window.setTimeout(() => {
          setIsWireModalOpen(false);
          resetGeneratorWireState();
          setReactor((r) => ({
            ...r,
            generatorOffline: false,
            status: r.serverCrashed ? 'WARNING' : 'STABLE',
          }));
          setEventLog(
            'GENERATOR ONLINE! Semua 7 pasang kabel daya tersambung, daya MW & pompa pendingin kembali 100%.'
          );
          generatorFinishTimeoutRef.current = null;
        }, 450);
      }
      return next;
    });
  };

  const tempRatio = Math.max(0, Math.min(1, (reactor.coreTempC - 32) / 1168));
  const waterLevelPct = Math.max(0, Math.min(100, Math.round(reactor.coolantLevel)));
  const coreGlowHex =
    reactor.coreTempC >= 950
      ? '#EF4444'
      : reactor.coreTempC >= 700
        ? '#F97316'
        : reactor.isRunning
          ? '#38BDF8'
          : '#334155';

  const statusBadgeClass =
    reactor.status === 'MELTDOWN'
      ? 'bg-red-600 text-white border-red-400'
      : reactor.status === 'WARNING'
        ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
        : reactor.status === 'STABLE'
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
          : 'bg-slate-700/40 text-slate-300 border-white/15';

  // Dynamic 2D vessel water top Y (100% -> y=82, 0% -> y=218)
  const vesselWaterTopY = 218 - (waterLevelPct / 100) * 136;

  return (
    <div className="relative flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto p-3.5">
      {/* TOP TELEMETRY GAUGE STRIP (Core Temp, Coolant Temp & Level, Power, Flow, Rods, Status) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <div className="rounded-xl bg-[#0B0E17] border border-white/10 p-2.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <span>Core Temp</span>
            <Thermometer className="w-3.5 h-3.5 text-[#FF8733]" />
          </div>
          <div
            className={`mt-1 font-mono text-base font-extrabold tabular-nums ${
              reactor.coreTempC >= 900
                ? 'text-red-400'
                : reactor.coreTempC >= 700
                  ? 'text-amber-300'
                  : 'text-[#F4F1EA]'
            }`}
          >
            {Math.round(reactor.coreTempC)}°C
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-[#181D2D] overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{ width: `${Math.round(tempRatio * 100)}%`, backgroundColor: coreGlowHex }}
            />
          </div>
        </div>

        {/* Coolant Temp & Boiling Water Level Gauge */}
        <div
          className={`rounded-xl border p-2.5 ${
            reactor.isBoiling || waterLevelPct < 60
              ? 'bg-amber-950/35 border-amber-500/45'
              : 'bg-[#0B0E17] border-white/10'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <span>Air Pendingin</span>
            {reactor.isBoiling ? (
              <Flame className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Waves className="w-3.5 h-3.5 text-[#38BDF8]" />
            )}
          </div>
          <div className="mt-1 flex items-baseline justify-between font-mono tabular-nums">
            <span
              className={`text-base font-extrabold ${
                reactor.isBoiling ? 'text-amber-300' : 'text-[#7DD3FC]'
              }`}
            >
              {Math.round(reactor.coolantTempC)}°C
            </span>
            <span
              className={`text-[11px] font-bold ${
                waterLevelPct < 45
                  ? 'text-red-400'
                  : waterLevelPct < 75
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              Lvl {waterLevelPct}%
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-[#181D2D] overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${waterLevelPct}%`,
                backgroundColor:
                  waterLevelPct < 40 ? '#EF4444' : reactor.isBoiling ? '#F59E0B' : '#38BDF8',
              }}
            />
          </div>
        </div>

        <div className="rounded-xl bg-[#0B0E17] border border-white/10 p-2.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <span>Power Output</span>
            <Zap className="w-3.5 h-3.5 text-[#FACC15]" />
          </div>
          <div className="mt-1 font-mono text-base font-extrabold text-[#FEF08A] tabular-nums">
            {reactor.powerOutputMW} MW
          </div>
          <div className="text-[10px] text-[#64748B] truncate">
            {reactor.generatorOffline ? 'Generator Offline!' : 'Target: 500–950 MW'}
          </div>
        </div>

        <div className="rounded-xl bg-[#0B0E17] border border-white/10 p-2.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <span>Coolant Flow</span>
            <Droplets className="w-3.5 h-3.5 text-[#38BDF8]" />
          </div>
          <div className="mt-1 font-mono text-base font-extrabold text-[#7DD3FC] tabular-nums">
            {Math.round(reactor.coolantFlow)}%
          </div>
          <div className="text-[10px] text-[#64748B] truncate">
            {reactor.generatorOffline ? 'Efektif 35% (Daya turun)' : 'Pompa Sirkulasi'}
          </div>
        </div>

        <div className="rounded-xl bg-[#0B0E17] border border-white/10 p-2.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <span>Control Rods</span>
            <Sliders className="w-3.5 h-3.5 text-[#A78BFA]" />
          </div>
          <div className="mt-1 font-mono text-base font-extrabold text-[#C4B5FD] tabular-nums">
            {Math.round(reactor.controlRodDepth)}%
          </div>
          <div className="text-[10px] text-[#64748B] truncate">
            {reactor.controlRodDepth > 75 ? 'Redam Neutron' : 'Fisi Aktif'}
          </div>
        </div>

        <div className="rounded-xl bg-[#0B0E17] border border-white/10 p-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <span>Status</span>
            <Gauge className="w-3.5 h-3.5 text-[#CBD5E1]" />
          </div>
          <div className="mt-1">
            <span
              className={`inline-flex items-center justify-center w-full py-1 rounded-md border font-mono text-xs font-extrabold tracking-wider ${statusBadgeClass}`}
            >
              {reactor.status}
            </span>
          </div>
        </div>
      </div>

      {/* ACTIVE CRISIS ALERT BANNERS */}
      {(reactor.serverCrashed || reactor.generatorOffline) && reactor.status !== 'MELTDOWN' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {reactor.serverCrashed && (
            <div className="rounded-xl bg-red-950/55 border border-red-500/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <Cpu className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-red-200 flex items-center gap-2">
                    <span>SERVER DRIVER CRASH!</span>
                    <span className="font-mono text-[11px] bg-red-500/25 px-1.5 py-0.5 rounded text-red-100 tabular-nums">
                      Meltdown: {serverCrashTimerSec}s
                    </span>
                  </div>
                  <p className="text-[11px] text-red-200/80">
                    Pendingin &amp; batang kendali bergerak acak sendiri!
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={serverCooldownSec > 0}
                onClick={() => setIsSkillCheckOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-red-500 hover:bg-red-400 disabled:bg-slate-700 disabled:text-slate-300 text-white text-xs font-extrabold cursor-pointer transition-colors shrink-0 font-mono tabular-nums"
              >
                {serverCooldownSec > 0
                  ? `Cooldown ${serverCooldownSec}s`
                  : 'Fix Server Driver'}
              </button>
            </div>
          )}

          {reactor.generatorOffline && (
            <div className="rounded-xl bg-amber-950/55 border border-amber-500/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <PlugZap className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-amber-200">
                    GENERATOR OFFLINE!
                  </div>
                  <p className="text-[11px] text-amber-200/80">
                    Output daya turun &amp; pompa pendingin melemah (35%).
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsWireModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#09090D] text-xs font-extrabold cursor-pointer transition-colors shrink-0 font-mono tabular-nums"
              >
                Fix Generator ({connectedWires.length}/{TOTAL_GEN_WIRES} Kabel)
              </button>
            </div>
          )}
        </div>
      )}

      {/* MAIN CONTROL ROOM GRID: Reactor Cutaway / 3D PLTN + Operator Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 flex-1">
        {/* LEFT: Toggleable Cutaway 2D vs. Model 3D PLTN */}
        <div className="lg:col-span-6 rounded-xl bg-[#07080F] border border-white/10 p-3 flex flex-col justify-between min-h-[300px] gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="inline-flex rounded-lg bg-[#0D101B] border border-white/10 p-0.5 font-bold">
              <button
                type="button"
                onClick={() => setPlantViewMode('2d')}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors ${
                  plantViewMode === '2d'
                    ? 'bg-[#286BFF] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Cutaway 2D</span>
              </button>
              <button
                type="button"
                onClick={() => setPlantViewMode('3d')}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors ${
                  plantViewMode === '3d'
                    ? 'bg-[#286BFF] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>Model 3D PLTN</span>
              </button>
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
              {reactor.isBoiling ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold">
                  MENDIDIH · UAP AKTIF
                </span>
              ) : (
                <span className="text-[#94A3B8]">
                  Didih ≥ {COOLANT_BOILING_POINT_C}°C
                </span>
              )}
            </div>
          </div>

          {/* Interactive Viewport: Cutaway 2D or Model 3D PLTN */}
          <div className="relative w-full h-[250px] sm:h-[275px] rounded-lg overflow-hidden bg-[#07080F]">
            {plantViewMode === '2d' ? (
              <svg viewBox="0 0 420 245" className="w-full h-full select-none">
                <defs>
                  <radialGradient id="coreHeatGlow" cx="50%" cy="62%" r="55%">
                    <stop offset="0%" stopColor={coreGlowHex} stopOpacity={0.35 + tempRatio * 0.55} />
                    <stop offset="100%" stopColor="#07080F" stopOpacity="0" />
                  </radialGradient>
                  <clipPath id="pwrVesselWaterClip">
                    <path d="M 124 80 L 296 80 L 296 184 C 296 208, 262 220, 210 220 C 158 220, 124 208, 124 184 Z" />
                  </clipPath>
                </defs>

                <rect x="0" y="0" width="420" height="245" fill="#07080F" />
                <circle cx="210" cy="144" r="108" fill="url(#coreHeatGlow)" />

                {/* Containment Pressure Vessel */}
                <path
                  d="M 118 42 L 302 42 L 302 186 C 302 214, 266 226, 210 226 C 154 226, 118 214, 118 186 Z"
                  fill="#0E1424"
                  stroke={reactor.coreTempC >= 850 ? '#EF4444' : '#475569'}
                  strokeWidth="4"
                />

                {/* Dynamic Primary Coolant Water Level (drops as boiling evaporates!) */}
                <g clipPath="url(#pwrVesselWaterClip)">
                  <rect
                    x="122"
                    y={vesselWaterTopY}
                    width="176"
                    height={Math.max(0, 224 - vesselWaterTopY)}
                    fill={
                      reactor.coreTempC >= 850
                        ? '#DC2626'
                        : reactor.isBoiling
                          ? '#0EA5E9'
                          : '#0284C7'
                    }
                    fillOpacity={0.28 + (reactor.coolantFlow / 100) * 0.28}
                  />
                  {/* Water Surface Meniscus Line */}
                  {waterLevelPct > 2 && (
                    <line
                      x1="124"
                      y1={vesselWaterTopY}
                      x2="296"
                      y2={vesselWaterTopY}
                      stroke={reactor.isBoiling ? '#FDE68A' : '#7DD3FC'}
                      strokeWidth="2.5"
                      strokeDasharray={reactor.isBoiling ? '6 4' : undefined}
                    />
                  )}
                </g>

                {/* Rising Steam Bubbles & Vapor Plumes when Boiling or Core > 300°C */}
                {(reactor.isBoiling || reactor.coreTempC > 300) && (
                  <g>
                    {[148, 174, 198, 222, 246, 268].map((bx, i) => {
                      const riseOffset = ((tickCountRef.current * 4 + i * 21) % 70);
                      const by = Math.max(54, vesselWaterTopY - 8 - riseOffset * 0.55);
                      const inWaterY = Math.min(208, vesselWaterTopY + 12 + ((i * 19) % 45));
                      return (
                        <g key={`steam-${i}`}>
                          {/* Boiling Bubble Inside Water */}
                          {waterLevelPct > 12 && (
                            <circle
                              cx={bx}
                              cy={inWaterY}
                              r={reactor.isBoiling ? 4 : 2.6}
                              fill="none"
                              stroke="#BAE6FD"
                              strokeWidth="1.4"
                              opacity="0.75"
                            />
                          )}
                          {/* Rising Vapor Puff Above Surface */}
                          <circle
                            cx={bx + (i % 2 === 0 ? -4 : 4)}
                            cy={by}
                            r={reactor.isBoiling ? 6 : 3.5}
                            fill="#E2E8F0"
                            opacity={reactor.isBoiling ? 0.32 : 0.16}
                          />
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* Left Inlet & Right Outlet Coolant Pipes */}
                <rect x="26" y="154" width="94" height="22" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.5" />
                <text x="72" y="169" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontWeight="700">
                  Air Dingin
                </text>
                <rect x="300" y="88" width="94" height="22" rx="4" fill="#1E293B" stroke="#F97316" strokeWidth="1.5" />
                <text x="348" y="103" textAnchor="middle" fill="#FDBA74" fontSize="9.5" fontWeight="700">
                  Uap Turbin
                </text>

                {/* 5 Uranium-235 Fuel Rod Bundles (Fixed at bottom) */}
                {[150, 180, 210, 240, 270].map((fx, i) => (
                  <rect
                    key={`fuel-${i}`}
                    x={fx - 6}
                    y="124"
                    width="12"
                    height="82"
                    rx="3"
                    fill={reactor.isRunning ? coreGlowHex : '#334155'}
                    fillOpacity={reactor.isRunning ? 0.85 : 0.45}
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1"
                  />
                ))}

                {/* 4 Movable Boron Control Rods */}
                {[165, 195, 225, 255].map((rx, i) => {
                  const insertOffset = (reactor.controlRodDepth / 100) * 78;
                  return (
                    <g key={`rod-${i}`}>
                      <rect
                        x={rx - 4}
                        y={30 + insertOffset}
                        width="8"
                        height="92"
                        rx="2"
                        fill="#94A3B8"
                        stroke="#E2E8F0"
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })}

                {/* Control Rod Drive Cap */}
                <rect x="148" y="18" width="124" height="20" rx="5" fill="#1E293B" stroke="#64748B" strokeWidth="2" />
                <text x="210" y="31" textAnchor="middle" fill="#CBD5E1" fontSize="9" fontWeight="700">
                  BATANG KENDALI ({Math.round(reactor.controlRodDepth)}%)
                </text>

                {/* Live Water Level & Coolant Temp Tag */}
                <rect x="26" y="188" width="84" height="36" rx="5" fill="#0B1120" stroke="rgba(56,189,248,0.35)" />
                <text x="68" y="203" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontWeight="800" fontFamily="monospace">
                  AIR: {waterLevelPct}%
                </text>
                <text x="68" y="217" textAnchor="middle" fill={reactor.isBoiling ? '#FCD34D' : '#CBD5E1'} fontSize="9" fontWeight="700" fontFamily="monospace">
                  {Math.round(reactor.coolantTempC)}°C
                </text>
              </svg>
            ) : (
              <PowerPlant3D reactor={reactor} />
            )}
          </div>

          <div className="text-[11px] text-[#CBD5E1] bg-[#0C0F1A] border border-white/10 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-[#FF8733] shrink-0" />
            <span className="truncate">{eventLog}</span>
          </div>
        </div>

        {/* RIGHT: Reactor Control Desk */}
        <div className="lg:col-span-6 rounded-xl bg-[#0D101B] border border-white/10 p-3.5 flex flex-col justify-between gap-3">
          {/* Reactor Power / SCRAM Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <div>
              <h4 className="text-xs font-display font-bold text-[#F4F1EA]">
                Sakelar Daya Reaktor
              </h4>
              <p className="text-[10px] text-[#94A3B8]">
                Nyalakan PLTN atau aktifkan SCRAM untuk penghentian darurat
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleReactor}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                reactor.isRunning
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-[#32C48D] hover:bg-[#3FD89F] text-[#09090D]'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{reactor.isRunning ? 'SCRAM Darurat' : 'Nyalakan Reaktor'}</span>
            </button>
          </div>

          {/* Control Rod Depth Control */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#F4F1EA]">
                Kedalaman Batang Kendali (Control Rods)
              </span>
              <span className="font-mono font-extrabold text-[#C4B5FD] tabular-nums">
                {Math.round(reactor.controlRodDepth)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Slider kedalaman batang kendali"
              min={0}
              max={100}
              step={1}
              value={Math.round(reactor.controlRodDepth)}
              onChange={(e) => handleSetRodDepth(Number(e.target.value))}
              className="w-full h-1.5 rounded-lg cursor-pointer accent-[#A78BFA]"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleSetRodDepth(reactor.controlRodDepth - 10)}
                className="flex-1 py-1.5 rounded-lg bg-[#1A1628] hover:bg-[#27203B] border border-[#A78BFA]/30 text-[#DDD6FE] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Naikkan (+Fisi/Panas)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetRodDepth(reactor.controlRodDepth + 10)}
                className="flex-1 py-1.5 rounded-lg bg-[#141928] hover:bg-[#1E263D] border border-white/15 text-[#E2E8F0] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Turunkan (Redam)</span>
              </button>
            </div>
          </div>

          {/* Coolant Flow Control */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#F4F1EA]">
                Aliran Pendingin (Coolant Flow)
              </span>
              <span className="font-mono font-extrabold text-[#7DD3FC] tabular-nums">
                {Math.round(reactor.coolantFlow)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Slider aliran pendingin"
              min={0}
              max={100}
              step={1}
              value={Math.round(reactor.coolantFlow)}
              onChange={(e) => handleSetCoolant(Number(e.target.value))}
              className="w-full h-1.5 rounded-lg cursor-pointer accent-[#38BDF8]"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleSetCoolant(reactor.coolantFlow - 15)}
                className="flex-1 py-1.5 rounded-lg bg-[#141928] hover:bg-[#1E263D] border border-white/15 text-[#CBD5E1] text-[11px] font-bold cursor-pointer"
              >
                − Kurangi Pendingin
              </button>
              <button
                type="button"
                onClick={() => handleSetCoolant(reactor.coolantFlow + 15)}
                className="flex-1 py-1.5 rounded-lg bg-[#0F2033] hover:bg-[#152E4A] border border-[#38BDF8]/35 text-[#BAE6FD] text-[11px] font-bold cursor-pointer"
              >
                + Pompa Pendingin
              </button>
            </div>
          </div>

          {/* Demo Crisis Triggers */}
          <div className="pt-2.5 border-t border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              <span>Uji Gangguan (Demo / Otomatis Aktif)</span>
              <ShieldAlert className="w-3.5 h-3.5 text-[#FF8733]" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDemoTriggerServerCrash}
                className="px-2.5 py-1.5 rounded-lg bg-[#211216] hover:bg-[#31191F] border border-red-500/35 text-red-200 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Cpu className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span className="truncate">Simulasi Server Crash</span>
              </button>
              <button
                type="button"
                onClick={handleDemoTriggerGenerator}
                className="px-2.5 py-1.5 rounded-lg bg-[#211A0F] hover:bg-[#332715] border border-amber-500/35 text-amber-200 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <PlugZap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">Simulasi Generator Mati</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* NESTED MINIGAME 1: 360° CIRCULAR SERVER DRIVER SKILL-CHECK */}
      <ServerSkillCheckModal
        isOpen={isSkillCheckOpen}
        onClose={() => setIsSkillCheckOpen(false)}
        onRepaired={handleServerRepaired}
        onCooldownTriggered={handleServerCooldown}
      />

      {/* NESTED MINIGAME 2: 7-WIRE GENERATOR REPAIR PANEL (PERSISTENT STATE IN PARENT) */}
      <GeneratorWireModal
        isOpen={isWireModalOpen}
        rightTerminals={shuffledRightTerminals}
        connectedWireIds={connectedWires}
        onConnectWire={handleConnectWire}
        onResetWires={resetGeneratorWireState}
        onClose={() => setIsWireModalOpen(false)}
      />

      {/* DRAMATIC MELTDOWN / EXPLOSION OVERLAY */}
      {reactor.status === 'MELTDOWN' && (
        <div
          className="absolute inset-0 z-40 bg-red-950/92 flex flex-col items-center justify-center p-6 text-center"
          role="alertdialog"
          aria-label="Reactor Meltdown Alert"
        >
          <div className="max-w-md rounded-2xl bg-[#16080B] border-2 border-red-500 p-6 shadow-2xl space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-red-500/20 border-2 border-red-400 flex items-center justify-center">
              <AlertOctagon className="w-9 h-9 text-red-400" />
            </div>
            <div>
              <div className="font-mono text-xs font-extrabold uppercase tracking-widest text-red-400">
                CRITICAL CONTAINMENT BREACH
              </div>
              <h3 className="mt-1 text-2xl font-display font-extrabold text-white">
                REAKTOR MELTDOWN!
              </h3>
              <p className="mt-2 text-xs text-red-200/90 leading-relaxed">
                Suhu teras melampaui batas kritis ({Math.round(reactor.coreTempC)}°C, air pendingin{' '}
                {waterLevelPct}%) akibat ketidakstabilan kendali atau penguapan pendingin. Segera
                reset fasilitas untuk memulai ulang simulasi PLTN.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRestartAfterMeltdown}
              className="w-full py-2.5 rounded-xl bg-[#FF8733] hover:bg-[#FF9955] text-[#09090D] font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart Reactor</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
