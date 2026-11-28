import React, { useEffect, useState } from 'react';
import {
  DiagnosticTestId,
  MysterySubstance,
} from './mysterySubstanceData';
import {
  Beaker,
  Droplets,
  Flame,
  RotateCw,
  ScanLine,
  TestTube2,
} from 'lucide-react';

interface MysteryTestStation2DProps {
  substance: MysterySubstance;
  activeTest: DiagnosticTestId | null;
  animKey: number;
  onReplay?: () => void;
}

const PH_STOP_COLORS = [
  '#DC2626', // 0
  '#EF4444', // 1
  '#F97316', // 2
  '#FB923C', // 3
  '#FACC15', // 4
  '#EAB308', // 5
  '#84CC16', // 6
  '#22C55E', // 7
  '#14B8A6', // 8
  '#06B6D4', // 9
  '#3B82F6', // 10
  '#2563EB', // 11
  '#4F46E5', // 12
  '#7C3AED', // 13
  '#6B21A8', // 14
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export const MysteryTestStation2D: React.FC<MysteryTestStation2DProps> = ({
  substance,
  activeTest,
  animKey,
  onReplay,
}) => {
  const [phase, setPhase] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!activeTest) {
      setPhase(0);
      return;
    }

    let rafId = 0;
    const startMs = performance.now();
    const durationMs = 1250;

    const step = (now: number) => {
      const elapsed = now - startMs;
      setPhase(clamp01(elapsed / durationMs));
      setTick(elapsed / 1000);
      rafId = requestAnimationFrame(step);
    };

    setPhase(0);
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [activeTest, animKey, substance.id]);

  const headerTitle =
    activeTest === 'flame'
      ? 'Stasiun 1 · Uji Nyala Api (Bunsen)'
      : activeTest === 'ph'
        ? 'Stasiun 2 · Uji pH (Indikator Universal)'
        : activeTest === 'solubility'
          ? 'Stasiun 3 · Uji Kelarutan Air'
          : activeTest === 'spectrum'
            ? 'Stasiun 4 · Spektroskop & Fisik'
            : activeTest === 'acid'
              ? 'Stasiun 5 · Uji Reaksi Cuka / HCl'
              : 'Meja Uji Diagnostik Forensik';

  const HeaderIcon =
    activeTest === 'flame'
      ? Flame
      : activeTest === 'ph'
        ? Droplets
        : activeTest === 'solubility'
          ? Beaker
          : activeTest === 'spectrum'
            ? ScanLine
            : TestTube2;

  return (
    <div className="relative w-full h-full min-h-[250px] rounded-xl overflow-hidden bg-[#070912] border border-white/10 flex flex-col">
      {/* Compact Instrument Header */}
      <div className="px-3 py-2 border-b border-white/10 bg-[#0B0E1A] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <HeaderIcon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          <span className="text-[11px] font-bold tracking-wide text-[#E2E8F0] truncate">
            {headerTitle}
          </span>
        </div>
        {activeTest && onReplay && (
          <button
            type="button"
            onClick={onReplay}
            className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-mono text-[#CBD5E1] flex items-center gap-1 cursor-pointer transition-colors shrink-0"
            title="Putar ulang animasi pengujian"
          >
            <RotateCw className="w-2.5 h-2.5" />
            <span>Ulangi</span>
          </button>
        )}
      </div>

      {/* Main Animated SVG Bench */}
      <div className="flex-1 min-h-0 flex flex-col justify-between p-2.5">
        {!activeTest ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-4 gap-3">
            <svg viewBox="0 0 280 120" className="w-full max-w-[260px] h-[108px]" aria-hidden="true">
              <defs>
                <radialGradient id="benchGlow" cx="50%" cy="60%" r="50%">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#070912" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect x="0" y="0" width="280" height="120" fill="url(#benchGlow)" />
              <line x1="20" y1="98" x2="260" y2="98" stroke="#334155" strokeWidth="2" />
              {/* Burner silhouette */}
              <rect x="40" y="88" width="28" height="10" rx="2" fill="#1E293B" stroke="#475569" />
              <rect x="50" y="54" width="8" height="34" fill="#334155" />
              <path d="M54 50 C50 42 52 34 54 28 C56 34 58 42 54 50 Z" fill="#38BDF8" opacity="0.6" />
              {/* Test tube silhouette */}
              <rect x="108" y="42" width="18" height="54" rx="9" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
              <rect x="110" y="68" width="14" height="26" rx="7" fill="#22C55E" opacity="0.35" />
              {/* Beaker silhouette */}
              <path d="M156 46 L156 92 Q156 96 160 96 L192 96 Q196 96 196 92 L196 46" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
              <rect x="158" y="66" width="36" height="28" fill="#0EA5E9" opacity="0.28" />
              {/* Spectroscope prism silhouette */}
              <polygon points="228,88 244,54 260,88" fill="#1E293B" stroke="#818CF8" strokeWidth="1.5" />
              <line x1="214" y1="74" x2="235" y2="74" stroke="#E2E8F0" strokeWidth="1.5" opacity="0.7" />
              <line x1="252" y1="68" x2="270" y2="62" stroke="#F87171" strokeWidth="1.5" />
              <line x1="253" y1="73" x2="270" y2="73" stroke="#4ADE80" strokeWidth="1.5" />
              <line x1="252" y1="78" x2="270" y2="84" stroke="#38BDF8" strokeWidth="1.5" />
            </svg>
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#F1F5F9]">
                Siap Melakukan Analisis Forensik
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed max-w-[280px]">
                Pilih salah satu dari 5 tombol uji diagnostik di bawah untuk memeriksa sampel. Semakin sedikit uji yang dipakai, semakin tinggi bonus skor.
              </p>
            </div>
          </div>
        ) : activeTest === 'flame' ? (
          <FlameStationSvg substance={substance} phase={phase} tick={tick} />
        ) : activeTest === 'ph' ? (
          <PhStationSvg substance={substance} phase={phase} />
        ) : activeTest === 'solubility' ? (
          <SolubilityStationSvg substance={substance} phase={phase} tick={tick} />
        ) : activeTest === 'spectrum' ? (
          <SpectrumStationSvg substance={substance} phase={phase} />
        ) : (
          <AcidReactionStationSvg substance={substance} phase={phase} tick={tick} />
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 1. FLAME TEST STATION
 * ========================================================================== */
const FlameStationSvg: React.FC<{
  substance: MysterySubstance;
  phase: number;
  tick: number;
}> = ({ substance, phase, tick }) => {
  const dipProgress = easeOutCubic(phase / 0.38);
  const bloomProgress = easeOutCubic((phase - 0.28) / 0.45);
  const flicker = Math.sin(tick * 19) * 2.2 + Math.cos(tick * 31) * 1.2;
  const sway = Math.sin(tick * 12) * 1.8;

  const loopX = 232 - dipProgress * 92; // slides into flame center x=140
  const loopY = 92 + Math.sin(dipProgress * Math.PI) * 5;

  const hasColor = substance.flame.hasDistinctColor;
  const outerHex = bloomProgress > 0.1 ? substance.flame.flameOuterHex : '#3B82F6';
  const innerHex = bloomProgress > 0.1 ? substance.flame.flameInnerHex : '#93C5FD';
  const flameScaleY = 1 + bloomProgress * (hasColor ? 0.34 : 0.1);
  const glowOpacity = hasColor ? 0.16 + bloomProgress * 0.42 : 0.14;

  return (
    <div className="flex-1 flex flex-col justify-between gap-2">
      <svg viewBox="0 0 300 154" className="w-full h-[156px]" role="img" aria-label="Animasi Uji Nyala Api">
        <defs>
          <radialGradient id="flameAura" cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor={outerHex} stopOpacity={glowOpacity} />
            <stop offset="100%" stopColor="#070912" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="outerFlameGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.88" />
            <stop offset="32%" stopColor={outerHex} stopOpacity="0.95" />
            <stop offset="100%" stopColor={innerHex} stopOpacity="0.92" />
          </linearGradient>
        </defs>

        {/* Ambient flame halo */}
        <circle cx="136" cy="72" r={44 + bloomProgress * 28} fill="url(#flameAura)" />

        {/* Bench line */}
        <line x1="18" y1="142" x2="282" y2="142" stroke="#1E293B" strokeWidth="2" />

        {/* Bunsen Burner */}
        <path d="M110 142 L116 132 L156 132 L162 142 Z" fill="#334155" stroke="#64748B" strokeWidth="1" />
        <rect x="128" y="96" width="16" height="36" fill="#475569" stroke="#94A3B8" strokeWidth="1" />
        <rect x="126" y="120" width="20" height="8" rx="1.5" fill="#B45309" stroke="#F59E0B" strokeWidth="0.7" />
        <circle cx="136" cy="124" r="2.2" fill="#0F172A" />

        {/* Outer Flame */}
        <g transform={`translate(136 96) scale(1 ${flameScaleY}) translate(-136 -96)`}>
          <path
            d={`M125 96 C118 76 ${124 + sway * 0.5} 52 ${136 + sway} ${26 + flicker} C${148 + sway * 0.5} 52 154 76 147 96 Z`}
            fill="url(#outerFlameGrad)"
          />
          {/* Inner oxidizing cone */}
          <path
            d={`M130 96 C127 83 130 68 ${136 + sway * 0.4} ${54 + flicker * 0.5} C142 68 145 83 142 96 Z`}
            fill={innerHex}
            opacity="0.88"
          />
        </g>

        {/* Rising luminous sparks when distinct cation flame blooms */}
        {hasColor && bloomProgress > 0.35 && (
          <g>
            {[0, 1, 2, 3, 4].map((i) => {
              const p = (tick * 1.4 + i * 0.21) % 1;
              const sx = 136 + Math.sin(i * 2.5 + tick * 6) * (6 + p * 12);
              const sy = 76 - p * 60;
              return (
                <circle
                  key={i}
                  cx={sx}
                  cy={sy}
                  r={2.1 * (1 - p * 0.6)}
                  fill={i % 2 === 0 ? innerHex : outerHex}
                  opacity={(1 - p) * bloomProgress}
                />
              );
            })}
          </g>
        )}

        {/* Nichrome Wire Loop + Handle */}
        <line
          x1={loopX + 7}
          y1={loopY}
          x2={loopX + 94}
          y2={loopY - 12}
          stroke="#CBD5E1"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1={loopX + 54}
          y1={loopY - 6}
          x2={loopX + 94}
          y2={loopY - 12}
          stroke="#475569"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle
          cx={loopX}
          cy={loopY}
          r="5.5"
          fill="none"
          stroke={bloomProgress > 0.3 ? '#FDBA74' : '#E2E8F0'}
          strokeWidth="2"
        />
        <circle
          cx={loopX}
          cy={loopY}
          r="2.6"
          fill={substance.vialContentHex}
          opacity={Math.max(0.25, 1 - bloomProgress * 0.55)}
        />
      </svg>

      {/* Crisp Forensic Telemetry Footer */}
      <div className="px-2.5 py-2 rounded-lg bg-[#0D111F] border border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-3 h-3 rounded-full border border-white/30 shrink-0"
            style={{
              backgroundColor: substance.flame.flameOuterHex,
              boxShadow: hasColor ? `0 0 10px ${substance.flame.flameOuterHex}` : 'none',
            }}
          />
          <span className="text-xs font-bold text-[#F8FAFC] truncate">
            {substance.flame.colorNameId}
          </span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-[#94A3B8] shrink-0">
          Kation: <strong className="text-[#E2E8F0]">{substance.flame.cationLabel}</strong>
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. pH UNIVERSAL INDICATOR STATION
 * ========================================================================== */
const PhStationSvg: React.FC<{
  substance: MysterySubstance;
  phase: number;
}> = ({ substance, phase }) => {
  const dropProgress = clamp01(phase / 0.45);
  const colorShift = easeOutCubic((phase - 0.32) / 0.48);
  const markerPosPct = (substance.ph.value / 14) * 100 * easeOutCubic(phase);

  const drop1Y = 48 + clamp01(dropProgress * 1.4) * 52;
  const drop2Y = 48 + clamp01((dropProgress - 0.25) * 1.4) * 52;

  return (
    <div className="flex-1 flex flex-col justify-between gap-2">
      <svg viewBox="0 0 300 132" className="w-full h-[132px]" role="img" aria-label="Animasi Uji pH">
        {/* Dropper pipette above test tube */}
        <rect x="142" y="8" width="16" height="16" rx="6" fill="#475569" stroke="#94A3B8" strokeWidth="1" />
        <path d="M145 24 L155 24 L152 46 L148 46 Z" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.2" />
        <rect x="148.5" y="34" width="3" height="10" fill="#22C55E" opacity="0.85" />

        {/* Falling indicator droplets */}
        {dropProgress > 0.02 && dropProgress < 0.85 && (
          <circle cx="150" cy={drop1Y} r="3" fill="#4ADE80" opacity={1 - clamp01((drop1Y - 90) / 14)} />
        )}
        {dropProgress > 0.28 && dropProgress < 0.98 && (
          <circle cx="150" cy={drop2Y} r="2.6" fill="#22C55E" opacity={1 - clamp01((drop2Y - 90) / 14)} />
        )}

        {/* Glass Test Tube */}
        <rect x="128" y="54" width="44" height="72" rx="22" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.8" />
        <line x1="125" y1="54" x2="175" y2="54" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />

        {/* Liquid inside tube: transitions from clear neutral to indicatorHex */}
        <clipPath id="phTubeClip">
          <rect x="131" y="78" width="38" height="45" rx="19" />
        </clipPath>
        <g clipPath="url(#phTubeClip)">
          <rect x="130" y="78" width="40" height="48" fill="#CBD5E1" opacity="0.22" />
          <rect
            x="130"
            y="78"
            width="40"
            height="48"
            fill={substance.ph.indicatorHex}
            opacity={0.12 + colorShift * 0.8}
          />
          {/* Meniscus rim */}
          <ellipse
            cx="150"
            cy="80"
            rx="18"
            ry="3"
            fill={colorShift > 0.25 ? substance.ph.indicatorHex : '#E2E8F0'}
            opacity="0.85"
          />
        </g>

        {/* Glass highlight */}
        <line x1="136" y1="62" x2="136" y2="112" stroke="#FFFFFF" strokeWidth="2" opacity="0.2" strokeLinecap="round" />

        {/* Side Live Numeric Readout */}
        <text x="194" y="84" fill="#94A3B8" fontSize="10" fontFamily="monospace">
          NILAI pH
        </text>
        <text x="194" y="109" fill="#F8FAFC" fontSize="24" fontWeight="700" fontFamily="monospace">
          {substance.ph.value.toFixed(1)}
        </text>
        <text x="194" y="123" fill={substance.ph.indicatorHex} fontSize="11" fontWeight="700">
          {substance.ph.classificationId}
        </text>

        {/* Left Reagent Label */}
        <text x="26" y="88" fill="#64748B" fontSize="9.5" fontFamily="monospace">
          INDIKATOR
        </text>
        <text x="26" y="101" fill="#CBD5E1" fontSize="10.5" fontWeight="600">
          Universal (0–14)
        </text>
      </svg>

      {/* Calibrated 0-14 pH Spectrum Scale Bar */}
      <div className="px-2.5 py-2 rounded-lg bg-[#0D111F] border border-white/10 space-y-1.5">
        <div className="relative h-3 rounded-full overflow-hidden flex border border-white/15">
          {PH_STOP_COLORS.map((hex, idx) => (
            <div key={idx} className="flex-1 h-full" style={{ backgroundColor: hex }} />
          ))}
          <div
            className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_8px_#FFFFFF]"
            style={{ left: `calc(${markerPosPct}% - 2px)` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#94A3B8]">
          <span>0 Asam</span>
          <span>4</span>
          <span className="text-[#4ADE80]">7 Netral</span>
          <span>10</span>
          <span>14 Basa</span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. WATER SOLUBILITY STATION
 * ========================================================================== */
const SolubilityStationSvg: React.FC<{
  substance: MysterySubstance;
  phase: number;
  tick: number;
}> = ({ substance, phase, tick }) => {
  const dropP = easeOutCubic(phase / 0.36);
  const mixP = easeOutCubic((phase - 0.28) / 0.65);

  const isInsoluble = substance.solubility.soluble === 'insoluble';
  const isSlightly = substance.solubility.soluble === 'slightly_soluble';
  const hasPrecipitate = isInsoluble || isSlightly;
  const precipHex = substance.solubility.precipitateHex || '#F8FAFC';

  const waterTintOpacity =
    substance.solubility.soluble === 'soluble'
      ? Math.max(0.24, substance.solubility.solutionOpacity) * mixP
      : isSlightly
        ? 0.28 * mixP
        : 0.14;

  return (
    <div className="flex-1 flex flex-col justify-between gap-2">
      <svg viewBox="0 0 300 154" className="w-full h-[156px]" role="img" aria-label="Animasi Uji Kelarutan Air">
        {/* Bench line */}
        <line x1="20" y1="142" x2="280" y2="142" stroke="#1E293B" strokeWidth="2" />

        {/* Falling sample grains/drops into beaker */}
        {phase < 0.55 && (
          <g>
            {[0, 1, 2, 3, 4].map((i) => {
              const offset = i * 0.08;
              const p = clamp01((dropP - offset) / 0.65);
              const px = 136 + (i - 2) * 7;
              const py = 16 + p * 74;
              return (
                <circle
                  key={i}
                  cx={px}
                  cy={py}
                  r={substance.form === 'liquid' ? 3 : 2.6}
                  fill={substance.vialContentHex}
                  stroke="#FFFFFF"
                  strokeOpacity="0.35"
                  strokeWidth="0.6"
                  opacity={1 - clamp01((p - 0.8) / 0.2)}
                />
              );
            })}
          </g>
        )}

        {/* Graduated Beaker */}
        <path
          d="M104 42 L108 136 Q108 141 114 141 L186 141 Q192 141 192 136 L196 42"
          fill="#0B1221"
          stroke="#94A3B8"
          strokeWidth="2"
        />
        {/* Beaker lip */}
        <line x1="100" y1="42" x2="200" y2="42" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />

        {/* Base Distilled Water */}
        <path
          d="M108 74 L110 135 Q110 139 115 139 L185 139 Q190 139 190 135 L192 74 Z"
          fill="#38BDF8"
          opacity="0.18"
        />

        {/* Dissolved Solution Tint */}
        <path
          d="M108 74 L110 135 Q110 139 115 139 L185 139 Q190 139 190 135 L192 74 Z"
          fill={substance.solubility.solutionHex}
          opacity={waterTintOpacity}
        />

        {/* Swirling diffusion rings when soluble */}
        {!hasPrecipitate && mixP > 0.05 && mixP < 0.98 && (
          <g opacity={(1 - mixP) * 0.75}>
            <ellipse
              cx="150"
              cy="104"
              rx={12 + mixP * 28}
              ry={5 + mixP * 10}
              fill="none"
              stroke={substance.solubility.solutionHex}
              strokeWidth="2"
            />
            <ellipse
              cx="150"
              cy="112"
              rx={8 + mixP * 22}
              ry={3 + mixP * 8}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1"
              opacity="0.45"
            />
          </g>
        )}

        {/* Settling precipitate / suspended sediment when insoluble or slightly soluble */}
        {hasPrecipitate && mixP > 0.08 && (
          <g>
            {/* Settled sediment bed at bottom */}
            <path
              d={`M114 139 Q150 ${139 - (isInsoluble ? 15 : 8) * mixP} 186 139 Z`}
              fill={precipHex}
              opacity={0.9 * mixP}
            />
            {/* Suspended drifting particles */}
            {[0, 1, 2, 3, 4, 5, 6].map((i) => {
              const driftX = 122 + i * 9 + Math.sin(tick * 2.2 + i) * 3;
              const driftY = 92 + mixP * 36 + Math.cos(i * 1.9) * 6;
              return (
                <circle
                  key={i}
                  cx={driftX}
                  cy={Math.min(134, driftY)}
                  r={isInsoluble ? 2.4 : 1.7}
                  fill={precipHex}
                  opacity={0.78}
                />
              );
            })}
          </g>
        )}

        {/* Water Meniscus */}
        <ellipse
          cx="150"
          cy="74"
          rx="42"
          ry="4"
          fill={substance.solubility.solutionHex}
          opacity={0.35 + waterTintOpacity * 0.55}
        />

        {/* Graduation marks */}
        {[86, 102, 118].map((y, idx) => (
          <g key={y}>
            <line x1="112" y1={y} x2="122" y2={y} stroke="#CBD5E1" strokeWidth="1.2" opacity="0.6" />
            <text x="125" y={y + 3} fill="#94A3B8" fontSize="8" fontFamily="monospace">
              {(3 - idx) * 25} mL
            </text>
          </g>
        ))}

        {/* Side status callout */}
        <text x="210" y="78" fill="#64748B" fontSize="9.5" fontFamily="monospace">
          PELARUT
        </text>
        <text x="210" y="92" fill="#E2E8F0" fontSize="11" fontWeight="600">
          H₂O (25 °C)
        </text>
        <text x="210" y="114" fill="#64748B" fontSize="9.5" fontFamily="monospace">
          HASIL
        </text>
        <text
          x="210"
          y="128"
          fill={hasPrecipitate ? '#FBBF24' : '#38BDF8'}
          fontSize="11"
          fontWeight="700"
        >
          {isInsoluble ? 'Mengendap' : isSlightly ? 'Keruh / Sebagian' : 'Larut Penuh'}
        </text>
      </svg>

      <div className="px-2.5 py-2 rounded-lg bg-[#0D111F] border border-white/10 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#F8FAFC] truncate">
          {substance.solubility.labelId}
        </span>
        <span className="text-[11px] font-mono text-[#94A3B8] shrink-0">
          {hasPrecipitate ? 'Endapan Terlihat' : 'Homogen'}
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. EMISSION SPECTRUM + PHYSICAL/ODOR STATION
 * ========================================================================== */
const SpectrumStationSvg: React.FC<{
  substance: MysterySubstance;
  phase: number;
}> = ({ substance, phase }) => {
  const scanP = easeOutCubic(phase / 0.78);
  const lines = substance.spectrum.emissionLinesNm;

  return (
    <div className="flex-1 flex flex-col justify-between gap-2.5">
      {/* Optical Spectroscope Strip (380–750 nm) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8]">
          <span>SPEKTROSKOP EMISI OPTIK (380–750 nm)</span>
          <span className="text-[#CBD5E1]">
            {lines.length > 0 ? `${lines.length} garis terdeteksi` : 'Tanpa garis logam khas'}
          </span>
        </div>

        <div className="relative h-[78px] rounded-lg bg-[#04050A] border border-white/15 overflow-hidden">
          {/* Scanning laser sweep */}
          {scanP < 0.98 && (
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#38BDF8] shadow-[0_0_12px_#38BDF8]"
              style={{ left: `${scanP * 100}%` }}
            />
          )}

          {/* Emission lines */}
          {lines.length > 0 ? (
            lines.map((line, idx) => {
              const pct = clamp01((line.nm - 380) / (750 - 380)) * 100;
              const revealed = scanP * 100 >= pct - 2;
              return (
                <div
                  key={`${line.nm}-${idx}`}
                  className="absolute top-0 bottom-2 transition-opacity duration-300"
                  style={{
                    left: `${pct}%`,
                    opacity: revealed ? 1 : 0,
                  }}
                >
                  <div
                    className="w-[3px] h-full -translate-x-1/2"
                    style={{
                      backgroundColor: line.hex,
                      boxShadow: `0 0 10px ${line.hex}, 0 0 4px #FFFFFF`,
                    }}
                  />
                  <div
                    className="absolute top-1.5 left-1.5 text-[9px] font-mono tabular-nums whitespace-nowrap px-1 py-0.5 rounded bg-[#070912]/90 border border-white/10 text-[#F8FAFC]"
                    style={{
                      transform: pct > 78 ? 'translateX(-110%)' : 'none',
                    }}
                  >
                    {line.nm} nm
                  </div>
                </div>
              );
            })
          ) : (
            <div className="absolute inset-0 flex items-center justify-center px-3 text-center">
              <span className="text-[11px] font-mono text-[#64748B]">
                Tidak ada garis emisi kation logam kuat di rentang tampak
              </span>
            </div>
          )}

          {/* Faint continuous visible-light reference hairline at bottom */}
          <div
            className="absolute bottom-0 left-0 right-0 h-1.5 opacity-60"
            style={{
              background:
                'linear-gradient(90deg, #6D28D9 0%, #2563EB 20%, #06B6D4 38%, #22C55E 54%, #FACC15 70%, #F97316 84%, #DC2626 100%)',
            }}
          />
        </div>

        <div className="flex items-center justify-between text-[9.5px] font-mono tabular-nums text-[#64748B]">
          <span>380 nm</span>
          <span>470 nm</span>
          <span>565 nm</span>
          <span>660 nm</span>
          <span>750 nm</span>
        </div>
      </div>

      {/* Physical Properties & Odor Telemetry */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2 rounded-lg bg-[#0D111F] border border-white/10">
          <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#64748B]">Wujud</div>
          <div className="text-[11px] font-bold text-[#F1F5F9] mt-0.5 leading-snug">
            {substance.spectrum.stateLabelId}
          </div>
        </div>
        <div className="p-2 rounded-lg bg-[#0D111F] border border-white/10">
          <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#64748B]">Visual</div>
          <div className="text-[11px] font-bold text-[#F1F5F9] mt-0.5 leading-snug">
            {substance.spectrum.appearanceId}
          </div>
        </div>
        <div className="p-2 rounded-lg bg-[#0D111F] border border-white/10">
          <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#64748B]">Aroma</div>
          <div className="text-[11px] font-bold text-[#38BDF8] mt-0.5 leading-snug">
            {substance.spectrum.odorId}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. ACID / VINEGAR REACTION STATION
 * ========================================================================== */
const AcidReactionStationSvg: React.FC<{
  substance: MysterySubstance;
  phase: number;
  tick: number;
}> = ({ substance, phase, tick }) => {
  const dropP = clamp01(phase / 0.38);
  const reactP = easeOutCubic((phase - 0.3) / 0.5);
  const rxType = substance.acid.reactionTypeId;

  const statusText =
    rxType === 'effervescence'
      ? `Desis Kuat · Gas ${substance.acid.gasFormula || 'CO₂'} ↑`
      : rxType === 'oxygen_bubbles'
        ? `Gelembung Halus · Gas ${substance.acid.gasFormula || 'O₂'} ↑`
        : rxType === 'neutralization'
          ? 'Netralisasi Eksotermis (Hangat · Tanpa Gas)'
          : 'Tidak Bereaksi · Tidak Ada Gas';

  const statusColor =
    rxType === 'effervescence'
      ? '#38BDF8'
      : rxType === 'oxygen_bubbles'
        ? '#34D399'
        : rxType === 'neutralization'
          ? '#FB923C'
          : '#94A3B8';

  return (
    <div className="flex-1 flex flex-col justify-between gap-2">
      <svg viewBox="0 0 300 154" className="w-full h-[156px]" role="img" aria-label="Animasi Uji Reaksi Asam">
        <defs>
          <radialGradient id="exothermGlow" cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor="#F97316" stopOpacity={rxType === 'neutralization' ? 0.36 * reactP : 0} />
            <stop offset="100%" stopColor="#070912" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Exothermic thermal glow for neutralization */}
        <circle cx="144" cy="108" r="54" fill="url(#exothermGlow)" />

        {/* Pipette */}
        <rect x="136" y="6" width="16" height="14" rx="5" fill="#475569" stroke="#94A3B8" strokeWidth="1" />
        <path d="M139 20 L149 20 L146 42 L142 42 Z" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.2" />
        <text x="160" y="24" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
          HCl / Cuka Encer
        </text>

        {/* Falling acid drops */}
        {dropP > 0.05 && dropP < 0.92 && (
          <circle cx="144" cy={44 + dropP * 54} r="3" fill="#E0F2FE" opacity={1 - dropP * 0.5} />
        )}

        {/* Test Tube */}
        <rect x="120" y="54" width="48" height="86" rx="24" fill="#0F172A" stroke="#94A3B8" strokeWidth="2" />
        <line x1="116" y1="54" x2="172" y2="54" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />

        {/* Sample + Acid Mixture */}
        <clipPath id="acidTubeClip">
          <rect x="123" y="88" width="42" height="49" rx="21" />
        </clipPath>
        <g clipPath="url(#acidTubeClip)">
          <rect x="122" y="88" width="44" height="52" fill={substance.vialContentHex} opacity="0.55" />
          <rect x="122" y="88" width="44" height="22" fill="#E0F2FE" opacity="0.22" />
        </g>

        {/* Foam collar + vigorous rising CO2 bubbles */}
        {rxType === 'effervescence' && reactP > 0.1 && (
          <g opacity={reactP}>
            <ellipse cx="144" cy="87" rx="19" ry="5.5" fill="#F8FAFC" opacity="0.72" />
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
              const p = (tick * 1.35 + i * 0.17) % 1;
              const bx = 130 + ((i * 7) % 28) + Math.sin(tick * 8 + i) * 2;
              const by = 128 - p * 84;
              return (
                <circle
                  key={i}
                  cx={bx}
                  cy={by}
                  r={2.2 + (i % 3) * 0.8}
                  fill="none"
                  stroke="#E0F2FE"
                  strokeWidth="1.2"
                  opacity={(1 - p * 0.7) * reactP}
                />
              );
            })}
            <text x="178" y="68" fill="#38BDF8" fontSize="11" fontWeight="700" fontFamily="monospace">
              {substance.acid.gasFormula || 'CO₂'} ↑
            </text>
          </g>
        )}

        {/* Fine O2 micro-bubbles */}
        {rxType === 'oxygen_bubbles' && reactP > 0.1 && (
          <g opacity={reactP}>
            {[0, 1, 2, 3, 4].map((i) => {
              const p = (tick * 0.9 + i * 0.22) % 1;
              const bx = 133 + i * 5.5 + Math.sin(tick * 5 + i) * 1.5;
              const by = 124 - p * 54;
              return (
                <circle
                  key={i}
                  cx={bx}
                  cy={by}
                  r="1.8"
                  fill="#6EE7B7"
                  opacity={(1 - p) * reactP}
                />
              );
            })}
            <text x="178" y="76" fill="#34D399" fontSize="11" fontWeight="700" fontFamily="monospace">
              {substance.acid.gasFormula || 'O₂'} ↑
            </text>
          </g>
        )}

        {/* Exothermic heat waves */}
        {rxType === 'neutralization' && reactP > 0.15 && (
          <g opacity={reactP * 0.85}>
            <path
              d={`M176 ${108 + Math.sin(tick * 6) * 2} Q182 100 176 92`}
              fill="none"
              stroke="#FB923C"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d={`M184 ${112 + Math.cos(tick * 6) * 2} Q190 104 184 96`}
              fill="none"
              stroke="#FDBA74"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <text x="194" y="106" fill="#FB923C" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              ΔH &lt; 0
            </text>
          </g>
        )}

        {/* Inert readout */}
        {rxType === 'none' && reactP > 0.25 && (
          <text x="180" y="106" fill="#64748B" fontSize="10.5" fontFamily="monospace">
            Stabil · 0 gas
          </text>
        )}
      </svg>

      <div className="px-2.5 py-2 rounded-lg bg-[#0D111F] border border-white/10 flex items-center justify-between gap-2">
        <span className="text-xs font-bold truncate" style={{ color: statusColor }}>
          {statusText}
        </span>
        <span className="text-[11px] font-mono text-[#94A3B8] shrink-0">
          {substance.acid.producesGas ? 'Gas Positif' : 'Gas Negatif'}
        </span>
      </div>
    </div>
  );
};
