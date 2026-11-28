import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Box,
  Compass,
  Eye,
  Gauge,
  Magnet,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Waves,
  Wind,
} from 'lucide-react';
import { PhysicsModuleId } from '../../types/hub';
import {
  AIRFOIL_PROFILES,
  NacaAirfoilId,
  buildNacaAirfoilPoints,
  computeAirfoilTelemetry,
  evaluateAirfoilFlowField,
} from './aerodynamicsPhysics';

export interface PhysicsLabHubProps {
  initialModuleId?: PhysicsModuleId;
  initialWindTunnelMode?: '2d' | '3d';
  launchNonce?: number;
  onHeavy3DChange?: (isHeavy3D: boolean) => void;
}

interface UpcomingPhysicsSpec {
  id: Exclude<PhysicsModuleId, 'wind-tunnel'>;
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
    id: 'optics',
    title: 'Optics & Laser Bench',
    shortTitle: 'Optics & Laser',
    tagline: 'Pembiasan sinar laser, lensa cembung/cekung, cermin lengkung & dispersi prisma.',
    equation: 'n₁ sin θ₁ = n₂ sin θ₂   ·   1/f = 1/s + 1/s′',
    equationLabel: 'Hukum Snellius & Persamaan Lensa Tipis',
    accentHex: '#38BDF8',
    icon: Eye,
    plannedControls: [
      'Sumber Laser Monokromatik (400–700 nm)',
      'Indeks Bias Medium (Udara, Air, Kaca Flinta, Berlian)',
      'Sudut Datang & Pemantulan Internal Sempurna',
      'Kombinasi Prisma Dispersi & Lensa Ganda',
    ],
    plannedTelemetry: [
      'Sudut Bias (θ₂) & Sudut Kritis (θc)',
      'Perbesaran Bayangan (M) & Jarak Fokus (f)',
      'Spektrum Panjang Gelombang Terdispersi (nm)',
    ],
    conceptSummary:
      'Dirancang sebagai meja optik interaktif dengan ray-tracing 2D real-time sehingga pembelokan berkas cahaya dan dispersi pelangi prisma dapat diukur secara presisi.',
  },
  {
    id: 'gravity',
    title: 'Gravity & Spacetime 3D',
    shortTitle: 'Gravity 3D',
    tagline: 'Visualisasi kelengkungan grid ruang-waktu 3D, orbit planet Kepler & lubang hitam.',
    equation: 'F = G (m₁ m₂) / r²   ·   v_esc = √(2GM / r)',
    equationLabel: 'Gravitasi Universal Newton & Kecepatan Lepas',
    accentHex: '#F59E0B',
    icon: Orbit,
    plannedControls: [
      'Massa Bintang Pusat (0.2 – 10 M☉)',
      'Kecepatan Tangensial & Eksentrisitas Orbit',
      'Preset Sistem (Tata Surya, Bintang Ganda, Slingshot)',
      'Toggle Jaring Kelengkungan Ruang-Waktu 3D',
    ],
    plannedTelemetry: [
      'Periode Orbit (T) & Eksentrisitas (e)',
      'Kecepatan Perihelion vs Aphelion (km/s)',
      'Energi Kinetik, Potensial & Momentum Sudut',
    ],
    conceptSummary:
      'Memungkinkan siswa meluncurkan satelit atau planet secara langsung pada kanvas 3D ruang-waktu untuk mengamati hukum Kepler, efek ketapel gravitasi, dan orbit stabil vs hiperbolik.',
  },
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

interface SmokeParticle {
  x: number;
  y: number;
  lane: number;
  age: number;
  maxAge: number;
  trail: Array<{ x: number; y: number }>;
}

const STREAMLINE_LANES = 18;
const PARTICLES_PER_LANE = 3;

function speedRatioToColor(speedRatio: number, isStalledWake: boolean): string {
  if (isStalledWake) {
    return 'rgba(251, 146, 60, 0.78)';
  }
  if (speedRatio >= 1.24) {
    return 'rgba(251, 191, 36, 0.92)'; // High-speed low-pressure amber-gold over upper wing
  }
  if (speedRatio >= 1.04) {
    return 'rgba(56, 189, 248, 0.86)'; // Accelerated cyan streamline
  }
  if (speedRatio >= 0.85) {
    return 'rgba(125, 211, 252, 0.68)'; // Nominal free-stream sky blue
  }
  return 'rgba(96, 165, 250, 0.58)'; // Slower high-pressure cobalt under wing
}

export const PhysicsLabHub: React.FC<PhysicsLabHubProps> = ({
  initialModuleId = 'wind-tunnel',
  initialWindTunnelMode = '2d',
  launchNonce = 0,
  onHeavy3DChange,
}) => {
  const [activeModule, setActiveModule] = useState<PhysicsModuleId>(initialModuleId);
  const [windTunnelMode, setWindTunnelMode] = useState<'2d' | '3d'>(initialWindTunnelMode);

  // Interactive 2D Airfoil Wind Tunnel Controls
  const [profileId, setProfileId] = useState<NacaAirfoilId>('naca2412');
  const [airspeedMs, setAirspeedMs] = useState<number>(48);
  const [angleOfAttackDeg, setAngleOfAttackDeg] = useState<number>(6);
  const [showPressureOverlay, setShowPressureOverlay] = useState<boolean>(true);
  const [showForceVectors, setShowForceVectors] = useState<boolean>(true);
  const [isRunning, setIsRunning] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simParamsRef = useRef({
    profileId,
    airspeedMs,
    angleOfAttackDeg,
    showPressureOverlay,
    showForceVectors,
    isRunning,
  });

  // Sync deep-link launch intents into Physics Lab
  useEffect(() => {
    if (launchNonce > 0) {
      setActiveModule(initialModuleId);
      setWindTunnelMode(initialWindTunnelMode);
    }
  }, [initialModuleId, initialWindTunnelMode, launchNonce]);

  // Notify GPU guard when 3D Wind Tunnel preview tab is active
  useEffect(() => {
    onHeavy3DChange?.(activeModule === 'wind-tunnel' && windTunnelMode === '3d');
    return () => onHeavy3DChange?.(false);
  }, [activeModule, windTunnelMode, onHeavy3DChange]);

  const telemetry = useMemo(
    () => computeAirfoilTelemetry(profileId, airspeedMs, angleOfAttackDeg),
    [profileId, airspeedMs, angleOfAttackDeg]
  );

  const airfoilContour = useMemo(() => buildNacaAirfoilPoints(profileId, 34), [profileId]);

  useEffect(() => {
    simParamsRef.current = {
      profileId,
      airspeedMs,
      angleOfAttackDeg,
      showPressureOverlay,
      showForceVectors,
      isRunning,
    };
  }, [profileId, airspeedMs, angleOfAttackDeg, showPressureOverlay, showForceVectors, isRunning]);

  // High-FPS Interactive 2D Airfoil Wind Tunnel Canvas
  useEffect(() => {
    if (activeModule !== 'wind-tunnel' || windTunnelMode !== '2d') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;

    const particles: SmokeParticle[] = [];
    for (let lane = 0; lane < STREAMLINE_LANES; lane++) {
      for (let k = 0; k < PARTICLES_PER_LANE; k++) {
        particles.push({
          x: (k / PARTICLES_PER_LANE) * 800,
          y: 0,
          lane,
          age: k * 0.4,
          maxAge: 3.6 + (lane % 3) * 0.35,
          trail: [],
        });
      }
    }

    const resetParticle = (p: SmokeParticle, w: number, h: number, stagger = false) => {
      const marginY = h * 0.1;
      const usableH = h - marginY * 2;
      const laneY = marginY + (p.lane / Math.max(1, STREAMLINE_LANES - 1)) * usableH;
      p.x = stagger ? Math.random() * w : -18 - Math.random() * 24;
      p.y = laneY;
      p.age = 0;
      p.trail = [{ x: p.x, y: p.y }];
    };

    let initializedSize = false;

    const render = (now: number) => {
      const dt = Math.min(0.04, (now - lastNow) / 1000);
      lastNow = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 360;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      if (!initializedSize) {
        particles.forEach((p) => resetParticle(p, w, h, true));
        initializedSize = true;
      }

      const params = simParamsRef.current;
      const liveTel = computeAirfoilTelemetry(
        params.profileId,
        params.airspeedMs,
        params.angleOfAttackDeg
      );
      const contour = buildNacaAirfoilPoints(params.profileId, 34);

      if (params.isRunning) {
        elapsed += dt;
      }

      const cx = w * 0.42;
      const cy = h * 0.52;
      const chordPx = Math.min(w * 0.34, 240);
      const aoaRad = (params.angleOfAttackDeg * Math.PI) / 180;
      const flowSpeedPx = 115 + params.airspeedMs * 3.1;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Clean dark wind tunnel test section background
      ctx.fillStyle = '#060A14';
      ctx.fillRect(0, 0, w, h);

      // Subtle engineering calibration grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      const gridStep = 40;
      for (let gx = 0; gx < w; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Tunnel intake nozzle markers on left edge
      ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
      for (let lane = 0; lane < STREAMLINE_LANES; lane++) {
        const ny = h * 0.1 + (lane / Math.max(1, STREAMLINE_LANES - 1)) * (h * 0.8);
        ctx.fillRect(0, ny - 1.5, 8, 3);
      }

      // Bernoulli Pressure Distribution Halo (Low pressure cyan/amber above, high pressure cobalt below)
      if (params.showPressureOverlay) {
        const liftStrength = Math.min(1, Math.abs(liveTel.cl) / 1.45);
        const upperY = cy - chordPx * 0.24;
        const lowerY = cy + chordPx * 0.24;

        const upperGrad = ctx.createRadialGradient(
          cx - chordPx * 0.05,
          upperY,
          8,
          cx - chordPx * 0.05,
          upperY,
          chordPx * 0.65
        );
        upperGrad.addColorStop(
          0,
          liveTel.isStalled
            ? `rgba(249, 115, 22, ${0.26 + liftStrength * 0.18})`
            : `rgba(56, 189, 248, ${0.18 + liftStrength * 0.26})`
        );
        upperGrad.addColorStop(1, 'rgba(6, 10, 20, 0)');
        ctx.fillStyle = upperGrad;
        ctx.fillRect(0, 0, w, h);

        const lowerGrad = ctx.createRadialGradient(
          cx,
          lowerY,
          8,
          cx,
          lowerY,
          chordPx * 0.56
        );
        lowerGrad.addColorStop(0, `rgba(245, 158, 11, ${0.08 + liftStrength * 0.2})`);
        lowerGrad.addColorStop(1, 'rgba(6, 10, 20, 0)');
        ctx.fillStyle = lowerGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // Advance & render smoke streamline ribbons
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const field = evaluateAirfoilFlowField(
          p.x,
          p.y,
          cx,
          cy,
          chordPx,
          params.angleOfAttackDeg,
          liveTel.cl,
          liveTel.isStalled,
          elapsed
        );

        if (params.isRunning) {
          p.x += field.vx * flowSpeedPx * dt;
          p.y += field.vy * flowSpeedPx * dt;
          p.age += dt;
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 26) {
            p.trail.shift();
          }

          // Respawn when exiting test section or hitting airfoil interior
          const dxLocal = (p.x - cx) / chordPx;
          const dyLocal = (p.y - cy) / chordPx;
          const cosA = Math.cos(-aoaRad);
          const sinA = Math.sin(-aoaRad);
          const rx = dxLocal * cosA - dyLocal * sinA;
          const ry = dxLocal * sinA + dyLocal * cosA;
          const hitCore = rx > -0.44 && rx < 0.54 && Math.abs(ry) < 0.055;

          if (p.x > w + 28 || p.y < -20 || p.y > h + 20 || p.age > p.maxAge || hitCore) {
            resetParticle(p, w, h, false);
          }
        }

        if (p.trail.length >= 2) {
          const inStalledWake =
            liveTel.isStalled && p.x > cx + chordPx * 0.12 && Math.abs(p.y - cy) < chordPx * 0.42;
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let j = 1; j < p.trail.length; j++) {
            ctx.lineTo(p.trail[j].x, p.trail[j].y);
          }
          ctx.strokeStyle = speedRatioToColor(field.speedRatio, inStalledWake);
          ctx.lineWidth = field.speedRatio > 1.2 ? 2.1 : 1.5;
          ctx.stroke();
        }
      }

      // Draw Chord Reference Line (dashed)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(aoaRad);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(-chordPx * 0.56, 0);
      ctx.lineTo(chordPx * 0.64, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw NACA Airfoil Cross-Section
      ctx.beginPath();
      contour.forEach((pt, idx) => {
        const px = pt.x * chordPx;
        const py = -pt.y * chordPx;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();

      const foilGrad = ctx.createLinearGradient(-chordPx * 0.45, -chordPx * 0.1, chordPx * 0.55, chordPx * 0.12);
      foilGrad.addColorStop(0, '#334155');
      foilGrad.addColorStop(0.5, '#1E293B');
      foilGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = foilGrad;
      ctx.fill();
      ctx.strokeStyle = liveTel.isStalled ? '#F97316' : '#7DD3FC';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Quarter-chord aerodynamic center marker
      ctx.beginPath();
      ctx.arc(-chordPx * 0.2, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.restore();

      // Lift & Drag Force Vectors originating from aerodynamic center
      if (params.showForceVectors) {
        const acX = cx - chordPx * 0.2 * Math.cos(aoaRad);
        const acY = cy - chordPx * 0.2 * Math.sin(aoaRad);

        const drawArrow = (
          x1: number,
          y1: number,
          x2: number,
          y2: number,
          color: string,
          label: string
        ) => {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy);
          if (len < 6) return;
          const angle = Math.atan2(dy, dx);
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - 9 * Math.cos(angle - 0.42), y2 - 9 * Math.sin(angle - 0.42));
          ctx.lineTo(x2 - 9 * Math.cos(angle + 0.42), y2 - 9 * Math.sin(angle + 0.42));
          ctx.closePath();
          ctx.fill();

          ctx.font = '700 11px JetBrains Mono, monospace';
          ctx.fillText(label, x2 + 6, y2 + (dy < 0 ? -4 : 12));
        };

        const liftLen = Math.max(-96, Math.min(96, liveTel.cl * 62));
        const dragLen = Math.max(14, Math.min(92, liveTel.cd * 185));

        drawArrow(acX, acY, acX, acY - liftLen, '#38BDF8', `Lift (CL ${liveTel.cl.toFixed(2)})`);
        drawArrow(acX, acY, acX + dragLen, acY, '#F59E0B', `Drag (CD ${liveTel.cd.toFixed(3)})`);
      }

      // Free-stream incoming velocity label
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 11px JetBrains Mono, monospace';
      ctx.fillText(`V∞ = ${params.airspeedMs} m/s  ·  α = ${params.angleOfAttackDeg}°`, 18, 24);
      ctx.fillStyle = liveTel.isStalled ? '#FB923C' : '#38BDF8';
      ctx.fillText(liveTel.flowRegimeId, 18, h - 14);

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeModule, windTunnelMode]);

  const handleResetWindTunnel = () => {
    setProfileId('naca2412');
    setAirspeedMs(48);
    setAngleOfAttackDeg(6);
    setShowPressureOverlay(true);
    setShowForceVectors(true);
    setIsRunning(true);
  };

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
              <span>Simulasi Interaktif 2D &amp; 3D</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F4F1EA]">
              Laboratorium Fisika Komputasi
            </h1>
          </div>

          <div className="text-xs text-[#CBD5E1] font-mono tabular-nums flex items-center gap-2">
            <span className="text-[#38BDF8] font-semibold">1 Modul Aktif</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#94A3B8]">4 Modul Eksperimen Berikutnya</span>
          </div>
        </div>

        {/* Module Navigation Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {/* Flagship Module Card: Aerodynamics & Wind Tunnel */}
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
              <span className="text-[10px] font-mono font-bold text-[#32C48D]">Aktif · Flagship</span>
            </div>
            <div className="mt-2 font-display text-sm font-bold text-[#F4F1EA] leading-snug">
              Aerodynamics &amp; Wind Tunnel
            </div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
              2D Airfoil Live · 3D Pratinjau
            </div>
          </button>

          {/* 4 Structured Upcoming Module Tabs */}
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

      {/* ACTIVE MODULE STAGE: Flagship Aerodynamics & Wind Tunnel */}
      {activeModule === 'wind-tunnel' && (
        <section className="rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 p-4 sm:p-5 space-y-4">
          {/* Sub-header & 2D / 3D Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
                Aerodynamics &amp; Wind Tunnel Lab
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Uji profil sayap NACA, aliran Bernoulli, gaya angkat (Lift), gaya hambat (Drag), dan batas stall.
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-950/85 border border-white/10 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setWindTunnelMode('2d')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  windTunnelMode === '2d'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Wind className="w-3.5 h-3.5" />
                <span>2D Airfoil Tunnel (Live)</span>
              </button>
              <button
                type="button"
                onClick={() => setWindTunnelMode('3d')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  windTunnelMode === '3d'
                    ? 'bg-[#F59E0B] text-slate-950 font-bold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D Wind Tunnel (Pratinjau)</span>
              </button>
            </div>
          </div>

          {windTunnelMode === '2d' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left 8 Cols: Live 2D Wind Tunnel Viewport + Live Telemetry Bar */}
              <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
                <div className="relative rounded-xl overflow-hidden border border-white/12 bg-[#060A14] h-[340px] sm:h-[390px]">
                  <canvas
                    ref={canvasRef}
                    className="w-full h-full block cursor-crosshair"
                    aria-label="Simulasi terowongan angin 2D airfoil NACA"
                  />

                  {/* Top-Right Compact Legend */}
                  <div className="pointer-events-none absolute top-2.5 right-3 bg-[#060A14]/88 border border-white/10 rounded-lg px-2.5 py-1.5 text-[10px] font-mono text-[#CBD5E1] flex items-center gap-3">
                    <span className="text-[#FBBF24]">Cepat (Tekanan Rendah)</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#60A5FA]">Lambat (Tekanan Tinggi)</span>
                  </div>

                  {telemetry.isStalled && (
                    <div className="pointer-events-none absolute bottom-3 right-3 bg-amber-950/90 border border-amber-400/60 rounded-lg px-3 py-1.5 text-xs font-mono font-bold text-amber-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>STALL! Sudut serang melebihi batas kritis</span>
                    </div>
                  )}
                </div>

                {/* Live Aerodynamic Telemetry Readouts */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
                  <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3">
                    <div className="text-[10px] text-[#94A3B8]">Koefisien Angkat (CL)</div>
                    <div className="mt-1 text-lg font-bold text-[#38BDF8]">
                      {telemetry.cl.toFixed(3)}
                    </div>
                    <div className="text-[10px] text-[#64748B]">
                      {telemetry.liftForceNPerSpan} N/m
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3">
                    <div className="text-[10px] text-[#94A3B8]">Koefisien Hambat (CD)</div>
                    <div className="mt-1 text-lg font-bold text-[#F59E0B]">
                      {telemetry.cd.toFixed(3)}
                    </div>
                    <div className="text-[10px] text-[#64748B]">
                      {telemetry.dragForceNPerSpan} N/m
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3">
                    <div className="text-[10px] text-[#94A3B8]">Efisiensi (L / D)</div>
                    <div className="mt-1 text-lg font-bold text-[#32C48D]">
                      {telemetry.ldRatio.toFixed(1)}
                    </div>
                    <div className="text-[10px] text-[#64748B]">
                      q = {telemetry.dynamicPressurePa} Pa
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3">
                    <div className="text-[10px] text-[#94A3B8]">Bilangan Reynolds</div>
                    <div className="mt-1 text-lg font-bold text-[#F4F1EA]">
                      {(telemetry.reynoldsApprox / 1e6).toFixed(2)}×10⁶
                    </div>
                    <div className="text-[10px] text-[#64748B]">
                      {AIRFOIL_PROFILES[profileId].code}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 4 Cols: Aerodynamic Controls Deck */}
              <div className="lg:col-span-4 rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  {/* Airfoil Profile Selector */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#F4F1EA]">
                      <span className="inline-flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Profil Sayap NACA
                      </span>
                      <span className="font-mono text-[11px] text-[#7DD3FC]">
                        {AIRFOIL_PROFILES[profileId].code}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(Object.keys(AIRFOIL_PROFILES) as NacaAirfoilId[]).map((id) => {
                        const spec = AIRFOIL_PROFILES[id];
                        const active = profileId === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setProfileId(id)}
                            className={`px-2 py-2 rounded-lg border text-[11px] font-mono font-bold cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                                : 'bg-slate-950/60 border-white/10 text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            {spec.code}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                      {AIRFOIL_PROFILES[profileId].descriptionId}
                    </p>
                  </div>

                  {/* Airspeed Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                        <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Kecepatan Aliran (V∞)
                      </span>
                      <span className="font-mono font-bold text-[#7DD3FC] tabular-nums">
                        {airspeedMs} m/s
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Kecepatan aliran udara dalam meter per detik"
                      min={10}
                      max={120}
                      step={2}
                      value={airspeedMs}
                      onChange={(e) => setAirspeedMs(Number(e.target.value))}
                      className="w-full h-1.5 rounded-lg cursor-pointer accent-[#38BDF8]"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                      <span>10 m/s</span>
                      <span>65 m/s</span>
                      <span>120 m/s</span>
                    </div>
                  </div>

                  {/* Angle of Attack Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                        <Activity className="w-3.5 h-3.5 text-[#F59E0B]" />
                        Sudut Serang (AoA α)
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          telemetry.isStalled ? 'text-amber-400' : 'text-[#FDE047]'
                        }`}
                      >
                        {angleOfAttackDeg > 0 ? `+${angleOfAttackDeg}°` : `${angleOfAttackDeg}°`}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Sudut serang airfoil dalam derajat"
                      min={-12}
                      max={24}
                      step={1}
                      value={angleOfAttackDeg}
                      onChange={(e) => setAngleOfAttackDeg(Number(e.target.value))}
                      className="w-full h-1.5 rounded-lg cursor-pointer accent-[#F59E0B]"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                      <span>-12°</span>
                      <span>0°</span>
                      <span>Stall ~{AIRFOIL_PROFILES[profileId].stallAlphaDeg}°</span>
                      <span>+24°</span>
                    </div>
                  </div>

                  {/* Overlay Toggles */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowPressureOverlay((v) => !v)}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        showPressureOverlay
                          ? 'bg-[#2563EB]/25 border-[#38BDF8]/60 text-[#E0F2FE]'
                          : 'bg-slate-950/60 border-white/10 text-[#94A3B8]'
                      }`}
                    >
                      Peta Tekanan
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowForceVectors((v) => !v)}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        showForceVectors
                          ? 'bg-[#F59E0B]/20 border-[#F59E0B]/60 text-[#FEF3C7]'
                          : 'bg-slate-950/60 border-white/10 text-[#94A3B8]'
                      }`}
                    >
                      Vektor Gaya
                    </button>
                  </div>
                </div>

                {/* Playback Actions + Quick Formula */}
                <div className="space-y-3 pt-3 border-t border-white/10">
                  <div className="text-[11px] font-mono text-[#94A3B8] bg-slate-950/70 border border-white/8 rounded-lg px-3 py-2 text-center">
                    L = ½ ρ v² S CL · D = ½ ρ v² S CD
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsRunning((v) => !v)}
                      className="px-3 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isRunning ? 'Jeda Aliran' : 'Lanjutkan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetWindTunnel}
                      className="px-3 py-2 rounded-xl bg-slate-950/75 hover:bg-slate-800 border border-white/12 text-[#E2E8F0] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* 3D Wind Tunnel Preview Placeholder Stage */
            <div className="rounded-xl bg-slate-900/70 border border-white/12 p-6 sm:p-8 flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="space-y-3 max-w-xl">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-[#F59E0B]">
                  <Box className="w-4 h-4" />
                  <span>Pratinjau Modul 3D WebGL</span>
                </div>
                <h3 className="font-display text-xl font-bold text-[#F4F1EA]">
                  3D Volumetric Wind Tunnel (Tahap Ekspansi Berikutnya)
                </h3>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">
                  Ruang terowongan angin 3D akan menampilkan model sayap pesawat, bodi mobil F1, dan kapsul roket dengan pita asap volumetrik, vorteks ujung sayap (wingtip vortices), serta pemetaan tekanan permukaan 3D real-time.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs font-mono text-[#94A3B8]">
                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-white/8">
                    <div className="text-[#38BDF8] font-bold">Model 3D</div>
                    <div className="mt-0.5">Sayap · Mobil · Kapsul</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-white/8">
                    <div className="text-[#F59E0B] font-bold">Vortex Trail</div>
                    <div className="mt-0.5">Wingtip &amp; Wake 3D</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-white/8">
                    <div className="text-[#32C48D] font-bold">GPU Guard</div>
                    <div className="mt-0.5">Fluid 20 FPS Otomatis</div>
                  </div>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setWindTunnelMode('2d')}
                    className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Wind className="w-3.5 h-3.5" />
                    <span>Kembali ke Simulasi 2D Airfoil Live</span>
                  </button>
                </div>
              </div>

              {/* Clean Technical Isometric SVG Blueprint Preview */}
              <div className="w-full max-w-sm rounded-xl bg-[#060A14] border border-white/10 p-4">
                <svg viewBox="0 0 320 200" className="w-full h-auto" role="img" aria-label="Diagram konsep 3D Wind Tunnel">
                  <defs>
                    <linearGradient id="wtStream" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity="0.2" />
                      <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.4" />
                    </linearGradient>
                  </defs>
                  {/* Tunnel wireframe chamber */}
                  <polygon points="30,45 250,25 295,60 75,80" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="1.2" />
                  <polygon points="30,155 250,135 295,170 75,190" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="1.2" />
                  <line x1="30" y1="45" x2="30" y2="155" stroke="rgba(148,163,184,0.22)" strokeWidth="1.2" />
                  <line x1="295" y1="60" x2="295" y2="170" stroke="rgba(148,163,184,0.22)" strokeWidth="1.2" />
                  {/* 3D Streamline ribbons */}
                  <path d="M 38 92 C 110 88, 130 62, 185 72 C 225 80, 250 96, 286 94" fill="none" stroke="url(#wtStream)" strokeWidth="2.4" />
                  <path d="M 38 108 C 110 105, 135 80, 188 88 C 228 96, 252 110, 286 108" fill="none" stroke="url(#wtStream)" strokeWidth="2.2" />
                  <path d="M 38 126 C 115 128, 145 138, 195 128 C 235 120, 255 125, 286 122" fill="none" stroke="url(#wtStream)" strokeWidth="1.8" />
                  {/* Swept 3D Wing Silhouette */}
                  <path d="M 118 106 Q 158 84 206 102 Q 162 118 118 106 Z" fill="#1E293B" stroke="#7DD3FC" strokeWidth="1.8" />
                  <text x="160" y="182" textAnchor="middle" fill="#94A3B8" fontFamily="JetBrains Mono, monospace" fontSize="10">
                    CHAMBER 3D · THREE.JS READY
                  </text>
                </svg>
              </div>
            </div>
          )}
        </section>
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
