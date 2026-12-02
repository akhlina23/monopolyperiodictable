import React, { useState } from 'react';
import { Gauge, Ruler } from 'lucide-react';
import { VernierCaliperProStudio } from './VernierCaliperProStudio';
import { MicrometerProStudio } from './MicrometerProStudio';

/* -------------------------------------------------------------------------- */
/* Unified Realistic Measuring Instruments Simulator Wrapper                  */
/* -------------------------------------------------------------------------- */

export const RealisticInstrumentsSimulator: React.FC = () => {
  const [instrument, setInstrument] = useState<'caliper' | 'micrometer'>('caliper');

  return (
    <div className="rounded-xl bg-slate-900/65 border border-white/12 p-4 sm:p-5 space-y-4">
      {/* Top Instrument Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setInstrument('caliper')}
            className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              instrument === 'caliper'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/55'
                : 'text-[#94A3B8] hover:text-white border border-transparent'
            }`}
          >
            <Ruler className="w-3.5 h-3.5 shrink-0" />
            <span>Jangka Sorong Pro (2D &amp; 3D)</span>
          </button>
          <button
            type="button"
            onClick={() => setInstrument('micrometer')}
            className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              instrument === 'micrometer'
                ? 'bg-amber-500/25 text-amber-200 border border-amber-400/55'
                : 'text-[#94A3B8] hover:text-white border border-transparent'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span>Mikrometer Sekrup Pro (2D &amp; 3D)</span>
          </button>
        </div>

        <span className="text-[11px] font-mono text-[#94A3B8]">
          {instrument === 'caliper'
            ? 'NST 0,1 / 0,05 / 0,02 mm · 2D & 3D Carbon Edition'
            : 'Luar · Kedalaman · Dalam · 2D & 3D Cutaway Carbon Edition'}
        </span>
      </div>

      {/* Active Flagship Studio */}
      {instrument === 'caliper' ? (
        <VernierCaliperProStudio />
      ) : (
        <MicrometerProStudio />
      )}
    </div>
  );
};
