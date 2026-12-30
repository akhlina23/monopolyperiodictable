import React, { useMemo, useState } from 'react';
import { formatWaterVolumeSmart } from './electricData';

export type WaterDisplayUnitId = 'auto' | 'drop' | 'glass' | 'bottle' | 'gallon' | 'household';

interface WaterUnitDef {
  id: Exclude<WaterDisplayUnitId, 'auto'>;
  label: string;
  shortLabel: string;
  mlPerUnit: number;
  unitVolumeNote: string;
  maxIcons: number;
}

const WATER_UNIT_DEFS: WaterUnitDef[] = [
  {
    id: 'drop',
    label: 'Tetes Air',
    shortLabel: 'Tetes',
    mlPerUnit: 0.05,
    unitVolumeNote: '0,05 mL / tetes',
    maxIcons: 18,
  },
  {
    id: 'glass',
    label: 'Gelas Minum',
    shortLabel: 'Gelas',
    mlPerUnit: 250,
    unitVolumeNote: '250 mL / gelas',
    maxIcons: 15,
  },
  {
    id: 'bottle',
    label: 'Botol Air',
    shortLabel: 'Botol',
    mlPerUnit: 500,
    unitVolumeNote: '500 mL / botol',
    maxIcons: 15,
  },
  {
    id: 'gallon',
    label: 'Galon Air',
    shortLabel: 'Galon',
    mlPerUnit: 19_000,
    unitVolumeNote: '19 L / galon',
    maxIcons: 15,
  },
  {
    id: 'household',
    label: 'Harian Rumah',
    shortLabel: 'Rumah',
    mlPerUnit: 150_000,
    unitVolumeNote: '150 L / org / hari',
    maxIcons: 12,
  },
];

function resolveAutoUnit(ml: number): Exclude<WaterDisplayUnitId, 'auto'> {
  if (ml < 2.5) return 'drop';
  if (ml < 2500) return 'glass';
  if (ml < 14_000) return 'bottle';
  if (ml < 300_000) return 'gallon';
  return 'household';
}

/**
 * Translucent glass/vessel SVG icon with exact 0..1 water fill level + top elliptical meniscus
 * inspired by crisp graduated water-glass progression graphics.
 */
const WaterUnitIcon: React.FC<{
  unit: Exclude<WaterDisplayUnitId, 'auto'>;
  fill: number; // 0..1
  uid: string;
}> = ({ unit, fill, uid }) => {
  const f = Math.max(0, Math.min(1, fill));
  const clipId = `wclip-${uid}`;

  if (unit === 'drop') {
    const waterTopY = 44 - f * 34;
    return (
      <svg viewBox="0 0 36 48" className="w-7 h-9 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M18 4 C18 4 6 20 6 30 A12 12 0 0 0 30 30 C30 20 18 4 18 4 Z" />
          </clipPath>
        </defs>
        <path
          d="M18 4 C18 4 6 20 6 30 A12 12 0 0 0 30 30 C30 20 18 4 18 4 Z"
          fill="rgba(186, 230, 253, 0.14)"
          stroke="rgba(125, 211, 252, 0.55)"
          strokeWidth="1.5"
        />
        {f > 0.005 && (
          <rect
            x="4"
            y={waterTopY}
            width="28"
            height={48 - waterTopY}
            fill="#38BDF8"
            fillOpacity="0.88"
            clipPath={`url(#${clipId})`}
          />
        )}
        <path
          d="M13 24 Q11 30 14 35"
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (unit === 'glass') {
    const bottomY = 43;
    const topY = 9;
    const waterY = bottomY - f * (bottomY - topY);
    const halfWidthAtY = 9.5 + ((bottomY - waterY) / (bottomY - topY)) * 3.5;
    return (
      <svg viewBox="0 0 38 48" className="w-8 h-10 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M6 8 L10 43 Q19 46 28 43 L32 8 Z" />
          </clipPath>
        </defs>
        {/* Translucent outer glass body */}
        <path
          d="M6 8 L10 43 Q19 46 28 43 L32 8 Z"
          fill="rgba(224, 242, 254, 0.14)"
          stroke="rgba(186, 230, 253, 0.52)"
          strokeWidth="1.4"
        />
        {/* Exact proportional liquid fill */}
        {f > 0.004 && (
          <g clipPath={`url(#${clipId})`}>
            <rect x="4" y={waterY} width="30" height={46 - waterY} fill="#38BDF8" fillOpacity="0.86" />
            <ellipse
              cx="19"
              cy={waterY}
              rx={halfWidthAtY}
              ry="2.6"
              fill="#7DD3FC"
              fillOpacity="0.95"
            />
          </g>
        )}
        {/* Top glass rim ellipse */}
        <ellipse
          cx="19"
          cy="8"
          rx="13"
          ry="2.8"
          fill="rgba(224, 242, 254, 0.16)"
          stroke="rgba(186, 230, 253, 0.65)"
          strokeWidth="1.2"
        />
        {/* Glass reflection highlight */}
        <line
          x1="10"
          y1="13"
          x2="12.5"
          y2="39"
          stroke="rgba(255,255,255,0.38)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (unit === 'bottle') {
    const waterY = 44 - f * 31;
    return (
      <svg viewBox="0 0 32 48" className="w-7 h-10 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M12 6 H20 V11 L25 16 V42 Q25 45 22 45 H10 Q7 45 7 42 V16 L12 11 Z" />
          </clipPath>
        </defs>
        <rect x="11" y="2.5" width="10" height="4" rx="1" fill="#7DD3FC" fillOpacity="0.85" />
        <path
          d="M12 6 H20 V11 L25 16 V42 Q25 45 22 45 H10 Q7 45 7 42 V16 L12 11 Z"
          fill="rgba(224, 242, 254, 0.14)"
          stroke="rgba(186, 230, 253, 0.58)"
          strokeWidth="1.4"
        />
        {f > 0.004 && (
          <g clipPath={`url(#${clipId})`}>
            <rect x="5" y={waterY} width="22" height={46 - waterY} fill="#0EA5E9" fillOpacity="0.86" />
            <ellipse cx="16" cy={waterY} rx="8.8" ry="2.1" fill="#7DD3FC" />
          </g>
        )}
        <line
          x1="10"
          y1="19"
          x2="10"
          y2="40"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (unit === 'gallon') {
    const waterY = 44 - f * 30;
    return (
      <svg viewBox="0 0 40 48" className="w-8 h-10 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M15 5 H25 V10 L33 16 V42 Q33 45 29 45 H11 Q7 45 7 42 V16 L15 10 Z" />
          </clipPath>
        </defs>
        <rect x="14" y="2" width="12" height="4" rx="1.2" fill="#38BDF8" />
        <path
          d="M15 5 H25 V10 L33 16 V42 Q33 45 29 45 H11 Q7 45 7 42 V16 L15 10 Z"
          fill="rgba(186, 230, 253, 0.14)"
          stroke="rgba(125, 211, 252, 0.62)"
          strokeWidth="1.5"
        />
        {f > 0.004 && (
          <g clipPath={`url(#${clipId})`}>
            <rect x="5" y={waterY} width="30" height={46 - waterY} fill="#0284C7" fillOpacity="0.86" />
            <ellipse cx="20" cy={waterY} rx="12.5" ry="2.4" fill="#38BDF8" />
          </g>
        )}
        {/* Gallon ribs */}
        <line x1="9" y1="24" x2="31" y2="24" stroke="rgba(224,242,254,0.28)" strokeWidth="1" />
        <line x1="9" y1="34" x2="31" y2="34" stroke="rgba(224,242,254,0.28)" strokeWidth="1" />
      </svg>
    );
  }

  // Household daily water tank / home icon (150 L / person / day)
  const waterY = 44 - f * 26;
  return (
    <svg viewBox="0 0 44 48" className="w-9 h-10 shrink-0" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d="M22 6 L39 20 V44 H5 V20 Z" />
        </clipPath>
      </defs>
      <path
        d="M22 6 L39 20 V44 H5 V20 Z"
        fill="rgba(186, 230, 253, 0.13)"
        stroke="rgba(125, 211, 252, 0.6)"
        strokeWidth="1.5"
      />
      {f > 0.004 && (
        <rect
          x="4"
          y={waterY}
          width="36"
          height={46 - waterY}
          fill="#06B6D4"
          fillOpacity="0.82"
          clipPath={`url(#${clipId})`}
        />
      )}
      <path d="M3 21 L22 5 L41 21" fill="none" stroke="#7DD3FC" strokeWidth="2" strokeLinecap="round" />
      <rect x="18" y="31" width="8" height="13" rx="1" fill="rgba(15, 23, 42, 0.55)" />
    </svg>
  );
};

export interface WaterUnitsVisualizerProps {
  volumeMl: number;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  idPrefix?: string;
}

export const WaterUnitsVisualizer: React.FC<WaterUnitsVisualizerProps> = ({
  volumeMl,
  title = 'Visualisasi Konsumsi Air',
  subtitle,
  compact = false,
  idPrefix = 'w',
}) => {
  const [selectedUnit, setSelectedUnit] = useState<WaterDisplayUnitId>('auto');

  const resolvedUnitId = useMemo(
    () => (selectedUnit === 'auto' ? resolveAutoUnit(volumeMl) : selectedUnit),
    [selectedUnit, volumeMl]
  );

  const unitDef = useMemo(
    () => WATER_UNIT_DEFS.find((u) => u.id === resolvedUnitId) ?? WATER_UNIT_DEFS[1],
    [resolvedUnitId]
  );

  const { exactUnits, iconFills, hiddenFullCount } = useMemo(() => {
    const safeMl = Math.max(0, volumeMl);
    const total = safeMl / unitDef.mlPerUnit;
    if (total <= 0.00001) {
      return { exactUnits: 0, iconFills: [0], hiddenFullCount: 0 };
    }
    const fullCount = Math.floor(total);
    const remainder = total - fullCount;

    const fills: number[] = [];
    const maxDisplayFull = remainder > 0.005 ? unitDef.maxIcons - 1 : unitDef.maxIcons;
    const shownFull = Math.min(fullCount, maxDisplayFull);
    const overflow = Math.max(0, fullCount - shownFull);

    for (let i = 0; i < shownFull; i++) {
      fills.push(1);
    }
    if (remainder > 0.005) {
      fills.push(remainder);
    } else if (fills.length === 0) {
      fills.push(Math.max(0.02, total));
    }

    return { exactUnits: total, iconFills: fills, hiddenFullCount: overflow };
  }, [volumeMl, unitDef]);

  const formattedCount = useMemo(() => {
    if (exactUnits === 0) return '0';
    if (exactUnits < 0.01) return exactUnits.toFixed(4);
    if (exactUnits < 1) return exactUnits.toFixed(2);
    if (exactUnits < 100) return exactUnits.toFixed(2);
    return Math.round(exactUnits).toLocaleString('id-ID');
  }, [exactUnits]);

  const breakdownCaption = useMemo(() => {
    if (exactUnits === 0) return '0 penuh · nol konsumsi air';
    const full = Math.floor(exactUnits);
    const fracPct = Math.round((exactUnits - full) * 100);
    if (full === 0) {
      return `1 ${unitDef.shortLabel.toLowerCase()} terisi ${Math.max(1, fracPct)}%`;
    }
    if (fracPct <= 0) {
      return `${full.toLocaleString('id-ID')} ${unitDef.shortLabel.toLowerCase()} penuh`;
    }
    return `${full.toLocaleString('id-ID')} penuh + ${fracPct}% ${unitDef.shortLabel.toLowerCase()} berikutnya`;
  }, [exactUnits, unitDef.shortLabel]);

  return (
    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3">
      {/* Header + Exact Volume & Unit Count */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-slate-200">{title}</div>
          {subtitle && <div className="text-[11px] font-mono text-slate-400">{subtitle}</div>}
        </div>
        <div className="text-right font-mono tabular-nums">
          <div className="text-base sm:text-lg font-bold text-cyan-300">
            {formattedCount}{' '}
            <span className="text-xs font-semibold text-cyan-200">{unitDef.label}</span>
          </div>
          <div className="text-[10px] text-slate-400">
            Total {formatWaterVolumeSmart(volumeMl)} · {unitDef.unitVolumeNote}
          </div>
        </div>
      </div>

      {/* Unit Selector Strip: Auto | Tetes | Gelas | Botol | Galon | Rumah */}
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => setSelectedUnit('auto')}
          className={`px-2 py-1 rounded text-[10px] font-mono cursor-pointer transition-colors ${
            selectedUnit === 'auto'
              ? 'bg-cyan-600 text-white font-semibold'
              : 'bg-slate-900 text-slate-400 hover:text-slate-100 border border-slate-800'
          }`}
        >
          Auto ({unitDef.shortLabel})
        </button>
        {WATER_UNIT_DEFS.map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() => setSelectedUnit(u.id)}
            className={`px-2 py-1 rounded text-[10px] font-mono cursor-pointer transition-colors ${
              selectedUnit === u.id
                ? 'bg-cyan-600 text-white font-semibold'
                : 'bg-slate-900 text-slate-400 hover:text-slate-100 border border-slate-800'
            }`}
          >
            {u.shortLabel}
          </button>
        ))}
      </div>

      {/* Proportional Multi-Vessel Visual Grid (Exact Full Icons + Exact Partial Last Icon) */}
      <div
        className={`rounded-lg bg-[#070B14] border border-slate-800/90 ${
          compact ? 'p-2.5' : 'p-3'
        } space-y-2`}
      >
        <div className="flex flex-wrap items-end gap-1.5 min-h-[44px]">
          {iconFills.map((fill, idx) => (
            <div
              key={`${resolvedUnitId}-${idx}`}
              className="flex flex-col items-center"
              title={`${unitDef.label} #${idx + 1}: ${Math.round(fill * 100)}% terisi`}
            >
              <WaterUnitIcon
                unit={resolvedUnitId}
                fill={fill}
                uid={`${idPrefix}-${resolvedUnitId}-${idx}`}
              />
              {fill < 0.995 && fill > 0 && (
                <span className="text-[9px] font-mono text-cyan-300 tabular-nums -mt-0.5">
                  {Math.round(fill * 100)}%
                </span>
              )}
            </div>
          ))}

          {hiddenFullCount > 0 && (
            <div className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 font-mono text-xs font-bold text-cyan-200 tabular-nums self-center">
              +{hiddenFullCount.toLocaleString('id-ID')} {unitDef.shortLabel} penuh lainnya
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 tabular-nums">
          <span>{breakdownCaption}</span>
          <span>
            {selectedUnit === 'auto' ? 'Skala otomatis' : `Skala manual: ${unitDef.unitVolumeNote}`}
          </span>
        </div>
      </div>
    </div>
  );
};
