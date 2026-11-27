import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Grid3x3, Play, RotateCcw } from 'lucide-react';
import { ELEMENTS_118 } from '../data/elements';
import { CATEGORY_META_BY_ID } from '../data/categories';
import { ChemicalElement } from '../types/game';
import {
  InteractiveErlenmeyerFlask,
  deriveFlaskReagentPalette,
} from './ui/InteractiveErlenmeyerFlask';
import { triggerGalaxyFluidPulse } from './ui/GalaxyBackground';
import { playFlaskSwirlSound } from '../utils/sound';

export interface SavedSessionSummary {
  activeTeamName: string;
  teamCount: number;
  updatedAt: number;
}

export interface HomeScreenProps {
  onPlay: () => void;
  onNewGame: () => void;
  onOpenResearchLab: () => void;
  onBack?: () => void;
  onActiveAccentChange?: (hex: string) => void;
  savedSession: SavedSessionSummary | null;
}

const SHELL_LETTERS = ['K', 'L', 'M', 'N', 'O', 'P'] as const;

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onPlay,
  onNewGame,
  onOpenResearchLab,
  onBack,
  onActiveAccentChange,
  savedSession,
}) => {
  const tungsten = useMemo<ChemicalElement>(() => {
    return (
      ELEMENTS_118.find((el) => el.atomicNumber === 74) ??
      ELEMENTS_118[73] ??
      ELEMENTS_118[0]
    );
  }, []);

  const tungstenShells = useMemo(() => {
    const shells = tungsten.electronShells?.length
      ? tungsten.electronShells
      : [2, 8, 18, 32, 12, 2];
    return shells.map((electrons, idx) => ({
      index: idx,
      letter: SHELL_LETTERS[idx] ?? `S${idx + 1}`,
      electrons,
      radius: 42 + idx * 24,
      durationSec: 16 + idx * 7,
      clockwise: idx % 2 === 0,
      isValence: idx === shells.length - 1,
    }));
  }, [tungsten]);

  const [selectedShellIndex, setSelectedShellIndex] = useState<number>(
    Math.max(0, tungstenShells.length - 1)
  );
  // Click locks the active element reagent color; hover previews temporarily while over the mini table
  const [lockedElement, setLockedElement] = useState<ChemicalElement>(tungsten);
  const [previewElement, setPreviewElement] = useState<ChemicalElement | null>(null);
  const [flaskSwirlActive, setFlaskSwirlActive] = useState(false);
  const [flaskResetSignal, setFlaskResetSignal] = useState(0);
  const [resetFeedback, setResetFeedback] = useState(false);

  const activeElement = previewElement ?? lockedElement;

  const handleBackReset = () => {
    setSelectedShellIndex(Math.max(0, tungstenShells.length - 1));
    setLockedElement(tungsten);
    setPreviewElement(null);
    setFlaskSwirlActive(false);
    setFlaskResetSignal((c) => c + 1);
    setResetFeedback(true);
    window.setTimeout(() => setResetFeedback(false), 1400);
    onBack?.();
  };

  const activeShell =
    tungstenShells[selectedShellIndex] ?? tungstenShells[tungstenShells.length - 1];
  const activeCategory = activeElement.category
    ? CATEGORY_META_BY_ID[activeElement.category]
    : undefined;
  const activeReagentPalette = useMemo(
    () => deriveFlaskReagentPalette(activeElement.category),
    [activeElement.category]
  );

  // Sync the global cosmic fluid background dye palette smoothly with the active flask reagent color
  useEffect(() => {
    onActiveAccentChange?.(activeReagentPalette.baseHex);
  }, [activeReagentPalette.baseHex, onActiveAccentChange]);

  const handleFlaskSwirlTrigger = useCallback(
    (origin: { clientX: number; clientY: number; hexColor: string }) => {
      triggerGalaxyFluidPulse(origin);
      playFlaskSwirlSound();
    },
    []
  );

  const positionedElements = useMemo(() => {
    return ELEMENTS_118.map((el) => {
      let col = el.groupNumber ?? 1;
      let row = el.period ?? 1;
      if (el.atomicNumber >= 57 && el.atomicNumber <= 71) {
        row = 9;
        col = el.atomicNumber - 57 + 4;
      } else if (el.atomicNumber >= 89 && el.atomicNumber <= 103) {
        row = 10;
        col = el.atomicNumber - 89 + 4;
      }
      return { el, col, row };
    });
  }, []);

  return (
    <div className="min-h-screen bg-transparent text-[#F4F1EA] flex flex-col justify-between relative overflow-hidden">

      {/* Top Bar with mandatory top-left Back button */}
      <header className="relative z-20 w-full max-w-[1440px] mx-auto px-5 sm:px-8 pt-5 pb-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBackReset}
            title="Reset homescreen visual state"
            aria-label="Back / Reset homescreen view"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0B0D16]/85 backdrop-blur-md border border-white/15 hover:border-[#286BFF] hover:bg-[#191C2A]/90 text-xs sm:text-sm font-semibold text-[#F4F1EA] flex items-center gap-2 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#286BFF] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#A6A9B7] shrink-0" />
            <span>Back</span>
          </button>
          {resetFeedback && (
            <span className="text-xs font-mono text-[#32C48D] whitespace-nowrap drop-shadow-[0_1px_6px_rgba(4,5,10,0.9)]">
              View reset
            </span>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-3 text-xs font-mono text-[#C8CCD9] tabular-nums drop-shadow-[0_1px_8px_rgba(4,5,10,0.9)]">
          <span>Research Edition</span>
          <span aria-hidden="true">·</span>
          <span>118 Elements</span>
          <span aria-hidden="true">·</span>
          <span>130-Tile 3D Board</span>
        </div>
      </header>

      {/* Main 3-Column Stage: Left Tungsten Bohr | Center Title + Play + Footer | Right Tilted Ptable + Interactive Reagent Flask */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-6">
        {/* LEFT ZONE: Tungsten (W, Z=74) Bohr Shell Model */}
        <section
          aria-label="Tungsten Bohr atomic shell model"
          className="lg:col-span-4 order-2 lg:order-1 flex flex-col items-center justify-center gap-4"
        >
          <div className="relative w-full max-w-[368px] aspect-square flex items-center justify-center">
            {/* Soft dark radial backdrop/vignette so bright fluid swirls never wash out Tungsten's rings */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-5 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(5,6,11,0.78) 0%, rgba(5,6,11,0.45) 55%, transparent 75%)',
              }}
            />

            <svg
              viewBox="0 0 360 360"
              className="relative z-10 w-full h-full overflow-visible select-none"
              role="img"
              aria-label={`Bohr shell model of ${tungsten.nameEn} (${tungsten.symbol}, Z=${tungsten.atomicNumber})`}
            >
              <defs>
                <radialGradient id="tungstenNucleusGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFBE6B" stopOpacity="0.98" />
                  <stop offset="52%" stopColor="#FF7800" stopOpacity="0.52" />
                  <stop offset="100%" stopColor="#286BFF" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="tungstenCore" cx="38%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#FFE1AC" />
                  <stop offset="55%" stopColor="#FF8733" />
                  <stop offset="100%" stopColor="#B84B0A" />
                </radialGradient>
                <filter id="tungstenRingGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="1.6" result="ringBlur" />
                  <feMerge>
                    <feMergeNode in="ringBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="tungstenSelectedGlow" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="2.6" result="selBlur" />
                  <feMerge>
                    <feMergeNode in="selBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Soft nucleus ambient glow */}
              <circle cx="180" cy="180" r="48" fill="url(#tungstenNucleusGlow)" />

              {/* 6 High-Contrast Bohr Electron Shells: K(2), L(8), M(18), N(32), O(12), P(2) */}
              {tungstenShells.map((shell) => {
                const isSelected = activeShell?.index === shell.index;
                const strokeColor = isSelected
                  ? '#FF9642'
                  : shell.isValence
                  ? 'rgba(255, 166, 92, 0.84)'
                  : 'rgba(186, 224, 255, 0.54)';

                return (
                  <g key={shell.letter}>
                    <circle
                      cx="180"
                      cy="180"
                      r={shell.radius}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 2.35 : shell.isValence ? 1.65 : 1.45}
                      strokeDasharray={shell.isValence && !isSelected ? '5 4' : undefined}
                      filter={isSelected ? 'url(#tungstenSelectedGlow)' : 'url(#tungstenRingGlow)'}
                      className="cursor-pointer transition-colors duration-150"
                      onClick={() => setSelectedShellIndex(shell.index)}
                      onMouseEnter={() => setSelectedShellIndex(shell.index)}
                    />

                    {/* Rotating electron group */}
                    <g
                      className={shell.clockwise ? 'ptm-orbit-cw' : 'ptm-orbit-ccw'}
                      style={
                        {
                          '--orbit-duration': `${shell.durationSec}s`,
                          transformOrigin: '180px 180px',
                        } as React.CSSProperties
                      }
                    >
                      {Array.from({ length: shell.electrons }).map((_, eIdx) => {
                        const angle = (eIdx / shell.electrons) * Math.PI * 2;
                        const ex = 180 + Math.cos(angle) * shell.radius;
                        const ey = 180 + Math.sin(angle) * shell.radius;
                        const electronFill = isSelected
                          ? '#FF9F4D'
                          : shell.isValence
                          ? '#FFC285'
                          : '#93C5FD';
                        const electronStroke = isSelected
                          ? '#FFF1E0'
                          : shell.isValence
                          ? '#FFF4E6'
                          : '#E0F2FE';

                        return (
                          <circle
                            key={`${shell.letter}-${eIdx}`}
                            cx={ex}
                            cy={ey}
                            r={isSelected ? 3.9 : shell.isValence ? 3.5 : 2.65}
                            fill={electronFill}
                            stroke={electronStroke}
                            strokeWidth={isSelected ? 0.85 : 0.55}
                            opacity={isSelected ? 1 : 0.96}
                          />
                        );
                      })}
                    </g>
                  </g>
                );
              })}

              {/* Tungsten Nucleus */}
              <circle
                cx="180"
                cy="180"
                r="22.5"
                fill="url(#tungstenCore)"
                stroke="#FFE8C2"
                strokeWidth="1.5"
              />
              <text
                x="180"
                y="178"
                textAnchor="middle"
                fill="#09090D"
                fontFamily="Outfit, sans-serif"
                fontSize="15"
                fontWeight="800"
              >
                W
              </text>
              <text
                x="180"
                y="192"
                textAnchor="middle"
                fill="#09090D"
                fontFamily="JetBrains Mono, monospace"
                fontSize="9"
                fontWeight="700"
              >
                74
              </text>
            </svg>
          </div>

          {/* Dark Glass Element Info & Shell Selector Container */}
          <div className="w-full max-w-[368px] bg-[#05060B]/70 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2.5 space-y-2.5 text-center shadow-[0_12px_32px_rgba(4,5,10,0.55)]">
            <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#C8CCD9] tabular-nums">
              <span className="text-[#F4F1EA] font-semibold">
                {tungsten.atomicNumber} {tungsten.symbol} · {tungsten.nameEn}
              </span>
              <span aria-hidden="true">·</span>
              <span>{tungsten.atomicMassDisplay} u</span>
            </div>

            <div
              role="group"
              aria-label="Tungsten electron shell selector"
              className="grid grid-cols-6 gap-1.5"
            >
              {tungstenShells.map((shell) => {
                const selected = activeShell?.index === shell.index;
                return (
                  <button
                    key={shell.letter}
                    type="button"
                    onClick={() => setSelectedShellIndex(shell.index)}
                    className={`py-1.5 px-1 rounded-lg border text-[11px] font-mono tabular-nums cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF8733] ${
                      selected
                        ? 'bg-[#2E1E12]/95 border-[#FF9642] text-[#FFC082] font-bold'
                        : 'bg-[#0F121D]/85 border-white/12 text-[#C8CCD9] hover:text-[#F4F1EA] hover:border-white/30'
                    }`}
                  >
                    {shell.letter}
                    {shell.electrons}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] font-mono text-[#C8CCD9] tabular-nums">
              Shell {activeShell?.letter}: {activeShell?.electrons} e⁻ · {tungsten.electronConfig}
            </div>
          </div>
        </section>

        {/* CENTER ZONE: Hero Title, Play CTA, Secondary Navigation & Footer */}
        <section className="relative lg:col-span-4 order-1 lg:order-2 flex flex-col items-center text-center justify-center gap-7 py-4 px-2">
          {/* Subtle dark radial scrim behind center hero block for effortless typography contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 -inset-y-6 rounded-3xl"
            style={{
              background:
                'radial-gradient(ellipse at 50% 48%, rgba(5, 6, 11, 0.72) 0%, rgba(5, 6, 11, 0.44) 52%, transparent 78%)',
            }}
          />

          <div className="relative z-10 space-y-4 max-w-md">
            <p className="font-mono text-xs font-semibold tracking-wider text-[#FF9642] drop-shadow-[0_2px_8px_rgba(4,5,10,0.92)]">
              V2 · Research Edition
            </p>
            <h1
              className="font-display font-extrabold tracking-tight text-[#F4F1EA] leading-[1.04] drop-shadow-[0_4px_20px_rgba(4,5,10,0.88)]"
              style={{
                fontSize: 'clamp(2.35rem, 3.6vw, 3.5rem)',
                textWrap: 'balance',
              }}
            >
              PERIODIC TABLE MONOPOLY
            </h1>
            <p className="text-sm sm:text-[15px] text-[#D2D6E2] leading-relaxed drop-shadow-[0_2px_10px_rgba(4,5,10,0.94)]">
              3D Chemistry Monopoly board merged with an interactive 118-element Periodic Explorer,
              3D orbitals, compounds, and temperature phase simulation.
            </p>
          </div>

          <div className="relative z-10 w-full max-w-xs flex flex-col items-stretch gap-3">
            <button
              type="button"
              onClick={onPlay}
              className="w-full min-h-[52px] px-8 py-3.5 rounded-xl bg-[#7029FF] hover:bg-[#5F1EE3] active:scale-[0.99] text-white font-display font-bold text-base tracking-wide shadow-[0_12px_36px_rgba(112,41,255,0.44)] flex items-center justify-center gap-2.5 cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7029FF] whitespace-nowrap shrink-0"
            >
              <Play className="w-5 h-5 fill-current shrink-0" />
              <span>Play</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onNewGame}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B0D16]/85 backdrop-blur-md border border-white/15 hover:border-[#286BFF] hover:bg-[#191C2A]/90 text-xs font-semibold text-[#F4F1EA] flex items-center justify-center gap-1.5 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#286BFF] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#286BFF] shrink-0" />
                <span>New Game</span>
              </button>

              <button
                type="button"
                onClick={onOpenResearchLab}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B0D16]/85 backdrop-blur-md border border-white/15 hover:border-[#FF8733] hover:bg-[#191C2A]/90 text-xs font-semibold text-[#F4F1EA] flex items-center justify-center gap-1.5 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF8733] whitespace-nowrap shrink-0"
              >
                <Grid3x3 className="w-3.5 h-3.5 text-[#FF8733] shrink-0" />
                <span>Research Lab</span>
              </button>
            </div>

            {savedSession && (
              <p className="text-xs font-mono text-[#C8CCD9] tabular-nums pt-0.5 drop-shadow-[0_2px_8px_rgba(4,5,10,0.92)]">
                Saved match · {savedSession.teamCount} teams · Turn: {savedSession.activeTeamName}
              </p>
            )}
          </div>

          <footer className="relative z-10 w-full max-w-xs pt-5 border-t border-white/12">
            <p className="font-mono text-xs text-[#C8CCD9] drop-shadow-[0_1px_6px_rgba(4,5,10,0.9)]">
              © Akhdan Habibi Ramadhani
            </p>
          </footer>
        </section>

        {/* RIGHT ZONE: Floating Tilted Periodic Table + Dynamic Interactive Erlenmeyer Flask */}
        <section
          aria-label="Floating periodic table and interactive reagent Erlenmeyer flask"
          className="lg:col-span-4 order-3 flex flex-col items-center justify-center gap-4"
        >
          <div className="relative w-full max-w-[436px] pt-2 pb-4 flex flex-col items-center">
            {/* Floating Tilted Periodic Table (z-10, below foreground flask stacking layer) */}
            <div className="relative z-10 w-full flex justify-center lg:justify-start pr-4 sm:pr-10">
              <div
                onMouseLeave={() => setPreviewElement(null)}
                className="ptm-ptable-float w-[310px] sm:w-[345px] bg-[#141621]/92 backdrop-blur-sm border border-white/15 rounded-2xl p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.68)]"
              >
                <div
                  className="grid gap-[2px]"
                  style={{
                    gridTemplateColumns: 'repeat(18, minmax(0, 1fr))',
                    gridTemplateRows: 'repeat(10, minmax(0, 1fr))',
                  }}
                >
                  {positionedElements.map(({ el, col, row }) => {
                    const meta = el.category ? CATEGORY_META_BY_ID[el.category] : undefined;
                    const isLocked = lockedElement.atomicNumber === el.atomicNumber;
                    const isPreview = previewElement?.atomicNumber === el.atomicNumber;
                    const isHighlighted = isPreview || isLocked;

                    return (
                      <button
                        key={el.atomicNumber}
                        type="button"
                        onMouseEnter={() => setPreviewElement(el)}
                        onFocus={() => setPreviewElement(el)}
                        onBlur={() => setPreviewElement(null)}
                        onClick={() => {
                          setLockedElement(el);
                          setPreviewElement(null);
                        }}
                        aria-label={`${el.nameEn} (${el.symbol}) — click to set flask reagent color`}
                        aria-pressed={isLocked}
                        style={{
                          gridColumn: col,
                          gridRow: row,
                          backgroundColor: isHighlighted
                            ? meta?.accentHex || '#286BFF'
                            : meta?.surfaceHex || '#20222D',
                          borderColor: isLocked
                            ? '#FFFFFF'
                            : isPreview
                            ? '#F4F1EA'
                            : meta?.borderHex || 'rgba(255,255,255,0.12)',
                        }}
                        className="aspect-square rounded-[2px] border flex items-center justify-center text-[6px] sm:text-[7px] font-mono font-bold leading-none text-[#F4F1EA] cursor-pointer transition-transform duration-150 hover:scale-125 hover:z-10 focus-visible:outline-1 focus-visible:outline-white"
                      >
                        {el.symbol}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Foreground Interactive Erlenmeyer Flask (isolated at z-30, never blocked by tilted mini table) */}
            <div className="relative z-30 pointer-events-auto -mt-8 sm:-mt-10 self-end mr-1 sm:mr-2 isolate">
              <InteractiveErlenmeyerFlask
                categoryId={activeElement.category}
                elementSymbol={activeElement.symbol}
                elementNameEn={activeElement.nameEn}
                resetSignal={flaskResetSignal}
                onSwirlStateChange={setFlaskSwirlActive}
                onSwirlTrigger={handleFlaskSwirlTrigger}
              />
            </div>

            {/* Frosted Dark Caption Pill under the mini Periodic Table / Erlenmeyer flask */}
            <div className="relative z-20 mt-2 max-w-full bg-[#05060B]/75 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 text-center font-mono text-[11px] text-[#C8CCD9] tabular-nums shadow-[0_8px_24px_rgba(4,5,10,0.55)]">
              <span className="text-[#F4F1EA] font-semibold">
                {activeElement.atomicNumber} · {activeElement.symbol} · {activeElement.nameEn}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{activeCategory?.nameEn ?? activeElement.category}</span>
              <span aria-hidden="true"> · </span>
              <span
                className="font-semibold transition-colors duration-500"
                style={{ color: activeReagentPalette.meniscusHex }}
              >
                {flaskSwirlActive ? 'Swirling Reagent' : 'Click flask to swirl'}
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
