import React, { useEffect, useState } from 'react';
import { computeStomachPhGaugeMetrics } from './everydayReactionsData';

interface EverydayReactionCanvas2DProps {
  reactionId: string;
  progress: number; // 0..1
  isPlaying: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function lerpColorHex(hexA: string, hexB: string, t: number): string {
  const k = clamp01(t);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * k);
  return `rgb(${r}, ${g}, ${bl})`;
}

export const EverydayReactionCanvas2D: React.FC<EverydayReactionCanvas2DProps> = ({
  reactionId,
  progress,
  isPlaying,
}) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTick((prev) => (prev + dt * (isPlaying ? 1.55 : 0.65)) % 1000);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const p = clamp01(progress);

  return (
    <div className="relative w-full h-full bg-[#07080F] select-none overflow-hidden flex items-center justify-center">
      <svg
        viewBox="0 0 760 380"
        className="w-full h-full max-h-[380px]"
        role="img"
        aria-label={`Simulasi 2D reaksi ${reactionId}`}
      >
        <defs>
          <radialGradient id="stageGlow" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#141B30" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#07080F" stopOpacity="1" />
          </radialGradient>
          <linearGradient id="glassBeakerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.30" />
            <stop offset="50%" stopColor="#CBD5E1" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.32" />
          </linearGradient>
          <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="1" />
            <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="atpGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="1" />
            <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle lab bench backdrop */}
        <rect x="0" y="0" width="760" height="380" fill="url(#stageGlow)" />
        <line x1="24" y1="344" x2="736" y2="344" stroke="rgba(255,255,255,0.10)" strokeWidth="1.5" />

        {reactionId === 'photosynthesis' && <PhotosynthesisDiagram p={p} t={tick} />}
        {reactionId === 'cellular_respiration' && <CellularRespirationDiagram p={p} t={tick} />}
        {reactionId === 'antacid_stomach' && <AntacidStomachDiagram p={p} t={tick} />}
        {reactionId === 'yeast_fermentation' && <YeastFermentationDiagram p={p} t={tick} />}
        {reactionId === 'saponification' && <SaponificationDiagram p={p} t={tick} />}
        {reactionId === 'voltaic_cell' && <VoltaicCellDiagram p={p} t={tick} />}
        {reactionId === 'bleach_stain' && <BleachStainDiagram p={p} t={tick} />}
        {reactionId === 'acid_rain' && <AcidRainDiagram p={p} t={tick} />}
        {reactionId === 'ozone_formation' && <OzoneFormationDiagram p={p} t={tick} />}
        {reactionId === 'water_chlorination' && <WaterChlorinationDiagram p={p} t={tick} />}
      </svg>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 1. FOTOSINTESIS TUMBUHAN                                                   */
/* -------------------------------------------------------------------------- */
const PhotosynthesisDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const leafColor = lerpColorHex('#15803D', '#22C55E', p);
  const glucoseCount = Math.round(lerp(0, 4, Math.max(0, (p - 0.25) / 0.75)));

  return (
    <g>
      {/* Sun + animated photon rays */}
      <circle cx="110" cy="78" r={36 + Math.sin(t * 2.4) * 3} fill="url(#sunGlow)" />
      <circle cx="110" cy="78" r="22" fill="#FDE047" />
      <text x="110" y="122" textAnchor="middle" fill="#FDE047" fontSize="11" fontWeight="700">
        Foton Cahaya
      </text>

      {[0, 1, 2, 3].map((idx) => {
        const flow = (t * 0.65 + idx * 0.25) % 1;
        const x1 = lerp(136, 300, flow);
        const y1 = lerp(90 + idx * 8, 175 + idx * 10, flow);
        return (
          <g key={`ray-${idx}`} opacity={0.35 + p * 0.65}>
            <line
              x1={x1}
              y1={y1}
              x2={x1 + 22}
              y2={y1 + 11}
              stroke="#FDE047"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx={x1 + 22} cy={y1 + 11} r="3" fill="#FEF08A" />
          </g>
        );
      })}

      {/* Stylized Leaf + Chloroplast Thylakoid Stacks */}
      <path
        d="M 240 245 C 265 130, 420 105, 510 175 C 460 278, 325 292, 240 245 Z"
        fill={leafColor}
        fillOpacity="0.88"
        stroke="#86EFAC"
        strokeWidth="2"
      />
      <path d="M 218 262 Q 355 215 495 178" fill="none" stroke="#BBF7D0" strokeWidth="2.5" />
      {/* Chloroplasts inside */}
      {[
        { cx: 342, cy: 180 },
        { cx: 396, cy: 205 },
        { cx: 432, cy: 170 },
      ].map((c, idx) => (
        <g key={`chloro-${idx}`}>
          <ellipse
            cx={c.cx}
            cy={c.cy}
            rx="22"
            ry="13"
            fill="#065F46"
            stroke="#4ADE80"
            strokeWidth="1.2"
          />
          <rect x={c.cx - 12} y={c.cy - 6} width="10" height="3.5" rx="1.5" fill="#86EFAC" />
          <rect x={c.cx - 12} y={c.cy - 1} width="10" height="3.5" rx="1.5" fill="#86EFAC" />
          <rect x={c.cx + 2} y={c.cy - 4} width="10" height="3.5" rx="1.5" fill="#86EFAC" />
          <rect x={c.cx + 2} y={c.cy + 1} width="10" height="3.5" rx="1.5" fill="#86EFAC" />
        </g>
      ))}
      <text x="378" y="255" textAnchor="middle" fill="#DCFCE7" fontSize="11" fontWeight="700">
        Kloroplas (Klorofil)
      </text>

      {/* Incoming CO2 molecules (left-bottom) */}
      {[0, 1, 2].map((i) => {
        const flow = (t * 0.55 + i * 0.33) % 1;
        const cx = lerp(75, 278, flow);
        const cy = lerp(215 + i * 26, 200 + i * 14, flow);
        const alpha = 1 - p * 0.3;
        return (
          <g key={`co2-${i}`} opacity={alpha}>
            <circle cx={cx - 8} cy={cy} r="4.5" fill="#EF4444" />
            <circle cx={cx} cy={cy} r="5.5" fill="#94A3B8" />
            <circle cx={cx + 8} cy={cy} r="4.5" fill="#EF4444" />
          </g>
        );
      })}
      <text x="95" y="294" textAnchor="middle" fill="#94A3B8" fontSize="11" fontWeight="700">
        6CO₂ Masuk
      </text>

      {/* Incoming H2O from stem bottom */}
      {[0, 1, 2].map((i) => {
        const flow = (t * 0.5 + i * 0.33) % 1;
        const cx = lerp(210, 265, flow);
        const cy = lerp(332, 245, flow);
        return (
          <g key={`h2o-${i}`} opacity={0.85}>
            <circle cx={cx} cy={cy} r="5" fill="#38BDF8" />
            <circle cx={cx - 5} cy={cy + 4} r="2.8" fill="#E0F2FE" />
            <circle cx={cx + 5} cy={cy + 4} r="2.8" fill="#E0F2FE" />
          </g>
        );
      })}
      <text x="206" y="362" textAnchor="middle" fill="#38BDF8" fontSize="11" fontWeight="700">
        6H₂O dari Akar
      </text>

      {/* Outgoing O2 Bubbles (top right) */}
      {[0, 1, 2, 3, 4].map((i) => {
        const active = Math.max(0, (p - 0.12) / 0.88);
        const flow = (t * 0.65 + i * 0.2) % 1;
        const cx = lerp(472, 668, flow);
        const cy = lerp(155 - (i % 2) * 14, 66 + (i % 3) * 26, flow);
        return (
          <g key={`o2-${i}`} opacity={active * (1 - flow * 0.2)}>
            <circle cx={cx - 5} cy={cy} r="5.5" fill="#38BDF8" stroke="#BAE6FD" strokeWidth="1.2" />
            <circle cx={cx + 5} cy={cy} r="5.5" fill="#38BDF8" stroke="#BAE6FD" strokeWidth="1.2" />
          </g>
        );
      })}
      <text x="646" y="138" textAnchor="middle" fill="#7DD3FC" fontSize="12" fontWeight="700">
        6O₂ Dilepaskan
      </text>

      {/* Produced Glucose Hexagons (bottom right) */}
      <g>
        <rect
          x="546"
          y="206"
          width="184"
          height="112"
          rx="12"
          fill="#0F172A"
          stroke="rgba(255,255,255,0.12)"
        />
        <text x="638" y="228" textAnchor="middle" fill="#FDE047" fontSize="11" fontWeight="700">
          Glukosa Terbentuk (C₆H₁₂O₆)
        </text>
        {[0, 1, 2, 3].map((i) => {
          const visible = i < glucoseCount;
          const hx = 582 + (i % 2) * 108;
          const hy = 258 + Math.floor(i / 2) * 38;
          return (
            <g key={`glu-${i}`} opacity={visible ? 1 : 0.16}>
              <polygon
                points={`${hx - 14},${hy} ${hx - 7},${hy - 12} ${hx + 7},${hy - 12} ${hx + 14},${hy} ${hx + 7},${hy + 12} ${hx - 7},${hy + 12}`}
                fill={visible ? '#F59E0B' : '#334155'}
                fillOpacity="0.3"
                stroke={visible ? '#FBBF24' : '#475569'}
                strokeWidth="2"
              />
              <text x={hx} y={hy + 3.5} textAnchor="middle" fill="#FEF3C7" fontSize="9" fontWeight="700">
                C₆
              </text>
            </g>
          );
        })}
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. RESPIRASI SELULER                                                       */
/* -------------------------------------------------------------------------- */
const CellularRespirationDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const atpProduced = Math.round(p * 38);

  return (
    <g>
      {/* Mitochondrion Outer + Cristae Inner Membrane */}
      <rect
        x="212"
        y="96"
        width="336"
        height="182"
        rx="90"
        fill="#7C2D12"
        fillOpacity="0.45"
        stroke="#F97316"
        strokeWidth="3"
      />
      <path
        d="M 255 186 C 255 130, 290 130, 290 175 C 290 218, 326 218, 326 170 C 326 126, 366 126, 366 182 C 366 226, 408 226, 408 168 C 408 128, 448 128, 448 182 C 448 222, 502 222, 502 184"
        fill="none"
        stroke="#FDBA74"
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.85"
      />
      <text x="380" y="76" textAnchor="middle" fill="#FDBA74" fontSize="13" fontWeight="700">
        Mitokondria · Siklus Krebs &amp; Fosforilasi Oksidatif
      </text>

      {/* Incoming Glucose + O2 on Left */}
      {[0, 1].map((i) => {
        const flow = (t * 0.55 + i * 0.5) % 1;
        const x = lerp(64, 224, flow);
        const y = 148 + i * 68;
        return (
          <g key={`resp-in-${i}`} opacity={1 - p * 0.25}>
            {i === 0 ? (
              <>
                <polygon
                  points={`${x - 14},${y} ${x - 7},${y - 12} ${x + 7},${y - 12} ${x + 14},${y} ${x + 7},${y + 12} ${x - 7},${y + 12}`}
                  fill="#F59E0B"
                  fillOpacity="0.35"
                  stroke="#FBBF24"
                  strokeWidth="2"
                />
                <text x={x} y={y + 3.5} textAnchor="middle" fill="#FEF3C7" fontSize="8.5" fontWeight="700">
                  C₆
                </text>
              </>
            ) : (
              <>
                <circle cx={x - 6} cy={y} r="6.5" fill="#38BDF8" />
                <circle cx={x + 6} cy={y} r="6.5" fill="#38BDF8" />
              </>
            )}
          </g>
        );
      })}
      <text x="92" y="122" textAnchor="middle" fill="#FBBF24" fontSize="11" fontWeight="700">
        C₆H₁₂O₆ Masuk
      </text>
      <text x="92" y="250" textAnchor="middle" fill="#7DD3FC" fontSize="11" fontWeight="700">
        6O₂ Masuk
      </text>

      {/* Glowing ATP Energy Bursts inside & radiating */}
      {[
        { x: 310, y: 158 },
        { x: 380, y: 196 },
        { x: 452, y: 156 },
        { x: 382, y: 312 },
      ].map((pt, idx) => {
        const active = clamp01((p - idx * 0.16) / 0.35);
        const pulse = 1 + Math.sin(t * 4 + idx) * 0.12;
        return (
          <g key={`atp-${idx}`} opacity={active}>
            <circle cx={pt.x} cy={pt.y} r={24 * pulse} fill="url(#atpGlow)" />
            <circle cx={pt.x} cy={pt.y} r="14" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.5" />
            <text x={pt.x} y={pt.y + 4} textAnchor="middle" fill="#09090D" fontSize="9.5" fontWeight="800">
              ATP
            </text>
          </g>
        );
      })}

      {/* Live ATP Counter */}
      <rect x="278" y="330" width="204" height="32" rx="8" fill="#171923" stroke="#F59E0B" strokeOpacity="0.45" />
      <text x="380" y="351" textAnchor="middle" fill="#FEF08A" fontSize="13" fontWeight="800" fontFamily="monospace">
        Energi Dihasilkan: ~{atpProduced} ATP
      </text>

      {/* Outgoing CO2 & H2O on Right */}
      {[0, 1, 2].map((i) => {
        const active = clamp01((p - 0.15) / 0.85);
        const flow = (t * 0.6 + i * 0.33) % 1;
        const x = lerp(548, 706, flow);
        const y = i < 2 ? 132 + i * 44 : 238;
        return (
          <g key={`resp-out-${i}`} opacity={active}>
            {i < 2 ? (
              <>
                <circle cx={x - 7} cy={y} r="4.5" fill="#EF4444" />
                <circle cx={x} cy={y} r="5.5" fill="#94A3B8" />
                <circle cx={x + 7} cy={y} r="4.5" fill="#EF4444" />
              </>
            ) : (
              <>
                <circle cx={x} cy={y} r="5.5" fill="#38BDF8" />
                <circle cx={x - 5} cy={y + 5} r="3" fill="#E0F2FE" />
                <circle cx={x + 5} cy={y + 5} r="3" fill="#E0F2FE" />
              </>
            )}
          </g>
        );
      })}
      <text x="660" y="108" textAnchor="middle" fill="#CBD5E1" fontSize="11" fontWeight="700">
        6CO₂ Keluar
      </text>
      <text x="660" y="274" textAnchor="middle" fill="#7DD3FC" fontSize="11" fontWeight="700">
        6H₂O Keluar
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. OBAT MAAG (ANTASIDA) + ASAM LAMBUNG                                     */
/* -------------------------------------------------------------------------- */
const AntacidStomachDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const gauge = computeStomachPhGaugeMetrics(p);
  const phValue = gauge.ph;
  const acidFill = lerpColorHex('#EF4444', '#22C55E', p);
  const needleAngleDeg = gauge.needleAngleDeg; // -82° (pH 2.0) -> 0° (pH 4.5) -> +82° (pH 7.0)
  const tabletScale = lerp(1, 0.12, p);

  return (
    <g>
      {/* Stomach silhouette container */}
      <path
        d="M 195 56 L 236 56 L 242 112 C 332 104, 386 158, 378 236 C 370 304, 294 334, 206 322 C 132 312, 92 256, 108 190 C 122 132, 182 128, 195 110 Z"
        fill="#1E1B2E"
        stroke="#FDA4AF"
        strokeWidth="3"
      />

      {/* Stomach Acid Liquid Pool */}
      <path
        d="M 118 226 C 176 218, 286 226, 372 222 C 368 296, 294 326, 208 316 C 142 308, 110 268, 118 226 Z"
        fill={acidFill}
        fillOpacity="0.48"
      />

      {/* Dissolving Antacid Tablets */}
      {[
        { cx: 215, cy: lerp(96, 268, Math.min(1, p * 2.2)) },
        { cx: 256, cy: lerp(118, 280, Math.min(1, p * 1.9)) },
      ].map((tab, i) => (
        <g
          key={`tab-${i}`}
          transform={`translate(${tab.cx}, ${tab.cy}) scale(${tabletScale})`}
          opacity={p < 0.94 ? 1 : 0.15}
        >
          <ellipse cx="0" cy="0" rx="22" ry="11" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="2" />
          <text x="0" y="3" textAnchor="middle" fill="#0F172A" fontSize="8" fontWeight="800">
            Mg(OH)₂
          </text>
        </g>
      ))}

      {/* H+ ions being neutralized into H2O */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const bx = 148 + i * 38;
        const by = 252 + Math.sin(t * 2.5 + i * 1.3) * 14;
        const neutralized = p > 0.18 + i * 0.12;
        return (
          <g key={`ion-${i}`}>
            <circle
              cx={bx}
              cy={by}
              r="11"
              fill={neutralized ? '#38BDF8' : '#EF4444'}
              fillOpacity="0.88"
            />
            <text x={bx} y={by + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
              {neutralized ? 'H₂O' : 'H⁺'}
            </text>
          </g>
        );
      })}

      {/* Live pH Gauge Card on Right */}
      <g transform="translate(565, 196)">
        <rect x="-130" y="-128" width="260" height="248" rx="16" fill="#0F1422" stroke="rgba(255,255,255,0.14)" />
        <text x="0" y="-98" textAnchor="middle" fill="#E2E8F0" fontSize="13" fontWeight="700">
          Indikator pH Lambung
        </text>

        {/* pH Semicircular Arc centered at (0, 18), R = 88: -82° (red) -> 0° (yellow) -> +82° (green) */}
        <path d="M -87.1 5.7 A 88 88 0 0 1 -46.6 -56.6" fill="none" stroke="#EF4444" strokeWidth="14" strokeLinecap="round" />
        <path d="M -46.6 -56.6 A 88 88 0 0 1 46.6 -56.6" fill="none" stroke="#F59E0B" strokeWidth="14" />
        <path d="M 46.6 -56.6 A 88 88 0 0 1 87.1 5.7" fill="none" stroke="#22C55E" strokeWidth="14" strokeLinecap="round" />

        {/* Scale labels */}
        <text x="-94" y="32" textAnchor="middle" fill="#FCA5A5" fontSize="10" fontWeight="700">
          pH 2 (Asam)
        </text>
        <text x="0" y="-76" textAnchor="middle" fill="#FDE047" fontSize="10" fontWeight="700">
          pH 4,5
        </text>
        <text x="90" y="32" textAnchor="middle" fill="#86EFAC" fontSize="10" fontWeight="700">
          pH 7 (Netral)
        </text>

        {/* Needle */}
        <g transform={`translate(0, 18) rotate(${needleAngleDeg})`}>
          <line x1="0" y1="0" x2="0" y2="-70" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="0" cy="0" r="7" fill="#FF8733" />
        </g>

        <text
          x="0"
          y="72"
          textAnchor="middle"
          fill={acidFill}
          fontSize="24"
          fontWeight="800"
          fontFamily="monospace"
        >
          pH {phValue.toFixed(1)}
        </text>
        <text x="0" y="96" textAnchor="middle" fill="#94A3B8" fontSize="11">
          {gauge.statusId}
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. FERMENTASI GULA OLEH RAGI                                               */
/* -------------------------------------------------------------------------- */
const YeastFermentationDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const balloonRx = lerp(18, 66, p);
  const balloonRy = lerp(12, 54, p);
  const balloonCy = 128 - balloonRy;

  return (
    <g>
      {/* Inflating CO2 Balloon on flask neck */}
      <ellipse
        cx="275"
        cy={balloonCy}
        rx={balloonRx}
        ry={balloonRy}
        fill="#F59E0B"
        fillOpacity={0.28 + p * 0.55}
        stroke="#FBBF24"
        strokeWidth="2.5"
      />
      <text
        x="275"
        y={balloonCy + 4}
        textAnchor="middle"
        fill="#FEF3C7"
        fontSize={lerp(9, 14, p)}
        fontWeight="800"
      >
        CO₂ {Math.round(p * 100)}%
      </text>

      {/* Erlenmeyer Flask Body */}
      <path
        d="M 253 128 L 297 128 L 297 180 L 368 318 C 374 330, 366 340, 352 340 L 198 340 C 184 340, 176 330, 182 318 L 253 180 Z"
        fill="url(#glassBeakerGrad)"
        stroke="#CBD5E1"
        strokeWidth="2.5"
      />

      {/* Fermenting Sugar-Yeast Broth */}
      <path
        d="M 218 248 L 332 248 L 365 318 C 370 328, 363 336, 350 336 L 200 336 C 187 336, 180 328, 185 318 Z"
        fill={lerpColorHex('#FDE68A', '#D97706', p)}
        fillOpacity="0.62"
      />

      {/* Rising CO2 Bubbles inside flask */}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const flow = (t * 0.8 + i * 0.15) % 1;
        const bx = 240 + ((i * 19) % 72);
        const by = lerp(322, 134, flow);
        return (
          <circle
            key={`ferm-b-${i}`}
            cx={bx}
            cy={by}
            r={3 + (i % 3)}
            fill="#FEF08A"
            opacity={0.18 + p * 0.78}
          />
        );
      })}

      {/* Yeast Cells in Broth */}
      {[
        { x: 235, y: 298 },
        { x: 274, y: 312 },
        { x: 312, y: 294 },
        { x: 262, y: 276 },
      ].map((yCell, i) => (
        <g key={`yeast-${i}`}>
          <ellipse
            cx={yCell.x + Math.sin(t * 2 + i) * 3}
            cy={yCell.y}
            rx="11"
            ry="7.5"
            fill="#FEF3C7"
            stroke="#B45309"
            strokeWidth="1.5"
          />
          <circle cx={yCell.x + 8 + Math.sin(t * 2 + i) * 3} cy={yCell.y - 4} r="3.5" fill="#FDE68A" />
        </g>
      ))}

      {/* Molecular Conversion Card on Right */}
      <g transform="translate(565, 195)">
        <rect x="-148" y="-120" width="296" height="236" rx="14" fill="#0F1422" stroke="rgba(255,255,255,0.12)" />
        <text x="0" y="-92" textAnchor="middle" fill="#FDE68A" fontSize="13" fontWeight="700">
          Metabolisme Anaerob Ragi
        </text>
        <text x="0" y="-68" textAnchor="middle" fill="#94A3B8" fontSize="11">
          Glukosa → 2 Etanol + 2 Gas CO₂
        </text>

        {/* Progress bars for Reactant vs Products */}
        <text x="-120" y="-32" fill="#FBBF24" fontSize="11" fontWeight="700">
          Glukosa (C₆H₁₂O₆)
        </text>
        <rect x="-120" y="-22" width="240" height="12" rx="6" fill="#1E293B" />
        <rect x="-120" y="-22" width={Math.max(6, (1 - p) * 240)} height="12" rx="6" fill="#F59E0B" />

        <text x="-120" y="18" fill="#38BDF8" fontSize="11" fontWeight="700">
          Etanol (2C₂H₅OH)
        </text>
        <rect x="-120" y="28" width="240" height="12" rx="6" fill="#1E293B" />
        <rect x="-120" y="28" width={Math.max(4, p * 240)} height="12" rx="6" fill="#38BDF8" />

        <text x="-120" y="68" fill="#A3E635" fontSize="11" fontWeight="700">
          Gas Karbon Dioksida (2CO₂↑)
        </text>
        <rect x="-120" y="78" width="240" height="12" rx="6" fill="#1E293B" />
        <rect x="-120" y="78" width={Math.max(4, p * 240)} height="12" rx="6" fill="#A3E635" />
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. PEMBUATAN SABUN (SAPONIFIKASI)                                          */
/* -------------------------------------------------------------------------- */
const SaponificationDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const cleave = clamp01((p - 0.12) / 0.55);
  const micelleFormation = clamp01((p - 0.5) / 0.5);

  return (
    <g>
      {/* Left: Triglyceride being cleaved by 3 NaOH */}
      <g transform="translate(86, 98)">
        <text x="115" y="-26" textAnchor="middle" fill="#F472B6" fontSize="12" fontWeight="700">
          Pemutusan Ester oleh 3NaOH
        </text>

        {/* Glycerol Backbone */}
        <rect
          x={lerp(24, 6, cleave)}
          y="16"
          width="34"
          height="156"
          rx="10"
          fill="#38BDF8"
          fillOpacity="0.28"
          stroke="#38BDF8"
          strokeWidth="2"
        />
        <text x={lerp(41, 23, cleave)} y="98" textAnchor="middle" fill="#E0F2FE" fontSize="10" fontWeight="700">
          Gliserol
        </text>

        {/* 3 Fatty Acid Chains detaching */}
        {[0, 1, 2].map((row) => {
          const y = 44 + row * 50;
          const shiftX = lerp(58, 122, cleave);
          return (
            <g key={`chain-${row}`}>
              {/* Ester bond line fading as cleaved */}
              <line
                x1={lerp(58, 40, cleave)}
                y1={y}
                x2={shiftX}
                y2={y}
                stroke="#F59E0B"
                strokeWidth="3"
                strokeDasharray={cleave > 0.3 ? '4 4' : 'none'}
                opacity={1 - cleave * 0.85}
              />

              {/* OH- ion attacking bond */}
              <g opacity={cleave < 0.9 ? 0.95 : 0.25}>
                <circle
                  cx={lerp(90, 68, cleave)}
                  cy={y - 16 + Math.sin(t * 3 + row) * 2}
                  r="10"
                  fill="#EC4899"
                />
                <text
                  x={lerp(90, 68, cleave)}
                  y={y - 13 + Math.sin(t * 3 + row) * 2}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="7.5"
                  fontWeight="800"
                >
                  OH⁻
                </text>
              </g>

              {/* Polar Head (COO-Na+) + Hydrophobic Zigzag Tail */}
              <circle cx={shiftX + 10} cy={y} r="10" fill="#EC4899" stroke="#FBCFE8" strokeWidth="1.5" />
              <path
                d={`M ${shiftX + 20} ${y} l 12 -8 l 12 16 l 12 -16 l 12 16 l 12 -8`}
                fill="none"
                stroke="#FBBF24"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}
      </g>

      {/* Center Reaction Arrow */}
      <g opacity={0.45 + p * 0.55}>
        <line x1="346" y1="190" x2="410" y2="190" stroke="#F472B6" strokeWidth="3" />
        <polygon points="410,183 424,190 410,197" fill="#F472B6" />
      </g>

      {/* Right: Soap Micelle trapping Grease Droplet */}
      <g transform="translate(568, 192)">
        <text x="0" y="-122" textAnchor="middle" fill="#FBCFE8" fontSize="12" fontWeight="700">
          Pembentukan Misel Sabun
        </text>
        {/* Central oil/grease core */}
        <circle
          cx="0"
          cy="0"
          r={lerp(14, 34, micelleFormation)}
          fill="#F59E0B"
          fillOpacity="0.6"
          stroke="#FDE047"
          strokeWidth="2"
        />
        <text x="0" y="4" textAnchor="middle" fill="#FEF3C7" fontSize="10" fontWeight="800">
          Minyak
        </text>

        {/* 10 Amphiphilic Soap Molecules arranging radially */}
        {Array.from({ length: 10 }).map((_, idx) => {
          const angle = (idx / 10) * Math.PI * 2 + t * 0.25;
          const outerR = lerp(115, 76, micelleFormation);
          const innerR = lerp(82, 40, micelleFormation);
          const hx = Math.cos(angle) * outerR;
          const hy = Math.sin(angle) * outerR;
          const tx = Math.cos(angle) * innerR;
          const ty = Math.sin(angle) * innerR;
          return (
            <g key={`mic-${idx}`} opacity={0.25 + micelleFormation * 0.75}>
              <line x1={hx} y1={hy} x2={tx} y2={ty} stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
              <circle cx={hx} cy={hy} r="8" fill="#EC4899" stroke="#FBCFE8" strokeWidth="1.5" />
            </g>
          );
        })}

        <text x="0" y="114" textAnchor="middle" fill="#94A3B8" fontSize="10.5">
          Kepala hidrofilik (luar) · Ekor hidrofobik (ikat minyak)
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. BATERAI / SEL VOLTA (ELEKTROKIMIA)                                      */
/* -------------------------------------------------------------------------- */
const VoltaicCellDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const znWidth = lerp(24, 12, p);
  const cuWidth = lerp(24, 34, p);
  const bulbIntensity = clamp01(p * 1.4);

  return (
    <g>
      {/* Top Wire Circuit + Glowing Bulb */}
      <path d="M 192 128 L 192 54 L 568 54 L 568 128" fill="none" stroke="#94A3B8" strokeWidth="3.5" />

      {/* Moving Electron Particles along wire */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const flow = (t * 0.55 + i / 6) % 1;
        const ex = lerp(192, 568, flow);
        return (
          <g key={`elec-${i}`} opacity={bulbIntensity}>
            <circle cx={ex} cy="54" r="7" fill="#FACC15" />
            <text x={ex} y="57" textAnchor="middle" fill="#09090D" fontSize="8" fontWeight="800">
              e⁻
            </text>
          </g>
        );
      })}

      {/* Glowing Lightbulb & Voltmeter */}
      <g transform="translate(380, 54)">
        <circle cx="0" cy="-16" r={26 + bulbIntensity * 12} fill="url(#sunGlow)" opacity={bulbIntensity * 0.85} />
        <circle
          cx="0"
          cy="-16"
          r="16"
          fill={lerpColorHex('#334155', '#FEF08A', bulbIntensity)}
          stroke="#FDE047"
          strokeWidth="2"
        />
        <rect x="-8" y="-2" width="16" height="9" rx="2" fill="#64748B" />
        <rect x="-46" y="16" width="92" height="22" rx="6" fill="#0F172A" stroke="#FACC15" strokeOpacity="0.5" />
        <text x="0" y="31" textAnchor="middle" fill="#FEF08A" fontSize="11" fontWeight="800" fontFamily="monospace">
          E° = {(1.1 * Math.min(1, p * 2.5)).toFixed(2)} V
        </text>
      </g>

      {/* Salt Bridge U-Tube */}
      <path
        d="M 278 238 L 278 134 C 278 114, 294 108, 316 108 L 444 108 C 466 108, 482 114, 482 134 L 482 238"
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="16"
        strokeOpacity="0.28"
        strokeLinecap="round"
      />
      <text x="380" y="124" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontWeight="700">
        Jembatan Garam (KCl)
      </text>

      {/* Left Beaker: Zn Anode */}
      <rect x="122" y="168" width="184" height="162" rx="10" fill="url(#glassBeakerGrad)" stroke="#CBD5E1" strokeWidth="2" />
      <rect x="126" y="220" width="176" height="106" rx="6" fill="#94A3B8" fillOpacity="0.28" />
      <rect
        x={192 - znWidth / 2}
        y="128"
        width={znWidth}
        height="172"
        rx="4"
        fill="#CBD5E1"
        stroke="#F8FAFC"
        strokeWidth="1.5"
      />
      <text x="192" y="318" textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="700">
        Anoda Zn (−) · Menipis
      </text>

      {/* Right Beaker: Cu Cathode */}
      <rect x="454" y="168" width="184" height="162" rx="10" fill="url(#glassBeakerGrad)" stroke="#CBD5E1" strokeWidth="2" />
      <rect
        x="458"
        y="220"
        width="176"
        height="106"
        rx="6"
        fill="#0284C7"
        fillOpacity={lerp(0.65, 0.25, p)}
      />
      <rect
        x={568 - cuWidth / 2}
        y="128"
        width={cuWidth}
        height="172"
        rx="4"
        fill="#EA580C"
        stroke="#FDBA74"
        strokeWidth="1.5"
      />
      <text x="568" y="318" textAnchor="middle" fill="#FDBA74" fontSize="11" fontWeight="700">
        Katoda Cu (+) · Menebal
      </text>

      <text x="214" y="358" textAnchor="middle" fill="#94A3B8" fontSize="11">
        Zn → Zn²⁺ + 2e⁻ (Oksidasi)
      </text>
      <text x="546" y="358" textAnchor="middle" fill="#7DD3FC" fontSize="11">
        Cu²⁺ + 2e⁻ → Cu (Reduksi)
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. PEMUTIH PAKAIAN + NODA                                                  */
/* -------------------------------------------------------------------------- */
const BleachStainDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const stainOpacity = lerp(0.95, 0.04, p);

  return (
    <g>
      {/* Woven Fabric Grid */}
      <rect x="115" y="64" width="530" height="252" rx="16" fill="#E2E8F0" fillOpacity="0.92" stroke="#CBD5E1" strokeWidth="2" />
      {Array.from({ length: 12 }).map((_, i) => (
        <line
          key={`warp-${i}`}
          x1={145 + i * 44}
          y1="68"
          x2={145 + i * 44}
          y2="312"
          stroke="#CBD5E1"
          strokeWidth="2"
        />
      ))}
      {Array.from({ length: 6 }).map((_, i) => (
        <line
          key={`weft-${i}`}
          x1="120"
          y1={96 + i * 38}
          x2="640"
          y2={96 + i * 38}
          stroke="#CBD5E1"
          strokeWidth="2"
        />
      ))}

      {/* Central Stain Blob Fading Clean */}
      <ellipse cx="380" cy="190" rx="145" ry="84" fill="#7C2D12" opacity={stainOpacity * 0.55} />
      <ellipse cx="366" cy="184" rx="95" ry="56" fill="#991B1B" opacity={stainOpacity * 0.72} />

      {/* Conjugated Chromophore Bonds Breaking */}
      {[0, 1, 2, 3].map((idx) => {
        const cx = 295 + idx * 56;
        const cy = 186 + (idx % 2 === 0 ? -12 : 12);
        const broken = p > 0.2 + idx * 0.17;
        return (
          <g key={`chromo-${idx}`} opacity={broken ? 0.18 : 0.95}>
            <circle cx={cx - 12} cy={cy} r="7" fill="#DC2626" />
            <circle cx={cx + 12} cy={cy} r="7" fill="#9333EA" />
            {!broken ? (
              <>
                <line x1={cx - 6} y1={cy - 2.5} x2={cx + 6} y2={cy - 2.5} stroke="#1E293B" strokeWidth="2" />
                <line x1={cx - 6} y1={cy + 2.5} x2={cx + 6} y2={cy + 2.5} stroke="#1E293B" strokeWidth="2" />
              </>
            ) : (
              <line x1={cx - 4} y1={cy - 8} x2={cx + 4} y2={cy + 8} stroke="#0284C7" strokeWidth="2.5" />
            )}
          </g>
        );
      })}

      {/* ClO- Oxidizer Ions Sweeping Across */}
      {[0, 1, 2, 3, 4].map((i) => {
        const flow = clamp01(p * 1.15 - i * 0.08);
        const ix = lerp(140, 580, flow);
        const iy = 118 + i * 36 + Math.sin(t * 3 + i) * 7;
        return (
          <g key={`clo-${i}`} opacity={p > 0.04 ? 0.95 : 0.3}>
            <circle cx={ix} cy={iy} r="14" fill="#0284C7" stroke="#BAE6FD" strokeWidth="2" />
            <text x={ix} y={iy + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
              ClO⁻
            </text>
          </g>
        );
      })}

      <text x="380" y="346" textAnchor="middle" fill="#BAE6FD" fontSize="12" fontWeight="700">
        {p < 0.25
          ? 'Noda Kromofor Menyerap Cahaya Tampak'
          : p < 0.85
            ? 'Ion ClO⁻ Memutus Ikatan Rangkap Terkonjugasi'
            : 'Molekul Tak Berwarna · Kain Bersih Kembali'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. PEMBENTUKAN HUJAN ASAM                                                  */
/* -------------------------------------------------------------------------- */
const AcidRainDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const rainPh = lerp(5.6, 4.2, p);
  const cloudColor = lerpColorHex('#64748B', '#4D7C0F', p * 0.65);

  return (
    <g>
      {/* Factory Smokestack Left */}
      <rect x="76" y="256" width="110" height="86" fill="#1E293B" stroke="#475569" strokeWidth="2" />
      <polygon points="104,256 114,186 142,186 150,256" fill="#334155" stroke="#64748B" strokeWidth="2" />
      <text x="131" y="305" textAnchor="middle" fill="#CBD5E1" fontSize="10" fontWeight="700">
        Emisi SO₃
      </text>

      {/* Rising SO3 Gas Plume */}
      {[0, 1, 2, 3].map((i) => {
        const flow = (t * 0.45 + i * 0.25) % 1;
        const cx = lerp(128, 305, flow);
        const cy = lerp(178, 92, flow);
        return (
          <g key={`so3-${i}`} opacity={0.85 - flow * 0.25}>
            <circle cx={cx} cy={cy} r={12 + flow * 6} fill="#A3E635" fillOpacity="0.26" stroke="#A3E635" strokeWidth="1.5" />
            <text x={cx} y={cy + 3.5} textAnchor="middle" fill="#ECFCCB" fontSize="9" fontWeight="800">
              SO₃
            </text>
          </g>
        );
      })}

      {/* Acid Cloud Center-Right */}
      <g transform="translate(415, 92)">
        <circle cx="-64" cy="12" r="34" fill={cloudColor} />
        <circle cx="-22" cy="-6" r="44" fill={cloudColor} />
        <circle cx="34" cy="-2" r="40" fill={cloudColor} />
        <circle cx="76" cy="14" r="30" fill={cloudColor} />
        <rect x="-64" y="10" width="140" height="36" fill={cloudColor} />
        <text x="6" y="16" textAnchor="middle" fill="#F8FAFC" fontSize="12" fontWeight="800">
          {p > 0.35 ? 'SO₃ + H₂O → H₂SO₄' : 'Awan H₂O'}
        </text>
      </g>

      {/* Falling Acid Rain Droplets */}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const flow = (t * 0.9 + i * 0.14) % 1;
        const rx = 330 + i * 28;
        const ry = lerp(144, 330, flow);
        return (
          <g key={`drop-${i}`} opacity={0.18 + p * 0.82}>
            <path
              d={`M ${rx} ${ry - 8} Q ${rx + 6} ${ry + 2} ${rx} ${ry + 7} Q ${rx - 6} ${ry + 2} ${rx} ${ry - 8} Z`}
              fill={lerpColorHex('#38BDF8', '#A3E635', p)}
            />
          </g>
        );
      })}

      {/* Acid Rain pH Meter Box */}
      <g transform="translate(636, 250)">
        <rect x="-82" y="-56" width="164" height="114" rx="12" fill="#0F1422" stroke="rgba(255,255,255,0.14)" />
        <text x="0" y="-30" textAnchor="middle" fill="#94A3B8" fontSize="11" fontWeight="700">
          pH Air Hujan
        </text>
        <text
          x="0"
          y="10"
          textAnchor="middle"
          fill={lerpColorHex('#38BDF8', '#A3E635', p)}
          fontSize="26"
          fontWeight="800"
          fontFamily="monospace"
        >
          {rainPh.toFixed(1)}
        </text>
        <text x="0" y="38" textAnchor="middle" fill="#CBD5E1" fontSize="10.5">
          {p < 0.35 ? 'Hujan Normal' : 'Hujan Asam (H₂SO₄)'}
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. PEMBENTUKAN LAPISAN OZON                                                */
/* -------------------------------------------------------------------------- */
const OzoneFormationDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const ozoneShieldOpacity = lerp(0.12, 0.82, p);

  return (
    <g>
      {/* Stratospheric Curvature & Glowing O3 Protective Layer */}
      <path
        d="M 40 315 Q 380 222 720 315"
        fill="none"
        stroke="#0EA5E9"
        strokeWidth="28"
        opacity={ozoneShieldOpacity * 0.45}
      />
      <path
        d="M 40 315 Q 380 222 720 315"
        fill="none"
        stroke="#7DD3FC"
        strokeWidth="4"
        opacity={0.3 + ozoneShieldOpacity * 0.7}
      />
      <text x="380" y="330" textAnchor="middle" fill="#7DD3FC" fontSize="12" fontWeight="700">
        Lapisan Pelindung Ozon Stratosfer (O₃) · Efektivitas {Math.round(p * 100)}%
      </text>

      {/* Incoming UV-C Rays from Top */}
      {[180, 380, 580].map((ux, idx) => {
        const waveY = lerp(26, 138, (t * 0.7 + idx * 0.33) % 1);
        return (
          <g key={`uv-${idx}`}>
            <line
              x1={ux}
              y1="20"
              x2={ux}
              y2="132"
              stroke="#C084FC"
              strokeWidth="2.5"
              strokeDasharray="6 6"
              opacity="0.7"
            />
            <circle cx={ux} cy={waveY} r="5" fill="#E879F9" />
            <text x={ux + 16} y="42" fill="#E879F9" fontSize="10" fontWeight="800">
              UV
            </text>
          </g>
        );
      })}

      {/* O2 Splitting -> O radicals -> Combining into O3 Triplets */}
      {[0, 1, 2].map((idx) => {
        const cx = 180 + idx * 200;
        const split = clamp01((p - 0.1) / 0.4);
        const combine = clamp01((p - 0.52) / 0.48);

        return (
          <g key={`oz-${idx}`}>
            {combine < 0.5 ? (
              <>
                <circle
                  cx={cx - lerp(8, 28, split)}
                  cy={148 + Math.sin(t * 3 + idx) * 4}
                  r="10"
                  fill="#38BDF8"
                  stroke="#E0F2FE"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cx + lerp(8, 28, split)}
                  cy={148 - Math.sin(t * 3 + idx) * 4}
                  r="10"
                  fill="#38BDF8"
                  stroke="#E0F2FE"
                  strokeWidth="1.5"
                />
                <text x={cx} y="182" textAnchor="middle" fill="#BAE6FD" fontSize="10" fontWeight="700">
                  {split > 0.4 ? 'O• + O• Radikal' : 'O₂'}
                </text>
              </>
            ) : (
              <g transform={`translate(${cx}, ${lerp(154, 212, combine)})`}>
                <circle cx="-13" cy="6" r="10" fill="#0284C7" stroke="#BAE6FD" strokeWidth="1.8" />
                <circle cx="0" cy="-9" r="10" fill="#38BDF8" stroke="#BAE6FD" strokeWidth="1.8" />
                <circle cx="13" cy="6" r="10" fill="#0284C7" stroke="#BAE6FD" strokeWidth="1.8" />
                <text x="0" y="30" textAnchor="middle" fill="#E0F2FE" fontSize="11" fontWeight="800">
                  O₃
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 10. PENJERNIHAN AIR DENGAN KLORIN                                          */
/* -------------------------------------------------------------------------- */
const WaterChlorinationDiagram: React.FC<{ p: number; t: number }> = ({ p, t }) => {
  const waterTint = lerpColorHex('#365314', '#0284C7', p);
  const cleanPct = Math.round(p * 100);

  return (
    <g>
      {/* Water Treatment Tank */}
      <rect x="86" y="72" width="588" height="248" rx="14" fill="#0F172A" stroke="#64748B" strokeWidth="2.5" />
      <rect x="92" y="106" width="576" height="208" rx="10" fill={waterTint} fillOpacity="0.48" />

      {/* Chlorine Dosing Pipe Top Left */}
      <rect x="132" y="28" width="28" height="62" rx="4" fill="#475569" stroke="#94A3B8" strokeWidth="1.5" />
      <text x="208" y="54" fill="#A3E635" fontSize="11" fontWeight="800">
        Dosis Cl₂ → HCl + HClO
      </text>

      {/* Active HClO Disinfectant Molecules */}
      {[0, 1, 2, 3, 4].map((i) => {
        const flow = clamp01(p * 1.2 - i * 0.08);
        const mx = lerp(146, 220 + i * 95, flow);
        const my = 148 + (i % 2) * 74 + Math.sin(t * 2.8 + i) * 10;
        return (
          <g key={`hclo-${i}`} opacity={p > 0.05 ? 0.95 : 0.25}>
            <circle cx={mx} cy={my} r="15" fill="#0EA5E9" stroke="#BAE6FD" strokeWidth="1.8" />
            <text x={mx} y={my + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
              HClO
            </text>
          </g>
        );
      })}

      {/* Bacteria Cells Being Neutralized */}
      {[
        { x: 245, y: 245, thresh: 0.22 },
        { x: 345, y: 174, thresh: 0.38 },
        { x: 432, y: 256, thresh: 0.54 },
        { x: 522, y: 186, thresh: 0.70 },
        { x: 598, y: 242, thresh: 0.84 },
      ].map((b, i) => {
        const eliminated = p >= b.thresh;
        return (
          <g
            key={`bac-${i}`}
            transform={`translate(${b.x + Math.sin(t * 2.2 + i) * (eliminated ? 0 : 6)}, ${b.y})`}
            opacity={eliminated ? 0.16 : 0.95}
          >
            <rect
              x="-16"
              y="-8"
              width="32"
              height="16"
              rx="8"
              fill={eliminated ? '#64748B' : '#84CC16'}
              stroke={eliminated ? '#94A3B8' : '#ECFCCB'}
              strokeWidth="1.5"
            />
            {eliminated && (
              <line x1="-12" y1="-10" x2="12" y2="10" stroke="#EF4444" strokeWidth="2.5" />
            )}
          </g>
        );
      })}

      {/* Hygiene Status Readout */}
      <text x="380" y="346" textAnchor="middle" fill="#7DD3FC" fontSize="12" fontWeight="700" fontFamily="monospace">
        Tingkat Sterilisasi Air: {cleanPct}% · {cleanPct >= 85 ? 'Air Jernih & Bebas Patogen' : 'Oksidasi Bakteri oleh HClO'}
      </text>
    </g>
  );
};
