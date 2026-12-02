import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Compass,
  Eye,
  Layers,
  Scissors,
  Sliders,
} from 'lucide-react';
import {
  MicrometerInstrumentType,
  MicrometerPartInfo,
  MicrometerScrewType,
  formatMicroId,
  getMicrometerPartsByType,
} from './micrometerData';

interface MicrometerEncyclopediaProps {
  instrumentType: MicrometerInstrumentType;
  activePartId: number;
  onSelectPart: (partId: number) => void;
  onSelectInstrumentType: (type: MicrometerInstrumentType) => void;
  onApplyScrewType: (screwType: MicrometerScrewType) => void;
  onSimulateZeroError: (offsetMm: number) => void;
  onOpenParallax3D: () => void;
  onOpenCutaway3D: () => void;
}

type EncTab = 'parts' | 'types' | 'least-count' | 'zero-error' | 'reading-method';

const CATEGORY_COLORS: Record<MicrometerPartInfo['category'], string> = {
  'Rangka & Kontak': 'text-sky-300 border-sky-400/40 bg-sky-500/12',
  Skala: 'text-amber-300 border-amber-400/40 bg-amber-500/12',
  'Mekanisme Ulir': 'text-emerald-300 border-emerald-400/40 bg-emerald-500/12',
};

export const MicrometerEncyclopedia: React.FC<MicrometerEncyclopediaProps> = ({
  instrumentType,
  activePartId,
  onSelectPart,
  onSelectInstrumentType,
  onApplyScrewType,
  onSimulateZeroError,
  onOpenParallax3D,
  onOpenCutaway3D,
}) => {
  const [tab, setTab] = useState<EncTab>('parts');

  const parts = getMicrometerPartsByType(instrumentType);
  const selectedPart = parts.find((p) => p.id === activePartId) ?? parts[0];

  const tabs: { id: EncTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'parts',
      label: `1. Bagian & Komponen (${parts.length})`,
      icon: <Layers className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'types',
      label: '2. Jenis Mikrometer',
      icon: <Compass className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'least-count',
      label: '3. Ketelitian (NST)',
      icon: <Sliders className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'zero-error',
      label: '4. Kesalahan Nol',
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'reading-method',
      label: '5. Cara Membaca',
      icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  const diagramTitle =
    instrumentType === 'depth'
      ? 'Bagian Mikrometer Kedalaman (9 Komponen)'
      : instrumentType === 'inside'
      ? 'Bagian Mikrometer Dalam Tipe Kaliper (8 Komponen)'
      : 'Bagian Mikrometer Sekrup Luar (10 Komponen)';

  return (
    <div className="rounded-xl bg-[#0B1222]/90 border border-white/12 p-4 sm:p-5 space-y-4">
      {/* Header & Tab Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h4 className="text-sm sm:text-base font-bold text-[#F4F1EA]">
            Ensiklopedia Lengkap &amp; Anatomi Mikrometer Sekrup
          </h4>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Pelajari fungsi setiap bagian untuk tipe Luar (10), Kedalaman (9), &amp; Dalam (8),
            rumus NST ulir, koreksi kesalahan nol, dan mekanisme ulir cutaway 3D.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'bg-slate-950/80 border border-white/10 text-[#CBD5E1] hover:text-white hover:border-sky-400/50'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: INTERACTIVE PARTS BLUEPRINT (10 OUTSIDE / 9 DEPTH / 8 INSIDE) */}
      {tab === 'parts' && (
        <div className="space-y-4">
          {/* Instrument Blueprint Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#F4F1EA]">{diagramTitle}</div>
              <div className="text-[11px] text-[#94A3B8]">
                Arahkan atau klik nomor callout pada diagram teknik — atau pilih kartu bagian di bawah
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-slate-950/90 border border-white/12 p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: 'outside', label: 'Luar (10)' },
                  { id: 'depth', label: 'Kedalaman (9)' },
                  { id: 'inside', label: 'Dalam (8)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectInstrumentType(opt.id)}
                  className={`px-2.5 py-1 rounded-md cursor-pointer whitespace-nowrap ${
                    instrumentType === opt.id
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Technical Blueprint SVG */}
          <div className="rounded-xl bg-[#070B14] border border-white/10 p-3">
            <svg
              viewBox="0 0 800 340"
              className="w-full h-auto select-none"
              role="img"
              aria-label={diagramTitle}
            >
              <defs>
                <linearGradient id="bpMicroSteel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E2E8F0" />
                  <stop offset="45%" stopColor="#94A3B8" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
                <linearGradient id="bpMicroFrame" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#93C5FD" />
                  <stop offset="55%" stopColor="#60A5FA" />
                  <stop offset="100%" stopColor="#2563EB" />
                </linearGradient>
              </defs>

              {/* Instrument-specific clean vector engineering silhouette */}
              {instrumentType === 'outside' && (
                <g>
                  {/* 1. C-Frame */}
                  <path
                    d="M 118 136 L 184 136 L 184 184 L 138 184 C 102 184 86 226 112 262 C 138 292 204 298 242 276 L 250 292 C 194 322 104 316 74 268 C 44 220 56 154 118 136 Z"
                    fill={selectedPart.id === 1 ? 'url(#bpMicroFrame)' : 'url(#bpMicroSteel)'}
                    stroke={selectedPart.id === 1 ? '#7DD3FC' : '#334155'}
                    strokeWidth={selectedPart.id === 1 ? 2.2 : 1.2}
                    className="cursor-pointer"
                    onClick={() => onSelectPart(1)}
                  />
                  {/* Carbon heat shield strip inside C-frame */}
                  <path
                    d="M 80 218 C 80 250 96 274 126 286"
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  {/* 2. Anvil */}
                  <rect
                    x="184"
                    y="150"
                    width="24"
                    height="24"
                    rx="1.5"
                    fill={selectedPart.id === 2 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(2)}
                  />
                  {/* 3. Spindle */}
                  <rect
                    x="240"
                    y="153"
                    width="136"
                    height="18"
                    fill={selectedPart.id === 3 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(3)}
                  />
                  {/* 4. Lock Nut */}
                  <rect
                    x="376"
                    y="144"
                    width="24"
                    height="36"
                    rx="2"
                    fill={selectedPart.id === 4 ? '#FBBF24' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(4)}
                  />
                  {/* 5, 6, 7. Sleeve + Main Scale + Datum Line */}
                  <rect
                    x="400"
                    y="142"
                    width="162"
                    height="40"
                    rx="2"
                    fill={
                      selectedPart.id === 6 ? '#60A5FA' : 'url(#bpMicroSteel)'
                    }
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(6)}
                  />
                  <line
                    x1="406"
                    y1="162"
                    x2="562"
                    y2="162"
                    stroke={selectedPart.id === 7 ? '#F59E0B' : '#0F172A'}
                    strokeWidth={selectedPart.id === 7 ? 2.5 : 1.5}
                    className="cursor-pointer"
                    onClick={() => onSelectPart(7)}
                  />
                  {Array.from({ length: 13 }, (_, m) => {
                    const x = 410 + m * 12;
                    return (
                      <g key={`bpo-${m}`} onClick={() => onSelectPart(5)} className="cursor-pointer">
                        <line
                          x1={x}
                          y1="162"
                          x2={x}
                          y2={m % 5 === 0 ? 150 : 155}
                          stroke={selectedPart.id === 5 ? '#0284C7' : '#0F172A'}
                          strokeWidth={m % 5 === 0 ? 1.5 : 1}
                        />
                        {m < 12 && (
                          <line
                            x1={x + 6}
                            y1="162"
                            x2={x + 6}
                            y2="170"
                            stroke={selectedPart.id === 5 ? '#0284C7' : '#0F172A'}
                            strokeWidth="1"
                          />
                        )}
                      </g>
                    );
                  })}
                  {/* 8 & 9. Thimble + Circular Scale */}
                  <polygon
                    points="562,140 584,132 584,192 562,184"
                    fill={selectedPart.id === 9 ? '#FBBF24' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(9)}
                  />
                  <rect
                    x="584"
                    y="132"
                    width="90"
                    height="60"
                    rx="3"
                    fill={selectedPart.id === 8 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(8)}
                  />
                  {/* 10. Ratchet Stop */}
                  <rect
                    x="674"
                    y="148"
                    width="48"
                    height="28"
                    rx="3"
                    fill={selectedPart.id === 10 ? '#34D399' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(10)}
                  />
                </g>
              )}

              {instrumentType === 'depth' && (
                <g>
                  {/* 3. Measuring Rod */}
                  <rect
                    x="74"
                    y="168"
                    width="112"
                    height="14"
                    rx="1.5"
                    fill={selectedPart.id === 3 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(3)}
                  />
                  {/* 1 & 2. Hardened Base Block */}
                  <rect
                    x="184"
                    y="78"
                    width="34"
                    height="194"
                    rx="3"
                    fill={selectedPart.id === 1 ? 'url(#bpMicroFrame)' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(1)}
                  />
                  <rect
                    x="184"
                    y="80"
                    width="5"
                    height="190"
                    fill={selectedPart.id === 2 ? '#FBBF24' : '#F8FAFC'}
                    className="cursor-pointer"
                    onClick={() => onSelectPart(2)}
                  />
                  {/* 4. Lock Clamp */}
                  <rect
                    x="218"
                    y="150"
                    width="64"
                    height="50"
                    rx="3"
                    fill={selectedPart.id === 4 ? '#FBBF24' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(4)}
                  />
                  {/* 5 & 6. Reverse Sleeve */}
                  <rect
                    x="282"
                    y="152"
                    width="244"
                    height="46"
                    rx="2"
                    fill={selectedPart.id === 5 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(5)}
                  />
                  <line x1="292" y1="175" x2="524" y2="175" stroke="#0F172A" strokeWidth="1.6" />
                  {Array.from({ length: 16 }, (_, m) => {
                    const x = 514 - m * 14;
                    return (
                      <line
                        key={`bpd-${m}`}
                        x1={x}
                        y1="175"
                        x2={x}
                        y2={m % 5 === 0 ? 160 : 167}
                        stroke={selectedPart.id === 6 ? '#0284C7' : '#0F172A'}
                        strokeWidth={m % 5 === 0 ? 1.5 : 1}
                        className="cursor-pointer"
                        onClick={() => onSelectPart(6)}
                      />
                    );
                  })}
                  {/* 7 & 8. Thimble */}
                  <polygon
                    points="526,150 554,142 554,208 526,200"
                    fill={selectedPart.id === 8 ? '#FBBF24' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(8)}
                  />
                  <rect
                    x="554"
                    y="142"
                    width="106"
                    height="66"
                    rx="3"
                    fill={selectedPart.id === 7 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(7)}
                  />
                  {/* 9. Ratchet Stop */}
                  <rect
                    x="660"
                    y="158"
                    width="48"
                    height="34"
                    rx="3"
                    fill={selectedPart.id === 9 ? '#34D399' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(9)}
                  />
                </g>
              )}

              {instrumentType === 'inside' && (
                <g>
                  {/* 3. Guide Spindle */}
                  <rect
                    x="156"
                    y="166"
                    width="136"
                    height="18"
                    fill={selectedPart.id === 3 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(3)}
                  />
                  {/* 2. Moving Left Jaw */}
                  <path
                    d="M 142 104 Q 156 104 162 124 L 162 198 L 136 198 L 136 104 Z"
                    fill={selectedPart.id === 2 || selectedPart.id === 1 ? 'url(#bpMicroFrame)' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(2)}
                  />
                  {/* 1. Fixed Right Jaw */}
                  <path
                    d="M 284 104 Q 270 104 264 124 L 264 206 L 290 206 L 290 104 Z"
                    fill={selectedPart.id === 1 ? 'url(#bpMicroFrame)' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(1)}
                  />
                  {/* 4. Lock Clamp */}
                  <rect
                    x="278"
                    y="150"
                    width="44"
                    height="68"
                    rx="3"
                    fill={selectedPart.id === 4 ? '#FBBF24' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(4)}
                  />
                  {/* 5 & 6. Reverse Sleeve */}
                  <rect
                    x="322"
                    y="152"
                    width="210"
                    height="46"
                    rx="2"
                    fill={selectedPart.id === 5 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(5)}
                  />
                  <line x1="330" y1="175" x2="530" y2="175" stroke="#0F172A" strokeWidth="1.6" />
                  {Array.from({ length: 14 }, (_, m) => {
                    const x = 520 - m * 14;
                    return (
                      <line
                        key={`bpi-${m}`}
                        x1={x}
                        y1="175"
                        x2={x}
                        y2={m % 5 === 0 ? 160 : 167}
                        stroke={selectedPart.id === 6 ? '#0284C7' : '#0F172A'}
                        strokeWidth={m % 5 === 0 ? 1.5 : 1}
                        className="cursor-pointer"
                        onClick={() => onSelectPart(6)}
                      />
                    );
                  })}
                  {/* 7. Thimble */}
                  <polygon
                    points="532,150 560,142 560,208 532,200"
                    fill={selectedPart.id === 7 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(7)}
                  />
                  <rect
                    x="560"
                    y="142"
                    width="102"
                    height="66"
                    rx="3"
                    fill={selectedPart.id === 7 ? '#60A5FA' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(7)}
                  />
                  {/* 8. Ratchet Stop */}
                  <rect
                    x="662"
                    y="158"
                    width="48"
                    height="34"
                    rx="3"
                    fill={selectedPart.id === 8 ? '#34D399' : 'url(#bpMicroSteel)'}
                    stroke="#334155"
                    className="cursor-pointer"
                    onClick={() => onSelectPart(8)}
                  />
                </g>
              )}

              {/* Numbered Callout Pins & Dashed Leader Lines */}
              {parts.map((part) => {
                const isSelected = part.id === selectedPart.id;
                return (
                  <g
                    key={`pin-${part.id}`}
                    onClick={() => onSelectPart(part.id)}
                    onMouseEnter={() => onSelectPart(part.id)}
                    className="cursor-pointer"
                  >
                    {part.anchors.map((a, idx) => (
                      <g key={`anc-${part.id}-${idx}`}>
                        <line
                          x1={part.badgeX}
                          y1={part.badgeY}
                          x2={a.x}
                          y2={a.y}
                          stroke={isSelected ? '#38BDF8' : '#64748B'}
                          strokeWidth={isSelected ? 1.8 : 1.1}
                          strokeDasharray={isSelected ? undefined : '4 3'}
                        />
                        <circle
                          cx={a.x}
                          cy={a.y}
                          r={isSelected ? 3.8 : 2.8}
                          fill={isSelected ? '#38BDF8' : '#94A3B8'}
                        />
                      </g>
                    ))}
                    <circle
                      cx={part.badgeX}
                      cy={part.badgeY}
                      r={isSelected ? 17 : 14}
                      fill={isSelected ? '#38BDF8' : '#1E293B'}
                      stroke={isSelected ? '#E0F2FE' : '#64748B'}
                      strokeWidth={isSelected ? 2 : 1.3}
                    />
                    <text
                      x={part.badgeX}
                      y={part.badgeY + 4.5}
                      textAnchor="middle"
                      fill={isSelected ? '#082F49' : '#F8FAFC'}
                      fontSize="12"
                      fontWeight="800"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {part.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Part Deep Explanation Card */}
          <div className="rounded-xl bg-slate-950/90 border border-sky-400/35 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-sky-500 text-slate-950 font-mono font-black text-xs flex items-center justify-center shrink-0">
                  {selectedPart.id}
                </span>
                <div>
                  <div className="text-sm font-bold text-[#F4F1EA]">
                    {selectedPart.nameId}
                  </div>
                  <div className="text-[11px] font-mono text-[#94A3B8]">
                    {selectedPart.nameEn}
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${
                  CATEGORY_COLORS[selectedPart.category]
                }`}
              >
                {selectedPart.category}
              </span>
            </div>

            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {selectedPart.detailedDesc}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-xs">
              <div className="rounded-lg bg-slate-900/80 border border-white/10 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-1">
                  Cara Menggunakan
                </div>
                <p className="text-[#CBD5E1] leading-relaxed">{selectedPart.usageStep}</p>
              </div>
              <div className="rounded-lg bg-slate-900/80 border border-white/10 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                  Tips Presisi &amp; Ujian
                </div>
                <p className="text-[#CBD5E1] leading-relaxed">{selectedPart.accuracyTip}</p>
              </div>
            </div>
          </div>

          {/* All Parts Selector Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {parts.map((part) => {
              const active = part.id === selectedPart.id;
              return (
                <button
                  key={part.id}
                  type="button"
                  onClick={() => onSelectPart(part.id)}
                  className={`text-left rounded-lg p-3 border transition-colors cursor-pointer space-y-1 ${
                    active
                      ? 'bg-sky-500/18 border-sky-400/75'
                      : 'bg-slate-950/75 border-white/10 hover:border-sky-400/45'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded-full font-mono text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-[#CBD5E1]'
                      }`}
                    >
                      {part.id}
                    </span>
                    <span className="text-xs font-bold text-[#F4F1EA] leading-tight">
                      {part.nameId}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] leading-snug">
                    {part.shortDesc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: 3 MICROMETER TYPES */}
      {tab === 'types' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              id: 'outside' as MicrometerInstrumentType,
              title: 'Mikrometer Luar (Outside)',
              range: '0 – 25 mm (Standar SMA)',
              formula: 'TR = SU + (SP × 0,01)',
              desc: 'Memiliki rangka huruf C dengan pelat isolator panas. Digunakan untuk mengukur diameter luar bola bearing, kawat tembaga, ketebalan pelat logam, dan koin.',
              scaleRule: 'Skala utama normal (kiri → kanan: 0 ke 25 mm).',
            },
            {
              id: 'depth' as MicrometerInstrumentType,
              title: 'Mikrometer Kedalaman (Depth)',
              range: '0 – 100 mm (4 batang ganti)',
              formula: 'Kedalaman = Batang + SU + (SP × 0,01)',
              desc: 'Memiliki landasan datar rata dan batang ukur yang dapat diganti (0–25, 25–50, 50–75, 75–100 mm) untuk mengukur lubang buntu, alur pasak, dan undakan.',
              scaleRule: 'Skala utama TERBALIK (kanan → kiri: 0 ke 25 mm).',
            },
            {
              id: 'inside' as MicrometerInstrumentType,
              title: 'Mikrometer Dalam (Inside)',
              range: '5 – 30 mm (Rahang karbida)',
              formula: 'Bore = 5,00 + SU + (SP × 0,01)',
              desc: 'Memiliki sepasang rahang kaliper berlapis karbida yang membuka keluar untuk mengukur diameter dalam cincin bearing, pipa, dan celah presisi.',
              scaleRule: 'Skala utama TERBALIK + offset minimum rahang 5,00 mm.',
            },
          ].map((item) => {
            const active = instrumentType === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl p-4 border space-y-2.5 flex flex-col justify-between ${
                  active
                    ? 'bg-sky-500/15 border-sky-400/70'
                    : 'bg-slate-950/80 border-white/10'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="text-sm font-bold text-[#F4F1EA]">{item.title}</div>
                  <div className="text-[11px] font-mono text-sky-300">{item.range}</div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{item.desc}</p>
                  <div className="rounded-lg bg-slate-900/90 border border-white/10 p-2 text-[11px] font-mono text-amber-300">
                    {item.formula}
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">{item.scaleRule}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectInstrumentType(item.id)}
                  className="w-full py-2 rounded-lg bg-sky-500/20 border border-sky-400/55 text-xs font-bold text-sky-100 hover:bg-sky-500/30 cursor-pointer"
                >
                  {active ? 'Sedang Aktif di Simulator' : `Coba ${item.title}`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: LEAST COUNT (NST) & SCREW PITCH */}
      {tab === 'least-count' && (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-950/85 border border-white/10 p-4 space-y-2">
            <div className="text-xs font-bold text-amber-300 font-mono">
              Rumus Nilai Skala Terkecil (NST / Least Count) Mikrometer Sekrup
            </div>
            <div className="text-sm sm:text-base font-mono font-black text-[#F4F1EA]">
              NST = Pitch Ulir / Jumlah Skala Putar (Thimble)
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              <strong>Pitch (kisar ulir)</strong> adalah jarak maju/mundur poros geser dalam tepat{' '}
              <strong>1 putaran penuh</strong> selubung putar (thimble). Ketidakpastian pengukuran tunggalnya
              adalah <strong>Δx = ½ × NST = 0,005 mm</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                screw: '0.5x50' as MicrometerScrewType,
                title: 'Ulir Standar SMA: 0,5 mm × 50 Bagian',
                calc: 'NST = 0,5 mm / 50 = 0,01 mm',
                note: '1 putaran penuh thimble menggeser poros 0,50 mm. Selubung utama memiliki garis atas (1 mm) dan garis bawah (+0,5 mm). Paling umum dipakai di sekolah & bengkel.',
              },
              {
                screw: '1.0x100' as MicrometerScrewType,
                title: 'Ulir Cepat: 1,0 mm × 100 Bagian',
                calc: 'NST = 1,0 mm / 100 = 0,01 mm',
                note: '1 putaran penuh thimble menggeser poros 1,00 mm penuh tanpa memerlukan garis bawah 0,5 mm. Mengurangi risiko salah baca +0,5 mm pada pengukuran cepat.',
              },
            ].map((item) => (
              <div
                key={item.screw}
                className="rounded-xl bg-slate-950/80 border border-white/10 p-4 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <div className="text-sm font-bold text-[#F4F1EA]">{item.title}</div>
                  <div className="text-xs font-mono font-bold text-emerald-300">
                    {item.calc}
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{item.note}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyScrewType(item.screw)}
                  className="w-full py-2 rounded-lg bg-amber-500/20 border border-amber-400/55 text-xs font-bold text-amber-100 hover:bg-amber-500/30 cursor-pointer"
                >
                  Terapkan Ulir {item.screw === '0.5x50' ? '0,5 mm × 50' : '1 mm × 100'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ZERO ERROR */}
      {tab === 'zero-error' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              title: 'Zero Error Positif (+)',
              offset: 0.03,
              color: 'border-rose-400/40',
              desc: 'Saat anvil & spindle rapat (0 mm), angka 0 pada thimble berada di BAWAH garis datum (misal garis ke-3 sejajar datum → +0,03 mm). Alat membaca terlalu besar.',
              formula: 'Hasil Sebenarnya = Hasil Terbaca − (+e)',
            },
            {
              title: 'Zero Error Negatif (−)',
              offset: -0.04,
              color: 'border-sky-400/40',
              desc: 'Saat anvil & spindle rapat, angka 0 pada thimble berada di ATAS garis datum (misal angka 46 sejajar datum → −0,04 mm). Alat membaca terlalu kecil.',
              formula: 'Hasil Sebenarnya = Hasil Terbaca − (−e) = Terbaca + |e|',
            },
            {
              title: 'Nol Sempurna (0,00 mm)',
              offset: 0,
              color: 'border-emerald-400/40',
              desc: 'Saat poros menutup rapat sempurna, garis 0 thimble tepat segaris dengan garis datum horizontal pada selubung utama. Tidak diperlukan koreksi.',
              formula: 'Hasil Sebenarnya = Hasil Terbaca',
            },
          ].map((item) => (
            <div
              key={item.title}
              className={`rounded-xl bg-slate-950/80 border ${item.color} p-4 flex flex-col justify-between gap-3`}
            >
              <div className="space-y-1.5">
                <div className="text-sm font-bold text-[#F4F1EA]">{item.title}</div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">{item.desc}</p>
                <div className="rounded-lg bg-slate-900 p-2 text-[11px] font-mono text-amber-300">
                  {item.formula}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSimulateZeroError(item.offset)}
                className="w-full py-2 rounded-lg bg-slate-900 border border-white/15 text-xs font-bold text-[#F4F1EA] hover:border-sky-400/60 cursor-pointer"
              >
                Simulasikan ({item.offset > 0 ? `+${formatMicroId(item.offset, 2)}` : formatMicroId(item.offset, 2)} mm)
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: READING METHOD + 3D PARALLAX & CUTAWAY LAUNCHERS */}
      {tab === 'reading-method' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-4 space-y-1.5">
              <div className="font-bold text-sky-300">Langkah 1 — Baca Skala Utama (SU)</div>
              <p className="text-[#CBD5E1] leading-relaxed">
                Amati garis terakhir di sebelah kiri tepi miring thimble. Pada tipe{' '}
                <strong>0,5 mm × 50</strong>, cek apakah garis bawah <strong>+0,5 mm</strong>{' '}
                sudah tampak sebelum tepi thimble. Pada tipe Kedalaman &amp; Dalam, baca angka dari kanan ke kiri!
              </p>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-4 space-y-1.5">
              <div className="font-bold text-emerald-300">Langkah 2 — Baca Skala Putar (SP)</div>
              <p className="text-[#CBD5E1] leading-relaxed">
                Cari garis skala melingkar pada tepi miring thimble yang{' '}
                <strong>tepat segaris lurus dengan garis datum horizontal</strong> pada sleeve,
                lalu kalikan nomor garis tersebut dengan <strong>NST = 0,01 mm</strong>.
              </p>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-4 space-y-1.5">
              <div className="font-bold text-amber-300">Langkah 3 — Jumlahkan + Offset + Koreksi</div>
              <p className="text-[#CBD5E1] leading-relaxed">
                <strong>Luar:</strong> SU + (SP × 0,01).{' '}
                <strong>Kedalaman:</strong> Batang + SU + (SP × 0,01).{' '}
                <strong>Dalam:</strong> 5,00 + SU + (SP × 0,01). Kurangi Zero Error bila ada, lalu laporkan{' '}
                <span className="font-mono text-amber-200">(x ± 0,005) mm</span>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenParallax3D}
              className="px-4 py-2 rounded-lg bg-sky-500/20 border border-sky-400/60 text-xs font-bold text-sky-100 hover:bg-sky-500/30 flex items-center gap-2 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-sky-300" />
              <span>Uji Kesalahan Paralaks di 3D</span>
            </button>
            <button
              type="button"
              onClick={onOpenCutaway3D}
              className="px-4 py-2 rounded-lg bg-rose-500/20 border border-rose-400/60 text-xs font-bold text-rose-100 hover:bg-rose-500/30 flex items-center gap-2 cursor-pointer"
            >
              <Scissors className="w-4 h-4 text-rose-300" />
              <span>Lihat Mekanisme Ulir Internal (Cutaway 3D)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
