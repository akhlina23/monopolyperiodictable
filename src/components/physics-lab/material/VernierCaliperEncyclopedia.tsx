import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  Layers,
  Ruler,
  Sliders,
} from 'lucide-react';
import {
  CALIPER_HARDWARE_FAMILIES,
  VERNIER_12_PARTS,
  VERNIER_PRECISION_TYPES,
  VernierPrecisionMm,
} from './vernierCaliperData';

export type EncyclopediaTabId =
  | 'parts'
  | 'types'
  | 'least-count'
  | 'zero-error'
  | 'reading-method';

interface VernierCaliperEncyclopediaProps {
  activePartId: number;
  onSelectPart: (partId: number) => void;
  onApplyPrecision: (precision: VernierPrecisionMm) => void;
  onSimulateZeroError: (offsetMm: number) => void;
  onOpenParallax3D: () => void;
}

const TABS: Array<{ id: EncyclopediaTabId; label: string }> = [
  { id: 'parts', label: 'Bagian & Komponen (12)' },
  { id: 'types', label: 'Jenis Jangka Sorong' },
  { id: 'least-count', label: 'Ketelitian (NST)' },
  { id: 'zero-error', label: 'Kesalahan Nol' },
  { id: 'reading-method', label: 'Cara Membaca' },
];

export const VernierCaliperEncyclopedia: React.FC<VernierCaliperEncyclopediaProps> = ({
  activePartId,
  onSelectPart,
  onApplyPrecision,
  onSimulateZeroError,
  onOpenParallax3D,
}) => {
  const [activeTab, setActiveTab] = useState<EncyclopediaTabId>('parts');
  const [hoveredPartId, setHoveredPartId] = useState<number | null>(null);

  const displayedPartId = hoveredPartId ?? activePartId;
  const displayedPart =
    VERNIER_12_PARTS.find((p) => p.id === displayedPartId) ?? VERNIER_12_PARTS[0];

  const isHighlighted = (id: number) => displayedPartId === id;

  return (
    <div className="rounded-2xl bg-slate-950/75 border border-white/12 p-4 sm:p-5 space-y-5">
      {/* 5-Tab Header Bar matching Reference Screenshot #8 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-sky-300 shrink-0" />
          <h4 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
            Ensiklopedia Lengkap Jangka Sorong
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-sky-500 text-slate-950 font-bold'
                  : 'bg-slate-900/80 text-[#94A3B8] hover:text-white border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PARTS & COMPONENTS (Interactive 12-Callout Anatomy Diagram) */}
      {activeTab === 'parts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-sm font-bold text-[#F4F1EA]">
              Anatomi 12 Bagian Jangka Sorong
            </div>
            <div className="text-xs text-[#94A3B8]">
              Arahkan kursor atau klik nomor 1–12 pada gambar — atau pilih komponen di daftar bawah
            </div>
          </div>

          {/* Interactive 12-Callout Technical Blueprint SVG */}
          <div className="rounded-xl bg-[#0B101C] border border-white/10 p-3">
            <svg
              viewBox="0 0 780 356"
              className="w-full h-auto select-none"
              role="img"
              aria-label="Diagram interaktif 12 bagian Jangka Sorong"
            >
              <defs>
                <linearGradient id="anatSteel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E2E8F0" />
                  <stop offset="45%" stopColor="#94A3B8" />
                  <stop offset="100%" stopColor="#64748B" />
                </linearGradient>
                <linearGradient id="anatBeam" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F1F5F9" />
                  <stop offset="50%" stopColor="#CBD5E1" />
                  <stop offset="100%" stopColor="#94A3B8" />
                </linearGradient>
                <linearGradient id="anatHighlight" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity="0.72" />
                </linearGradient>
              </defs>

              {/* Part #10: Depth Rod */}
              <rect
                x="634"
                y="179"
                width="96"
                height="10"
                rx="2"
                fill={isHighlighted(10) ? 'url(#anatHighlight)' : 'url(#anatBeam)'}
                stroke={isHighlighted(10) ? '#38BDF8' : '#475569'}
                strokeWidth={isHighlighted(10) ? 2.2 : 1}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(10)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(10)}
              />

              {/* Part #4: Inside Jaws (Fixed + Sliding upper knife edges) */}
              <path
                d="M 122 150 L 122 104 L 132 82 L 142 82 L 142 150 Z"
                fill={isHighlighted(4) ? 'url(#anatHighlight)' : 'url(#anatSteel)'}
                stroke={isHighlighted(4) ? '#38BDF8' : '#475569'}
                strokeWidth={isHighlighted(4) ? 2.2 : 1}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(4)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(4)}
              />
              <path
                d="M 314 150 L 314 82 L 324 82 L 334 104 L 334 150 Z"
                fill={isHighlighted(4) ? 'url(#anatHighlight)' : 'url(#anatSteel)'}
                stroke={isHighlighted(4) ? '#38BDF8' : '#475569'}
                strokeWidth={isHighlighted(4) ? 2.2 : 1}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(4)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(4)}
              />

              {/* Part #5: Main Scale Beam */}
              <rect
                x="136"
                y="150"
                width="500"
                height="62"
                rx="2"
                fill={isHighlighted(5) ? 'url(#anatHighlight)' : 'url(#anatBeam)'}
                stroke={isHighlighted(5) ? '#38BDF8' : '#475569'}
                strokeWidth={isHighlighted(5) ? 2.2 : 1}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(5)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(5)}
              />

              {/* Part #7: Imperial Upper Scale Highlight Zone */}
              <rect
                x="146"
                y="151"
                width="486"
                height="24"
                fill={isHighlighted(7) ? '#3B82F6' : 'transparent'}
                fillOpacity={isHighlighted(7) ? 0.35 : 0}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(7)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(7)}
              />
              {/* Imperial Ticks */}
              {Array.from({ length: 64 }, (_, i) => {
                const x = 148 + i * 7.5;
                const isInch = i % 16 === 0;
                const isHalf = i % 8 === 0 && !isInch;
                return (
                  <g key={`imp-${i}`} pointerEvents="none">
                    <line
                      x1={x}
                      y1="150"
                      x2={x}
                      y2={150 + (isInch ? 15 : isHalf ? 11 : 7)}
                      stroke="#0F172A"
                      strokeWidth={isInch ? 1.4 : 0.8}
                    />
                    {isInch && i > 0 && (
                      <text
                        x={x}
                        y="175"
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize="9"
                        fontWeight="700"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {i / 16}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Part #6: Metric Lower Scale Highlight Zone */}
              <rect
                x="146"
                y="186"
                width="486"
                height="25"
                fill={isHighlighted(6) ? '#3B82F6' : 'transparent'}
                fillOpacity={isHighlighted(6) ? 0.38 : 0}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(6)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(6)}
              />
              {/* Metric Ticks */}
              {Array.from({ length: 101 }, (_, m) => {
                const x = 148 + m * 4.7;
                const isCm = m % 10 === 0;
                const isHalf = m % 5 === 0 && !isCm;
                return (
                  <g key={`met-${m}`} pointerEvents="none">
                    <line
                      x1={x}
                      y1="212"
                      x2={x}
                      y2={212 - (isCm ? 15 : isHalf ? 10 : 6)}
                      stroke="#0F172A"
                      strokeWidth={isCm ? 1.3 : 0.75}
                    />
                    {isCm && m > 0 && (
                      <text
                        x={x}
                        y="194"
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {m}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Part #1 & #3: Fixed Jaw (Left Lower Block) */}
              <path
                d="M 106 148 L 142 148 L 142 292 L 122 292 L 106 270 Z"
                fill={
                  isHighlighted(1) || isHighlighted(3) ? 'url(#anatHighlight)' : 'url(#anatSteel)'
                }
                stroke={isHighlighted(1) || isHighlighted(3) ? '#60A5FA' : '#475569'}
                strokeWidth={isHighlighted(1) || isHighlighted(3) ? 2.5 : 1.1}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(1)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(1)}
              />

              {/* Part #3: Sliding Outside Jaw (Lower Movable) */}
              <path
                d="M 314 234 L 348 234 L 348 272 L 334 292 L 314 292 Z"
                fill={isHighlighted(3) ? 'url(#anatHighlight)' : 'url(#anatSteel)'}
                stroke={isHighlighted(3) ? '#60A5FA' : '#475569'}
                strokeWidth={isHighlighted(3) ? 2.4 : 1.1}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(3)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(3)}
              />

              {/* Part #2: Sliding Carriage Body */}
              <rect
                x="314"
                y="124"
                width="112"
                height="112"
                rx="5"
                fill={isHighlighted(2) ? 'url(#anatHighlight)' : 'url(#anatSteel)'}
                fillOpacity="0.96"
                stroke={isHighlighted(2) ? '#60A5FA' : '#334155'}
                strokeWidth={isHighlighted(2) ? 2.4 : 1.2}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(2)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(2)}
              />

              {/* Part #8: Metric Vernier Scale Window on Carriage */}
              <rect
                x="316"
                y="206"
                width="106"
                height="28"
                rx="2"
                fill={isHighlighted(8) ? '#3B82F6' : '#CBD5E1'}
                fillOpacity={isHighlighted(8) ? 0.65 : 0.9}
                stroke={isHighlighted(8) ? '#93C5FD' : '#475569'}
                strokeWidth={isHighlighted(8) ? 2 : 0.8}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(8)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(8)}
              />
              {Array.from({ length: 21 }, (_, v) => {
                const vx = 320 + v * 4.5;
                const isMajor = v % 5 === 0;
                return (
                  <g key={`av-${v}`} pointerEvents="none">
                    <line
                      x1={vx}
                      y1="206"
                      x2={vx}
                      y2={206 + (isMajor ? 12 : 7)}
                      stroke={v === 0 && isHighlighted(9) ? '#FBBF24' : '#0F172A'}
                      strokeWidth={v === 0 && isHighlighted(9) ? 2.8 : isMajor ? 1.2 : 0.7}
                    />
                    {isMajor && (
                      <text
                        x={vx}
                        y="229"
                        textAnchor="middle"
                        fill={v === 0 && isHighlighted(9) ? '#FDE68A' : '#0F172A'}
                        fontSize="7.5"
                        fontWeight="700"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {v}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Part #9: Vernier Zero Highlight Marker */}
              {isHighlighted(9) && (
                <circle
                  cx="320"
                  cy="214"
                  r="10"
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="2.4"
                />
              )}

              {/* Part #12: Locking Screw on Top of Carriage */}
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(12)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(12)}
              >
                <circle
                  cx="402"
                  cy="137"
                  r="9.5"
                  fill={isHighlighted(12) ? '#3B82F6' : '#CBD5E1'}
                  stroke={isHighlighted(12) ? '#93C5FD' : '#334155'}
                  strokeWidth={isHighlighted(12) ? 2.4 : 1.2}
                />
                <line x1="395" y1="137" x2="409" y2="137" stroke="#0F172A" strokeWidth="1.6" />
              </g>

              {/* Part #11: Thumb Roller below Carriage */}
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPartId(11)}
                onMouseLeave={() => setHoveredPartId(null)}
                onClick={() => onSelectPart(11)}
              >
                <rect
                  x="356"
                  y="236"
                  width="54"
                  height="22"
                  rx="3"
                  fill={isHighlighted(11) ? 'url(#anatHighlight)' : 'url(#anatSteel)'}
                  stroke={isHighlighted(11) ? '#60A5FA' : '#334155'}
                  strokeWidth={isHighlighted(11) ? 2.2 : 1.1}
                />
                {Array.from({ length: 11 }, (_, k) => (
                  <line
                    key={k}
                    x1={361 + k * 4.4}
                    y1="238"
                    x2={361 + k * 4.4}
                    y2="256"
                    stroke="#1E293B"
                    strokeWidth="1"
                  />
                ))}
              </g>

              {/* 12 Dashed Leader Lines + Numbered Circular Callout Badges */}
              {VERNIER_12_PARTS.map((part) => {
                const active = isHighlighted(part.id);
                return (
                  <g
                    key={part.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredPartId(part.id)}
                    onMouseLeave={() => setHoveredPartId(null)}
                    onClick={() => onSelectPart(part.id)}
                  >
                    {part.anchors.map((a, idx) => (
                      <g key={idx}>
                        <line
                          x1={part.badgeX}
                          y1={part.badgeY}
                          x2={a.x}
                          y2={a.y}
                          stroke={active ? '#38BDF8' : '#64748B'}
                          strokeWidth={active ? 2 : 1.2}
                          strokeDasharray={active ? 'none' : '4 3'}
                        />
                        <circle
                          cx={a.x}
                          cy={a.y}
                          r={active ? 4 : 3}
                          fill={active ? '#38BDF8' : '#94A3B8'}
                        />
                      </g>
                    ))}

                    <circle
                      cx={part.badgeX}
                      cy={part.badgeY}
                      r={active ? 15.5 : 13.5}
                      fill={active ? '#3B82F6' : '#1E293B'}
                      stroke={active ? '#BAE6FD' : '#64748B'}
                      strokeWidth={active ? 2.2 : 1.3}
                    />
                    <text
                      x={part.badgeX}
                      y={part.badgeY + 4.5}
                      textAnchor="middle"
                      fill={active ? '#FFFFFF' : '#CBD5E1'}
                      fontSize="11.5"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {part.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Active Selected Part Deep Explanation Panel */}
          <div className="rounded-xl bg-slate-900/80 border border-sky-400/35 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-sky-500 text-slate-950 font-mono font-bold text-sm flex items-center justify-center shrink-0">
                  {displayedPart.id}
                </span>
                <div>
                  <h5 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
                    {displayedPart.nameId}
                  </h5>
                  <div className="text-xs font-mono text-[#94A3B8]">
                    {displayedPart.nameEn} · Kategori: {displayedPart.category}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onSelectPart(displayedPart.id === 1 ? 12 : displayedPart.id - 1)
                  }
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-950/80 border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  ← Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSelectPart(displayedPart.id === 12 ? 1 : displayedPart.id + 1)
                  }
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-950/80 border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Berikutnya →
                </button>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
              {displayedPart.detailedDesc}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="rounded-lg bg-slate-950/75 border border-white/8 p-3 space-y-1">
                <div className="text-[11px] font-mono font-bold text-emerald-300">
                  Cara Menggunakan
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {displayedPart.usageStep}
                </p>
              </div>
              <div className="rounded-lg bg-slate-950/75 border border-white/8 p-3 space-y-1">
                <div className="text-[11px] font-mono font-bold text-amber-300">
                  Tips Ketelitian &amp; Perawatan
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {displayedPart.accuracyTip}
                </p>
              </div>
            </div>
          </div>

          {/* 12-Part Interactive Selector Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {VERNIER_12_PARTS.map((part) => {
              const selected = part.id === displayedPartId;
              return (
                <button
                  key={part.id}
                  type="button"
                  onMouseEnter={() => setHoveredPartId(part.id)}
                  onMouseLeave={() => setHoveredPartId(null)}
                  onClick={() => onSelectPart(part.id)}
                  className={`text-left rounded-xl p-3 border transition-colors cursor-pointer space-y-1 ${
                    selected
                      ? 'bg-sky-500/18 border-sky-400/70'
                      : 'bg-slate-900/55 border-white/8 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-full font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-[#CBD5E1]'
                      }`}
                    >
                      {part.id}
                    </span>
                    <span className="text-xs font-bold text-[#F4F1EA] truncate">
                      {part.nameId}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] leading-snug line-clamp-2">
                    {part.shortDesc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: VERNIER TYPES */}
      {activeTab === 'types' && (
        <div className="space-y-5">
          <div className="space-y-2">
            <h5 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA] flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-300 shrink-0" />
              <span>1. Jenis Skala Nonius Berdasarkan Ketelitian (NST)</span>
            </h5>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {VERNIER_PRECISION_TYPES.map((t) => (
                <div
                  key={t.precisionMm}
                  className="rounded-xl bg-slate-900/70 border border-white/10 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="font-display text-sm font-bold text-sky-300">{t.title}</div>
                    <div className="text-xs font-mono text-amber-200">{t.divisions}</div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{t.spanRatio}</p>
                    <div className="text-xs font-mono text-emerald-300">
                      Ketidakpastian Δx: {t.deltaX}
                    </div>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{t.typicalUse}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyPrecision(t.precisionMm)}
                    className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-sky-500/20 border border-sky-400/50 text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                  >
                    Coba Skala {t.precisionMm.toString().replace('.', ',')} mm di Simulator
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h5 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
              2. Jenis Jangka Sorong Berdasarkan Sistem Pembacaan
            </h5>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-900/95 text-[#94A3B8] font-mono text-[11px] uppercase border-b border-white/10">
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Tipe Alat</th>
                    <th className="py-2.5 px-3.5">Mekanisme Kerja</th>
                    <th className="py-2.5 px-3.5">Kelebihan</th>
                    <th className="py-2.5 px-3.5">Keterbatasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {CALIPER_HARDWARE_FAMILIES.map((fam) => (
                    <tr key={fam.name} className="bg-slate-950/50">
                      <td className="py-2.5 px-3.5 font-semibold text-[#F4F1EA] align-top whitespace-nowrap">
                        {fam.name}
                      </td>
                      <td className="py-2.5 px-3.5 text-[#CBD5E1] align-top">{fam.mechanism}</td>
                      <td className="py-2.5 px-3.5 text-emerald-300 align-top">{fam.pros}</td>
                      <td className="py-2.5 px-3.5 text-amber-200 align-top">{fam.cons}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LEAST COUNT (NST) */}
      {activeTab === 'least-count' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900/70 border border-sky-400/25 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F4F1EA]">
              <Sliders className="w-4 h-4 text-sky-300 shrink-0" />
              <span>Konsep Nilai Skala Terkecil (NST / Least Count)</span>
            </div>
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
              <strong>Nilai Skala Terkecil (NST)</strong> atau <em>Least Count (LC)</em> adalah
              ukuran terkecil yang dapat diukur secara pasti oleh jangka sorong. Nilainya berasal
              dari selisih panjang 1 strip Skala Utama (1 MSD) dengan 1 strip Skala Nonius (1 VSD).
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 font-mono text-xs sm:text-sm">
              <div className="rounded-lg bg-slate-950/85 border border-white/10 p-3 text-sky-300 font-bold">
                NST = 1 Skala Utama − 1 Skala Nonius
              </div>
              <div className="rounded-lg bg-slate-950/85 border border-white/10 p-3 text-emerald-300 font-bold">
                NST = (Nilai 1 Skala Utama) / (Jumlah Strip Nonius)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-2">
              <div className="text-sky-300 font-bold">10 Strip Nonius (SMA)</div>
              <div className="text-[#CBD5E1]">10 VSD = 9 mm → 1 VSD = 0,9 mm</div>
              <div className="text-emerald-300 font-bold">NST = 1 − 0,9 = 0,1 mm = 0,01 cm</div>
              <div className="text-amber-300">Δx = ½ × 0,01 cm = 0,005 cm</div>
            </div>
            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-2">
              <div className="text-sky-300 font-bold">20 Strip Nonius (Teknik)</div>
              <div className="text-[#CBD5E1]">20 VSD = 19 mm → 1 VSD = 0,95 mm</div>
              <div className="text-emerald-300 font-bold">NST = 1 − 0,95 = 0,05 mm</div>
              <div className="text-amber-300">Δx = ½ × 0,05 mm = 0,025 mm</div>
            </div>
            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-2">
              <div className="text-sky-300 font-bold">50 Strip Nonius (Presisi)</div>
              <div className="text-[#CBD5E1]">50 VSD = 49 mm → 1 VSD = 0,98 mm</div>
              <div className="text-emerald-300 font-bold">NST = 1 − 0,98 = 0,02 mm</div>
              <div className="text-amber-300">Δx = ½ × 0,02 mm = 0,01 mm</div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ZERO ERROR */}
      {activeTab === 'zero-error' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900/70 border border-amber-400/25 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F4F1EA]">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Kesalahan Nol (Zero Error) &amp; Koreksi Nol</span>
            </div>
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
              Kesalahan nol terjadi ketika rahang jangka sorong ditutup rapat sempurna (tanpa benda),
              tetapi garis <strong>0 skala nonius tidak tepat segaris dengan garis 0 skala utama</strong>{' '}
              akibat keausan rahang atau benturan. Rumus umum koreksi selalu:{' '}
              <span className="font-mono font-bold text-emerald-300">
                Hasil Sebenarnya = Pembacaan Teramati − Kesalahan Nol
              </span>
              .
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-900/65 border border-emerald-400/25 p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-emerald-300">
                  1. Tanpa Kesalahan Nol (0,00 mm)
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Saat rahang rapat, garis 0 nonius tepat lurus dengan garis 0 skala utama. Tidak
                  perlu koreksi apa pun.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSimulateZeroError(0)}
                className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
              >
                Reset Zero Error (0 mm)
              </button>
            </div>

            <div className="rounded-xl bg-slate-900/65 border border-amber-400/30 p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-amber-300">
                  2. Kesalahan Nol Positif (+)
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Garis 0 nonius berada di <strong>sebelah kanan</strong> garis 0 skala utama saat
                  rahang rapat. Alat membaca terlalu besar, sehingga hasil ukur harus{' '}
                  <strong>dikurangi</strong> kesalahan nol.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSimulateZeroError(0.3)}
                className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/30 cursor-pointer"
              >
                Simulasikan Nol Positif (+0,3 mm)
              </button>
            </div>

            <div className="rounded-xl bg-slate-900/65 border border-rose-400/30 p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-rose-300">
                  3. Kesalahan Nol Negatif (−)
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Garis 0 nonius berada di <strong>sebelah kiri</strong> garis 0 skala utama saat
                  rahang rapat. Alat membaca terlalu kecil, sehingga hasil ukur harus{' '}
                  <strong>ditambah</strong> besar kesalahan nol.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSimulateZeroError(-0.2)}
                className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:bg-rose-500/30 cursor-pointer"
              >
                Simulasikan Nol Negatif (−0,2 mm)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: READING METHOD & PARALLAX */}
      {activeTab === 'reading-method' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>5 Langkah Standar Membaca Jangka Sorong</span>
              </div>
              <ol className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed">
                <li>
                  <strong className="text-[#F4F1EA]">1. Kalibrasi Nol:</strong> Bersihkan rahang,
                  rapatkan, lalu pastikan garis 0 nonius sejajar garis 0 utama (catat jika ada Zero
                  Error).
                </li>
                <li>
                  <strong className="text-[#F4F1EA]">2. Jepit Benda &amp; Kunci:</strong> Pilih
                  rahang sesuai tujuan (luar, dalam, atau kedalaman), jepit lembut memakai roda ibu
                  jari, lalu kencangkan sekrup pengunci.
                </li>
                <li>
                  <strong className="text-[#F4F1EA]">3. Baca Skala Utama (SU / MSR):</strong> Lihat
                  garis angka <span className="font-mono text-sky-300 font-bold">0</span> skala
                  nonius, catat nilai garis skala utama terakhir di sebelah kirinya.
                </li>
                <li>
                  <strong className="text-[#F4F1EA]">4. Cari Garis Berimpit (SN / VSR):</strong>{' '}
                  Cari satu garis nonius yang paling lurus/berimpit dengan garis skala utama, lalu
                  kalikan dengan NST alat (<span className="font-mono">0,1 / 0,05 / 0,02 mm</span>).
                </li>
                <li>
                  <strong className="text-[#F4F1EA]">5. Jumlahkan &amp; Laporkan:</strong> Hitung{' '}
                  <span className="font-mono text-emerald-300 font-bold">
                    Hasil = SU + (SN × NST) − Zero Error
                  </span>{' '}
                  lalu tuliskan laporan pengukuran tunggal{' '}
                  <span className="font-mono font-bold text-amber-200">x ± Δx</span>.
                </li>
              </ol>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-slate-900/65 border border-amber-400/25 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>Menghindari Kesalahan Paralaks</span>
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Karena pelat skala nonius memiliki ketebalan fisik sedikit lebih tinggi daripada
                  permukaan batang skala utama, melihat skala dari sudut miring (kiri/kanan) membuat
                  garis yang tampak berimpit bergeser 1 hingga 4 strip!
                </p>
                <div className="rounded-lg bg-slate-950/75 border border-white/8 p-2.5 text-xs text-[#E2E8F0]">
                  <strong className="text-sky-300">Aturan Emas:</strong> Posisikan mata tepat tegak
                  lurus (<strong>90°</strong>) di atas garis yang sedang dibaca.
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenParallax3D}
                className="w-full py-2.5 px-3 rounded-lg text-xs font-bold bg-sky-500/25 border border-sky-400/60 text-sky-100 hover:bg-sky-500/35 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>Uji Efek Kesalahan Paralaks di Mode 3D</span>
              </button>
            </div>
          </div>

          {/* 4 Measurement Techniques Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              {
                title: '1. Diameter / Lebar Luar',
                desc: 'Gunakan Rahang Luar bawah (bagian datar) untuk batang, bola, silinder, dan pelat.',
              },
              {
                title: '2. Diameter Dalam',
                desc: 'Masukkan ujung pisau Rahang Dalam atas ke rongga pipa/cincin dan buka sampai menyentuh dinding.',
              },
              {
                title: '3. Kedalaman Lubang',
                desc: 'Sandarkan ujung kanan batang utama pada bibir lubang lalu julurkan Tangkai Kedalaman hingga dasar.',
              },
              {
                title: '4. Panjang Bertingkat (Step)',
                desc: 'Tempelkan bahu belakang pangkal rahang tetap pada tepi atas undakan dan geser hingga menyentuh bidang bawah.',
              },
            ].map((tech) => (
              <div
                key={tech.title}
                className="rounded-xl bg-slate-900/55 border border-white/8 p-3 space-y-1"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#F4F1EA]">
                  <Ruler className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span>{tech.title}</span>
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">{tech.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
