import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Flame,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import {
  EVERYDAY_REACTIONS,
  EverydayReaction,
  REACTION_CATEGORIES,
  ReactionCategoryFilter,
  ReactionSoundCue,
  computeBunsenCombustionMetrics,
  getReactionPhase,
} from './everydayReactionsData';
import { EverydayReactionScene3D } from './EverydayReactionScene3D';
import { EverydayReactionCanvas2D } from './EverydayReactionCanvas2D';
import {
  playCompoundReactionSound,
  playFlameDipSizzleSound,
  playFlaskSwirlSound,
} from '../../utils/sound';

interface EverydayReactionsLabProps {
  isOpen: boolean;
  onClose: () => void;
}

function triggerReactionSound(cue: ReactionSoundCue): void {
  switch (cue) {
    case 'fizz_acid':
      playCompoundReactionSound('ph_reaction');
      break;
    case 'combustion':
      playCompoundReactionSound('combustion_flame');
      break;
    case 'swirl_liquid':
      playFlaskSwirlSound();
      break;
    case 'vapor_gas':
      playCompoundReactionSound('evaporate_vapor');
      break;
    case 'disinfect':
      playCompoundReactionSound('disinfect_bacteria');
      break;
    case 'indicator_shift':
      playCompoundReactionSound('indicator_shift');
      break;
    case 'sizzle_pop':
      playFlameDipSizzleSound(true);
      break;
  }
}

export const EverydayReactionsLab: React.FC<EverydayReactionsLabProps> = ({
  isOpen,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ReactionCategoryFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(EVERYDAY_REACTIONS[0].id);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [lpgAirVentPercent, setLpgAirVentPercent] = useState<number>(50);

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  const selectedReaction: EverydayReaction = useMemo(
    () => EVERYDAY_REACTIONS.find((r) => r.id === selectedId) ?? EVERYDAY_REACTIONS[0],
    [selectedId]
  );

  const filteredReactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EVERYDAY_REACTIONS.filter((r) => {
      if (activeCategory !== 'all' && r.category !== activeCategory) return false;
      if (!q) return true;
      return (
        r.titleId.toLowerCase().includes(q) ||
        r.subtitleEn.toLowerCase().includes(q) ||
        r.equation.toLowerCase().includes(q) ||
        r.reactionTypeId.toLowerCase().includes(q) ||
        r.everydayContextId.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, searchQuery]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // Pause animation when modal closes
  useEffect(() => {
    if (!isOpen) {
      setIsPlaying(false);
    }
  }, [isOpen]);

  // Smooth requestAnimationFrame progression from 0% to 100%
  useEffect(() => {
    if (!isOpen || !isPlaying) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      return undefined;
    }

    lastFrameRef.current = performance.now();
    const ratePerSec = 100 / Math.max(3, selectedReaction.durationSec);

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;
      setProgressPercent((prev) => {
        const next = prev + dt * ratePerSec;
        if (next >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [isOpen, isPlaying, selectedReaction.durationSec]);

  const bunsenMetrics = useMemo(
    () => computeBunsenCombustionMetrics(progressPercent, lpgAirVentPercent),
    [progressPercent, lpgAirVentPercent]
  );

  if (!isOpen) return null;

  const handleSelectReaction = (reaction: EverydayReaction) => {
    setSelectedId(reaction.id);
    // Per user preference: start at 0% ready to play or scrub
    setIsPlaying(false);
    setProgressPercent(0);
    if (reaction.id === 'lpg_combustion') {
      setLpgAirVentPercent(50);
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (progressPercent >= 99.5) {
      setProgressPercent(0);
    }
    triggerReactionSound(selectedReaction.soundCue);
    setIsPlaying(true);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setProgressPercent(0);
    if (selectedReaction.id === 'lpg_combustion') {
      setLpgAirVentPercent(50);
    }
  };

  const handleSliderChange = (val: number) => {
    setIsPlaying(false);
    setProgressPercent(Math.max(0, Math.min(100, val)));
  };

  const phaseInfo = getReactionPhase(progressPercent);
  const isLpgBunsen = selectedReaction.id === 'lpg_combustion';
  const activePhaseNarration = selectedReaction.phases[phaseInfo.key];
  const displayedEquation = isLpgBunsen ? bunsenMetrics.equation : selectedReaction.equation;
  const thermometerFillPercent = Math.max(
    4,
    Math.min(100, ((bunsenMetrics.temperatureC - 25) / (1500 - 25)) * 100)
  );
  const categoryLabel =
    REACTION_CATEGORIES.find((c) => c.id === selectedReaction.category)?.labelId ?? 'Kimia';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Laboratorium Reaksi Sehari-hari"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[92vh] max-h-[820px] rounded-xl bg-[#10121B] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-4 py-3 border-b border-white/10 bg-[#0C0E16] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#FF8733]/15 border border-[#FF8733]/40 flex items-center justify-center shrink-0">
              <FlaskConical className="w-4 h-4 text-[#FF8733]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-display font-bold text-[#F4F1EA] truncate">
                Reaksi Sehari-hari
              </h2>
              <p className="text-[11px] text-[#94A3B8] truncate">
                20 Simulasi Kimia Interaktif (10 Model 3D · 10 Diagram 2D)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup laboratorium reaksi sehari-hari"
            className="p-1.5 rounded-lg bg-[#1A1D2B] hover:bg-[#272B3F] text-[#A6A9B7] hover:text-white border border-white/10 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Split Workspace */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT SIDEBAR: Search + Category Filter + 20 Reactions List */}
          <aside className="w-full lg:w-[320px] xl:w-[345px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0D0F18] flex flex-col max-h-[240px] lg:max-h-none">
            {/* Search + Filters */}
            <div className="p-3 border-b border-white/10 space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  aria-label="Cari reaksi sehari-hari"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari reaksi, rumus, atau proses..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#07080F] border border-white/10 text-xs text-[#F4F1EA] placeholder:text-[#64748B] focus:outline-none focus:border-[#286BFF]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Bersihkan pencarian"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {REACTION_CATEGORIES.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#286BFF] text-white'
                          : 'bg-[#171A26] text-[#A6A9B7] hover:text-white hover:bg-[#222638]'
                      }`}
                    >
                      {cat.labelId}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Reaction List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredReactions.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-[#94A3B8]">
                  Tidak ada reaksi yang cocok dengan filter tersebut.
                </div>
              ) : (
                filteredReactions.map((reaction) => {
                  const isSelected = reaction.id === selectedReaction.id;
                  return (
                    <button
                      key={reaction.id}
                      type="button"
                      onClick={() => handleSelectReaction(reaction)}
                      className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#182036] border-[#286BFF] text-white'
                          : 'bg-transparent border-transparent hover:bg-[#161926] hover:border-white/10 text-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-snug truncate">
                            <span className="font-mono text-[#94A3B8] mr-1.5 tabular-nums">
                              {String(reaction.number).padStart(2, '0')}
                            </span>
                            {reaction.titleId}
                          </div>
                          <div className="text-[10px] font-mono text-[#94A3B8] truncate mt-0.5">
                            {reaction.equation}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                            reaction.visualMode === '3d'
                              ? 'text-[#FDBA74] border-[#FF8733]/35 bg-[#FF8733]/10'
                              : 'text-[#7DD3FC] border-[#38BDF8]/35 bg-[#38BDF8]/10'
                          }`}
                        >
                          {reaction.visualMode === '3d' ? '3D' : '2D'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* RIGHT WORKSPACE: Equation Header + Interactive Stage + Controls + 3-Stage Narration */}
          <section className="flex-1 min-w-0 flex flex-col overflow-y-auto p-3 sm:p-4 gap-3 bg-[#10121B]">
            {/* Chemistry Header Bar */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-2.5 border-b border-white/10">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-display font-bold text-[#F4F1EA]">
                    {selectedReaction.titleId}
                  </h3>
                  <span className="text-[11px] font-medium text-[#94A3B8]">
                    {selectedReaction.subtitleEn}
                  </span>
                </div>
                <div className="mt-1 font-mono text-xs sm:text-sm font-bold text-[#FDE68A] tracking-tight break-words">
                  {displayedEquation}
                </div>
              </div>

              {/* Clean Unboxed Metadata Strip */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] shrink-0">
                <span className="inline-flex items-center gap-1 font-semibold text-[#CBD5E1]">
                  {selectedReaction.visualMode === '3d' ? (
                    <Box className="w-3.5 h-3.5 text-[#FF8733]" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                  )}
                  {selectedReaction.visualMode === '3d' ? 'Simulasi 3D' : 'Animasi 2D'}
                </span>
                <span className="text-white/20">·</span>
                <span className="font-semibold text-[#A6A9B7]">{categoryLabel}</span>
                <span className="text-white/20">·</span>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    selectedReaction.thermodynamics === 'exothermic'
                      ? 'text-[#FB923C]'
                      : 'text-[#38BDF8]'
                  }`}
                >
                  {selectedReaction.thermodynamics === 'exothermic' ? (
                    <Flame className="w-3.5 h-3.5" />
                  ) : (
                    <Thermometer className="w-3.5 h-3.5" />
                  )}
                  {selectedReaction.thermodynamics === 'exothermic' ? 'Eksoterm' : 'Endoterm'}
                </span>
              </div>
            </div>

            {/* Hybrid 3D / 2D Interactive Simulation Stage */}
            <div className="relative w-full h-[270px] sm:h-[320px] lg:h-[345px] shrink-0 rounded-xl overflow-hidden border border-white/10 bg-[#07080F]">
              {selectedReaction.visualMode === '3d' ? (
                <EverydayReactionScene3D
                  key={selectedReaction.id}
                  reactionId={selectedReaction.id}
                  progress={progressPercent / 100}
                  isPlaying={isPlaying}
                  airVentPercent={lpgAirVentPercent}
                />
              ) : (
                <EverydayReactionCanvas2D
                  key={selectedReaction.id}
                  reactionId={selectedReaction.id}
                  progress={progressPercent / 100}
                  isPlaying={isPlaying}
                />
              )}

              {/* Compact Top-Left Stage Status Readout */}
              <div className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-2 bg-[#09090D]/80 px-2.5 py-1 rounded-lg border border-white/10">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  {isLpgBunsen ? bunsenMetrics.labelId : selectedReaction.reactionTypeId}
                </span>
                <span className="text-white/20">|</span>
                <span className="text-[10px] font-mono text-[#CBD5E1]">
                  {isLpgBunsen
                    ? `Ventilasi ${lpgAirVentPercent}% · ${bunsenMetrics.temperatureC}°C`
                    : selectedReaction.deltaHHint}
                </span>
              </div>

              {/* Sleek Overlaid Vertical HUD Thermometer for 3D Bunsen Burner */}
              {isLpgBunsen && (
                <div
                  aria-label="Termometer nyala api Bunsen"
                  className="pointer-events-none absolute top-3 right-3 bottom-10 w-[72px] rounded-xl bg-[#090B14]/88 border border-white/12 px-2 py-2.5 flex flex-col items-center justify-between shadow-lg"
                >
                  <div className="text-center">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
                      Suhu Api
                    </div>
                    <div
                      className="font-mono text-xs font-extrabold tabular-nums mt-0.5"
                      style={{
                        color:
                          bunsenMetrics.temperatureC <= 80
                            ? '#94A3B8'
                            : bunsenMetrics.flameAccentHex,
                      }}
                    >
                      {bunsenMetrics.temperatureC}°C
                    </div>
                  </div>

                  {/* Vertical Graduated Tube */}
                  <div className="flex-1 w-full flex items-center justify-center gap-1.5 my-2 min-h-[115px]">
                    <div className="h-full flex flex-col justify-between text-[8px] font-mono text-[#64748B] tabular-nums text-right">
                      <span>1500°</span>
                      <span>1000°</span>
                      <span>550°</span>
                      <span>25°</span>
                    </div>
                    <div className="relative w-3.5 h-full rounded-full bg-[#151929] border border-white/15 overflow-hidden flex items-end p-[2px]">
                      <div
                        className="w-full rounded-full transition-all duration-150"
                        style={{
                          height: `${thermometerFillPercent}%`,
                          background:
                            bunsenMetrics.regime === 'complete'
                              ? 'linear-gradient(to top, #F97316 0%, #38BDF8 65%, #BAE6FD 100%)'
                              : bunsenMetrics.regime === 'transition'
                                ? 'linear-gradient(to top, #EF4444 0%, #F59E0B 60%, #38BDF8 100%)'
                                : 'linear-gradient(to top, #DC2626 0%, #F59E0B 70%, #FDE047 100%)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Thermometer Bulb */}
                  <div
                    className="w-5 h-5 rounded-full border border-white/25 transition-colors duration-200"
                    style={{
                      backgroundColor:
                        bunsenMetrics.temperatureC <= 80
                          ? '#475569'
                          : bunsenMetrics.flameAccentHex,
                    }}
                  />
                </div>
              )}
            </div>

            {/* Playback Controls + 0%-100% Reaction Progress Slider */}
            <div className="rounded-xl bg-[#0B0D15] border border-white/10 p-3 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="px-3.5 py-2 rounded-lg bg-[#FF8733] hover:bg-[#FF9852] text-[#09090D] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>{progressPercent >= 99.5 ? 'Putar Ulang' : 'Mulai Reaksi'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-2.5 py-2 rounded-lg bg-[#1A1D2B] hover:bg-[#252A3D] border border-white/10 text-[#E2E8F0] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="flex-1 flex flex-col gap-1 min-w-0">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#A6A9B7]">Progres Reaksi</span>
                    <span className="font-mono font-bold text-[#F4F1EA] tabular-nums">
                      {Math.round(progressPercent)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Slider progres reaksi 0 sampai 100 persen"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(progressPercent)}
                    onChange={(e) => handleSliderChange(Number(e.target.value))}
                    className="w-full h-1.5 rounded-lg cursor-pointer accent-[#FF8733]"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-[#64748B] tabular-nums">
                    <span>0% Awal</span>
                    <span>25% Reaksi</span>
                    <span>85% Produk</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>

              {/* Interactive Ventilasi Udara (Air Vent) Control Deck for 3D Bunsen Burner */}
              {isLpgBunsen && (
                <div className="pt-2.5 border-t border-white/10 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#F4F1EA]">
                      <Wind className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Ventilasi Udara (Air Vent)</span>
                      <span
                        className="font-mono text-[11px] tabular-nums ml-1"
                        style={{ color: bunsenMetrics.flameAccentHex }}
                      >
                        {lpgAirVentPercent}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {[
                        { label: '0% Tertutup', val: 0 },
                        { label: '50% Setengah', val: 50 },
                        { label: '100% Terbuka', val: 100 },
                      ].map((preset) => {
                        const active = lpgAirVentPercent === preset.val;
                        return (
                          <button
                            key={preset.val}
                            type="button"
                            onClick={() => setLpgAirVentPercent(preset.val)}
                            className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                              active
                                ? preset.val === 0
                                  ? 'bg-[#F59E0B] text-[#09090D]'
                                  : preset.val === 100
                                    ? 'bg-[#286BFF] text-white'
                                    : 'bg-[#FF8733] text-[#09090D]'
                                : 'bg-[#171A26] text-[#A6A9B7] hover:text-white hover:bg-[#23283B]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <input
                    type="range"
                    aria-label="Slider ventilasi udara Bunsen 0 sampai 100 persen"
                    min={0}
                    max={100}
                    step={1}
                    value={lpgAirVentPercent}
                    onChange={(e) => setLpgAirVentPercent(Number(e.target.value))}
                    className="w-full h-1.5 rounded-lg cursor-pointer accent-[#38BDF8]"
                  />

                  <div
                    className="text-[11px] leading-relaxed pl-2.5 border-l-2 text-[#CBD5E1]"
                    style={{ borderColor: bunsenMetrics.flameAccentHex }}
                  >
                    <span
                      className="font-bold mr-1.5"
                      style={{ color: bunsenMetrics.flameAccentHex }}
                    >
                      {bunsenMetrics.labelId}:
                    </span>
                    {bunsenMetrics.noteId}
                  </div>
                </div>
              )}
            </div>

            {/* Live 3-Stage Phase Narration Deck Synced to Slider */}
            <div className="rounded-xl bg-[#0D101B] border border-white/10 p-3.5 space-y-3">
              {/* 3-Stage Stepper Header */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'initial', label: '1. Tahap Awal', range: '0–25%', color: '#38BDF8' },
                    { key: 'reacting', label: '2. Reaksi Berlangsung', range: '25–85%', color: '#FF8733' },
                    { key: 'product', label: '3. Produk Akhir', range: '85–100%', color: '#32C48D' },
                  ] as const
                ).map((step) => {
                  const isCurrent = phaseInfo.key === step.key;
                  return (
                    <button
                      key={step.key}
                      type="button"
                      onClick={() =>
                        handleSliderChange(
                          step.key === 'initial' ? 10 : step.key === 'reacting' ? 55 : 95
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#171C2E] border-white/25 text-white'
                          : 'bg-[#090B12] border-white/5 text-[#64748B] hover:text-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold truncate">{step.label}</span>
                        <span
                          className="text-[9px] font-mono tabular-nums shrink-0"
                          style={{ color: isCurrent ? step.color : undefined }}
                        >
                          {step.range}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Stage Molecular Explanation */}
              <div
                className="pl-3 border-l-2 space-y-1"
                style={{ borderColor: phaseInfo.accentHex }}
              >
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
                  <span style={{ color: phaseInfo.accentHex }}>{phaseInfo.labelId}</span>
                  <span className="font-mono text-[#64748B] tabular-nums">
                    ({Math.round(progressPercent)}%)
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-[#F4F1EA] leading-relaxed">
                  {activePhaseNarration}
                </p>
              </div>

              {/* Compact Molecular Summary + Everyday Context Footer */}
              <div className="pt-2.5 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                <div>
                  <span className="font-bold text-[#94A3B8] uppercase tracking-wider text-[10px]">
                    Mekanisme Molekuler
                  </span>
                  <p className="mt-0.5 text-[#CBD5E1] leading-relaxed">
                    {selectedReaction.molecularSummaryId}
                  </p>
                </div>
                <div>
                  <span className="font-bold text-[#94A3B8] uppercase tracking-wider text-[10px]">
                    Contoh Sehari-hari
                  </span>
                  <p className="mt-0.5 text-[#CBD5E1] leading-relaxed">
                    {selectedReaction.everydayContextId}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[10px] text-[#7DD3FC]">
                    {selectedReaction.keySpecies.map((sp) => (
                      <span key={sp} className="px-1.5 py-0.5 rounded bg-[#161B2E] border border-white/10">
                        {sp}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
