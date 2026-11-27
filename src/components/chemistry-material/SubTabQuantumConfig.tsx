import React, { useMemo, useState } from 'react';
import { ChemicalElement } from '../../types/game';
import { ELEMENTS_LIST } from '../../engine/gameEngine';
import {
  BOHR_SHELL_EXAMPLES,
  generateQuantumConfigForZ,
  ION_CONFIG_EXAMPLES,
  QUANTUM_NUMBER_CARDS,
  STABILITY_EXCEPTIONS_TABLE,
} from './chemistryMaterialData';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface SubTabQuantumConfigProps {
  selectedElement: ChemicalElement;
}

const GENERATOR_PRESETS = [
  { z: 17, label: '₁₇Cl' },
  { z: 20, label: '₂₀Ca' },
  { z: 24, label: '₂₄Cr*' },
  { z: 26, label: '₂₆Fe' },
  { z: 29, label: '₂₉Cu*' },
  { z: 35, label: '₃₅Br' },
  { z: 42, label: '₄₂Mo*' },
  { z: 47, label: '₄₇Ag*' },
  { z: 56, label: '₅₆Ba' },
];

interface MadelungNode {
  label: string;
  n: number;
  l: number;
  letter: 's' | 'p' | 'd' | 'f';
  row: number; // 0..6
  col: number; // 0..3
  diagIdx: number; // 0..7
  maxE: number;
}

const MADELUNG_NODES: MadelungNode[] = [
  { label: '1s', n: 1, l: 0, letter: 's', row: 0, col: 0, diagIdx: 0, maxE: 2 },
  { label: '2s', n: 2, l: 0, letter: 's', row: 1, col: 0, diagIdx: 1, maxE: 2 },
  { label: '2p', n: 2, l: 1, letter: 'p', row: 1, col: 1, diagIdx: 2, maxE: 6 },
  { label: '3s', n: 3, l: 0, letter: 's', row: 2, col: 0, diagIdx: 2, maxE: 2 },
  { label: '3p', n: 3, l: 1, letter: 'p', row: 2, col: 1, diagIdx: 3, maxE: 6 },
  { label: '4s', n: 4, l: 0, letter: 's', row: 3, col: 0, diagIdx: 3, maxE: 2 },
  { label: '3d', n: 3, l: 2, letter: 'd', row: 2, col: 2, diagIdx: 4, maxE: 10 },
  { label: '4p', n: 4, l: 1, letter: 'p', row: 3, col: 1, diagIdx: 4, maxE: 6 },
  { label: '5s', n: 5, l: 0, letter: 's', row: 4, col: 0, diagIdx: 4, maxE: 2 },
  { label: '4d', n: 4, l: 2, letter: 'd', row: 3, col: 2, diagIdx: 5, maxE: 10 },
  { label: '5p', n: 5, l: 1, letter: 'p', row: 4, col: 1, diagIdx: 5, maxE: 6 },
  { label: '6s', n: 6, l: 0, letter: 's', row: 5, col: 0, diagIdx: 5, maxE: 2 },
  { label: '4f', n: 4, l: 3, letter: 'f', row: 3, col: 3, diagIdx: 6, maxE: 14 },
  { label: '5d', n: 5, l: 2, letter: 'd', row: 4, col: 2, diagIdx: 6, maxE: 10 },
  { label: '6p', n: 6, l: 1, letter: 'p', row: 5, col: 1, diagIdx: 6, maxE: 6 },
  { label: '7s', n: 7, l: 0, letter: 's', row: 6, col: 0, diagIdx: 6, maxE: 2 },
  { label: '5f', n: 5, l: 3, letter: 'f', row: 4, col: 3, diagIdx: 7, maxE: 14 },
  { label: '6d', n: 6, l: 2, letter: 'd', row: 5, col: 2, diagIdx: 7, maxE: 10 },
  { label: '7p', n: 7, l: 1, letter: 'p', row: 6, col: 1, diagIdx: 7, maxE: 6 },
];

const NODE_COLORS: Record<'s' | 'p' | 'd' | 'f', { fill: string; stroke: string; text: string }> = {
  s: { fill: '#38BDF8', stroke: '#BAE6FD', text: '#061422' },
  p: { fill: '#F472B6', stroke: '#FBCFE8', text: '#260717' },
  d: { fill: '#FBBF24', stroke: '#FEF08A', text: '#231602' },
  f: { fill: '#C4B5FD', stroke: '#EDE9FE', text: '#170B2B' },
};

export interface MadelungDiagonalSegment {
  diagIdx: number;
  start: { x: number; y: number };
  end: { x: number; y: number };
}

export interface MadelungReturnCurve {
  key: string;
  diagIdx: number;
  p0: { x: number; y: number };
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  p3: { x: number; y: number };
  d: string;
}

export interface MadelungGeometry {
  originX: number;
  originY: number;
  colStep: number;
  rowStep: number;
  nodeRadius: number;
  ux: number;
  uy: number;
  nx: number;
  ny: number;
  corridorOffset: number;
  nodePositions: { label: string; x: number; y: number; diagIdx: number }[];
  diagonals: MadelungDiagonalSegment[];
  returnPaths: MadelungReturnCurve[];
}

export function computeMadelungReturnGeometry(): MadelungGeometry {
  // Grid spacing: diagonal vector is (-colStep, +rowStep)
  const originX = 112;
  const originY = 58;
  const colStep = 76;
  const rowStep = 46;
  const nodeRadius = 14.5;

  const getPos = (row: number, col: number) => ({
    x: originX + col * colStep,
    y: originY + row * rowStep,
  });

  // Diagonal direction unit vector (down-left: ux < 0, uy > 0)
  const rawDx = -colStep;
  const rawDy = rowStep;
  const diagLen = Math.hypot(rawDx, rawDy);
  const ux = rawDx / diagLen;
  const uy = rawDy / diagLen;

  // Strictly DOWN-RIGHT unit normal (nx > 0, ny > 0) pointing from diagonal d into the empty gap toward diagonal d+1
  const nx = uy;
  const ny = -ux;

  // Exact perpendicular distance between adjacent diagonals d and d+1 is colStep * uy (=== rowStep * -ux)
  const diagSpacing = colStep * uy;
  const corridorOffset = diagSpacing * 0.5;
  const arrowExtension = 42;
  const turnBulge = corridorOffset * 0.72;

  const diagonals: MadelungDiagonalSegment[] = [];
  for (let d = 0; d <= 7; d++) {
    const nodes = MADELUNG_NODES.filter((n) => n.diagIdx === d);
    const first = nodes[0]; // top-right node
    const last = nodes[nodes.length - 1]; // bottom-left node
    const pFirst = getPos(first.row, first.col);
    const pLast = getPos(last.row, last.col);

    const start = {
      x: pFirst.x - ux * arrowExtension,
      y: pFirst.y - uy * arrowExtension,
    };
    const end = {
      x: pLast.x + ux * arrowExtension,
      y: pLast.y + uy * arrowExtension,
    };
    diagonals.push({ diagIdx: d, start, end });
  }

  // Strictly parallel textbook dashed U-turn return curves:
  // Tip of diagonal d -> smooth downward U-turn into exact midpoint corridor below diagonal d
  // -> straight dashed line strictly parallel to solid arrows -> smooth U-turn into tail of diagonal d+1
  const returnPaths: MadelungReturnCurve[] = [];
  for (let d = 0; d < diagonals.length - 1; d++) {
    const curr = diagonals[d];
    const next = diagonals[d + 1];

    const p0 = { x: curr.end.x, y: curr.end.y };
    const p1 = {
      x: curr.end.x + nx * corridorOffset,
      y: curr.end.y + ny * corridorOffset,
    };
    const p2 = {
      x: next.start.x - nx * corridorOffset,
      y: next.start.y - ny * corridorOffset,
    };
    const p3 = { x: next.start.x, y: next.start.y };

    // Bottom-left U-turn bulging down-left (+u) then curving downward (+n) onto the corridor centerline
    const c1x = p0.x + ux * turnBulge;
    const c1y = p0.y + uy * turnBulge;
    const c2x = p1.x + ux * turnBulge;
    const c2y = p1.y + uy * turnBulge;

    // Top-right U-turn bulging up-right (-u) then curving downward (+n) into the tail of diagonal d+1
    const c3x = p2.x - ux * turnBulge;
    const c3y = p2.y - uy * turnBulge;
    const c4x = p3.x - ux * turnBulge;
    const c4y = p3.y - uy * turnBulge;

    const pathD = [
      `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`,
      `C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
      `L ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
      `C ${c3x.toFixed(2)} ${c3y.toFixed(2)}, ${c4x.toFixed(2)} ${c4y.toFixed(2)}, ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    ].join(' ');

    returnPaths.push({
      key: `ret-${d}`,
      diagIdx: d,
      p0,
      p1,
      p2,
      p3,
      d: pathD,
    });
  }

  const nodePositions = MADELUNG_NODES.map((node) => {
    const pos = getPos(node.row, node.col);
    return { label: node.label, x: pos.x, y: pos.y, diagIdx: node.diagIdx };
  });

  return {
    originX,
    originY,
    colStep,
    rowStep,
    nodeRadius,
    ux,
    uy,
    nx,
    ny,
    corridorOffset,
    nodePositions,
    diagonals,
    returnPaths,
  };
}

const SUBSHELL_START_RULES = [
  { letter: 's', startShell: 1, maxE: 2, color: '#38BDF8', bg: 'bg-[#38BDF8]/12 border-[#38BDF8]/35' },
  { letter: 'p', startShell: 2, maxE: 6, color: '#F472B6', bg: 'bg-[#F472B6]/12 border-[#F472B6]/35' },
  { letter: 'd', startShell: 3, maxE: 10, color: '#FBBF24', bg: 'bg-[#FBBF24]/12 border-[#FBBF24]/35' },
  { letter: 'f', startShell: 4, maxE: 14, color: '#C4B5FD', bg: 'bg-[#C4B5FD]/12 border-[#C4B5FD]/35' },
] as const;

export const NOBLE_GAS_BLOCK_TABLE = [
  { period: 1, block: '1s²', z: 2, symbol: 'He', accent: '#38BDF8', bg: 'bg-[#38BDF8]/10 border-[#38BDF8]/30' },
  { period: 2, block: '2s² 2p⁶', z: 10, symbol: 'Ne', accent: '#22D3EE', bg: 'bg-[#22D3EE]/10 border-[#22D3EE]/30' },
  { period: 3, block: '3s² 3p⁶', z: 18, symbol: 'Ar', accent: '#34D399', bg: 'bg-[#34D399]/10 border-[#34D399]/30' },
  { period: 4, block: '4s² 3d¹⁰ 4p⁶', z: 36, symbol: 'Kr', accent: '#FBBF24', bg: 'bg-[#FBBF24]/10 border-[#FBBF24]/30' },
  { period: 5, block: '5s² 4d¹⁰ 5p⁶', z: 54, symbol: 'Xe', accent: '#FB923C', bg: 'bg-[#FB923C]/10 border-[#FB923C]/30' },
  { period: 6, block: '6s² 4f¹⁴ 5d¹⁰ 6p⁶', z: 86, symbol: 'Rn', accent: '#F472B6', bg: 'bg-[#F472B6]/10 border-[#F472B6]/30' },
  { period: 7, block: '7s² 5f¹⁴ 6d¹⁰ 7p⁶', z: 118, symbol: 'Og', accent: '#C084FC', bg: 'bg-[#C084FC]/10 border-[#C084FC]/30' },
] as const;

const INLINE_SHORTHAND_CHAIN = [
  { block: '1s²', nobleZ: 2, nobleSym: 'He' },
  { block: '2s² 2p⁶', nobleZ: 10, nobleSym: 'Ne' },
  { block: '3s² 3p⁶', nobleZ: 18, nobleSym: 'Ar' },
  { block: '4s² 3d¹⁰ 4p⁶', nobleZ: 36, nobleSym: 'Kr' },
  { block: '5s² 4d¹⁰ 5p⁶', nobleZ: 54, nobleSym: 'Xe' },
  { block: '6s² 4f¹⁴ 5d¹⁰ 6p⁶', nobleZ: 86, nobleSym: 'Rn' },
  { block: '7s² 5f¹⁴ 6d¹⁰ 7p⁶', nobleZ: null, nobleSym: null },
] as const;

const MadelungDiagonalSvg: React.FC = () => {
  const [hoveredOrbital, setHoveredOrbital] = useState<MadelungNode | null>(null);
  const geometry = useMemo(() => computeMadelungReturnGeometry(), []);
  const { originX, originY, colStep, rowStep, nodeRadius, diagonals, returnPaths } = geometry;

  const getPos = (row: number, col: number) => ({
    x: originX + col * colStep,
    y: originY + row * rowStep,
  });

  return (
    <div className="rounded-xl bg-[#090B12]/90 border border-white/10 p-3 flex flex-col gap-2 h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="flex items-center gap-1 text-[#7DD3FC]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" /> s (maks 2)
          </span>
          <span className="flex items-center gap-1 text-[#F9A8D4]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F472B6]" /> p (maks 6)
          </span>
          <span className="flex items-center gap-1 text-[#FDE047]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24]" /> d (maks 10)
          </span>
          <span className="flex items-center gap-1 text-[#DDD6FE]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C4B5FD]" /> f (maks 14)
          </span>
        </div>

        <span className="text-[#A6A9B7] tabular-nums">
          {hoveredOrbital
            ? `Subkulit ${hoveredOrbital.label} · n=${hoveredOrbital.n}, l=${hoveredOrbital.l} · (n+l)=${hoveredOrbital.n + hoveredOrbital.l} · maks ${hoveredOrbital.maxE} e⁻`
            : 'Arahkan kursor ke simpul orbital untuk melihat (n+l)'}
        </span>
      </div>

      <svg
        viewBox="48 16 362 378"
        role="img"
        aria-label="Diagram Diagonal Madelung Prinsip Aufbau"
        className="w-full max-w-[390px] mx-auto h-auto select-none"
      >
        <defs>
          <marker
            id="madelung-arrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9.5 5 L 0 8.8 L 2.2 5 z" fill="#E2E8F0" />
          </marker>
          <marker
            id="madelung-arrow-active"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9.5 5 L 0 8.8 L 2.2 5 z" fill="#38BDF8" />
          </marker>
        </defs>

        {/* Dashed U-turn return curves between diagonals */}
        {returnPaths.map((rp) => (
          <path
            key={rp.key}
            d={rp.d}
            fill="none"
            stroke="#64748B"
            strokeWidth={1.35}
            strokeDasharray="5 4"
            opacity={hoveredOrbital && hoveredOrbital.diagIdx !== rp.diagIdx ? 0.35 : 0.78}
          />
        ))}

        {/* Long solid diagonal piercing arrows (↙) */}
        {diagonals.map((diag) => {
          const isDiagActive = hoveredOrbital?.diagIdx === diag.diagIdx;
          return (
            <line
              key={`diag-${diag.diagIdx}`}
              x1={diag.start.x}
              y1={diag.start.y}
              x2={diag.end.x}
              y2={diag.end.y}
              stroke={isDiagActive ? '#38BDF8' : '#E2E8F0'}
              strokeWidth={isDiagActive ? 2.4 : 1.75}
              markerEnd={isDiagActive ? 'url(#madelung-arrow-active)' : 'url(#madelung-arrow)'}
              opacity={hoveredOrbital && !isDiagActive ? 0.38 : 0.95}
            />
          );
        })}

        {/* Color-coded circular orbital nodes on top of the diagonal arrows */}
        {MADELUNG_NODES.map((node) => {
          const pos = getPos(node.row, node.col);
          const style = NODE_COLORS[node.letter];
          const isHovered = hoveredOrbital?.label === node.label;
          const isSameDiag = hoveredOrbital?.diagIdx === node.diagIdx;
          const dimmed = Boolean(hoveredOrbital && !isSameDiag);

          return (
            <g
              key={node.label}
              onMouseEnter={() => setHoveredOrbital(node)}
              onMouseLeave={() => setHoveredOrbital(null)}
              className="cursor-pointer"
              opacity={dimmed ? 0.42 : 1}
            >
              {isHovered && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={19}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  opacity={0.9}
                />
              )}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={nodeRadius}
                fill={style.fill}
                stroke={style.stroke}
                strokeWidth={1.6}
              />
              <text
                x={pos.x}
                y={pos.y + 4}
                textAnchor="middle"
                fill={style.text}
                fontSize="11.5"
                fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="text-[10px] font-mono text-[#A6A9B7] leading-relaxed border-t border-white/10 pt-2">
        Urutan pengisian:{' '}
        <span className="text-[#F4F1EA]">
          1s → 2s → 2p → 3s → 3p → 4s → 3d → 4p → 5s → 4d → 5p → 6s → 4f → 5d → 6p → 7s → 5f → 6d → 7p
        </span>
      </div>
    </div>
  );
};

const OrbitalBoxRow: React.FC<{
  boxes: { label?: string; up: boolean; down: boolean }[];
  accent?: string;
}> = ({ boxes, accent = '#38BDF8' }) => (
  <div className="inline-flex items-start gap-1">
    {boxes.map((b, i) => (
      <div key={i} className="flex flex-col items-center">
        <div
          className="w-8 h-8 rounded border flex items-center justify-center font-mono text-sm font-black bg-[#090B12]"
          style={{
            borderColor: b.up || b.down ? `${accent}88` : 'rgba(255,255,255,0.16)',
          }}
        >
          {b.up && <span className="text-[#F59E0B] leading-none">↑</span>}
          {b.down && <span className="text-[#38BDF8] leading-none">↓</span>}
          {!b.up && !b.down && <span className="text-white/15 text-[10px]">·</span>}
        </div>
        {b.label !== undefined && (
          <span className="font-mono text-[9px] text-[#A6A9B7] mt-0.5 tabular-nums">
            {b.label}
          </span>
        )}
      </div>
    ))}
  </div>
);

export const SubTabQuantumConfig: React.FC<SubTabQuantumConfigProps> = ({
  selectedElement,
}) => {
  const [targetZ, setTargetZ] = useState<number>(selectedElement.atomicNumber);
  const [orderMode, setOrderMode] = useState<'aufbau' | 'shell'>('aufbau');

  const generated = useMemo(() => generateQuantumConfigForZ(targetZ), [targetZ]);

  const activeFullConfig =
    orderMode === 'aufbau' ? generated.aufbauString : generated.shellOrderString;
  const activeNobleConfig =
    orderMode === 'aufbau' ? generated.nobleGasAufbau : generated.nobleGasShellOrder;

  const isSynced = targetZ === selectedElement.atomicNumber;

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Interactive Generator Diagram Orbital & Kuantum (Z = 1..118) */}
      <div className="rounded-xl border border-[#286BFF]/40 bg-[#10121B]/85 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm sm:text-base font-bold text-[#F4F1EA]">
              Generator Interaktif Diagram Orbital & Bilangan Kuantum (Z = 1–118)
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Aufbau vs Urutan Kulit Toggle */}
            <div className="flex items-center bg-[#090B12] p-0.5 rounded-lg border border-white/15 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setOrderMode('aufbau')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  orderMode === 'aufbau'
                    ? 'bg-[#286BFF] text-white'
                    : 'text-[#A6A9B7] hover:text-white'
                }`}
              >
                Urutan Aufbau (Madelung)
              </button>
              <button
                type="button"
                onClick={() => setOrderMode('shell')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  orderMode === 'shell'
                    ? 'bg-[#FF8733] text-[#09090D]'
                    : 'text-[#A6A9B7] hover:text-white'
                }`}
              >
                Urutan Kulit (n)
              </button>
            </div>

            {!isSynced && (
              <button
                type="button"
                onClick={() => setTargetZ(selectedElement.atomicNumber)}
                className="px-2.5 py-1 rounded-md bg-[#FF8733]/15 hover:bg-[#FF8733]/30 border border-[#FF8733]/40 text-[#FF8733] text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Pakai {selectedElement.symbol}</span>
              </button>
            )}
          </div>
        </div>

        {/* Element Selector + Presets */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mt-3.5 items-center">
          <div className="lg:col-span-5 flex items-center gap-2">
            <select
              aria-label="Pilih unsur untuk generator konfigurasi"
              value={targetZ}
              onChange={(e) => setTargetZ(Number(e.target.value))}
              className="flex-1 px-3 py-2 rounded-lg bg-[#090B12] border border-white/15 text-xs font-mono text-[#F4F1EA] focus:outline-none focus:border-[#286BFF]"
            >
              {ELEMENTS_LIST.map((el) => (
                <option key={el.atomicNumber} value={el.atomicNumber}>
                  Z = {el.atomicNumber} · {el.symbol} — {el.nameId}
                </option>
              ))}
            </select>
            <input
              type="number"
              aria-label="Nomor atom Z"
              min={1}
              max={118}
              value={targetZ}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) setTargetZ(Math.max(1, Math.min(118, v)));
              }}
              className="w-16 px-2 py-2 rounded-lg bg-[#090B12] border border-white/15 text-xs font-mono font-bold text-[#F4F1EA] text-center tabular-nums"
            />
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold text-[#A6A9B7] mr-1">
              Contoh Cepat (* = pengecualian):
            </span>
            {GENERATOR_PRESETS.map((p) => (
              <button
                key={p.z}
                type="button"
                onClick={() => setTargetZ(p.z)}
                className={`px-2 py-1 rounded font-mono text-[11px] font-bold border cursor-pointer transition-colors ${
                  targetZ === p.z
                    ? 'bg-[#286BFF] border-[#38BDF8] text-white'
                    : 'bg-[#161926] border-white/10 text-[#C7CAD6] hover:text-white hover:border-white/25'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Generator Live Results */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 mt-4">
          <div className="xl:col-span-8 flex flex-col gap-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#090B12]/85 border border-white/10 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#A6A9B7]">
                  Penyingkatan Gas Mulia ({orderMode === 'aufbau' ? 'Aufbau' : 'Urutan Kulit'})
                </div>
                <div className="font-mono text-base font-extrabold text-[#38BDF8] mt-1 break-words">
                  {activeNobleConfig}
                </div>
                <div className="text-[10px] text-[#A6A9B7] mt-1.5 font-mono">
                  Kulit Bohr:{' '}
                  <span className="text-[#F4F1EA] font-bold tabular-nums">
                    {generated.bohrShells
                      .map((s) => `${s.shellName}:${s.electrons}`)
                      .join(' · ')}
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-[#090B12]/85 border border-white/10 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#A6A9B7]">
                  Konfigurasi Lengkap ({generated.element.symbol}, Z = {targetZ})
                </div>
                <div className="font-mono text-xs font-semibold text-[#F4F1EA] mt-1 leading-relaxed break-words">
                  {activeFullConfig}
                </div>
              </div>
            </div>

            {generated.anomalyNote && (
              <div className="rounded-lg bg-[#F59E0B]/12 border border-[#F59E0B]/40 px-3 py-2 flex items-start gap-2 text-xs text-[#FDE68A]">
                <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Catatan Kestabilan Orbital: </strong>
                  {generated.anomalyNote}
                </span>
              </div>
            )}

            {/* Valence Orbital Boxes (Aturan Hund) */}
            <div className="rounded-lg bg-[#090B12]/85 border border-white/10 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-bold text-[#F4F1EA]">
                  Diagram Kotak Orbital Valensi (Aturan Hund & Spin)
                </span>
                <span className="font-mono text-[10px] text-[#A6A9B7]">
                  <span className="text-[#F59E0B] font-bold">↑ s = +1/2</span> ·{' '}
                  <span className="text-[#38BDF8] font-bold">↓ s = −1/2</span>
                </span>
              </div>

              <div className="flex flex-wrap items-start gap-4">
                {generated.valenceSubshells.map((sub) => (
                  <div
                    key={sub.label}
                    className="rounded-lg bg-[#141724] border border-white/10 px-3 py-2"
                  >
                    <div className="font-mono text-xs font-bold text-[#FF8733] mb-1.5 text-center">
                      {sub.label}
                      <sup>{sub.electrons}</sup>
                    </div>
                    <OrbitalBoxRow
                      boxes={sub.boxes.map((b) => ({
                        label: b.m > 0 ? `+${b.m}` : String(b.m),
                        up: b.up,
                        down: b.down,
                      }))}
                      accent={
                        sub.label === generated.lastElectron.subshellLabel.slice(0, 2)
                          ? '#F59E0B'
                          : '#38BDF8'
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: 4 Quantum Numbers of Last Electron */}
          <div className="xl:col-span-4 rounded-xl bg-[#090B12]/90 border border-[#38BDF8]/35 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                  Bilangan Kuantum Elektron Terakhir
                </span>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#FBBF24]">
                  {generated.lastElectron.subshellLabel}
                </span>
              </div>
              <p className="text-[11px] text-[#A6A9B7] leading-snug mb-3">
                Elektron ke-{generated.lastElectron.electronIndexInSubshell} pada subkulit{' '}
                <strong className="text-white font-mono">
                  {generated.lastElectron.subshellLabel}
                </strong>{' '}
                (urutan energi Aufbau):
              </p>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#141724] border border-[#38BDF8]/30 p-2.5 text-center">
                  <div className="text-[10px] text-[#7DD3FC] font-semibold">Utama (n)</div>
                  <div className="font-mono text-2xl font-black text-white tabular-nums mt-0.5">
                    {generated.lastElectron.n}
                  </div>
                </div>
                <div className="rounded-lg bg-[#141724] border border-[#F59E0B]/30 p-2.5 text-center">
                  <div className="text-[10px] text-[#FCD34D] font-semibold">Azimut (l)</div>
                  <div className="font-mono text-2xl font-black text-white tabular-nums mt-0.5">
                    {generated.lastElectron.l}{' '}
                    <span className="text-sm text-[#F59E0B]">
                      ({generated.lastElectron.lLetter})
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#141724] border border-[#10B981]/30 p-2.5 text-center">
                  <div className="text-[10px] text-[#6EE7B7] font-semibold">Magnetik (m)</div>
                  <div className="font-mono text-2xl font-black text-white tabular-nums mt-0.5">
                    {generated.lastElectron.m > 0
                      ? `+${generated.lastElectron.m}`
                      : generated.lastElectron.m}
                  </div>
                </div>
                <div className="rounded-lg bg-[#141724] border border-[#A855F7]/30 p-2.5 text-center">
                  <div className="text-[10px] text-[#D8B4FE] font-semibold">Spin (s)</div>
                  <div className="font-mono text-lg font-black text-white tabular-nums mt-1">
                    {generated.lastElectron.sLabel}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-white/10 font-mono text-[11px] text-[#C7CAD6] text-center tabular-nums">
              (n, l, m, s) = ({generated.lastElectron.n}, {generated.lastElectron.l},{' '}
              {generated.lastElectron.m > 0
                ? `+${generated.lastElectron.m}`
                : generated.lastElectron.m}
              , {generated.lastElectron.s > 0 ? '+1/2' : '−1/2'})
            </div>
          </div>
        </div>
      </div>

      {/* 2. Empat Bilangan Kuantum & Tabel Subkulit (s, p, d, f) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {QUANTUM_NUMBER_CARDS.map((card) => (
            <div
              key={card.symbol}
              className="rounded-xl bg-[#10121B]/82 border p-3.5"
              style={{ borderColor: `${card.accent}40` }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-8 h-8 rounded-lg font-mono text-lg font-black flex items-center justify-center"
                  style={{ backgroundColor: `${card.accent}22`, color: card.accent }}
                >
                  {card.symbol}
                </span>
                <h3 className="text-xs sm:text-sm font-bold text-[#F4F1EA]">
                  {card.name}
                </h3>
              </div>
              <p className="text-xs text-[#C7CAD6] mt-2 leading-relaxed">{card.meaning}</p>
              <div className="mt-2 font-mono text-[11px] text-[#F4F1EA] bg-[#090B12]/75 border border-white/8 rounded-md px-2.5 py-1.5">
                {card.values}
              </div>
            </div>
          ))}
        </div>

        {/* Tabel Subkulit s, p, d, f */}
        <div className="xl:col-span-5 rounded-xl border border-white/10 bg-[#10121B]/82 p-4 overflow-x-auto">
          <h3 className="text-sm font-bold text-[#F4F1EA] mb-2.5">
            Tabel Subkulit (s, p, d, f), Jumlah Kotak Orbital & Nilai m
          </h3>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/15 font-mono text-[11px] text-[#A6A9B7]">
                <th className="py-2 pr-2">Subkulit</th>
                <th className="py-2 px-2 text-center">l</th>
                <th className="py-2 px-2 text-center">Orbital</th>
                <th className="py-2 px-2">Nilai m</th>
                <th className="py-2 pl-2 text-center">Maks e⁻</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 font-mono tabular-nums">
              {[
                { sub: 's (sharp)', l: 0, boxes: 1, m: '0', maxE: 2 },
                { sub: 'p (principal)', l: 1, boxes: 3, m: '−1, 0, +1', maxE: 6 },
                { sub: 'd (diffuse)', l: 2, boxes: 5, m: '−2, −1, 0, +1, +2', maxE: 10 },
                { sub: 'f (fundamental)', l: 3, boxes: 7, m: '−3 .. 0 .. +3', maxE: 14 },
              ].map((r) => (
                <tr key={r.sub} className="hover:bg-white/5">
                  <td className="py-2 pr-2 font-bold text-[#38BDF8]">{r.sub}</td>
                  <td className="py-2 px-2 text-center text-[#F4F1EA]">{r.l}</td>
                  <td className="py-2 px-2 text-center text-[#F59E0B]">{r.boxes} kotak</td>
                  <td className="py-2 px-2 text-[#C7CAD6] text-[11px]">{r.m}</td>
                  <td className="py-2 pl-2 text-center font-bold text-[#10B981]">{r.maxE}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 text-[11px] text-[#A6A9B7] leading-relaxed">
            Setiap kotak orbital menampung maksimal <strong className="text-white">2 elektron</strong>{' '}
            dengan arah spin berlawanan (<span className="font-mono text-[#F59E0B]">+1/2 ↑</span> dan{' '}
            <span className="font-mono text-[#38BDF8]">−1/2 ↓</span>).
          </div>
        </div>
      </div>

      {/* 3. Prinsip Aufbau (Proper SVG Madelung Diagonal Diagram) & Konfigurasi Kulit Bohr */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Prinsip Aufbau & Proper SVG Madelung Diagonal Diagram */}
        <div className="xl:col-span-7 rounded-xl border border-white/10 bg-[#10121B]/82 p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#F59E0B]" />
              <h3 className="text-sm font-bold text-[#F4F1EA]">
                Prinsip Aufbau & Diagram Diagonal Madelung
              </h3>
            </div>
            <span className="font-mono text-[11px] px-2.5 py-0.5 rounded bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#FCD34D]">
              Jembatan Keledai: s (sp)² (sdp)² (sfdp)²
            </span>
          </div>

          <p className="text-xs text-[#C7CAD6] leading-relaxed">
            Elektron mengisi subkulit dari tingkat energi terendah ke tingkat energi lebih tinggi
            mengikuti panah diagonal (<span className="font-mono text-white">↙</span>) dan kurva
            balik putus-putus sesuai aturan <span className="font-mono text-white">(n + l)</span>.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            <div className="lg:col-span-6">
              <MadelungDiagonalSvg />
            </div>

            {/* Expanded Penyingkatan Gas Mulia (Complete Textbook Reference, side-by-side on desktop) */}
            <div className="lg:col-span-6 rounded-xl bg-[#090B12]/90 border border-white/10 p-3 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                {/* 1. Aturan Awal Kulit & Kapasitas Maksimum */}
                <div>
                  <div className="text-[11px] font-bold text-[#38BDF8] mb-1.5">
                    1. Aturan Awal Kulit &amp; Kapasitas Maksimum Subkulit
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[10.5px]">
                    {SUBSHELL_START_RULES.map((rule) => (
                      <div
                        key={rule.letter}
                        className={`rounded-lg border px-2 py-1.5 flex items-center justify-between gap-1.5 ${rule.bg}`}
                      >
                        <span className="font-bold text-[#F4F1EA]">
                          <span style={{ color: rule.color }}>{rule.letter}</span> mulai kulit{' '}
                          {rule.startShell}
                        </span>
                        <span className="text-[#E2E8F0] tabular-nums whitespace-nowrap">
                          → maks {rule.maxE} e⁻
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Tabel Pemetaan Blok Madelung -> Singkatan Gas Mulia */}
                <div>
                  <div className="text-[11px] font-bold text-[#F59E0B] mb-1.5">
                    2. Pemetaan Blok Madelung → Singkatan Gas Mulia
                  </div>
                  <div className="space-y-1">
                    {NOBLE_GAS_BLOCK_TABLE.map((row) => (
                      <div
                        key={row.symbol}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border font-mono text-[11px] tabular-nums ${row.bg}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[9.5px] text-[#A6A9B7] shrink-0">P{row.period}</span>
                          <span className="text-[#F4F1EA] font-semibold truncate">{row.block}</span>
                        </div>
                        <span
                          className="font-extrabold whitespace-nowrap shrink-0"
                          style={{ color: row.accent }}
                        >
                          → <sub>{row.z}</sub>
                          {row.symbol}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Pola Deret Singkatan Langsung (Full-Width Highlighted Monospace Chain) */}
          <div className="rounded-xl bg-[#090B12]/90 border border-[#38BDF8]/30 p-3 space-y-1.5">
            <div className="text-[11px] font-bold text-[#38BDF8]">
              3. Pola Deret Singkatan Langsung Gas Mulia
            </div>
            <div className="font-mono text-[11.5px] leading-relaxed text-[#E2E8F0] flex flex-wrap items-center gap-x-1.5 gap-y-1.5 bg-[#101322] border border-white/10 rounded-lg px-3 py-2.5">
              {INLINE_SHORTHAND_CHAIN.map((seg, idx) => (
                <React.Fragment key={idx}>
                  <span className="text-[#F4F1EA] font-semibold">{seg.block}</span>
                  {seg.nobleSym && seg.nobleZ !== null && (
                    <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/18 border border-[#F59E0B]/45 text-[#FCD34D] font-extrabold">
                      [<sub>{seg.nobleZ}</sub>
                      {seg.nobleSym}]
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Dedicated Highlighted Section RIGHT BELOW Aufbau Diagram: Aturan Kestabilan Penuh (d10) & Setengah Penuh (d5) */}
          <div className="mt-1 rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/8 p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <ShieldCheck className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <h4 className="text-sm font-bold text-[#FEF3C7]">
                Aturan Kestabilan Penuh (d¹⁰) & Setengah Penuh (d⁵)
              </h4>
            </div>
            <p className="text-xs text-[#FDE68A]/95 leading-relaxed mb-3">
              Konfigurasi subkulit <span className="font-mono font-bold text-white">s² d⁴</span>{' '}
              dan <span className="font-mono font-bold text-white">s² d⁹</span> bersifat{' '}
              <strong className="text-[#FDA4AF]">kurang stabil</strong> karena distribusi elektron
              pada 5 kotak orbital <span className="font-mono text-white">d</span> belum simetris.
              Untuk mencapai energi lebih rendah dan stabil, 1 elektron dari subkulit{' '}
              <span className="font-mono text-white">s</span> berpindah ke subkulit{' '}
              <span className="font-mono text-white">d</span> sehingga terbentuk konfigurasi{' '}
              <strong className="text-[#6EE7B7] font-mono">s¹ d⁵ (setengah penuh)</strong> atau{' '}
              <strong className="text-[#6EE7B7] font-mono">s¹ d¹⁰ (penuh)</strong>.
            </p>

            <div className="overflow-x-auto rounded-lg bg-[#090B12]/85 border border-white/10 p-2.5">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/15 font-mono text-[10px] text-[#A6A9B7]">
                    <th className="py-2 pr-3">Unsur</th>
                    <th className="py-2 px-3">Kurang Stabil</th>
                    <th className="py-2 px-3">Stabil (Aktual)</th>
                    <th className="py-2 pl-2">Alasan Kestabilan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {STABILITY_EXCEPTIONS_TABLE.map((row) => (
                    <tr key={row.symbol} className="hover:bg-white/5">
                      <td className="py-2 pr-3 font-mono font-bold text-[#FBBF24] whitespace-nowrap">
                        <sub>{row.z}</sub>
                        {row.symbol}{' '}
                        <span className="text-[#A6A9B7] font-sans font-normal">({row.name})</span>
                      </td>
                      <td className="py-2 px-3 font-mono text-[#FB7185] line-through whitespace-nowrap">
                        {row.unstable}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-[#6EE7B7]">
                        {row.stable}
                      </td>
                      <td className="py-2 pl-2 text-[11px] text-[#D6D9E6]">{row.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Konfigurasi Kulit Bohr (2n²) + Konfigurasi Ion */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#10B981]" />
              <h3 className="text-sm font-bold text-[#F4F1EA]">
                Konfigurasi Elektron Kulit Bohr (Maks = 2n²)
              </h3>
            </div>

            <div className="grid grid-cols-5 gap-1.5 text-center font-mono">
              {[
                { k: 'K', n: 1, max: 2 },
                { k: 'L', n: 2, max: 8 },
                { k: 'M', n: 3, max: 18 },
                { k: 'N', n: 4, max: 32 },
                { k: 'O', n: 5, max: 50 },
              ].map((sh) => (
                <div
                  key={sh.k}
                  className="rounded-lg bg-[#090B12]/80 border border-white/10 p-2"
                >
                  <div className="text-xs font-black text-[#10B981]">{sh.k}</div>
                  <div className="text-[10px] text-[#A6A9B7]">n={sh.n}</div>
                  <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                    {sh.max}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg bg-[#090B12]/70 border border-white/8 p-3 text-xs text-[#C7CAD6] space-y-1">
              <div className="font-bold text-[#F4F1EA]">Aturan Khusus Golongan Utama (A):</div>
              <div>
                • Elektron valensi (kulit terluar) maksimal <strong className="text-white">8</strong>.
              </div>
              <div>
                • Jika sisa elektron <strong className="text-white">9–17</strong>, isi kulit dengan{' '}
                <strong className="text-[#F59E0B]">8</strong>.
              </div>
              <div>
                • Jika sisa elektron <strong className="text-white">19–31</strong>, isi kulit dengan{' '}
                <strong className="text-[#F59E0B]">18</strong>.
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/15 font-mono text-[10px] text-[#A6A9B7]">
                    <th className="py-1.5 pr-2">Unsur</th>
                    <th className="py-1.5 px-2">Konfigurasi Kulit</th>
                    <th className="py-1.5 pl-2">Penjelasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {BOHR_SHELL_EXAMPLES.map((ex) => (
                    <tr key={ex.symbol}>
                      <td className="py-2 pr-2 font-mono font-bold text-[#38BDF8] whitespace-nowrap">
                        <sub>{ex.z}</sub>
                        {ex.symbol}
                      </td>
                      <td className="py-2 px-2 font-mono font-bold text-[#F4F1EA] whitespace-nowrap tabular-nums">
                        {ex.shells}
                      </td>
                      <td className="py-2 pl-2 text-[11px] text-[#C7CAD6]">{ex.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Konfigurasi Ion */}
          <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4 overflow-x-auto">
            <h3 className="text-sm font-bold text-[#F4F1EA] mb-1">
              Konfigurasi Elektron Ion (Anion & Kation)
            </h3>
            <p className="text-xs text-[#A6A9B7] mb-3">
              Anion menambah elektron pada subkulit terluar, sedangkan Kation melepas elektron
              terlebih dahulu dari <strong className="text-white">kulit dengan nilai n terbesar</strong>.
            </p>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/15 font-mono text-[10px] text-[#A6A9B7]">
                  <th className="py-2 pr-2">Ion</th>
                  <th className="py-2 px-2">Atom Netral</th>
                  <th className="py-2 pl-2">Konfigurasi Ion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {ION_CONFIG_EXAMPLES.map((row) => (
                  <tr key={row.ion} className="hover:bg-white/5">
                    <td className="py-2 pr-2 font-mono font-bold text-[#38BDF8] whitespace-nowrap">
                      {row.ion}
                      <div className="text-[10px] text-[#A6A9B7] font-normal">
                        ({row.totalE} e⁻)
                      </div>
                    </td>
                    <td className="py-2 px-2 font-mono text-[#C7CAD6] whitespace-nowrap">
                      {row.neutralConfig}
                    </td>
                    <td className="py-2 pl-2">
                      <div className="font-mono font-bold text-[#F4F1EA]">{row.ionConfig}</div>
                      <div className="text-[10px] text-[#A6A9B7] mt-0.5 leading-snug">
                        {row.note}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. Aturan Hund, Asas Larangan Pauli & Keadaan Dasar vs Tereksitasi */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Aturan Hund (Benar vs Salah) */}
        <div className="xl:col-span-6 rounded-xl border border-white/10 bg-[#10121B]/82 p-4">
          <h3 className="text-sm font-bold text-[#F4F1EA] mb-1">
            Aturan Hund (Pengisian Orbital Setingkat)
          </h3>
          <p className="text-xs text-[#C7CAD6] mb-3 leading-relaxed">
            Elektron pada orbital dengan tingkat energi sama (misalnya p, d, f) tidak langsung
            berpasangan, melainkan mengisi semua kotak kosong terlebih dahulu dengan arah spin
            sejajar (<span className="font-mono text-[#F59E0B]">↑</span>), baru kemudian berpasangan (
            <span className="font-mono text-[#38BDF8]">↓</span>).
          </p>

          <div className="space-y-2.5">
            {[
              {
                label: 'p³',
                correct: [
                  { up: true, down: false },
                  { up: true, down: false },
                  { up: true, down: false },
                ],
                wrong: [
                  { up: true, down: true },
                  { up: true, down: false },
                  { up: false, down: false },
                ],
              },
              {
                label: 'd⁶',
                correct: [
                  { up: true, down: true },
                  { up: true, down: false },
                  { up: true, down: false },
                  { up: true, down: false },
                  { up: true, down: false },
                ],
                wrong: [
                  { up: true, down: true },
                  { up: true, down: true },
                  { up: true, down: true },
                  { up: false, down: false },
                  { up: false, down: false },
                ],
              },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-lg bg-[#090B12]/75 border border-white/8 p-2.5 flex flex-wrap items-center justify-between gap-3"
              >
                <span className="font-mono text-sm font-black text-[#F4F1EA] w-8">
                  {row.label}
                </span>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  <OrbitalBoxRow boxes={row.correct} accent="#10B981" />
                </div>
                <div className="flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-[#FB7185] shrink-0" />
                  <OrbitalBoxRow boxes={row.wrong} accent="#FB7185" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Larangan Pauli + Keadaan Dasar vs Tereksitasi */}
        <div className="xl:col-span-6 flex flex-col gap-4">
          <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4">
            <h3 className="text-sm font-bold text-[#F4F1EA] mb-1">
              Asas Larangan Pauli (Contoh ₂He : 1s²)
            </h3>
            <p className="text-xs text-[#C7CAD6] mb-2.5 leading-relaxed">
              Dalam satu atom tidak boleh ada dua elektron yang memiliki keempat bilangan kuantum{' '}
              <span className="font-mono text-white">(n, l, m, s)</span> persis sama. Minimal
              bilangan kuantum spin (<span className="font-mono text-[#A855F7]">s</span>) harus
              berlawanan.
            </p>
            <table className="w-full text-center border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-white/15 text-[#A6A9B7] text-[10px]">
                  <th className="py-1.5 text-left">Elektron pada ₂He (1s²)</th>
                  <th className="py-1.5">n</th>
                  <th className="py-1.5">l</th>
                  <th className="py-1.5">m</th>
                  <th className="py-1.5">s</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                <tr>
                  <td className="py-1.5 text-left text-[#F4F1EA]">Elektron 1 (↑)</td>
                  <td>1</td>
                  <td>0</td>
                  <td>0</td>
                  <td className="text-[#F59E0B] font-bold">+1/2</td>
                </tr>
                <tr>
                  <td className="py-1.5 text-left text-[#F4F1EA]">Elektron 2 (↓)</td>
                  <td>1</td>
                  <td>0</td>
                  <td>0</td>
                  <td className="text-[#38BDF8] font-bold">−1/2</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4">
            <h3 className="text-sm font-bold text-[#F4F1EA] mb-1">
              Keadaan Dasar (Ground State) vs Keadaan Tereksitasi (Excited State)
            </h3>
            <p className="text-xs text-[#C7CAD6] mb-2.5 leading-relaxed">
              Contoh pada <strong className="text-white font-mono">₆C</strong>: saat menyerap
              energi, 1 elektron dari <span className="font-mono text-[#38BDF8]">2s</span>{' '}
              berpindah ke orbital kosong <span className="font-mono text-[#F59E0B]">2p_z</span>{' '}
              membentuk 4 elektron tak berpasangan.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-[#090B12]/80 border border-white/10 p-2.5">
                <div className="text-[10px] font-bold text-[#38BDF8] mb-1.5 font-mono">
                  Keadaan Dasar: 1s² 2s² 2p²
                </div>
                <div className="flex items-center gap-2.5">
                  <div>
                    <div className="text-[9px] font-mono text-[#A6A9B7] text-center mb-0.5">2s</div>
                    <OrbitalBoxRow boxes={[{ up: true, down: true }]} accent="#38BDF8" />
                  </div>
                  <div>
                    <div className="text-[9px] font-mono text-[#A6A9B7] text-center mb-0.5">2p</div>
                    <OrbitalBoxRow
                      boxes={[
                        { up: true, down: false },
                        { up: true, down: false },
                        { up: false, down: false },
                      ]}
                      accent="#38BDF8"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#090B12]/80 border border-[#F59E0B]/35 p-2.5">
                <div className="text-[10px] font-bold text-[#F59E0B] mb-1.5 font-mono">
                  Tereksitasi: 1s² 2s¹ 2p³
                </div>
                <div className="flex items-center gap-2.5">
                  <div>
                    <div className="text-[9px] font-mono text-[#A6A9B7] text-center mb-0.5">2s</div>
                    <OrbitalBoxRow boxes={[{ up: true, down: false }]} accent="#F59E0B" />
                  </div>
                  <div>
                    <div className="text-[9px] font-mono text-[#A6A9B7] text-center mb-0.5">2p</div>
                    <OrbitalBoxRow
                      boxes={[
                        { up: true, down: false },
                        { up: true, down: false },
                        { up: true, down: false },
                      ]}
                      accent="#F59E0B"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
