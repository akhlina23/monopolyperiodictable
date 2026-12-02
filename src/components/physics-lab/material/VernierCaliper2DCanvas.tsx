import React, { useMemo, useRef, useState } from 'react';
import {
  VernierDetailedReading,
  VernierMode,
  VernierTestObject,
  VernierUnit,
  formatIdNumber,
  snapToPrecision,
} from './vernierCaliperData';

interface VernierCaliper2DCanvasProps {
  reading: VernierDetailedReading;
  unit: VernierUnit;
  mode: VernierMode;
  showCoincidence: boolean;
  showZoom: boolean;
  isLocked: boolean;
  activeObject: VernierTestObject | null;
  highlightedPartId: number | null;
  onDragChangeMm: (nextTrueMm: number) => void;
  onToggleLock: () => void;
  onSelectPart?: (partId: number) => void;
}

export const VernierCaliper2DCanvas: React.FC<VernierCaliper2DCanvasProps> = ({
  reading,
  unit,
  mode,
  showCoincidence,
  showZoom,
  isLocked,
  activeObject,
  highlightedPartId,
  onDragChangeMm,
  onToggleLock,
  onSelectPart,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ startX: number; startTrueMm: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [screwHovered, setScrewHovered] = useState(false);

  // Full brushed-steel 2D geometry: 112 mm spans 650 px -> 5.8 px per mm
  const pxPerMm = 5.8;
  const zeroMainX = 96; // Exact 0 mm coordinate on Main Scale
  const beamY = 122;
  const beamH = 44;
  const beamEndX = 780;

  // Jaw physical separation corresponds to trueValueMm; scale zero sits at observedMm
  const jawGapPx = reading.trueValueMm * pxPerMm;
  const vernierZeroX = zeroMainX + reading.observedMm * pxPerMm;
  const slidingCarriageZeroX = zeroMainX + jawGapPx;

  // Vernier plate width adapts to active precision (9 mm / 19 mm / 49 mm)
  const vernierScaleWidthPx = Math.max(82, reading.vernierSpanMm * pxPerMm + 22);
  const sliderRightX = slidingCarriageZeroX + vernierScaleWidthPx + 18;
  const depthRodTipX = Math.min(846, beamEndX + 12 + jawGapPx * 0.28);

  // Coincidence x coordinate on main/vernier scale
  const alignedVernierX =
    vernierZeroX + reading.vsrIndex * reading.vernierStepMm * pxPerMm;

  const handlePointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (isLocked) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startTrueMm: reading.trueValueMm };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!dragRef.current || isLocked || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = 860 / Math.max(1, rect.width);
    const deltaPx = (e.clientX - dragRef.current.startX) * scaleX;
    const nextRaw = dragRef.current.startTrueMm + deltaPx / pxPerMm;
    const snapped = snapToPrecision(nextRaw, reading.precisionMm);
    onDragChangeMm(snapped);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const mainTicks = useMemo(() => Array.from({ length: 115 }, (_, m) => m), []);
  const vernierTicks = useMemo(
    () => Array.from({ length: reading.divisions + 1 }, (_, i) => i),
    [reading.divisions]
  );

  // Integrated High-Precision Zoom Loupe (adapts zoom density for 10, 20, or 50 divisions)
  const zoomPxPerMm = reading.precisionMm === 0.02 ? 12.5 : reading.precisionMm === 0.05 ? 24 : 38;
  const zoomZeroX = 112;
  const zoomMmToX = (mm: number) => zoomZeroX + (mm - reading.observedMm) * zoomPxPerMm;
  const zoomMinMm = Math.max(0, Math.floor(reading.observedMm - (reading.precisionMm === 0.02 ? 6 : 3)));
  const zoomMaxMm = Math.min(
    118,
    Math.ceil(reading.observedMm + reading.vernierSpanMm + (reading.precisionMm === 0.02 ? 6 : 4))
  );
  const zoomMainTicks: number[] = [];
  for (let m = zoomMinMm; m <= zoomMaxMm; m++) zoomMainTicks.push(m);
  const zoomAlignedX = zoomZeroX + reading.vsrIndex * reading.vernierStepMm * zoomPxPerMm;

  const isExplore = mode === 'explore';
  const partHighlight = (id: number) => highlightedPartId === id;

  // Render active measured object in its physically accurate jaw zone
  const renderMeasuredObject2D = () => {
    if (!activeObject || jawGapPx < 8) return null;
    const { zone, id, colorHex, accentHex, nameId } = activeObject;

    if (zone === 'outside') {
      const objX = zeroMainX;
      const objW = jawGapPx;
      const centerY = 236;

      if (id === 'ball') {
        const r = Math.min(objW / 2, 46);
        return (
          <g>
            <defs>
              <radialGradient id="objBallGrad" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="45%" stopColor={colorHex} />
                <stop offset="100%" stopColor={accentHex} />
              </radialGradient>
            </defs>
            <circle
              cx={objX + objW / 2}
              cy={centerY}
              r={r}
              fill="url(#objBallGrad)"
              stroke="#F8FAFC"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
          </g>
        );
      }

      if (id === 'hex-nut') {
        const h = Math.min(62, Math.max(30, objW * 0.85));
        const top = centerY - h / 2;
        const bot = centerY + h / 2;
        return (
          <g>
            <rect
              x={objX}
              y={top}
              width={objW}
              height={h}
              rx="3"
              fill={colorHex}
              fillOpacity="0.88"
              stroke={accentHex}
              strokeWidth="1.5"
            />
            <line x1={objX} y1={centerY - h * 0.22} x2={objX + objW} y2={centerY - h * 0.22} stroke="#F8FAFC" strokeOpacity="0.4" />
            <line x1={objX} y1={centerY + h * 0.22} x2={objX + objW} y2={centerY + h * 0.22} stroke="#0F172A" strokeOpacity="0.4" />
            <circle cx={objX + objW / 2} cy={centerY} r={Math.min(12, objW * 0.24)} fill="#090E18" stroke={accentHex} strokeWidth="1.4" />
          </g>
        );
      }

      if (id === 'drill') {
        const h = 84;
        const top = centerY - h / 2;
        return (
          <g>
            <rect
              x={objX}
              y={top}
              width={objW}
              height={h}
              rx="2"
              fill={colorHex}
              stroke={accentHex}
              strokeWidth="1.3"
            />
            {Array.from({ length: 5 }, (_, k) => (
              <line
                key={k}
                x1={objX + 1}
                y1={top + 12 + k * 14}
                x2={objX + objW - 1}
                y2={top + 22 + k * 14}
                stroke="#1E293B"
                strokeWidth="2.2"
                strokeOpacity="0.6"
              />
            ))}
          </g>
        );
      }

      const h =
        id === 'plate' ? 84 : id === 'cube' ? Math.min(82, objW) : id === 'cylinder-v' ? 76 : 44;
      const top = centerY - h / 2;
      return (
        <g>
          <rect
            x={objX}
            y={top}
            width={objW}
            height={h}
            rx={id.startsWith('cylinder') ? '6' : '3'}
            fill={colorHex}
            fillOpacity="0.85"
            stroke={accentHex}
            strokeWidth="1.6"
          />
          <rect
            x={objX + 2}
            y={top + 3}
            width={Math.max(2, objW - 4)}
            height={Math.max(4, h * 0.22)}
            rx="2"
            fill="#FFFFFF"
            fillOpacity="0.24"
          />
          {objW > 46 && (
            <text
              x={objX + objW / 2}
              y={centerY + 4}
              textAnchor="middle"
              fill="#090E18"
              fontSize="10"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {nameId}
            </text>
          )}
        </g>
      );
    }

    if (zone === 'inside') {
      // Ring measured by upper inside knife-edge jaws
      const cx = zeroMainX + jawGapPx / 2;
      const innerR = Math.max(8, jawGapPx / 2);
      const outerR = innerR + 12;
      const cy = 66;
      return (
        <g>
          <circle
            cx={cx}
            cy={cy}
            r={outerR}
            fill="none"
            stroke={colorHex}
            strokeWidth="12"
            strokeOpacity="0.85"
          />
          <circle
            cx={cx}
            cy={cy}
            r={innerR}
            fill="none"
            stroke={accentHex}
            strokeWidth="1.5"
          />
        </g>
      );
    }

    // Depth zone: Blind hole / Counterbore / Slot at right tail around depth rod
    const blockStartX = beamEndX;
    const depthW = Math.max(16, depthRodTipX - blockStartX);
    return (
      <g>
        <path
          d={`M ${blockStartX} ${beamY + 4} L ${blockStartX + depthW + 16} ${beamY + 4} L ${blockStartX + depthW + 16} ${beamY + 40} L ${blockStartX} ${beamY + 40} L ${blockStartX} ${beamY + 30} L ${blockStartX + depthW} ${beamY + 30} L ${blockStartX + depthW} ${beamY + 14} L ${blockStartX} ${beamY + 14} Z`}
          fill={colorHex}
          fillOpacity="0.72"
          stroke={accentHex}
          strokeWidth="1.5"
        />
      </g>
    );
  };

  return (
    <div className="space-y-3">
      {/* Main Brushed-Steel 2D Caliper Viewport */}
      <svg
        ref={svgRef}
        viewBox="0 0 860 338"
        className="w-full h-auto rounded-xl bg-[#0A0E17] border border-white/12 select-none touch-none"
        role="img"
        aria-label={`Simulasi 2D Jangka Sorong terbaca ${formatIdNumber(
          unit === 'mm' ? reading.correctedMm : reading.correctedMm / 10,
          unit === 'mm' ? (reading.precisionMm === 0.1 ? 1 : 2) : reading.precisionMm === 0.1 ? 2 : 3
        )} ${unit}`}
      >
        <defs>
          {/* Authentic Brushed Stainless-Steel Metallic Gradients */}
          <linearGradient id="vcSteelBeam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F1F5F9" />
            <stop offset="18%" stopColor="#DCE3EC" />
            <stop offset="55%" stopColor="#B4C0CF" />
            <stop offset="88%" stopColor="#8C99AB" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id="vcSteelJaw" x1="0" y1="0" x2="1" y2="0.25">
            <stop offset="0%" stopColor="#CBD5E1" />
            <stop offset="40%" stopColor="#E2E8F0" />
            <stop offset="75%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id="vcSteelCarriage" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="22%" stopColor="#CBD5E1" />
            <stop offset="68%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id="vcBevelFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <pattern id="vcBrushedGrain" width="120" height="4" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0.8" x2="120" y2="0.8" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="0.85" />
            <line x1="0" y1="2.2" x2="120" y2="2.2" stroke="#0F172A" strokeOpacity="0.14" strokeWidth="0.75" />
            <line x1="0" y1="3.4" x2="120" y2="3.4" stroke="#E2E8F0" strokeOpacity="0.1" strokeWidth="0.6" />
          </pattern>
          <pattern id="vcKnurlPattern" width="4" height="4" patternUnits="userSpaceOnUse">
            <path d="M 0 4 L 4 0 M -1 1 L 1 -1 M 3 5 L 5 3" stroke="#334155" strokeWidth="0.9" />
          </pattern>
          <filter id="vcDropShadow" x="-8%" y="-12%" width="118%" height="130%">
            <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#000000" floodOpacity="0.65" />
          </filter>
        </defs>

        {/* Subtle Dark Workshop Backdrop Texture */}
        <rect x="0" y="0" width="860" height="338" fill="#0B101B" />
        {Array.from({ length: 18 }, (_, i) => (
          <line
            key={`gx-${i}`}
            x1={24 + i * 48}
            y1="10"
            x2={24 + i * 48}
            y2="328"
            stroke="#1E293B"
            strokeWidth="0.6"
            strokeOpacity="0.35"
          />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <line
            key={`gy-${i}`}
            x1="10"
            y1={28 + i * 48}
            x2="850"
            y2={28 + i * 48}
            stroke="#1E293B"
            strokeWidth="0.6"
            strokeOpacity="0.35"
          />
        ))}

        {/* Active Measured Object (rendered behind jaws where appropriate) */}
        {renderMeasuredObject2D()}

        {/* 1. EXTENDING DEPTH ROD (Part #10) */}
        <g
          onClick={() => isExplore && onSelectPart?.(10)}
          className={isExplore ? 'cursor-pointer' : undefined}
        >
          <rect
            x={beamEndX - 4}
            y={beamY + 17}
            width={Math.max(12, depthRodTipX - (beamEndX - 4))}
            height="10"
            rx="1"
            fill="url(#vcSteelBeam)"
            stroke={partHighlight(10) ? '#38BDF8' : '#475569'}
            strokeWidth={partHighlight(10) ? 2.4 : 1}
          />
        </g>

        {/* 2. FIXED ASSEMBLY: INSIDE JAW, OUTSIDE JAW, MAIN SCALE BEAM */}
        <g filter="url(#vcDropShadow)">
          {/* Fixed Inside Jaw (Top — Part #4) */}
          <path
            d={`M 70 ${beamY} L 70 42 L 77 42 Q 86 64 96 104 L 96 ${beamY} Z`}
            fill="url(#vcSteelJaw)"
            stroke={partHighlight(4) || partHighlight(1) ? '#38BDF8' : '#334155'}
            strokeWidth={partHighlight(4) || partHighlight(1) ? 2.4 : 1.1}
            onClick={() => isExplore && onSelectPart?.(4)}
            className={isExplore ? 'cursor-pointer' : undefined}
          />
          <path
            d={`M 70 ${beamY} L 70 42 L 77 42 Q 86 64 96 104 L 96 ${beamY} Z`}
            fill="url(#vcBrushedGrain)"
            pointerEvents="none"
          />

          {/* Fixed Outside Jaw (Bottom — Part #1 & #3) */}
          <path
            d={`M 36 ${beamY + beamH} L 36 186 Q 36 206 52 246 L 80 316 L 96 316 L 96 296 L 92 288 L 96 ${beamY + beamH} Z`}
            fill="url(#vcSteelJaw)"
            stroke={partHighlight(1) || partHighlight(3) ? '#38BDF8' : '#334155'}
            strokeWidth={partHighlight(1) || partHighlight(3) ? 2.4 : 1.1}
            onClick={() => isExplore && onSelectPart?.(3)}
            className={isExplore ? 'cursor-pointer' : undefined}
          />
          <path
            d={`M 36 ${beamY + beamH} L 36 186 Q 36 206 52 246 L 80 316 L 96 316 L 96 296 L 92 288 L 96 ${beamY + beamH} Z`}
            fill="url(#vcBrushedGrain)"
            pointerEvents="none"
          />

          {/* Main Scale Beam (Part #5 & #6) */}
          <rect
            x="36"
            y={beamY}
            width={beamEndX - 36}
            height={beamH}
            rx="2.5"
            fill="url(#vcSteelBeam)"
            stroke={partHighlight(5) || partHighlight(6) ? '#38BDF8' : '#334155'}
            strokeWidth={partHighlight(5) || partHighlight(6) ? 2.4 : 1.1}
            onClick={() => isExplore && onSelectPart?.(5)}
            className={isExplore ? 'cursor-pointer' : undefined}
          />
          <rect
            x="36"
            y={beamY}
            width={beamEndX - 36}
            height={beamH}
            rx="2.5"
            fill="url(#vcBrushedGrain)"
            pointerEvents="none"
          />

          {/* Specular Top Edge Bevel */}
          <line
            x1="38"
            y1={beamY + 2}
            x2={beamEndX - 2}
            y2={beamY + 2}
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />

          {/* Engraved Main Scale Graduations (0..114 mm) */}
          {mainTicks.map((mm) => {
            const x = zeroMainX + mm * pxPerMm;
            if (x > beamEndX - 8) return null;
            const isCm = mm % 10 === 0;
            const isFive = mm % 5 === 0 && !isCm;
            const len = isCm ? 17 : isFive ? 12 : 8;
            const isSu = showCoincidence && mm === reading.msrMm;
            return (
              <g key={`ms2d-${mm}`}>
                <line
                  x1={x}
                  y1={beamY + beamH - 1}
                  x2={x}
                  y2={beamY + beamH - 1 - len}
                  stroke={isSu ? '#0284C7' : '#0F172A'}
                  strokeWidth={isSu ? 2.1 : isCm ? 1.3 : 0.85}
                />
                {isCm && mm <= 100 && (
                  <text
                    x={x}
                    y={beamY + 19}
                    textAnchor="middle"
                    fill={isSu ? '#0369A1' : '#0F172A'}
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {unit === 'mm' ? mm : mm / 10}
                  </text>
                )}
              </g>
            );
          })}

          {/* Unit Engraving on Far Right of Beam */}
          <text
            x={beamEndX - 16}
            y={beamY + 17}
            textAnchor="end"
            fill="#334155"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {unit}
          </text>
        </g>

        {/* 3. DRAGGABLE SLIDING CARRIAGE ASSEMBLY (Part #2, #3, #4, #8, #9, #11, #12) */}
        <g
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          filter="url(#vcDropShadow)"
          style={{ cursor: isLocked ? 'not-allowed' : dragging ? 'grabbing' : 'grab' }}
        >
          {/* Sliding Inside Jaw (Upper Knife Edge — Part #4) */}
          <path
            d={`M ${slidingCarriageZeroX} ${beamY} L ${slidingCarriageZeroX} 104 Q ${slidingCarriageZeroX + 10} 64 ${slidingCarriageZeroX + 20} 42 L ${slidingCarriageZeroX + 27} 42 L ${slidingCarriageZeroX + 27} 108 L ${slidingCarriageZeroX + 46} 108 L ${slidingCarriageZeroX + 46} ${beamY} Z`}
            fill="url(#vcSteelJaw)"
            stroke={partHighlight(4) ? '#38BDF8' : '#334155'}
            strokeWidth={partHighlight(4) ? 2.4 : 1.1}
            onClick={() => isExplore && onSelectPart?.(4)}
          />

          {/* Sliding Outside Jaw (Lower Tapered Jaw — Part #3) */}
          <path
            d={`M ${slidingCarriageZeroX} ${beamY + beamH + 22} L ${slidingCarriageZeroX + 4} 288 L ${slidingCarriageZeroX} 296 L ${slidingCarriageZeroX} 316 L ${slidingCarriageZeroX + 16} 316 L ${slidingCarriageZeroX + 44} 246 Q ${slidingCarriageZeroX + 54} 214 ${slidingCarriageZeroX + 54} ${beamY + beamH + 22} Z`}
            fill="url(#vcSteelJaw)"
            stroke={partHighlight(3) ? '#38BDF8' : '#334155'}
            strokeWidth={partHighlight(3) ? 2.4 : 1.1}
            onClick={() => isExplore && onSelectPart?.(3)}
          />

          {/* Upper Slider Guide Rail (Part #2) */}
          <rect
            x={slidingCarriageZeroX - 6}
            y={beamY - 14}
            width={sliderRightX - (slidingCarriageZeroX - 6)}
            height="17"
            rx="2"
            fill="url(#vcSteelCarriage)"
            stroke={partHighlight(2) ? '#38BDF8' : '#334155'}
            strokeWidth={partHighlight(2) ? 2.4 : 1.1}
            onClick={() => isExplore && onSelectPart?.(2)}
          />

          {/* Etched Least Count (NST) Plate on Upper Slider Rail (MechSimulator signature badge) */}
          <rect
            x={Math.min(beamEndX - 90, sliderRightX - 88)}
            y={beamY - 12}
            width="82"
            height="13"
            rx="2.5"
            fill="#1E293B"
            stroke="#F59E0B"
            strokeOpacity="0.65"
            strokeWidth="0.9"
          />
          <text
            x={Math.min(beamEndX - 49, sliderRightX - 47)}
            y={beamY - 2.5}
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="8.5"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            NST = {formatIdNumber(reading.precisionMm, reading.precisionMm === 0.1 ? 1 : 2)} mm
          </text>

          {/* Knurled Locking Screw on Top of Slider (Part #12 — direct click to lock/unlock!) */}
          <g
            onPointerDown={(e) => {
              // Prevent parent sliding carriage from capturing pointer or starting drag
              e.stopPropagation();
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              if (isExplore) {
                onSelectPart?.(12);
              } else {
                onToggleLock();
              }
            }}
            onMouseEnter={() => setScrewHovered(true)}
            onMouseLeave={() => setScrewHovered(false)}
            className="outline-none focus:outline-none focus-visible:outline-none"
            style={{ cursor: 'pointer', outline: 'none' }}
            role="button"
            aria-label={isLocked ? 'Buka kunci sekrup pengunci' : 'Kunci rahang dengan sekrup pengunci'}
          >
            <title>
              {isLocked
                ? 'Klik sekrup pengunci untuk membuka kunci rahang'
                : 'Klik sekrup pengunci untuk mengunci posisi rahang'}
            </title>
            {/* Generous invisible click target around the screw */}
            <rect
              x={slidingCarriageZeroX + 20}
              y={beamY - 48}
              width="48"
              height="38"
              fill="transparent"
            />
            {/* Screw Stem */}
            <rect
              x={slidingCarriageZeroX + 40}
              y={isLocked ? beamY - 22 : beamY - 26}
              width="8"
              height={isLocked ? 8 : 12}
              fill="#94A3B8"
              stroke="#334155"
              strokeWidth="1"
            />
            {/* Knurled Screw Head */}
            <rect
              x={slidingCarriageZeroX + 28}
              y={isLocked ? beamY - 37 : beamY - 41}
              width="32"
              height="16"
              rx="2.5"
              fill="url(#vcSteelCarriage)"
              stroke={
                isLocked || partHighlight(12)
                  ? '#FBBF24'
                  : screwHovered
                  ? '#38BDF8'
                  : '#334155'
              }
              strokeWidth={isLocked || partHighlight(12) || screwHovered ? 2.2 : 1.1}
            />
            <rect
              x={slidingCarriageZeroX + 30}
              y={isLocked ? beamY - 35 : beamY - 39}
              width="28"
              height="12"
              fill="url(#vcKnurlPattern)"
              opacity="0.7"
            />
            {/* Interactive callout above locking screw */}
            {(isLocked || (screwHovered && !isExplore)) && (
              <g>
                <rect
                  x={slidingCarriageZeroX - 18}
                  y={beamY - 64}
                  width="124"
                  height="20"
                  rx="5"
                  fill="#0F172A"
                  stroke={isLocked ? '#F59E0B' : '#38BDF8'}
                  strokeWidth="1.2"
                />
                <text
                  x={slidingCarriageZeroX + 44}
                  y={beamY - 50.5}
                  textAnchor="middle"
                  fill={isLocked ? '#FDE68A' : '#BAE6FD'}
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {isLocked ? 'Klik untuk buka' : 'Klik untuk kunci'}
                </text>
              </g>
            )}
          </g>

          {/* Lower Vernier Beveled Scale Window (Part #8 & #9) */}
          <rect
            x={slidingCarriageZeroX - 6}
            y={beamY + beamH - 1}
            width={sliderRightX - (slidingCarriageZeroX - 6)}
            height="34"
            rx="2.5"
            fill="url(#vcBevelFace)"
            stroke={partHighlight(8) || partHighlight(9) ? '#38BDF8' : '#334155'}
            strokeWidth={partHighlight(8) || partHighlight(9) ? 2.4 : 1.1}
            onClick={() => isExplore && onSelectPart?.(8)}
          />
          <rect
            x={slidingCarriageZeroX - 6}
            y={beamY + beamH + 22}
            width={sliderRightX - (slidingCarriageZeroX - 6)}
            height="11"
            fill="url(#vcSteelCarriage)"
            opacity="0.6"
          />

          {/* Engraved Vernier Ticks (Dynamic 10, 20, or 50 divisions!) */}
          {vernierTicks.map((idx) => {
            const tx = vernierZeroX + idx * reading.vernierStepMm * pxPerMm;
            const isZero = idx === 0;
            const isAligned = showCoincidence && idx === reading.vsrIndex;
            const isMajor =
              reading.divisions === 50
                ? idx % 5 === 0
                : reading.divisions === 20
                ? idx % 2 === 0
                : true;
            const tickLen = isZero || idx === reading.divisions ? 13 : isMajor ? 11 : 7;
            const majorDigit =
              reading.divisions === 50
                ? idx / 5
                : reading.divisions === 20
                ? idx / 2
                : idx;

            return (
              <g key={`vt2d-${idx}`}>
                <line
                  x1={tx}
                  y1={beamY + beamH}
                  x2={tx}
                  y2={beamY + beamH + tickLen}
                  stroke={isAligned ? '#D97706' : isZero ? '#0284C7' : '#0F172A'}
                  strokeWidth={isAligned ? 2.2 : isMajor ? 1.1 : 0.7}
                />
                {isMajor && (
                  <text
                    x={tx}
                    y={beamY + beamH + 22}
                    textAnchor="middle"
                    fill={isAligned ? '#B45309' : isZero ? '#0369A1' : '#0F172A'}
                    fontSize={reading.divisions === 50 ? '8' : '8.5'}
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {majorDigit === 10 ? 0 : majorDigit}
                  </text>
                )}
              </g>
            );
          })}

          {/* Coincidence Amber Highlight Line across Main & Vernier Scale */}
          {showCoincidence && (
            <line
              x1={alignedVernierX}
              y1={beamY + 20}
              x2={alignedVernierX}
              y2={beamY + beamH + 15}
              stroke="#FBBF24"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          )}

          {/* Knurled Thumb Roller Wheel (Part #11 — rotates smoothly as jaw slides!) */}
          <g
            transform={`translate(${sliderRightX - 18}, ${beamY + beamH + 31})`}
            onClick={() => isExplore && onSelectPart?.(11)}
          >
            <circle
              cx="0"
              cy="0"
              r="11.5"
              fill="url(#vcSteelCarriage)"
              stroke={partHighlight(11) ? '#38BDF8' : '#334155'}
              strokeWidth={partHighlight(11) ? 2.2 : 1.2}
            />
            <g transform={`rotate(${(reading.trueValueMm * 14) % 360})`}>
              {Array.from({ length: 12 }, (_, k) => {
                const a = (k * 30 * Math.PI) / 180;
                return (
                  <line
                    key={k}
                    x1={Math.cos(a) * 6.5}
                    y1={Math.sin(a) * 6.5}
                    x2={Math.cos(a) * 11}
                    y2={Math.sin(a) * 11}
                    stroke="#1E293B"
                    strokeWidth="1.2"
                  />
                );
              })}
            </g>
            <circle cx="0" cy="0" r="4" fill="#475569" stroke="#CBD5E1" strokeWidth="0.9" />
          </g>
        </g>

        {/* Subtle Interactive Hint at Top Left */}
        <text
          x="16"
          y="22"
          fill="#94A3B8"
          fontSize="10.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {isExplore
            ? 'Mode Eksplorasi: Klik bagian Jangka Sorong untuk membuka penjelasannya di bawah'
            : isLocked
            ? 'Rahang terkunci — klik langsung sekrup pengunci di atas rel untuk membuka kunci'
            : 'Geser rahang langsung pada gambar · Klik sekrup pengunci di atas rel untuk mengunci'}
        </text>
      </svg>

      {/* Integrated Precision Magnifier Loupe (Zoom View) */}
      {showZoom && (
        <div className="rounded-xl bg-[#070B14] border border-sky-400/30 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-sky-300 font-bold">
              Kaca Pembesar Skala (Zoom Presisi · NST{' '}
              {formatIdNumber(reading.precisionMm, reading.precisionMm === 0.1 ? 1 : 2)} mm ·{' '}
              {reading.divisions} strip)
            </span>
            <span className="text-[#94A3B8]">
              {reading.zeroErrorMm !== 0 && (
                <span className="text-amber-300 mr-3">
                  Zero Error: {reading.zeroErrorMm > 0 ? '+' : ''}
                  {formatIdNumber(reading.zeroErrorMm, 2)} mm
                </span>
              )}
              {showCoincidence
                ? `Garis Berimpit: SN = ${reading.vsrIndex} (${reading.vsrSubLabel})`
                : 'Aktifkan Coincidence untuk menyorot garis berimpit'}
            </span>
          </div>

          <svg
            viewBox="0 0 780 144"
            className="w-full h-auto rounded-lg bg-[#0D1320] border border-white/10 select-none"
            role="img"
            aria-label="Kaca pembesar skala utama dan skala nonius Jangka Sorong"
          >
            {/* Main Scale Zoom Strip */}
            <rect x="6" y="8" width="768" height="62" rx="6" fill="#DCE3EC" stroke="#475569" />
            {zoomMainTicks.map((mm) => {
              const x = zoomMmToX(mm);
              if (x < 14 || x > 766) return null;
              const isCm = mm % 10 === 0;
              const isFive = mm % 5 === 0 && !isCm;
              const len = isCm ? 28 : isFive ? 20 : 14;
              const isSu = showCoincidence && mm === reading.msrMm;
              return (
                <g key={`zm-${mm}`}>
                  <line
                    x1={x}
                    y1={70}
                    x2={x}
                    y2={70 - len}
                    stroke={isSu ? '#0284C7' : '#0F172A'}
                    strokeWidth={isSu ? 3 : isCm ? 1.8 : 1.1}
                  />
                  {isCm && (
                    <text
                      x={x}
                      y={31}
                      textAnchor="middle"
                      fill={isSu ? '#0369A1' : '#0F172A'}
                      fontSize="13"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {unit === 'mm' ? mm : mm / 10}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Vernier Scale Zoom Strip */}
            <rect
              x={Math.max(8, zoomZeroX - 20)}
              y="71"
              width={Math.min(760, reading.vernierSpanMm * zoomPxPerMm + 40)}
              height="64"
              rx="6"
              fill="#CBD5E1"
              stroke="#334155"
            />

            {/* Amber Coincidence Laser Line */}
            {showCoincidence && zoomAlignedX >= 14 && zoomAlignedX <= 766 && (
              <line
                x1={zoomAlignedX}
                y1="14"
                x2={zoomAlignedX}
                y2="132"
                stroke="#F59E0B"
                strokeWidth="2.8"
                strokeDasharray="4 2"
              />
            )}

            {/* Vernier Zoom Ticks */}
            {vernierTicks.map((idx) => {
              const x = zoomZeroX + idx * reading.vernierStepMm * zoomPxPerMm;
              if (x < 14 || x > 766) return null;
              const isZero = idx === 0;
              const isAligned = showCoincidence && idx === reading.vsrIndex;
              const isMajor =
                reading.divisions === 50
                  ? idx % 5 === 0
                  : reading.divisions === 20
                  ? idx % 2 === 0
                  : true;
              const len = isZero || idx === reading.divisions ? 28 : isMajor ? 22 : 14;
              const digit =
                reading.divisions === 50
                  ? idx / 5
                  : reading.divisions === 20
                  ? idx / 2
                  : idx;

              return (
                <g key={`zv-${idx}`}>
                  <line
                    x1={x}
                    y1={71}
                    x2={x}
                    y2={71 + len}
                    stroke={isAligned ? '#D97706' : isZero ? '#0284C7' : '#0F172A'}
                    strokeWidth={isAligned ? 3.2 : isMajor ? 1.8 : 1.1}
                  />
                  {isMajor && (
                    <text
                      x={x}
                      y={116}
                      textAnchor="middle"
                      fill={isAligned ? '#B45309' : isZero ? '#0369A1' : '#0F172A'}
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {digit === 10 ? 0 : digit}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
