import React, { useMemo, useRef, useState } from 'react';
import { Move, RotateCcw, Triangle } from 'lucide-react';

export interface Point2 {
  x: number;
  y: number;
}

export type VertexKey = 'A' | 'B' | 'C';

export interface TriangleGeometryResult {
  sideBC: number; // opposite A (a)
  sideAC: number; // opposite B (b)
  sideAB: number; // opposite C (c)
  angleA: number;
  angleB: number;
  angleC: number;
  rightAngleVertex: VertexKey | null;
  classification: string;
  // Right-triangle trigonometry relative to active reference acute angle
  refVertex: VertexKey;
  refAngleDeg: number;
  oppositeLen: number;
  adjacentLen: number;
  hypotenuseLen: number;
  sinVal: number;
  cosVal: number;
  tanVal: number | null;
}

const SVG_W = 540;
const SVG_H = 340;
const PAD_X = 48;
const PAD_Y = 44;

// Default: Segitiga Sama Kaki Siku-Siku (45°-45°-90°), right angle at C
export const TRIANGLE_PRESETS: Record<
  'isosceles45' | 'pythagorean345' | 'special3060',
  {
    label: string;
    subtitle: string;
    A: Point2;
    B: Point2;
    C: Point2;
  }
> = {
  isosceles45: {
    label: 'Segitiga Siku-Siku (45° Sama Kaki)',
    subtitle: '45°–45°–90° (Setengah Segitiga Sama Kaki)',
    A: { x: 150, y: 274 },
    B: { x: 370, y: 54 },
    C: { x: 370, y: 274 },
  },
  pythagorean345: {
    label: 'Segitiga Siku-Siku (3-4-5 · 37°/53°)',
    subtitle: 'Sisi 3–4–5 · Sudut Emas Fisika 37° & 53°',
    A: { x: 118, y: 274 },
    B: { x: 398, y: 64 },
    C: { x: 398, y: 274 },
  },
  special3060: {
    label: 'Segitiga Siku-Siku (30°/60°)',
    subtitle: '30°–60°–90° · Perbandingan 1 : √3 : 2',
    A: { x: 100, y: 274 },
    B: { x: 412, y: 94 },
    C: { x: 412, y: 274 },
  },
};

function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(p1: Point2, p2: Point2): number {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

function angleAt(vertex: Point2, p1: Point2, p2: Point2): number {
  const v1x = p1.x - vertex.x;
  const v1y = p1.y - vertex.y;
  const v2x = p2.x - vertex.x;
  const v2y = p2.y - vertex.y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 1e-6 || m2 < 1e-6) return 0;
  const cosA = clampVal((v1x * v2x + v1y * v2y) / (m1 * m2), -1, 1);
  return (Math.acos(cosA) * 180) / Math.PI;
}

export function computeTriangleGeometry(
  A: Point2,
  B: Point2,
  C: Point2,
  preferredRefVertex: VertexKey = 'A'
): TriangleGeometryResult {
  // Normalize units to readable ~1..10 cm scale (70 px = 1 unit so 3-4-5 displays exactly 3,00 / 4,00 / 5,00)
  const UNIT_PX = 70;
  const sideBC = dist(B, C) / UNIT_PX;
  const sideAC = dist(A, C) / UNIT_PX;
  const sideAB = dist(A, B) / UNIT_PX;

  const angleA = angleAt(A, B, C);
  const angleB = angleAt(B, A, C);
  const angleC = angleAt(C, A, B);

  let rightAngleVertex: VertexKey | null = null;
  if (Math.abs(angleC - 90) <= 1.2) rightAngleVertex = 'C';
  else if (Math.abs(angleB - 90) <= 1.2) rightAngleVertex = 'B';
  else if (Math.abs(angleA - 90) <= 1.2) rightAngleVertex = 'A';

  const maxAng = Math.max(angleA, angleB, angleC);
  const isIso =
    Math.abs(sideAB - sideBC) < 0.08 ||
    Math.abs(sideBC - sideAC) < 0.08 ||
    Math.abs(sideAC - sideAB) < 0.08;
  const isEqui =
    Math.abs(sideAB - sideBC) < 0.08 && Math.abs(sideBC - sideAC) < 0.08;

  let classification = 'Segitiga Sembarang Lancip';
  if (rightAngleVertex) {
    classification = isIso
      ? 'Segitiga Sama Kaki Siku-Siku (90°)'
      : 'Segitiga Siku-Siku (90°)';
  } else if (isEqui) {
    classification = 'Segitiga Sama Sisi (60°)';
  } else if (maxAng > 91.2) {
    classification = isIso ? 'Segitiga Sama Kaki Tumpul' : 'Segitiga Tumpul';
  } else if (isIso) {
    classification = 'Segitiga Sama Kaki Lancip';
  }

  // Pick a valid acute reference vertex (never the 90° corner itself)
  const rightV = rightAngleVertex;
  let refVertex: VertexKey = preferredRefVertex;
  if (rightV && refVertex === rightV) {
    refVertex = rightV === 'A' ? 'B' : 'A';
  }

  const anglesMap: Record<VertexKey, number> = { A: angleA, B: angleB, C: angleC };
  const refAngleDeg = anglesMap[refVertex];

  // If right triangle, identify exact Depan / Samping / Miring relative to refVertex
  let oppositeLen = sideBC;
  let adjacentLen = sideAC;
  let hypotenuseLen = sideAB;

  if (rightV === 'C') {
    hypotenuseLen = sideAB;
    if (refVertex === 'A') {
      oppositeLen = sideBC;
      adjacentLen = sideAC;
    } else {
      oppositeLen = sideAC;
      adjacentLen = sideBC;
    }
  } else if (rightV === 'B') {
    hypotenuseLen = sideAC;
    if (refVertex === 'A') {
      oppositeLen = sideBC;
      adjacentLen = sideAB;
    } else {
      oppositeLen = sideAB;
      adjacentLen = sideBC;
    }
  } else if (rightV === 'A') {
    hypotenuseLen = sideBC;
    if (refVertex === 'B') {
      oppositeLen = sideAC;
      adjacentLen = sideAB;
    } else {
      oppositeLen = sideAB;
      adjacentLen = sideAC;
    }
  }

  const rad = (refAngleDeg * Math.PI) / 180;
  const sinVal = rightV && hypotenuseLen > 1e-6 ? oppositeLen / hypotenuseLen : Math.sin(rad);
  const cosVal = rightV && hypotenuseLen > 1e-6 ? adjacentLen / hypotenuseLen : Math.cos(rad);
  const tanVal =
    rightV && adjacentLen > 1e-6
      ? oppositeLen / adjacentLen
      : Math.abs(Math.cos(rad)) < 1e-6
      ? null
      : Math.tan(rad);

  return {
    sideBC,
    sideAC,
    sideAB,
    angleA,
    angleB,
    angleC,
    rightAngleVertex,
    classification,
    refVertex,
    refAngleDeg,
    oppositeLen,
    adjacentLen,
    hypotenuseLen,
    sinVal,
    cosVal,
    tanVal,
  };
}

function fmtId(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0';
  return n.toFixed(digits).replace('.', ',');
}

function buildRightAngleSquare(vertex: Point2, p1: Point2, p2: Point2, size = 18): string {
  const u1x = p1.x - vertex.x;
  const u1y = p1.y - vertex.y;
  const l1 = Math.hypot(u1x, u1y) || 1;
  const u2x = p2.x - vertex.x;
  const u2y = p2.y - vertex.y;
  const l2 = Math.hypot(u2x, u2y) || 1;

  const q1x = vertex.x + (u1x / l1) * size;
  const q1y = vertex.y + (u1y / l1) * size;
  const q2x = vertex.x + (u2x / l2) * size;
  const q2y = vertex.y + (u2y / l2) * size;
  const cornerX = q1x + (u2x / l2) * size;
  const cornerY = q1y + (u2y / l2) * size;

  return `M ${q1x.toFixed(1)} ${q1y.toFixed(1)} L ${cornerX.toFixed(1)} ${cornerY.toFixed(1)} L ${q2x.toFixed(1)} ${q2y.toFixed(1)}`;
}

function buildAngleArc(vertex: Point2, p1: Point2, p2: Point2, radius = 30): string {
  const a1 = Math.atan2(p1.y - vertex.y, p1.x - vertex.x);
  const a2 = Math.atan2(p2.y - vertex.y, p2.x - vertex.x);
  let diff = a2 - a1;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;

  const sx = vertex.x + radius * Math.cos(a1);
  const sy = vertex.y + radius * Math.sin(a1);
  const ex = vertex.x + radius * Math.cos(a1 + diff);
  const ey = vertex.y + radius * Math.sin(a1 + diff);
  const sweepFlag = diff >= 0 ? 1 : 0;

  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${radius} ${radius} 0 0 ${sweepFlag} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

function midpointOffset(p1: Point2, p2: Point2, centroid: Point2, offsetPx: number): Point2 {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  // Candidate normal
  let nx = -dy / len;
  let ny = dx / len;
  // Push outward away from triangle centroid so label never overlaps interior
  const toCenterX = centroid.x - mx;
  const toCenterY = centroid.y - my;
  if (nx * toCenterX + ny * toCenterY > 0) {
    nx = -nx;
    ny = -ny;
  }
  return {
    x: clampVal(mx + nx * offsetPx, 58, SVG_W - 58),
    y: clampVal(my + ny * offsetPx, 24, SVG_H - 16),
  };
}

export const TriangleTrigVisualizer: React.FC = () => {
  const [verts, setVerts] = useState<{ A: Point2; B: Point2; C: Point2 }>({
    A: TRIANGLE_PRESETS.isosceles45.A,
    B: TRIANGLE_PRESETS.isosceles45.B,
    C: TRIANGLE_PRESETS.isosceles45.C,
  });
  const [activePreset, setActivePreset] = useState<string>('isosceles45');
  const [preferredRef, setPreferredRef] = useState<VertexKey>('A');
  const [draggingKey, setDraggingKey] = useState<VertexKey | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const geom = useMemo(
    () => computeTriangleGeometry(verts.A, verts.B, verts.C, preferredRef),
    [verts, preferredRef]
  );

  const centroid = useMemo(
    () => ({
      x: (verts.A.x + verts.B.x + verts.C.x) / 3,
      y: (verts.A.y + verts.B.y + verts.C.y) / 3,
    }),
    [verts]
  );

  const applyPreset = (key: keyof typeof TRIANGLE_PRESETS) => {
    const p = TRIANGLE_PRESETS[key];
    setVerts({ A: { ...p.A }, B: { ...p.B }, C: { ...p.C } });
    setActivePreset(key);
    setPreferredRef('A');
  };

  const clientToSvgPoint = (clientX: number, clientY: number): Point2 | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    const sx = ((clientX - rect.left) / rect.width) * SVG_W;
    const sy = ((clientY - rect.top) / rect.height) * SVG_H;
    return {
      x: clampVal(Math.round(sx), PAD_X, SVG_W - PAD_X),
      y: clampVal(Math.round(sy), PAD_Y, SVG_H - PAD_Y),
    };
  };

  const handleVertexPointerDown = (key: VertexKey) => (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingKey(key);
    setActivePreset('custom');
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingKey) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) return;

    setVerts((prev) => {
      const next = { ...prev, [draggingKey]: pt };
      // Guard against degenerate near-collinear or overlapping vertices
      const area2 = Math.abs(
        (next.B.x - next.A.x) * (next.C.y - next.A.y) -
          (next.C.x - next.A.x) * (next.B.y - next.A.y)
      );
      if (area2 < 900) return prev;
      return next;
    });
  };

  const handleSvgPointerUp = () => {
    setDraggingKey(null);
  };

  // Determine side roles for labeling
  const sideLabelAB = useMemo(() => {
    const base = `c = ${fmtId(geom.sideAB)}`;
    if (!geom.rightAngleVertex) return base;
    if (geom.rightAngleVertex === 'C') return `Miring (${fmtId(geom.sideAB)})`;
    if (geom.refVertex === 'C') return `Depan (${fmtId(geom.sideAB)})`;
    return `Samping (${fmtId(geom.sideAB)})`;
  }, [geom]);

  const sideLabelBC = useMemo(() => {
    const base = `a = ${fmtId(geom.sideBC)}`;
    if (!geom.rightAngleVertex) return base;
    if (geom.rightAngleVertex === 'A') return `Miring (${fmtId(geom.sideBC)})`;
    if (geom.refVertex === 'A') return `Depan (${fmtId(geom.sideBC)})`;
    return `Samping (${fmtId(geom.sideBC)})`;
  }, [geom]);

  const sideLabelAC = useMemo(() => {
    const base = `b = ${fmtId(geom.sideAC)}`;
    if (!geom.rightAngleVertex) return base;
    if (geom.rightAngleVertex === 'B') return `Miring (${fmtId(geom.sideAC)})`;
    if (geom.refVertex === 'B') return `Depan (${fmtId(geom.sideAC)})`;
    return `Samping (${fmtId(geom.sideAC)})`;
  }, [geom]);

  const posAB = midpointOffset(verts.A, verts.B, centroid, 22);
  const posBC = midpointOffset(verts.B, verts.C, centroid, 26);
  const posAC = midpointOffset(verts.A, verts.C, centroid, 22);

  // Vertex label offset away from centroid
  const vertexLabelPos = (v: Point2) => {
    const dx = v.x - centroid.x;
    const dy = v.y - centroid.y;
    const len = Math.hypot(dx, dy) || 1;
    return {
      x: clampVal(v.x + (dx / len) * 22, 18, SVG_W - 18),
      y: clampVal(v.y + (dy / len) * 22 + 4, 20, SVG_H - 12),
    };
  };

  const lblA = vertexLabelPos(verts.A);
  const lblB = vertexLabelPos(verts.B);
  const lblC = vertexLabelPos(verts.C);

  const rightSquarePath = useMemo(() => {
    if (geom.rightAngleVertex === 'C') return buildRightAngleSquare(verts.C, verts.A, verts.B);
    if (geom.rightAngleVertex === 'B') return buildRightAngleSquare(verts.B, verts.A, verts.C);
    if (geom.rightAngleVertex === 'A') return buildRightAngleSquare(verts.A, verts.B, verts.C);
    return null;
  }, [geom.rightAngleVertex, verts]);

  const refArcPath = useMemo(() => {
    if (geom.refVertex === 'A') return buildAngleArc(verts.A, verts.B, verts.C, 32);
    if (geom.refVertex === 'B') return buildAngleArc(verts.B, verts.A, verts.C, 32);
    return buildAngleArc(verts.C, verts.A, verts.B, 32);
  }, [geom.refVertex, verts]);

  const acuteChoices: VertexKey[] = (['A', 'B', 'C'] as VertexKey[]).filter(
    (k) => k !== geom.rightAngleVertex
  );

  return (
    <div className="rounded-xl bg-slate-900/65 border border-white/12 p-4 space-y-4">
      {/* Header + 3 Quick-Access Right-Triangle Preset Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#F4F1EA]">
          <Triangle className="w-4 h-4 text-sky-300 shrink-0" />
          <span>Visualizer Segitiga Interaktif (Seret Titik A, B, C)</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              'isosceles45',
              'pythagorean345',
              'special3060',
            ] as Array<keyof typeof TRIANGLE_PRESETS>
          ).map((key) => {
            const p = TRIANGLE_PRESETS[key];
            const isAct = activePreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isAct
                    ? 'bg-sky-500/20 border-sky-400/75 text-sky-200'
                    : 'bg-slate-950/80 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: SVG Canvas + Live Angles & DeMi/SaMi/DeSa Readout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 flex flex-col gap-2">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
            className="w-full h-auto rounded-xl bg-[#060A13] border border-white/12 touch-none select-none"
            role="img"
            aria-label="Diagram segitiga trigonometri interaktif dengan titik A, B, C yang dapat digeser"
          >
            {/* Subtle Coordinate Grid */}
            {Array.from({ length: 13 }, (_, i) => (
              <line
                key={`gx-${i}`}
                x1={40 + i * 38}
                y1={16}
                x2={40 + i * 38}
                y2={SVG_H - 16}
                stroke="#1E293B"
                strokeWidth="0.8"
                strokeOpacity="0.65"
              />
            ))}
            {Array.from({ length: 8 }, (_, i) => (
              <line
                key={`gy-${i}`}
                x1={16}
                y1={28 + i * 42}
                x2={SVG_W - 16}
                y2={28 + i * 42}
                stroke="#1E293B"
                strokeWidth="0.8"
                strokeOpacity="0.65"
              />
            ))}

            {/* Triangle Translucent Fill */}
            <polygon
              points={`${verts.A.x},${verts.A.y} ${verts.B.x},${verts.B.y} ${verts.C.x},${verts.C.y}`}
              fill="#38BDF8"
              fillOpacity="0.1"
              stroke="#38BDF8"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Right-Angle Square Marker (∟) whenever a 90° corner is active */}
            {rightSquarePath && (
              <path
                d={rightSquarePath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.2"
              />
            )}

            {/* Reference Angle Arc θ */}
            <path
              d={refArcPath}
              fill="none"
              stroke="#34D399"
              strokeWidth="2.2"
              strokeDasharray="4 2"
            />

            {/* Side Labels (positioned cleanly outward from centroid) */}
            <g fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="11.5" fontWeight="700">
              <text x={posAB.x} y={posAB.y} textAnchor="middle" fill="#7DD3FC">
                {sideLabelAB}
              </text>
              <text x={posBC.x} y={posBC.y} textAnchor="middle" fill="#FBBF24">
                {sideLabelBC}
              </text>
              <text x={posAC.x} y={posAC.y} textAnchor="middle" fill="#6EE7B7">
                {sideLabelAC}
              </text>
            </g>

            {/* Draggable Vertex Handles A, B, C */}
            {(
              [
                { key: 'A' as VertexKey, pt: verts.A, lbl: lblA, color: '#34D399' },
                { key: 'B' as VertexKey, pt: verts.B, lbl: lblB, color: '#38BDF8' },
                { key: 'C' as VertexKey, pt: verts.C, lbl: lblC, color: '#F59E0B' },
              ]
            ).map(({ key, pt, lbl, color }) => {
              const isDragging = draggingKey === key;
              const isRight = geom.rightAngleVertex === key;
              const isRef = geom.refVertex === key;
              return (
                <g
                  key={key}
                  onPointerDown={handleVertexPointerDown(key)}
                  className="cursor-grab active:cursor-grabbing"
                >
                  {/* Large invisible touch target >= 40px */}
                  <circle cx={pt.x} cy={pt.y} r="20" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isDragging ? 9 : 7}
                    fill={color}
                    stroke="#060A13"
                    strokeWidth="2.2"
                  />
                  <text
                    x={lbl.x}
                    y={lbl.y}
                    textAnchor="middle"
                    fill="#F4F1EA"
                    fontSize="14"
                    fontWeight="800"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {key}
                    {isRight ? ' (∟)' : isRef ? ' (θ)' : ''}
                  </text>
                </g>
              );
            })}

            {/* Bottom Caption inside SVG */}
            <text
              x="16"
              y={SVG_H - 12}
              fill="#94A3B8"
              fontSize="10.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {geom.classification}
            </text>
            <text
              x={SVG_W - 16}
              y={SVG_H - 12}
              textAnchor="end"
              fill="#6EE7B7"
              fontSize="10.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              ∠A + ∠B + ∠C = 180,0°
            </text>
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
            <span className="flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              Seret titik A, B, atau C bebas untuk membentuk segitiga lancip, tumpul, atau siku-siku.
            </span>
            <button
              type="button"
              onClick={() => applyPreset('isosceles45')}
              className="text-sky-300 hover:text-sky-200 font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset 45°</span>
            </button>
          </div>
        </div>

        {/* Right Telemetry Panel: All 3 Interior Angles + Live Right-Triangle Ratios */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-3">
          {/* All 3 Interior Angles Readout */}
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F4F1EA]">Ketiga Sudut Interior</span>
              <span className="font-mono text-[11px] text-sky-300">{geom.classification}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center">
              {(
                [
                  { k: 'A' as VertexKey, ang: geom.angleA, side: geom.sideBC, sideName: 'a (BC)' },
                  { k: 'B' as VertexKey, ang: geom.angleB, side: geom.sideAC, sideName: 'b (AC)' },
                  { k: 'C' as VertexKey, ang: geom.angleC, side: geom.sideAB, sideName: 'c (AB)' },
                ]
              ).map((item) => {
                const isRight = geom.rightAngleVertex === item.k;
                const isRef = geom.refVertex === item.k;
                return (
                  <div
                    key={item.k}
                    className={`rounded-lg p-2 border ${
                      isRight
                        ? 'bg-amber-500/15 border-amber-400/50'
                        : isRef
                        ? 'bg-emerald-500/15 border-emerald-400/50'
                        : 'bg-slate-900/70 border-white/8'
                    }`}
                  >
                    <div className="text-[10px] text-[#94A3B8]">
                      ∠{item.k} {isRight ? '∟' : isRef ? '(θ)' : ''}
                    </div>
                    <div className="text-sm font-bold text-[#F4F1EA]">
                      {fmtId(item.ang, 1)}°
                    </div>
                    <div className="text-[10px] text-[#94A3B8] mt-0.5">
                      {item.sideName}={fmtId(item.side, 2)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live DeMi / SaMi / DeSa Readout */}
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-3 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#F4F1EA]">
                {geom.rightAngleVertex
                  ? `Rasio Siku-Siku pada Sudut θ = ∠${geom.refVertex} (${fmtId(geom.refAngleDeg, 1)}°)`
                  : `Nilai Trigonometri Sudut θ = ∠${geom.refVertex} (${fmtId(geom.refAngleDeg, 1)}°)`}
              </div>

              <div className="inline-flex rounded-lg bg-slate-900 border border-white/10 p-0.5 text-[10px] font-mono">
                {acuteChoices.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPreferredRef(k)}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      geom.refVertex === k
                        ? 'bg-emerald-500/25 text-emerald-200 font-bold'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    θ = ∠{k}
                  </button>
                ))}
              </div>
            </div>

            {geom.rightAngleVertex ? (
              <div className="space-y-2 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-slate-900/80 border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[#CBD5E1]">
                    sin {fmtId(geom.refAngleDeg, 1)}° = Depan / Miring
                  </span>
                  <span className="text-sky-300 font-bold">
                    {fmtId(geom.oppositeLen)} / {fmtId(geom.hypotenuseLen)} = {fmtId(geom.sinVal, 3)}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-900/80 border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[#CBD5E1]">
                    cos {fmtId(geom.refAngleDeg, 1)}° = Samping / Miring
                  </span>
                  <span className="text-amber-300 font-bold">
                    {fmtId(geom.adjacentLen)} / {fmtId(geom.hypotenuseLen)} = {fmtId(geom.cosVal, 3)}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-900/80 border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[#CBD5E1]">
                    tan {fmtId(geom.refAngleDeg, 1)}° = Depan / Samping
                  </span>
                  <span className="text-emerald-300 font-bold">
                    {fmtId(geom.oppositeLen)} / {fmtId(geom.adjacentLen)} ={' '}
                    {geom.tanVal === null ? '∞' : fmtId(geom.tanVal, 3)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                <p className="text-[#94A3B8] leading-relaxed">
                  Segitiga saat ini bukan siku-siku (tidak ada sudut 90°). Nilai trigonometri sudut{' '}
                  <span className="font-mono text-emerald-300">∠{geom.refVertex}</span> tetap dihitung
                  langsung, atau klik salah satu preset siku-siku di atas untuk melihat rasio{' '}
                  <strong>DeMi / SaMi / DeSa</strong>.
                </p>
                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center">
                  <div className="rounded-lg bg-slate-900/80 border border-white/8 p-2">
                    <div className="text-[10px] text-[#94A3B8]">sin θ</div>
                    <div className="font-bold text-sky-300">{fmtId(geom.sinVal, 3)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-900/80 border border-white/8 p-2">
                    <div className="text-[10px] text-[#94A3B8]">cos θ</div>
                    <div className="font-bold text-amber-300">{fmtId(geom.cosVal, 3)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-900/80 border border-white/8 p-2">
                    <div className="text-[10px] text-[#94A3B8]">tan θ</div>
                    <div className="font-bold text-emerald-300">
                      {geom.tanVal === null ? '∞' : fmtId(geom.tanVal, 3)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
