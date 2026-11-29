import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Atom,
  BookOpen,
  Clock,
  ExternalLink,
  FileText,
  Globe2,
  PlayCircle,
  Rocket,
  Sigma,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_WARP_PARAMS,
  WARP_ENERGY_HISTORY,
  WHAT_IS_SPACE_ERAS,
  WarpSimParams,
  computeLorentzFactor,
  evaluateAlcubierreExpansionTheta,
  evaluateAlcubierreShape,
} from './warpCosmologyPhysics';

// ============================================================================
// PURE RELATIVISTIC GRAVITATIONAL TIME DILATION ENGINE (Exported for Tests)
// ============================================================================
export type TimeDilationPresetId = 'nist_blue_sky' | 'gps_orbit' | 'black_hole';

export interface GravitationalTimeDilationInput {
  presetId: TimeDilationPresetId;
  elevationDeltaM?: number;
  rsRatio?: number; // r / R_s (> 1.0)
}

export interface GravitationalTimeDilationResult {
  regime: 'weak_field' | 'strong_field';
  fractionalShift: number; // Δf/f = g·Δh/c² (weak) or (1 - √(1 - Rs/r)) (strong)
  clockRateRatio: number; // dτ/dt
  dailyOffsetNs: number; // nanoseconds/day
  dailyOffsetUs: number; // microseconds/day
  nistDetectabilityFactor: number; // ratio vs NIST 10⁻¹⁸ optical clock floor
  oneHourFarObserverMinutes: number; // elapsed local minutes when 60 min pass far away
  summaryText: string;
}

const G_EARTH_SURFACE = 9.80665; // m/s²
const C_LIGHT = 299_792_458; // m/s
const SECONDS_PER_DAY = 86_400;
const NIST_CLOCK_FLOOR = 1e-18;

export function computeGravitationalTimeDilation(
  input: GravitationalTimeDilationInput
): GravitationalTimeDilationResult {
  if (input.presetId === 'gps_orbit') {
    // GPS altitude 20,200 km: GR (+45.85 μs/day) - SR (-7.21 μs/day) = +38.64 μs/day net
    const dailyOffsetUs = 38.64;
    const dailyOffsetNs = dailyOffsetUs * 1000;
    const fractionalShift = (dailyOffsetUs * 1e-6) / SECONDS_PER_DAY;
    return {
      regime: 'weak_field',
      fractionalShift,
      clockRateRatio: 1 + fractionalShift,
      dailyOffsetNs,
      dailyOffsetUs,
      nistDetectabilityFactor: fractionalShift / NIST_CLOCK_FLOOR,
      oneHourFarObserverMinutes: 60 * (1 + fractionalShift),
      summaryText:
        'Orbit GPS (20.200 km): efek gravitasi (+45,85 μs/hari) dikurangi dilatasi kecepatan orbit (−7,21 μs/hari) menghasilkan selisih bersih +38,64 μs/hari (~11 km/hari jika tidak dikoreksi).',
    };
  }

  if (input.presetId === 'black_hole') {
    const safeRatio = Math.max(1.01, input.rsRatio ?? 1.5);
    const clockRateRatio = Math.sqrt(1 - 1 / safeRatio);
    const fractionalShift = 1 - clockRateRatio;
    const dailyOffsetNs = fractionalShift * SECONDS_PER_DAY * 1e9;
    const dailyOffsetUs = dailyOffsetNs / 1000;
    const oneHourFarObserverMinutes = 60 * clockRateRatio;
    return {
      regime: 'strong_field',
      fractionalShift,
      clockRateRatio,
      dailyOffsetNs,
      dailyOffsetUs,
      nistDetectabilityFactor: fractionalShift / NIST_CLOCK_FLOOR,
      oneHourFarObserverMinutes,
      summaryText: `Pada jarak r = ${safeRatio.toFixed(2)} R_s dari Lubang Hitam, jam lokal berdetak ${(clockRateRatio * 100).toFixed(1)}% dari laju jam pengamat jauh (60 menit di jauh = ${oneHourFarObserverMinutes.toFixed(1)} menit di dekat horizon).`,
    };
  }

  // Weak-field Earth elevation (default: Boulder 1,655 m vs Mount Blue Sky 4,326 m => Δh = 2,671 m)
  const deltaH = Math.max(0, input.elevationDeltaM ?? 2671);
  const fractionalShift = (G_EARTH_SURFACE * deltaH) / (C_LIGHT * C_LIGHT);
  const dailyOffsetNs = fractionalShift * SECONDS_PER_DAY * 1e9;
  const dailyOffsetUs = dailyOffsetNs / 1000;
  return {
    regime: 'weak_field',
    fractionalShift,
    clockRateRatio: 1 + fractionalShift,
    dailyOffsetNs,
    dailyOffsetUs,
    nistDetectabilityFactor: fractionalShift / NIST_CLOCK_FLOOR,
    oneHourFarObserverMinutes: 60 * (1 + fractionalShift),
    summaryText: `Pada Δh = ${deltaH.toLocaleString('id-ID')} m, jam di puncak berdetak lebih cepat ${dailyOffsetNs.toFixed(2)} ns/hari (Δf/f ≈ ${fractionalShift.toExponential(2)}), sekitar ${(fractionalShift / NIST_CLOCK_FLOOR).toExponential(1)}× di atas batas sensitivitas Jam Atom Optik NIST (10⁻¹⁸).`,
  };
}

// ============================================================================
// ALL 18 VERIFIED CLICKABLE REFERENCES (6 VIDEOS + 12 PEER-REVIEWED PAPERS)
// ============================================================================
export interface GravityReferenceItem {
  id: string;
  kind: 'video' | 'paper';
  creator: string;
  year: string;
  title: string;
  venue: string;
  url: string;
}

export const GRAVITY_REFERENCES: GravityReferenceItem[] = [
  // 6 Verified YouTube Educational & Astrophysics Videos
  {
    id: 'mr-physik-warp-math',
    kind: 'video',
    creator: 'Mr. Physik Advanced',
    year: '2026',
    title: "Deriving the Warp Drive: The Math Behind Alcubierre's Bubble",
    venue: 'YouTube · Derivasi Metrik Alcubierre & Tensor Einstein',
    url: 'https://www.youtube.com/watch?v=88dQQCY4CVU',
  },
  {
    id: 'mr-physik-what-is-warp',
    kind: 'video',
    creator: 'Mr. Physik',
    year: '2026',
    title: 'What is Warp Drive?',
    venue: 'YouTube · Fisika Gelembung Warp, Energi & Paradoks Kausalitas',
    url: 'https://www.youtube.com/watch?v=8StgrfJUGf4',
  },
  {
    id: 'mr-physik-what-is-space',
    kind: 'video',
    creator: 'Mr. Physik',
    year: '2026',
    title: 'But What Is SPACE?',
    venue: 'YouTube · Newton → Leibniz → Einstein → QFT → AdS/CFT & ER=EPR',
    url: 'https://www.youtube.com/watch?v=qUtPm1eR7hQ',
  },
  {
    id: 'veritasium-2026-relativity',
    kind: 'video',
    creator: 'Veritasium',
    year: '2026',
    title: 'Relativity is so much weirder than we thought...',
    venue: 'YouTube · Eksperimen Jam Atom Optik NIST & Gunung Blue Sky',
    url: 'https://www.youtube.com/watch?v=eyZEqSPeMwg',
  },
  {
    id: 'veritasium-2025-ftl',
    kind: 'video',
    creator: 'Veritasium',
    year: '2025',
    title: 'There Is Something Faster Than Light',
    venue: 'YouTube · Kecepatan Fase, Kausalitas & Batas Informasi Relativitas',
    url: 'https://www.youtube.com/watch?v=NIk_0AW5hFU',
  },
  {
    id: 'hossenfelder-2025-warp',
    kind: 'video',
    creator: 'Sabine Hossenfelder',
    year: '2025',
    title: 'Former NASA Scientist Publishes Plan to Engineer Warp Drive',
    venue: 'YouTube · Analisis Kritis Desain Warp Drive Diskrit Harold White',
    url: 'https://www.youtube.com/watch?v=BlfeDPMLQ8I',
  },

  // 12 Peer-Reviewed Key Papers
  {
    id: 'alcubierre-1994',
    kind: 'paper',
    creator: 'Miguel Alcubierre',
    year: '1994',
    title: 'The warp drive: hyper-fast travel within general relativity',
    venue: 'Classical and Quantum Gravity, 11(5), L73–L77',
    url: 'https://doi.org/10.1088/0264-9381/11/5/001',
  },
  {
    id: 'everett-1996',
    kind: 'paper',
    creator: 'Allen E. Everett',
    year: '1996',
    title: 'Warp drive and causality',
    venue: 'Physical Review D, 53(12), 7365–7368 (Closed Timelike Curves)',
    url: 'https://doi.org/10.1103/PhysRevD.53.7365',
  },
  {
    id: 'pfenning-ford-1997',
    kind: 'paper',
    creator: 'M. J. Pfenning & L. H. Ford',
    year: '1997',
    title: 'The unphysical nature of "Warp Drive"',
    venue: 'Classical and Quantum Gravity, 14(7), 1743–1751 (Quantum Inequalities)',
    url: 'https://doi.org/10.1088/0264-9381/14/7/011',
  },
  {
    id: 'maldacena-1997',
    kind: 'paper',
    creator: 'Juan Maldacena',
    year: '1997',
    title: 'The Large-N Limit of Superconformal Field Theories and Supergravity',
    venue: 'Adv. Theor. Math. Phys. 2 (1998) · Korespondensi Holografik AdS/CFT',
    url: 'https://arxiv.org/abs/hep-th/9711200',
  },
  {
    id: 'van-den-broeck-1999',
    kind: 'paper',
    creator: 'Chris Van Den Broeck',
    year: '1999',
    title: 'A "warp drive" with more reasonable total energy requirements',
    venue: 'Classical and Quantum Gravity, 16(12), 3973–3979',
    url: 'https://doi.org/10.1088/0264-9381/16/12/314',
  },
  {
    id: 'natario-2002',
    kind: 'paper',
    creator: 'José Natário',
    year: '2002',
    title: 'Warp drive with zero expansion',
    venue: 'Classical and Quantum Gravity, 19(6), 1157–1165 (θ = 0)',
    url: 'https://doi.org/10.1088/0264-9381/19/6/308',
  },
  {
    id: 'finazzi-2009',
    kind: 'paper',
    creator: 'S. Finazzi, S. Liberati & C. Barceló',
    year: '2009',
    title: 'Semiclassical instability of dynamical warp drives',
    venue: 'Physical Review D, 79(12), 124017 (Radiasi Hawking Horizon)',
    url: 'https://doi.org/10.1103/PhysRevD.79.124017',
  },
  {
    id: 'bobrick-martire-2021',
    kind: 'paper',
    creator: 'Alexey Bobrick & Gianni Martire',
    year: '2021',
    title: 'Introducing physical warp drives',
    venue: 'Classical and Quantum Gravity, 38(10), 105009 (Applied Physics)',
    url: 'https://doi.org/10.1088/1361-6382/abdf6e',
  },
  {
    id: 'santiago-schuster-visser-2022',
    kind: 'paper',
    creator: 'J. Santiago, S. Schuster & M. Visser',
    year: '2022',
    title: 'Generic warp drives violate the null energy condition',
    venue: 'Physical Review D, 105(6), 064038',
    url: 'https://doi.org/10.1103/PhysRevD.105.064038',
  },
  {
    id: 'fuchs-2024',
    kind: 'paper',
    creator: 'J. Fuchs, C. Helmerich, A. Bobrick, L. Sellers, B. Melcher & G. Martire',
    year: '2024',
    title: 'Constant velocity physical warp drive solution',
    venue: 'Classical and Quantum Gravity, 41(9), 095013 (Warp Factory)',
    url: 'https://doi.org/10.1088/1361-6382/ad26aa',
  },
  {
    id: 'clough-2024',
    kind: 'paper',
    creator: 'Katy Clough, Tim Dietrich & Sebastian Khan',
    year: '2024',
    title: 'What no one has seen before: gravitational waveforms from warp drive collapse',
    venue: 'The Open Journal of Astrophysics, 7 (Relativitas Numerik GW)',
    url: 'https://arxiv.org/abs/2406.02466',
  },
  {
    id: 'shoshany-snodgrass-2024',
    kind: 'paper',
    creator: 'Barak Shoshany & Ben Snodgrass',
    year: '2024',
    title: 'Warp drives and closed timelike curves in general relativity',
    venue: 'Physical Review D / arXiv:2405.05315 (Analisis Kausalitas & CTC)',
    url: 'https://arxiv.org/abs/2405.05315',
  },
];

type GravityTheoryTabId = 'time' | 'alcubierre' | 'history' | 'space' | 'stars';

export interface GravityTheorySectionProps {
  warpParams?: WarpSimParams;
  onWarpParamsChange?: (patch: Partial<WarpSimParams>) => void;
}

export const GravityTheorySection: React.FC<GravityTheorySectionProps> = ({
  warpParams,
  onWarpParamsChange,
}) => {
  const [activeTab, setActiveTab] = useState<GravityTheoryTabId>('time');

  // Local fallback if GravityTheorySection is rendered standalone without lifted warp state
  const [localWarp, setLocalWarp] = useState<WarpSimParams>(DEFAULT_WARP_PARAMS);
  const effectiveWarp = warpParams ?? localWarp;
  const updateWarp = (patch: Partial<WarpSimParams>) => {
    if (onWarpParamsChange) {
      onWarpParamsChange(patch);
    } else {
      setLocalWarp((prev) => ({ ...prev, ...patch }));
    }
  };

  // Tab 1 interactive state: Lorentz factor v/c + Gravitational Time Dilation preset
  const [betaSlider, setBetaSlider] = useState<number>(0.82);
  const [tdPreset, setTdPreset] = useState<TimeDilationPresetId>('nist_blue_sky');
  const [elevationDeltaM, setElevationDeltaM] = useState<number>(2671);
  const [rsRatio, setRsRatio] = useState<number>(1.5);

  const lorentzGamma = useMemo(() => computeLorentzFactor(betaSlider), [betaSlider]);
  const tdResult = useMemo(
    () =>
      computeGravitationalTimeDilation({
        presetId: tdPreset,
        elevationDeltaM,
        rsRatio,
      }),
    [tdPreset, elevationDeltaM, rsRatio]
  );

  // Precompute Lorentz Curve SVG polyline points (β from 0 to 0.985, clamped γ ≤ 6.0)
  const lorentzPlot = useMemo(() => {
    const x0 = 56;
    const x1 = 384;
    const yBottom = 166;
    const yTop = 26;
    const maxGamma = 6.0;
    const pts: string[] = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const b = (i / steps) * 0.985;
      const g = Math.min(maxGamma, computeLorentzFactor(b));
      const px = x0 + b * (x1 - x0);
      const py = yBottom - ((g - 1) / (maxGamma - 1)) * (yBottom - yTop);
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    const clampedBeta = Math.min(0.985, Math.max(0, betaSlider));
    const curG = Math.min(maxGamma, computeLorentzFactor(clampedBeta));
    const curX = x0 + clampedBeta * (x1 - x0);
    const curY = yBottom - ((curG - 1) / (maxGamma - 1)) * (yBottom - yTop);
    return { polyline: pts.join(' '), curX, curY, x0, x1, yBottom, yTop };
  }, [betaSlider]);

  // Precompute Tab 2 Alcubierre f(r_s) & θ(x) Live-Synced SVG Curve Plots
  const alcubierrePlots = useMemo(() => {
    const R = effectiveWarp.radiusR;
    const sigma = effectiveWarp.sharpnessSigma;

    // 1. f(r_s) for r_s in [0, 7]
    const fX0 = 52;
    const fX1 = 356;
    const fY0 = 148;
    const fY1 = 28;
    const fPts: string[] = [];
    for (let i = 0; i <= 70; i++) {
      const r = (i / 70) * 7.0;
      const val = evaluateAlcubierreShape(r, R, sigma);
      const px = fX0 + (r / 7.0) * (fX1 - fX0);
      const py = fY0 - val * (fY0 - fY1);
      fPts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    const rLineX = fX0 + (R / 7.0) * (fX1 - fX0);

    // 2. θ(x) along travel axis x in [-7, +7] (y=0, z=0)
    const tX0 = 52;
    const tX1 = 356;
    const tYMid = 88;
    const tHalfH = 56;
    const rawSamples: Array<{ x: number; theta: number }> = [];
    let maxAbs = 0.2;
    for (let i = 0; i <= 90; i++) {
      const x = -7.0 + (i / 90) * 14.0;
      const th = evaluateAlcubierreExpansionTheta(x, 0, 0, 1.0, R, sigma);
      rawSamples.push({ x, theta: th });
      if (Math.abs(th) > maxAbs) maxAbs = Math.abs(th);
    }
    const tPts: string[] = rawSamples.map((s) => {
      const px = tX0 + ((s.x + 7.0) / 14.0) * (tX1 - tX0);
      const py = tYMid - (s.theta / maxAbs) * tHalfH;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    });

    return {
      fPolyline: fPts.join(' '),
      rLineX,
      tPolyline: tPts.join(' '),
      maxAbsTheta: maxAbs,
    };
  }, [effectiveWarp.radiusR, effectiveWarp.sharpnessSigma]);

  const videos = useMemo(() => GRAVITY_REFERENCES.filter((r) => r.kind === 'video'), []);
  const papers = useMemo(() => GRAVITY_REFERENCES.filter((r) => r.kind === 'paper'), []);

  return (
    <div className="space-y-5">
      {/* Crisp 5-Tab Navigation Bar */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-slate-950/85 border border-white/10">
        {(
          [
            { id: 'time', label: '1. Dilatasi Waktu, c & NIST', icon: Clock },
            { id: 'alcubierre', label: '2. Derivasi Metrik Alcubierre', icon: Sigma },
            { id: 'history', label: '3. Riset Warp 1994–2025 & Kausalitas', icon: Rocket },
            { id: 'space', label: '4. Apa Itu Ruang?', icon: Globe2 },
            { id: 'stars', label: '5. Evolusi Bintang & 18 Referensi', icon: BookOpen },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#F59E0B] text-slate-950 font-bold shadow-sm'
                  : 'text-[#CBD5E1] hover:text-white hover:bg-white/8'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: DILATASI WAKTU, KECEPATAN CAHAYA (c) & JAM ATOM OPTIK NIST     */}
      {/* ===================================================================== */}
      {activeTab === 'time' && (
        <div className="space-y-5">
          {/* Row A: Lorentz Factor γ(v) Interactive Chart + Relativistic Intuition */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                    Grafik Faktor Lorentz γ = 1 / √(1 − v²/c²) vs. Kecepatan Cahaya (c)
                  </h4>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Saat kecepatan mendekati c, waktu melambat drastis dan energi kinetik menuju tak hingga.
                  </p>
                </div>
                <div className="font-mono tabular-nums text-xs font-bold text-[#38BDF8] bg-[#38BDF8]/12 border border-[#38BDF8]/35 px-2.5 py-1 rounded-lg">
                  v = {betaSlider.toFixed(2)}c · γ = {lorentzGamma.toFixed(2)}×
                </div>
              </div>

              <svg viewBox="0 0 420 202" className="w-full h-auto block">
                <defs>
                  <linearGradient id="lorentzFill" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#FB7185" stopOpacity="0.34" />
                  </linearGradient>
                </defs>
                {/* Gridlines */}
                {[1, 2, 3, 4, 5, 6].map((gTick) => {
                  const y = 166 - ((gTick - 1) / 5) * 140;
                  return (
                    <g key={gTick}>
                      <line x1="56" y1={y} x2="384" y2={y} stroke="#1E293B" strokeWidth="1" />
                      <text
                        x="46"
                        y={y + 4}
                        textAnchor="end"
                        fill="#94A3B8"
                        fontSize="10"
                        fontFamily="ui-monospace, monospace"
                      >
                        {gTick}×
                      </text>
                    </g>
                  );
                })}
                {/* Vertical asymptote at v = c */}
                <line
                  x1="384"
                  y1="22"
                  x2="384"
                  y2="166"
                  stroke="#FB7185"
                  strokeWidth="1.6"
                  strokeDasharray="5 4"
                />
                <text
                  x="378"
                  y="18"
                  textAnchor="end"
                  fill="#FDA4AF"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="ui-monospace, monospace"
                >
                  Asimtot v = c (γ → ∞)
                </text>

                {/* Axes */}
                <line x1="56" y1="166" x2="394" y2="166" stroke="#64748B" strokeWidth="1.5" />
                <line x1="56" y1="22" x2="56" y2="166" stroke="#64748B" strokeWidth="1.5" />

                {/* X-axis ticks */}
                {[0, 0.25, 0.5, 0.75, 1.0].map((b) => {
                  const x = 56 + b * 328;
                  return (
                    <text
                      key={b}
                      x={x}
                      y="182"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="ui-monospace, monospace"
                    >
                      {b === 1 ? '1.0c' : `${b.toFixed(2)}c`}
                    </text>
                  );
                })}
                <text
                  x="220"
                  y="197"
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="10"
                  fontWeight="600"
                >
                  Fraksi Kecepatan Cahaya (β = v / c)
                </text>
                <text
                  x="16"
                  y="98"
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="10"
                  fontWeight="600"
                  transform="rotate(-90 16 98)"
                >
                  Faktor Lorentz (γ)
                </text>

                {/* Curve */}
                <polyline
                  points={lorentzPlot.polyline}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Active Interactive Marker */}
                <line
                  x1={lorentzPlot.curX}
                  y1={lorentzPlot.curY}
                  x2={lorentzPlot.curX}
                  y2="166"
                  stroke="#F59E0B"
                  strokeWidth="1.3"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={lorentzPlot.curX}
                  cy={lorentzPlot.curY}
                  r="5.5"
                  fill="#F59E0B"
                  stroke="#020617"
                  strokeWidth="2"
                />
              </svg>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1]">Uji Kecepatan Pesawat Konvensional (v / c)</span>
                  <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                    {(betaSlider * 100).toFixed(1)}% c · 1 jam pesawat = {lorentzGamma.toFixed(2)} jam di Bumi
                  </span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={0.985}
                  step={0.005}
                  value={betaSlider}
                  onChange={(e) => setBetaSlider(Number(e.target.value))}
                  className="w-full accent-[#F59E0B] cursor-pointer"
                />
              </div>
            </div>

            {/* Right: Veritasium 2025-2026 & NIST Mount Blue Sky Optical Clock */}
            <div className="xl:col-span-5 rounded-xl bg-slate-950/85 border border-white/10 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-[#FDE68A]">
                  <Sparkles className="w-4 h-4 text-[#F59E0B]" />
                  <span>Temuan Relativitas Modern (Veritasium 2025–2026 &amp; NIST)</span>
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Dalam Relativitas Umum Einstein, penyebab dominan mengapa apel jatuh ke Bumi bukanlah
                  sekadar &ldquo;lekukan trampolin 2D&rdquo;, melainkan{' '}
                  <strong className="text-[#F4F1EA]">Gradien Dilatasi Waktu Gravitasi</strong>: waktu
                  berdetak sedikit lebih lambat di bagian kaki daripada di kepala, sehingga garis dunia
                  benda secara alami membelok ke arah Bumi.
                </p>

                <div className="rounded-xl bg-slate-900/80 border border-[#38BDF8]/30 p-3.5 space-y-2">
                  <div className="font-display text-xs font-bold text-[#7DD3FC]">
                    Jam Atom Optik Ytterbium NIST (Akurasi 10⁻¹⁸)
                  </div>
                  <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                    Menggunakan laser <strong className="text-white">Optical Frequency Comb</strong>{' '}
                    (Hadiah Nobel Fisika 2005: Theodor Hänsch &amp; John Hall), tim NIST membandingkan
                    jam optik di laboratorium Boulder (~1.655 m) dengan puncak{' '}
                    <strong className="text-[#FDE68A]">Gunung Blue Sky (4.326 m)</strong> untuk mengukur
                    pergeseran waktu skala sub-sentimeter sekaligus menguji pertemuan Relativitas Umum
                    dan superposisi kuantum.
                  </p>
                </div>

                <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3.5 space-y-1">
                  <div className="font-mono text-xs font-bold text-[#F59E0B]">
                    Δf / f ≈ g · Δh / c²   |   dτ / dt = √(1 − R_s / r)
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Medan lemah di Bumi (kiri) vs. metrik Schwarzschild dekat lubang hitam (kanan).
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Row B: Interactive Gravitational Time Dilation Calculator */}
          <div className="rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                  Kalkulator Dilatasi Waktu Gravitasi Interaktif
                </h4>
                <p className="text-xs text-[#94A3B8]">
                  Bandingkan eksperimen Gunung Blue Sky NIST, satelit navigasi GPS, hingga tepi Cakrawala Peristiwa Lubang Hitam.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'nist_blue_sky', label: 'NIST Boulder vs. Mt. Blue Sky' },
                    { id: 'gps_orbit', label: 'Orbit Satelit GPS (20.200 km)' },
                    { id: 'black_hole', label: 'Dekat Lubang Hitam (r / R_s)' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTdPreset(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      tdPreset === p.id
                        ? 'bg-[#38BDF8]/22 border-[#38BDF8]/70 text-white'
                        : 'bg-slate-900/75 border-white/10 text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {tdPreset === 'nist_blue_sky' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1]">Selisih Ketinggian (Δh)</span>
                  <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                    {elevationDeltaM.toLocaleString('id-ID')} meter
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={9000}
                  step={10}
                  value={elevationDeltaM}
                  onChange={(e) => setElevationDeltaM(Number(e.target.value))}
                  className="w-full accent-[#38BDF8] cursor-pointer"
                />
                <div className="flex justify-between text-[10.5px] font-mono text-[#94A3B8]">
                  <span>1 m (Lab NIST)</span>
                  <span>2.671 m (Boulder → Mt. Blue Sky)</span>
                  <span>8.849 m (Everest)</span>
                </div>
              </div>
            )}

            {tdPreset === 'black_hole' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1]">Jarak Radial dari Lubang Hitam (r / R_s)</span>
                  <span className="font-mono tabular-nums font-bold text-[#FB7185]">
                    r = {rsRatio.toFixed(2)} R_s
                  </span>
                </div>
                <input
                  type="range"
                  min={1.05}
                  max={10.0}
                  step={0.05}
                  value={rsRatio}
                  onChange={(e) => setRsRatio(Number(e.target.value))}
                  className="w-full accent-[#FB7185] cursor-pointer"
                />
                <div className="flex justify-between text-[10.5px] font-mono text-[#94A3B8]">
                  <span>1.05 R_s (Tepi Horizon)</span>
                  <span>1.50 R_s (Bola Foton)</span>
                  <span>10.0 R_s (Orbit Jauh)</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3.5">
                <div className="text-[11px] text-[#94A3B8]">Pergeseran Fraksional (Δf / f)</div>
                <div className="font-mono tabular-nums text-base font-bold text-[#38BDF8] mt-0.5">
                  {tdResult.fractionalShift.toExponential(2)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3.5">
                <div className="text-[11px] text-[#94A3B8]">Selisih Jam per Hari</div>
                <div className="font-mono tabular-nums text-base font-bold text-[#FDE68A] mt-0.5">
                  {tdResult.regime === 'strong_field'
                    ? `${tdResult.oneHourFarObserverMinutes.toFixed(1)} mnt / 60 mnt`
                    : tdResult.dailyOffsetUs >= 1
                      ? `+${tdResult.dailyOffsetUs.toFixed(2)} μs/hari`
                      : `+${tdResult.dailyOffsetNs.toFixed(2)} ns/hari`}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3.5">
                <div className="text-[11px] text-[#94A3B8]">Rasio Laju Waktu (dτ / dt)</div>
                <div className="font-mono tabular-nums text-base font-bold text-[#34D399] mt-0.5">
                  {tdResult.regime === 'strong_field'
                    ? `${(tdResult.clockRateRatio * 100).toFixed(2)}%`
                    : `1 + ${tdResult.fractionalShift.toExponential(2)}`}
                </div>
              </div>
            </div>

            <p className="text-xs text-[#CBD5E1] leading-relaxed">{tdResult.summaryText}</p>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: DERIVASI MATEMATIKA ALCUBIERRE (STEP-BY-STEP RIVER METRIC)     */}
      {/* ===================================================================== */}
      {activeTab === 'alcubierre' && (
        <div className="space-y-5">
          {/* 5 Step-by-Step Derivation Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {[
              {
                step: 'Langkah 1',
                title: 'Minkowski Datar',
                formula: 'ds² = −c²dt² + dx² + dy² + dz²',
                color: '#38BDF8',
                desc: 'Ruang-waktu datar relativitas khusus (Pythagoras 4D): tidak ada gravitasi, kecepatan dibatasi kerucut cahaya 45°.',
              },
              {
                step: 'Langkah 2',
                title: 'Metrik Sungai (River)',
                formula: 'ds² = −dt² + (dx − v_s f(r_s) dt)² + dy² + dz²',
                color: '#34D399',
                desc: 'Alcubierre (1994) menambahkan vektor geser βˣ = v_s·f(r_s) sehingga "sungai ruang" mengalir membawa kapal berkecepatan v_s.',
              },
              {
                step: 'Langkah 3',
                title: 'Fungsi Top-Hat f(r_s)',
                formula: 'f(r_s) = [tanh(σ(r_s+R)) − tanh(σ(r_s−R))] / 2tanh(σR)',
                color: '#F59E0B',
                desc: 'Bernilai ≈ 1 di dalam gelembung tenang (r_s < R, 0 G, dτ = dt) dan jatuh mulus ke 0 di luar gelembung.',
              },
              {
                step: 'Langkah 4',
                title: 'Skalar Ekspansi θ(x)',
                formula: 'θ = v_s · (x / r_s) · (df / dr_s)',
                color: '#A78BFA',
                desc: 'Di depan (x > 0): θ < 0 (ruang berkontraksi); di belakang (x < 0): θ > 0 (ruang berekspansi).',
              },
              {
                step: 'Langkah 5',
                title: 'Energi Geser Ekuator',
                formula: 'ρ = −(v_s² / 32π) · [(y²+z²)/r_s²] · (df/dr_s)²',
                color: '#FB7185',
                desc: 'Dari tensor Einstein G_μν = 8πT_μν: rapat energi selalu ≤ 0, nol di sumbu depan, dan memuncak di cincin ekuator (y²+z²).',
              },
            ].map((card) => (
              <div
                key={card.step}
                className="rounded-xl bg-slate-950/85 border border-white/10 p-4 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="font-mono text-[10.5px] font-bold" style={{ color: card.color }}>
                    {card.step}
                  </div>
                  <div className="font-display text-xs font-bold text-[#F4F1EA]">{card.title}</div>
                  <div
                    className="rounded-lg bg-slate-900/90 border border-white/10 px-2.5 py-2 font-mono text-[10.5px] font-bold break-words leading-snug"
                    style={{ color: card.color }}
                  >
                    {card.formula}
                  </div>
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>

          {/* Live-Synced Interactive f(r_s) & θ(x) Dual Curve Plot */}
          <div className="rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                  Plot Interaktif f(r_s) &amp; Skalar Ekspansi θ(x) — Sinkron Live dengan Simulator 3D Warp
                </h4>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Geser radius gelembung <span className="font-mono text-[#34D399]">R</span> dan ketajaman dinding{' '}
                  <span className="font-mono text-[#FB7185]">σ</span> untuk melihat penajaman dinding metrik secara real-time.
                </p>
              </div>
              <div className="font-mono tabular-nums text-xs font-bold text-[#FDE68A] bg-[#F59E0B]/15 border border-[#F59E0B]/35 px-3 py-1 rounded-lg">
                R = {effectiveWarp.radiusR.toFixed(2)} · σ = {effectiveWarp.sharpnessSigma.toFixed(2)} · |θ|_max ={' '}
                {alcubierrePlots.maxAbsTheta.toFixed(2)}
              </div>
            </div>

            {/* Dual Sliders Synced with 3D Space Warp Simulator */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3.5 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#F4F1EA]">Radius Gelembung (R)</span>
                  <span className="font-mono tabular-nums font-bold text-[#34D399]">
                    {effectiveWarp.radiusR.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={1.6}
                  max={5.0}
                  step={0.1}
                  value={effectiveWarp.radiusR}
                  onChange={(e) => updateWarp({ radiusR: Number(e.target.value) })}
                  className="w-full accent-[#34D399] cursor-pointer"
                />
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3.5 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#F4F1EA]">Ketajaman Dinding (σ)</span>
                  <span className="font-mono tabular-nums font-bold text-[#FB7185]">
                    {effectiveWarp.sharpnessSigma.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={4.0}
                  step={0.1}
                  value={effectiveWarp.sharpnessSigma}
                  onChange={(e) => updateWarp({ sharpnessSigma: Number(e.target.value) })}
                  className="w-full accent-[#FB7185] cursor-pointer"
                />
              </div>
            </div>

            {/* Side-by-Side Zero-Overlap SVG Plots */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Plot 1: f(r_s) */}
              <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4 space-y-2">
                <div className="text-xs font-mono font-bold text-[#34D399]">
                  1. Fungsi Bentuk Top-Hat f(r_s)
                </div>
                <svg viewBox="0 0 388 182" className="w-full h-auto block">
                  {/* Gridlines */}
                  {[0, 0.5, 1.0].map((v) => {
                    const y = 148 - v * 120;
                    return (
                      <g key={v}>
                        <line x1="52" y1={y} x2="356" y2={y} stroke="#1E293B" strokeWidth="1" />
                        <text
                          x="44"
                          y={y + 4}
                          textAnchor="end"
                          fill="#94A3B8"
                          fontSize="10"
                          fontFamily="ui-monospace, monospace"
                        >
                          {v.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                  {/* Vertical R marker */}
                  <line
                    x1={alcubierrePlots.rLineX}
                    y1="24"
                    x2={alcubierrePlots.rLineX}
                    y2="148"
                    stroke="#F59E0B"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <text
                    x={Math.min(340, alcubierrePlots.rLineX + 6)}
                    y="38"
                    fill="#FDE68A"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="ui-monospace, monospace"
                  >
                    r = R ({effectiveWarp.radiusR.toFixed(1)})
                  </text>

                  {/* Axes */}
                  <line x1="52" y1="148" x2="364" y2="148" stroke="#64748B" strokeWidth="1.5" />
                  <line x1="52" y1="22" x2="52" y2="148" stroke="#64748B" strokeWidth="1.5" />

                  <polyline
                    points={alcubierrePlots.fPolyline}
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />

                  <text x="52" y="166" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
                    0 (Kapal)
                  </text>
                  <text x="356" y="166" textAnchor="end" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
                    r_s = 7.0 (Ruang Jauh)
                  </text>
                </svg>
              </div>

              {/* Plot 2: θ(x) */}
              <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4 space-y-2">
                <div className="text-xs font-mono font-bold text-[#38BDF8]">
                  2. Skalar Ekspansi θ(x) · Belakang (+Ekspansi) vs Depan (−Kontraksi)
                </div>
                <svg viewBox="0 0 388 182" className="w-full h-auto block">
                  {/* Zero baseline & center ship axis */}
                  <line x1="52" y1="88" x2="364" y2="88" stroke="#475569" strokeWidth="1.4" />
                  <line
                    x1="204"
                    y1="22"
                    x2="204"
                    y2="154"
                    stroke="#64748B"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />

                  <text x="60" y="34" fill="#FB923C" fontSize="10" fontWeight="700">
                    Belakang (−x): Ekspansi (θ &gt; 0)
                  </text>
                  <text x="354" y="148" textAnchor="end" fill="#38BDF8" fontSize="10" fontWeight="700">
                    Depan (+x): Kontraksi (θ &lt; 0)
                  </text>

                  <polyline
                    points={alcubierrePlots.tPolyline}
                    fill="none"
                    stroke="#A78BFA"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />

                  <text x="52" y="170" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
                    x = −7
                  </text>
                  <text x="204" y="170" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace">
                    0 (Kapal)
                  </text>
                  <text x="356" y="170" textAnchor="end" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
                    x = +7
                  </text>
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: SEJARAH RISET WARP DRIVE (1994–2025) & PARADOKS KAUSALITAS     */}
      {/* ===================================================================== */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          {/* Log-Scale Energy Reduction Chart (60+ Orders of Magnitude) */}
          <div className="rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                  Grafik Skala Logaritmik Penurunan Energi Warp Drive (1997–2024 · &gt;60 Orde Besaran)
                </h4>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Dari melampaui massa seluruh alam semesta (10⁶² kg energi negatif) menuju cangkang materi positif biasa sub-luminal (2,4 M_Jupiter).
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono">
                <span className="text-[#FB7185]">■ Energi Negatif (FTL)</span>
                <span className="text-[#34D399]">■ Materi Positif (Sub-Luminal)</span>
              </div>
            </div>

            <svg viewBox="0 0 880 250" className="w-full h-auto block">
              {/* Vertical log10 gridlines */}
              {[0, 15, 30, 45, 60].map((exp) => {
                const x = 198 + (exp / 66) * 405;
                return (
                  <g key={exp}>
                    <line x1={x} y1="18" x2={x} y2="205" stroke="#1E293B" strokeWidth="1" />
                    <text
                      x={x}
                      y="224"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10.5"
                      fontFamily="ui-monospace, monospace"
                    >
                      10^{exp} kg
                    </text>
                  </g>
                );
              })}

              {WARP_ENERGY_HISTORY.map((item, idx) => {
                const y = 26 + idx * 36;
                const barW = Math.max(18, (item.log10Kg / 66) * 405);
                return (
                  <g key={item.id}>
                    <text
                      x="188"
                      y={y + 15}
                      textAnchor="end"
                      fill="#E2E8F0"
                      fontSize="11.5"
                      fontWeight="600"
                    >
                      {item.shortLabel}
                    </text>
                    <rect
                      x="198"
                      y={y + 2}
                      width={barW}
                      height="20"
                      rx="5"
                      fill={item.accentHex}
                      fillOpacity="0.86"
                    />
                    <text
                      x={198 + barW + 10}
                      y={y + 15}
                      fill="#F8FAFC"
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="ui-monospace, monospace"
                    >
                      {item.massEquivalentLabel}
                    </text>
                  </g>
                );
              })}

              <text
                x="440"
                y="243"
                textAnchor="middle"
                fill="#CBD5E1"
                fontSize="10.5"
                fontWeight="600"
              >
                Skala Logaritmik Massa-Energi Ekuivalen — log₁₀(|M| dalam kg)
              </text>
            </svg>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {WARP_ENERGY_HISTORY.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-slate-900/75 border border-white/10 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-[#F4F1EA]">
                      {m.shortLabel}
                    </span>
                    <span className="font-mono text-[10.5px] font-bold" style={{ color: m.accentHex }}>
                      {m.energyType === 'positive' ? 'T₀₀ ≥ 0' : 'T₀₀ < 0'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] leading-relaxed">{m.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Minkowski Light Cone, Causality & Critical Reality Check */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6 rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-3">
              <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                Diagram Kerucut Cahaya Minkowski, Horizon Krasnikov &amp; Risiko CTC
              </h4>
              <svg viewBox="0 0 420 236" className="w-full h-auto block">
                {/* Light Cone shaded region */}
                <polygon points="210,126 112,28 308,28" fill="#38BDF8" fillOpacity="0.14" />
                <polygon points="210,126 112,224 308,224" fill="#38BDF8" fillOpacity="0.08" />

                {/* Axes */}
                <line x1="40" y1="126" x2="386" y2="126" stroke="#64748B" strokeWidth="1.5" />
                <line x1="210" y1="18" x2="210" y2="228" stroke="#64748B" strokeWidth="1.5" />
                <text x="218" y="24" fill="#E2E8F0" fontSize="11" fontWeight="700" fontFamily="ui-monospace, monospace">
                  ct (Waktu)
                </text>
                <text x="382" y="142" textAnchor="end" fill="#E2E8F0" fontSize="11" fontWeight="700" fontFamily="ui-monospace, monospace">
                  x (Ruang)
                </text>

                {/* 45° Light Cone Edges */}
                <line x1="112" y1="28" x2="308" y2="224" stroke="#38BDF8" strokeWidth="2" strokeDasharray="5 3" />
                <line x1="308" y1="28" x2="112" y2="224" stroke="#38BDF8" strokeWidth="2" strokeDasharray="5 3" />
                <text x="314" y="38" fill="#7DD3FC" fontSize="10" fontWeight="700">
                  Cahaya (45°, v = c)
                </text>

                {/* Sub-luminal worldline (inside cone) */}
                <path
                  d="M 210 126 Q 226 84 246 34"
                  fill="none"
                  stroke="#34D399"
                  strokeWidth="2.8"
                />
                <text x="242" y="56" fill="#34D399" fontSize="10" fontWeight="700">
                  Sub-Luminal (Aman)
                </text>

                {/* FTL Warp worldline (outside cone -> spacelike -> CTC risk) */}
                <path
                  d="M 210 126 Q 285 112 364 84"
                  fill="none"
                  stroke="#FB7185"
                  strokeWidth="2.8"
                />
                <circle cx="364" cy="84" r="4.5" fill="#FB7185" />
                <text x="366" y="74" textAnchor="end" fill="#FDA4AF" fontSize="10" fontWeight="700">
                  FTL Warp (Di Luar Kerucut · Risiko CTC)
                </text>

                {/* Origin event */}
                <circle cx="210" cy="126" r="5" fill="#FDE047" />
                <text x="198" y="144" textAnchor="end" fill="#FDE68A" fontSize="10" fontWeight="700">
                  Di Sini &amp; Kini
                </text>
              </svg>
            </div>

            <div className="xl:col-span-6 rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#FDA4AF]">
                <AlertTriangle className="w-4 h-4 text-[#FB7185]" />
                <span>4 Kendala Fisika Keras &amp; Kritik Ilmiah Modern</span>
              </div>
              <div className="space-y-2.5 text-xs text-[#CBD5E1]">
                <div className="rounded-lg bg-slate-900/75 border border-white/10 p-3">
                  <strong className="text-[#F4F1EA]">1. Horizon Krasnikov &amp; Instabilitas Kuantum (Hiscock / Finazzi et al. 2009):</strong>{' '}
                  Pada v &gt; c, pengemudi tidak bisa mengirim sinyal ke dinding depan; fluktuasi vakum
                  kuantum menumpuk di horizon hingga memicu radiasi Hawking yang dapat menghancurkan gelembung.
                </div>
                <div className="rounded-lg bg-slate-900/75 border border-white/10 p-3">
                  <strong className="text-[#F4F1EA]">2. Pelanggaran Null Energy Condition (Santiago–Schuster–Visser 2022):</strong>{' '}
                  Seluruh kelas warp drive superluminal generik terbukti tetap melanggar kondisi energi nol (NEC).
                </div>
                <div className="rounded-lg bg-slate-900/75 border border-white/10 p-3">
                  <strong className="text-[#F4F1EA]">3. Paradoks Waktu &amp; Closed Timelike Curves (Everett 1996; Shoshany &amp; Snodgrass 2024):</strong>{' '}
                  Dua gelembung FTL berlawanan arah secara matematis memungkinkan sinyal kembali sebelum dikirim.
                </div>
                <div className="rounded-lg bg-slate-900/75 border border-[#F59E0B]/30 p-3">
                  <strong className="text-[#FDE68A]">4. Evaluasi Kritis (Sabine Hossenfelder 2025):</strong>{' '}
                  Desain cincin diskrit baru (seperti proposal Harold White) tetap belum memecahkan sumber energi
                  negatif maupun hukum kekekalan momentum—sehingga warp drive saat ini masih merupakan laboratorium
                  matematika Relativitas Umum, bukan mesin siap bangun.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: APA ITU RUANG? (WHAT IS SPACE? — 5-ERA VISUAL TIMELINE)        */}
      {/* ===================================================================== */}
      {activeTab === 'space' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F4F1EA]">
              <Atom className="w-4 h-4 text-[#A78BFA]" />
              <span>Evolusi Pemahaman Fisika: &ldquo;Apa Sebenarnya Ruang Itu?&rdquo;</span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Sebelum memahami bagaimana ruang bisa dilengkungkan atau dimampatkan oleh warp drive,
              fisika modern menempuh perjalanan 340 tahun—dari wadah kaku tak kasat mata ala Newton hingga
              gagasan ruang emergen yang dirajut oleh keterikatan kuantum (Holografi AdS/CFT &amp; ER = EPR).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5">
            {WHAT_IS_SPACE_ERAS.map((era, idx) => (
              <div
                key={era.id}
                className="rounded-xl bg-slate-950/85 border border-white/10 p-4 flex flex-col justify-between gap-3"
                style={{ borderTopColor: era.accentHex, borderTopWidth: '3px' }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-bold" style={{ color: era.accentHex }}>
                      Era 0{idx + 1}
                    </span>
                    <span className="font-mono text-[10px] text-[#94A3B8]">{era.era}</span>
                  </div>
                  <div className="font-display text-xs font-bold text-[#F4F1EA] leading-snug">
                    {era.conceptTitle}
                  </div>
                  <div className="text-[11px] font-semibold text-[#CBD5E1]">{era.figure}</div>
                  <p className="text-[11.5px] text-[#94A3B8] leading-relaxed">{era.summary}</p>
                </div>

                <div className="rounded-lg bg-slate-900/80 border border-white/8 p-2.5 text-[11px] text-[#CBD5E1] leading-relaxed">
                  <span className="font-semibold text-[#F4F1EA]">Bukti / Eksperimen: </span>
                  {era.experimentOrProof}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: EVOLUSI BINTANG & 18 REFERENSI LENGKAP (6 VIDEO + 12 JURNAL)   */}
      {/* ===================================================================== */}
      {activeTab === 'stars' && (
        <div className="space-y-5">
          {/* Zero-Overlap Stellar Evolution SVG Diagram */}
          <div className="rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-3">
            <div>
              <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                Diagram Evolusi Akhir Bintang Berdasarkan Massa Awal (M☉)
              </h4>
              <p className="text-xs text-[#94A3B8]">
                Uji langsung pada mode <strong className="text-[#FDE68A]">Orbit &amp; Black Hole</strong> di atas dengan
                menggeser massa bintang lalu menekan <strong className="text-white">Picu Supernova</strong>.
              </p>
            </div>

            <svg viewBox="0 0 760 220" className="w-full h-auto block">
              {/* Left node: Main Sequence Star */}
              <circle cx="96" cy="110" r="34" fill="#F59E0B" fillOpacity="0.22" stroke="#FBBF24" strokeWidth="2.5" />
              <circle cx="96" cy="110" r="19" fill="#FDE047" />
              <text x="96" y="166" textAnchor="middle" fill="#F4F1EA" fontSize="12" fontWeight="700">
                Bintang Deret Utama
              </text>
              <text x="96" y="182" textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="ui-monospace, monospace">
                Fusi Hidrogen → Helium
              </text>

              {/* Branch paths */}
              <path d="M 134 95 C 210 95, 220 42, 310 42" fill="none" stroke="#38BDF8" strokeWidth="2.2" />
              <path d="M 134 110 L 310 110" fill="none" stroke="#22D3EE" strokeWidth="2.2" />
              <path d="M 134 125 C 210 125, 220 178, 310 178" fill="none" stroke="#FB7185" strokeWidth="2.2" />

              {/* Branch Mass Labels */}
              <rect x="192" y="25" width="96" height="22" rx="6" fill="#0F172A" stroke="#38BDF8" strokeOpacity="0.6" />
              <text x="240" y="40" textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontWeight="700" fontFamily="ui-monospace, monospace">
                &lt; 8 M☉
              </text>

              <rect x="192" y="99" width="96" height="22" rx="6" fill="#0F172A" stroke="#22D3EE" strokeOpacity="0.6" />
              <text x="240" y="114" textAnchor="middle" fill="#67E8F9" fontSize="10.5" fontWeight="700" fontFamily="ui-monospace, monospace">
                8 – 20 M☉
              </text>

              <rect x="192" y="167" width="96" height="22" rx="6" fill="#0F172A" stroke="#FB7185" strokeOpacity="0.6" />
              <text x="240" y="182" textAnchor="middle" fill="#FDA4AF" fontSize="10.5" fontWeight="700" fontFamily="ui-monospace, monospace">
                &gt; 20 M☉
              </text>

              {/* Outcome 1: White Dwarf */}
              <circle cx="344" cy="42" r="14" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2" />
              <text x="374" y="38" fill="#F4F1EA" fontSize="12" fontWeight="700">
                Nebula Planet → Katai Putih (White Dwarf)
              </text>
              <text x="374" y="54" fill="#94A3B8" fontSize="10.5">
                Batas Chandrasekhar ≤ 1,44 M☉ · Inti karbon-oksigen padat tanpa supernova
              </text>

              {/* Outcome 2: Neutron Star / Pulsar */}
              <circle cx="344" cy="110" r="13" fill="#22D3EE" stroke="#A5F3FC" strokeWidth="2" />
              <line x1="330" y1="90" x2="358" y2="130" stroke="#67E8F9" strokeWidth="2" />
              <text x="374" y="106" fill="#F4F1EA" fontSize="12" fontWeight="700">
                Supernova Tipe II → Bintang Neutron / Pulsar
              </text>
              <text x="374" y="122" fill="#94A3B8" fontSize="10.5">
                Diameter ~20 km · Jet relativistik kutub &amp; rotasi milidetik
              </text>

              {/* Outcome 3: Black Hole */}
              <circle cx="344" cy="178" r="15" fill="#020617" stroke="#FB923C" strokeWidth="2.8" />
              <ellipse cx="344" cy="178" rx="24" ry="7" fill="none" stroke="#F59E0B" strokeWidth="1.6" />
              <text x="374" y="174" fill="#F4F1EA" fontSize="12" fontWeight="700">
                Hipernova → Lubang Hitam (Black Hole)
              </text>
              <text x="374" y="190" fill="#94A3B8" fontSize="10.5">
                Kolaps melewati batas Tolman–Oppenheimer–Volkoff · R_s = 2GM / c²
              </text>
            </svg>
          </div>

          {/* 18 Clickable Scientific & Educational References */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 6 Curated Videos */}
            <div className="lg:col-span-5 rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
                  <PlayCircle className="w-4 h-4 text-[#FB7185]" />
                  <span>Video Edukasi &amp; Derivasi ({videos.length})</span>
                </div>
                <span className="font-mono text-[10.5px] text-[#94A3B8]">YouTube</span>
              </div>

              <div className="space-y-2">
                {videos.map((ref) => (
                  <a
                    key={ref.id}
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl bg-slate-900/75 hover:bg-slate-800/90 border border-white/10 hover:border-[#FB7185]/55 p-3 transition-colors group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono font-bold text-[#FDA4AF]">
                          {ref.creator} ({ref.year})
                        </div>
                        <div className="text-xs font-bold text-[#F4F1EA] group-hover:text-white leading-snug mt-0.5">
                          {ref.title}
                        </div>
                        <div className="text-[10.5px] text-[#94A3B8] mt-0.5">{ref.venue}</div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#FB7185] shrink-0 mt-0.5" />
                    </div>
                  </a>
                ))}
              </div>
            </div>

            {/* 12 Peer-Reviewed Key Papers */}
            <div className="lg:col-span-7 rounded-xl bg-slate-950/85 border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
                  <FileText className="w-4 h-4 text-[#38BDF8]" />
                  <span>Jurnal Ilmiah Peer-Reviewed ({papers.length})</span>
                </div>
                <span className="font-mono text-[10.5px] text-[#94A3B8]">CQG · PRD · arXiv</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {papers.map((ref) => (
                  <a
                    key={ref.id}
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl bg-slate-900/75 hover:bg-slate-800/90 border border-white/10 hover:border-[#38BDF8]/55 p-3 transition-colors group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-mono font-bold text-[#7DD3FC]">
                          {ref.creator} ({ref.year})
                        </div>
                        <div className="text-xs font-bold text-[#F4F1EA] group-hover:text-white leading-snug mt-0.5">
                          {ref.title}
                        </div>
                        <div className="text-[10.5px] text-[#94A3B8] mt-1">{ref.venue}</div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#38BDF8] shrink-0 mt-0.5" />
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
