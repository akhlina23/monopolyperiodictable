import React, { useMemo, useState } from 'react';
import { formatDurationSmart, formatEnergySmart } from './electricData';

export type ElectricityDisplayUnitId =
  | 'auto'
  | 'led-10w'
  | 'fan-50w'
  | 'tv-100w'
  | 'phone-15wh'
  | 'microwave-1kw'
  | 'household-10kwh';

interface ElecUnitDef {
  id: Exclude<ElectricityDisplayUnitId, 'auto'>;
  label: string;
  shortLabel: string;
  whPerUnit: number;
  powerWatts?: number; // For duration-based appliances
  unitEnergyNote: string;
  maxIcons: number;
}

const ELEC_UNIT_DEFS: ElecUnitDef[] = [
  {
    id: 'led-10w',
    label: 'Lampu LED 10 W (1 Jam)',
    shortLabel: 'LED 10W',
    whPerUnit: 10,
    powerWatts: 10,
    unitEnergyNote: '10 Wh = 1 jam menyala',
    maxIcons: 14,
  },
  {
    id: 'phone-15wh',
    label: 'Charge HP Penuh',
    shortLabel: 'Charge HP',
    whPerUnit: 15,
    unitEnergyNote: '15 Wh / siklus 0–100%',
    maxIcons: 14,
  },
  {
    id: 'fan-50w',
    label: 'Kipas Angin 50 W (1 Jam)',
    shortLabel: 'Kipas 50W',
    whPerUnit: 50,
    powerWatts: 50,
    unitEnergyNote: '50 Wh = 1 jam berputar',
    maxIcons: 14,
  },
  {
    id: 'tv-100w',
    label: 'TV LED 100 W (1 Jam)',
    shortLabel: 'TV 100W',
    whPerUnit: 100,
    powerWatts: 100,
    unitEnergyNote: '100 Wh = 1 jam menyala',
    maxIcons: 12,
  },
  {
    id: 'microwave-1kw',
    label: 'Microwave 1 kW (1 Menit)',
    shortLabel: 'Microwave',
    whPerUnit: 1000 / 60, // 16.67 Wh per minute
    powerWatts: 1000,
    unitEnergyNote: '16,7 Wh = 1 menit panas',
    maxIcons: 12,
  },
  {
    id: 'household-10kwh',
    label: 'Listrik Rumah Tangga (1 Hari)',
    shortLabel: 'Rumah',
    whPerUnit: 10_000,
    unitEnergyNote: '10 kWh / rumah / hari',
    maxIcons: 12,
  },
];

function resolveAutoElecUnit(wh: number): Exclude<ElectricityDisplayUnitId, 'auto'> {
  if (wh < 12) return 'led-10w';
  if (wh < 90) return 'phone-15wh';
  if (wh < 450) return 'fan-50w';
  if (wh < 5000) return 'tv-100w';
  return 'household-10kwh';
}

const ElectricityUnitIcon: React.FC<{
  unit: Exclude<ElectricityDisplayUnitId, 'auto'>;
  fill: number; // 0..1
  uid: string;
}> = ({ unit, fill, uid }) => {
  const f = Math.max(0, Math.min(1, fill));
  const clipId = `eclip-${uid}`;

  if (unit === 'led-10w') {
    const fillTopY = 34 - f * 26;
    return (
      <svg viewBox="0 0 36 48" className="w-7 h-10 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M18 5 A11 11 0 0 0 11 25 C12 27 13 30 13 33 H23 C23 30 24 27 25 25 A11 11 0 0 0 18 5 Z" />
          </clipPath>
        </defs>
        <path
          d="M18 5 A11 11 0 0 0 11 25 C12 27 13 30 13 33 H23 C23 30 24 27 25 25 A11 11 0 0 0 18 5 Z"
          fill="rgba(254, 243, 199, 0.1)"
          stroke="rgba(251, 191, 36, 0.62)"
          strokeWidth="1.4"
        />
        {f > 0.004 && (
          <rect
            x="5"
            y={fillTopY}
            width="26"
            height={36 - fillTopY}
            fill="#FBBF24"
            fillOpacity="0.9"
            clipPath={`url(#${clipId})`}
          />
        )}
        <rect x="13" y="34" width="10" height="4" rx="1" fill="#94A3B8" />
        <rect x="14.5" y="39" width="7" height="3.5" rx="1" fill="#64748B" />
      </svg>
    );
  }

  if (unit === 'phone-15wh') {
    const fillTopY = 40 - f * 30;
    return (
      <svg viewBox="0 0 32 48" className="w-7 h-10 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <rect x="7" y="8" width="18" height="32" rx="2" />
          </clipPath>
        </defs>
        <rect
          x="5"
          y="4"
          width="22"
          height="40"
          rx="4"
          fill="rgba(16, 185, 129, 0.09)"
          stroke="rgba(52, 211, 153, 0.65)"
          strokeWidth="1.5"
        />
        {f > 0.004 && (
          <rect
            x="7"
            y={fillTopY}
            width="18"
            height={40 - fillTopY}
            fill="#10B981"
            fillOpacity="0.88"
            clipPath={`url(#${clipId})`}
          />
        )}
        <line x1="13" y1="6.5" x2="19" y2="6.5" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M17 17 L13 24 H16.5 L15 31 L20 22.5 H16.5 Z" fill="#F8FAFC" fillOpacity="0.9" />
      </svg>
    );
  }

  if (unit === 'fan-50w') {
    const fillTopY = 38 - f * 30;
    return (
      <svg viewBox="0 0 38 48" className="w-8 h-10 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <circle cx="19" cy="21" r="14" />
          </clipPath>
        </defs>
        <circle
          cx="19"
          cy="21"
          r="14"
          fill="rgba(56, 189, 248, 0.1)"
          stroke="rgba(56, 189, 248, 0.62)"
          strokeWidth="1.4"
        />
        {f > 0.004 && (
          <rect
            x="4"
            y={fillTopY}
            width="30"
            height={40 - fillTopY}
            fill="#38BDF8"
            fillOpacity="0.82"
            clipPath={`url(#${clipId})`}
          />
        )}
        <circle cx="19" cy="21" r="3" fill="#F8FAFC" />
        <line x1="19" y1="35" x2="19" y2="43" stroke="#94A3B8" strokeWidth="2.4" />
        <line x1="12" y1="44" x2="26" y2="44" stroke="#94A3B8" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (unit === 'tv-100w') {
    const fillTopY = 35 - f * 24;
    return (
      <svg viewBox="0 0 46 48" className="w-9 h-10 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <rect x="5" y="10" width="36" height="24" rx="2" />
          </clipPath>
        </defs>
        <rect
          x="3"
          y="8"
          width="40"
          height="28"
          rx="3"
          fill="rgba(129, 140, 248, 0.1)"
          stroke="rgba(129, 140, 248, 0.65)"
          strokeWidth="1.5"
        />
        {f > 0.004 && (
          <rect
            x="5"
            y={fillTopY}
            width="36"
            height={35 - fillTopY}
            fill="#818CF8"
            fillOpacity="0.86"
            clipPath={`url(#${clipId})`}
          />
        )}
        <line x1="23" y1="36" x2="23" y2="42" stroke="#94A3B8" strokeWidth="2.4" />
        <line x1="14" y1="43" x2="32" y2="43" stroke="#94A3B8" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (unit === 'microwave-1kw') {
    const fillTopY = 36 - f * 22;
    return (
      <svg viewBox="0 0 46 48" className="w-9 h-10 shrink-0" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <rect x="6" y="14" width="24" height="22" rx="1.5" />
          </clipPath>
        </defs>
        <rect
          x="3"
          y="10"
          width="40"
          height="30"
          rx="3"
          fill="rgba(251, 113, 133, 0.1)"
          stroke="rgba(251, 113, 133, 0.65)"
          strokeWidth="1.5"
        />
        <rect x="6" y="14" width="24" height="22" rx="1.5" fill="rgba(15,23,42,0.7)" stroke="#475569" />
        {f > 0.004 && (
          <rect
            x="6"
            y={fillTopY}
            width="24"
            height={36 - fillTopY}
            fill="#FB7185"
            fillOpacity="0.86"
            clipPath={`url(#${clipId})`}
          />
        )}
        <circle cx="36" cy="20" r="2.2" fill="#CBD5E1" />
        <circle cx="36" cy="28" r="2.2" fill="#CBD5E1" />
      </svg>
    );
  }

  // Household electricity (10 kWh/day)
  const fillTopY = 44 - f * 28;
  return (
    <svg viewBox="0 0 44 48" className="w-9 h-10 shrink-0" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d="M22 6 L39 20 V44 H5 V20 Z" />
        </clipPath>
      </defs>
      <path
        d="M22 6 L39 20 V44 H5 V20 Z"
        fill="rgba(251, 191, 36, 0.1)"
        stroke="rgba(251, 191, 36, 0.65)"
        strokeWidth="1.5"
      />
      {f > 0.004 && (
        <rect
          x="4"
          y={fillTopY}
          width="36"
          height={46 - fillTopY}
          fill="#F59E0B"
          fillOpacity="0.84"
          clipPath={`url(#${clipId})`}
        />
      )}
      <path d="M3 21 L22 5 L41 21" fill="none" stroke="#FCD34D" strokeWidth="2" strokeLinecap="round" />
      <path d="M23 22 L18 31 H22 L20 39 L27 29 H23 Z" fill="#FFFBEB" />
    </svg>
  );
};

export interface ElectricityUnitsVisualizerProps {
  energyWh: number;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  idPrefix?: string;
}

export const ElectricityUnitsVisualizer: React.FC<ElectricityUnitsVisualizerProps> = ({
  energyWh,
  title = 'Visualisasi Konsumsi Listrik (Perabotan & Rumah Tangga)',
  subtitle,
  compact = false,
  idPrefix = 'e',
}) => {
  const [selectedUnit, setSelectedUnit] = useState<ElectricityDisplayUnitId>('auto');

  const resolvedUnitId = useMemo(
    () => (selectedUnit === 'auto' ? resolveAutoElecUnit(energyWh) : selectedUnit),
    [selectedUnit, energyWh]
  );

  const unitDef = useMemo(
    () => ELEC_UNIT_DEFS.find((u) => u.id === resolvedUnitId) ?? ELEC_UNIT_DEFS[0],
    [resolvedUnitId]
  );

  const { exactUnits, iconFills, hiddenFullCount, durationText } = useMemo(() => {
    const safeWh = Math.max(0, energyWh);
    const total = safeWh / unitDef.whPerUnit;
    const duration = unitDef.powerWatts
      ? formatDurationSmart((safeWh / unitDef.powerWatts) * 3600)
      : null;

    if (total <= 0.00001) {
      return { exactUnits: 0, iconFills: [0], hiddenFullCount: 0, durationText: duration };
    }
    const fullCount = Math.floor(total);
    const remainder = total - fullCount;
    const fills: number[] = [];
    const maxDisplayFull = remainder > 0.005 ? unitDef.maxIcons - 1 : unitDef.maxIcons;
    const shownFull = Math.min(fullCount, maxDisplayFull);
    const overflow = Math.max(0, fullCount - shownFull);

    for (let i = 0; i < shownFull; i++) fills.push(1);
    if (remainder > 0.005) fills.push(remainder);
    else if (fills.length === 0) fills.push(Math.max(0.02, total));

    return {
      exactUnits: total,
      iconFills: fills,
      hiddenFullCount: overflow,
      durationText: duration,
    };
  }, [energyWh, unitDef]);

  const formattedCount = useMemo(() => {
    if (exactUnits === 0) return '0';
    if (exactUnits < 0.01) return exactUnits.toFixed(4);
    if (exactUnits < 100) return exactUnits.toFixed(2);
    return Math.round(exactUnits).toLocaleString('id-ID');
  }, [exactUnits]);

  const breakdownCaption = useMemo(() => {
    if (durationText) {
      return `Setara menyala ${durationText} (${formattedCount} unit × ${unitDef.unitEnergyNote})`;
    }
    const full = Math.floor(exactUnits);
    const fracPct = Math.round((exactUnits - full) * 100);
    if (full === 0) return `1 unit terisi ${Math.max(1, fracPct)}%`;
    return `${full.toLocaleString('id-ID')} penuh + ${fracPct}% unit berikutnya`;
  }, [durationText, exactUnits, formattedCount, unitDef.unitEnergyNote]);

  return (
    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-slate-200">{title}</div>
          {subtitle && <div className="text-[11px] font-mono text-slate-400">{subtitle}</div>}
        </div>
        <div className="text-right font-mono tabular-nums">
          <div className="text-base sm:text-lg font-bold text-amber-300">
            {durationText ?? `${formattedCount}×`}{' '}
            <span className="text-xs font-semibold text-amber-200">{unitDef.shortLabel}</span>
          </div>
          <div className="text-[10px] text-slate-400">
            Total {formatEnergySmart(energyWh)} · {unitDef.unitEnergyNote}
          </div>
        </div>
      </div>

      {/* Appliance / Household Scale Selector */}
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => setSelectedUnit('auto')}
          className={`px-2 py-1 rounded text-[10px] font-mono cursor-pointer transition-colors ${
            selectedUnit === 'auto'
              ? 'bg-amber-600 text-white font-semibold'
              : 'bg-slate-900 text-slate-400 hover:text-slate-100 border border-slate-800'
          }`}
        >
          Auto ({unitDef.shortLabel})
        </button>
        {ELEC_UNIT_DEFS.map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() => setSelectedUnit(u.id)}
            className={`px-2 py-1 rounded text-[10px] font-mono cursor-pointer transition-colors ${
              selectedUnit === u.id
                ? 'bg-amber-600 text-white font-semibold'
                : 'bg-slate-900 text-slate-400 hover:text-slate-100 border border-slate-800'
            }`}
          >
            {u.shortLabel}
          </button>
        ))}
      </div>

      {/* Proportional Multi-Appliance Visual Grid */}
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
              title={`${unitDef.label} #${idx + 1}: ${Math.round(fill * 100)}%`}
            >
              <ElectricityUnitIcon
                unit={resolvedUnitId}
                fill={fill}
                uid={`${idPrefix}-${resolvedUnitId}-${idx}`}
              />
              {fill < 0.995 && fill > 0 && (
                <span className="text-[9px] font-mono text-amber-300 tabular-nums -mt-0.5">
                  {Math.round(fill * 100)}%
                </span>
              )}
            </div>
          ))}

          {hiddenFullCount > 0 && (
            <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 font-mono text-xs font-bold text-amber-200 tabular-nums self-center">
              +{hiddenFullCount.toLocaleString('id-ID')} unit {unitDef.shortLabel} lainnya
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 tabular-nums">
          <span>{breakdownCaption}</span>
          <span>{unitDef.label}</span>
        </div>
      </div>
    </div>
  );
};
