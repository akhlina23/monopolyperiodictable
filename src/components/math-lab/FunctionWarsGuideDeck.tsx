import React, { useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Check,
  Compass,
  GitBranch,
  Layers,
  Play,
  SlidersHorizontal,
  Table2,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { parseMathExpression } from './functionWarsEngine';

export interface FunctionWarsGuideDeckProps {
  onApplyFormula: (expr: string) => void;
}

export interface ObstacleHint {
  x: number;
  y: number;
  r?: number;
  w?: number;
  h?: number;
  kind?: 'block' | 'circle';
}

export interface SpecialFunctionTactic {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  accentHex: string;
  primaryExpr: string;
  baselineExpr?: string;
  secondaryExpr?: string;
  secondaryLabel?: string;
  xMax: number;
  yRange: number;
  obstacleHint?: ObstacleHint;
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
    baselineExpr: '-0.01*x^2 + 0.25*x',
    xMax: 28,
    yRange: 6.5,
    obstacleHint: { kind: 'block', x: 12.5, y: 0.4, w: 3.4, h: 3.6 },
    targetHint: { x: 25, y: 0 },
  },
  {
    id: 'sigmoid',
    title: 'Kurva-S (tanh)',
    subtitle: 'Naik Landai lalu Mendatar Stabil',
    description:
      'Meningkat lembut di awal lalu langsung mendatar stabil—sangat efektif untuk menyelinap melewati celah sempit horizontal.',
    accentHex: '#34D399',
    primaryExpr: '4*tanh(x/4)',
    baselineExpr: '2*tanh(x/4)',
    xMax: 20,
    yRange: 6,
    obstacleHint: { kind: 'block', x: 10, y: 0.2, w: 2.8, h: 3.4 },
    targetHint: { x: 17, y: 4.0 },
  },
  {
    id: 'sharp-v',
    title: 'Pantulan Tajam (abs)',
    subtitle: 'Sudut V / Puncak Tajam',
    description:
      'Membentuk sudut V tajam yang langsung berbalik arah di x = 10—ideal untuk melewati puncak tembok tinggi lalu langsung turun.',
    accentHex: '#F59E0B',
    primaryExpr: '-abs(x - 10) + 10',
    baselineExpr: '-0.5*abs(x - 10) + 5',
    xMax: 22,
    yRange: 12,
    obstacleHint: { kind: 'block', x: 10, y: 3.6, w: 3.0, h: 7.0 },
    targetHint: { x: 18, y: 2.0 },
  },
  {
    id: 'sqrt-log',
    title: 'Akar & Logaritma (sqrt / log)',
    subtitle: 'Naik Cepat di Awal lalu Melandai',
    description:
      'Meroket cepat keluar dari area penembak lalu melandai mulus ke kanan; bandingkan laju kenaikan akar kuadrat dan logaritma.',
    accentHex: '#A78BFA',
    primaryExpr: '2*sqrt(abs(x))',
    secondaryExpr: '3*log(abs(x)+1)',
    secondaryLabel: '3*log(abs(x)+1)',
    xMax: 18,
    yRange: 10,
    obstacleHint: { kind: 'block', x: 5.2, y: 0.6, w: 2.6, h: 4.2 },
    targetHint: { x: 15, y: 7.75 },
  },
];

function fmtCoeff(n: number, maxDecimals = 2): string {
  return Number(n.toFixed(maxDecimals)).toString();
}

/**
 * Pure formula builders for Row 1 (4 Kartu Fungsi Inti) + preserved helpers for tests.
 */
export function buildCoreSinFormula(amplitude: number, periodDivisor: number): string {
  const cleanA = fmtCoeff(amplitude, 1);
  const cleanP = fmtCoeff(periodDivisor, 1);
  const inner = cleanP === '1' ? 'x' : `x/${cleanP}`;
  return cleanA === '1' ? `sin(${inner})` : `${cleanA}*sin(${inner})`;
}

export function buildCoreCosFormula(amplitude: number, periodDivisor: number): string {
  const cleanA = fmtCoeff(amplitude, 1);
  const cleanP = fmtCoeff(periodDivisor, 1);
  const inner = cleanP === '1' ? 'x' : `x/${cleanP}`;
  return cleanA === '1' ? `cos(${inner})` : `${cleanA}*cos(${inner})`;
}

export function buildCoreTanFormula(asymptoteScale: number): string {
  const cleanD = Math.max(4, Math.round(asymptoteScale));
  return `-0.20 * tan(x / ${cleanD}) + 0.40 * x`;
}

export function buildCoreLinearFormula(slope: number): string {
  const cleanM = Number(slope.toFixed(2));
  if (Math.abs(cleanM) < 0.005) return '0*x';
  if (Math.abs(cleanM - 1) < 0.005) return 'x';
  if (Math.abs(cleanM + 1) < 0.005) return '-x';
  return `${fmtCoeff(cleanM, 2)}*x`;
}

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

export function buildShiftTurnFormula(h: number): string {
  const cleanH = Math.round(h);
  return `-0.03*(x - ${cleanH})^2`;
}

export function buildSharpVTurnFormula(sign: -1 | 1, a: number, h: number): string {
  const cleanA = fmtCoeff(Math.max(0.1, Math.abs(a)), 2);
  const cleanH = Math.round(h);
  return `${sign < 0 ? '-' : ''}${cleanA}*abs(x - ${cleanH})`;
}

export function buildSmoothLaneSwitchFormula(A: number, h: number, w: number): string {
  const cleanA = fmtCoeff(A === 0 ? 1 : A, 1);
  const cleanH = Math.round(h);
  const cleanW = fmtCoeff(Math.max(0.5, w), 1);
  return `${cleanA}*tanh((x - ${cleanH})/${cleanW})`;
}

export function buildGaussianBumpFormula(A: number, h: number, w: number): string {
  const cleanA = fmtCoeff(Math.abs(A === 0 ? 4 : A), 1);
  const cleanH = Math.round(h);
  const cleanW = fmtCoeff(Math.max(2, w), 0);
  const sign = A < 0 ? '-' : '+';
  return `0.1*x ${sign} ${cleanA}*exp(-((x - ${cleanH})^2)/${cleanW})`;
}

export type BunkerBusterVariant = 'exp' | 'tan' | 'piecewise';

export function buildBunkerBusterFormula(variant: BunkerBusterVariant, h: number): string {
  const cleanH = Math.max(10, Math.min(30, Math.round(h)));
  switch (variant) {
    case 'exp':
      return `-exp(x - ${cleanH})`;
    case 'tan':
      return `-0.25 * tan(x / (${cleanH} * 0.68))`;
    case 'piecewise':
      return `if(x < ${cleanH}, 0, -8*(x - ${cleanH}))`;
  }
}

export interface MidFlightCheatRow {
  id: string;
  goal: string;
  action: string;
  formula: string;
}

export const MID_FLIGHT_CHEAT_TABLE: MidFlightCheatRow[] = [
  {
    id: 'higher-climb',
    goal: 'Naik lebih tinggi (perbesar tinggi puncak)',
    action: 'Perbesar koefisien pengali depan A (mis. 3 → 6)',
    formula: '6*sin(x/2)',
  },
  {
    id: 'tan-asymptote-dive',
    goal: 'Lewati tembok lalu menukik curam hampir vertikal',
    action: 'Atur pembagi d pada -0.20*tan(x/d) + 0.40*x (asimtot di x ≈ 1.57·d)',
    formula: '-0.20 * tan(x / 13) + 0.40 * x',
  },
  {
    id: 'bunker-buster-cliff',
    goal: 'Target ngumpet di bawah rintangan (terbang datar lalu terjun vertikal)',
    action: 'Pakai -exp(x - h) — terbang datar 0 sampai dekat h lalu terjun bebas vertikal',
    formula: '-exp(x - 23)',
  },
  {
    id: 'shift-right',
    goal: 'Geser titik belok lebih ke kanan',
    action: 'Perbesar nilai h di dalam (x - h) (mis. 15 → 22)',
    formula: '-0.03*(x - 22)^2',
  },
  {
    id: 'sharper-turn',
    goal: 'Belok lebih tajam di tengah jalan',
    action: 'Perbesar a pada abs(x - h) atau perkecil w pada tanh((x - h)/w)',
    formula: '4*tanh((x - 14)/1.2)',
  },
  {
    id: 'flip-down',
    goal: 'Balik arah jadi menukik ke bawah',
    action: 'Ubah tanda + di depan rumus menjadi tanda minus (−)',
    formula: '-0.4*abs(x - 15)',
  },
  {
    id: 'jump-wall-15',
    goal: 'Lompati tembok di x = 15 lalu kembali lurus',
    action: 'Tambahkan tonjolan Gaussian + A*exp(-((x - 15)^2)/w)',
    formula: '0.1*x + 8*exp(-((x - 15)^2)/18)',
  },
  {
    id: 'dive-under-15',
    goal: 'Menyelam lewat bawah rintangan di x = 15',
    action: 'Ubah tanda Gaussian menjadi minus − A*exp(-((x - 15)^2)/w)',
    formula: '0.1*x - 8*exp(-((x - 15)^2)/18)',
  },
  {
    id: 'smooth-lane-up',
    goal: 'Pindah jalur halus naik lalu mendatar stabil',
    action: 'Pakai sigmoid A*tanh((x - h)/w) (tinggi total 2·A)',
    formula: '4*tanh((x - 14)/2.5)',
  },
];

interface MiniCurvePreviewProps {
  expression: string;
  baselineExpr?: string;
  accentHex: string;
  xMax?: number;
  yRange?: number;
  yMin?: number;
  yMax?: number;
  obstacleHint?: ObstacleHint;
  obstacleHints?: ObstacleHint[];
  targetHint?: { x: number; y: number };
  turnMarkerX?: number;
  asymptoteX?: number;
  asymptoteLabel?: string;
}

function sampleAnchoredPath(
  expr: string,
  xMax: number,
  yMin: number,
  yMax: number,
  width: number,
  height: number,
  padX: number,
  padY: number,
  stopBeforeX?: number
): string {
  const parsed = parseMathExpression(expr);
  if ('error' in parsed) return '';
  const f0Raw = parsed.fn(0);
  const f0 = Number.isFinite(f0Raw) ? f0Raw : 0;

  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const ySpan = Math.max(1e-3, yMax - yMin);
  const toSx = (xVal: number) => padX + (xVal / xMax) * plotW;
  const toSy = (yVal: number) => padY + ((yMax - yVal) / ySpan) * plotH;

  const steps = 220;
  let path = '';
  let penDown = false;
  let prevX: number | null = null;
  let prevY: number | null = null;

  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * xMax;
    if (typeof stopBeforeX === 'number' && x >= stopBeforeX - 0.12) {
      break;
    }
    const rawY = parsed.fn(x);
    if (!Number.isFinite(rawY)) {
      penDown = false;
      prevX = null;
      prevY = null;
      continue;
    }
    const y = rawY - f0; // Exact Function Wars anchoring: y(0) = 0

    // Break cleanly across vertical asymptote sign flips
    if (prevY !== null && Math.abs(y - prevY) > ySpan * 0.9 && Math.sign(y) !== Math.sign(prevY)) {
      penDown = false;
      prevX = null;
      prevY = null;
      continue;
    }

    // If plunging/climbing outside viewport, interpolate exact edge crossing cleanly
    if (y < yMin || y > yMax) {
      if (penDown && prevX !== null && prevY !== null && prevY >= yMin && prevY <= yMax) {
        const boundY = y < yMin ? yMin : yMax;
        const t = (boundY - prevY) / (y - prevY);
        const crossX = prevX + (x - prevX) * Math.max(0, Math.min(1, t));
        path += `L${toSx(crossX).toFixed(1)},${toSy(boundY).toFixed(1)} `;
      }
      penDown = false;
      prevX = x;
      prevY = y;
      continue;
    }

    const sx = toSx(x);
    const sy = toSy(y);
    path += `${penDown ? 'L' : 'M'}${sx.toFixed(1)},${sy.toFixed(1)} `;
    penDown = true;
    prevX = x;
    prevY = y;
  }

  return path.trim();
}

const MiniCurvePreview: React.FC<MiniCurvePreviewProps> = ({
  expression,
  baselineExpr,
  accentHex,
  xMax = 14,
  yRange = 6.5,
  yMin,
  yMax,
  obstacleHint,
  obstacleHints,
  targetHint,
  turnMarkerX,
  asymptoteX,
  asymptoteLabel,
}) => {
  const width = 280;
  const height = 144;
  const padX = 18;
  const padY = 14;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const effYMin = yMin ?? -yRange;
  const effYMax = yMax ?? yRange;
  const ySpan = Math.max(1e-3, effYMax - effYMin);

  const primaryPath = useMemo(
    () =>
      sampleAnchoredPath(expression, xMax, effYMin, effYMax, width, height, padX, padY, asymptoteX),
    [expression, xMax, effYMin, effYMax, asymptoteX]
  );

  const baselinePath = useMemo(
    () =>
      baselineExpr
        ? sampleAnchoredPath(baselineExpr, xMax, effYMin, effYMax, width, height, padX, padY)
        : '',
    [baselineExpr, xMax, effYMin, effYMax]
  );

  const toSx = (x: number) => padX + (x / xMax) * plotW;
  const toSy = (y: number) =>
    padY + ((effYMax - Math.max(effYMin, Math.min(effYMax, y))) / ySpan) * plotH;
  const midY = toSy(0);

  const allObstacles = useMemo(() => {
    const list: ObstacleHint[] = [];
    if (obstacleHint) list.push(obstacleHint);
    if (obstacleHints && obstacleHints.length > 0) list.push(...obstacleHints);
    return list;
  }, [obstacleHint, obstacleHints]);

  // Build subtle square-ish grid lines
  const verticalGridCols = [1, 2, 3, 4, 5, 6, 7];
  const horizontalGridRows = [1, 2, 3];

  return (
    <div className="rounded-xl bg-[#050914] border border-white/12 p-1.5 overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-36 block"
        role="img"
        aria-label={`Pratinjau grafik ${expression}`}
      >
        {/* Subtle Square-ish Cartesian Grid */}
        {verticalGridCols.map((col) => {
          const gx = padX + (plotW * col) / 8;
          return (
            <line
              key={`v-${col}`}
              x1={gx}
              y1={padY}
              x2={gx}
              y2={height - padY}
              stroke="#162238"
              strokeWidth="1"
            />
          );
        })}
        {horizontalGridRows.map((row) => {
          const gy = padY + (plotH * row) / 4;
          return (
            <line
              key={`h-${row}`}
              x1={padX}
              y1={gy}
              x2={width - padX}
              y2={gy}
              stroke="#162238"
              strokeWidth="1"
            />
          );
        })}

        {/* Crisp X & Y Coordinate Axes */}
        <line
          x1={padX}
          y1={midY}
          x2={width - padX}
          y2={midY}
          stroke="#64748B"
          strokeWidth="1.35"
        />
        <line
          x1={padX}
          y1={padY}
          x2={padX}
          y2={height - padY}
          stroke="#64748B"
          strokeWidth="1.35"
        />
        <text
          x={width - padX + 4}
          y={midY + 3}
          fill="#94A3B8"
          fontSize="8.5"
          fontFamily="ui-monospace, monospace"
          fontWeight="700"
        >
          x
        </text>
        <text
          x={padX}
          y={padY - 4}
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="8.5"
          fontFamily="ui-monospace, monospace"
          fontWeight="700"
        >
          y
        </text>

        {/* Gray Obstacle Block(s) / Circular Crater(s) */}
        {allObstacles.map((obs, idx) => (
          <g key={`obs-${idx}`}>
            {obs.kind === 'circle' ? (
              <circle
                cx={toSx(obs.x)}
                cy={toSy(obs.y)}
                r={Math.max(8, ((obs.r ?? 1.8) / ySpan) * plotH)}
                fill="#334155"
                fillOpacity="0.92"
                stroke="#94A3B8"
                strokeWidth="1.3"
              />
            ) : (
              (() => {
                const bw = Math.max(14, ((obs.w ?? 2.6) / xMax) * plotW);
                const bh = Math.max(18, ((obs.h ?? 3.6) / ySpan) * plotH);
                const bx = toSx(obs.x) - bw / 2;
                const by = toSy(obs.y) - bh / 2;
                return (
                  <g>
                    <rect
                      x={bx}
                      y={by}
                      width={bw}
                      height={bh}
                      rx="3"
                      fill="#334155"
                      fillOpacity="0.92"
                      stroke="#94A3B8"
                      strokeWidth="1.35"
                    />
                    <line
                      x1={bx + 3}
                      y1={by + bh - 3}
                      x2={bx + bw - 3}
                      y2={by + 3}
                      stroke="#64748B"
                      strokeOpacity="0.55"
                      strokeWidth="1"
                    />
                  </g>
                );
              })()
            )}
          </g>
        ))}

        {/* Dashed Vertical Asymptote Line (e.g. on tan(x) card) */}
        {typeof asymptoteX === 'number' && asymptoteX > 0 && asymptoteX < xMax && (
          <g>
            <line
              x1={toSx(asymptoteX)}
              y1={padY}
              x2={toSx(asymptoteX)}
              y2={height - padY}
              stroke="#FB7185"
              strokeOpacity="0.88"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <rect
              x={Math.min(width - padX - 64, Math.max(padX + 4, toSx(asymptoteX) - 32))}
              y={padY + 1}
              width="64"
              height="13"
              rx="3"
              fill="#1E1020"
              fillOpacity="0.92"
              stroke="#FB7185"
              strokeOpacity="0.65"
              strokeWidth="0.9"
            />
            <text
              x={Math.min(width - padX - 32, Math.max(padX + 36, toSx(asymptoteX)))}
              y={padY + 10}
              textAnchor="middle"
              fill="#FDA4AF"
              fontSize="8"
              fontFamily="ui-monospace, monospace"
              fontWeight="700"
            >
              {asymptoteLabel ?? `asimtot ${asymptoteX.toFixed(1)}`}
            </text>
          </g>
        )}

        {/* Optional Vertical Turn-Point Indicator at x = h */}
        {typeof turnMarkerX === 'number' && turnMarkerX > 0 && turnMarkerX < xMax && (
          <g>
            <line
              x1={toSx(turnMarkerX)}
              y1={padY}
              x2={toSx(turnMarkerX)}
              y2={height - padY}
              stroke={accentHex}
              strokeOpacity="0.6"
              strokeWidth="1.3"
              strokeDasharray="3 3"
            />
            <rect
              x={Math.min(width - padX - 34, Math.max(padX + 2, toSx(turnMarkerX) - 17))}
              y={padY + 1}
              width="34"
              height="13"
              rx="3"
              fill="#0B1326"
              fillOpacity="0.92"
              stroke={accentHex}
              strokeOpacity="0.65"
              strokeWidth="0.9"
            />
            <text
              x={Math.min(width - padX - 17, Math.max(padX + 19, toSx(turnMarkerX)))}
              y={padY + 10}
              textAnchor="middle"
              fill={accentHex}
              fontSize="8"
              fontFamily="ui-monospace, monospace"
              fontWeight="700"
            >
              x={turnMarkerX}
            </text>
          </g>
        )}

        {/* Faint Dashed Base Curve (f(x) default comparison) */}
        {baselinePath && (
          <path
            d={baselinePath}
            fill="none"
            stroke="#94A3B8"
            strokeOpacity="0.48"
            strokeWidth="1.45"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
        )}

        {/* Active Curve: Soft Glow Halo + Bright Crisp 2.5px Core */}
        {primaryPath && (
          <g>
            <path
              d={primaryPath}
              fill="none"
              stroke={accentHex}
              strokeOpacity="0.28"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={primaryPath}
              fill="none"
              stroke={accentHex}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* Glowing Shooter Dot (Left Origin) */}
        <g>
          <circle cx={padX} cy={midY} r="7.5" fill="#38BDF8" fillOpacity="0.24" />
          <circle
            cx={padX}
            cy={midY}
            r="5.5"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.85"
            strokeWidth="1.2"
          />
          <circle cx={padX} cy={midY} r="3.2" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.1" />
          <circle cx={padX} cy={midY} r="1.3" fill="#FFFFFF" />
        </g>

        {/* Glowing Target Dot (Right) */}
        {targetHint && (
          <g>
            <circle
              cx={toSx(targetHint.x)}
              cy={toSy(targetHint.y)}
              r="8.5"
              fill="#FACC15"
              fillOpacity="0.22"
            />
            <circle
              cx={toSx(targetHint.x)}
              cy={toSy(targetHint.y)}
              r="6"
              fill="none"
              stroke="#FACC15"
              strokeWidth="1.35"
            />
            <circle
              cx={toSx(targetHint.x)}
              cy={toSy(targetHint.y)}
              r="3"
              fill="#FB7185"
              stroke="#FFFFFF"
              strokeWidth="1"
            />
            <circle cx={toSx(targetHint.x)} cy={toSy(targetHint.y)} r="1.2" fill="#FFFFFF" />
          </g>
        )}
      </svg>
    </div>
  );
};

export const FunctionWarsGuideDeck: React.FC<FunctionWarsGuideDeckProps> = ({
  onApplyFormula,
}) => {
  // Row 1: Interactive state for the 4 Core Function Cards (sin, cos, tan, linear x / -x)
  const [sinAmp, setSinAmp] = useState<number>(3.0);
  const [sinPeriod, setSinPeriod] = useState<number>(2.0);

  const [cosAmp, setCosAmp] = useState<number>(3.0);
  const [cosPeriod, setCosPeriod] = useState<number>(3.0);

  const [tanScale, setTanScale] = useState<number>(13);

  const [linearSlope, setLinearSlope] = useState<number>(0.4);

  // Row 3: Interactive state for Mid-Flight Steering Cards
  const [shiftH, setShiftH] = useState<number>(15);
  const [absSign, setAbsSign] = useState<-1 | 1>(-1);
  const [absA, setAbsA] = useState<number>(0.4);
  const [absH, setAbsH] = useState<number>(15);
  const [tanhA, setTanhA] = useState<number>(4);
  const [tanhH, setTanhH] = useState<number>(14);
  const [tanhW, setTanhW] = useState<number>(2.5);
  const [gaussA, setGaussA] = useState<number>(8);
  const [gaussH, setGaussH] = useState<number>(15);
  const [gaussW, setGaussW] = useState<number>(18);
  const [bunkerH, setBunkerH] = useState<number>(23);
  const [bunkerVariant, setBunkerVariant] = useState<BunkerBusterVariant>('exp');

  const [justApplied, setJustApplied] = useState<string | null>(null);

  const sinFormula = useMemo(() => buildCoreSinFormula(sinAmp, sinPeriod), [sinAmp, sinPeriod]);
  const cosFormula = useMemo(() => buildCoreCosFormula(cosAmp, cosPeriod), [cosAmp, cosPeriod]);
  const tanFormula = useMemo(() => buildCoreTanFormula(tanScale), [tanScale]);
  const linearFormula = useMemo(() => buildCoreLinearFormula(linearSlope), [linearSlope]);

  const shiftFormula = useMemo(() => buildShiftTurnFormula(shiftH), [shiftH]);
  const absFormula = useMemo(
    () => buildSharpVTurnFormula(absSign, absA, absH),
    [absSign, absA, absH]
  );
  const tanhFormula = useMemo(
    () => buildSmoothLaneSwitchFormula(tanhA, tanhH, tanhW),
    [tanhA, tanhH, tanhW]
  );
  const gaussFormula = useMemo(
    () => buildGaussianBumpFormula(gaussA, gaussH, gaussW),
    [gaussA, gaussH, gaussW]
  );
  const bunkerExpFormula = useMemo(() => buildBunkerBusterFormula('exp', bunkerH), [bunkerH]);
  const bunkerTanFormula = useMemo(() => buildBunkerBusterFormula('tan', bunkerH), [bunkerH]);
  const bunkerPiecewiseFormula = useMemo(
    () => buildBunkerBusterFormula('piecewise', bunkerH),
    [bunkerH]
  );
  const activeBunkerFormula = useMemo(
    () => buildBunkerBusterFormula(bunkerVariant, bunkerH),
    [bunkerVariant, bunkerH]
  );
  const bunkerTanAsymptoteX = useMemo(() => (Math.PI / 2) * bunkerH * 0.68, [bunkerH]);
  const bunkerXMax = useMemo(() => Math.max(32, Math.ceil(bunkerH + 6)), [bunkerH]);
  const bunkerTargetPos = useMemo(() => {
    if (bunkerVariant === 'exp') {
      return { x: Math.min(bunkerXMax - 1.2, bunkerH + 2.15), y: -8.6 };
    }
    if (bunkerVariant === 'tan') {
      const tx = Math.min(bunkerXMax - 1.2, bunkerH * 0.68 * Math.atan(34));
      return { x: tx, y: -8.5 };
    }
    return { x: Math.min(bunkerXMax - 1.2, bunkerH + 1.1), y: -8.8 };
  }, [bunkerVariant, bunkerH, bunkerXMax]);
  const bunkerObstacles = useMemo<ObstacleHint[]>(
    () => [
      { kind: 'circle', x: Math.max(4.5, bunkerH * 0.42), y: -5.8, r: 2.3 },
      { kind: 'block', x: Math.max(7.8, bunkerH - 3.6), y: -6.8, w: 3.4, h: 8.4 },
      { kind: 'circle', x: Math.max(6.2, bunkerH * 0.64), y: -9.1, r: 2.0 },
    ],
    [bunkerH]
  );

  // Asymptote position for tan(x / d): first vertical asymptote at x = (pi / 2) * d
  const tanAsymptoteX = useMemo(() => (Math.PI / 2) * tanScale, [tanScale]);
  const tanXMax = useMemo(() => Math.max(24, Math.ceil(tanAsymptoteX + 4.5)), [tanAsymptoteX]);
  const tanTargetX = useMemo(
    () => Math.max(4, Number((tanAsymptoteX - 0.55).toFixed(2))),
    [tanAsymptoteX]
  );
  const tanTargetY = useMemo(() => {
    const val = -0.2 * Math.tan(tanTargetX / tanScale) + 0.4 * tanTargetX;
    return Number.isFinite(val) ? Math.max(-9.5, Math.min(9.5, val)) : -5;
  }, [tanTargetX, tanScale]);

  const handleTry = (expr: string) => {
    onApplyFormula(expr);
    setJustApplied(expr);
    window.setTimeout(() => {
      setJustApplied((curr) => (curr === expr ? null : curr));
    }, 1500);
  };

  return (
    <section className="rounded-2xl bg-slate-950/72 backdrop-blur-md border border-white/12 p-4 sm:p-5 space-y-6">
      {/* Deck Header */}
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
            Geser slider pada tiap kartu untuk melihat perbandingan kurva aktif (garis tebal menyala) terhadap fungsi dasar (garis putus-putus), lalu klik{' '}
            <strong className="text-[#34D399]">Coba Rumus</strong> untuk langsung membidik di arena.
          </p>
        </div>
        <div className="text-[11px] font-mono text-[#94A3B8]">
          Titik asal terkunci otomatis · y = y₀ + f(dx) − f(0)
        </div>
      </div>

      {/* ==================================================================== */}
      {/* ROW 1 — 4 KARTU FUNGSI INTI (4-Column Grid on Desktop)               */}
      {/* ==================================================================== */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#38BDF8]" />
            <h4 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
              01. 4 Kartu Fungsi Inti (Building Blocks Utama)
            </h4>
          </div>
          <span className="text-[11px] font-mono text-[#7DD3FC]">
            sin(x) · cos(x) · tan(x) · Linear x / −x
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {/* Kartu 1: Fungsi sin(x) */}
          <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#38BDF8]">Kartu 1 · Gelombang 0</div>
                  <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                    Fungsi <span className="font-mono text-[#7DD3FC]">sin(x)</span>
                  </h5>
                </div>
                <Activity className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
              </div>

              <MiniCurvePreview
                expression={sinFormula}
                baselineExpr="sin(x)"
                accentHex="#38BDF8"
                xMax={14}
                yRange={6.5}
                obstacleHint={{ kind: 'block', x: 3.6, y: -0.3, w: 2.1, h: 3.4 }}
                targetHint={{
                  x: 11,
                  y: Math.max(-5.8, Math.min(5.8, sinAmp * Math.sin(11 / sinPeriod))),
                }}
              />

              <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                Gelombang berayun mulai dari titik <span className="font-mono text-white">0</span>. Naik-turun halus untuk melompati rintangan di depan penembak.
              </p>

              <div className="space-y-2 pt-0.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-core-sin-a" className="text-[#94A3B8]">
                      Amplitudo (A)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                      A = {sinAmp.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="fw-core-sin-a"
                    type="range"
                    min={0.5}
                    max={6.0}
                    step={0.5}
                    value={sinAmp}
                    onChange={(e) => setSinAmp(Number(e.target.value))}
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-core-sin-p" className="text-[#94A3B8]">
                      Frekuensi / Skala (x / p)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#7DD3FC]">
                      p = {sinPeriod.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="fw-core-sin-p"
                    type="range"
                    min={1.0}
                    max={5.0}
                    step={0.5}
                    value={sinPeriod}
                    onChange={(e) => setSinPeriod(Number(e.target.value))}
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
              <code className="font-mono text-[11.5px] text-[#E0F2FE] truncate">
                {sinFormula}
              </code>
              <button
                type="button"
                onClick={() => handleTry(sinFormula)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {justApplied === sinFormula ? (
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
              </button>
            </div>
          </div>

          {/* Kartu 2: Fungsi cos(x) */}
          <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#34D399]">Kartu 2 · Fase 90°</div>
                  <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                    Fungsi <span className="font-mono text-[#6EE7B7]">cos(x)</span>
                  </h5>
                </div>
                <SlidersHorizontal className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
              </div>

              <MiniCurvePreview
                expression={cosFormula}
                baselineExpr="cos(x)"
                accentHex="#34D399"
                xMax={16}
                yRange={7.0}
                obstacleHint={{ kind: 'block', x: 7.5, y: 0.9, w: 2.3, h: 3.4 }}
                targetHint={{
                  x: 11.5,
                  y: Math.max(
                    -6.2,
                    Math.min(6.2, cosAmp * Math.cos(11.5 / cosPeriod) - cosAmp)
                  ),
                }}
              />

              <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                Gelombang melengkung mulai dari puncak/lembah (bergeser fase <span className="font-mono text-white">90°</span> dari <span className="font-mono text-white">sin</span>), efektif untuk langsung menukik atau naik sejak awal tembakan.
              </p>

              <div className="space-y-2 pt-0.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-core-cos-a" className="text-[#94A3B8]">
                      Amplitudo (A)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#34D399]">
                      A = {cosAmp.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="fw-core-cos-a"
                    type="range"
                    min={0.5}
                    max={6.0}
                    step={0.5}
                    value={cosAmp}
                    onChange={(e) => setCosAmp(Number(e.target.value))}
                    className="w-full accent-[#10B981] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-core-cos-p" className="text-[#94A3B8]">
                      Periode (p)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#6EE7B7]">
                      p = {cosPeriod.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="fw-core-cos-p"
                    type="range"
                    min={1.0}
                    max={6.0}
                    step={0.5}
                    value={cosPeriod}
                    onChange={(e) => setCosPeriod(Number(e.target.value))}
                    className="w-full accent-[#10B981] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
              <code className="font-mono text-[11.5px] text-[#D1FAE5] truncate">
                {cosFormula}
              </code>
              <button
                type="button"
                onClick={() => handleTry(cosFormula)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {justApplied === cosFormula ? (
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
              </button>
            </div>
          </div>

          {/* Kartu 3: Fungsi tan(x) — Trik Asimtot Tajam */}
          <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#FB7185]">Kartu 3 · Trik Asimtot</div>
                  <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                    Fungsi <span className="font-mono text-[#FDA4AF]">tan(x)</span>
                  </h5>
                </div>
                <Zap className="w-4 h-4 text-[#FB7185] shrink-0 mt-0.5" />
              </div>

              <MiniCurvePreview
                expression={tanFormula}
                baselineExpr="0.40 * x"
                accentHex="#FB7185"
                xMax={tanXMax}
                yRange={10}
                asymptoteX={tanAsymptoteX}
                asymptoteLabel={`asimtot x≈${tanAsymptoteX.toFixed(1)}`}
                obstacleHint={{ kind: 'block', x: tanAsymptoteX * 0.56, y: 0.6, w: 2.8, h: 4.8 }}
                targetHint={{ x: tanTargetX, y: tanTargetY }}
              />

              <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                Trik asimtot tajam: naik/turun landai melewati rintangan lalu menukik curam hampir vertikal tepat ke target di dekat garis asimtot.
              </p>

              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="fw-core-tan-d" className="text-[#94A3B8]">
                    Skala Asimtot (x / d)
                  </label>
                  <span className="font-mono tabular-nums font-bold text-[#FDA4AF]">
                    d = {tanScale} (x ≈ {tanAsymptoteX.toFixed(1)})
                  </span>
                </div>
                <input
                  id="fw-core-tan-d"
                  type="range"
                  min={6}
                  max={20}
                  step={1}
                  value={tanScale}
                  onChange={(e) => setTanScale(Number(e.target.value))}
                  className="w-full accent-[#FB7185] cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
              <code className="font-mono text-[11px] text-[#FFE4E6] truncate">
                {tanFormula}
              </code>
              <button
                type="button"
                onClick={() => handleTry(tanFormula)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {justApplied === tanFormula ? (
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
              </button>
            </div>
          </div>

          {/* Kartu 4: Fungsi Linear x dan -x */}
          <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#F59E0B]">Kartu 4 · Gradien m</div>
                  <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                    Linear <span className="font-mono text-[#FDE68A]">x</span> &amp;{' '}
                    <span className="font-mono text-[#FDE68A]">−x</span>
                  </h5>
                </div>
                <TrendingUp className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              </div>

              <MiniCurvePreview
                expression={linearFormula}
                baselineExpr={linearSlope >= 0 ? '-0.4*x' : '0.4*x'}
                accentHex="#F59E0B"
                xMax={14}
                yRange={8.5}
                targetHint={{
                  x: 11,
                  y: Math.max(-7.5, Math.min(7.5, linearSlope * 11)),
                }}
              />

              <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                Mengatur arah garis lurus, kemiringan/gradien (<span className="font-mono text-white">m*x</span>), dan membalik arah tembakan ke atas (<span className="font-mono text-[#FDE68A]">+x</span>) atau menukik ke bawah (<span className="font-mono text-[#FDE68A]">−x</span>).
              </p>

              <div className="space-y-2 pt-0.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLinearSlope(1)}
                    className={`py-1 px-2 rounded-md border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                      linearSlope > 0
                        ? 'bg-[#F59E0B]/20 border-[#F59E0B]/60 text-[#FEF3C7]'
                        : 'bg-slate-950/80 border-white/10 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    +x (Naik)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinearSlope(-1)}
                    className={`py-1 px-2 rounded-md border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                      linearSlope < 0
                        ? 'bg-[#F59E0B]/20 border-[#F59E0B]/60 text-[#FEF3C7]'
                        : 'bg-slate-950/80 border-white/10 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    −x (Menukik)
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-core-linear-m" className="text-[#94A3B8]">
                      Gradien (m)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                      m = {linearSlope >= 0 ? `+${linearSlope.toFixed(1)}` : linearSlope.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="fw-core-linear-m"
                    type="range"
                    min={-1.5}
                    max={1.5}
                    step={0.1}
                    value={linearSlope}
                    onChange={(e) => setLinearSlope(Number(e.target.value))}
                    className="w-full accent-[#F59E0B] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
              <code className="font-mono text-[11.5px] text-[#FEF3C7] truncate">
                {linearFormula}
              </code>
              <button
                type="button"
                onClick={() => handleTry(linearFormula)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {justApplied === linearFormula ? (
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
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* ROW 2 — FUNGSI LANJUTAN (4-Column Grid)                              */}
      {/* ==================================================================== */}
      <div className="space-y-3 pt-4 border-t border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#A78BFA]" />
            <h4 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
              02. Fungsi Lanjutan
            </h4>
          </div>
          <span className="text-[11px] font-mono text-[#94A3B8]">
            Parabola · Kurva-S (tanh) · Pantulan Tajam (abs) · Akar &amp; Logaritma
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {SPECIAL_FUNCTION_TACTICS.map((tactic) => (
            <div
              key={tactic.id}
              className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 flex flex-col justify-between gap-3"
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
                  baselineExpr={tactic.secondaryExpr ?? tactic.baselineExpr}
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
                  className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/15 hover:border-[#34D399]/60 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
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
                    className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/12 hover:border-[#A78BFA]/60 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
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

      {/* ==================================================================== */}
      {/* ROW 3 — TEKNIK BELOK DI TENGAH PERJALANAN (Mid-Flight Steering)      */}
      {/* ==================================================================== */}
      <div className="space-y-4 pt-4 border-t border-white/10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#38BDF8]" />
              <h4 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
                03. Teknik Belok di Tengah Perjalanan (Mid-Flight Steering)
              </h4>
            </div>
            <p className="text-xs text-[#94A3B8] max-w-3xl leading-relaxed">
              Ingin proyektil terbang lurus dulu lalu mendadak belok, pindah jalur, atau melompati satu penghalang di tengah arena? Atur posisi belok{' '}
              <span className="font-mono text-[#E2E8F0]">x = h</span> langsung dengan slider di tiap kartu.
            </p>
          </div>
          <span className="text-[11px] font-mono text-[#7DD3FC]">
            Garis vertikal putus-putus = titik belok x = h
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Steering Card 1: Geser Titik Belok (x - h) */}
          <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div>
                <div className="text-[11px] font-mono text-[#38BDF8]">
                  3.1 · Geser Titik Belok (Horizontal Shift)
                </div>
                <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                  (x − h) — Mengatur Kapan Kurva Berbelok
                </h5>
              </div>

              <MiniCurvePreview
                expression={shiftFormula}
                baselineExpr="-0.03*(x - 10)^2"
                accentHex="#38BDF8"
                xMax={34}
                yRange={28}
                turnMarkerX={shiftH}
                obstacleHint={{ kind: 'block', x: shiftH, y: 0, w: 3.2, h: 9.5 }}
                targetHint={{ x: Math.min(32, shiftH * 1.65), y: 2 }}
              />

              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Mengganti <span className="font-mono text-white">x</span> menjadi{' '}
                <span className="font-mono text-[#7DD3FC]">(x - h)</span> menggeser titik puncak/belok secara horizontal tepat ke{' '}
                <span className="font-mono text-white">x = h</span>. Makin besar{' '}
                <span className="font-mono text-[#7DD3FC]">h</span>, makin jauh ke kanan proyektil baru berbelok turun.
              </p>

              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="fw-shift-h" className="text-[#94A3B8] font-medium">
                    Posisi Titik Belok (h)
                  </label>
                  <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                    h = {shiftH}
                  </span>
                </div>
                <input
                  id="fw-shift-h"
                  type="range"
                  min={5}
                  max={30}
                  step={1}
                  value={shiftH}
                  onChange={(e) => setShiftH(Number(e.target.value))}
                  className="w-full accent-[#38BDF8] cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
              <code className="font-mono text-xs text-[#E0F2FE] truncate">
                f(x) = {shiftFormula}
              </code>
              <button
                type="button"
                onClick={() => handleTry(shiftFormula)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {justApplied === shiftFormula ? (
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

          {/* Steering Card 2: Belok Tajam di Tengah Jalan (± a * abs(x - h)) */}
          <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div>
                <div className="text-[11px] font-mono text-[#F59E0B]">
                  3.2 · Belok Tajam di Tengah Jalan
                </div>
                <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                  ± a * abs(x − h) — Patahan Sudut V Instan
                </h5>
              </div>

              <MiniCurvePreview
                expression={absFormula}
                baselineExpr={absSign < 0 ? '0.4*abs(x - 15)' : '-0.4*abs(x - 15)'}
                accentHex="#F59E0B"
                xMax={30}
                yRange={12}
                turnMarkerX={absH}
                obstacleHint={{ kind: 'block', x: absH, y: absSign < 0 ? 1.8 : -1.8, w: 3.0, h: 4.5 }}
                targetHint={{ x: Math.min(28, absH + 10), y: absSign < 0 ? 1.5 : -1.5 }}
              />

              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                <span className="font-mono text-[#FDE68A]">-0.4*abs(x - 15)</span> menanjak lurus lalu membelok tajam ke bawah tepat di{' '}
                <span className="font-mono text-white">x = 15</span> (sebaliknya{' '}
                <span className="font-mono text-[#FDE68A]">+0.4*abs(x - 15)</span> menukik dulu lalu memantul naik) untuk menghindari dinding di udara.
              </p>

              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAbsSign(-1)}
                    className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      absSign === -1
                        ? 'bg-[#F59E0B]/22 border-[#F59E0B]/60 text-[#FEF3C7]'
                        : 'bg-slate-950/80 border-white/12 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    − Belok Turun (∧)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbsSign(1)}
                    className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      absSign === 1
                        ? 'bg-[#F59E0B]/22 border-[#F59E0B]/60 text-[#FEF3C7]'
                        : 'bg-slate-950/80 border-white/12 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    + Belok Naik (∨)
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <label htmlFor="fw-abs-a" className="text-[#94A3B8]">
                        Tajamnya Sudut (a)
                      </label>
                      <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                        {absA.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="fw-abs-a"
                      type="range"
                      min={0.15}
                      max={0.8}
                      step={0.05}
                      value={absA}
                      onChange={(e) => setAbsA(Number(e.target.value))}
                      className="w-full accent-[#F59E0B] cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <label htmlFor="fw-abs-h" className="text-[#94A3B8]">
                        Posisi Belok (h)
                      </label>
                      <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                        x = {absH}
                      </span>
                    </div>
                    <input
                      id="fw-abs-h"
                      type="range"
                      min={6}
                      max={24}
                      step={1}
                      value={absH}
                      onChange={(e) => setAbsH(Number(e.target.value))}
                      className="w-full accent-[#F59E0B] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
              <code className="font-mono text-xs text-[#FEF3C7] truncate">
                f(x) = {absFormula}
              </code>
              <button
                type="button"
                onClick={() => handleTry(absFormula)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {justApplied === absFormula ? (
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

          {/* Steering Card 3: Belok Halus / Pindah Jalur (A * tanh((x - h) / w)) */}
          <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div>
                <div className="text-[11px] font-mono text-[#34D399]">
                  3.3 · Belok Halus / Pindah Jalur (Sigmoid Step)
                </div>
                <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                  A * tanh((x − h) / w) — Terbang Datar lalu Pindah Ketinggian
                </h5>
              </div>

              <MiniCurvePreview
                expression={tanhFormula}
                baselineExpr="4*tanh((x - 14)/6)"
                accentHex="#34D399"
                xMax={28}
                yRange={14}
                turnMarkerX={tanhH}
                obstacleHint={{ kind: 'block', x: Math.max(4, tanhH - 4.5), y: tanhA >= 0 ? 5.5 : -5.5, w: 3.0, h: 6.2 }}
                targetHint={{ x: 24, y: tanhA * 1.95 }}
              />

              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Terbang mendatar lebih dulu, lalu naik/turun mulus setinggi{' '}
                <span className="font-mono text-[#6EE7B7]">2·A</span> di sekitar{' '}
                <span className="font-mono text-white">x = h</span>.{' '}
                <strong className="text-[#6EE7B7]">A</strong> = tinggi loncatan jalur ·{' '}
                <strong className="text-white">h</strong> = posisi X tempat belok ·{' '}
                <strong className="text-[#7DD3FC]">w</strong> = kelandaian belokan (makin kecil makin patah).
              </p>

              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-tanh-a" className="text-[#94A3B8]">
                      A (Loncatan)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#34D399]">
                      {tanhA > 0 ? `+${tanhA}` : tanhA}
                    </span>
                  </div>
                  <input
                    id="fw-tanh-a"
                    type="range"
                    min={-6}
                    max={6}
                    step={0.5}
                    value={tanhA}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTanhA(val === 0 ? 0.5 : val);
                    }}
                    className="w-full accent-[#34D399] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-tanh-h" className="text-[#94A3B8]">
                      h (Posisi X)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#34D399]">
                      {tanhH}
                    </span>
                  </div>
                  <input
                    id="fw-tanh-h"
                    type="range"
                    min={5}
                    max={23}
                    step={1}
                    value={tanhH}
                    onChange={(e) => setTanhH(Number(e.target.value))}
                    className="w-full accent-[#34D399] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-tanh-w" className="text-[#94A3B8]">
                      w (Landai)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#7DD3FC]">
                      {tanhW.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="fw-tanh-w"
                    type="range"
                    min={1}
                    max={8}
                    step={0.5}
                    value={tanhW}
                    onChange={(e) => setTanhW(Number(e.target.value))}
                    className="w-full accent-[#34D399] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
              <code className="font-mono text-xs text-[#D1FAE5] truncate">
                f(x) = {tanhFormula}
              </code>
              <button
                type="button"
                onClick={() => handleTry(tanhFormula)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {justApplied === tanhFormula ? (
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

          {/* Steering Card 4: Lompati 1 Rintangan Lalu Kembali (Gaussian Bump) */}
          <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div>
                <div className="text-[11px] font-mono text-[#A78BFA]">
                  3.4 · Lompati 1 Rintangan Lalu Kembali (Gaussian Bump)
                </div>
                <h5 className="font-display text-sm font-bold text-[#F4F1EA]">
                  A * exp(−((x − h)^2) / w) — Tonjolan Lokal Presisi
                </h5>
              </div>

              <MiniCurvePreview
                expression={gaussFormula}
                baselineExpr="0.1*x"
                accentHex="#A78BFA"
                xMax={30}
                yRange={13}
                turnMarkerX={gaussH}
                obstacleHint={{
                  kind: 'block',
                  x: gaussH,
                  y: 0.1 * gaussH + (gaussA >= 0 ? 1.5 : -1.5),
                  w: 3.4,
                  h: 5.5,
                }}
                targetHint={{ x: 26, y: 2.6 }}
              />

              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Membentuk tonjolan (atau cekungan jika <span className="font-mono text-white">A &lt; 0</span>) tepat di sekitar{' '}
                <span className="font-mono text-[#DDD6FE]">x = {gaussH}</span> untuk melompati satu rintangan lalu langsung kembali menempel ke garis utama{' '}
                <span className="font-mono text-white">0.1*x</span>.
              </p>

              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-gauss-a" className="text-[#94A3B8]">
                      A (Tinggi)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#A78BFA]">
                      {gaussA > 0 ? `+${gaussA}` : gaussA}
                    </span>
                  </div>
                  <input
                    id="fw-gauss-a"
                    type="range"
                    min={-10}
                    max={10}
                    step={1}
                    value={gaussA}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setGaussA(val === 0 ? 2 : val);
                    }}
                    className="w-full accent-[#A78BFA] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-gauss-h" className="text-[#94A3B8]">
                      h (Tembok)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#A78BFA]">
                      x = {gaussH}
                    </span>
                  </div>
                  <input
                    id="fw-gauss-h"
                    type="range"
                    min={6}
                    max={24}
                    step={1}
                    value={gaussH}
                    onChange={(e) => setGaussH(Number(e.target.value))}
                    className="w-full accent-[#A78BFA] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="fw-gauss-w" className="text-[#94A3B8]">
                      w (Lebar)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#C4B5FD]">
                      {gaussW}
                    </span>
                  </div>
                  <input
                    id="fw-gauss-w"
                    type="range"
                    min={6}
                    max={36}
                    step={2}
                    value={gaussW}
                    onChange={(e) => setGaussW(Number(e.target.value))}
                    className="w-full accent-[#A78BFA] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
              <code className="font-mono text-xs text-[#EDE9FE] truncate">
                f(x) = {gaussFormula}
              </code>
              <button
                type="button"
                onClick={() => handleTry(gaussFormula)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {justApplied === gaussFormula ? (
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

          {/* Steering Card 5 (Full-Width): Trik Terjun Tebing (Bunker Buster — Target Ngumpet di Bawah) */}
          <div className="lg:col-span-2 rounded-xl bg-slate-900/72 border border-[#FB7185]/30 p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-[11px] font-mono text-[#FB7185]">
                  3.5 · Bunker Buster · Target Ngumpet di Bawah Rintangan
                </div>
                <h5 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
                  Trik Terjun Tebing (Bunker Buster — Target Ngumpet di Bawah)
                </h5>
              </div>
              <span className="text-[11px] font-mono text-[#FDA4AF]">
                Terbang datar di koridor atas → terjun vertikal tepat di x ≈ {bunkerH}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Left 5 cols: Tall Multi-Obstacle Cliff-Dive Preview + Jarak Jatuh (h) Slider */}
              <div className="lg:col-span-5 space-y-2.5">
                <MiniCurvePreview
                  expression={activeBunkerFormula}
                  baselineExpr="0*x"
                  accentHex="#FB7185"
                  xMax={bunkerXMax}
                  yMin={-12.5}
                  yMax={3.5}
                  turnMarkerX={bunkerVariant === 'tan' ? undefined : bunkerH}
                  asymptoteX={bunkerVariant === 'tan' ? bunkerTanAsymptoteX : undefined}
                  asymptoteLabel={
                    bunkerVariant === 'tan'
                      ? `asimtot x≈${bunkerTanAsymptoteX.toFixed(1)}`
                      : undefined
                  }
                  obstacleHints={bunkerObstacles}
                  targetHint={bunkerTargetPos}
                />

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="fw-bunker-h" className="text-[#CBD5E1] font-medium">
                      Jarak Jatuh (h)
                    </label>
                    <span className="font-mono tabular-nums font-bold text-[#FDA4AF]">
                      h = {bunkerH} satuan
                    </span>
                  </div>
                  <input
                    id="fw-bunker-h"
                    type="range"
                    min={10}
                    max={30}
                    step={1}
                    value={bunkerH}
                    onChange={(e) => setBunkerH(Number(e.target.value))}
                    className="w-full accent-[#FB7185] cursor-pointer"
                  />
                </div>
              </div>

              {/* Right 7 cols: 3 Selectable Bunker-Buster Formulas with 1-click "Coba Rumus" */}
              <div className="lg:col-span-7 space-y-2">
                {(
                  [
                    {
                      id: 'exp' as const,
                      badge: '1 · Terjun Eksponensial (Paling Presisi)',
                      expr: bunkerExpFormula,
                      desc: `Terbang datar 0 sampai mendekati x = ${bunkerH}, lalu langsung terjun bebas vertikal menyapu target di bawah rintangan.`,
                    },
                    {
                      id: 'tan' as const,
                      badge: '2 · Asimtot Tan',
                      expr: bunkerTanFormula,
                      desc: 'Melengkung tipis melewati koridor atas lalu jatuh curam hampir vertikal tepat sebelum garis asimtot.',
                    },
                    {
                      id: 'piecewise' as const,
                      badge: '3 · Tebing Piecewise (if)',
                      expr: bunkerPiecewiseFormula,
                      desc: `Datar mutlak y = 0 sampai titik x = ${bunkerH}, lalu langsung patah menukik lurus ke bawah dengan gradien −8.`,
                    },
                  ] as const
                ).map((option) => {
                  const isActive = bunkerVariant === option.id;
                  return (
                    <div
                      key={option.id}
                      onClick={() => setBunkerVariant(option.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setBunkerVariant(option.id);
                        }
                      }}
                      className={`rounded-xl p-3 border transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        isActive
                          ? 'bg-[#FB7185]/12 border-[#FB7185]/60'
                          : 'bg-slate-950/75 hover:bg-slate-900/90 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[11px] font-semibold ${
                              isActive ? 'text-[#FDA4AF]' : 'text-[#E2E8F0]'
                            }`}
                          >
                            {option.badge}
                          </span>
                        </div>
                        <code className="block font-mono text-xs sm:text-[13px] font-bold text-[#F4F1EA] break-all">
                          f(x) = {option.expr}
                        </code>
                        <p className="text-[11px] text-[#94A3B8] leading-snug">{option.desc}</p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBunkerVariant(option.id);
                          handleTry(option.expr);
                        }}
                        className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                      >
                        {justApplied === option.expr ? (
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
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* ROW 4 (BOTTOM) — TABEL CEPAT ("Mau Ngapain? → Ubah Koefisien Ini")   */}
      {/* ==================================================================== */}
      <div className="pt-4 border-t border-white/10">
        <div className="rounded-xl bg-slate-950/85 border border-white/12 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-slate-900/70">
            <div className="flex items-center gap-2">
              <Table2 className="w-4 h-4 text-[#34D399]" />
              <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                04. Tabel Cepat: Mau Ngapain? → Ubah Koefisien Ini
              </h4>
            </div>
            <span className="text-[11px] font-mono text-[#94A3B8]">
              Klik &quot;Coba&quot; di baris mana saja untuk langsung menembak
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-slate-900/45 text-[11px] font-mono text-[#94A3B8]">
                  <th className="py-2.5 px-4 font-semibold w-[40%]">Mau Ngapain?</th>
                  <th className="py-2.5 px-4 font-semibold">
                    Ubah Koefisien Ini &amp; Contoh Siap Pakai
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-xs">
                {MID_FLIGHT_CHEAT_TABLE.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-900/55 transition-colors">
                    <td className="py-2.5 px-4 text-[#F4F1EA] font-medium align-middle">
                      {row.goal}
                    </td>
                    <td className="py-2.5 px-4 align-middle">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-[#CBD5E1]">{row.action}</div>
                          <code className="block font-mono text-[11.5px] text-[#7DD3FC]">
                            f(x) = {row.formula}
                          </code>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleTry(row.formula)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981]/32 border border-[#34D399]/55 text-[#A7F3D0] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          {justApplied === row.formula ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Dipakai</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 fill-current" />
                              <span>Coba</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
