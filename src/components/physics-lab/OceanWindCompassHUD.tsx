import React from 'react';
import {
  OceanSimParams,
  getBeaufortScaleInfo,
  getWindCompassInfo,
  resolveEffectiveWindKnots,
} from './oceanWavePhysics';

export interface OceanWindCompassHUDProps {
  params: OceanSimParams;
}

/**
 * Compact Corner Wind Direction Compass HUD shared across 2D and 3D Ocean viewports.
 * - Uses solid dark surface (no backdrop-blur) so WebGL compositing stays crisp.
 * - Shows a single glowing cyan wind arrow in normal modes, or two converging arrows
 *   (Storm A cyan & Storm B amber separated by θ°) in Crossing Seas mode.
 */
export const OceanWindCompassHUD: React.FC<OceanWindCompassHUDProps> = ({ params }) => {
  const windKnots = resolveEffectiveWindKnots(params);
  const beaufort = getBeaufortScaleInfo(windKnots);
  const compass = getWindCompassInfo(params.windDirectionDeg ?? 90);
  const isCrossing = params.mode === 'crossing_seas' && params.crossingAngleDeg > 0;
  const halfTheta = params.crossingAngleDeg * 0.5;
  const stormADeg = compass.deg - halfTheta;
  const stormBDeg = compass.deg + halfTheta;

  return (
    <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-2.5 rounded-xl bg-[#071120]/90 border border-white/15 px-2.5 py-2 shadow-[0_8px_24px_rgba(2,6,23,0.55)]">
      {/* Mini Compass Rose SVG (0° = Up/U, 90° = Right/T, 180° = Down/S, 270° = Left/B) */}
      <svg
        viewBox="0 0 64 64"
        className="w-12 h-12 shrink-0"
        aria-label={`Kompas Arah Angin ${compass.deg} derajat ${compass.cardinalLabel}`}
      >
        <circle
          cx="32"
          cy="32"
          r="28"
          fill="#050D1A"
          stroke="rgba(148,163,184,0.28)"
          strokeWidth="1.2"
        />
        <circle
          cx="32"
          cy="32"
          r="18"
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          strokeWidth="0.9"
          strokeDasharray="2 3"
        />
        {/* Cardinal Letters */}
        <text
          x="32"
          y="10.5"
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="7.5"
          fontFamily="ui-monospace, monospace"
          fontWeight="700"
        >
          U
        </text>
        <text
          x="55.5"
          y="34.5"
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="7.5"
          fontFamily="ui-monospace, monospace"
          fontWeight="700"
        >
          T
        </text>
        <text
          x="32"
          y="58.5"
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="7.5"
          fontFamily="ui-monospace, monospace"
          fontWeight="700"
        >
          S
        </text>
        <text
          x="8.5"
          y="34.5"
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="7.5"
          fontFamily="ui-monospace, monospace"
          fontWeight="700"
        >
          B
        </text>

        {isCrossing ? (
          <>
            {/* Storm A Converging Cyan Arrow (heading = windDir - θ/2) */}
            <g transform={`rotate(${stormADeg} 32 32)`}>
              <line
                x1="32"
                y1="48"
                x2="32"
                y2="19"
                stroke="#38BDF8"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <polygon points="32,13.5 27.6,22.2 36.4,22.2" fill="#38BDF8" />
            </g>
            {/* Storm B Converging Amber Arrow (heading = windDir + θ/2) */}
            <g transform={`rotate(${stormBDeg} 32 32)`}>
              <line
                x1="32"
                y1="48"
                x2="32"
                y2="19"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <polygon points="32,13.5 27.6,22.2 36.4,22.2" fill="#F59E0B" />
            </g>
            <circle cx="32" cy="32" r="2.6" fill="#F8FAFC" />
          </>
        ) : (
          /* Single Primary Wind Direction Arrow */
          <g transform={`rotate(${compass.deg} 32 32)`}>
            <line
              x1="32"
              y1="49"
              x2="32"
              y2="18.5"
              stroke="#38BDF8"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <polygon points="32,12.5 26.8,22.5 37.2,22.5" fill="#38BDF8" />
            <circle cx="32" cy="32" r="2.2" fill="#E0F2FE" />
          </g>
        )}
      </svg>

      {/* Monospace Wind Telemetry */}
      <div className="space-y-0.5 leading-tight">
        <div className="font-mono tabular-nums text-[11px] font-bold text-[#E0F2FE]">
          {compass.deg}° {compass.cardinalShort} · {windKnots} kt
        </div>
        <div className="font-mono tabular-nums text-[10px] text-[#7DD3FC]">
          Bft {beaufort.scale} · {beaufort.labelId}
        </div>
        {isCrossing ? (
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-[9.5px] text-[#CBD5E1]">
            <span className="text-[#38BDF8]">A</span>
            <span className="text-[#64748B]">×</span>
            <span className="text-[#F59E0B]">B</span>
            <span className="text-[#94A3B8]">(θ={params.crossingAngleDeg}°)</span>
          </div>
        ) : (
          <div className="font-mono tabular-nums text-[9.5px] text-[#94A3B8]">
            {beaufort.windMs} m/s · Hs {params.significantHeightM.toFixed(1)} m
          </div>
        )}
      </div>
    </div>
  );
};
