import React, { useRef, useState } from 'react';
import {
  MicrometerDetailedReading,
  MicrometerMode,
  MicrometerTestObject,
  formatMicroId,
  snapMicrometerMm,
} from './micrometerData';

interface Micrometer2DCanvasProps {
  reading: MicrometerDetailedReading;
  mode: MicrometerMode;
  showZoom: boolean;
  isLocked: boolean;
  activeObject: MicrometerTestObject | null;
  highlightedPartId: number | null;
  onDragChangeMm: (nextScrewMm: number) => void;
  onToggleLock: () => void;
  onSelectPart?: (partId: number) => void;
}

export const Micrometer2DCanvas: React.FC<Micrometer2DCanvasProps> = ({
  reading,
  mode,
  showZoom,
  isLocked,
  activeObject,
  highlightedPartId,
  onDragChangeMm,
  onToggleLock,
  onSelectPart,
}) => {
  const dragState = useRef<{
    startX: number;
    startY: number;
    startMm: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [lockHovered, setLockHovered] = useState(false);

  const isReverseScale =
    reading.instrumentType === 'depth' || reading.instrumentType === 'inside';
  const isExplore = mode === 'explore';
  const showHalfTicks = reading.screwType === '0.5x50';

  const handleThimblePointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (isLocked) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      startX: e.clientX,
      startY: e.clientY,
      startMm: reading.screwTravelMm,
    };
    setDragging(true);
  };

  const handleThimblePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!dragState.current || isLocked) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = dragState.current.startY - e.clientY;
    // Reverse scale moves thimble left to increase reading; outside moves thimble right to increase reading
    const horizSign = isReverseScale ? -1 : 1;
    const deltaMm = dy * 0.005 + horizSign * dx * 0.045;
    onDragChangeMm(snapMicrometerMm(dragState.current.startMm + deltaMm));
  };

  const handleThimblePointerUp = () => {
    dragState.current = null;
    setDragging(false);
  };

  const handlePartClick = (partId: number) => {
    if (isExplore && onSelectPart) {
      onSelectPart(partId);
    }
  };

  const partOutline = (partId: number) =>
    isExplore && highlightedPartId === partId
      ? { stroke: '#38BDF8', strokeWidth: 2.2 }
      : {};

  // Shared geometry constants
  const datumY = 152;
  const pxPerMm = 6.2; // 25 mm = 155 px

  // Outside coordinates
  const anvilFaceX = 166;
  const outsideGapPx = reading.screwTravelMm * 4.4; // 0..110 px
  const spindleFaceX = anvilFaceX + outsideGapPx;
  const outSleeveZeroX = 396;
  const outThimbleEdgeX = outSleeveZeroX + reading.observedScrewMm * pxPerMm;

  // Depth / Inside reverse-scale coordinates
  const revSleeveLeftX = 342; // 25 mm mark
  const revSleeveZeroX = revSleeveLeftX + 25 * pxPerMm; // 497 px (0 mm mark)
  const revThimbleEdgeX = revSleeveZeroX - reading.observedScrewMm * pxPerMm;

  const activeThimbleEdgeX = isReverseScale ? revThimbleEdgeX : outThimbleEdgeX;

  // Thimble visible vertical ticks around datumY
  const thimbleSpan = reading.thimbleDivisions === 100 ? 15 : 13;
  const thimbleHalf = Math.floor(thimbleSpan / 2);
  const thimbleStepPx = reading.thimbleDivisions === 100 ? 4.4 : 5.4;
  const thimbleOffsets = Array.from(
    { length: thimbleSpan },
    (_, i) => i - thimbleHalf
  );

  // Lock lever pivot anchor per instrument
  const lockPivotX =
    reading.instrumentType === 'outside'
      ? 352
      : reading.instrumentType === 'depth'
      ? 266
      : 294;
  const lockPivotY = 196;

  // Magnifier Zoom Loupe coordinates (2.8x scale)
  const zoomDatumY = 100;
  const zoomPxPerMm = 20;
  const zoomThimbleX = isReverseScale ? 378 : 378;
  // Sleeve visible window around the thimble bevel edge
  const zoomVisibleMmMin = Math.max(0, Math.floor(reading.observedScrewMm) - 10);
  const zoomVisibleMmMax = Math.min(25, Math.ceil(reading.observedScrewMm) + 10);

  const zoomMmToX = (mm: number) => {
    if (isReverseScale) {
      // Higher mm is to the LEFT of thimble edge
      return zoomThimbleX - (mm - reading.observedScrewMm) * zoomPxPerMm;
    }
    // Outside: lower mm is to the LEFT of thimble edge
    return zoomThimbleX - (reading.observedScrewMm - mm) * zoomPxPerMm;
  };

  const renderOutsideObject = () => {
    if (!activeObject || reading.instrumentType !== 'outside') return null;
    const w = Math.max(4, outsideGapPx);
    const cx = anvilFaceX + w / 2;
    const cy = datumY;

    if (activeObject.id === 'steel-ball') {
      const r = Math.max(4, Math.min(w / 2, 44));
      return (
        <g>
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="url(#objSteelGrad)"
            stroke="#CBD5E1"
            strokeWidth="1.2"
          />
          <circle cx={cx - r * 0.3} cy={cy - r * 0.3} r={r * 0.22} fill="#FFFFFF" fillOpacity="0.45" />
        </g>
      );
    }
    if (activeObject.id === 'copper-wire') {
      const r = Math.max(3, Math.min(w / 2, 26));
      return (
        <g>
          <rect
            x={anvilFaceX}
            y={cy - 48}
            width={w}
            height={96}
            rx={Math.min(4, r)}
            fill={activeObject.colorHex}
            fillOpacity="0.88"
            stroke="#FDE68A"
            strokeWidth="1"
          />
        </g>
      );
    }
    if (activeObject.id === 'coin') {
      return (
        <g>
          <rect
            x={anvilFaceX}
            y={cy - 44}
            width={w}
            height={88}
            rx="2"
            fill="#F59E0B"
            stroke="#FEF3C7"
            strokeWidth="1.1"
          />
          <line
            x1={cx}
            y1={cy - 40}
            x2={cx}
            y2={cy + 40}
            stroke="#92400E"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
        </g>
      );
    }
    return (
      <rect
        x={anvilFaceX}
        y={cy - 34}
        width={w}
        height={68}
        rx="3"
        fill={activeObject.colorHex}
        fillOpacity="0.72"
        stroke="#E2E8F0"
        strokeWidth="1.2"
      />
    );
  };

  return (
    <div className="space-y-3">
      {/* Main 2D Engineering Micrometer Canvas */}
      <svg
        viewBox="0 0 860 330"
        className="w-full h-auto rounded-xl bg-[#070B14] border border-white/12 select-none touch-none"
        role="img"
        aria-label={`Simulasi Mikrometer Sekrup 2D (${reading.instrumentType}) terbaca ${formatMicroId(
          reading.correctedMm,
          2
        )} mm`}
      >
        <defs>
          {/* Textured metallic gunmetal-olive C-frame gradient */}
          <linearGradient id="cFrameMetal2D" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#839188" />
            <stop offset="22%" stopColor="#5D6C65" />
            <stop offset="52%" stopColor="#45534E" />
            <stop offset="78%" stopColor="#2E3A36" />
            <stop offset="100%" stopColor="#1B2422" />
          </linearGradient>

          {/* Cast metallic hammertone micro-texture overlay for C-frame */}
          <pattern
            id="cFrameHammer2D"
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="3" cy="3" r="2.1" fill="#FFFFFF" fillOpacity="0.065" />
            <circle cx="9" cy="8" r="2.4" fill="#000000" fillOpacity="0.14" />
            <circle cx="9" cy="2" r="1.4" fill="#CBD5E1" fillOpacity="0.08" />
            <circle cx="3" cy="9" r="1.7" fill="#0F172A" fillOpacity="0.12" />
          </pattern>

          {/* Satin chrome steel cylinder */}
          <linearGradient id="microChrome2D" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94A3B8" />
            <stop offset="16%" stopColor="#E2E8F0" />
            <stop offset="34%" stopColor="#F8FAFC" />
            <stop offset="62%" stopColor="#94A3B8" />
            <stop offset="86%" stopColor="#475569" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>

          {/* Hardened dark steel base for Depth/Inside */}
          <linearGradient id="microBase2D" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#64748B" />
            <stop offset="28%" stopColor="#CBD5E1" />
            <stop offset="65%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>

          {/* Glossy High-Contrast 2x2 Twill Carbon Fiber Weave Pattern */}
          <pattern
            id="carbonWeave2D"
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
          >
            <rect width="12" height="12" fill="#06090F" />
            <rect x="0.6" y="0.6" width="5.2" height="4.8" rx="0.6" fill="#3B495E" />
            <rect x="6.6" y="6.6" width="5.2" height="4.8" rx="0.6" fill="#3B495E" />
            <rect x="6.6" y="0.6" width="4.8" height="5.2" rx="0.6" fill="#1C2534" />
            <rect x="0.6" y="6.6" width="4.8" height="5.2" rx="0.6" fill="#1C2534" />
            {/* Specular metallic weave ridge sheen */}
            <line x1="1" y1="1.8" x2="5.4" y2="1.8" stroke="#94A3B8" strokeWidth="1" strokeOpacity="0.72" />
            <line x1="7" y1="7.8" x2="11.4" y2="7.8" stroke="#94A3B8" strokeWidth="1" strokeOpacity="0.72" />
            <line x1="7.6" y1="1.2" x2="7.6" y2="5.2" stroke="#64748B" strokeWidth="0.8" strokeOpacity="0.48" />
            <line x1="1.6" y1="7.2" x2="1.6" y2="11.2" stroke="#64748B" strokeWidth="0.8" strokeOpacity="0.48" />
          </pattern>

          {/* Diamond Knurling Pattern */}
          <pattern
            id="diamondKnurl2D"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 0 10 L 10 0 M 0 0 L 10 10"
              stroke="#0F172A"
              strokeWidth="1.05"
              strokeOpacity="0.65"
            />
            <path
              d="M 0 9 L 9 0 M 1 10 L 10 1"
              stroke="#FFFFFF"
              strokeWidth="0.5"
              strokeOpacity="0.22"
            />
          </pattern>

          <radialGradient id="objSteelGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="55%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#334155" />
          </radialGradient>

          <filter id="softDrop2D" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000000" floodOpacity="0.55" />
          </filter>
        </defs>

        {/* Subtle workshop grid */}
        {Array.from({ length: 17 }, (_, i) => (
          <line
            key={`gx-${i}`}
            x1={25 + i * 52}
            y1="12"
            x2={25 + i * 52}
            y2="318"
            stroke="#1E293B"
            strokeWidth="0.65"
            strokeOpacity="0.4"
          />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <line
            key={`gy-${i}`}
            x1="12"
            y1={36 + i * 54}
            x2="848"
            y2={36 + i * 54}
            stroke="#1E293B"
            strokeWidth="0.65"
            strokeOpacity="0.35"
          />
        ))}

        {/* ================================================================ */}
        {/* INSTRUMENT-SPECIFIC LEFT ASSEMBLY (OUTSIDE / DEPTH / INSIDE)      */}
        {/* ================================================================ */}
        <g filter="url(#softDrop2D)">
          {reading.instrumentType === 'outside' && (
            <g>
              {/* 1. C-Frame Bow with Bolted Carbon-Fiber Thermal Insulator Plates */}
              <g
                onClick={() => handlePartClick(1)}
                className={isExplore ? 'cursor-pointer' : undefined}
              >
                <path
                  d="M 102 108 L 154 108 L 154 196 L 136 196 C 118 232 138 278 232 278 C 318 278 338 236 322 192 L 322 108 L 380 108 L 380 206 C 380 278 326 314 232 314 C 132 314 70 268 70 184 C 70 144 82 108 102 108 Z"
                  fill="url(#cFrameMetal2D)"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  {...partOutline(1)}
                />
                {/* Metallic hammertone texture overlay */}
                <path
                  d="M 102 108 L 154 108 L 154 196 L 136 196 C 118 232 138 278 232 278 C 318 278 338 236 322 192 L 322 108 L 380 108 L 380 206 C 380 278 326 314 232 314 C 132 314 70 268 70 184 C 70 144 82 108 102 108 Z"
                  fill="url(#cFrameHammer2D)"
                  pointerEvents="none"
                />
                {/* Left Carbon Fiber Heat-Insulating Grip Pad */}
                <path
                  d="M 88 200 C 86 252 128 292 186 300 L 182 282 C 138 274 106 244 108 200 Z"
                  fill="url(#carbonWeave2D)"
                  stroke="#94A3B8"
                  strokeOpacity="0.65"
                  strokeWidth="1.15"
                />
                {/* Right Carbon Fiber Heat-Insulating Grip Pad */}
                <path
                  d="M 358 202 C 358 254 320 290 274 300 L 278 282 C 314 272 340 244 340 202 Z"
                  fill="url(#carbonWeave2D)"
                  stroke="#94A3B8"
                  strokeOpacity="0.65"
                  strokeWidth="1.15"
                />
                {/* Frame spec stamping */}
                <text
                  x="230"
                  y="301"
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  0–25 mm · 0,01 mm · CARBON INSULATED
                </text>
              </g>

              {/* 2. Anvil (Poros Tetap) */}
              <g
                onClick={() => handlePartClick(2)}
                className={isExplore ? 'cursor-pointer' : undefined}
              >
                <rect
                  x="154"
                  y="138"
                  width="12"
                  height="28"
                  rx="1.5"
                  fill="url(#microChrome2D)"
                  stroke="#334155"
                  strokeWidth="1.1"
                  {...partOutline(2)}
                />
                {/* Tungsten carbide tip */}
                <rect x="163" y="139" width="3" height="26" fill="#475569" />
              </g>

              {/* Active Measured Object between Anvil and Spindle */}
              {renderOutsideObject()}

              {/* 3. Moving Spindle (Poros Geser) */}
              <g
                onClick={() => handlePartClick(3)}
                className={isExplore ? 'cursor-pointer' : undefined}
              >
                <rect
                  x={spindleFaceX}
                  y="140"
                  width={Math.max(16, 324 - spindleFaceX)}
                  height="24"
                  fill="url(#microChrome2D)"
                  stroke="#334155"
                  strokeWidth="1.1"
                  {...partOutline(3)}
                />
                {/* Carbide face */}
                <rect x={spindleFaceX} y="141" width="3" height="22" fill="#475569" />
              </g>

              {/* Knurled Lock Ring on Frame Boss */}
              <rect
                x="344"
                y="104"
                width="16"
                height="96"
                rx="2"
                fill="url(#microChrome2D)"
                stroke="#334155"
                strokeWidth="1"
              />
              <rect
                x="344"
                y="104"
                width="16"
                height="96"
                rx="2"
                fill="url(#diamondKnurl2D)"
              />
            </g>
          )}

          {reading.instrumentType === 'depth' && (
            <g>
              {/* Optional Blind Bore / Step / Keyway Cross-Section behind rod */}
              {activeObject && (
                <g>
                  <path
                    d={`M 36 56 L 176 56 L 176 126 L ${176 - Math.max(16, reading.screwTravelMm * 5.0)} 126 L ${
                      176 - Math.max(16, reading.screwTravelMm * 5.0)
                    } 178 L 176 178 L 176 256 L 36 256 Z`}
                    fill={activeObject.colorHex}
                    fillOpacity="0.16"
                    stroke={activeObject.colorHex}
                    strokeOpacity="0.55"
                    strokeWidth="1.3"
                    strokeDasharray="4 2"
                  />
                </g>
              )}

              {/* 3. Measuring Rod protruding LEFT from base face */}
              {(() => {
                const rodExtPx = Math.max(6, reading.screwTravelMm * 5.0);
                const rodTipX = 176 - rodExtPx;
                return (
                  <g
                    onClick={() => handlePartClick(3)}
                    className={isExplore ? 'cursor-pointer' : undefined}
                  >
                    <rect
                      x={rodTipX}
                      y="144"
                      width={rodExtPx + 12}
                      height="16"
                      rx="1.5"
                      fill="url(#microChrome2D)"
                      stroke="#334155"
                      strokeWidth="1.1"
                      {...partOutline(3)}
                    />
                    {/* Live Amber Depth Dimension Arrow */}
                    <line
                      x1={rodTipX}
                      y1="106"
                      x2={rodTipX}
                      y2="140"
                      stroke="#F59E0B"
                      strokeWidth="1.1"
                      strokeDasharray="3 2"
                    />
                    <line
                      x1="176"
                      y1="106"
                      x2="176"
                      y2="122"
                      stroke="#F59E0B"
                      strokeWidth="1.1"
                      strokeDasharray="3 2"
                    />
                    <line
                      x1={rodTipX + 2}
                      y1="114"
                      x2="174"
                      y2="114"
                      stroke="#FBBF24"
                      strokeWidth="1.5"
                    />
                    <polygon points={`${rodTipX},114 ${rodTipX + 6},110.5 ${rodTipX + 6},117.5`} fill="#FBBF24" />
                    <polygon points="176,114 170,110.5 170,117.5" fill="#FBBF24" />
                    <text
                      x={(rodTipX + 176) / 2}
                      y="98"
                      textAnchor="middle"
                      fill="#FBBF24"
                      fontSize="10.5"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      kedalaman {formatMicroId(reading.correctedMm, 2)} mm
                    </text>
                    <text
                      x={(rodTipX + 176) / 2}
                      y="132"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="9.5"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {reading.baseOffsetLabel}
                    </text>
                  </g>
                );
              })()}

              {/* 1 & 2. Hardened Flat Depth Base Block with Carbon Fiber Side Inlays */}
              <g
                onClick={() => handlePartClick(1)}
                className={isExplore ? 'cursor-pointer' : undefined}
              >
                <rect
                  x="176"
                  y="42"
                  width="42"
                  height="220"
                  rx="4"
                  fill="url(#microBase2D)"
                  stroke="#94A3B8"
                  strokeWidth="1.4"
                  {...partOutline(1)}
                />
                {/* Carbon Fiber grip inlays on upper & lower base wings */}
                <rect
                  x="186"
                  y="56"
                  width="24"
                  height="58"
                  rx="3"
                  fill="url(#carbonWeave2D)"
                  stroke="#64748B"
                  strokeWidth="1"
                />
                <rect
                  x="186"
                  y="190"
                  width="24"
                  height="58"
                  rx="3"
                  fill="url(#carbonWeave2D)"
                  stroke="#64748B"
                  strokeWidth="1"
                />
                {/* Hardened Measuring Face highlight line */}
                <rect
                  x="176"
                  y="44"
                  width="4"
                  height="216"
                  fill="#F8FAFC"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePartClick(2);
                  }}
                />
                {/* Base Shoulder Boss */}
                <rect
                  x="218"
                  y="120"
                  width="104"
                  height="64"
                  rx="4"
                  fill="url(#cFrameMetal2D)"
                  stroke="#64748B"
                  strokeWidth="1.3"
                />
                {/* Knurled Lock Ring */}
                <rect
                  x="258"
                  y="116"
                  width="16"
                  height="72"
                  rx="2"
                  fill="url(#microChrome2D)"
                  stroke="#334155"
                  strokeWidth="1"
                />
                <rect
                  x="258"
                  y="116"
                  width="16"
                  height="72"
                  rx="2"
                  fill="url(#diamondKnurl2D)"
                />
              </g>
            </g>
          )}

          {reading.instrumentType === 'inside' && (
            <g>
              {(() => {
                // Base 5.00 mm jaw width + screwTravelMm separation
                const fixedJawOuterX = 248;
                const sepPx = 22 + reading.screwTravelMm * 4.4;
                const movingJawOuterX = fixedJawOuterX - sepPx;
                return (
                  <g>
                    {/* Optional Internal Bore Cutaway Walls */}
                    {activeObject && (
                      <g>
                        <rect
                          x={movingJawOuterX - 24}
                          y="56"
                          width="24"
                          height="76"
                          rx="2"
                          fill={activeObject.colorHex}
                          fillOpacity="0.22"
                          stroke={activeObject.colorHex}
                          strokeWidth="1.2"
                        />
                        <rect
                          x={fixedJawOuterX}
                          y="56"
                          width="24"
                          height="76"
                          rx="2"
                          fill={activeObject.colorHex}
                          fillOpacity="0.22"
                          stroke={activeObject.colorHex}
                          strokeWidth="1.2"
                        />
                      </g>
                    )}

                    {/* Live Amber Bore Dimension Callout */}
                    <line
                      x1={movingJawOuterX}
                      y1="44"
                      x2={movingJawOuterX}
                      y2="74"
                      stroke="#F59E0B"
                      strokeWidth="1.1"
                      strokeDasharray="3 2"
                    />
                    <line
                      x1={fixedJawOuterX}
                      y1="44"
                      x2={fixedJawOuterX}
                      y2="74"
                      stroke="#F59E0B"
                      strokeWidth="1.1"
                      strokeDasharray="3 2"
                    />
                    <line
                      x1={movingJawOuterX + 2}
                      y1="52"
                      x2={fixedJawOuterX - 2}
                      y2="52"
                      stroke="#FBBF24"
                      strokeWidth="1.5"
                    />
                    <polygon
                      points={`${movingJawOuterX},52 ${movingJawOuterX + 6},48.5 ${movingJawOuterX + 6},55.5`}
                      fill="#FBBF24"
                    />
                    <polygon
                      points={`${fixedJawOuterX},52 ${fixedJawOuterX - 6},48.5 ${fixedJawOuterX - 6},55.5`}
                      fill="#FBBF24"
                    />
                    <text
                      x={(movingJawOuterX + fixedJawOuterX) / 2}
                      y="38"
                      textAnchor="middle"
                      fill="#FBBF24"
                      fontSize="10.5"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      bore {formatMicroId(reading.correctedMm, 2)} mm (rahang 5,00 + {formatMicroId(reading.screwTravelMm, 2)})
                    </text>

                    {/* 3. Internal Guide Spindle */}
                    <rect
                      x={movingJawOuterX + 12}
                      y="141"
                      width={Math.max(20, 260 - movingJawOuterX)}
                      height="22"
                      fill="url(#microChrome2D)"
                      stroke="#334155"
                      strokeWidth="1.1"
                      onClick={() => handlePartClick(3)}
                    />

                    {/* 1 & 2. Moving Left Caliper Jaw */}
                    <path
                      d={`M ${movingJawOuterX} 74 Q ${movingJawOuterX + 14} 74 ${
                        movingJawOuterX + 22
                      } 96 L ${movingJawOuterX + 22} 174 L ${movingJawOuterX} 174 Z`}
                      fill="url(#microBase2D)"
                      stroke="#475569"
                      strokeWidth="1.2"
                      onClick={() => handlePartClick(2)}
                      className={isExplore ? 'cursor-pointer' : undefined}
                      {...partOutline(2)}
                    />
                    {/* Carbide tip left */}
                    <rect x={movingJawOuterX} y="74" width="3.5" height="32" fill="#334155" />

                    {/* Fixed Right Caliper Jaw */}
                    <path
                      d={`M ${fixedJawOuterX} 74 Q ${fixedJawOuterX - 14} 74 ${
                        fixedJawOuterX - 22
                      } 96 L ${fixedJawOuterX - 22} 184 L ${fixedJawOuterX} 184 Z`}
                      fill="url(#microBase2D)"
                      stroke="#475569"
                      strokeWidth="1.2"
                      onClick={() => handlePartClick(1)}
                      className={isExplore ? 'cursor-pointer' : undefined}
                      {...partOutline(1)}
                    />
                    {/* Carbide tip right */}
                    <rect x={fixedJawOuterX - 3.5} y="74" width="3.5" height="32" fill="#334155" />

                    {/* Inside Frame Collar with Carbon Fiber Thermal Grip */}
                    <rect
                      x="248"
                      y="118"
                      width="84"
                      height="68"
                      rx="4"
                      fill="url(#cFrameMetal2D)"
                      stroke="#64748B"
                      strokeWidth="1.3"
                    />
                    <rect
                      x="256"
                      y="128"
                      width="24"
                      height="48"
                      rx="3"
                      fill="url(#carbonWeave2D)"
                      stroke="#64748B"
                      strokeWidth="0.9"
                    />
                    {/* Knurled Lock Ring */}
                    <rect
                      x="286"
                      y="114"
                      width="16"
                      height="76"
                      rx="2"
                      fill="url(#microChrome2D)"
                      stroke="#334155"
                      strokeWidth="1"
                    />
                    <rect
                      x="286"
                      y="114"
                      width="16"
                      height="76"
                      rx="2"
                      fill="url(#diamondKnurl2D)"
                    />
                  </g>
                );
              })()}
            </g>
          )}

          {/* ============================================================== */}
          {/* SLEEVE / MAIN SCALE BARREL (NORMAL FOR OUTSIDE, REVERSE DEPTH/IN) */}
          {/* ============================================================== */}
          <g
            onClick={() => handlePartClick(isReverseScale ? 5 : 6)}
            className={isExplore ? 'cursor-pointer' : undefined}
          >
            {/* Satin Chrome Sleeve Cylinder */}
            <rect
              x={isReverseScale ? 322 : 380}
              y="120"
              width={isReverseScale ? 196 : 194}
              height="64"
              rx="3"
              fill="url(#microChrome2D)"
              stroke="#334155"
              strokeWidth="1.2"
              {...partOutline(isReverseScale ? 5 : 6)}
            />

            {/* Datum Reference Horizontal Line */}
            <line
              x1={isReverseScale ? revSleeveLeftX - 8 : outSleeveZeroX - 8}
              y1={datumY}
              x2={isReverseScale ? revSleeveZeroX + 10 : outSleeveZeroX + 26 * pxPerMm}
              y2={datumY}
              stroke="#0F172A"
              strokeWidth="1.6"
            />

            {/* Main Scale Ticks 0..25 mm (Upper 1 mm + Lower +0.5 mm) */}
            {Array.from({ length: 26 }, (_, m) => {
              const x = isReverseScale
                ? revSleeveZeroX - m * pxPerMm
                : outSleeveZeroX + m * pxPerMm;
              // Hide ticks covered by thimble
              if (x > activeThimbleEdgeX + 0.5) return null;
              const isFive = m % 5 === 0;
              return (
                <g key={`su-${m}`}>
                  <line
                    x1={x}
                    y1={datumY}
                    x2={x}
                    y2={datumY - (isFive ? 16 : 10)}
                    stroke="#0F172A"
                    strokeWidth={isFive ? 1.45 : 0.95}
                  />
                  {isFive && (
                    <text
                      x={x}
                      y={datumY - 19}
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="9.5"
                      fontWeight="800"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {m}
                    </text>
                  )}
                  {showHalfTicks && m < 25 && (() => {
                    const hx = isReverseScale
                      ? revSleeveZeroX - (m + 0.5) * pxPerMm
                      : outSleeveZeroX + (m + 0.5) * pxPerMm;
                    if (hx > activeThimbleEdgeX + 0.5) return null;
                    return (
                      <line
                        x1={hx}
                        y1={datumY}
                        x2={hx}
                        y2={datumY + 12}
                        stroke="#0F172A"
                        strokeWidth="1.05"
                      />
                    );
                  })()}
                </g>
              );
            })}

            {/* Reverse scale direction indicator */}
            {isReverseScale && (
              <text
                x={revSleeveLeftX + 10}
                y="198"
                fill="#7DD3FC"
                fontSize="9"
                fontWeight="700"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                ← SKALA TERBALIK (0 → 25 mm)
              </text>
            )}
          </g>

          {/* ============================================================== */}
          {/* DRAGGABLE ROTATING THIMBLE + CARBON GRIP BAND + RATCHET STOP   */}
          {/* ============================================================== */}
          <g
            onPointerDown={handleThimblePointerDown}
            onPointerMove={handleThimblePointerMove}
            onPointerUp={handleThimblePointerUp}
            onPointerCancel={handleThimblePointerUp}
            className={
              isLocked
                ? 'cursor-not-allowed'
                : dragging
                ? 'cursor-grabbing'
                : 'cursor-grab'
            }
          >
            {/* Beveled Thimble Nose */}
            <polygon
              points={`${activeThimbleEdgeX},118 ${activeThimbleEdgeX + 46},108 ${
                activeThimbleEdgeX + 46
              },196 ${activeThimbleEdgeX},186`}
              fill="url(#microChrome2D)"
              stroke="#334155"
              strokeWidth="1.2"
              onClick={() => handlePartClick(reading.instrumentType === 'outside' ? 9 : 8)}
            />

            {/* Thimble Main Cylinder Drum */}
            <rect
              x={activeThimbleEdgeX + 46}
              y="108"
              width="148"
              height="88"
              rx="5"
              fill="url(#microChrome2D)"
              stroke="#334155"
              strokeWidth="1.2"
              onClick={() => handlePartClick(reading.instrumentType === 'outside' ? 8 : 7)}
            />

            {/* Diamond Knurled Grip Zone on Thimble */}
            <rect
              x={activeThimbleEdgeX + 60}
              y="111"
              width="86"
              height="82"
              rx="3"
              fill="#94A3B8"
              fillOpacity="0.45"
              stroke="#475569"
              strokeWidth="0.9"
            />
            <rect
              x={activeThimbleEdgeX + 60}
              y="111"
              width="86"
              height="82"
              rx="3"
              fill="url(#diamondKnurl2D)"
            />

            {/* Subtle Carbon-Fiber Thermal Grip Ring on Rear Thimble */}
            <rect
              x={activeThimbleEdgeX + 154}
              y="111"
              width="28"
              height="82"
              rx="2.5"
              fill="url(#carbonWeave2D)"
              stroke="#475569"
              strokeWidth="1"
            />

            {/* Rotating Circular Scale Graduations on Bevel Nose */}
            {thimbleOffsets.map((offset) => {
              const divs = reading.thimbleDivisions;
              const tickVal = (((reading.csrIndex + offset) % divs) + divs) % divs;
              const y = datumY - offset * thimbleStepPx;
              if (y < 114 || y > 190) return null;
              const isAligned = offset === 0;
              const isFive = tickVal % 5 === 0;
              const isTen = tickVal % 10 === 0;
              const showNum = divs === 100 ? isTen : isFive;
              return (
                <g key={`th-${offset}`}>
                  <line
                    x1={activeThimbleEdgeX}
                    y1={y}
                    x2={activeThimbleEdgeX + (isAligned ? 22 : isFive ? 18 : 11)}
                    y2={y}
                    stroke={isAligned ? '#D97706' : '#0F172A'}
                    strokeWidth={isAligned ? 2.2 : isFive ? 1.3 : 0.85}
                  />
                  {showNum && (
                    <text
                      x={activeThimbleEdgeX + 24}
                      y={y + 3}
                      fill={isAligned ? '#B45309' : '#0F172A'}
                      fontSize="8.5"
                      fontWeight="800"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {tickVal}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Ratchet Stop Assembly */}
            <g
              onClick={() =>
                handlePartClick(
                  reading.instrumentType === 'outside'
                    ? 10
                    : reading.instrumentType === 'depth'
                    ? 9
                    : 8
                )
              }
            >
              <rect
                x={activeThimbleEdgeX + 194}
                y="124"
                width="14"
                height="56"
                rx="2"
                fill="url(#microChrome2D)"
                stroke="#334155"
                strokeWidth="1.1"
              />
              <rect
                x={activeThimbleEdgeX + 208}
                y="120"
                width="36"
                height="64"
                rx="4"
                fill="url(#microChrome2D)"
                stroke="#334155"
                strokeWidth="1.2"
              />
              <rect
                x={activeThimbleEdgeX + 212}
                y="123"
                width="28"
                height="58"
                rx="2"
                fill="url(#diamondKnurl2D)"
              />
            </g>
          </g>

          {/* ============================================================== */}
          {/* DIRECT CLICK-TO-LOCK PIVOTING LOCK LEVER (2D)                   */}
          {/* ============================================================== */}
          <g
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleLock();
            }}
            onMouseEnter={() => setLockHovered(true)}
            onMouseLeave={() => setLockHovered(false)}
            className="cursor-pointer outline-none focus:outline-none focus-visible:outline-none"
            style={{ outline: 'none' }}
            role="button"
            tabIndex={0}
            aria-label={
              isLocked
                ? 'Buka kunci tuas pengunci mikrometer'
                : 'Kunci poros mikrometer dengan tuas pengunci'
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleLock();
              }
            }}
          >
            {/* Invisible hit target (never displays a focus rectangle — only amber lever outline shows) */}
            <circle cx={lockPivotX + 8} cy={lockPivotY + 12} r="32" fill="transparent" />

            {/* Pivoting Lock Lever Body */}
            <g
              transform={`translate(${lockPivotX}, ${lockPivotY}) rotate(${
                isLocked ? -54 : 0
              })`}
            >
              <path
                d="M -9 0 A 9 9 0 1 1 9 0 L 6 36 A 6 6 0 1 1 -6 36 Z"
                fill={
                  isLocked
                    ? '#475569'
                    : lockHovered
                    ? '#38BDF8'
                    : '#64748B'
                }
                stroke={
                  isLocked
                    ? '#FBBF24'
                    : lockHovered
                    ? '#7DD3FC'
                    : '#0F172A'
                }
                strokeWidth={isLocked || lockHovered ? 2.4 : 1.3}
              />
              {/* Pivot Boss Circle */}
              <circle
                cx="0"
                cy="0"
                r="7.5"
                fill={isLocked ? '#F59E0B' : '#CBD5E1'}
                stroke="#0F172A"
                strokeWidth="1.2"
              />
              {isLocked ? (
                <rect x="-2.8" y="-2.5" width="5.6" height="5" rx="1" fill="#0F172A" />
              ) : (
                <circle cx="0" cy="0" r="2.6" fill="#475569" />
              )}
            </g>

            {/* Floating Callout above Lock Lever when Locked or Hovered */}
            {(isLocked || lockHovered) && (
              <g transform={`translate(${lockPivotX}, ${lockPivotY - 30})`}>
                <rect
                  x="-54"
                  y="-14"
                  width="108"
                  height="22"
                  rx="6"
                  fill="#090F1E"
                  stroke={isLocked ? '#FBBF24' : '#38BDF8'}
                  strokeWidth="1.4"
                />
                <text
                  x="0"
                  y="1"
                  textAnchor="middle"
                  fill={isLocked ? '#FDE68A' : '#BAE6FD'}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {isLocked ? 'Klik untuk buka' : 'Klik untuk kunci'}
                </text>
              </g>
            )}
          </g>

          {/* Etched Least Count Badge above Sleeve */}
          <g transform={`translate(${isReverseScale ? 326 : 382}, 78)`}>
            <rect
              x="0"
              y="0"
              width="98"
              height="20"
              rx="4"
              fill="#0B1222"
              stroke="#D97706"
              strokeOpacity="0.7"
              strokeWidth="1"
            />
            <text
              x="49"
              y="13.5"
              textAnchor="middle"
              fill="#FBBF24"
              fontSize="10"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              NST = 0,01 mm
            </text>
          </g>
        </g>

        {/* Bottom Canvas Hint */}
        <text
          x="16"
          y="320"
          fill="#94A3B8"
          fontSize="10"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {isLocked
            ? 'Poros TERKUNCI — klik langsung tuas pengunci berwarna amber untuk membuka'
            : 'Seret selubung putar (thimble) ke atas-bawah / kiri-kanan · Klik langsung tuas pengunci untuk mengunci'}
        </text>
      </svg>

      {/* ================================================================== */}
      {/* OPTICAL MAGNIFIER LOUPE (ZOOM 2,8× — ZERO TEXT CLIPPING)           */}
      {/* ================================================================== */}
      {showZoom && (
        <svg
          viewBox="0 0 680 206"
          className="w-full h-auto rounded-xl bg-[#060A13] border border-amber-400/35 select-none"
          role="img"
          aria-label="Kaca pembesar presisi skala utama dan skala putar Mikrometer Sekrup"
        >
          <defs>
            <clipPath id="zoomSleeveClip">
              <rect x="28" y="40" width={zoomThimbleX - 28} height="120" rx="4" />
            </clipPath>
          </defs>

          {/* Top Loupe Header */}
          <text
            x="16"
            y="22"
            fill="#7DD3FC"
            fontSize="11"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            KACA PEMBESAR PRESISI (ZOOM 2,8×) ·{' '}
            {isReverseScale
              ? 'SKALA TERBALIK (KANAN → KIRI)'
              : showHalfTicks
              ? 'ATAS 1 mm · BAWAH +0,5 mm'
              : 'ULIR 1 mm × 100 BAGIAN'}
          </text>
          <text
            x="664"
            y="22"
            textAnchor="end"
            fill="#FBBF24"
            fontSize="11"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            SP (CSR) = {reading.csrIndex} · NST = 0,01 mm
          </text>

          {/* Magnified Sleeve Body */}
          <rect
            x="28"
            y="42"
            width={zoomThimbleX - 24}
            height="116"
            rx="5"
            fill="url(#microChrome2D)"
            stroke="#475569"
            strokeWidth="1.2"
          />

          {/* Clipped Sleeve Graduations */}
          <g clipPath="url(#zoomSleeveClip)">
            <line
              x1="32"
              y1={zoomDatumY}
              x2={zoomThimbleX}
              y2={zoomDatumY}
              stroke="#0F172A"
              strokeWidth="2.2"
            />

            {Array.from(
              { length: zoomVisibleMmMax - zoomVisibleMmMin + 1 },
              (_, idx) => zoomVisibleMmMin + idx
            ).map((m) => {
              const x = zoomMmToX(m);
              if (x < 34 || x > zoomThimbleX + 1) return null;
              const isFive = m % 5 === 0;
              const isActiveWhole =
                !reading.hasHalfMm && Math.abs(m - reading.msrMm) < 0.01;
              return (
                <g key={`zu-${m}`}>
                  <line
                    x1={x}
                    y1={zoomDatumY}
                    x2={x}
                    y2={zoomDatumY - (isFive ? 26 : 16)}
                    stroke={isActiveWhole ? '#0284C7' : '#0F172A'}
                    strokeWidth={isActiveWhole ? 2.8 : isFive ? 1.8 : 1.2}
                  />
                  {isFive && (
                    <text
                      x={x}
                      y={zoomDatumY - 31}
                      textAnchor="middle"
                      fill={isActiveWhole ? '#0369A1' : '#0F172A'}
                      fontSize="12"
                      fontWeight="800"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {m}
                    </text>
                  )}
                </g>
              );
            })}

            {showHalfTicks &&
              Array.from(
                { length: zoomVisibleMmMax - zoomVisibleMmMin + 1 },
                (_, idx) => zoomVisibleMmMin + idx
              ).map((m) => {
                if (m >= 25) return null;
                const hm = m + 0.5;
                const x = zoomMmToX(hm);
                if (x < 34 || x > zoomThimbleX + 1) return null;
                const isActiveHalf =
                  reading.hasHalfMm && Math.abs(hm - reading.msrMm) < 0.01;
                return (
                  <g key={`zl-${hm}`}>
                    <line
                      x1={x}
                      y1={zoomDatumY}
                      x2={x}
                      y2={zoomDatumY + 19}
                      stroke={isActiveHalf ? '#0284C7' : '#0F172A'}
                      strokeWidth={isActiveHalf ? 2.8 : 1.35}
                    />
                    {isActiveHalf && (
                      <text
                        x={x}
                        y={zoomDatumY + 36}
                        textAnchor="middle"
                        fill="#0369A1"
                        fontSize="10.5"
                        fontWeight="800"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        +0,5
                      </text>
                    )}
                  </g>
                );
              })}
          </g>

          {/* Magnified Thimble Bevel & Scale Drum */}
          <polygon
            points={`${zoomThimbleX},38 ${zoomThimbleX + 36},30 ${
              zoomThimbleX + 36
            },170 ${zoomThimbleX},162`}
            fill="url(#microChrome2D)"
            stroke="#475569"
            strokeWidth="1.2"
          />
          <rect
            x={zoomThimbleX + 36}
            y="30"
            width="234"
            height="140"
            rx="5"
            fill="url(#microChrome2D)"
            stroke="#F59E0B"
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />

          {/* Amber Datum Extension Beam */}
          <line
            x1={zoomThimbleX - 6}
            y1={zoomDatumY}
            x2={zoomThimbleX + 148}
            y2={zoomDatumY}
            stroke="#D97706"
            strokeWidth="2.3"
            strokeDasharray="4 3"
          />

          {/* Magnified Vertical Rotating Thimble Ticks */}
          {Array.from({ length: 13 }, (_, i) => i - 6).map((offset) => {
            const divs = reading.thimbleDivisions;
            const tickVal = (((reading.csrIndex + offset) % divs) + divs) % divs;
            const y = zoomDatumY - offset * 10.2;
            if (y < 38 || y > 162) return null;
            const isAligned = offset === 0;
            const isFive = tickVal % 5 === 0;
            return (
              <g key={`zt-${offset}`}>
                <line
                  x1={zoomThimbleX}
                  y1={y}
                  x2={zoomThimbleX + (isAligned ? 54 : isFive ? 44 : 28)}
                  y2={y}
                  stroke={isAligned ? '#D97706' : '#0F172A'}
                  strokeWidth={isAligned ? 3 : isFive ? 1.8 : 1.15}
                />
                {(isFive || isAligned) && (
                  <text
                    x={zoomThimbleX + 60}
                    y={y + 4.5}
                    fill={isAligned ? '#B45309' : '#0F172A'}
                    fontSize={isAligned ? '13.5' : '11'}
                    fontWeight="800"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {tickVal}
                  </text>
                )}
              </g>
            );
          })}

          {/* Bottom Legend with Generous Padding */}
          <text
            x="16"
            y="191"
            fill="#7DD3FC"
            fontSize="10.5"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            SU (MSR) = {formatMicroId(reading.msrMm, 2)} mm{' '}
            {reading.hasHalfMm ? '(garis bawah +0,5 mm terlihat)' : '(garis atas 1 mm)'}
          </text>
          <text
            x="664"
            y="191"
            textAnchor="end"
            fill="#FBBF24"
            fontSize="10.5"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            SP = {reading.csrIndex} × 0,01 = {formatMicroId(reading.csrMm, 2)} mm
          </text>
        </svg>
      )}
    </div>
  );
};
