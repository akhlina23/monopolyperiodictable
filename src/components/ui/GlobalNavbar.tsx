import React, { useEffect, useRef, useState } from 'react';
import {
  Atom,
  Box,
  Check,
  FlaskConical,
  Home,
  Palette,
  Settings,
  Shield,
  Sigma,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { FLUID_THEME_OPTIONS, FluidThemeId, HubTab } from '../../types/hub';

export interface GlobalNavbarProps {
  activeTab: HubTab;
  onSelectTab: (tab: HubTab) => void;
  fluidTheme: FluidThemeId;
  onSelectFluidTheme: (theme: FluidThemeId) => void;
  activeAdaptiveSwatchHex: string;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onOpenAdmin: () => void;
  gpuGuardActive?: boolean;
}

const NAV_TABS: Array<{
  id: HubTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'chemistry', label: 'Chemistry Lab', shortLabel: 'Kimia', icon: FlaskConical },
  { id: 'physics', label: 'Physics Lab', shortLabel: 'Fisika', icon: Wind },
  { id: 'electric', label: 'Electric', shortLabel: 'Electric', icon: Zap },
  { id: 'math', label: 'Function Wars', shortLabel: 'Math', icon: Sigma },
  { id: 'monopoly', label: 'Monopoly', shortLabel: 'Monopoly', icon: Box },
];

export const GlobalNavbar: React.FC<GlobalNavbarProps> = ({
  activeTab,
  onSelectTab,
  fluidTheme,
  onSelectFluidTheme,
  activeAdaptiveSwatchHex,
  isMuted,
  onToggleMute,
  onOpenSettings,
  onOpenAdmin,
}) => {
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isPaletteOpen) return undefined;
    const handlePointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsPaletteOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPaletteOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPaletteOpen]);

  const currentThemeObj =
    FLUID_THEME_OPTIONS.find((opt) => opt.id === fluidTheme) ?? FLUID_THEME_OPTIONS[0];
  const activeSwatch =
    fluidTheme === 'auto' ? activeAdaptiveSwatchHex : currentThemeObj.swatchHex;

  return (
    <div className="sticky top-0 z-40 w-full px-3 sm:px-5 pt-2.5 pb-1 pointer-events-none">
      <header className="pointer-events-auto max-w-[1480px] mx-auto rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 shadow-[0_12px_36px_rgba(2,6,23,0.55)] px-3 sm:px-4 py-2 flex items-center justify-between gap-3">
        {/* Zone 1: Single-line Brand Title */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-2 text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] rounded-lg whitespace-nowrap shrink-0"
        >
          <span className="w-7 h-7 rounded-lg bg-[#286BFF]/25 border border-[#38BDF8]/40 flex items-center justify-center shrink-0 group-hover:border-[#38BDF8] transition-colors">
            <Atom className="w-4 h-4 text-[#7DD3FC]" />
          </span>
          <span className="font-display text-sm sm:text-[15px] font-bold tracking-tight text-[#F4F1EA] whitespace-nowrap">
            Nexus Science Lab 3D
          </span>
        </button>

        {/* Zone 2: Floating Segmented Workspace Navigation */}
        <nav
          aria-label="Navigasi Utama Nexus Science Lab 3D"
          className="flex items-center gap-1 bg-slate-950/75 border border-white/10 rounded-xl p-1 overflow-x-auto max-w-full"
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#38BDF8] ${
                  isActive
                    ? 'bg-[#286BFF] text-white shadow-[0_4px_14px_rgba(40,107,255,0.38)]'
                    : 'text-[#CBD5E1] hover:text-white hover:bg-white/8'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">{tab.label}</span>
                <span className="md:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Right Utility Controls (Fluid Palette Popover + Sound + Settings + Admin) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Fluid Color Palette Popover Trigger */}
          <div ref={popoverRef} className="relative">
            <button
              type="button"
              onClick={() => setIsPaletteOpen((v) => !v)}
              aria-expanded={isPaletteOpen}
              aria-haspopup="menu"
              title="Ubah tema warna latar fluida"
              className={`h-8 px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#38BDF8] ${
                isPaletteOpen
                  ? 'bg-slate-800/90 border-[#38BDF8]/70 text-white'
                  : 'bg-slate-900/75 hover:bg-slate-800/85 border-white/12 text-[#E2E8F0]'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" />
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0 transition-colors duration-300"
                style={{ backgroundColor: activeSwatch }}
              />
              <span className="hidden xl:inline max-w-[92px] truncate">
                {fluidTheme === 'auto' ? 'Auto' : currentThemeObj.label}
              </span>
            </button>

            {isPaletteOpen && (
              <div
                role="menu"
                aria-label="Pilih tema warna latar fluida"
                className="absolute right-0 mt-2 w-64 rounded-2xl bg-slate-950/92 backdrop-blur-xl border border-white/15 shadow-[0_20px_50px_rgba(2,6,23,0.85)] p-2 z-50"
              >
                <div className="px-2.5 pt-1 pb-2 border-b border-white/10">
                  <div className="text-xs font-display font-bold text-[#F4F1EA]">
                    Fluid Color Palette
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    Transisi warna nebula halus di semua tab
                  </div>
                </div>

                <div className="mt-1.5 space-y-1">
                  {FLUID_THEME_OPTIONS.map((opt) => {
                    const selected = fluidTheme === opt.id;
                    const primaryDot =
                      opt.id === 'auto' ? activeAdaptiveSwatchHex : opt.swatchHex;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          onSelectFluidTheme(opt.id);
                          setIsPaletteOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#286BFF]/22 border border-[#38BDF8]/45 text-white'
                            : 'hover:bg-white/8 border border-transparent text-[#CBD5E1]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded-full border border-white/30 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${primaryDot} 0%, ${opt.secondarySwatchHex} 100%)`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold leading-tight truncate">
                              {opt.label}
                            </div>
                            <div className="text-[10px] text-[#94A3B8] truncate">
                              {opt.subtitle}
                            </div>
                          </div>
                        </div>
                        {selected && <Check className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
            title={isMuted ? 'Suara Nonaktif' : 'Suara Aktif'}
            className="w-8 h-8 rounded-xl bg-slate-900/75 hover:bg-slate-800/85 border border-white/12 flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#38BDF8]"
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#F45B69]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#32C48D]" />
            )}
          </button>

          {/* AI / App Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Pengaturan AI dan Aplikasi"
            title="Pengaturan AI & Sistem"
            className="w-8 h-8 rounded-xl bg-slate-900/75 hover:bg-slate-800/85 border border-white/12 text-[#CBD5E1] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#38BDF8]"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          {/* Admin Console */}
          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label="Buka Admin Console"
            title="Admin Console"
            className="w-8 h-8 rounded-xl bg-slate-900/75 hover:bg-slate-800/85 border border-[#FF8733]/40 text-[#FF8733] hover:text-[#FDBA74] flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF8733]"
          >
            <Shield className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>
    </div>
  );
};
