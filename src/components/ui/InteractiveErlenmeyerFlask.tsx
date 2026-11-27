import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_META_BY_ID } from '../../data/categories';

export interface FlaskReagentPalette {
  categoryNameEn: string;
  baseHex: string;
  lightHex: string;
  deepHex: string;
  meniscusHex: string;
  bubbleHex: string;
  glowRgba: string;
  shadowRgba: string;
}

export interface SloshWavePaths {
  backWavePath: string;
  frontWavePath: string;
  foamRimPath: string;
}

interface VaporWisp {
  id: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  startColor: string;
  dx: number;
  scale: number;
  durationSec: number;
  delayMs: number;
}

interface BubbleSpec {
  cx: number;
  cy: number;
  r: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  opacity: number;
}

const FLASK_BUBBLES: BubbleSpec[] = [
  { cx: 74, cy: 196, r: 3.1, durationSec: 2.6, delaySec: 0.0, driftPx: 5, opacity: 0.78 },
  { cx: 88, cy: 204, r: 4.9, durationSec: 3.2, delaySec: 0.35, driftPx: -4, opacity: 0.85 },
  { cx: 102, cy: 200, r: 2.4, durationSec: 2.1, delaySec: 0.75, driftPx: 6, opacity: 0.7 },
  { cx: 114, cy: 208, r: 5.5, durationSec: 3.45, delaySec: 0.55, driftPx: -6, opacity: 0.88 },
  { cx: 126, cy: 194, r: 3.6, durationSec: 2.35, delaySec: 1.1, driftPx: 4, opacity: 0.82 },
  { cx: 95, cy: 212, r: 4.1, durationSec: 2.85, delaySec: 1.55, driftPx: 7, opacity: 0.8 },
  { cx: 136, cy: 202, r: 2.8, durationSec: 2.5, delaySec: 1.85, driftPx: -5, opacity: 0.74 },
  { cx: 66, cy: 206, r: 2.2, durationSec: 2.95, delaySec: 1.25, driftPx: 5, opacity: 0.68 },
  { cx: 109, cy: 192, r: 3.3, durationSec: 2.2, delaySec: 2.1, driftPx: -3, opacity: 0.84 },
  { cx: 121, cy: 210, r: 2.0, durationSec: 1.95, delaySec: 0.9, driftPx: 4, opacity: 0.72 },
];

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [112, 41, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const [r1, g1, b1] = parseHexToRgb(hexA);
  const [r2, g2, b2] = parseHexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratioB));
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/**
 * Maps an element category ID from `CATEGORY_META_BY_ID` to a full 3-stop liquid shader
 * palette (base reagent, glowing meniscus rim, deep shadow base, and halo aura).
 */
export function deriveFlaskReagentPalette(categoryId?: string): FlaskReagentPalette {
  const meta = categoryId ? CATEGORY_META_BY_ID[categoryId] : undefined;
  const baseHex = meta?.accentHex ?? '#7029FF';
  const [r, g, b] = parseHexToRgb(baseHex);

  return {
    categoryNameEn: meta?.nameEn ?? 'Reagent',
    baseHex,
    lightHex: mixHex(baseHex, '#FFFFFF', 0.28),
    deepHex: mixHex(baseHex, '#05060B', 0.56),
    meniscusHex: meta?.textHex ?? mixHex(baseHex, '#FFFFFF', 0.62),
    bubbleHex: mixHex(baseHex, '#FFFFFF', 0.78),
    glowRgba: `rgba(${r}, ${g}, ${b}, 0.34)`,
    shadowRgba: `rgba(${r}, ${g}, ${b}, 0.44)`,
  };
}

/**
 * Generates dual overlapping sine-wave meniscus SVG paths and a bright crest highlight
 * inside the clipped Erlenmeyer interior (x: 16..194, baseline y ~ 131, bottom y = 230).
 */
export function buildSloshWavePaths(
  phase: number,
  amplitude: number,
  tiltBias: number
): SloshWavePaths {
  const baseY = 131;
  const startX = 16;
  const endX = 194;
  const steps = 18;
  const dx = (endX - startX) / steps;

  const frontPoints: [number, number][] = [];
  const backPoints: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = startX + i * dx;
    const centered = (t - 0.5) * 2; // -1..1 across flask width
    const sloshTilt = centered * tiltBias * 14.5;

    const frontY =
      baseY +
      sloshTilt +
      Math.sin(t * Math.PI * 2.15 + phase) * amplitude +
      Math.sin(t * Math.PI * 4.3 - phase * 1.45) * (amplitude * 0.26);

    const backY =
      baseY -
      1.8 -
      sloshTilt * 0.55 +
      Math.sin(t * Math.PI * 2.05 - phase * 0.88 + 1.4) * (amplitude * 0.85);

    frontPoints.push([Number(x.toFixed(2)), Number(frontY.toFixed(2))]);
    backPoints.push([Number(x.toFixed(2)), Number(backY.toFixed(2))]);
  }

  const toPolyline = (pts: [number, number][]) =>
    pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');

  const foamRimPath = toPolyline(frontPoints);
  const frontWavePath = `${foamRimPath} L 194 232 L 16 232 Z`;
  const backWavePath = `${toPolyline(backPoints)} L 194 232 L 16 232 Z`;

  return { backWavePath, frontWavePath, foamRimPath };
}

export interface InteractiveErlenmeyerFlaskProps {
  categoryId?: string;
  elementSymbol: string;
  elementNameEn: string;
  resetSignal?: number;
  onSwirlStateChange?: (isSwirling: boolean) => void;
  onSwirlTrigger?: (origin: { clientX: number; clientY: number; hexColor: string }) => void;
}

export const InteractiveErlenmeyerFlask: React.FC<InteractiveErlenmeyerFlaskProps> = ({
  categoryId,
  elementSymbol,
  elementNameEn,
  resetSignal = 0,
  onSwirlStateChange,
  onSwirlTrigger,
}) => {
  const palette = useMemo(() => deriveFlaskReagentPalette(categoryId), [categoryId]);
  const [isSwirling, setIsSwirling] = useState(false);
  const [vaporWisps, setVaporWisps] = useState<VaporWisp[]>([]);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const rockWrapperRef = useRef<HTMLDivElement>(null);
  const backWaveRef = useRef<SVGPathElement>(null);
  const frontWaveRef = useRef<SVGPathElement>(null);
  const foamRimRef = useRef<SVGPathElement>(null);

  const swirlEnergyRef = useRef(0);
  const swirlDirectionRef = useRef(1);
  const swirlSettleTimerRef = useRef<number | null>(null);
  const wispIdRef = useRef(1);
  const wispTimersRef = useRef<number[]>([]);

  const initialWaves = useMemo(() => buildSloshWavePaths(0.4, 3.2, 0), []);

  // Reset swirl & vapor when user hits Back/Reset on homepage
  useEffect(() => {
    if (resetSignal === 0) return;
    swirlEnergyRef.current = 0;
    setIsSwirling(false);
    setVaporWisps([]);
    onSwirlStateChange?.(false);
  }, [resetSignal, onSwirlStateChange]);

  // Continuous 60fps sloshing liquid wave loop (direct SVG path mutation -> zero React re-renders)
  useEffect(() => {
    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    if (reducedMotionQuery?.matches) return;

    let rafId = 0;
    let lastNow = performance.now();
    let phase = 0.4;
    let tiltClock = 0;

    const animateWaves = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      // Exponentially damp swirl energy back down to 0 (calm idle ripple)
      swirlEnergyRef.current *= Math.exp(-1.55 * dt);
      if (swirlEnergyRef.current < 0.008) {
        swirlEnergyRef.current = 0;
      }

      const energy = swirlEnergyRef.current;
      const speed = 2.05 + energy * 6.8;
      phase += dt * speed;
      tiltClock += dt * 9.4;

      const amplitude = 2.8 + energy * 8.6;
      const tiltBias = Math.sin(tiltClock) * energy * swirlDirectionRef.current;

      const { backWavePath, frontWavePath, foamRimPath } = buildSloshWavePaths(
        phase,
        amplitude,
        tiltBias
      );

      backWaveRef.current?.setAttribute('d', backWavePath);
      frontWaveRef.current?.setAttribute('d', frontWavePath);
      foamRimRef.current?.setAttribute('d', foamRimPath);

      rafId = window.requestAnimationFrame(animateWaves);
    };

    rafId = window.requestAnimationFrame(animateWaves);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Clean up any pending timers on unmount
  useEffect(() => {
    return () => {
      if (swirlSettleTimerRef.current !== null) {
        window.clearTimeout(swirlSettleTimerRef.current);
      }
      wispTimersRef.current.forEach((id) => window.clearTimeout(id));
      wispTimersRef.current = [];
    };
  }, []);

  const handleFlaskClick = useCallback(() => {
    // Alternate initial rock direction on repeated clicks so consecutive swirls feel lively
    swirlDirectionRef.current = swirlDirectionRef.current * -1;
    swirlEnergyRef.current = 1.0;

    setIsSwirling(true);
    onSwirlStateChange?.(true);

    if (onSwirlTrigger) {
      const rect = buttonRef.current?.getBoundingClientRect();
      const clientX = rect ? rect.left + rect.width * 0.5 : window.innerWidth * 0.82;
      const clientY = rect ? rect.top + rect.height * 0.58 : window.innerHeight * 0.62;
      onSwirlTrigger({ clientX, clientY, hexColor: palette.baseHex });
    }

    if (swirlSettleTimerRef.current !== null) {
      window.clearTimeout(swirlSettleTimerRef.current);
    }
    swirlSettleTimerRef.current = window.setTimeout(() => {
      setIsSwirling(false);
      onSwirlStateChange?.(false);
    }, 1500);

    // Smooth damped rocking tilt + subtle scale bounce via Web Animations API (preserves SVG color transitions)
    const dir = swirlDirectionRef.current;
    const rockEl = rockWrapperRef.current;
    if (rockEl && typeof rockEl.animate === 'function') {
      rockEl.getAnimations().forEach((anim) => anim.cancel());
      rockEl.animate(
        [
          { transform: 'rotate(0deg) scale(1)' },
          { transform: `rotate(${dir * 13}deg) scale(1.055)` },
          { transform: `rotate(${-dir * 10}deg) scale(1.03)` },
          { transform: `rotate(${dir * 6.5}deg) scale(1.018)` },
          { transform: `rotate(${-dir * 3.5}deg) scale(1.008)` },
          { transform: `rotate(${dir * 1.4}deg) scale(1.002)` },
          { transform: 'rotate(0deg) scale(1)' },
        ],
        {
          duration: 1280,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }
      );
    }

    // Spawn soft layered chemical vapor wisps rising out of the flask mouth (overflow-visible lets them drift upward)
    const burstCount = 7;
    const createdIds: number[] = [];
    const newWisps: VaporWisp[] = [];
    for (let i = 0; i < burstCount; i++) {
      const id = wispIdRef.current++;
      createdIds.push(id);
      const spreadDir = i % 2 === 0 ? 1 : -1;
      newWisps.push({
        id,
        cx: 105 + (Math.random() - 0.5) * 20,
        cy: 12 + (Math.random() - 0.5) * 5,
        rx: 12 + Math.random() * 8,
        ry: 9 + Math.random() * 6,
        startColor: i % 3 === 0 ? palette.meniscusHex : palette.baseHex,
        dx: spreadDir * (10 + Math.random() * 24),
        scale: 1.35 + Math.random() * 0.65,
        durationSec: 1.75 + Math.random() * 0.7,
        delayMs: i * 62,
      });
    }

    setVaporWisps((prev) => [...prev.slice(-14), ...newWisps]);

    const cleanupTimer = window.setTimeout(() => {
      const idSet = new Set(createdIds);
      setVaporWisps((prev) => prev.filter((w) => !idSet.has(w.id)));
    }, 3000);
    wispTimersRef.current.push(cleanupTimer);
  }, [onSwirlStateChange, onSwirlTrigger, palette.baseHex, palette.meniscusHex]);

  return (
    <div className="relative z-30 pointer-events-auto flex flex-col items-center">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleFlaskClick}
        aria-label={`${palette.categoryNameEn} reagent Erlenmeyer flask (${elementNameEn}, ${elementSymbol}) — click to swirl`}
        className="ptm-flask-float pointer-events-auto group relative w-[154px] sm:w-[174px] cursor-pointer select-none rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/80 active:scale-[0.98] transition-transform duration-150"
      >
        <div
          ref={rockWrapperRef}
          className="w-full h-full will-change-transform"
          style={{ transformOrigin: '50% 68%' }}
        >
          <svg
            viewBox="0 0 210 246"
            className="w-full h-auto overflow-visible transition-[filter] duration-500"
            style={{
              filter: `drop-shadow(0 18px 34px ${palette.shadowRgba})`,
            }}
            aria-hidden="true"
          >
            <defs>
              {/* Dynamic 3-stop reagent liquid gradient */}
              <linearGradient id="ptmReagentMainGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop
                  offset="0%"
                  stopColor={palette.lightHex}
                  stopOpacity="0.96"
                  className="ptm-reagent-transition"
                />
                <stop
                  offset="45%"
                  stopColor={palette.baseHex}
                  stopOpacity="0.97"
                  className="ptm-reagent-transition"
                />
                <stop
                  offset="100%"
                  stopColor={palette.deepHex}
                  stopOpacity="0.99"
                  className="ptm-reagent-transition"
                />
              </linearGradient>

              {/* Secondary back-wave gradient for realistic liquid depth */}
              <linearGradient id="ptmReagentBackGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop
                  offset="0%"
                  stopColor={palette.baseHex}
                  stopOpacity="0.62"
                  className="ptm-reagent-transition"
                />
                <stop
                  offset="100%"
                  stopColor={palette.deepHex}
                  stopOpacity="0.88"
                  className="ptm-reagent-transition"
                />
              </linearGradient>

              {/* Crisp laboratory glass reflections */}
              <linearGradient id="ptmFlaskGlassSheenLeft" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
                <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="ptmFlaskGlassSheenRight" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.24" />
              </linearGradient>

              {/* Soft Gaussian filter for rising chemical vapor wisps */}
              <filter id="ptmFlaskVaporBlur" x="-80%" y="-260%" width="260%" height="460%">
                <feGaussianBlur stdDeviation="5.5" />
              </filter>

              {/* Clipped interior cavity of the Erlenmeyer flask */}
              <clipPath id="ptmFlaskInteriorClip">
                <path d="M 85 24 L 125 24 L 125 80 L 178 192 Q 186 210 167 218 L 43 218 Q 24 210 32 192 L 85 80 Z" />
              </clipPath>
            </defs>

            {/* Layer 1: Rising Chemical Vapor / Smoke Wisps emerging from the flask mouth */}
            <g filter="url(#ptmFlaskVaporBlur)" className="pointer-events-none">
              {vaporWisps.map((wisp) => (
                <ellipse
                  key={wisp.id}
                  cx={wisp.cx}
                  cy={wisp.cy}
                  rx={wisp.rx}
                  ry={wisp.ry}
                  className="ptm-vapor-wisp"
                  style={
                    {
                      '--vapor-start-color': wisp.startColor,
                      '--vapor-dx': `${wisp.dx.toFixed(1)}px`,
                      '--vapor-scale': wisp.scale.toFixed(2),
                      '--vapor-duration': `${wisp.durationSec.toFixed(2)}s`,
                      '--vapor-delay': `${wisp.delayMs}ms`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </g>

            {/* Layer 2: Soft dynamic reagent aura behind flask base */}
            <ellipse
              cx="105"
              cy="180"
              rx="72"
              ry="34"
              fill={palette.glowRgba}
              className="ptm-reagent-transition"
            />

            {/* Layer 3: Borosilicate glass flask body */}
            <path
              d="M 83 22 L 127 22 L 127 79 L 181 193 Q 190 214 168 222 L 42 222 Q 20 214 29 193 L 83 79 Z"
              fill="rgba(12, 14, 24, 0.78)"
              stroke="rgba(244, 241, 234, 0.48)"
              strokeWidth="2.5"
            />

            {/* Layer 4: Clipped dual-wave sloshing liquid + foam meniscus + rising bubbles */}
            <g clipPath="url(#ptmFlaskInteriorClip)">
              {/* Back overlapping wave for depth */}
              <path
                ref={backWaveRef}
                d={initialWaves.backWavePath}
                fill="url(#ptmReagentBackGrad)"
              />

              {/* Front main liquid body */}
              <path
                ref={frontWaveRef}
                d={initialWaves.frontWavePath}
                fill="url(#ptmReagentMainGrad)"
              />

              {/* Bright top foam / meniscus highlight rim */}
              <path
                ref={foamRimRef}
                d={initialWaves.foamRimPath}
                fill="none"
                stroke={palette.meniscusHex}
                strokeWidth={isSwirling ? '3.4' : '2.6'}
                strokeLinecap="round"
                strokeOpacity={isSwirling ? '0.94' : '0.8'}
                className="ptm-reagent-transition"
              />

              {/* Detailed rising bubbles of varying sizes and speeds */}
              {FLASK_BUBBLES.map((b, idx) => (
                <g
                  key={idx}
                  className="ptm-bubble"
                  style={
                    {
                      '--bubble-duration': `${(
                        b.durationSec * (isSwirling ? 0.56 : 1)
                      ).toFixed(2)}s`,
                      '--bubble-delay': `${b.delaySec}s`,
                      '--bubble-drift': `${b.driftPx}px`,
                    } as React.CSSProperties
                  }
                >
                  <circle
                    cx={b.cx}
                    cy={b.cy}
                    r={b.r}
                    fill={palette.bubbleHex}
                    fillOpacity={b.opacity * 0.42}
                    stroke={palette.bubbleHex}
                    strokeOpacity={b.opacity}
                    strokeWidth="0.9"
                    className="ptm-reagent-transition"
                  />
                  {/* Tiny bubble specular glint */}
                  <circle
                    cx={b.cx - b.r * 0.32}
                    cy={b.cy - b.r * 0.32}
                    r={Math.max(0.7, b.r * 0.28)}
                    fill="#FFFFFF"
                    fillOpacity="0.85"
                  />
                </g>
              ))}
            </g>

            {/* Layer 5: Crisp glass specular reflections */}
            <path
              d="M 90 32 L 90 81 L 44 188 Q 39 200 48 206"
              fill="none"
              stroke="url(#ptmFlaskGlassSheenLeft)"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <path
              d="M 96 38 L 96 80 L 56 177"
              fill="none"
              stroke="rgba(255, 255, 255, 0.16)"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M 121 34 L 121 80 L 166 184 Q 170 194 162 201"
              fill="none"
              stroke="url(#ptmFlaskGlassSheenRight)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Bottom curved base sheen */}
            <path
              d="M 54 213 Q 105 218 156 213"
              fill="none"
              stroke="rgba(255, 255, 255, 0.22)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Layer 6: Volumetric graduation ticks & ml labels */}
            <g stroke="rgba(244, 241, 234, 0.52)" strokeWidth="1.35" strokeLinecap="round">
              <line x1="130" y1="120" x2="144" y2="120" />
              <line x1="135" y1="133" x2="145" y2="133" strokeOpacity="0.34" />
              <line x1="136" y1="146" x2="152" y2="146" />
              <line x1="141" y1="159" x2="152" y2="159" strokeOpacity="0.34" />
              <line x1="142" y1="172" x2="160" y2="172" />
              <line x1="147" y1="185" x2="158" y2="185" strokeOpacity="0.34" />
              <line x1="148" y1="198" x2="164" y2="198" />
            </g>
            <g
              fill="rgba(244, 241, 234, 0.62)"
              fontFamily="JetBrains Mono, monospace"
              fontSize="7.5"
              fontWeight="600"
              textAnchor="end"
            >
              <text x="126" y="122.5">150</text>
              <text x="132" y="148.5">100</text>
              <text x="138" y="174.5">50</text>
              <text x="143" y="200.5" fontSize="6.5" fillOpacity="0.72">
                mL
              </text>
            </g>

            {/* Layer 7: Flask neck mouth & glass collar rim */}
            <ellipse
              cx="105"
              cy="19"
              rx="22"
              ry="3.6"
              fill="rgba(5, 6, 11, 0.72)"
              stroke="rgba(244, 241, 234, 0.45)"
              strokeWidth="1.2"
            />
            <rect
              x="76"
              y="14"
              width="58"
              height="10"
              rx="5"
              fill="#1E202C"
              stroke="rgba(244, 241, 234, 0.58)"
              strokeWidth="2"
            />
            <line
              x1="84"
              y1="17.5"
              x2="122"
              y2="17.5"
              stroke="rgba(255, 255, 255, 0.34)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </button>
    </div>
  );
};
