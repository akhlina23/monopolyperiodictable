import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Compass,
  Grid,
  History,
  Navigation,
  RotateCcw,
} from 'lucide-react';
import {
  AnalyticalVectorInput,
  CHAPTER_3_SCIENTISTS,
  GraphicVectorOp,
  SPECIAL_ANGLES_TABLE,
  computeThreeVectorAnalytical,
  computeTwoVectorGraphic,
  degToRad,
  evaluateTrigQuick,
  normalizeAngle360,
} from './physicsMaterialData';
import { PhysicsMiniQuiz, PhysicsScientistCard } from './PhysicsMaterialShared';
import { TriangleTrigVisualizer } from './TriangleTrigVisualizer';

const DEFAULT_3_VECTORS: AnalyticalVectorInput[] = [
  { id: 'f1', label: 'F₁', mag: 10, angleDeg: 37, colorHex: '#38BDF8' },
  { id: 'f2', label: 'F₂', mag: 10, angleDeg: 143, colorHex: '#F59E0B' },
  { id: 'f3', label: 'F₃', mag: 6, angleDeg: 270, colorHex: '#F472B6' },
];

const QUICK_TRIG_ANGLES = [0, 30, 37, 45, 53, 60, 90, 120, 135, 180];

function formatSigned(n: number, digits = 2): string {
  if (!Number.isFinite(n) || Math.abs(n) < 1e-4) return '0,00';
  const sign = n < 0 ? '−' : '+';
  return `${sign}${Math.abs(n).toFixed(digits).replace('.', ',')}`;
}

function formatDec(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0,00';
  return n.toFixed(digits).replace('.', ',');
}

/* -------------------------------------------------------------------------- */
/* Mini SVG: Anatomi Panah Vektor & Vektor Negatif (−A)                       */
/* -------------------------------------------------------------------------- */

const VectorAnatomyMiniSvg: React.FC = () => (
  <svg
    viewBox="0 0 420 152"
    className="w-full h-auto rounded-xl bg-[#070B14] border border-white/10 select-none"
    role="img"
    aria-label="Diagram anatomi vektor A dan vektor negatif minus A"
  >
    <defs>
      <marker
        id="anatArrowCyan"
        viewBox="0 0 10 10"
        refX="8.5"
        refY="5"
        markerWidth="6.5"
        markerHeight="6.5"
        orient="auto-start-reverse"
      >
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#38BDF8" />
      </marker>
      <marker
        id="anatArrowRose"
        viewBox="0 0 10 10"
        refX="8.5"
        refY="5"
        markerWidth="6.5"
        markerHeight="6.5"
        orient="auto-start-reverse"
      >
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#FB7185" />
      </marker>
    </defs>

    {/* Reference Horizontal Axis */}
    <line
      x1="28"
      y1="92"
      x2="392"
      y2="92"
      stroke="#334155"
      strokeDasharray="4 4"
      strokeWidth="1.2"
    />
    <text
      x="384"
      y="108"
      textAnchor="end"
      fill="#64748B"
      fontSize="10"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
    >
      Sumbu x+ (0°)
    </text>

    {/* Origin Dot */}
    <circle cx="210" cy="92" r="4" fill="#F4F1EA" />
    <text
      x="210"
      y="112"
      textAnchor="middle"
      fill="#CBD5E1"
      fontSize="10"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
    >
      Pangkal O
    </text>

    {/* Angle Arc for +A */}
    <path
      d="M 244 92 A 34 34 0 0 0 237 72"
      fill="none"
      stroke="#F59E0B"
      strokeWidth="1.6"
    />
    <text
      x="252"
      y="84"
      fill="#FBBF24"
      fontSize="11"
      fontWeight="700"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
    >
      θ
    </text>

    {/* Positive Vector +A */}
    <line
      x1="210"
      y1="92"
      x2="338"
      y2="32"
      stroke="#38BDF8"
      strokeWidth="3"
      markerEnd="url(#anatArrowCyan)"
    />
    <text
      x="284"
      y="44"
      fill="#7DD3FC"
      fontSize="12"
      fontWeight="700"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
    >
      +A (Besar |A|, sudut θ)
    </text>

    {/* Negative Vector -A */}
    <line
      x1="210"
      y1="92"
      x2="82"
      y2="140"
      stroke="#FB7185"
      strokeWidth="3"
      strokeDasharray="6 3"
      markerEnd="url(#anatArrowRose)"
    />
    <text
      x="24"
      y="132"
      fill="#FDA4AF"
      fontSize="11.5"
      fontWeight="700"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
    >
      −A (Besar sama, balik 180°)
    </text>
  </svg>
);

/* -------------------------------------------------------------------------- */
/* High-Precision 2D Cartesian Vector Visualizer SVG (Mode 1 & Mode 2)        */
/* -------------------------------------------------------------------------- */

const VectorCartesianSvg: React.FC<{
  mode: 'graphic' | 'analytical';
  graphicOp: GraphicVectorOp;
  graphicRes: ReturnType<typeof computeTwoVectorGraphic>;
  analyticalRes: ReturnType<typeof computeThreeVectorAnalytical>;
  angADeg: number;
  angBDeg: number;
}> = ({ mode, graphicOp, graphicRes, analyticalRes, angADeg, angBDeg }) => {
  const size = 440;
  const cx = size / 2;
  const cy = size / 2;
  const usableRadius = 178;

  // Dynamic auto-scale so all vectors & resultant stay comfortably inside the frame with zero clipping
  const maxExtent = useMemo(() => {
    if (mode === 'graphic') {
      const pts = [
        Math.abs(graphicRes.ax),
        Math.abs(graphicRes.ay),
        Math.abs(graphicRes.bx),
        Math.abs(graphicRes.by),
        Math.abs(graphicRes.effBx),
        Math.abs(graphicRes.effBy),
        Math.abs(graphicRes.rx),
        Math.abs(graphicRes.ry),
        6,
      ];
      return Math.max(...pts) * 1.18;
    }
    const pts = [
      ...analyticalRes.components.flatMap((c) => [Math.abs(c.fx), Math.abs(c.fy)]),
      Math.abs(analyticalRes.sumFx),
      Math.abs(analyticalRes.sumFy),
      6,
    ];
    return Math.max(...pts) * 1.2;
  }, [mode, graphicRes, analyticalRes]);

  const scale = usableRadius / Math.max(1, maxExtent);
  const toX = (vx: number) => cx + (Number.isFinite(vx) ? vx * scale : 0);
  const toY = (vy: number) => cy - (Number.isFinite(vy) ? vy * scale : 0);

  // Nice grid step (2, 5, or 10 units)
  const gridStep = maxExtent <= 12 ? 2 : maxExtent <= 28 ? 5 : 10;
  const gridTicks: number[] = [];
  const maxStepCount = Math.floor(maxExtent / gridStep);
  for (let k = -maxStepCount; k <= maxStepCount; k++) {
    if (k !== 0) gridTicks.push(k * gridStep);
  }

  // Included angle arc path for Mode 1 (drawn safely between angA and angB)
  const angleArcPath = useMemo(() => {
    if (mode !== 'graphic' || graphicRes.includedAngleDeg < 2) return null;
    const r = 34;
    const a1 = normalizeAngle360(angADeg);
    const a2 = normalizeAngle360(angBDeg);
    let diff = a2 - a1;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    const startRad = degToRad(a1);
    const endRad = degToRad(a1 + diff);
    const sx = cx + r * Math.cos(startRad);
    const sy = cy - r * Math.sin(startRad);
    const ex = cx + r * Math.cos(endRad);
    const ey = cy - r * Math.sin(endRad);
    // In SVG y-down, positive math angle sweep is counter-clockwise (sweepFlag = 0)
    const sweepFlag = diff >= 0 ? 0 : 1;
    return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 0 ${sweepFlag} ${ex.toFixed(2)} ${ey.toFixed(2)}`;
  }, [mode, graphicRes.includedAngleDeg, angADeg, angBDeg, cx, cy]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-full max-w-[460px] mx-auto h-auto rounded-xl bg-[#060A13] border border-white/12 select-none"
      role="img"
      aria-label="Grafik vektor Kartesius 2D interaktif"
    >
      <defs>
        <marker
          id="vecArrCyan"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.2 L 9.2 5 L 0 8.8 z" fill="#38BDF8" />
        </marker>
        <marker
          id="vecArrAmber"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.2 L 9.2 5 L 0 8.8 z" fill="#F59E0B" />
        </marker>
        <marker
          id="vecArrRose"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.2 L 9.2 5 L 0 8.8 z" fill="#F472B6" />
        </marker>
        <marker
          id="vecArrResult"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 9.5 5 L 0 9 z" fill="#34D399" />
        </marker>
      </defs>

      {/* Cartesian Grid Lines */}
      {gridTicks.map((val) => {
        const gx = toX(val);
        const gy = toY(val);
        return (
          <g key={`grid-${val}`}>
            <line
              x1={gx}
              y1={16}
              x2={gx}
              y2={size - 16}
              stroke="#1E293B"
              strokeWidth="1"
            />
            <line
              x1={16}
              y1={gy}
              x2={size - 16}
              y2={gy}
              stroke="#1E293B"
              strokeWidth="1"
            />
            <text
              x={gx}
              y={cy + 14}
              textAnchor="middle"
              fill="#64748B"
              fontSize="9"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {val}
            </text>
            <text
              x={cx - 8}
              y={gy + 3}
              textAnchor="end"
              fill="#64748B"
              fontSize="9"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {val}
            </text>
          </g>
        );
      })}

      {/* Main X & Y Axes */}
      <line x1="16" y1={cy} x2={size - 16} y2={cy} stroke="#475569" strokeWidth="1.5" />
      <line x1={cx} y1="16" x2={cx} y2={size - 16} stroke="#475569" strokeWidth="1.5" />
      <text
        x={size - 20}
        y={cy - 8}
        textAnchor="end"
        fill="#94A3B8"
        fontSize="11"
        fontWeight="700"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        +X
      </text>
      <text
        x={cx + 8}
        y={26}
        fill="#94A3B8"
        fontSize="11"
        fontWeight="700"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        +Y
      </text>

      {/* MODE 1: Graphic Parallelogram / Polygon / Subtraction */}
      {mode === 'graphic' && (
        <g>
          {/* Included angle arc */}
          {angleArcPath && (
            <path
              d={angleArcPath}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="1.4"
              strokeDasharray="3 2"
            />
          )}

          {/* Construction helper lines */}
          {graphicOp === 'parallelogram' && (
            <g stroke="#94A3B8" strokeWidth="1.3" strokeDasharray="5 4" strokeOpacity="0.65">
              <line
                x1={toX(graphicRes.ax)}
                y1={toY(graphicRes.ay)}
                x2={toX(graphicRes.rx)}
                y2={toY(graphicRes.ry)}
              />
              <line
                x1={toX(graphicRes.bx)}
                y1={toY(graphicRes.by)}
                x2={toX(graphicRes.rx)}
                y2={toY(graphicRes.ry)}
              />
            </g>
          )}

          {graphicOp === 'subtract' && (
            <g>
              {/* Faint original +B so user sees the 180° flip to -B */}
              <line
                x1={cx}
                y1={cy}
                x2={toX(graphicRes.bx)}
                y2={toY(graphicRes.by)}
                stroke="#F59E0B"
                strokeWidth="1.6"
                strokeDasharray="4 4"
                strokeOpacity="0.45"
              />
              <text
                x={toX(graphicRes.bx * 0.85)}
                y={toY(graphicRes.by * 0.85) - 6}
                fill="#F59E0B"
                fillOpacity="0.6"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                +B
              </text>
              {/* Parallelogram helpers for A + (-B) */}
              <line
                x1={toX(graphicRes.ax)}
                y1={toY(graphicRes.ay)}
                x2={toX(graphicRes.rx)}
                y2={toY(graphicRes.ry)}
                stroke="#94A3B8"
                strokeWidth="1.3"
                strokeDasharray="5 4"
                strokeOpacity="0.65"
              />
              <line
                x1={toX(graphicRes.effBx)}
                y1={toY(graphicRes.effBy)}
                x2={toX(graphicRes.rx)}
                y2={toY(graphicRes.ry)}
                stroke="#94A3B8"
                strokeWidth="1.3"
                strokeDasharray="5 4"
                strokeOpacity="0.65"
              />
            </g>
          )}

          {/* Vector A */}
          {Math.hypot(graphicRes.ax, graphicRes.ay) > 0.05 && (
            <g>
              <line
                x1={cx}
                y1={cy}
                x2={toX(graphicRes.ax)}
                y2={toY(graphicRes.ay)}
                stroke="#38BDF8"
                strokeWidth="3"
                markerEnd="url(#vecArrCyan)"
              />
              <text
                x={toX(graphicRes.ax * 0.55) + 6}
                y={toY(graphicRes.ay * 0.55) - 6}
                fill="#7DD3FC"
                fontSize="12"
                fontWeight="700"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                A
              </text>
            </g>
          )}

          {/* Vector B (Head-to-Tail in polygon mode, Origin in parallelogram, -B in subtract) */}
          {Math.hypot(graphicRes.effBx, graphicRes.effBy) > 0.05 && (
            <g>
              {graphicOp === 'polygon' ? (
                <>
                  <line
                    x1={toX(graphicRes.ax)}
                    y1={toY(graphicRes.ay)}
                    x2={toX(graphicRes.rx)}
                    y2={toY(graphicRes.ry)}
                    stroke="#F59E0B"
                    strokeWidth="3"
                    markerEnd="url(#vecArrAmber)"
                  />
                  <text
                    x={toX(graphicRes.ax + graphicRes.effBx * 0.5) + 6}
                    y={toY(graphicRes.ay + graphicRes.effBy * 0.5) - 6}
                    fill="#FBBF24"
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    B
                  </text>
                </>
              ) : (
                <>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={toX(graphicRes.effBx)}
                    y2={toY(graphicRes.effBy)}
                    stroke={graphicOp === 'subtract' ? '#F472B6' : '#F59E0B'}
                    strokeWidth="3"
                    markerEnd={
                      graphicOp === 'subtract' ? 'url(#vecArrRose)' : 'url(#vecArrAmber)'
                    }
                  />
                  <text
                    x={toX(graphicRes.effBx * 0.58) + 6}
                    y={toY(graphicRes.effBy * 0.58) - 6}
                    fill={graphicOp === 'subtract' ? '#F9A8D4' : '#FBBF24'}
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {graphicOp === 'subtract' ? '−B' : 'B'}
                  </text>
                </>
              )}
            </g>
          )}

          {/* Glowing Resultant R */}
          {graphicRes.resultantMag > 0.05 && (
            <g>
              <line
                x1={cx}
                y1={cy}
                x2={toX(graphicRes.rx)}
                y2={toY(graphicRes.ry)}
                stroke="#34D399"
                strokeWidth="6"
                strokeOpacity="0.22"
                strokeLinecap="round"
              />
              <line
                x1={cx}
                y1={cy}
                x2={toX(graphicRes.rx)}
                y2={toY(graphicRes.ry)}
                stroke="#34D399"
                strokeWidth="3.4"
                markerEnd="url(#vecArrResult)"
              />
              <text
                x={toX(graphicRes.rx * 0.72) + 8}
                y={toY(graphicRes.ry * 0.72) + 14}
                fill="#6EE7B7"
                fontSize="13"
                fontWeight="700"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                R
              </text>
            </g>
          )}
        </g>
      )}

      {/* MODE 2: 3-Vector Analytical Component Decomposition */}
      {mode === 'analytical' && (
        <g>
          {analyticalRes.components.map((c, idx) => {
            const markerId =
              idx === 0
                ? 'url(#vecArrCyan)'
                : idx === 1
                ? 'url(#vecArrAmber)'
                : 'url(#vecArrRose)';
            if (c.mag < 0.05) return null;
            return (
              <g key={c.id}>
                {/* Dashed X and Y Component Projections onto Axes */}
                <line
                  x1={toX(c.fx)}
                  y1={toY(c.fy)}
                  x2={toX(c.fx)}
                  y2={cy}
                  stroke={c.colorHex}
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  strokeOpacity="0.55"
                />
                <line
                  x1={toX(c.fx)}
                  y1={toY(c.fy)}
                  x2={cx}
                  y2={toY(c.fy)}
                  stroke={c.colorHex}
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  strokeOpacity="0.55"
                />
                {/* Component segments on axes */}
                <line
                  x1={cx}
                  y1={cy}
                  x2={toX(c.fx)}
                  y2={cy}
                  stroke={c.colorHex}
                  strokeWidth="2"
                  strokeOpacity="0.45"
                />
                <line
                  x1={cx}
                  y1={cy}
                  x2={cx}
                  y2={toY(c.fy)}
                  stroke={c.colorHex}
                  strokeWidth="2"
                  strokeOpacity="0.45"
                />
                {/* Main Vector Arrow */}
                <line
                  x1={cx}
                  y1={cy}
                  x2={toX(c.fx)}
                  y2={toY(c.fy)}
                  stroke={c.colorHex}
                  strokeWidth="2.8"
                  markerEnd={markerId}
                />
                <text
                  x={toX(c.fx * 1.07)}
                  y={toY(c.fy * 1.07)}
                  textAnchor="middle"
                  fill={c.colorHex}
                  fontSize="11.5"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {c.label}
                </text>
              </g>
            );
          })}

          {/* Resultant R & Sum Projections */}
          {analyticalRes.resultantMag > 0.05 && (
            <g>
              <line
                x1={toX(analyticalRes.sumFx)}
                y1={toY(analyticalRes.sumFy)}
                x2={toX(analyticalRes.sumFx)}
                y2={cy}
                stroke="#34D399"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                strokeOpacity="0.7"
              />
              <line
                x1={toX(analyticalRes.sumFx)}
                y1={toY(analyticalRes.sumFy)}
                x2={cx}
                y2={toY(analyticalRes.sumFy)}
                stroke="#34D399"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                strokeOpacity="0.7"
              />
              <line
                x1={cx}
                y1={cy}
                x2={toX(analyticalRes.sumFx)}
                y2={toY(analyticalRes.sumFy)}
                stroke="#34D399"
                strokeWidth="6"
                strokeOpacity="0.24"
                strokeLinecap="round"
              />
              <line
                x1={cx}
                y1={cy}
                x2={toX(analyticalRes.sumFx)}
                y2={toY(analyticalRes.sumFy)}
                stroke="#34D399"
                strokeWidth="3.5"
                markerEnd="url(#vecArrResult)"
              />
              <text
                x={toX(analyticalRes.sumFx * 0.78) + 10}
                y={toY(analyticalRes.sumFy * 0.78) - 6}
                fill="#6EE7B7"
                fontSize="13"
                fontWeight="700"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                R
              </text>
            </g>
          )}
        </g>
      )}

      {/* Origin Anchor */}
      <circle cx={cx} cy={cy} r="3.5" fill="#F4F1EA" />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* Chapter 3 Main Component                                                   */
/* -------------------------------------------------------------------------- */

export const Chapter3Vektor: React.FC = () => {
  // Interactive Sandbox Mode
  const [sandboxMode, setSandboxMode] = useState<'graphic' | 'analytical'>('graphic');
  const [graphicOp, setGraphicOp] = useState<GraphicVectorOp>('parallelogram');
  const [magA, setMagA] = useState<number>(8);
  const [angA, setAngA] = useState<number>(0);
  const [magB, setMagB] = useState<number>(6);
  const [angB, setAngB] = useState<number>(60);

  // Mode 2: 3-Vector Analytical state
  const [vectors3, setVectors3] = useState<AnalyticalVectorInput[]>(DEFAULT_3_VECTORS);

  // Quick-Access Trigonometry & Vector Calculator state
  const [quickTrigDeg, setQuickTrigDeg] = useState<string>('37');
  const [compMode, setCompMode] = useState<'polar-to-xy' | 'xy-to-polar'>('polar-to-xy');
  const [quickF, setQuickF] = useState<string>('25');
  const [quickAlpha, setQuickAlpha] = useState<string>('53');
  const [quickSumFx, setQuickSumFx] = useState<string>('-6');
  const [quickSumFy, setQuickSumFy] = useState<string>('8');
  const [quickCosA, setQuickCosA] = useState<string>('6');
  const [quickCosB, setQuickCosB] = useState<string>('8');
  const [quickCosTheta, setQuickCosTheta] = useState<string>('60');

  const graphicRes = useMemo(
    () => computeTwoVectorGraphic(magA, angA, magB, angB, graphicOp),
    [magA, angA, magB, angB, graphicOp]
  );

  const analyticalRes = useMemo(
    () => computeThreeVectorAnalytical(vectors3),
    [vectors3]
  );

  const trigEval = useMemo(() => {
    const val = Number(quickTrigDeg.replace(',', '.'));
    return evaluateTrigQuick(Number.isFinite(val) ? val : 0);
  }, [quickTrigDeg]);

  const quickDecomp = useMemo(() => {
    const f = Math.max(0, Number(quickF.replace(',', '.')) || 0);
    const a = Number(quickAlpha.replace(',', '.')) || 0;
    const ev = evaluateTrigQuick(a);
    return {
      f,
      a,
      fx: f * ev.cosVal,
      fy: f * ev.sinVal,
    };
  }, [quickF, quickAlpha]);

  const quickInverse = useMemo(() => {
    const fx = Number(quickSumFx.replace(',', '.')) || 0;
    const fy = Number(quickSumFy.replace(',', '.')) || 0;
    return computeThreeVectorAnalytical([
      { id: 'q', label: 'R', mag: Math.hypot(fx, fy), angleDeg: (Math.atan2(fy, fx) * 180) / Math.PI, colorHex: '#34D399' },
    ]);
  }, [quickSumFx, quickSumFy]);

  const quickCosineBoth = useMemo(() => {
    const a = Math.max(0, Number(quickCosA.replace(',', '.')) || 0);
    const b = Math.max(0, Number(quickCosB.replace(',', '.')) || 0);
    const th = Number(quickCosTheta.replace(',', '.')) || 0;
    const addRes = computeTwoVectorGraphic(a, 0, b, th, 'parallelogram');
    const subRes = computeTwoVectorGraphic(a, 0, b, th, 'subtract');
    return {
      a,
      b,
      th,
      sumMag: addRes.cosineCheckMag,
      subMag: subRes.cosineCheckMag,
      distanceTotal: a + b,
    };
  }, [quickCosA, quickCosB, quickCosTheta]);

  const updateVector3 = (index: number, patch: Partial<AnalyticalVectorInput>) => {
    setVectors3((prev) => prev.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  };

  return (
    <div className="space-y-6">
      {/* 1. Sejarah & Tokoh Ilmuwan Vektor */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-sky-300">
          <History className="w-4 h-4 shrink-0" />
          <span>Sejarah &amp; Pencetus Analisis Vektor</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {CHAPTER_3_SCIENTISTS.map((sci) => (
            <PhysicsScientistCard key={sci.name} scientist={sci} />
          ))}
        </div>
      </section>

      {/* 2. A & B — Vektor vs. Skalar, Penggambaran & Vektor Negatif */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-4">
        <div>
          <div className="text-xs font-mono text-sky-300">
            Bagian A &amp; B · Konsep Dasar &amp; Notasi Grafis
          </div>
          <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
            Besaran Skalar vs. Vektor, Penggambaran &amp; Vektor Negatif (−A)
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-4 rounded-xl bg-slate-900/60 border border-white/10 p-4 space-y-2">
            <h4 className="font-display text-sm font-bold text-amber-300">
              Besaran Skalar (Nilai Saja)
            </h4>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Hanya memiliki <strong className="text-[#F4F1EA]">besar (nilai)</strong> dan satuan,
              tanpa arah. Penjumlahannya mengikuti aljabar biasa.
            </p>
            <div className="text-xs font-mono text-[#94A3B8] pt-1">
              Contoh: Jarak, Kelajuan, Massa, Waktu, Suhu, Luas, Volume, Usaha, Energi, Daya.
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl bg-slate-900/60 border border-white/10 p-4 space-y-2">
            <h4 className="font-display text-sm font-bold text-sky-300">
              Besaran Vektor (Nilai + Arah)
            </h4>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Memiliki <strong className="text-[#F4F1EA]">besar dan arah</strong>. Digambarkan
              dengan anak panah: panjang panah = besar vektor, ujung panah = arah, titik awal =
              pangkal.
            </p>
            <div className="text-xs font-mono text-[#94A3B8] pt-1">
              Contoh: Perpindahan, Kecepatan, Percepatan, Gaya, Momentum, Impuls, Medan Magnet.
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col justify-center">
            <VectorAnatomyMiniSvg />
          </div>
        </div>
      </section>

      {/* 2B. Trigonometri Lengkap, Visualizer Segitiga Interaktif, & Rumus Vektor */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-6">
        {/* 1. Pengertian Trigonometri */}
        <div className="space-y-2.5">
          <div className="text-xs font-mono text-sky-300">
            Fondasi Matematika Vektor · Trigonometri &amp; Metode Analitis
          </div>
          <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
            Pengertian Trigonometri &amp; Segitiga Siku-Siku Interaktif
          </h3>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
            <strong className="text-[#F4F1EA]">Trigonometri</strong> (dari bahasa Yunani:{' '}
            <em className="text-sky-300">tri</em> = tiga, <em className="text-amber-300">gonon</em>{' '}
            = sudut, <em className="text-emerald-300">metron</em> = ukuran) adalah cabang matematika
            yang mempelajari hubungan antara panjang sisi dan besar sudut pada segitiga—menjadi
            fondasi utama untuk menguraikan komponen vektor gaya, kecepatan, dan perpindahan dalam
            fisika.
          </p>
        </div>

        {/* 2. Interactive Customizable Triangle Visualizer */}
        <TriangleTrigVisualizer />

        {/* 3. Rumus Dasar Trigonometri (Directly below Triangle) */}
        <div className="space-y-3">
          <h4 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
            Rumus Dasar Trigonometri
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono">
            <div className="rounded-xl bg-slate-900/75 border border-sky-400/30 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[#94A3B8]">Sinus (DeMi)</div>
                <div className="text-base sm:text-lg font-bold text-sky-300 mt-0.5">
                  sin θ = <span className="text-[#F4F1EA]">Depan / Miring</span>
                </div>
              </div>
              <span className="text-xs font-bold text-sky-200 bg-sky-500/15 border border-sky-400/35 rounded-lg px-2.5 py-1 whitespace-nowrap shrink-0">
                DeMi
              </span>
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-amber-400/30 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[#94A3B8]">Kosinus (SaMi)</div>
                <div className="text-base sm:text-lg font-bold text-amber-300 mt-0.5">
                  cos θ = <span className="text-[#F4F1EA]">Samping / Miring</span>
                </div>
              </div>
              <span className="text-xs font-bold text-amber-200 bg-amber-500/15 border border-amber-400/35 rounded-lg px-2.5 py-1 whitespace-nowrap shrink-0">
                SaMi
              </span>
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-emerald-400/30 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[#94A3B8]">Tangen (DeSa)</div>
                <div className="text-base sm:text-lg font-bold text-emerald-300 mt-0.5">
                  tan θ = <span className="text-[#F4F1EA]">Depan / Samping</span>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-200 bg-emerald-500/15 border border-emerald-400/35 rounded-lg px-2.5 py-1 whitespace-nowrap shrink-0">
                DeSa
              </span>
            </div>
          </div>
        </div>

        {/* 4. Tabel Trigonometri Lengkap (Exact 9 Angles: 0°, 30°, 37°, 45°, 53°, 60°, 90°, 180°, 270°) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
              Tabel Trigonometri Lengkap (Sudut Istimewa &amp; Kuadran)
            </h4>
            <span className="text-xs font-mono text-amber-300">
              ★ Baris 37° &amp; 53° berasal dari segitiga siku-siku 3–4–5
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/12">
            <table className="w-full text-left border-collapse text-xs sm:text-sm font-mono tabular-nums">
              <thead>
                <tr className="bg-slate-900/95 text-[#94A3B8] text-[11px] uppercase border-b border-white/10">
                  <th className="py-3 px-3.5 whitespace-nowrap">Sudut (θ)</th>
                  <th className="py-3 px-3.5 whitespace-nowrap">Radian</th>
                  <th className="py-3 px-3.5 whitespace-nowrap">sin θ (Eksak / Desimal)</th>
                  <th className="py-3 px-3.5 whitespace-nowrap">cos θ (Eksak / Desimal)</th>
                  <th className="py-3 px-3.5 whitespace-nowrap">tan θ (Eksak / Desimal)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {SPECIAL_ANGLES_TABLE.map((row) => (
                  <tr
                    key={row.deg}
                    className={
                      row.isPythagorean345
                        ? 'bg-amber-500/10 hover:bg-amber-500/15 transition-colors'
                        : 'bg-slate-950/50 hover:bg-slate-900/60 transition-colors'
                    }
                  >
                    <td className="py-2.5 px-3.5 font-bold text-[#F4F1EA] whitespace-nowrap">
                      {row.deg}°
                      {row.isPythagorean345 && (
                        <span className="ml-2 text-[10px] text-amber-300 font-semibold">
                          Segitiga 3-4-5
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 text-[#94A3B8] whitespace-nowrap">
                      {row.radLabel}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span className="font-bold text-sky-300">{row.sinExact}</span>{' '}
                      <span className="text-[#94A3B8] text-xs">({row.sinDec})</span>
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span className="font-bold text-amber-300">{row.cosExact}</span>{' '}
                      <span className="text-[#94A3B8] text-xs">({row.cosDec})</span>
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span className="font-bold text-emerald-300">{row.tanExact}</span>{' '}
                      <span className="text-[#94A3B8] text-xs">({row.tanDec})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-[#CBD5E1] font-mono bg-slate-900/60 border border-white/8 rounded-lg px-3.5 py-2.5">
            Catatan: <strong className="text-amber-300">∞</strong> berarti tidak terdefinisi; untuk{' '}
            <strong className="text-sky-300">360°</strong>, nilainya kembali sama dengan{' '}
            <strong className="text-sky-300">0°</strong>.
          </p>
        </div>

        {/* 5. Rumus Penjumlahan & Selisih 2 Vektor + Kasus Khusus */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-3">
            <h4 className="font-display text-sm sm:text-base font-bold text-sky-300">
              Rumus Penjumlahan &amp; Selisih 2 Vektor
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
              <div className="rounded-lg bg-slate-950/85 border border-emerald-400/30 p-3 space-y-1">
                <div className="text-[11px] text-[#94A3B8]">Penjumlahan 2 Vektor (A + B)</div>
                <div className="text-sm sm:text-base font-bold text-emerald-300">
                  R = √(A² + B² + 2AB cos θ)
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/85 border border-pink-400/30 p-3 space-y-1">
                <div className="text-[11px] text-[#94A3B8]">Selisih 2 Vektor (A − B)</div>
                <div className="text-sm sm:text-base font-bold text-pink-300">
                  R = √(A² + B² − 2AB cos θ)
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-semibold text-[#F4F1EA]">Kasus Khusus Sudut Apit (θ):</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs">
                <div className="rounded-lg bg-slate-950/75 border border-white/8 p-2.5">
                  <div className="text-[#94A3B8]">Searah (θ = 0°)</div>
                  <div className="font-bold text-sky-300 mt-0.5">R = A + B</div>
                </div>
                <div className="rounded-lg bg-slate-950/75 border border-white/8 p-2.5">
                  <div className="text-[#94A3B8]">Berlawanan (θ = 180°)</div>
                  <div className="font-bold text-amber-300 mt-0.5">R = |A − B|</div>
                </div>
                <div className="rounded-lg bg-slate-950/75 border border-white/8 p-2.5">
                  <div className="text-[#94A3B8]">Tegak lurus (θ = 90°)</div>
                  <div className="font-bold text-emerald-300 mt-0.5">R = √(A² + B²)</div>
                </div>
              </div>
            </div>
          </div>

          {/* 6. E. Uraian Vektor & Resultan 3 Vektor (Metode Analitis — Exact 4 Steps) */}
          <div className="lg:col-span-5 rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-3">
            <h4 className="font-display text-sm sm:text-base font-bold text-emerald-300">
              E. Uraian Vektor &amp; Resultan 3 Vektor (Metode Analitis)
            </h4>
            <ol className="space-y-2.5 text-xs text-[#CBD5E1] leading-relaxed">
              <li className="rounded-lg bg-slate-950/75 border border-white/8 p-2.5 space-y-1">
                <div>
                  <strong className="text-[#F4F1EA]">1. Uraikan setiap vektor ke sumbu-X dan sumbu-Y:</strong>{' '}
                  <span className="font-mono font-bold text-sky-300">Fx = F cos α</span> dan{' '}
                  <span className="font-mono font-bold text-amber-300">Fy = F sin α</span>
                </div>
                <div className="text-[11px] text-[#94A3B8] italic">
                  (Perhatikan tanda: ke kanan/atas = +, ke kiri/bawah = −)
                </div>
              </li>
              <li className="rounded-lg bg-slate-950/75 border border-white/8 p-2.5">
                <strong className="text-[#F4F1EA]">2. Jumlahkan komponen tiap sumbu:</strong>{' '}
                <span className="font-mono font-bold text-sky-300">ΣFx = F₁x + F₂x + F₃x</span>{' '}
                dan{' '}
                <span className="font-mono font-bold text-amber-300">ΣFy = F₁y + F₂y + F₃y</span>
              </li>
              <li className="rounded-lg bg-slate-950/75 border border-white/8 p-2.5">
                <strong className="text-[#F4F1EA]">3. Hitung besar resultan total:</strong>{' '}
                <span className="font-mono font-bold text-emerald-300">
                  R = √((ΣFx)² + (ΣFy)²)
                </span>
              </li>
              <li className="rounded-lg bg-slate-950/75 border border-white/8 p-2.5">
                <strong className="text-[#F4F1EA]">4. Tentukan arah sudut resultan:</strong>{' '}
                <span className="font-mono font-bold text-emerald-300">tan θ = ΣFy / ΣFx</span>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* 3. C, D, E — Interactive 2D Vector Graph & Decomposition Sandbox */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-sky-300">
              Bagian C, D &amp; E · Laboratorium Grafis &amp; Analitis
            </div>
            <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
              Visualizer Grafik Vektor 2D &amp; Uraian Komponen
            </h3>
          </div>

          <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSandboxMode('graphic')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors ${
                sandboxMode === 'graphic'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                  : 'text-[#94A3B8] hover:text-white border border-transparent'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Mode 1: Grafis (A &amp; B)</span>
            </button>
            <button
              type="button"
              onClick={() => setSandboxMode('analytical')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors ${
                sandboxMode === 'analytical'
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                  : 'text-[#94A3B8] hover:text-white border border-transparent'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Mode 2: Analitis (3 Vektor)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: High-Precision SVG Viewport */}
          <div className="lg:col-span-6 space-y-3">
            <VectorCartesianSvg
              mode={sandboxMode}
              graphicOp={graphicOp}
              graphicRes={graphicRes}
              analyticalRes={analyticalRes}
              angADeg={angA}
              angBDeg={angB}
            />

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#94A3B8]">
              {sandboxMode === 'graphic' ? (
                <>
                  <span className="text-sky-300">● A ({magA} N, {angA}°)</span>
                  <span className={graphicOp === 'subtract' ? 'text-pink-300' : 'text-amber-300'}>
                    ● {graphicOp === 'subtract' ? '−B' : 'B'} ({magB} N, {angB}°)
                  </span>
                  <span className="text-emerald-300 font-bold">
                    ● Resultan R ({formatDec(graphicRes.resultantMag)} N,{' '}
                    {formatDec(graphicRes.resultantAngleDeg, 1)}°)
                  </span>
                </>
              ) : (
                <>
                  <span className="text-sky-300">● F₁</span>
                  <span className="text-amber-300">● F₂</span>
                  <span className="text-pink-300">● F₃</span>
                  <span className="text-emerald-300 font-bold">
                    ● Resultan R ({formatDec(analyticalRes.resultantMag)} N,{' '}
                    {formatDec(analyticalRes.angleDeg, 1)}°)
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right: Controls & Step-by-Step Formula Panel */}
          <div className="lg:col-span-6 space-y-4">
            {sandboxMode === 'graphic' ? (
              <>
                {/* Operation Sub-Mode Selector */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'parallelogram', label: 'A + B (Jajargenjang)' },
                      { id: 'polygon', label: 'A + B (Poligon)' },
                      { id: 'subtract', label: 'A − B (Vektor −B)' },
                    ] as const
                  ).map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setGraphicOp(op.id)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        graphicOp === op.id
                          ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                          : 'bg-slate-900/60 border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>

                {/* Quick Special Angle Cases */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono text-[#94A3B8] mr-1">
                    Kasus Khusus θ:
                  </span>
                  {[
                    { label: '0° (Searah)', a: 0, b: 0 },
                    { label: '60°', a: 0, b: 60 },
                    { label: '90° (Tegak Lurus)', a: 0, b: 90 },
                    { label: '120°', a: 0, b: 120 },
                    { label: '180° (Berlawanan)', a: 0, b: 180 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setAngA(p.a);
                        setAngB(p.b);
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-slate-900/80 border border-white/10 text-[#CBD5E1] hover:border-sky-400/60 hover:text-sky-200 cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Sliders for A and B */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-900/65 border border-sky-400/25 p-3.5 space-y-2.5">
                    <div className="text-xs font-mono font-bold text-sky-300">
                      Vektor A
                    </div>
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] font-mono text-[#CBD5E1]">
                        <span>Besar |A|</span>
                        <span className="tabular-nums font-bold">{magA} N</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={15}
                        step={1}
                        value={magA}
                        onChange={(e) => setMagA(Number(e.target.value))}
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] font-mono text-[#CBD5E1]">
                        <span>Sudut θ_A</span>
                        <span className="tabular-nums font-bold">{angA}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={1}
                        value={angA}
                        onChange={(e) => setAngA(Number(e.target.value))}
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="rounded-xl bg-slate-900/65 border border-amber-400/25 p-3.5 space-y-2.5">
                    <div className="text-xs font-mono font-bold text-amber-300">
                      Vektor B
                    </div>
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] font-mono text-[#CBD5E1]">
                        <span>Besar |B|</span>
                        <span className="tabular-nums font-bold">{magB} N</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={15}
                        step={1}
                        value={magB}
                        onChange={(e) => setMagB(Number(e.target.value))}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] font-mono text-[#CBD5E1]">
                        <span>Sudut θ_B</span>
                        <span className="tabular-nums font-bold">{angB}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={1}
                        value={angB}
                        onChange={(e) => setAngB(Number(e.target.value))}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                {/* Live Rumus Kosinus Readout */}
                <div className="rounded-xl bg-slate-900/75 border border-emerald-400/30 p-4 space-y-2.5 font-mono tabular-nums">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-300 font-bold">
                      Rumus Kosinus ({graphicOp === 'subtract' ? 'Selisih A − B' : 'Jumlah A + B'})
                    </span>
                    <span className="text-[#94A3B8]">
                      Sudut apit θ = {formatDec(graphicRes.includedAngleDeg, 1)}°
                    </span>
                  </div>
                  <div className="text-xs text-[#CBD5E1] bg-slate-950/75 rounded-lg p-2.5 border border-white/8">
                    R = √(A² + B² {graphicOp === 'subtract' ? '−' : '+'} 2·A·B·cos θ)
                    <br />
                    R = √({magA}² + {magB}² {graphicOp === 'subtract' ? '−' : '+'} 2·{magA}·{magB}
                    ·cos {Math.round(graphicRes.includedAngleDeg)}°)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="rounded-lg bg-slate-950/80 border border-white/8 px-3 py-2">
                      <div className="text-[10px] text-[#94A3B8]">Besar Resultan |R|</div>
                      <div className="text-lg font-bold text-emerald-300">
                        {formatDec(graphicRes.resultantMag)} N
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/80 border border-white/8 px-3 py-2">
                      <div className="text-[10px] text-[#94A3B8]">Arah Sudut θ_R (dari x+)</div>
                      <div className="text-lg font-bold text-sky-300">
                        {formatDec(graphicRes.resultantAngleDeg, 1)}°
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Mode 2: 3-Vector Sliders */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[#CBD5E1]">
                    Atur 3 Vektor (Besar &amp; Sudut dari x+):
                  </span>
                  <button
                    type="button"
                    onClick={() => setVectors3(DEFAULT_3_VECTORS)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-900 border border-white/12 text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Contoh 37°/143°/270°</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {vectors3.map((v, idx) => (
                    <div
                      key={v.id}
                      className="rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="text-xs font-mono font-bold"
                          style={{ color: v.colorHex }}
                        >
                          {v.label}: {v.mag} N · α = {v.angleDeg}°
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {[0, 37, 53, 90, 180, 270].map((a) => (
                            <button
                              key={a}
                              type="button"
                              onClick={() => updateVector3(idx, { angleDeg: a })}
                              className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-950/80 border border-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
                            >
                              {a}°
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block space-y-0.5">
                          <span className="text-[10px] font-mono text-[#94A3B8]">
                            Besar (0–20 N)
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={20}
                            step={1}
                            value={v.mag}
                            onChange={(e) =>
                              updateVector3(idx, { mag: Number(e.target.value) })
                            }
                            className="w-full accent-sky-400 cursor-pointer"
                          />
                        </label>
                        <label className="block space-y-0.5">
                          <span className="text-[10px] font-mono text-[#94A3B8]">
                            Sudut α (0°–360°)
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={360}
                            step={1}
                            value={v.angleDeg}
                            onChange={(e) =>
                              updateVector3(idx, { angleDeg: Number(e.target.value) })
                            }
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Step-by-Step Analytical Breakdown Table */}
                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-900/90 text-[#94A3B8] text-[10px] uppercase border-b border-white/10">
                        <th className="py-2 px-3">Vektor</th>
                        <th className="py-2 px-3">Fx = F cos α</th>
                        <th className="py-2 px-3">Fy = F sin α</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {analyticalRes.components.map((c) => (
                        <tr key={c.id} className="bg-slate-950/50">
                          <td className="py-2 px-3 font-bold" style={{ color: c.colorHex }}>
                            {c.label} ({c.mag} N, {c.angleDeg}°)
                          </td>
                          <td className="py-2 px-3 text-[#CBD5E1]">{formatSigned(c.fx)} N</td>
                          <td className="py-2 px-3 text-[#CBD5E1]">{formatSigned(c.fy)} N</td>
                        </tr>
                      ))}
                      <tr className="bg-emerald-500/10 font-bold text-emerald-200">
                        <td className="py-2.5 px-3">Total (Σ)</td>
                        <td className="py-2.5 px-3">ΣFx = {formatSigned(analyticalRes.sumFx)} N</td>
                        <td className="py-2.5 px-3">ΣFy = {formatSigned(analyticalRes.sumFy)} N</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl bg-slate-900/75 border border-emerald-400/30 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono tabular-nums">
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">Resultan R = √(ΣFx² + ΣFy²)</div>
                    <div className="text-base font-bold text-emerald-300 mt-0.5">
                      {formatDec(analyticalRes.resultantMag)} N
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">Arah θ (tan θ = {analyticalRes.tanRatioText})</div>
                    <div className="text-base font-bold text-sky-300 mt-0.5">
                      {formatDec(analyticalRes.angleDeg, 1)}°
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">Posisi Kuadran</div>
                    <div className="text-xs font-bold text-amber-200 mt-1">
                      {analyticalRes.quadrantLabel}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 4. Kalkulator Cepat Trigonometri & Vektor (Quick-Access Suite) */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-amber-300 shrink-0" />
          <div>
            <div className="text-xs font-mono text-sky-300">
              Quick-Access Calculator Suite
            </div>
            <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
              Kalkulator Cepat Trigonometri &amp; Fungsi Vektor
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Card 1: Instant Trig Evaluator */}
          <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
              <Compass className="w-4 h-4 shrink-0" />
              <span>1. Evaluasi sin · cos · tan Instan</span>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-mono text-[#94A3B8]">Sudut θ (derajat):</span>
              <input
                type="text"
                inputMode="decimal"
                value={quickTrigDeg}
                onChange={(e) => setQuickTrigDeg(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950/85 border border-white/12 font-mono text-sm text-[#F4F1EA] focus:outline-none focus:border-sky-400/70"
              />
            </label>

            <div className="flex flex-wrap gap-1">
              {QUICK_TRIG_ANGLES.map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => setQuickTrigDeg(String(deg))}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                    Number(quickTrigDeg) === deg
                      ? 'bg-sky-500/25 border-sky-400/70 text-sky-200 font-bold'
                      : 'bg-slate-950/75 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {deg}°
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center pt-1">
              <div className="rounded-lg bg-slate-950/80 border border-white/8 p-2">
                <div className="text-[10px] text-[#94A3B8]">sin</div>
                <div className="text-sm font-bold text-sky-300">
                  {trigEval.specialMatch ? trigEval.specialMatch.sinExact : formatDec(trigEval.sinVal, 3)}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {formatDec(trigEval.sinVal, 3)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/80 border border-white/8 p-2">
                <div className="text-[10px] text-[#94A3B8]">cos</div>
                <div className="text-sm font-bold text-amber-300">
                  {trigEval.specialMatch ? trigEval.specialMatch.cosExact : formatDec(trigEval.cosVal, 3)}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {formatDec(trigEval.cosVal, 3)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/80 border border-white/8 p-2">
                <div className="text-[10px] text-[#94A3B8]">tan</div>
                <div className="text-sm font-bold text-emerald-300">
                  {trigEval.specialMatch
                    ? trigEval.specialMatch.tanExact
                    : trigEval.tanVal === null
                    ? '∞'
                    : formatDec(trigEval.tanVal, 3)}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {trigEval.tanVal === null ? 'Tak terdef.' : formatDec(trigEval.tanVal, 3)}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Fast Fx/Fy Decomposer & Inverse atan2 Quadrant Finder */}
          <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-300">
                2. Uraian Fx, Fy &amp; Invers atan2
              </span>
              <div className="inline-flex rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() => setCompMode('polar-to-xy')}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    compMode === 'polar-to-xy'
                      ? 'bg-emerald-500/25 text-emerald-200 font-bold'
                      : 'text-[#94A3B8]'
                  }`}
                >
                  F, α → Fx, Fy
                </button>
                <button
                  type="button"
                  onClick={() => setCompMode('xy-to-polar')}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    compMode === 'xy-to-polar'
                      ? 'bg-emerald-500/25 text-emerald-200 font-bold'
                      : 'text-[#94A3B8]'
                  }`}
                >
                  ΣFx, ΣFy → R, θ
                </button>
              </div>
            </div>

            {compMode === 'polar-to-xy' ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-[#94A3B8]">Besar F (N)</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={quickF}
                      onChange={(e) => setQuickF(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950/85 border border-white/12 font-mono text-sm text-[#F4F1EA]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-[#94A3B8]">Sudut α (°)</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={quickAlpha}
                      onChange={(e) => setQuickAlpha(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950/85 border border-white/12 font-mono text-sm text-[#F4F1EA]"
                    />
                  </label>
                </div>
                <div className="rounded-lg bg-slate-950/80 border border-white/8 p-3 space-y-1 font-mono text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Fx = F cos α</span>
                    <span className="text-sky-300 font-bold">{formatSigned(quickDecomp.fx)} N</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Fy = F sin α</span>
                    <span className="text-amber-300 font-bold">{formatSigned(quickDecomp.fy)} N</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-[#94A3B8]">ΣFx</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={quickSumFx}
                      onChange={(e) => setQuickSumFx(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950/85 border border-white/12 font-mono text-sm text-[#F4F1EA]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-[#94A3B8]">ΣFy</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={quickSumFy}
                      onChange={(e) => setQuickSumFy(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950/85 border border-white/12 font-mono text-sm text-[#F4F1EA]"
                    />
                  </label>
                </div>
                <div className="rounded-lg bg-slate-950/80 border border-white/8 p-3 space-y-1 font-mono text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Resultan R</span>
                    <span className="text-emerald-300 font-bold">
                      {formatDec(quickInverse.resultantMag)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Sudut atan2 (θ)</span>
                    <span className="text-sky-300 font-bold">
                      {formatDec(quickInverse.angleDeg, 1)}°
                    </span>
                  </div>
                  <div className="text-[11px] text-amber-200 pt-0.5">
                    {quickInverse.quadrantLabel}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Card 3: Quick Cosine Law (|A+B| & |A-B|) + Distance vs Displacement */}
          <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-3">
            <div className="text-xs font-bold text-amber-300">
              3. Rumus Kosinus Cepat (|A + B| &amp; |A − B|)
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-[#94A3B8]">A</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quickCosA}
                  onChange={(e) => setQuickCosA(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-950/85 border border-white/12 font-mono text-sm text-[#F4F1EA]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-[#94A3B8]">B</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quickCosB}
                  onChange={(e) => setQuickCosB(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-950/85 border border-white/12 font-mono text-sm text-[#F4F1EA]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-[#94A3B8]">θ (°)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quickCosTheta}
                  onChange={(e) => setQuickCosTheta(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-950/85 border border-white/12 font-mono text-sm text-[#F4F1EA]"
                />
              </label>
            </div>
            <div className="rounded-lg bg-slate-950/80 border border-white/8 p-3 space-y-1.5 font-mono text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Jumlah |A + B|</span>
                <span className="text-emerald-300 font-bold">
                  {formatDec(quickCosineBoth.sumMag)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Selisih |A − B|</span>
                <span className="text-pink-300 font-bold">
                  {formatDec(quickCosineBoth.subMag)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-white/8 text-[11px]">
                <span className="text-[#94A3B8]">Jarak Tempuh (A + B)</span>
                <span className="text-[#CBD5E1] flex items-center gap-1">
                  {formatDec(quickCosineBoth.distanceTotal)}
                  <ArrowRight className="w-3 h-3 text-slate-500" />
                  <span className="text-sky-300">
                    Perpindahan {formatDec(quickCosineBoth.sumMag)}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Chapter 3 Auto-Graded 3-Level × 10-Question Mini-Quiz */}
      <PhysicsMiniQuiz
        chapter="vektor"
        chapterTitle="Vektor & Trigonometri Sudut Istimewa"
      />
    </div>
  );
};
