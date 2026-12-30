import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Atom,
  Box,
  FlaskConical,
  Gauge,
  Play,
  Radiation,
  RotateCcw,
  Search,
  SearchCheck,
  Sigma,
  TestTube2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  HubLaunchIntent,
  HubSearchResult,
  HubTab,
  searchScienceHub,
} from '../types/hub';

export interface SavedSessionSummary {
  activeTeamName: string;
  teamCount: number;
  updatedAt: number;
}

export interface HomeScreenProps {
  savedSession: SavedSessionSummary | null;
  onNavigate: (tab: HubTab, intent?: Omit<HubLaunchIntent, 'nonce'>) => void;
}

const FEATURED_QUICK_LAUNCH: Array<{
  id: string;
  label: string;
  tab: HubTab;
  intent: Omit<HubLaunchIntent, 'nonce'>;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}> = [
  {
    id: 'ql-function-wars',
    label: 'Function Wars',
    tab: 'math',
    intent: {},
    icon: Sigma,
    accentClass: 'text-[#34D399]',
  },
  {
    id: 'ql-electric-cooling',
    label: 'Cooling & AI Lab',
    tab: 'electric',
    intent: { electricFeature: 'cooling-sustainability', electricSubTab: 'cooling' },
    icon: Zap,
    accentClass: 'text-[#38BDF8]',
  },
  {
    id: 'ql-wind-tunnel',
    label: 'Wind Tunnel 2D/3D',
    tab: 'physics',
    intent: { physicsModule: 'wind-tunnel', windTunnelMode: '2d' },
    icon: Wind,
    accentClass: 'text-[#38BDF8]',
  },
  {
    id: 'ql-pltn',
    label: 'PLTN Simulator',
    tab: 'chemistry',
    intent: { chemistryTool: 'nuclear_pltn' },
    icon: Radiation,
    accentClass: 'text-[#4ADE80]',
  },
  {
    id: 'ql-detektif',
    label: 'Detektif Kimia',
    tab: 'chemistry',
    intent: { chemistryTool: 'mystery_lab' },
    icon: SearchCheck,
    accentClass: 'text-[#F59E0B]',
  },
  {
    id: 'ql-titrasi',
    label: 'Titrasi 3D',
    tab: 'chemistry',
    intent: { chemistryTool: 'titration_3d' },
    icon: TestTube2,
    accentClass: 'text-[#F472B6]',
  },
  {
    id: 'ql-fase',
    label: 'Ruang Fase',
    tab: 'chemistry',
    intent: { chemistryTool: 'phase_chamber' },
    icon: Gauge,
    accentClass: 'text-[#A78BFA]',
  },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({ savedSession, onNavigate }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const searchResults = useMemo(
    () => searchScienceHub(searchQuery, 9),
    [searchQuery]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [searchQuery]);

  useEffect(() => {
    if (!isSearchOpen) return undefined;
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [isSearchOpen]);

  const handleSelectResult = (result: HubSearchResult) => {
    setIsSearchOpen(false);
    setSearchQuery('');
    onNavigate(result.tab, result.intent);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isSearchOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsSearchOpen(true);
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (searchResults.length > 0 ? (idx + 1) % searchResults.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) =>
        searchResults.length > 0 ? (idx - 1 + searchResults.length) % searchResults.length : 0
      );
    } else if (e.key === 'Enter' && searchResults[activeIndex]) {
      e.preventDefault();
      handleSelectResult(searchResults[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsSearchOpen(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-68px)] flex flex-col justify-between px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-6">
      <main className="max-w-[1380px] mx-auto w-full flex-1 flex flex-col justify-center gap-8 sm:gap-10">
        {/* HERO SECTION + SMART GLOBAL SEARCH */}
        <section className="relative text-center flex flex-col items-center gap-5 max-w-3xl mx-auto w-full">
          <div className="space-y-3">
            <p className="font-mono text-xs text-[#7DD3FC] tracking-wide">
              Kimia 3D · Fisika Komputasi · Electric &amp; AI Cooling · Function Wars · Periodic Monopoly
            </p>
            <h1
              className="font-display font-extrabold tracking-tight text-[#F4F1EA] leading-[1.06] drop-shadow-[0_4px_24px_rgba(2,6,23,0.9)]"
              style={{
                fontSize: 'clamp(2.25rem, 4.4vw, 3.65rem)',
                textWrap: 'balance',
              }}
            >
              Nexus Science Lab 3D
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1] max-w-xl mx-auto leading-relaxed drop-shadow-[0_2px_12px_rgba(2,6,23,0.85)]">
              Pusat laboratorium sains interaktif multi-disiplin untuk mengeksplorasi unsur, reaksi, aerodinamika, sistem kelistrikan &amp; pendinginan AI, matematika, hingga permainan papan 3D.
            </p>
          </div>

          {/* Smart Global Search Input */}
          <div ref={searchBoxRef} className="relative w-full max-w-xl z-30">
            <div className="relative flex items-center rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/15 focus-within:border-[#38BDF8] shadow-[0_14px_40px_rgba(2,6,23,0.65)] transition-colors">
              <Search className="w-4 h-4 text-[#94A3B8] ml-4 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onKeyDown={handleSearchKeyDown}
                aria-label="Cari simulasi, unsur, senyawa, atau laboratorium"
                placeholder="Cari simulasi, unsur, atau lab... (mis. Tokamak, Titrasi, Wind Tunnel, NaCl, Fosil)"
                className="w-full bg-transparent px-3 py-3.5 text-sm text-[#F4F1EA] placeholder:text-[#94A3B8]/80 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setIsSearchOpen(true);
                  }}
                  aria-label="Hapus pencarian"
                  className="mr-3 p-1 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Instant Search Dropdown */}
            {isSearchOpen && (
              <div
                role="listbox"
                aria-label="Hasil pencarian global"
                className="absolute left-0 right-0 mt-2 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-white/15 shadow-[0_24px_60px_rgba(2,6,23,0.88)] overflow-hidden text-left max-h-[340px] overflow-y-auto"
              >
                {searchResults.length === 0 ? (
                  <div className="px-4 py-5 text-xs text-[#94A3B8] text-center">
                    Tidak ditemukan hasil untuk &ldquo;{searchQuery}&rdquo;. Coba ketik{' '}
                    <span className="font-mono text-[#7DD3FC]">Tokamak</span>,{' '}
                    <span className="font-mono text-[#7DD3FC]">NaCl</span>, atau{' '}
                    <span className="font-mono text-[#7DD3FC]">Wind Tunnel</span>.
                  </div>
                ) : (
                  <div className="p-1.5 space-y-0.5">
                    {searchResults.map((item, idx) => {
                      const highlighted = idx === activeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={highlighted}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelectResult(item)}
                          className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            highlighted
                              ? 'bg-[#286BFF]/25 text-white'
                              : 'text-[#E2E8F0] hover:bg-white/6'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#94A3B8] truncate">
                              {item.subtitle}
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-[#7DD3FC] whitespace-nowrap shrink-0">
                            {item.group}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 5 PRIMARY BENTO GLASS PORTAL CARDS */}
        <section
          aria-label="Portal Disiplin Sains Utama"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 items-stretch"
        >
          {/* Card 1: Chemistry Lab */}
          <article className="group rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 hover:border-[#38BDF8]/60 p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_16px_44px_rgba(2,6,23,0.45)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#06B6D4]/20 border border-[#38BDF8]/40 flex items-center justify-center">
                  <FlaskConical className="w-5 h-5 text-[#38BDF8]" />
                </div>
                <span className="font-mono text-[11px] text-[#7DD3FC] tabular-nums">
                  118 Unsur · 75 Senyawa
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-[#F4F1EA]">Chemistry Lab</h2>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  118 Unsur SPU, 75 Senyawa 3D, 20 Reaksi, Nuclear Lab, Titrasi, Detektif Kimia, dan Fosil.
                </p>
              </div>

              <div className="text-[11px] font-mono text-[#94A3B8] pt-1">
                Orbital 3D · PLTN &amp; Tokamak · Ruang Fase
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('chemistry')}
              className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#286BFF] hover:bg-[#1D57DC] text-white text-xs sm:text-sm font-bold flex items-center justify-between cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>Buka Chemistry Lab</span>
              <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </article>

          {/* Card 2: Physics Lab */}
          <article className="group rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 hover:border-[#F59E0B]/60 p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_16px_44px_rgba(2,6,23,0.45)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/20 border border-[#F59E0B]/40 flex items-center justify-center">
                  <Wind className="w-5 h-5 text-[#FBBF24]" />
                </div>
                <span className="font-mono text-[11px] text-[#FCD34D] tabular-nums">
                  7 Modul Fisika
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-[#F4F1EA]">Physics Lab</h2>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  Wind Tunnel CFD, Optics, Gravity, Wave Tank, Electromagnetism, Mechanics &amp; Chaos, dan Thermodynamics.
                </p>
              </div>

              <div className="text-[11px] font-mono text-[#94A3B8] pt-1">
                7 Simulasi Aktif · 2D Canvas &amp; 3D WebGL
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('physics', { physicsModule: 'wind-tunnel', windTunnelMode: '2d' })}
              className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-[#F59E0B] border border-[#F59E0B]/50 text-[#FEF3C7] hover:text-slate-950 text-xs sm:text-sm font-bold flex items-center justify-between cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>Buka Physics Lab</span>
              <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </article>

          {/* Card 3: Electric Lab */}
          <article className="group rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 hover:border-[#0EA5E9]/65 p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_16px_44px_rgba(2,6,23,0.45)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#0EA5E9]/20 border border-[#38BDF8]/45 flex items-center justify-center">
                  <Zap className="w-5 h-5 text-[#38BDF8]" />
                </div>
                <span className="font-mono text-[11px] text-[#7DD3FC] tabular-nums">
                  3 Modul Electric
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-[#F4F1EA]">Electric</h2>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  Cooling PC, Server &amp; Datacenter (7 sistem + uji cairan immersion), Sustainability of AI, serta Tinkering &amp; 3D PC Builder.
                </p>
              </div>

              <div className="text-[11px] font-mono text-[#94A3B8] pt-1">
                Cooling Lab · AI Impact · Builder &amp; Circuits
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onNavigate('electric', {
                  electricFeature: 'cooling-sustainability',
                  electricSubTab: 'cooling',
                })
              }
              className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-slate-950 text-xs sm:text-sm font-bold flex items-center justify-between cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>Buka Electric Lab</span>
              <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </article>

          {/* Card 4: Function Wars (Math Arena) */}
          <article className="group rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 hover:border-[#10B981]/65 p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_16px_44px_rgba(2,6,23,0.45)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#10B981]/20 border border-[#34D399]/45 flex items-center justify-center">
                  <Sigma className="w-5 h-5 text-[#34D399]" />
                </div>
                <span className="font-mono text-[11px] text-[#6EE7B7] tabular-nums">
                  Math Arena 2D
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-[#F4F1EA]">Function Wars</h2>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  Artileri fungsi matematika f(x) di bidang Kartesius dengan kawah penghancur, kombo, dan keypad arcade.
                </p>
              </div>

              <div className="text-[11px] font-mono text-[#94A3B8] pt-1">
                Solo Target · Vs AI 3v3 · 2P Hotseat
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('math')}
              className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-slate-950 text-xs sm:text-sm font-bold flex items-center justify-between cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>Main Function Wars</span>
              <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </article>

          {/* Card 4: Periodic Monopoly */}
          <article className="group rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/12 hover:border-[#A855F7]/60 p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_16px_44px_rgba(2,6,23,0.45)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#7029FF]/25 border border-[#A855F7]/45 flex items-center justify-center">
                  <Box className="w-5 h-5 text-[#C084FC]" />
                </div>
                <span className="font-mono text-[11px] text-[#D8B4FE] tabular-nums">
                  130 Petak 3D
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-[#F4F1EA]">Periodic Monopoly</h2>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  3D Board Game (Mode Klasik &amp; AI) dengan lelang unsur, kuis kimia, dan ekonomi laboratorium.
                </p>
              </div>

              <div className="text-[11px] font-mono text-[#94A3B8] pt-1 tabular-nums">
                {savedSession
                  ? `Sesi tersimpan · ${savedSession.teamCount} tim · Giliran ${savedSession.activeTeamName}`
                  : 'Mode Klasik · Lawan AI · Online Sync'}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('monopoly', { monopolyAction: 'resume' })}
                className="flex-1 min-h-[42px] px-4 py-2.5 rounded-xl bg-[#7029FF] hover:bg-[#5E1FE0] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>{savedSession ? 'Lanjutkan' : 'Mainkan 3D'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('monopoly', { monopolyAction: 'new-game' })}
                title="Mulai pertandingan baru"
                aria-label="Mulai pertandingan Monopoly baru"
                className="min-h-[42px] px-3 py-2.5 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-white/15 text-[#E2E8F0] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Baru</span>
              </button>
            </div>
          </article>
        </section>

        {/* FEATURED QUICK-LAUNCH HORIZONTAL STRIP */}
        <section aria-label="Akses Cepat Simulasi Unggulan" className="space-y-2.5">
          <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#94A3B8]">
            <Atom className="w-3.5 h-3.5 text-[#7DD3FC]" />
            <span>Akses Cepat Lab Unggulan</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {FEATURED_QUICK_LAUNCH.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.tab, item.intent)}
                  className="px-3.5 py-2 rounded-xl bg-slate-950/65 backdrop-blur-md border border-white/12 hover:border-[#38BDF8]/60 hover:bg-slate-900/85 text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-2 cursor-pointer transition-all duration-150 whitespace-nowrap shrink-0"
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${item.accentClass}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-[1380px] mx-auto w-full pt-6 mt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#94A3B8]">
        <span>© Akhdan Habibi Ramadhani</span>
        <span>Nexus Science Lab 3D · Interactive STEM Observatory</span>
      </footer>
    </div>
  );
};
