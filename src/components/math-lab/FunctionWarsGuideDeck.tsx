import React, { useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Check,
  Compass,
  Play,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { parseMathExpression } from './functionWarsEngine';

export interface FunctionWarsGuideDeckProps {
  onApplyFormula: (expr: string) => void;
}

export interface SpecialFunctionTactic {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  accentHex: string;
  primaryExpr: string;
  secondaryExpr?: string;
  secondaryLabel?: string;
  xMax: number;
  yRange: number;
  obstacleHint?: { x: number; y: number; r: number };
  targetHint: { x: number; y: number };
}

export const SPECIAL_FUNCTION_TACTICS: SpecialFunctionTactic[] = [
  {
    id: 'parabola',
    title: 'Parabola',
    subtitle: 'Lengkung Halus Jarak Jauh',
    description:
      'Melengkung halus melewati rintangan di tengah lalu menukik presisi ke target yang jauh di kanan.',
    accentHex: '#38BDF8',
    primaryExpr: '-0.02*x^2 + 0.5*x',
    xMax: 28,
    yRange: 6.5,
    obstacleHint: { x: 12.5, y: 0.4, r: 2.1 },
    targetHint: { x: 25, y: 0 },
  },
  {
    id: 'sigmoid',
    title: 'Kurva-S (Tanh)',
    subtitle: 'Naik Landai lalu Mendatar Stabil',
    description:
      'Meningkat lembut di awal lalu langsung mendatar stabil—sangat efektif untuk menyelinap melewati celah sempit horizontal.',
    accentHex: '#34D399',
    primaryExpr: '4*tanh(x/4)',
    xMax: 20,
    yRange: 6,
    obstacleHint: { x: 10, y: 0.6, r: 1.8 },
    targetHint: { x: 16, y: 4.0 },
  },
  {
    id: 'sharp-v',
    title: 'Pantulan Tajam (Abs)',
    subtitle: 'Sudut V / Puncak Tajam',
    description:
      'Membentuk sudut V tajam yang langsung berbalik arah di x = 10—ideal untuk melewati puncak tembok tinggi lalu langsung turun.',
    accentHex: '#F59E0B',
    primaryExpr: '-abs(x - 10) + 10',
    xMax: 22,
    yRange: 12,
    obstacleHint: { x: 10, y: 4.5, r: 2.4 },
    targetHint: { x: 18, y: 2.0 },
  },
  {
    id: 'sqrt-log',
    title: 'Akar & Logaritma',
    subtitle: 'Naik Cepat di Awal lalu Melandai',
    description:
      'Meroket cepat keluar dari area penembak lalu melandai mulus ke kanan; bandingkan laju kenaikan akar kuadrat dan logaritma.',
    accentHex: '#A78BFA',
    primaryExpr: '2*sqrt(abs(x))',
    secondaryExpr: '3*log(abs(x)+1)',
    secondaryLabel: '3*log(abs(x)+1)',
    xMax: 18,
    yRange: 10,
    obstacleHint: { x: 4.5, y: 1.0, r: 1.7 },
    targetHint: { x: 15, y: 7.7 },
  },
];

/**
 * Pure formula builders used by both the interactive slider cards and unit tests.
 */
export function buildAmplitudeFormula(amplitude: number): string {
  const cleanA = Number(amplitude.toFixed(1));
  return cleanA === 1 ? 'sin(x)' : `${cleanA}*sin(x)`;
}

export function buildFrequencyFormula(mode: 'stretch' | 'compress', param: number): string {
  const clean = Number(param.toFixed(1));
  if (mode === 'stretch') {
    return clean === 1 ? '3*sin(x)' : `3*sin(x/${clean})`;
  }
  return clean === 1 ? 'sin(x)' : `sin(${clean}*x)`;
}

export function buildDirectionSlopeFormula(
  base: 'sin' | 'parabola',
  inverted: boolean,
  slope: number
): string {
  const cleanM = Number(slope.toFixed(2));
  const core =
    base === 'sin'
      ? inverted
        ? '-sin(x)'
        : 'sin(x)'
      : inverted
        ? '-0.05*x^2'
        : '0.05*x^2';
  if (Math.abs(cleanM) < 0.005) return core;
  const sign = cleanM > 0 ? '+' : '-';
  return `${core} ${sign} ${Math.abs(cleanM).toFixed(2)}*x`;
}

interface MiniCurvePreviewProps {
  expression: string;
  baselineExpr?: string;
  accentHex: string;
  xMax?: number;
  yRange?: number;
  obstacleHint?: { x: number; y: number; r: number };
  targetHint?: { x: number; y: number };
}

function sampleAnchoredPath(
  expr: string,
  xMax: number,
  yRange: number,
  width: number,
  height: number,
  padX: number,
  padY: number
): string {
  const parsed = parseMathExpression(expr);
  if ('error' in parsed) return '';
  const f0Raw = parsed.fn(0);
  const f0 = Number.isFinite(f0Raw) ? f0Raw : 0;

  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const midY = padY + plotH / 2;

  const steps = 110;
  let path = '';
  let penDown = false;

  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * xMax;
    const rawY = parsed.fn(x);
    if (!Number.isFinite(rawY)) {
      penDown = false;
      continue;
    }
    const y = rawY - f0; // Match Function Wars anchoring: y(0) = 0
    if (Math.abs(y) > yRange * 2.5) {
      penDown = false;
      continue;
    }
    const clampedY = Math.max(-yRange, Math.min(yRange, y));
    const sx = padX + (x / xMax) * plotW;
    const sy = midY - (clampedY / yRange) * (plotH / 2);
    path += `${penDown ? 'L' : 'M'}${sx.toFixed(1)},${sy.toFixed(1)} `;
    penDown = true;
  }

  return path.trim();
}

const MiniCurvePreview: React.FC<MiniCurvePreviewProps> = ({
  expression,
  baselineExpr,
  accentHex,
  xMax = 14,
  yRange = 6.5,
  obstacleHint,
  targetHint,
}) => {
  const width = 260;
  const height = 104;
  const padX = 14;
  const padY = 10;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const midY = padY + plotH / 2;

  const primaryPath = useMemo(
    () => sampleAnchoredPath(expression, xMax, yRange, width, height, padX, padY),
    [expression, xMax, yRange]
  );

  const baselinePath = useMemo(
    () =>
      baselineExpr
        ? sampleAnchoredPath(baselineExpr, xMax, yRange, width, height, padX, padY)
        : '',
    [baselineExpr, xMax, yRange]
  );

  const toSx = (x: number) => padX + (x / xMax) * plotW;
  const toSy = (y: number) => midY - (y / yRange) * (plotH / 2);

  return (
    <div className="rounded-xl bg-[#070C18] border border-white/10 p-1.5 overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[96px] block"
        role="img"
        aria-label={`Pratinjau grafik ${expression}`}
      >
        {/* Subtle Cartesian Grid */}
        {[0.25, 0.5, 0.75].map((frac) => (
          <line
            key={`v-${frac}`}
            x1={padX + plotW * frac}
            y1={padY}
            x2={padX + plotW * frac}
            y2={height - padY}
            stroke="#1E293B"
            strokeWidth="1"
          />
        ))}
        {[0.25, 0.75].map((frac) => (
          <line
            key={`h-${frac}`}
            x1={padX}
            y1={padY + plotH * frac}
            x2={width - padX}
            y2={padY + plotH * frac}
            stroke="#1E293B"
            strokeWidth="1"
          />
        ))}

        {/* X & Y Axes */}
        <line
          x1={padX}
          y1={midY}
          x2={width - padX}
          y2={midY}
          stroke="#475569"
          strokeWidth="1.2"
        />
        <line
          x1={padX}
          y1={padY}
          x2={padX}
          y2={height - padY}
          stroke="#475569"
          strokeWidth="1.2"
        />

        {/* Optional tactical obstacle silhouette */}
        {obstacleHint && (
          <circle
            cx={toSx(obstacleHint.x)}
            cy={toSy(obstacleHint.y)}
            r={Math.max(7, (obstacleHint.r / yRange) * (plotH / 2))}
            fill="#1E293B"
            stroke="#64748B"
            strokeWidth="1.2"
          />
        )}

        {/* Dashed baseline comparison curve */}
        {baselinePath && (
          <path
            d={baselinePath}
            fill="none"
            stroke="#64748B"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        )}

        {/* Active curve */}
        {primaryPath && (
          <path
            d={primaryPath}
            fill="none"
            stroke={accentHex}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Launcher origin marker */}
        <circle cx={padX} cy={midY} r="3.5" fill="#F8FAFC" stroke={accentHex} strokeWidth="1.5" />

        {/* Optional target marker */}
        {targetHint && (
          <g>
            <circle
              cx={toSx(targetHint.x)}
              cy={toSy(targetHint.y)}
              r="5"
              fill="#FACC15"
              fillOpacity="0.25"
              stroke="#FACC15"
              strokeWidth="1.5"
            />
            <circle cx={toSx(targetHint.x)} cy={toSy(targetHint.y)} r="2" fill="#FDE047" />
          </g>
        )}
      </svg>
    </div>
  );
};

export const FunctionWarsGuideDeck: React.FC<FunctionWarsGuideDeckProps> = ({
  onApplyFormula,
}) => {
  // Interactive parameter state for Cards 1-3
  const [amplitude, setAmplitude] = useState<number>(3.0);
  const [freqMode, setFreqMode] = useState<'stretch' | 'compress'>('stretch');
  const [periodDivisor, setPeriodDivisor] = useState<number>(2.0);
  const [freqMultiplier, setFreqMultiplier] = useState<number>(2.0);
  const [directionBase, setDirectionBase] = useState<'sin' | 'parabola'>('sin');
  const [invertSign, setInvertSign] = useState<boolean>(true);
  const [linearSlope, setLinearSlope] = useState<number>(0.3);

  const [justApplied, setJustApplied] = useState<string | null>(null);

  const ampFormula = useMemo(() => buildAmplitudeFormula(amplitude), [amplitude]);
  const freqFormula = useMemo(
    () =>
      buildFrequencyFormula(
        freqMode,
        freqMode === 'stretch' ? periodDivisor : freqMultiplier
      ),
    [freqMode, periodDivisor, freqMultiplier]
  );
  const dirFormula = useMemo(
    () => buildDirectionSlopeFormula(directionBase, invertSign, linearSlope),
    [directionBase, invertSign, linearSlope]
  );

  const handleTry = (expr: string) => {
    onApplyFormula(expr);
    setJustApplied(expr);
    window.setTimeout(() => {
      setJustApplied((curr) => (curr === expr ? null : curr));
    }, 1500);
  };

  return (
    <section className="rounded-2xl bg-slate-950/72 backdrop-blur-md border border-white/12 p-4 sm:p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-white/10">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#38BDF8]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Panduan &amp; Cheat Sheet Logika Grafik Fungsi</span>
          </div>
          <h3 className="font-display text-base sm:text-lg font-bold text-[#F4F1EA]">
            Strategi Membidik Kurva &amp; Intuisi Parameter f(x)
          </h3>
          <p className="text-xs text-[#94A3B8] max-w-3xl leading-relaxed">
            Geser slider parameter di bawah untuk melihat secara langsung bagaimana setiap koefisien mengubah lintasan proyektil (garis putus-putus = fungsi dasar), lalu klik{' '}
            <strong className="text-[#34D399]">Coba Rumus</strong> untuk langsung memasukkannya ke kotak input arena.
          </p>
        </div>
        <div className="text-[11px] font-mono text-[#94A3B8]">
          Titik asal terkunci otomatis · y = y₀ + f(dx) − f(0)
        </div>
      </div>

      {/* Row 1: 3 Interactive Parameter Mini-Cards (Amplitudo, Frekuensi/Periode, Arah & Kemiringan) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Amplitudo */}
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-[#38BDF8]">01 · Amplitudo</div>
                <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                  A * sin(x) — Tinggi Ayunan
                </h4>
              </div>
              <Activity className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
            </div>

            <MiniCurvePreview
              expression={ampFormula}
              baselineExpr="sin(x)"
              accentHex="#38BDF8"
              xMax={14}
              yRange={6.5}
              obstacleHint={{ x: 4.7, y: 0.2, r: 1.5 }}
            />

            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Mengatur tinggi-rendah puncak gelombang. Semakin besar{' '}
              <span className="font-mono text-[#7DD3FC]">A</span> (mis.{' '}
              <span className="font-mono text-white">3*sin(x)</span>), semakin tinggi ayunan kurva untuk melompati rintangan tinggi di depan penembak.
            </p>

            {/* Slider */}
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="fw-amp-slider" className="text-[#94A3B8] font-medium">
                  Amplitudo (A)
                </label>
                <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                  A = {amplitude.toFixed(1)} satuan
                </span>
              </div>
              <input
                id="fw-amp-slider"
                type="range"
                min={0.5}
                max={6.0}
                step={0.5}
                value={amplitude}
                onChange={(e) => setAmplitude(Number(e.target.value))}
                className="w-full accent-[#38BDF8] cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
            <code className="font-mono text-xs text-[#E0F2FE] truncate">
              f(x) = {ampFormula}
            </code>
            <button
              type="button"
              onClick={() => handleTry(ampFormula)}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              {justApplied === ampFormula ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Dipakai</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Coba Rumus</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Card 2: Frekuensi & Periode */}
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-[#34D399]">02 · Frekuensi &amp; Periode</div>
                <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                  sin(x / p) vs sin(k * x)
                </h4>
              </div>
              <SlidersHorizontal className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
            </div>

            <MiniCurvePreview
              expression={freqFormula}
              baselineExpr={freqMode === 'stretch' ? '3*sin(x)' : 'sin(x)'}
              accentHex="#34D399"
              xMax={14}
              yRange={4.5}
            />

            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Membagi <span className="font-mono text-white">x</span> dengan{' '}
              <span className="font-mono text-[#6EE7B7]">p</span> (mis.{' '}
              <span className="font-mono text-white">3*sin(x/2)</span>) <strong>meregangkan</strong> gelombang (langkah lebar); mengalikan dengan{' '}
              <span className="font-mono text-[#6EE7B7]">k</span> (mis.{' '}
              <span className="font-mono text-white">sin(2*x)</span>) <strong>merapatkan</strong> gelombang.
            </p>

            {/* Mode Switch + Slider */}
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-950/80 border border-white/10">
                <button
                  type="button"
                  onClick={() => setFreqMode('stretch')}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    freqMode === 'stretch'
                      ? 'bg-[#10B981]/25 text-[#A7F3D0] border border-[#34D399]/50'
                      : 'text-[#94A3B8] hover:text-white border border-transparent'
                  }`}
                >
                  Regangkan (x / p)
                </button>
                <button
                  type="button"
                  onClick={() => setFreqMode('compress')}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    freqMode === 'compress'
                      ? 'bg-[#10B981]/25 text-[#A7F3D0] border border-[#34D399]/50'
                      : 'text-[#94A3B8] hover:text-white border border-transparent'
                  }`}
                >
                  Rapatkan (k * x)
                </button>
              </div>

              {freqMode === 'stretch' ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-period-slider" className="text-[#94A3B8] font-medium">
                      Pembagi Periode (p)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#34D399]">
                      p = {periodDivisor.toFixed(1)}× lebar
                    </span>
                  </div>
                  <input
                    id="fw-period-slider"
                    type="range"
                    min={1.0}
                    max={5.0}
                    step={0.5}
                    value={periodDivisor}
                    onChange={(e) => setPeriodDivisor(Number(e.target.value))}
                    className="w-full accent-[#10B981] cursor-pointer"
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-freq-slider" className="text-[#94A3B8] font-medium">
                      Pengali Frekuensi (k)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#34D399]">
                      k = {freqMultiplier.toFixed(1)}× rapat
                    </span>
                  </div>
                  <input
                    id="fw-freq-slider"
                    type="range"
                    min={1.0}
                    max={4.0}
                    step={0.5}
                    value={freqMultiplier}
                    onChange={(e) => setFreqMultiplier(Number(e.target.value))}
                    className="w-full accent-[#10B981] cursor-pointer"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
            <code className="font-mono text-xs text-[#D1FAE5] truncate">
              f(x) = {freqFormula}
            </code>
            <button
              type="button"
              onClick={() => handleTry(freqFormula)}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              {justApplied === freqFormula ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Dipakai</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Coba Rumus</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Card 3: Mengubah Arah & Kemiringan */}
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-[#F59E0B]">03 · Arah &amp; Kemiringan</div>
                <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                  −f(x) &amp; + m*x — Balik &amp; Arahkan
                </h4>
              </div>
              <TrendingUp className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            </div>

            <MiniCurvePreview
              expression={dirFormula}
              baselineExpr={directionBase === 'sin' ? 'sin(x)' : '0.05*x^2'}
              accentHex="#F59E0B"
              xMax={14}
              yRange={6.5}
            />

            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Tanda minus di depan (<span className="font-mono text-white">-sin(x)</span> atau{' '}
              <span className="font-mono text-white">-0.05*x^2</span>) membalik lengkungan ke bawah; menambahkan suku linear{' '}
              <span className="font-mono text-[#FDE68A]">+ 0.3*x</span> /{' '}
              <span className="font-mono text-[#FDE68A]">- 0.2*x</span> mengarahkan lintasan menanjak atau menukik ke target.
            </p>

            {/* Controls: Base + Invert + Slope Slider */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDirectionBase((b) => (b === 'sin' ? 'parabola' : 'sin'))}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-white/12 text-[11px] font-mono text-[#E2E8F0] cursor-pointer whitespace-nowrap"
                >
                  Basis: {directionBase === 'sin' ? 'sin(x)' : '0.05*x^2'}
                </button>
                <button
                  type="button"
                  onClick={() => setInvertSign((v) => !v)}
                  className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    invertSign
                      ? 'bg-[#F59E0B]/22 border-[#F59E0B]/60 text-[#FEF3C7]'
                      : 'bg-slate-950/80 border-white/12 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {invertSign ? 'Tanda: −f(x) (Balik)' : 'Tanda: +f(x) (Normal)'}
                </button>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="fw-slope-slider" className="text-[#94A3B8] font-medium">
                    Kemiringan Linear (m)
                  </label>
                  <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                    {linearSlope >= 0 ? `+${linearSlope.toFixed(2)}` : linearSlope.toFixed(2)}·x
                  </span>
                </div>
                <input
                  id="fw-slope-slider"
                  type="range"
                  min={-0.6}
                  max={0.6}
                  step={0.05}
                  value={linearSlope}
                  onChange={(e) => setLinearSlope(Number(e.target.value))}
                  className="w-full accent-[#F59E0B] cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
            <code className="font-mono text-xs text-[#FEF3C7] truncate">
              f(x) = {dirFormula}
            </code>
            <button
              type="button"
              onClick={() => handleTry(dirFormula)}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              {justApplied === dirFormula ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Dipakai</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Coba Rumus</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: 04 · Taktik Bentuk Fungsi Khusus */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#A78BFA]" />
            <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
              04. Taktik Bentuk Fungsi Khusus
            </h4>
          </div>
          <span className="text-[11px] text-[#94A3B8]">
            Klik tombol rumus di tiap kartu untuk langsung menguji lintasannya di arena
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {SPECIAL_FUNCTION_TACTICS.map((tactic) => (
            <div
              key={tactic.id}
              className="rounded-xl bg-slate-900/60 border border-white/10 p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div>
                  <div className="text-[11px] font-mono" style={{ color: tactic.accentHex }}>
                    {tactic.subtitle}
                  </div>
                  <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                    {tactic.title}
                  </h5>
                </div>

                <MiniCurvePreview
                  expression={tactic.primaryExpr}
                  baselineExpr={tactic.secondaryExpr}
                  accentHex={tactic.accentHex}
                  xMax={tactic.xMax}
                  yRange={tactic.yRange}
                  obstacleHint={tactic.obstacleHint}
                  targetHint={tactic.targetHint}
                />

                <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                  {tactic.description}
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-white/8">
                <button
                  type="button"
                  onClick={() => handleTry(tactic.primaryExpr)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/15 hover:border-[#34D399]/60 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <code className="font-mono text-[11.5px] text-[#F4F1EA] truncate">
                    {tactic.primaryExpr}
                  </code>
                  <span className="text-[11px] font-semibold text-[#34D399] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                    {justApplied === tactic.primaryExpr ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Dipakai</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        <span>Coba Rumus</span>
                      </>
                    )}
                  </span>
                </button>

                {tactic.secondaryExpr && (
                  <button
                    type="button"
                    onClick={() => handleTry(tactic.secondaryExpr!)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/12 hover:border-[#A78BFA]/60 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <code className="font-mono text-[11.5px] text-[#DDD6FE] truncate">
                      {tactic.secondaryLabel ?? tactic.secondaryExpr}
                    </code>
                    <span className="text-[11px] font-semibold text-[#C4B5FD] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                      {justApplied === tactic.secondaryExpr ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Dipakai</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>Coba Rumus</span>
                        </>
                      )}
                    </span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
