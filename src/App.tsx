import React, { useCallback, useEffect, useState } from 'react';
import { GameWorkspace } from './components/GameWorkspace';
import { HomeScreen, SavedSessionSummary } from './components/HomeScreen';
import { GalaxyBackground } from './components/ui/GalaxyBackground';
import { loadLocalGame } from './storage/indexedDB';
import { GameState } from './types/game';

function extractSessionSummary(state: GameState | null): SavedSessionSummary | null {
  if (!state || !Array.isArray(state.teams) || state.teams.length < 2 || state.phase === 'GAME_OVER') {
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
  const [view, setView] = useState<'home' | 'workspace'>('home');
  const [workspaceIntent, setWorkspaceIntent] = useState<'resume' | 'new-game' | 'ptable' | null>('resume');
  const [savedSession, setSavedSession] = useState<SavedSessionSummary | null>(null);
  // Active element/flask accent hex synced across Homepage & Research Lab (defaults to Tungsten Transition Metal blue)
  const [activeAccentHex, setActiveAccentHex] = useState<string>('#3B82F6');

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

  const enterWorkspace = useCallback((intent: 'resume' | 'new-game' | 'ptable') => {
    setWorkspaceIntent(intent);
    setView('workspace');
  }, []);

  const handleBackToHome = useCallback(() => {
    setView('home');
  }, []);

  const handleInitialActionHandled = useCallback(() => {
    setWorkspaceIntent(null);
  }, []);

  const handleActiveGameSaved = useCallback((state: GameState) => {
    setSavedSession(extractSessionSummary(state));
  }, []);

  return (
    <div className="relative min-h-screen bg-[#04050A]">
      {/* Single persistent root-level cosmic fluid background: never unmounts across views or tabs */}
      <GalaxyBackground
        positioning="fixed"
        intensity="observatory"
        accentHex={activeAccentHex}
        className="z-0"
      />

      <div className="relative z-10 min-h-screen">
        {view === 'home' ? (
          <HomeScreen
            savedSession={savedSession}
            onPlay={() => enterWorkspace('resume')}
            onNewGame={() => enterWorkspace('new-game')}
            onOpenResearchLab={() => enterWorkspace('ptable')}
            onActiveAccentChange={setActiveAccentHex}
          />
        ) : (
          <GameWorkspace
            onBackToHome={handleBackToHome}
            initialAction={workspaceIntent}
            onInitialActionHandled={handleInitialActionHandled}
            onActiveGameSaved={handleActiveGameSaved}
            onActiveAccentChange={setActiveAccentHex}
          />
        )}
      </div>
    </div>
  );
}

export default App;
