import React, { useState } from 'react';
import {
  ATOMIC_THEORIES,
  AtomicModelId,
} from './chemistryMaterialData';
import { ScientistPortrait } from './ScientistPortrait';
import { AtomicModel3DViewer } from './AtomicModel3DViewer';
import { AlertTriangle, CheckCircle2, FlaskConical, Sparkles } from 'lucide-react';

export const SubTabAtomicTheory: React.FC = () => {
  const [selectedId, setSelectedId] = useState<AtomicModelId>('dalton');
  const activeTheory =
    ATOMIC_THEORIES.find((t) => t.id === selectedId) ?? ATOMIC_THEORIES[0];

  return (
    <div className="flex flex-col gap-4">
      {/* Horizontal 5-Model Selector Timeline Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {ATOMIC_THEORIES.map((theory) => {
          const isActive = theory.id === selectedId;
          const primaryScientist = theory.scientists[0];
          return (
            <button
              key={theory.id}
              type="button"
              onClick={() => setSelectedId(theory.id)}
              className={`group text-left p-2.5 rounded-xl border transition-all duration-150 cursor-pointer flex items-center gap-2.5 ${
                isActive
                  ? 'bg-[#171B2C]/95 border-[#286BFF] shadow-[0_0_20px_rgba(40,107,255,0.22)]'
                  : 'bg-[#10121B]/80 border-white/10 hover:border-white/25 hover:bg-[#171A27]/85'
              }`}
            >
              <ScientistPortrait scientist={primaryScientist} size="sm" />
              <div className="min-w-0">
                <div className="font-mono text-[10px] text-[#FF8733] font-bold tabular-nums">
                  {theory.order}. {theory.era}
                </div>
                <div className="text-xs font-bold text-[#F4F1EA] truncate">
                  {theory.shortLabel}
                </div>
                <div className="text-[10px] text-[#A6A9B7] truncate">
                  {theory.modelNickname}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Two-Zone Split: 3D Animated Viewer + Structured Theory Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Zone (5 cols): Scientist Portraits + Real-Time 3D Model Viewer */}
        <div className="xl:col-span-5 flex flex-col gap-3">
          {/* Scientist Portrait Card(s) */}
          <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                Tokoh Ilmuwan · {activeTheory.era}
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[#F4F1EA]">
                {activeTheory.modelNickname}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
              {activeTheory.scientists.map((sci) => (
                <div
                  key={sci.id}
                  className="flex items-center gap-3 p-2 rounded-lg bg-[#090B12]/70 border border-white/8"
                >
                  <ScientistPortrait scientist={sci} size="lg" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#F4F1EA] leading-tight">
                      {sci.name}
                    </h3>
                    <div className="font-mono text-[11px] text-[#FF8733] tabular-nums mt-0.5">
                      {sci.years}
                    </div>
                    <p className="text-[11px] text-[#A6A9B7] mt-1 leading-snug">
                      {sci.role}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Real-Time Rotatable 3D Model Viewer */}
          <AtomicModel3DViewer
            modelId={activeTheory.id}
            caption={activeTheory.viewerCaption}
          />
        </div>

        {/* Right Zone (7 cols): Inti Teori / Postulat, Percobaan, Rumus, Kelebihan & Kelemahan */}
        <div className="xl:col-span-7 flex flex-col gap-3.5">
          {/* Header & Experiment Summary */}
          <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
              <h2 className="text-lg sm:text-xl font-bold text-[#F4F1EA]">
                {activeTheory.order}. {activeTheory.title}
              </h2>
              <span className="font-mono text-xs text-[#FF8733] font-semibold">
                {activeTheory.modelNickname}
              </span>
            </div>

            {activeTheory.experimentSummary && (
              <div className="mt-2.5 p-3 rounded-lg bg-[#286BFF]/10 border border-[#286BFF]/30 flex items-start gap-2.5">
                <FlaskConical className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <div className="text-xs text-[#DCE8FF] leading-relaxed">
                  <span className="font-bold text-white">Dasar Percobaan: </span>
                  {activeTheory.experimentSummary}
                </div>
              </div>
            )}

            {/* Inti Teori / Postulat */}
            <div className="mt-4">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#38BDF8] mb-2.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Inti Teori & Postulat</span>
              </div>
              <ol className="space-y-2">
                {activeTheory.postulates.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs sm:text-[13px] text-[#E6E8F0] leading-relaxed bg-[#090B12]/65 border border-white/6 rounded-lg p-2.5"
                  >
                    <span className="font-mono text-[11px] font-bold text-[#FF8733] bg-[#FF8733]/15 border border-[#FF8733]/30 rounded w-5 h-5 flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Key Formulas when applicable */}
            {activeTheory.formulas && activeTheory.formulas.length > 0 && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeTheory.formulas.map((f) => (
                  <div
                    key={f.label}
                    className="rounded-lg bg-[#090B12]/80 border border-[#38BDF8]/25 p-3"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A6A9B7]">
                      {f.label}
                    </div>
                    <div className="font-mono text-sm font-bold text-[#38BDF8] mt-1 tabular-nums">
                      {f.expression}
                    </div>
                    <div className="text-[11px] text-[#B8BCCB] mt-1 leading-snug">
                      {f.note}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Kelebihan & Kelemahan Side-by-Side Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Kelebihan */}
            <div className="rounded-xl border border-[#10B981]/30 bg-[#10121B]/82 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#10B981] mb-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Kelebihan Model</span>
              </div>
              <ul className="space-y-2">
                {activeTheory.strengths.map((s, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-[#D6F5E8] leading-relaxed"
                  >
                    <span className="text-[#10B981] font-bold mt-0.5">✓</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Kelemahan */}
            <div className="rounded-xl border border-[#F43F5E]/30 bg-[#10121B]/82 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FB7185] mb-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Kelemahan Model</span>
              </div>
              <ul className="space-y-2">
                {activeTheory.weaknesses.map((w, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-[#FDE2E7] leading-relaxed"
                  >
                    <span className="text-[#FB7185] font-bold mt-0.5">✕</span>
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
