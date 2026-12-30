import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  Compass,
  Gauge,
  Layers,
  Sparkles,
  Wind,
} from 'lucide-react';
import { PRESET_3D_LIST, Preset3DId } from './windTunnel3DModels';
import { CARBON_FIBER_UI_STYLE } from './windTunnelMaterials';

// ---------------------------------------------------------------------------
// PURE AERODYNAMICS CALCULATOR ENGINE (Exported for Unit Testing)
// ---------------------------------------------------------------------------

export interface AeroCalcInputs {
  speedMs: number; // Freestream velocity v (m/s)
  airDensityKgM3: number; // Air density rho (kg/m^3), standard sea-level = 1.225
  frontalAreaM2: number; // Reference frontal / wing area A (m^2)
  cd: number; // Drag coefficient Cd
  cl: number; // Lift / Downforce coefficient Cl (negative = downforce)
  characteristicLengthM: number; // Characteristic length L (m)
  ambientTempC?: number; // Optional temperature T (°C) for speed of sound a(T) & viscosity
}

export interface AeroCalcResult {
  dynamicPressurePa: number;
  dynamicPressureKpa: number;
  dragForceN: number;
  dragPowerKw: number;
  liftForceN: number;
  liftForceKgf: number;
  isDownforce: boolean;
  reynoldsNumber: number;
  reynoldsRegime: string;
  speedOfSoundMs: number;
  machNumber: number;
  machRegime: string;
  steps: {
    dynamicPressure: string;
    dragForce: string;
    liftForce: string;
    reynolds: string;
    mach: string;
  };
}

/**
 * Computes exact aerodynamic quantities (Dynamic Pressure q, Drag F_D, Lift/Downforce F_L,
 * Reynolds Number Re, and Mach Number M) using standard ISA fluid mechanics equations.
 */
export function computeAerodynamicsCalculator(inputs: AeroCalcInputs): AeroCalcResult {
  const v = Math.max(0, inputs.speedMs);
  const rho = Math.max(0.05, inputs.airDensityKgM3);
  const area = Math.max(0.01, inputs.frontalAreaM2);
  const cd = Math.max(0, inputs.cd);
  const cl = inputs.cl;
  const lengthM = Math.max(0.05, inputs.characteristicLengthM);
  const tempC = inputs.ambientTempC ?? 15;
  const tempK = Math.max(180, tempC + 273.15);

  // Sutherland dynamic viscosity mu(T) for dry air (Pa·s)
  const mu0 = 1.716e-5;
  const T0 = 273.15;
  const S = 110.4;
  const mu = mu0 * Math.pow(tempK / T0, 1.5) * ((T0 + S) / (tempK + S));

  // Speed of sound in dry air: a = sqrt(gamma * R * T), gamma = 1.4, R = 287.058 J/(kg·K)
  const speedOfSoundMs = Math.sqrt(1.4 * 287.058 * tempK);
  const machNumber = v / speedOfSoundMs;

  // Dynamic pressure: q = 0.5 * rho * v^2
  const dynamicPressurePa = 0.5 * rho * v * v;
  const dynamicPressureKpa = dynamicPressurePa / 1000;

  // Drag & Lift/Downforce: F_D = q * A * C_d, F_L = q * A * C_L
  const dragForceN = dynamicPressurePa * area * cd;
  const dragPowerKw = (dragForceN * v) / 1000;
  const liftForceN = dynamicPressurePa * area * cl;
  const liftForceKgf = liftForceN / 9.80665;
  const isDownforce = liftForceN < -0.5;

  // Reynolds Number: Re = (rho * v * L) / mu
  const reynoldsNumber = (rho * v * lengthM) / mu;

  let reynoldsRegime = 'Laminar (Re < 5×10⁵)';
  if (reynoldsNumber >= 5e6) {
    reynoldsRegime = 'Turbulen Penuh · High-Re';
  } else if (reynoldsNumber >= 5e5) {
    reynoldsRegime = 'Transisi → Turbulen';
  }

  let machRegime = 'Inkompresibel (M < 0.3)';
  if (machNumber >= 5.0) {
    machRegime = 'Hipersonik (M ≥ 5.0 · Plasma/Bow Shock)';
  } else if (machNumber >= 1.2) {
    machRegime = 'Supersonik (M ≥ 1.2 · Kerucut Mach)';
  } else if (machNumber >= 0.8) {
    machRegime = 'Transonik (0.8 ≤ M < 1.2 · Wave Drag)';
  } else if (machNumber >= 0.3) {
    machRegime = 'Subsonik Kompresibel (0.3 ≤ M < 0.8)';
  }

  return {
    dynamicPressurePa,
    dynamicPressureKpa,
    dragForceN,
    dragPowerKw,
    liftForceN,
    liftForceKgf,
    isDownforce,
    reynoldsNumber,
    reynoldsRegime,
    speedOfSoundMs,
    machNumber,
    machRegime,
    steps: {
      dynamicPressure: `q = ½ × ${rho.toFixed(3)} × (${v.toFixed(1)})² = ${dynamicPressurePa.toFixed(1)} Pa (${dynamicPressureKpa.toFixed(2)} kPa)`,
      dragForce: `F_D = ${dynamicPressurePa.toFixed(1)} × ${area.toFixed(2)} × ${cd.toFixed(3)} = ${dragForceN.toFixed(1)} N`,
      liftForce: `F_L = ${dynamicPressurePa.toFixed(1)} × ${area.toFixed(2)} × (${cl.toFixed(2)}) = ${liftForceN.toFixed(1)} N (${liftForceKgf.toFixed(1)} kgf)`,
      reynolds: `Re = (${rho.toFixed(3)} × ${v.toFixed(1)} × ${lengthM.toFixed(2)}) / ${(mu * 1e5).toFixed(3)}×10⁻⁵ = ${(reynoldsNumber / 1e6).toFixed(2)}×10⁶`,
      mach: `M = ${v.toFixed(1)} / √(1.4 × 287.06 × ${tempK.toFixed(1)}) = ${v.toFixed(1)} / ${speedOfSoundMs.toFixed(1)} = ${machNumber.toFixed(3)}`,
    },
  };
}

// ---------------------------------------------------------------------------
// DIAGRAM 1: INTERACTIVE AIRFOIL PRESSURE (Cp) + COANDA + DOWNWASH SVG
// ---------------------------------------------------------------------------
const AirfoilPressureDiagram: React.FC = () => {
  const [aoaDeg, setAoaDeg] = useState<number>(8);
  const isStalled = aoaDeg > 14;
  const liftStrength = isStalled ? 0.52 : Math.max(0.15, (aoaDeg + 4) / 18);

  return (
    <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-display font-bold text-[#F4F1EA]">
            1. Diagram Distribusi Tekanan Airfoil (C<sub>p</sub>), Coandă &amp; Downwash
          </div>
          <div className="text-[11px] text-[#94A3B8]">
            Geser sudut serang (α) untuk melihat tekanan hisap biru di punggung atas, tekanan tinggi merah di bawah, dan separasi stall (&gt;14°).
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="text-[#94A3B8]">AoA α:</span>
          <input
            type="range"
            aria-label="Sudut serang airfoil diagram teori"
            min={-4}
            max={18}
            step={1}
            value={aoaDeg}
            onChange={(e) => setAoaDeg(Number(e.target.value))}
            className="w-24 h-1.5 accent-[#38BDF8] cursor-pointer"
          />
          <span
            className={`font-bold tabular-nums w-12 text-right ${
              isStalled ? 'text-[#FB7185]' : 'text-[#7DD3FC]'
            }`}
          >
            {aoaDeg > 0 ? `+${aoaDeg}°` : `${aoaDeg}°`}
          </span>
        </div>
      </div>

      <svg viewBox="0 0 640 230" className="w-full h-auto rounded-lg bg-[#060A14] border border-white/8">
        <defs>
          <radialGradient id="suctionGlow" cx="48%" cy="40%" r="36%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity={0.55 * liftStrength} />
            <stop offset="60%" stopColor="#06B6D4" stopOpacity={0.2 * liftStrength} />
            <stop offset="100%" stopColor="#060A14" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="stagGlow" cx="35%" cy="62%" r="28%">
            <stop offset="0%" stopColor="#EF4444" stopOpacity={0.58 * liftStrength} />
            <stop offset="65%" stopColor="#F97316" stopOpacity={0.18 * liftStrength} />
            <stop offset="100%" stopColor="#060A14" stopOpacity="0" />
          </radialGradient>
          <marker id="arrowBlue" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8" />
          </marker>
          <marker id="arrowRed" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#FB7185" />
          </marker>
          <marker id="arrowGreen" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#34D399" />
          </marker>
        </defs>

        {/* Pressure Halo Regions */}
        <ellipse cx="305" cy="82" rx="155" ry="52" fill="url(#suctionGlow)" />
        <ellipse cx="265" cy="148" rx="125" ry="44" fill="url(#stagGlow)" />

        {/* Upper accelerated streamlines (Coanda curvature -> downward deflection / downwash) */}
        {[0, 1, 2].map((idx) => {
          const yIn = 52 + idx * 24;
          const peakLift = (18 + aoaDeg * 1.4) * (1 - idx * 0.16);
          const downwashDrop = isStalled ? 10 : Math.max(-4, aoaDeg * 2.1 + 8);
          return (
            <path
              key={`up-${idx}`}
              d={`M 24 ${yIn} C 150 ${yIn - 2}, 225 ${yIn - peakLift}, 325 ${yIn - peakLift * 0.65} C 425 ${
                yIn + downwashDrop * 0.45
              }, 515 ${yIn + downwashDrop}, 616 ${yIn + downwashDrop * 1.15}`}
              fill="none"
              stroke={idx === 2 ? '#38BDF8' : '#22D3EE'}
              strokeWidth={idx === 2 ? 2.2 : 1.5}
              strokeOpacity={0.85 - idx * 0.12}
              markerEnd="url(#arrowBlue)"
            />
          );
        })}

        {/* Lower high-pressure streamlines */}
        {[0, 1].map((idx) => {
          const yIn = 148 + idx * 26;
          const pushDown = Math.max(0, aoaDeg * 1.15 + 6) * (1 - idx * 0.25);
          return (
            <path
              key={`lo-${idx}`}
              d={`M 24 ${yIn} C 160 ${yIn + 2}, 260 ${yIn + pushDown}, 395 ${yIn + pushDown * 1.1} C 495 ${
                yIn + pushDown * 1.15
              }, 560 ${yIn + pushDown * 1.15}, 616 ${yIn + pushDown * 1.18}`}
              fill="none"
              stroke="#F97316"
              strokeWidth="1.6"
              strokeOpacity="0.78"
              markerEnd="url(#arrowRed)"
            />
          );
        })}

        {/* Stall Turbulent Separation Vortices when AoA > 14° */}
        {isStalled && (
          <g>
            <path
              d="M 308 88 C 342 66, 378 82, 360 102 C 348 112, 336 96, 355 92"
              fill="none"
              stroke="#FB7185"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            <path
              d="M 382 96 C 418 76, 456 96, 434 118 C 420 128, 404 110, 428 104"
              fill="none"
              stroke="#FB7185"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            <text x="415" y="68" textAnchor="middle" fill="#FB7185" fontSize="11" fontWeight="700" fontFamily="monospace">
              STALL! Separasi Aliran &amp; Wake Turbulen
            </text>
          </g>
        )}

        {/* Airfoil Body rotated by AoA */}
        <g transform={`translate(305, 118) rotate(${-aoaDeg})`}>
          <path
            d="M -120 2 C -118 -24, -40 -34, 125 0 C 35 16, -75 18, -120 2 Z"
            fill="#1E293B"
            stroke="#7DD3FC"
            strokeWidth="2.2"
          />
          {/* Chord line */}
          <line x1="-120" y1="2" x2="125" y2="0" stroke="#64748B" strokeDasharray="4 3" strokeWidth="1" />

          {/* Upper Suction Arrows (Low Pressure Cp < 0 pointing outward/up) */}
          {[-72, -26, 22, 68].map((x, idx) => {
            const len = (24 - idx * 3.5) * liftStrength;
            return (
              <line
                key={`suct-${x}`}
                x1={x}
                y1={-19 + idx * 3.5}
                x2={x}
                y2={-19 + idx * 3.5 - len}
                stroke="#38BDF8"
                strokeWidth="2"
                markerEnd="url(#arrowBlue)"
              />
            );
          })}

          {/* Lower High-Pressure Compression Arrows (Cp > 0 pushing upward into belly) */}
          {[-80, -35, 15, 62].map((x, idx) => {
            const len = (18 - idx * 2.5) * liftStrength;
            return (
              <line
                key={`comp-${x}`}
                x1={x}
                y1={14 + len}
                x2={x}
                y2={14}
                stroke="#FB7185"
                strokeWidth="2"
                markerEnd="url(#arrowRed)"
              />
            );
          })}
        </g>

        {/* Net Lift Vector & Newton 3rd Law Downwash Vector */}
        <line x1="295" y1="95" x2="295" y2={95 - 52 * liftStrength} stroke="#34D399" strokeWidth="3" markerEnd="url(#arrowGreen)" />
        <text x="304" y="46" fill="#34D399" fontSize="11" fontWeight="700" fontFamily="monospace">
          F Lift (Reaksi ke Atas)
        </text>

        <text x="24" y="28" fill="#7DD3FC" fontSize="10.5" fontWeight="700" fontFamily="monospace">
          Tekanan Rendah (Cp &lt; 0) · v Tinggi
        </text>
        <text x="24" y="214" fill="#FDA4AF" fontSize="10.5" fontWeight="700" fontFamily="monospace">
          Tekanan Tinggi (Cp &gt; 0) · Stagnasi &amp; Kompresi
        </text>
        <text x="612" y="214" textAnchor="end" fill="#38BDF8" fontSize="10.5" fontWeight="700" fontFamily="monospace">
          Downwash (Aksi Newton III ↓)
        </text>
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------------------
// DIAGRAM 2: BOUNDARY LAYER TRANSITION & FLOW SEPARATION SVG
// ---------------------------------------------------------------------------
const BoundaryLayerDiagram: React.FC = () => (
  <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-2.5">
    <div>
      <div className="text-xs font-display font-bold text-[#F4F1EA]">
        2. Transisi Lapisan Batas (Boundary Layer) &amp; Separasi Aliran
      </div>
      <div className="text-[11px] text-[#94A3B8]">
        Akibat viskositas fluida (no-slip condition u = 0 di dinding), lapisan batas menebal dari Laminar → Transisi → Turbulen hingga terlepas (Flow Separation).
      </div>
    </div>
    <svg viewBox="0 0 640 190" className="w-full h-auto rounded-lg bg-[#060A14] border border-white/8">
      {/* Surface wall */}
      <path d="M 35 152 L 420 152 C 470 152, 520 164, 608 176 L 608 184 L 35 184 Z" fill="#1E293B" stroke="#64748B" strokeWidth="1.4" />
      {/* Zone dividers */}
      <line x1="210" y1="22" x2="210" y2="152" stroke="#334155" strokeDasharray="4 4" />
      <line x1="330" y1="22" x2="330" y2="152" stroke="#334155" strokeDasharray="4 4" />
      <line x1="455" y1="22" x2="455" y2="152" stroke="#FB7185" strokeOpacity="0.6" strokeDasharray="4 4" />

      {/* Boundary layer thickness envelope delta(x) */}
      <path
        d="M 35 152 Q 130 132, 210 120 Q 275 110, 330 88 Q 395 66, 455 58 C 510 52, 560 56, 608 62"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.2"
        strokeDasharray="6 3"
      />
      <path
        d="M 35 152 Q 130 132, 210 120 L 210 152 Z"
        fill="#22D3EE"
        fillOpacity="0.14"
      />
      <path
        d="M 210 120 Q 275 110, 330 88 L 330 152 L 210 152 Z"
        fill="#FACC15"
        fillOpacity="0.12"
      />
      <path
        d="M 330 88 Q 395 66, 455 58 L 455 152 L 330 152 Z"
        fill="#F97316"
        fillOpacity="0.14"
      />
      {/* Separation bubble / reversed flow wake */}
      <path
        d="M 455 152 C 490 105, 550 104, 608 118 L 608 176 C 520 164, 470 152, 455 152 Z"
        fill="#EF4444"
        fillOpacity="0.2"
      />

      {/* Velocity profile 1: Laminar parabolic profile */}
      <line x1="115" y1="152" x2="115" y2="105" stroke="#94A3B8" strokeWidth="1" />
      <path d="M 115 152 Q 145 142, 152 128 L 152 105" fill="none" stroke="#22D3EE" strokeWidth="2" />
      {[146, 138, 128, 114].map((y, i) => (
        <line key={`lam-${y}`} x1="115" y1={y} x2={128 + i * 8} y2={y} stroke="#22D3EE" strokeWidth="1.5" />
      ))}

      {/* Velocity profile 2: Fuller Turbulent profile */}
      <line x1="375" y1="152" x2="375" y2="62" stroke="#94A3B8" strokeWidth="1" />
      <path d="M 375 152 Q 416 146, 420 102 L 424 62" fill="none" stroke="#FB923C" strokeWidth="2" />
      {[144, 130, 112, 92, 72].map((y, i) => (
        <line key={`turb-${y}`} x1="375" y1={y} x2={402 + i * 5} y2={y} stroke="#FB923C" strokeWidth="1.5" />
      ))}

      {/* Reversed eddy curls inside separation zone */}
      <path
        d="M 488 148 C 506 122, 542 128, 532 148 C 524 162, 502 152, 515 140"
        fill="none"
        stroke="#FB7185"
        strokeWidth="2"
      />
      <path
        d="M 552 154 C 568 128, 598 134, 590 156 C 584 168, 566 158, 578 146"
        fill="none"
        stroke="#FB7185"
        strokeWidth="2"
      />

      {/* Zone labels */}
      <text x="122" y="34" textAnchor="middle" fill="#22D3EE" fontSize="11" fontWeight="700">1. Laminar</text>
      <text x="122" y="48" textAnchor="middle" fill="#94A3B8" fontSize="9.5">Gesekan kecil · halus</text>

      <text x="270" y="34" textAnchor="middle" fill="#FACC15" fontSize="11" fontWeight="700">2. Transisi</text>
      <text x="270" y="48" textAnchor="middle" fill="#94A3B8" fontSize="9.5">Re ≈ 5×10⁵</text>

      <text x="392" y="34" textAnchor="middle" fill="#FB923C" fontSize="11" fontWeight="700">3. Turbulen</text>
      <text x="392" y="48" textAnchor="middle" fill="#94A3B8" fontSize="9.5">Energi dinding tinggi</text>

      <text x="532" y="34" textAnchor="middle" fill="#FB7185" fontSize="11" fontWeight="700">4. Flow Separation</text>
      <text x="532" y="48" textAnchor="middle" fill="#FDA4AF" fontSize="9.5">Aliran balik &amp; Pressure Drag</text>

      <text x="455" y="168" textAnchor="middle" fill="#FB7185" fontSize="9.5" fontFamily="monospace">Titik Separasi (∂u/∂y = 0)</text>
      <text x="46" y="172" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">Dinding Padat (No-Slip: u = 0)</text>
    </svg>
  </div>
);

// ---------------------------------------------------------------------------
// DIAGRAM 3: DRAG POLAR (CL vs CD & STALL) + 8-PRESET Cd COMPARISON
// ---------------------------------------------------------------------------
const DragPolarAndPresetChart: React.FC = () => {
  const sortedPresets = useMemo(
    () => [...PRESET_3D_LIST].sort((a, b) => a.baseCd - b.baseCd),
    []
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Drag Polar Curve */}
      <div className="xl:col-span-5 rounded-xl bg-slate-950/85 border border-white/10 p-3.5 space-y-2">
        <div className="text-xs font-display font-bold text-[#F4F1EA]">
          3. Grafik Drag Polar (C<sub>L</sub> vs C<sub>D</sub>) &amp; Sudut Stall
        </div>
        <p className="text-[11px] text-[#94A3B8]">
          Menunjukkan rasio efisiensi aerodinamika (L/D maks) hingga batas kritis sudut stall (α ≈ 15°).
        </p>
        <svg viewBox="0 0 380 210" className="w-full h-auto rounded-lg bg-[#060A14] border border-white/8">
          {/* Grid */}
          {[45, 85, 125, 165].map((y) => (
            <line key={`gh-${y}`} x1="46" y1={y} x2="362" y2={y} stroke="#1E293B" strokeWidth="1" />
          ))}
          {[104, 166, 228, 290, 352].map((x) => (
            <line key={`gv-${x}`} x1={x} y1="22" x2={x} y2="176" stroke="#1E293B" strokeWidth="1" />
          ))}
          {/* Axes */}
          <line x1="46" y1="176" x2="364" y2="176" stroke="#94A3B8" strokeWidth="1.5" />
          <line x1="46" y1="20" x2="46" y2="176" stroke="#94A3B8" strokeWidth="1.5" />
          <text x="20" y="30" fill="#7DD3FC" fontSize="11" fontWeight="700" fontFamily="monospace">CL</text>
          <text x="344" y="196" fill="#FBBF24" fontSize="11" fontWeight="700" fontFamily="monospace">CD</text>

          {/* Parabolic Drag Polar CD = CD0 + k * CL^2 up to Stall, then sharp drop */}
          <path
            d="M 82 164 C 70 136, 76 95, 118 62 C 152 38, 190 34, 214 44 C 236 54, 260 84, 288 114"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.8"
          />

          {/* Tangent line from origin for Max L/D */}
          <line x1="46" y1="176" x2="144" y2="42" stroke="#34D399" strokeWidth="1.4" strokeDasharray="4 3" />
          <circle cx="118" cy="62" r="4.5" fill="#34D399" />
          <text x="128" y="66" fill="#34D399" fontSize="9.5" fontWeight="700" fontFamily="monospace">
            (L/D) max · α ≈ 6°
          </text>

          {/* Stall peak */}
          <circle cx="208" cy="41" r="5" fill="#FB7185" />
          <text x="208" y="29" textAnchor="middle" fill="#FB7185" fontSize="9.5" fontWeight="700" fontFamily="monospace">
            STALL (α ≈ 15°)
          </text>

          {/* Post-stall label with generous right padding */}
          <text x="360" y="134" textAnchor="end" fill="#FDA4AF" fontSize="9.5" fontFamily="monospace">
            Lift anjlok, Drag naik
          </text>

          {/* Min Drag point */}
          <circle cx="75" cy="136" r="4" fill="#FBBF24" />
          <text x="84" y="140" fill="#FBBF24" fontSize="9" fontFamily="monospace">CD0 (Min Drag)</text>
        </svg>
      </div>

      {/* 8-Preset Cd Comparison Bar Chart */}
      <div className="xl:col-span-7 rounded-xl bg-slate-950/85 border border-white/10 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-display font-bold text-[#F4F1EA]">
            Perbandingan Koefisien Drag (C<sub>d</sub>) &amp; Gaya Angkat/Downforce (C<sub>L</sub>) 8 Model 3D
          </div>
          <span className="text-[10.5px] font-mono text-[#94A3B8]">
            Streamlined → Bluff Body / High Downforce
          </span>
        </div>

        <div className="space-y-2">
          {sortedPresets.map((p) => {
            const pct = Math.min(100, (p.baseCd / 0.85) * 100);
            const barColor =
              p.baseCd < 0.22
                ? '#22D3EE'
                : p.baseCd < 0.38
                ? '#38BDF8'
                : p.baseCd < 0.58
                ? '#F59E0B'
                : '#FB7185';
            return (
              <div key={p.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-[#F4F1EA] truncate">{p.label}</span>
                    <span className="text-[10px] font-mono text-[#64748B] hidden sm:inline">
                      {p.category === 'aerospace' ? 'Dirgantara' : 'Ground Effect'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums shrink-0">
                    <span className="text-[#94A3B8]">
                      C<sub>L</sub> {p.baseCl > 0 ? `+${p.baseCl.toFixed(2)}` : p.baseCl.toFixed(2)}
                    </span>
                    <span className="font-bold w-16 text-right" style={{ color: barColor }}>
                      C<sub>d</sub> {p.baseCd.toFixed(3)}
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden border border-white/8">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(5, pct)}%`, backgroundColor: barColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// INTERACTIVE AERODYNAMICS CALCULATOR WITH STEP-BY-STEP FORMULA SUBSTITUTION
// ---------------------------------------------------------------------------
const AerodynamicsCalculatorPanel: React.FC = () => {
  const [selectedPresetId, setSelectedPresetId] = useState<Preset3DId | 'custom'>('f1');
  const [speedMs, setSpeedMs] = useState<number>(75);
  const [airDensity, setAirDensity] = useState<number>(1.225);
  const [frontalArea, setFrontalArea] = useState<number>(1.52);
  const [cd, setCd] = useState<number>(0.78);
  const [cl, setCl] = useState<number>(-2.25);
  const [charLength, setCharLength] = useState<number>(5.5);
  const [ambientTempC, setAmbientTempC] = useState<number>(15);

  const applyPreset = (id: Preset3DId) => {
    const meta = PRESET_3D_LIST.find((p) => p.id === id);
    if (!meta) return;
    setSelectedPresetId(id);
    setSpeedMs(meta.recommendedSpeedMs);
    setFrontalArea(meta.frontalAreaM2);
    setCd(meta.baseCd);
    setCl(meta.baseCl);
    setCharLength(meta.characteristicLengthM);
  };

  const result = useMemo(
    () =>
      computeAerodynamicsCalculator({
        speedMs,
        airDensityKgM3: airDensity,
        frontalAreaM2: frontalArea,
        cd,
        cl,
        characteristicLengthM: charLength,
        ambientTempC,
      }),
    [speedMs, airDensity, frontalArea, cd, cl, charLength, ambientTempC]
  );

  return (
    <div
      className="rounded-xl bg-slate-900/80 border border-cyan-400/25 p-4 space-y-4"
      style={CARBON_FIBER_UI_STYLE}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F4F1EA]">
            <Calculator className="w-4 h-4 text-[#38BDF8]" />
            <span>Kalkulator Aerodinamika Interaktif (Live CFD Formulas)</span>
          </div>
          <p className="text-xs text-[#94A3B8]">
            Ubah parameter kecepatan, massa jenis udara, luas penampang, atau isi cepat dari 8 preset kendaraan &amp; dirgantara.
          </p>
        </div>
        <span className="font-mono text-[11px] text-[#7DD3FC] tabular-nums">
          {(speedMs * 3.6).toFixed(0)} km/h · a = {result.speedOfSoundMs.toFixed(1)} m/s
        </span>
      </div>

      {/* Quick-Fill Buttons for All 8 Presets */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-mono text-[#94A3B8]">Isi Cepat Parameter Preset (8 Model):</div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_3D_LIST.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                    : 'bg-slate-950/75 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Numeric Inputs Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
        <label className="space-y-1">
          <span className="block text-[10.5px] font-mono text-[#94A3B8]">Kecepatan v (m/s)</span>
          <input
            type="number"
            min={0}
            max={2500}
            step={1}
            value={speedMs}
            onChange={(e) => {
              setSelectedPresetId('custom');
              setSpeedMs(Math.max(0, Number(e.target.value) || 0));
            }}
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F4F1EA] tabular-nums focus:outline-none focus:border-[#38BDF8]"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[10.5px] font-mono text-[#94A3B8]">Densitas ρ (kg/m³)</span>
          <input
            type="number"
            min={0.05}
            max={3.0}
            step={0.005}
            value={airDensity}
            onChange={(e) => {
              setSelectedPresetId('custom');
              setAirDensity(Math.max(0.05, Number(e.target.value) || 1.225));
            }}
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F4F1EA] tabular-nums focus:outline-none focus:border-[#38BDF8]"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[10.5px] font-mono text-[#94A3B8]">Luas A (m²)</span>
          <input
            type="number"
            min={0.01}
            max={100}
            step={0.05}
            value={frontalArea}
            onChange={(e) => {
              setSelectedPresetId('custom');
              setFrontalArea(Math.max(0.01, Number(e.target.value) || 0.1));
            }}
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F4F1EA] tabular-nums focus:outline-none focus:border-[#38BDF8]"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[10.5px] font-mono text-[#94A3B8]">Koef. Drag C<sub>d</sub></span>
          <input
            type="number"
            min={0}
            max={3}
            step={0.01}
            value={cd}
            onChange={(e) => {
              setSelectedPresetId('custom');
              setCd(Math.max(0, Number(e.target.value) || 0));
            }}
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F4F1EA] tabular-nums focus:outline-none focus:border-[#38BDF8]"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[10.5px] font-mono text-[#94A3B8]">Koef. Lift C<sub>L</sub></span>
          <input
            type="number"
            min={-5}
            max={5}
            step={0.05}
            value={cl}
            onChange={(e) => {
              setSelectedPresetId('custom');
              setCl(Number(e.target.value) || 0);
            }}
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F4F1EA] tabular-nums focus:outline-none focus:border-[#38BDF8]"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[10.5px] font-mono text-[#94A3B8]">Panjang L (m)</span>
          <input
            type="number"
            min={0.05}
            max={150}
            step={0.1}
            value={charLength}
            onChange={(e) => {
              setSelectedPresetId('custom');
              setCharLength(Math.max(0.05, Number(e.target.value) || 1));
            }}
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F4F1EA] tabular-nums focus:outline-none focus:border-[#38BDF8]"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[10.5px] font-mono text-[#94A3B8]">Suhu T (°C)</span>
          <input
            type="number"
            min={-60}
            max={80}
            step={1}
            value={ambientTempC}
            onChange={(e) => {
              const t = Number(e.target.value) || 15;
              setAmbientTempC(t);
              // Update ideal gas air density rho = P / (R * T) for convenience
              const idealRho = 101325 / (287.058 * Math.max(180, t + 273.15));
              setAirDensity(Number(idealRho.toFixed(3)));
            }}
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs font-mono text-[#F4F1EA] tabular-nums focus:outline-none focus:border-[#38BDF8]"
          />
        </label>
      </div>

      {/* Live Computed Output Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 font-mono tabular-nums">
        <div className="rounded-xl bg-slate-950/85 border border-white/10 p-3">
          <div className="text-[10.5px] text-[#94A3B8]">Tekanan Dinamis (q)</div>
          <div className="mt-1 text-base font-bold text-[#38BDF8]">
            {result.dynamicPressureKpa.toFixed(2)} kPa
          </div>
          <div className="text-[10px] text-[#64748B]">{Math.round(result.dynamicPressurePa).toLocaleString('id-ID')} Pa</div>
        </div>
        <div className="rounded-xl bg-slate-950/85 border border-white/10 p-3">
          <div className="text-[10.5px] text-[#94A3B8]">Gaya Hambat (F<sub>D</sub>)</div>
          <div className="mt-1 text-base font-bold text-[#FB7185]">
            {Math.round(result.dragForceN).toLocaleString('id-ID')} N
          </div>
          <div className="text-[10px] text-[#64748B]">Daya {result.dragPowerKw.toFixed(1)} kW</div>
        </div>
        <div className="rounded-xl bg-slate-950/85 border border-white/10 p-3">
          <div className="text-[10.5px] text-[#94A3B8]">
            {result.isDownforce ? (
              <>Downforce (F<sub>L</sub>)</>
            ) : (
              <>Gaya Angkat (F<sub>L</sub>)</>
            )}
          </div>
          <div
            className={`mt-1 text-base font-bold ${
              result.isDownforce ? 'text-[#22C55E]' : 'text-[#60A5FA]'
            }`}
          >
            {result.liftForceN > 0 ? `+${Math.round(result.liftForceN).toLocaleString('id-ID')}` : Math.round(result.liftForceN).toLocaleString('id-ID')} N
          </div>
          <div className="text-[10px] text-[#64748B]">
            ≈ {Math.abs(result.liftForceKgf).toFixed(0)} kgf {result.isDownforce ? 'ke aspal' : 'ke atas'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-950/85 border border-white/10 p-3">
          <div className="text-[10.5px] text-[#94A3B8]">Bilangan Reynolds (Re)</div>
          <div className="mt-1 text-base font-bold text-[#FDE047]">
            {(result.reynoldsNumber / 1e6).toFixed(2)}×10⁶
          </div>
          <div className="text-[10px] text-[#64748B] truncate">{result.reynoldsRegime}</div>
        </div>
        <div className="rounded-xl bg-slate-950/85 border border-white/10 p-3 col-span-2 sm:col-span-1">
          <div className="text-[10.5px] text-[#94A3B8]">Angka Mach (M)</div>
          <div className="mt-1 text-base font-bold text-[#C084FC]">
            M {result.machNumber.toFixed(3)}
          </div>
          <div className="text-[10px] text-[#64748B] truncate">{result.machRegime}</div>
        </div>
      </div>

      {/* Step-by-Step Formula Substitution */}
      <div className="rounded-xl bg-slate-950/90 border border-white/10 p-3 space-y-1.5">
        <div className="text-[11px] font-display font-bold text-[#7DD3FC]">
          Substitusi Rumus Langkah-demi-Langkah (Verifikasi Matematis)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 font-mono text-[11px] text-[#CBD5E1] tabular-nums">
          <div className="rounded-lg bg-slate-900/75 px-2.5 py-1.5 border border-white/6">
            <span className="text-[#38BDF8] font-bold">1. </span>
            {result.steps.dynamicPressure}
          </div>
          <div className="rounded-lg bg-slate-900/75 px-2.5 py-1.5 border border-white/6">
            <span className="text-[#FB7185] font-bold">2. </span>
            {result.steps.dragForce}
          </div>
          <div className="rounded-lg bg-slate-900/75 px-2.5 py-1.5 border border-white/6">
            <span className="text-[#22C55E] font-bold">3. </span>
            {result.steps.liftForce}
          </div>
          <div className="rounded-lg bg-slate-900/75 px-2.5 py-1.5 border border-white/6">
            <span className="text-[#FDE047] font-bold">4. </span>
            {result.steps.reynolds}
          </div>
          <div className="rounded-lg bg-slate-900/75 px-2.5 py-1.5 border border-white/6 md:col-span-2">
            <span className="text-[#C084FC] font-bold">5. </span>
            {result.steps.mach} · <span className="text-[#94A3B8]">{result.machRegime}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// COMPLETE AERODYNAMICS CREDIBLE THEORY, DIAGRAMS & CALCULATOR DECK
// ---------------------------------------------------------------------------
export const AerodynamicsTheorySection: React.FC = () => {
  return (
    <div className="space-y-5">
      {/* Credible Misconception Debunk + Unified Physics Synthesis (NASA / Veritasium / Ruangguru / CFD) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-xl bg-slate-950/75 border border-amber-400/25 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#FDE68A]">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span>Meluruskan Miskonsepsi "Equal Transit Time" (NASA &amp; Veritasium)</span>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            Banyak buku pengantar keliru mengajarkan bahwa partikel udara yang terbelah di ujung depan sayap{' '}
            <strong className="text-[#F4F1EA]">harus bertemu bersamaan</strong> di tepi belakang sehingga udara atas melaju lebih cepat.
            Eksperimen terowongan angin <strong className="text-[#7DD3FC]">NASA Glenn Research Center</strong> dan demonstrasi asap{' '}
            <strong className="text-[#7DD3FC]">Veritasium</strong> membuktikan hal sebaliknya: udara di atas sayap melaju{' '}
            <em>jauh lebih cepat</em> dan tiba di tepi belakang jauh sebelum udara bawah!
          </p>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            Gaya angkat (Lift) sejati lahir dari kesatuan tiga mekanisme fisika yang saling tak terpisahkan:
            <strong className="text-[#38BDF8]"> (1) Prinsip Bernoulli</strong> (percepatan lokal menurunkan tekanan statis C<sub>p</sub> &lt; 0 di atas sayap),
            <strong className="text-[#22D3EE]"> (2) Efek Coandă</strong> (aliran fluida melekat mengikuti kontur lengkung permukaan &amp; kolong), dan
            <strong className="text-[#34D399]"> (3) Hukum III Newton</strong> (sayap membelokkan massa udara ke bawah / <em>downwash</em>, sehingga udara mendorong sayap ke atas).
          </p>
        </div>

        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#38BDF8]">
              <Layers className="w-3.5 h-3.5" />
              <span>Boundary Layer &amp; Kekasaran</span>
            </div>
            <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
              Tepat di permukaan padat, kecepatan udara nol (<em>no-slip</em>). Kekasaran material (<strong>Carbon Fiber</strong> vs <strong>Plain Clay</strong>) memengaruhi gesekan kulit &amp; titik separasi wake (<strong>Pressure Drag</strong>).
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#60A5FA]">
              <Wind className="w-3.5 h-3.5" />
              <span>Ground Effect &amp; Aliran Kolong</span>
            </div>
            <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
              Pada F1 RB22, Alpine A424, dan Corvette GT3, celah sempit lantai–aspal bertindak seperti tabung Venturi: udara kolong dipercepat drastis sehingga tekanan anjlok (hisap biru C<sub>p</sub> &lt; −1.5) menyedot mobil ke trek.
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#C084FC]">
              <Gauge className="w-3.5 h-3.5" />
              <span>Supersonik &amp; Gelombang Kejut</span>
            </div>
            <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
              Saat Mach &gt; 1 (F-22 Raptor &amp; SpaceX Falcon 9), gangguan tekanan menumpuk menjadi gelombang kejut miring (<em>oblique / bow shock</em>) dan pemanasan stagnasi di ujung hidung.
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#34D399]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Rujukan Kredibel</span>
            </div>
            <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
              Disusun merujuk <strong>NASA Glenn Beginner&apos;s Guide to Aerodynamics</strong>, <strong>J.D. Anderson (Fundamentals of Aerodynamics)</strong>, <strong>ANSYS/OpenFOAM CFD</strong>, <strong>Veritasium</strong>, dan fluida dinamis <strong>Ruangguru</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* 3 Interactive & Crisp SVG Visual Diagrams */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
          <Compass className="w-4 h-4 text-[#38BDF8]" />
          <span>Diagram Visual Interaktif &amp; Kurva Aerodinamika CFD</span>
        </div>

        <AirfoilPressureDiagram />
        <BoundaryLayerDiagram />
        <DragPolarAndPresetChart />
      </div>

      {/* Interactive Live Aerodynamics Calculator */}
      <AerodynamicsCalculatorPanel />

      {/* Source Footer Note */}
      <div className="flex items-center gap-2 text-[11px] text-[#94A3B8] pt-1">
        <Sparkles className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
        <span>
          Tips Eksperimen: Bandingkan gaya F<sub>D</sub> dan aliran kolong antara <strong>F1 RB22</strong> (Venturi downforce tinggi), <strong>Jeep Rubicon</strong> (bluff body berkolong tinggi), <strong>Shinkansen</strong> (hidung aerodinamis), dan <strong>F-22 Raptor</strong> (dirgantara).
        </span>
      </div>
    </div>
  );
};
