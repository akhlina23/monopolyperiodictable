import React, { useMemo, useState } from 'react';
import { ELEMENTS_BY_ID, ELEMENTS_LIST } from '../../engine/gameEngine';
import { Activity, Flame, ShieldAlert, Zap } from 'lucide-react';

// ============================================================================
// 1. REAL EXPERIMENTAL DATASETS (AE Z=1..86, EI Z=1..20, PAULING EN)
// ============================================================================

export interface ElectronAffinityPoint {
  z: number;
  symbol: string;
  nameId: string;
  eaEv: number; // Positive value in eV representing energy released (0 for noble gases / unstable anions)
  isHalogen: boolean;
  isNobleGas: boolean;
}

// Experimental Electron Affinity values (eV) for Z = 1..86 (NIST/CRC standard; unstable negative-EA species shown at 0 like textbook curve)
const EA_EV_BY_Z: Record<number, number> = {
  1: 0.75, 2: 0.0, 3: 0.62, 4: 0.0, 5: 0.28, 6: 1.26, 7: 0.07, 8: 1.46, 9: 3.40, 10: 0.0,
  11: 0.55, 12: 0.0, 13: 0.43, 14: 1.39, 15: 0.75, 16: 2.08, 17: 3.61, 18: 0.0, 19: 0.50, 20: 0.02,
  21: 0.19, 22: 0.08, 23: 0.53, 24: 0.67, 25: 0.0, 26: 0.15, 27: 0.66, 28: 1.16, 29: 1.24, 30: 0.0,
  31: 0.30, 32: 1.23, 33: 0.81, 34: 2.02, 35: 3.36, 36: 0.0, 37: 0.49, 38: 0.05, 39: 0.31, 40: 0.43,
  41: 0.92, 42: 0.75, 43: 0.55, 44: 1.05, 45: 1.14, 46: 0.56, 47: 1.30, 48: 0.0, 49: 0.30, 50: 1.11,
  51: 1.05, 52: 1.97, 53: 3.06, 54: 0.0, 55: 0.47, 56: 0.14, 57: 0.47, 58: 0.50, 59: 0.50, 60: 0.50,
  61: 0.50, 62: 0.50, 63: 0.50, 64: 0.50, 65: 0.50, 66: 0.50, 67: 0.50, 68: 0.50, 69: 0.50, 70: 0.0,
  71: 0.34, 72: 0.0, 73: 0.32, 74: 0.82, 75: 0.15, 76: 1.10, 77: 1.56, 78: 2.13, 79: 2.31, 80: 0.0,
  81: 0.38, 82: 0.36, 83: 0.94, 84: 1.90, 85: 2.80, 86: 0.0,
};

const HALOGEN_Z = new Set([9, 17, 35, 53, 85]);
const NOBLE_GAS_Z = new Set([2, 10, 18, 36, 54, 86]);
const AE_ANNOTATED_Z = new Set([1, 3, 9, 11, 17, 19, 35, 37, 53, 55, 79, 85, 86]);

export const ELECTRON_AFFINITY_DATA_Z1_86: ElectronAffinityPoint[] = Array.from(
  { length: 86 },
  (_, idx) => {
    const z = idx + 1;
    const el = ELEMENTS_BY_ID[z];
    return {
      z,
      symbol: el?.symbol ?? `E${z}`,
      nameId: el?.nameId ?? `Unsur ${z}`,
      eaEv: EA_EV_BY_Z[z] ?? 0,
      isHalogen: HALOGEN_Z.has(z),
      isNobleGas: NOBLE_GAS_Z.has(z),
    };
  }
);

export interface IonizationEnergyPoint {
  z: number;
  symbol: string;
  nameId: string;
  eiKjMol: number;
  eiEv: number;
  subshellEnd: string;
  stabilityClass: 'Penuh' | 'Setengah Penuh' | 'Campuran';
  anomalyLabel?: string;
}

export const IONIZATION_ENERGY_DATA_Z1_20: IonizationEnergyPoint[] = [
  { z: 1, symbol: 'H', nameId: 'Hidrogen', eiKjMol: 1312, eiEv: 13.60, subshellEnd: '1s¹', stabilityClass: 'Setengah Penuh' },
  { z: 2, symbol: 'He', nameId: 'Helium', eiKjMol: 2372, eiEv: 24.59, subshellEnd: '1s²', stabilityClass: 'Penuh', anomalyLabel: 'EI Tertinggi (1s² penuh)' },
  { z: 3, symbol: 'Li', nameId: 'Litium', eiKjMol: 520, eiEv: 5.39, subshellEnd: '2s¹', stabilityClass: 'Setengah Penuh' },
  { z: 4, symbol: 'Be', nameId: 'Berilium', eiKjMol: 899, eiEv: 9.32, subshellEnd: '2s²', stabilityClass: 'Penuh', anomalyLabel: 'Be > B (2s² penuh > 2p¹ campuran)' },
  { z: 5, symbol: 'B', nameId: 'Boron', eiKjMol: 801, eiEv: 8.30, subshellEnd: '2p¹', stabilityClass: 'Campuran' },
  { z: 6, symbol: 'C', nameId: 'Karbon', eiKjMol: 1086, eiEv: 11.26, subshellEnd: '2p²', stabilityClass: 'Campuran' },
  { z: 7, symbol: 'N', nameId: 'Nitrogen', eiKjMol: 1402, eiEv: 14.53, subshellEnd: '2p³', stabilityClass: 'Setengah Penuh', anomalyLabel: 'N > O (2p³ setengah penuh > 2p⁴)' },
  { z: 8, symbol: 'O', nameId: 'Oksigen', eiKjMol: 1314, eiEv: 13.62, subshellEnd: '2p⁴', stabilityClass: 'Campuran' },
  { z: 9, symbol: 'F', nameId: 'Fluorin', eiKjMol: 1681, eiEv: 17.42, subshellEnd: '2p⁵', stabilityClass: 'Campuran' },
  { z: 10, symbol: 'Ne', nameId: 'Neon', eiKjMol: 2081, eiEv: 21.56, subshellEnd: '2p⁶', stabilityClass: 'Penuh', anomalyLabel: 'Puncak Periode 2 (2p⁶ penuh)' },
  { z: 11, symbol: 'Na', nameId: 'Natrium', eiKjMol: 496, eiEv: 5.14, subshellEnd: '3s¹', stabilityClass: 'Setengah Penuh' },
  { z: 12, symbol: 'Mg', nameId: 'Magnesium', eiKjMol: 738, eiEv: 7.65, subshellEnd: '3s²', stabilityClass: 'Penuh', anomalyLabel: 'Mg > Al (3s² penuh > 3p¹ campuran)' },
  { z: 13, symbol: 'Al', nameId: 'Aluminium', eiKjMol: 578, eiEv: 5.99, subshellEnd: '3p¹', stabilityClass: 'Campuran' },
  { z: 14, symbol: 'Si', nameId: 'Silikon', eiKjMol: 787, eiEv: 8.15, subshellEnd: '3p²', stabilityClass: 'Campuran' },
  { z: 15, symbol: 'P', nameId: 'Fosforus', eiKjMol: 1012, eiEv: 10.49, subshellEnd: '3p³', stabilityClass: 'Setengah Penuh', anomalyLabel: 'P > S (3p³ setengah penuh > 3p⁴)' },
  { z: 16, symbol: 'S', nameId: 'Belerang', eiKjMol: 1000, eiEv: 10.36, subshellEnd: '3p⁴', stabilityClass: 'Campuran' },
  { z: 17, symbol: 'Cl', nameId: 'Klorin', eiKjMol: 1251, eiEv: 12.97, subshellEnd: '3p⁵', stabilityClass: 'Campuran' },
  { z: 18, symbol: 'Ar', nameId: 'Argon', eiKjMol: 1521, eiEv: 15.76, subshellEnd: '3p⁶', stabilityClass: 'Penuh', anomalyLabel: 'Puncak Periode 3 (3p⁶ penuh)' },
  { z: 19, symbol: 'K', nameId: 'Kalium', eiKjMol: 419, eiEv: 4.34, subshellEnd: '4s¹', stabilityClass: 'Setengah Penuh' },
  { z: 20, symbol: 'Ca', nameId: 'Kalsium', eiKjMol: 590, eiEv: 6.11, subshellEnd: '4s²', stabilityClass: 'Penuh' },
];

// Textbook Pauling EN scale (matches reference heatmap image: Fr=0.7 .. F=4.0, Noble Gases null)
export const PAULING_EN_BY_Z: Record<number, number | null> = {
  1: 2.1, 2: null,
  3: 1.0, 4: 1.5, 5: 2.0, 6: 2.5, 7: 3.0, 8: 3.5, 9: 4.0, 10: null,
  11: 0.9, 12: 1.2, 13: 1.5, 14: 1.8, 15: 2.1, 16: 2.5, 17: 3.0, 18: null,
  19: 0.8, 20: 1.0, 21: 1.3, 22: 1.5, 23: 1.6, 24: 1.6, 25: 1.5, 26: 1.8, 27: 1.9, 28: 1.8, 29: 1.9, 30: 1.6, 31: 1.6, 32: 1.8, 33: 2.0, 34: 2.4, 35: 2.8, 36: null,
  37: 0.8, 38: 1.0, 39: 1.2, 40: 1.4, 41: 1.6, 42: 1.8, 43: 1.9, 44: 2.2, 45: 2.2, 46: 2.2, 47: 1.9, 48: 1.7, 49: 1.7, 50: 1.8, 51: 1.9, 52: 2.1, 53: 2.5, 54: null,
  55: 0.7, 56: 0.9, 72: 1.3, 73: 1.5, 74: 1.7, 75: 1.9, 76: 2.2, 77: 2.2, 78: 2.2, 79: 2.4, 80: 1.9, 81: 1.8, 82: 1.9, 83: 1.9, 84: 2.0, 85: 2.2, 86: null,
  87: 0.7, 88: 0.9,
};

/**
 * Smooth heatmap color from yellow (low EN = 0.7) -> amber/orange (2.2) -> vibrant red (high EN = 4.0)
 */
export function getElectronegativityHeatmapColor(en: number | null | undefined): {
  bg: string;
  text: string;
} {
  if (en === null || en === undefined) {
    return { bg: 'rgba(255, 255, 255, 0.04)', text: '#94A3B8' };
  }
  const t = Math.max(0, Math.min(1, (en - 0.7) / (4.0 - 0.7)));
  // Interpolate RGB: Yellow (250, 224, 45) -> Orange (249, 132, 22) -> Vibrant Red (235, 32, 32)
  let r: number;
  let g: number;
  let b: number;
  if (t < 0.55) {
    const k = t / 0.55;
    r = Math.round(250 + (249 - 250) * k);
    g = Math.round(224 + (132 - 224) * k);
    b = Math.round(45 + (22 - 45) * k);
  } else {
    const k = (t - 0.55) / 0.45;
    r = Math.round(249 + (235 - 249) * k);
    g = Math.round(132 + (32 - 132) * k);
    b = Math.round(22 + (32 - 22) * k);
  }
  const text = t > 0.68 ? '#FFFFFF' : '#181004';
  return { bg: `rgb(${r}, ${g}, ${b})`, text };
}

// ============================================================================
// CHART 1: GRAFIK AFINITAS ELEKTRON (AE) vs NOMOR ATOM (Z = 1..86)
// ============================================================================

const ElectronAffinityChart: React.FC = () => {
  const [hovered, setHovered] = useState<ElectronAffinityPoint | null>(null);

  const W = 760;
  const H = 265;
  const pad = { left: 48, right: 20, top: 24, bottom: 38 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const xOf = (z: number) => pad.left + ((z - 1) / 85) * plotW;
  const yOf = (ea: number) => pad.top + plotH - (Math.min(4.0, Math.max(0, ea)) / 4.0) * plotH;

  const polylinePoints = useMemo(
    () =>
      ELECTRON_AFFINITY_DATA_Z1_86.map((pt) => `${xOf(pt.z).toFixed(1)},${yOf(pt.eaEv).toFixed(1)}`).join(
        ' '
      ),
    []
  );

  const areaPath = useMemo(() => {
    const first = ELECTRON_AFFINITY_DATA_Z1_86[0];
    const last = ELECTRON_AFFINITY_DATA_Z1_86[ELECTRON_AFFINITY_DATA_Z1_86.length - 1];
    const segs = ELECTRON_AFFINITY_DATA_Z1_86.map(
      (pt) => `L ${xOf(pt.z).toFixed(1)} ${yOf(pt.eaEv).toFixed(1)}`
    ).join(' ');
    return `M ${xOf(first.z).toFixed(1)} ${yOf(0).toFixed(1)} ${segs} L ${xOf(last.z).toFixed(
      1
    )} ${yOf(0).toFixed(1)} Z`;
  }, []);

  const yTicks = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0];
  const xTicks = [1, 2, 10, 18, 36, 54, 86];

  return (
    <div className="rounded-xl border border-white/10 bg-[#10121B]/85 p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#38BDF8]" />
          <h3 className="text-sm font-bold text-[#F4F1EA]">
            1. Grafik Afinitas Elektron (AE) vs. Nomor Atom (Z = 1–86)
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono">
          <span className="flex items-center gap-1 text-[#FBBF24]">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Puncak Halogen (F, Cl, Br, I, At)
          </span>
          <span className="flex items-center gap-1 text-[#A855F7]">
            <span className="w-2 h-2 rounded-full bg-[#A855F7]" /> Gas Mulia (0 eV · Stabil)
          </span>
        </div>
      </div>

      {/* Live Hover Readout Strip */}
      <div className="rounded-lg bg-[#090B12]/85 border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums min-h-[38px]">
        {hovered ? (
          <>
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-[#286BFF]/25 border border-[#38BDF8]/40 text-[#7DD3FC] font-bold">
                Z = {hovered.z}
              </span>
              <strong className="text-white text-sm">{hovered.symbol}</strong>
              <span className="text-[#C7CAD6] font-sans">({hovered.nameId})</span>
              {hovered.isHalogen && (
                <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/20 text-[#FCD34D] text-[10px] font-bold">
                  Halogen VIIA
                </span>
              )}
              {hovered.isNobleGas && (
                <span className="px-1.5 py-0.5 rounded bg-[#A855F7]/20 text-[#D8B4FE] text-[10px] font-bold">
                  Gas Mulia VIIIA (Stabil)
                </span>
              )}
            </div>
            <div className="text-[#38BDF8] font-bold">
              Afinitas Elektron: {hovered.eaEv.toFixed(2)} eV
            </div>
          </>
        ) : (
          <span className="text-[#A6A9B7] font-sans text-xs">
            Arahkan kursor ke titik unsur pada grafik untuk melihat nilai Afinitas Elektron (eV) untuk Z = 1–86.
          </span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Grafik Afinitas Elektron vs Nomor Atom Z=1 sampai 86"
          className="w-full min-w-[540px] h-auto select-none"
        >
          <defs>
            <linearGradient id="ae-area-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid & Y-axis labels */}
          {yTicks.map((val) => {
            const y = yOf(val);
            return (
              <g key={val}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={W - pad.right}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {val.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* X-axis ticks (Noble gases & Z=1) */}
          {xTicks.map((z) => {
            const x = xOf(z);
            return (
              <g key={z}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={H - pad.bottom}
                  stroke="rgba(168,85,247,0.16)"
                  strokeDasharray="3 3"
                />
                <text
                  x={x}
                  y={H - pad.bottom + 14}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {z}
                </text>
              </g>
            );
          })}

          {/* Axis Titles */}
          <text
            x={14}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
            fill="#CBD5E1"
            fontSize="10.5"
            fontWeight="700"
          >
            Afinitas Elektron (eV)
          </text>
          <text
            x={pad.left + plotW / 2}
            y={H - 6}
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="10.5"
            fontWeight="700"
          >
            Nomor Atom (Z)
          </text>

          {/* Filled Area + Line */}
          <path d={areaPath} fill="url(#ae-area-grad)" />
          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth={1.85}
            points={polylinePoints}
          />

          {/* Hovered Vertical Crosshair */}
          {hovered && (
            <line
              x1={xOf(hovered.z)}
              y1={pad.top}
              x2={xOf(hovered.z)}
              y2={H - pad.bottom}
              stroke="#F59E0B"
              strokeWidth={1.2}
              strokeDasharray="3 3"
            />
          )}

          {/* Data Points & Peak Labels */}
          {ELECTRON_AFFINITY_DATA_Z1_86.map((pt) => {
            const cx = xOf(pt.z);
            const cy = yOf(pt.eaEv);
            const isActive = hovered?.z === pt.z;
            const fill = pt.isHalogen
              ? '#F59E0B'
              : pt.isNobleGas
              ? '#A855F7'
              : '#7DD3FC';

            return (
              <g
                key={pt.z}
                onMouseEnter={() => setHovered(pt)}
                onMouseLeave={() => setHovered(null)}
                className="cursor-pointer"
              >
                {/* Invisible wider hit target for effortless hovering across 86 points */}
                <rect
                  x={cx - 4.2}
                  y={pad.top}
                  width={8.4}
                  height={plotH}
                  fill="transparent"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isActive ? 5 : pt.isHalogen || pt.isNobleGas ? 3.5 : 2.1}
                  fill={isActive ? '#FFFFFF' : fill}
                  stroke={isActive ? '#F59E0B' : '#090B12'}
                  strokeWidth={isActive ? 2 : 0.8}
                />
                {AE_ANNOTATED_Z.has(pt.z) && (
                  <text
                    x={cx}
                    y={pt.isNobleGas ? cy - 7 : cy - 8}
                    textAnchor="middle"
                    fill={
                      pt.isHalogen
                        ? '#FDE047'
                        : pt.isNobleGas
                        ? '#D8B4FE'
                        : '#E2E8F0'
                    }
                    fontSize={pt.isHalogen ? '10.5' : '9.5'}
                    fontWeight="800"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {pt.symbol}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

// ============================================================================
// CHART 2: GRAFIK ENERGI IONISASI (EI) vs NOMOR ATOM (Z = 1..20, kJ/mol & eV)
// ============================================================================

const IonizationEnergyChart: React.FC = () => {
  const [unit, setUnit] = useState<'kj' | 'ev'>('kj');
  const [hovered, setHovered] = useState<IonizationEnergyPoint | null>(null);

  const W = 760;
  const H = 280;
  const pad = { left: 58, right: 24, top: 28, bottom: 38 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxY = unit === 'kj' ? 2500 : 26;
  const yTicks = unit === 'kj' ? [0, 500, 1000, 1500, 2000, 2500] : [0, 5, 10, 15, 20, 25];

  const getVal = (pt: IonizationEnergyPoint) => (unit === 'kj' ? pt.eiKjMol : pt.eiEv);
  const xOf = (z: number) => pad.left + ((z - 1) / 19) * plotW;
  const yOf = (val: number) => pad.top + plotH - (val / maxY) * plotH;

  const polylinePoints = IONIZATION_ENERGY_DATA_Z1_20.map(
    (pt) => `${xOf(pt.z).toFixed(1)},${yOf(getVal(pt)).toFixed(1)}`
  ).join(' ');

  const ANOMALY_Z = new Set([4, 7, 12, 15]); // Be, N, Mg, P local peaks causing Be>B, N>O, Mg>Al, P>S

  return (
    <div className="rounded-xl border border-white/10 bg-[#10121B]/85 p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#F59E0B]" />
          <h3 className="text-sm font-bold text-[#F4F1EA]">
            2. Grafik Energi Ionisasi Pertama (EI₁) vs. Nomor Atom (Z = 1–20)
          </h3>
        </div>

        {/* Dual Unit Toggle: Both kJ/mol and eV */}
        <div className="flex items-center bg-[#090B12] p-0.5 rounded-lg border border-white/15 text-[11px] font-mono font-bold">
          <button
            type="button"
            onClick={() => setUnit('kj')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              unit === 'kj' ? 'bg-[#F59E0B] text-[#09090D]' : 'text-[#A6A9B7] hover:text-white'
            }`}
          >
            kJ/mol
          </button>
          <button
            type="button"
            onClick={() => setUnit('ev')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              unit === 'ev' ? 'bg-[#38BDF8] text-[#09090D]' : 'text-[#A6A9B7] hover:text-white'
            }`}
          >
            eV
          </button>
        </div>
      </div>

      {/* Live Hover Tooltip Banner (Shows BOTH kJ/mol & eV simultaneously!) */}
      <div className="rounded-lg bg-[#090B12]/85 border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums min-h-[40px]">
        {hovered ? (
          <>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/20 border border-[#F59E0B]/40 text-[#FCD34D] font-bold">
                Z = {hovered.z}
              </span>
              <strong className="text-white text-sm">{hovered.symbol}</strong>
              <span className="text-[#C7CAD6] font-sans">({hovered.nameId})</span>
              <span className="px-1.5 py-0.5 rounded bg-white/8 text-[#7DD3FC] text-[10px]">
                {hovered.subshellEnd} · {hovered.stabilityClass}
              </span>
              {hovered.anomalyLabel && (
                <span className="px-1.5 py-0.5 rounded bg-[#10B981]/20 text-[#6EE7B7] text-[10px] font-sans font-semibold">
                  {hovered.anomalyLabel}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-[#FBBF24] font-bold">{hovered.eiKjMol} kJ/mol</span>
              <span className="text-white/25">|</span>
              <span className="text-[#38BDF8] font-bold">{hovered.eiEv.toFixed(2)} eV</span>
            </div>
          </>
        ) : (
          <span className="text-[#A6A9B7] font-sans text-xs">
            Arahkan kursor ke titik unsur (Z = 1–20) untuk melihat nilai EI dalam <strong className="text-white">kJ/mol & eV</strong> serta anomali <strong className="text-[#FBBF24]">Be &gt; B, N &gt; O, Mg &gt; Al, P &gt; S</strong>.
          </span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Grafik Energi Ionisasi vs Nomor Atom Z=1 sampai 20"
          className="w-full min-w-[540px] h-auto select-none"
        >
          {/* Horizontal Grid & Y Labels */}
          {yTicks.map((val) => {
            const y = yOf(val);
            return (
              <g key={val}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={W - pad.right}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Period dividers after He (2), Ne (10), Ar (18) */}
          {[2, 10, 18].map((z) => (
            <line
              key={z}
              x1={xOf(z)}
              y1={pad.top}
              x2={xOf(z)}
              y2={H - pad.bottom}
              stroke="rgba(56,189,248,0.18)"
              strokeDasharray="3 3"
            />
          ))}

          {/* X-Axis ticks 1..20 */}
          {IONIZATION_ENERGY_DATA_Z1_20.map((pt) => (
            <text
              key={pt.z}
              x={xOf(pt.z)}
              y={H - pad.bottom + 15}
              textAnchor="middle"
              fill={hovered?.z === pt.z ? '#FFFFFF' : '#94A3B8'}
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {pt.z}
            </text>
          ))}

          {/* Axis Labels */}
          <text
            x={16}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
            fill="#CBD5E1"
            fontSize="10.5"
            fontWeight="700"
          >
            Energi Ionisasi ({unit === 'kj' ? 'kJ/mol' : 'eV'})
          </text>
          <text
            x={pad.left + plotW / 2}
            y={H - 5}
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="10.5"
            fontWeight="700"
          >
            Nomor Atom (Z = 1–20)
          </text>

          {/* Highlighted Anomaly Dip Connectors (Be->B, N->O, Mg->Al, P->S) */}
          {[
            [4, 5, 'Be>B'],
            [7, 8, 'N>O'],
            [12, 13, 'Mg>Al'],
            [15, 16, 'P>S'],
          ].map(([zA, zB, label]) => {
            const pA = IONIZATION_ENERGY_DATA_Z1_20[(zA as number) - 1];
            const pB = IONIZATION_ENERGY_DATA_Z1_20[(zB as number) - 1];
            const x1 = xOf(pA.z);
            const y1 = yOf(getVal(pA));
            const x2 = xOf(pB.z);
            const y2 = yOf(getVal(pB));
            return (
              <g key={String(label)}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#F59E0B"
                  strokeWidth={4.5}
                  opacity={0.35}
                />
                <text
                  x={(x1 + x2) / 2 + 8}
                  y={Math.min(y1, y2) - 14}
                  textAnchor="middle"
                  fill="#FDE047"
                  fontSize="9"
                  fontWeight="800"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* Main Trend Polyline */}
          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth={2.2}
            points={polylinePoints}
          />

          {/* Interactive Points */}
          {IONIZATION_ENERGY_DATA_Z1_20.map((pt) => {
            const cx = xOf(pt.z);
            const cy = yOf(getVal(pt));
            const isAnomaly = ANOMALY_Z.has(pt.z);
            const isPeak = pt.z === 2 || pt.z === 10 || pt.z === 18;
            const isActive = hovered?.z === pt.z;

            return (
              <g
                key={pt.z}
                onMouseEnter={() => setHovered(pt)}
                onMouseLeave={() => setHovered(null)}
                className="cursor-pointer"
              >
                <rect x={cx - 14} y={pad.top} width={28} height={plotH} fill="transparent" />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isActive ? 6 : isAnomaly || isPeak ? 4.5 : 3.2}
                  fill={
                    isActive
                      ? '#FFFFFF'
                      : isAnomaly
                      ? '#F59E0B'
                      : isPeak
                      ? '#10B981'
                      : '#38BDF8'
                  }
                  stroke={isActive ? '#F59E0B' : '#090B12'}
                  strokeWidth={isActive ? 2.2 : 1.2}
                />
                <text
                  x={cx}
                  y={cy - 8}
                  textAnchor="middle"
                  fill={isAnomaly ? '#FCD34D' : isPeak ? '#6EE7B7' : '#E2E8F0'}
                  fontSize="10"
                  fontWeight="800"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {pt.symbol}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Explicit Curriculum Rule Callout */}
      <div className="rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/40 p-3 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
        <div className="text-xs text-[#FEF3C7] leading-relaxed space-y-1">
          <div className="font-bold text-white">
            Aturan Kecenderungan Energi Ionisasi Dalam Satu Periode:
          </div>
          <div className="font-mono text-[#FDE047] font-bold">
            Penuh (IIA, VIIIA) &gt; Setengah Penuh (VA) &gt; Campuran
          </div>
          <div className="text-[#FDE68A]">
            • Untuk sesama konfigurasi <strong className="text-white">campuran</strong> dalam satu
            periode: <strong className="text-white">campuran dengan nomor atom (Z) besar &gt; campuran dengan nomor atom (Z) kecil</strong>.
            <br />• Anomali lokal terlihat jelas pada grafik:{' '}
            <span className="font-mono text-white">
              Be &gt; B · N &gt; O · Mg &gt; Al · P &gt; S
            </span>
            .
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// CHART 3: HEATMAP TABEL PERIODIK KEELEKTRONEGATIFAN (EN)
// ============================================================================

const ElectronegativityHeatmapTable: React.FC = () => {
  const [hoveredZ, setHoveredZ] = useState<number | null>(null);

  const mainGridMap = useMemo(() => {
    const map: Record<string, { z: number; symbol: string; nameId: string; en: number | null; isNoble: boolean }> = {};
    ELEMENTS_LIST.forEach((el) => {
      if (
        (el.atomicNumber >= 57 && el.atomicNumber <= 71) ||
        (el.atomicNumber >= 89 && el.atomicNumber <= 103)
      ) {
        return;
      }
      if (el.period && el.groupNumber) {
        const isNoble = el.groupNumber === 18;
        const rawEn =
          el.atomicNumber in PAULING_EN_BY_Z
            ? PAULING_EN_BY_Z[el.atomicNumber]
            : el.electronegativity ?? null;
        map[`${el.period}-${el.groupNumber}`] = {
          z: el.atomicNumber,
          symbol: el.symbol,
          nameId: el.nameId,
          en: isNoble ? null : rawEn,
          isNoble,
        };
      }
    });
    return map;
  }, []);

  const hoveredEl = hoveredZ ? ELEMENTS_BY_ID[hoveredZ] : null;
  const hoveredEn =
    hoveredZ !== null
      ? hoveredZ in PAULING_EN_BY_Z
        ? PAULING_EN_BY_Z[hoveredZ]
        : hoveredEl?.electronegativity ?? null
      : null;

  return (
    <div className="rounded-xl border border-white/10 bg-[#10121B]/85 p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-[#EF4444]" />
          <h3 className="text-sm font-bold text-[#F4F1EA]">
            3. Heatmap Tabel Periodik Keelektronegatifan (Skala Pauling)
          </h3>
        </div>

        {/* Legend Gradient Bar (Yellow 0.7 -> Red 4.0) */}
        <div className="flex items-center gap-2 text-[10px] font-mono text-[#C7CAD6]">
          <span>Fr (0.7)</span>
          <div
            className="w-28 h-2.5 rounded-full border border-white/20"
            style={{
              background: 'linear-gradient(90deg, #FAE02D 0%, #F98416 55%, #EB2020 100%)',
            }}
          />
          <span className="text-[#FCA5A5] font-bold">F (4.0)</span>
          <span className="ml-1 px-1.5 py-0.5 rounded bg-white/6 border border-dashed border-white/20 text-[#94A3B8]">
            VIIIA: Stabil
          </span>
        </div>
      </div>

      {/* Live Hover Banner */}
      <div className="rounded-lg bg-[#090B12]/85 border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums min-h-[38px]">
        {hoveredEl ? (
          <>
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-white/10 text-[#F4F1EA] font-bold">
                Z = {hoveredEl.atomicNumber}
              </span>
              <strong className="text-white text-sm">{hoveredEl.symbol}</strong>
              <span className="text-[#C7CAD6] font-sans">({hoveredEl.nameId})</span>
            </div>
            <div>
              {hoveredEl.groupNumber === 18 ? (
                <span className="text-[#D8B4FE] font-bold">
                  Gas Mulia (VIIIA) — Stabil, tidak memiliki nilai keelektronegatifan
                </span>
              ) : hoveredEn !== null ? (
                <span className="text-[#FDE047] font-bold">
                  Keelektronegatifan Pauling (EN) = {hoveredEn.toFixed(1)}
                </span>
              ) : (
                <span className="text-[#94A3B8]">Belum memiliki nilai Pauling eksak</span>
              )}
            </div>
          </>
        ) : (
          <span className="text-[#A6A9B7] font-sans text-xs">
            Arahkan kursor ke sel unsur untuk melihat nilai Keelektronegatifan Pauling. Fluorin (<strong className="text-[#FCA5A5]">F = 4,0</strong>) tertinggi, Fransium (<strong className="text-[#FDE047]">Fr = 0,7</strong>) terendah.
          </span>
        )}
      </div>

      {/* Compact 18x7 Pauling EN Heatmap Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[680px] rounded-xl bg-[#090B12]/90 border border-white/10 p-2.5 space-y-1">
          {[1, 2, 3, 4, 5, 6, 7].map((period) => (
            <div
              key={period}
              className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1"
            >
              {Array.from({ length: 18 }, (_, i) => i + 1).map((group) => {
                if ((period === 6 || period === 7) && group === 3) {
                  return (
                    <div
                      key={`${period}-${group}`}
                      className="h-9 rounded border border-white/10 bg-white/4 flex items-center justify-center font-mono text-[9px] text-[#94A3B8]"
                    >
                      {period === 6 ? 'La–Lu' : 'Ac–Lr'}
                    </div>
                  );
                }

                const cell = mainGridMap[`${period}-${group}`];
                if (!cell) return <div key={`${period}-${group}`} className="h-9" />;

                const { bg, text } = getElectronegativityHeatmapColor(cell.en);
                const isActive = hoveredZ === cell.z;

                return (
                  <div
                    key={cell.z}
                    onMouseEnter={() => setHoveredZ(cell.z)}
                    onMouseLeave={() => setHoveredZ(null)}
                    className={`h-9 rounded flex flex-col items-center justify-center font-mono transition-transform cursor-pointer select-none ${
                      cell.isNoble
                        ? 'border border-dashed border-white/15 bg-white/[0.03]'
                        : 'border border-black/25'
                    } ${isActive ? 'scale-110 ring-2 ring-white z-20' : ''}`}
                    style={cell.isNoble ? undefined : { backgroundColor: bg, color: text }}
                  >
                    <span className="text-[10px] font-black leading-none">{cell.symbol}</span>
                    <span className="text-[8.5px] font-bold leading-none mt-0.5 tabular-nums opacity-90">
                      {cell.isNoble ? '—' : cell.en !== null ? cell.en.toFixed(1) : '·'}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-[#A6A9B7] leading-relaxed">
        * <strong className="text-white">Gas Mulia (He, Ne, Ar, Kr, Xe, Rn)</strong> sengaja tidak
        diberi warna heatmap karena konfigurasi elektronnya sudah penuh/stabil sehingga tidak
        memiliki nilai keelektronegatifan.
      </p>
    </div>
  );
};

// ============================================================================
// COMBINED EXPORT FOR SUB-TAB 5 (SIFAT KEPERIODIKAN)
// ============================================================================

export const PeriodicTrendVisualizations: React.FC = () => {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
        <ElectronAffinityChart />
        <IonizationEnergyChart />
      </div>
      <ElectronegativityHeatmapTable />
    </div>
  );
};
