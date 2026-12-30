import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { GameWorkspace } from './components/GameWorkspace';
import { HomeScreen, SavedSessionSummary } from './components/HomeScreen';
import { PhysicsLabHub } from './components/physics-lab/PhysicsLabHub';
import { ElectricLabHub } from './components/electric-lab/ElectricLabHub';
import { FunctionWarsGame } from './components/math-lab/FunctionWarsGame';
import { GalaxyBackground } from './components/ui/GalaxyBackground';
import { GlobalNavbar } from './components/ui/GlobalNavbar';
import { UniversalCalculator } from './components/ui/UniversalCalculator';
import { AISettingsModal } from './components/ai/AISettingsModal';
import { AdminConsoleModal } from './components/admin/AdminConsoleModal';
import { ELEMENTS_LIST } from './engine/gameEngine';
import { createDefaultTeams, createInitialGameState } from './engine/gameActions';
import { loadLocalGame, saveLocalGame } from './storage/indexedDB';
import { BoardColorMode, ChemicalElement, GameState } from './types/game';
import {
  ElectricFeatureLaunchId,
  ElectricSubTabLaunchId,
  FluidThemeId,
  HubLaunchIntent,
  HubTab,
  PhysicsChapterLaunchId,
  PhysicsModuleId,
  PhysicsSectionMode,
  loadStoredFluidTheme,
  resolveFluidPalette,
  saveStoredFluidTheme,
} from './types/hub';
import { soundManager } from './utils/sound';

const LazyPeriodicTableExplorer = lazy(() =>
  import('./components/PeriodicTableExplorer').then((m) => ({
    default: m.PeriodicTableExplorer,
  }))
);

function extractSessionSummary(state: GameState | null): SavedSessionSummary | null {
  if (
    !state ||
    !Array.isArray(state.teams) ||
    state.teams.length < 2 ||
    state.phase === 'GAME_OVER'
  ) {
    return null;
  }
  const activeTeam = state.teams[state.activeTeamIndex] ?? state.teams[0];
  return {
    activeTeamName: activeTeam?.name || 'Tim Hidrogen',
    teamCount: state.teams.length,
    updatedAt: state.updatedAt || Date.now(),
  };
}

export function App() {
  const [activeTab, setActiveTab] = useState<HubTab>('home');
  const [fluidTheme, setFluidTheme] = useState<FluidThemeId>(() => loadStoredFluidTheme());
  const [activeSpuCategory, setActiveSpuCategory] = useState<string | null>(null);
  const [savedSession, setSavedSession] = useState<SavedSessionSummary | null>(null);

  // Chemistry Lab standalone state (persisted in memory across tab switches)
  const [chemElement, setChemElement] = useState<ChemicalElement>(ELEMENTS_LIST[0]);
  const [chemTemperatureC, setChemTemperatureC] = useState<number>(0);
  const [chemColorMode, setChemColorMode] = useState<BoardColorMode>('category');
  const [chemLaunchIntent, setChemLaunchIntent] = useState<HubLaunchIntent | null>(null);

  // Physics Lab launch state
  const [physicsLaunch, setPhysicsLaunch] = useState<{
    moduleId: PhysicsModuleId;
    windTunnelMode: '2d' | '3d';
    section: PhysicsSectionMode;
    chapter: PhysicsChapterLaunchId;
    nonce: number;
  }>({
    moduleId: 'wind-tunnel',
    windTunnelMode: '2d',
    section: 'simulasi',
    chapter: 'besaran',
    nonce: 0,
  });

  // Electric Lab launch state
  const [electricLaunch, setElectricLaunch] = useState<{
    feature: ElectricFeatureLaunchId;
    subTab: ElectricSubTabLaunchId;
    nonce: number;
  }>({
    feature: 'cooling-sustainability',
    subTab: 'cooling',
    nonce: 0,
  });

  // Monopoly launch & modal sync state
  const [monopolyAction, setMonopolyAction] = useState<'resume' | 'new-game' | 'ptable' | null>(
    'resume'
  );
  const [monopolyModalSignal, setMonopolyModalSignal] = useState<{
    type: 'ai' | 'admin';
    nonce: number;
  } | null>(null);

  // GPU Performance Guard active flags per tab
  const [chemHeavy3D, setChemHeavy3D] = useState<boolean>(false);
  const [physicsHeavy3D, setPhysicsHeavy3D] = useState<boolean>(false);
  const [electricHeavy3D, setElectricHeavy3D] = useState<boolean>(false);
  const [monopolyHeavy3D, setMonopolyHeavy3D] = useState<boolean>(false);

  // Global Navbar audio + root Settings/Admin modals (when outside Monopoly tab)
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isRootAISettingsOpen, setIsRootAISettingsOpen] = useState<boolean>(false);
  const [isRootAdminOpen, setIsRootAdminOpen] = useState<boolean>(false);
  const [rootAdminState, setRootAdminState] = useState<GameState | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadLocalGame()
      .then((saved) => {
        if (cancelled) return;
        setSavedSession(extractSessionSummary(saved));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectFluidTheme = useCallback((nextTheme: FluidThemeId) => {
    setFluidTheme(nextTheme);
    saveStoredFluidTheme(nextTheme);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundManager.setMuted(next);
      return next;
    });
  }, []);

  const handleSelectTab = useCallback((tab: HubTab) => {
    setActiveTab(tab);
    if (tab === 'monopoly') {
      setMonopolyAction('resume');
    }
  }, []);

  const handleNavigate = useCallback(
    (tab: HubTab, intent?: Omit<HubLaunchIntent, 'nonce'>) => {
      const nonce = Date.now() + Math.floor(Math.random() * 1000);
      setActiveTab(tab);

      if (tab === 'chemistry') {
        if (intent) {
          setChemLaunchIntent({ ...intent, nonce });
        }
      } else if (tab === 'physics') {
        setPhysicsLaunch({
          moduleId: intent?.physicsModule ?? 'wind-tunnel',
          windTunnelMode: intent?.windTunnelMode ?? '2d',
          section: intent?.physicsSection ?? 'simulasi',
          chapter: intent?.physicsChapter ?? 'besaran',
          nonce,
        });
      } else if (tab === 'electric') {
        setElectricLaunch({
          feature: intent?.electricFeature ?? 'cooling-sustainability',
          subTab: intent?.electricSubTab ?? 'cooling',
          nonce,
        });
      } else if (tab === 'monopoly') {
        setMonopolyAction(intent?.monopolyAction ?? 'resume');
      }
    },
    []
  );

  const handleOpenSettings = useCallback(() => {
    if (activeTab === 'monopoly') {
      setMonopolyModalSignal({ type: 'ai', nonce: Date.now() });
    } else {
      setIsRootAISettingsOpen(true);
    }
  }, [activeTab]);

  const handleOpenAdmin = useCallback(async () => {
    if (activeTab === 'monopoly') {
      setMonopolyModalSignal({ type: 'admin', nonce: Date.now() });
      return;
    }
    try {
      const saved = await loadLocalGame();
      const loaded = saved ?? createInitialGameState(createDefaultTeams(2));
      setRootAdminState(loaded);
      setIsRootAdminOpen(true);
    } catch {
      setRootAdminState(createInitialGameState(createDefaultTeams(2)));
      setIsRootAdminOpen(true);
    }
  }, [activeTab]);

  const handleApplyRootAdminState = useCallback((next: GameState) => {
    setRootAdminState(next);
    setSavedSession(extractSessionSummary(next));
    saveLocalGame(next).catch(() => {});
  }, []);

  const handleActiveGameSaved = useCallback((state: GameState) => {
    setSavedSession(extractSessionSummary(state));
  }, []);

  const handleClearChemLaunchIntent = useCallback(() => {
    setChemLaunchIntent(null);
  }, []);

  const handleClearMonopolyAction = useCallback(() => {
    setMonopolyAction(null);
  }, []);

  // Resolve fluid background palette (Auto-Adaptive by Tab & SPU Category OR Manual Preset)
  const resolvedFluidPalette = useMemo(
    () => resolveFluidPalette(fluidTheme, activeTab, activeSpuCategory),
    [fluidTheme, activeTab, activeSpuCategory]
  );

  // GPU Performance Guard engages automatically whenever a heavy 3D WebGL scene is mounted
  const gpuGuardActive = useMemo(() => {
    if (activeTab === 'monopoly') return monopolyHeavy3D;
    if (activeTab === 'chemistry') return chemHeavy3D;
    if (activeTab === 'physics') return physicsHeavy3D;
    if (activeTab === 'electric') return electricHeavy3D;
    return false;
  }, [activeTab, monopolyHeavy3D, chemHeavy3D, physicsHeavy3D, electricHeavy3D]);

  return (
    <div className="relative min-h-screen bg-[#04050A] text-[#F4F1EA]">
      {/* Single persistent root-level cosmic fluid background: never unmounts or resets across tabs */}
      <GalaxyBackground
        positioning="fixed"
        intensity="observatory"
        paletteColors={resolvedFluidPalette}
        gpuGuardActive={gpuGuardActive}
        className="z-0"
      />

      {/* Persistent Global Floating Glass Navigation Switcher */}
      <GlobalNavbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        fluidTheme={fluidTheme}
        onSelectFluidTheme={handleSelectFluidTheme}
        activeAdaptiveSwatchHex={resolvedFluidPalette.primary}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onOpenSettings={handleOpenSettings}
        onOpenAdmin={handleOpenAdmin}
        gpuGuardActive={gpuGuardActive}
      />

      {/* Active Science Hub View Container */}
      <div className="relative z-10 min-h-screen pt-[74px] sm:pt-[78px]">
        {activeTab === 'home' && (
          <HomeScreen savedSession={savedSession} onNavigate={handleNavigate} />
        )}

        {activeTab === 'chemistry' && (
          <div className="max-w-[1680px] mx-auto px-3 sm:px-5 pt-2 pb-8 min-h-[calc(100vh-88px)] flex flex-col">
            <Suspense
              fallback={
                <div className="bg-slate-950/60 backdrop-blur-md border border-white/12 rounded-2xl p-12 flex items-center justify-center gap-3 text-xs text-slate-300">
                  <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />
                  <span>Memuat Chemistry Lab &amp; Periodic Table Explorer...</span>
                </div>
              }
            >
              <LazyPeriodicTableExplorer
                selectedElement={chemElement}
                onSelectElement={(el) => {
                  setChemElement(el);
                  soundManager.play('hop');
                }}
                temperatureC={chemTemperatureC}
                onTemperatureChange={setChemTemperatureC}
                colorMode={chemColorMode}
                onColorModeChange={setChemColorMode}
                launchIntent={chemLaunchIntent}
                onLaunchIntentHandled={handleClearChemLaunchIntent}
                onActiveCategoryChange={setActiveSpuCategory}
                onHeavy3DChange={setChemHeavy3D}
              />
            </Suspense>
          </div>
        )}

        {activeTab === 'physics' && (
          <PhysicsLabHub
            initialModuleId={physicsLaunch.moduleId}
            initialWindTunnelMode={physicsLaunch.windTunnelMode}
            initialSection={physicsLaunch.section}
            initialChapter={physicsLaunch.chapter}
            launchNonce={physicsLaunch.nonce}
            onHeavy3DChange={setPhysicsHeavy3D}
          />
        )}

        {activeTab === 'electric' && (
          <ElectricLabHub
            initialFeature={electricLaunch.feature}
            initialSubTab={electricLaunch.subTab}
            launchNonce={electricLaunch.nonce}
            onHeavy3DChange={setElectricHeavy3D}
          />
        )}

        {activeTab === 'math' && <FunctionWarsGame />}

        {activeTab === 'monopoly' && (
          <GameWorkspace
            embeddedInHub
            initialAction={monopolyAction}
            onInitialActionHandled={handleClearMonopolyAction}
            onActiveGameSaved={handleActiveGameSaved}
            externalModalSignal={monopolyModalSignal}
            onHeavy3DChange={setMonopolyHeavy3D}
            onActiveSpuCategoryChange={setActiveSpuCategory}
          />
        )}
      </div>

      {/* Root AI Settings & Admin Modals when opened from Home, Chemistry, or Physics tabs */}
      {isRootAISettingsOpen && (
        <AISettingsModal onClose={() => setIsRootAISettingsOpen(false)} />
      )}

      {isRootAdminOpen && rootAdminState && (
        <AdminConsoleModal
          gameState={rootAdminState}
          onApplyState={handleApplyRootAdminState}
          onClose={() => setIsRootAdminOpen(false)}
        />
      )}

      {/* Persistent Global Floating Desmos-Style Scientific Calculator (Portal across all tabs) */}
      <UniversalCalculator />
    </div>
  );
}

export default App;
