import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Crosshair,
  Delete,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  Maximize2,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  Target,
  Trophy,
  Users,
  X,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
} from 'lucide-react';
import {
  ArenaMatchState,
  ArenaTheme,
  ArtilleryUnit,
  GameMode,
  SimulatedShot,
  TURN_DURATION_SEC,
  TeamId,
  WORLD_MAX_X,
  WORLD_MAX_Y,
  WORLD_MIN_X,
  WORLD_MIN_Y,
  buildGeoGebraCoordinates,
  computeAiShotExpression,
  computeLaunchAngleDeg,
  createArenaMatch,
  getActiveUnit,
  parseMathExpression,
  simulateFunctionShot,
} from './functionWarsEngine';
import { soundManager } from '../../utils/sound';
import { FunctionWarsGuideDeck } from './FunctionWarsGuideDeck';

// ============================================================================
// LIGHTWEIGHT WEB AUDIO FX (RESPECTS GLOBAL MUTE STATE)
// ============================================================================
function playArcadeSfx(kind: 'tap' | 'fire' | 'crater' | 'hit' | 'combo' | 'victory') {
  if (typeof window === 'undefined' || soundManager.isMuted()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const note = (
      freq: number,
      endFreq: number,
      start: number,
      dur: number,
      peak: number,
      type: OscillatorType
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), start + dur);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (kind === 'tap') {
      note(640, 520, now, 0.04, 0.04, 'triangle');
    } else if (kind === 'fire') {
      note(240, 740, now, 0.16, 0.08, 'sawtooth');
      note(480, 960, now + 0.04, 0.14, 0.05, 'sine');
    } else if (kind === 'crater') {
      note(145, 42, now, 0.24, 0.12, 'sawtooth');
      note(90, 34, now + 0.03, 0.22, 0.09, 'triangle');
    } else if (kind === 'hit') {
      note(523.25, 783.99, now, 0.14, 0.1, 'triangle');
      note(783.99, 1046.5, now + 0.07, 0.22, 0.1, 'sine');
    } else if (kind === 'combo') {
      note(523.25, 523.25, now, 0.12, 0.09, 'triangle');
      note(659.25, 659.25, now + 0.07, 0.14, 0.09, 'triangle');
      note(783.99, 1046.5, now + 0.14, 0.25, 0.11, 'sine');
    } else if (kind === 'victory') {
      note(523.25, 523.25, now, 0.15, 0.09, 'triangle');
      note(659.25, 659.25, now + 0.1, 0.15, 0.09, 'triangle');
      note(783.99, 783.99, now + 0.2, 0.18, 0.1, 'triangle');
      note(1046.5, 1046.5, now + 0.32, 0.4, 0.11, 'sine');
    }

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore audio errors
  }
}

// ============================================================================
// CANVAS VISUAL FX TYPES
// ============================================================================
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  color: string;
}

interface FloatingBanner {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  life: number;
  maxLife: number;
  color: string;
}

interface TrailHistoryItem {
  points: Array<{ x: number; y: number }>;
  color: string;
}

interface ShotLogEntry {
  id: string;
  shooterName: string;
  team: TeamId;
  expression: string;
  hits: number;
  combo: number;
  points: number;
  cratered: boolean;
}

interface CameraState {
  centerX: number;
  centerY: number;
  zoom: number; // 1 = full [-25,25] x [-15,15]
}

const DEFAULT_CAMERA: CameraState = { centerX: 0, centerY: 0, zoom: 1 };

export function shouldShowTurnTimer(mode: GameMode, hotseatTimerEnabled: boolean): boolean {
  return mode === 'hotseat' && hotseatTimerEnabled;
}

export const PRIMARY_QUICK_INSERT_PILLS: readonly string[] = [
  'sin(x)',
  'cos(x)',
  'tan(x)',
  'x',
  '-x',
];

export const FEATURED_PRO_SHOT = {
  expr: '-0.20 * tan(x / 13) + 0.40 * x',
  label: 'Trik Asimtot Tan',
  description: 'Trik Asimtot Tan: naik melewati tembok lalu menukik tajam ke target',
} as const;

export const SECONDARY_QUICK_INSERT_PILLS: readonly string[] = [
  'sqrt(abs(x))',
  'ln(abs(x))',
  '(x^2)/20',
  'tanh(x)',
  'if(x < 8, x/2, 4)',
  'clamp(3*sin(x/2), -2, 2)',
];

export const QUICK_INSERT_PILLS: readonly string[] = [
  ...PRIMARY_QUICK_INSERT_PILLS,
  ...SECONDARY_QUICK_INSERT_PILLS,
];

export const SMALL_FORMULAS_TO_TRY: ReadonlyArray<{ expr: string; description: string }> = [
  {
    expr: 'sqrt(x)',
    description: 'Naik perlahan dan melandai dari meriam.',
  },
  {
    expr: '-x^2 / 24 + 4x',
    description: 'Busur parabola bersih untuk melompati rintangan.',
  },
  {
    expr: 'if(x < 8, x / 2, 4)',
    description: 'Fungsi piecewise: menanjak lalu mendatar lurus di x = 8.',
  },
  {
    expr: 'clamp(3*sin(x / 2), -2, 2)',
    description: 'Gelombang sinus yang puncaknya dipotong batas atas & bawah.',
  },
];

const FUNCTION_KEYS = [
  { label: 'sin', insert: 'sin(' },
  { label: 'cos', insert: 'cos(' },
  { label: 'tan', insert: 'tan(' },
  { label: 'tanh', insert: 'tanh(' },
  { label: 'abs', insert: 'abs(' },
  { label: 'sqrt', insert: 'sqrt(' },
  { label: 'log', insert: 'log(' },
  { label: 'pi', insert: 'pi' },
];

export const SECRET_GEOGEBRA_PASSCODE = '74';

export const SECRET_GEOGEBRA_FORMULAS: readonly string[] = [
  'p = {P, A, B, ...}',
  'f(x) = FitPoly(p, n)',
  'g(x) = Expand(f(x + x0))',
];

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below when Clipboard API is blocked inside iframe
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

// ============================================================================
// MAIN FUNCTION WARS GAME COMPONENT
// ============================================================================
export const FunctionWarsGame: React.FC = () => {
  const [mode, setMode] = useState<GameMode>('solo');
  const [theme, setTheme] = useState<ArenaTheme>('neon');
  const [livePreview, setLivePreview] = useState<boolean>(true);
  const [hotseatTimerEnabled, setHotseatTimerEnabled] = useState<boolean>(true);
  const [match, setMatch] = useState<ArenaMatchState>(() => createArenaMatch('solo'));
  const [phase, setPhase] = useState<'AIMING' | 'FIRING' | 'AI_THINKING' | 'VICTORY'>('AIMING');

  const [expression, setExpression] = useState<string>('2.5*sin(x/3)');
  const [timeLeft, setTimeLeft] = useState<number>(TURN_DURATION_SEC);
  const [camera, setCamera] = useState<CameraState>(DEFAULT_CAMERA);
  const isTimerActive = shouldShowTurnTimer(mode, hotseatTimerEnabled);

  // Scoring & history
  const [scores, setScores] = useState<Record<TeamId, number>>({ p1: 0, p2: 0, ai: 0 });
  const [shotsFired, setShotsFired] = useState<number>(0);
  const [bestCombo, setBestCombo] = useState<number>(1);
  const [winnerLabel, setWinnerLabel] = useState<string>('');
  const [shotLog, setShotLog] = useState<ShotLogEntry[]>([]);

  // Secret GeoGebra Formula Modal (unlocked exclusively with passcode "74")
  const [secretModalOpen, setSecretModalOpen] = useState<boolean>(false);
  const [secretUnlocked, setSecretUnlocked] = useState<boolean>(false);
  const [secretInput, setSecretInput] = useState<string>('');
  const [secretError, setSecretError] = useState<string>('');
  const [secretShakeStep, setSecretShakeStep] = useState<0 | 1 | 2>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyResetTimerRef = useRef<number | null>(null);

  // Refs for 60 FPS canvas animation & smooth interaction
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const offscreenObstaclesRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const matchRef = useRef(match);
  matchRef.current = match;
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const livePreviewRef = useRef(livePreview);
  livePreviewRef.current = livePreview;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const activeShotRef = useRef<{
    sim: SimulatedShot;
    shooter: ArtilleryUnit;
    expression: string;
    cursor: number;
    triggeredHitIdx: Set<number>;
    color: string;
    done: boolean;
  } | null>(null);

  const particlesRef = useRef<Particle[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const bannersRef = useRef<FloatingBanner[]>([]);
  const trailHistoryRef = useRef<TrailHistoryItem[]>([]);

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; camX: number; camY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
  });

  const activeUnit = useMemo(() => getActiveUnit(match), [match]);
  const geoCoordinates = useMemo(() => buildGeoGebraCoordinates(match), [match]);
  const parsedExpr = useMemo(() => parseMathExpression(expression), [expression]);

  const triggerCopyFeedback = useCallback(async (key: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    playArcadeSfx('tap');
    setCopiedKey(key);
    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
    }
    copyResetTimerRef.current = window.setTimeout(() => {
      setCopiedKey((cur) => (cur === key ? null : cur));
      copyResetTimerRef.current = null;
    }, 1900);
  }, []);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current !== null) {
        window.clearTimeout(copyResetTimerRef.current);
      }
    };
  }, []);

  // Close secret modal on Escape
  useEffect(() => {
    if (!secretModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSecretModalOpen(false);
        setSecretError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [secretModalOpen]);

  const handleSecretSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (secretInput.trim() === SECRET_GEOGEBRA_PASSCODE) {
      playArcadeSfx('hit');
      setSecretUnlocked(true);
      setSecretError('');
      setSecretInput('');
      return;
    }
    playArcadeSfx('crater');
    setSecretError('Kode akses salah');
    setSecretShakeStep(1);
    window.setTimeout(() => setSecretShakeStep(2), 75);
    window.setTimeout(() => setSecretShakeStep(0), 160);
  };

  const previewData = useMemo(() => {
    if (!parsedExpr.ok || !activeUnit) return null;
    const angle = computeLaunchAngleDeg(parsedExpr.fn);
    const sim = simulateFunctionShot({
      shooter: activeUnit,
      fn: parsedExpr.fn,
      obstacles: match.obstacles,
      craters: match.craters,
      targets: [],
      units: [],
      maxRangeDx: 52,
    });
    return { points: sim.points, angleDeg: angle };
  }, [parsedExpr, activeUnit, match.obstacles, match.craters]);

  const previewPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  previewPointsRef.current = previewData?.points ?? [];

  const spawnExplosion = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 11;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        size: 2.2 + Math.random() * 3.8,
        color,
      });
    }
    shockwavesRef.current.push({
      x,
      y,
      radius: 0.4,
      maxRadius: 3.6,
      life: 1,
      color,
    });
  }, []);

  const spawnBanner = useCallback((x: number, y: number, text: string, color: string, subtext?: string) => {
    bannersRef.current.push({
      x,
      y,
      text,
      subtext,
      life: 1.55,
      maxLife: 1.55,
      color,
    });
  }, []);

  const startNewMatch = useCallback((nextMode: GameMode) => {
    const fresh = createArenaMatch(nextMode);
    setMode(nextMode);
    setMatch(fresh);
    setPhase('AIMING');
    setTimeLeft(TURN_DURATION_SEC);
    setScores({ p1: 0, p2: 0, ai: 0 });
    setShotsFired(0);
    setBestCombo(1);
    setWinnerLabel('');
    setShotLog([]);
    setCamera(DEFAULT_CAMERA);
    activeShotRef.current = null;
    particlesRef.current = [];
    shockwavesRef.current = [];
    bannersRef.current = [];
    trailHistoryRef.current = [];
  }, []);

  // Advance turn after shot completes or timer expires
  const advanceTurnAfterShot = useCallback(
    (updatedMatch: ArenaMatchState, shooterTeam: TeamId) => {
      // Check win conditions
      if (updatedMatch.mode === 'solo') {
        const remaining = updatedMatch.targets.filter((t) => t.alive).length;
        if (remaining === 0) {
          setPhase('VICTORY');
          setWinnerLabel('Semua Target Hancur!');
          playArcadeSfx('victory');
          return;
        }
        setMatch({ ...updatedMatch, turnNumber: updatedMatch.turnNumber + 1 });
        setTimeLeft(TURN_DURATION_SEC);
        setPhase('AIMING');
        return;
      }

      // 3v3 Squad win condition
      const p1Alive = updatedMatch.units.filter((u) => u.team === 'p1' && u.alive).length;
      const rightTeam: TeamId = updatedMatch.mode === 'vs-ai' ? 'ai' : 'p2';
      const rightAlive = updatedMatch.units.filter((u) => u.team === rightTeam && u.alive).length;

      if (p1Alive === 0 || rightAlive === 0) {
        setPhase('VICTORY');
        if (rightAlive === 0 && p1Alive > 0) {
          setWinnerLabel(
            updatedMatch.mode === 'vs-ai'
              ? 'Skuad Kamu Menang vs AI!'
              : 'Player 1 (Calculon) Menang!'
          );
        } else if (p1Alive === 0 && rightAlive > 0) {
          setWinnerLabel(
            updatedMatch.mode === 'vs-ai'
              ? 'AI Deep Thought Menang!'
              : 'Player 2 (Vektor) Menang!'
          );
        } else {
          setWinnerLabel('Pertandingan Seri!');
        }
        playArcadeSfx('victory');
        return;
      }

      const nextTeam: TeamId = shooterTeam === 'p1' ? rightTeam : 'p1';
      const nextCursor = {
        ...updatedMatch.squadTurnCursor,
        [shooterTeam]: (updatedMatch.squadTurnCursor[shooterTeam] ?? 0) + 1,
      };
      const nextMatch: ArenaMatchState = {
        ...updatedMatch,
        activeTeam: nextTeam,
        squadTurnCursor: nextCursor,
        turnNumber: updatedMatch.turnNumber + 1,
      };
      setMatch(nextMatch);
      setTimeLeft(TURN_DURATION_SEC);
      setPhase(nextTeam === 'ai' ? 'AI_THINKING' : 'AIMING');
    },
    []
  );

  // Fire a math expression from the currently active unit
  const launchShot = useCallback(
    (exprString: string) => {
      const currentMatch = matchRef.current;
      const shooter = getActiveUnit(currentMatch);
      if (!shooter) return;

      const parsed = parseMathExpression(exprString);
      if (!parsed.ok) return;

      const sim = simulateFunctionShot({
        shooter,
        fn: parsed.fn,
        obstacles: currentMatch.obstacles,
        craters: currentMatch.craters,
        targets: currentMatch.targets,
        units: currentMatch.units,
      });

      const teamColor =
        shooter.team === 'p1' ? '#38BDF8' : shooter.team === 'ai' ? '#FB7185' : '#F59E0B';

      activeShotRef.current = {
        sim,
        shooter,
        expression: exprString.trim(),
        cursor: 0,
        triggeredHitIdx: new Set<number>(),
        color: teamColor,
        done: false,
      };

      setShotsFired((s) => s + 1);
      setPhase('FIRING');
      playArcadeSfx('fire');
    },
    []
  );

  // Finalize shot impacts into React state once projectile finishes animating
  const completeActiveShot = useCallback(() => {
    const active = activeShotRef.current;
    if (!active || active.done) return;
    active.done = true;

    const { sim, shooter, expression: exprText, color } = active;
    const prev = matchRef.current;

    const hitTargetIds = new Set(
      sim.hitEvents.filter((h) => h.kind === 'target').map((h) => h.entityId)
    );
    const hitUnitIds = new Set(
      sim.hitEvents.filter((h) => h.kind === 'unit').map((h) => h.entityId)
    );

    const nextCraters = sim.obstacleImpact
      ? [
          ...prev.craters,
          {
            x: sim.obstacleImpact.x,
            y: sim.obstacleImpact.y,
            radius: sim.obstacleImpact.craterRadius,
          },
        ]
      : prev.craters;

    const updatedMatch: ArenaMatchState = {
      ...prev,
      targets: prev.targets.map((t) => (hitTargetIds.has(t.id) ? { ...t, alive: false } : t)),
      units: prev.units.map((u) => (hitUnitIds.has(u.id) ? { ...u, alive: false } : u)),
      craters: nextCraters,
    };

    // Keep last 4 trajectories as faint aiming reference trails
    trailHistoryRef.current = [
      ...trailHistoryRef.current.slice(-3),
      { points: sim.points, color },
    ];

    if (sim.totalPointsAwarded > 0) {
      setScores((sc) => ({
        ...sc,
        [shooter.team]: (sc[shooter.team] ?? 0) + sim.totalPointsAwarded,
      }));
    }
    if (sim.comboMultiplier > 1) {
      setBestCombo((b) => Math.max(b, sim.comboMultiplier));
    }

    const enemyHitsCount = sim.hitEvents.filter((h) => !h.isFriendlyFire).length;
    setShotLog((logs) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        shooterName: shooter.name,
        team: shooter.team,
        expression: exprText,
        hits: enemyHitsCount,
        combo: sim.comboMultiplier,
        points: sim.totalPointsAwarded,
        cratered: Boolean(sim.obstacleImpact),
      },
      ...logs.slice(0, 14),
    ]);

    setMatch(updatedMatch);
    activeShotRef.current = null;
    advanceTurnAfterShot(updatedMatch, shooter.team);
  }, [advanceTurnAfterShot]);

  // AI Turn Orchestrator (realistic 850ms think delay)
  useEffect(() => {
    if (phase !== 'AI_THINKING') return;
    const timer = window.setTimeout(() => {
      const current = matchRef.current;
      const aiShooter = getActiveUnit(current);
      if (!aiShooter) {
        advanceTurnAfterShot(current, 'ai');
        return;
      }
      const aiExpr = computeAiShotExpression(
        aiShooter,
        current.units,
        current.obstacles,
        current.craters
      );
      launchShot(aiExpr);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [phase, launchShot, advanceTurnAfterShot]);

  // 30-Second Turn Timer (active strictly during 2-Player Hotseat AIMING when enabled)
  useEffect(() => {
    if (!isTimerActive || phase !== 'AIMING') return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isTimerActive, phase]);

  // Auto-fire or auto-skip cleanly when 30s turn timer reaches 0 (Hotseat only)
  useEffect(() => {
    if (!isTimerActive || phase !== 'AIMING' || timeLeft > 0) return;
    if (parsedExpr.ok && expression.trim().length > 0) {
      launchShot(expression);
    } else {
      const cur = matchRef.current;
      const shooter = getActiveUnit(cur);
      if (shooter) {
        spawnBanner(shooter.x, shooter.y + 2.2, 'WAKTU HABIS!', '#F59E0B', 'Giliran dilewati');
        advanceTurnAfterShot(cur, shooter.team);
      }
    }
  }, [
    isTimerActive,
    phase,
    timeLeft,
    parsedExpr.ok,
    expression,
    launchShot,
    spawnBanner,
    advanceTurnAfterShot,
  ]);

  // ============================================================================
  // HIGH-DPI 60 FPS CARTESIAN CANVAS RENDERING LOOP
  // ============================================================================
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 900;
    let height = Math.max(360, Math.min(540, Math.round(width * 0.56)));
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(300, container.clientWidth);
      height = Math.max(340, Math.min(540, Math.round(width * 0.57)));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      if (!offscreenObstaclesRef.current) {
        offscreenObstaclesRef.current = document.createElement('canvas');
      }
      offscreenObstaclesRef.current.width = canvas.width;
      offscreenObstaclesRef.current.height = canvas.height;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const cam = cameraRef.current;
      const curMatch = matchRef.current;
      const isClassic = themeRef.current === 'classic';
      const curPhase = phaseRef.current;

      // World -> Screen mapping preserving aspect ratio (default [-25,25] x [-15,15])
      const baseScale = Math.min(
        width / (WORLD_MAX_X - WORLD_MIN_X + 2),
        height / (WORLD_MAX_Y - WORLD_MIN_Y + 2)
      );
      const scale = baseScale * cam.zoom;
      const toScreenX = (wx: number) => width * 0.5 + (wx - cam.centerX) * scale;
      const toScreenY = (wy: number) => height * 0.5 - (wy - cam.centerY) * scale;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Background fill
      ctx.fillStyle = isClassic ? '#FFFFFF' : '#060B18';
      ctx.fillRect(0, 0, width, height);

      // 2. Grid lines & numbered Cartesian ticks
      const minVisX = Math.floor(cam.centerX - width / (2 * scale)) - 1;
      const maxVisX = Math.ceil(cam.centerX + width / (2 * scale)) + 1;
      const minVisY = Math.floor(cam.centerY - height / (2 * scale)) - 1;
      const maxVisY = Math.ceil(cam.centerY + height / (2 * scale)) + 1;
      const majorStep = cam.zoom >= 1.5 ? 2 : 5;

      // Minor grid lines
      ctx.lineWidth = 1;
      ctx.strokeStyle = isClassic ? 'rgba(15, 23, 42, 0.07)' : 'rgba(56, 189, 248, 0.08)';
      ctx.beginPath();
      for (let gx = minVisX; gx <= maxVisX; gx++) {
        const sx = toScreenX(gx);
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (let gy = minVisY; gy <= maxVisY; gy++) {
        const sy = toScreenY(gy);
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();

      // Major grid lines
      ctx.strokeStyle = isClassic ? 'rgba(15, 23, 42, 0.14)' : 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath();
      for (let gx = Math.ceil(minVisX / majorStep) * majorStep; gx <= maxVisX; gx += majorStep) {
        if (gx === 0) continue;
        const sx = toScreenX(gx);
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (let gy = Math.ceil(minVisY / majorStep) * majorStep; gy <= maxVisY; gy += majorStep) {
        if (gy === 0) continue;
        const sy = toScreenY(gy);
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();

      // Arena bounding frame [-25, 25] x [-15, 15]
      const bLeft = toScreenX(WORLD_MIN_X);
      const bRight = toScreenX(WORLD_MAX_X);
      const bTop = toScreenY(WORLD_MAX_Y);
      const bBot = toScreenY(WORLD_MIN_Y);
      ctx.strokeStyle = isClassic ? 'rgba(15, 23, 42, 0.45)' : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bLeft, bTop, bRight - bLeft, bBot - bTop);

      // X and Y Axes
      const axisX = toScreenX(0);
      const axisY = toScreenY(0);
      ctx.strokeStyle = isClassic ? '#0F172A' : 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, axisY);
      ctx.lineTo(width, axisY);
      ctx.moveTo(axisX, 0);
      ctx.lineTo(axisX, height);
      ctx.stroke();

      // Axis Tick Labels
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = isClassic ? '#334155' : '#94A3B8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const labelY = Math.max(6, Math.min(height - 16, axisY + 5));
      for (let gx = Math.ceil(minVisX / majorStep) * majorStep; gx <= maxVisX; gx += majorStep) {
        if (gx === 0) continue;
        ctx.fillText(String(gx), toScreenX(gx), labelY);
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const labelX = Math.max(24, Math.min(width - 6, axisX - 6));
      for (let gy = Math.ceil(minVisY / majorStep) * majorStep; gy <= maxVisY; gy += majorStep) {
        if (gy === 0) continue;
        ctx.fillText(String(gy), labelX, toScreenY(gy));
      }

      // 3. Destructible Obstacles with True Carved Blast Craters (Offscreen Compositing)
      const obsCanvas = offscreenObstaclesRef.current;
      if (obsCanvas) {
        const octx = obsCanvas.getContext('2d');
        if (octx) {
          octx.save();
          octx.setTransform(1, 0, 0, 1, 0, 0);
          octx.clearRect(0, 0, obsCanvas.width, obsCanvas.height);
          octx.scale(dpr, dpr);

          // Draw solid obstacles
          for (const o of curMatch.obstacles) {
            octx.beginPath();
            if (o.kind === 'circle') {
              octx.arc(toScreenX(o.x), toScreenY(o.y), o.radius * scale, 0, Math.PI * 2);
            } else {
              const rx = toScreenX(o.x - o.width * 0.5);
              const ry = toScreenY(o.y + o.height * 0.5);
              octx.roundRect(rx, ry, o.width * scale, o.height * scale, 6);
            }
            octx.fillStyle = isClassic ? '#0A0A0A' : '#1E293B';
            octx.fill();
            octx.lineWidth = 2;
            octx.strokeStyle = isClassic ? '#000000' : '#475569';
            octx.stroke();
          }

          // Punch out permanent circular Graphwar blast craters!
          if (curMatch.craters.length > 0) {
            octx.globalCompositeOperation = 'destination-out';
            for (const cr of curMatch.craters) {
              octx.beginPath();
              octx.arc(toScreenX(cr.x), toScreenY(cr.y), cr.radius * scale, 0, Math.PI * 2);
              octx.fill();
            }
          }

          octx.restore();
          ctx.drawImage(obsCanvas, 0, 0, width, height);

          // Subtle scorched rim highlight around carved craters
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = isClassic ? 'rgba(220, 38, 38, 0.35)' : 'rgba(251, 146, 60, 0.45)';
          for (const cr of curMatch.craters) {
            ctx.beginPath();
            ctx.arc(toScreenX(cr.x), toScreenY(cr.y), cr.radius * scale, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 4. Ghost Trails of Recent Shots (Classic Graphwar aiming memory)
      for (const trail of trailHistoryRef.current) {
        if (trail.points.length < 2) continue;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(toScreenX(trail.points[0].x), toScreenY(trail.points[0].y));
        for (let i = 1; i < trail.points.length; i++) {
          ctx.lineTo(toScreenX(trail.points[i].x), toScreenY(trail.points[i].y));
        }
        ctx.strokeStyle = isClassic ? 'rgba(15, 23, 42, 0.2)' : `${trail.color}38`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Live Dashed Curve Preview (during AIMING when enabled)
      if (curPhase === 'AIMING' && livePreviewRef.current && previewPointsRef.current.length > 1) {
        const pts = previewPointsRef.current;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(toScreenX(pts[0].x), toScreenY(pts[0].y));
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(toScreenX(pts[i].x), toScreenY(pts[i].y));
        }
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = isClassic ? 'rgba(37, 99, 235, 0.55)' : 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // 6. Pinpoint Precision Targets (compact glowing dot + thin crisp outer indicator ring)
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0045);
      for (const t of curMatch.targets) {
        if (!t.alive) continue;
        const tx = toScreenX(t.x);
        const ty = toScreenY(t.y);
        const hitPx = Math.max(4.5, t.radius * scale);
        const coreR = Math.max(3.2, Math.min(5.5, hitPx * 0.62));
        const ringR = Math.max(coreR + 4.5, hitPx * 1.42);

        ctx.save();
        // Soft radial pinpoint glow
        ctx.beginPath();
        ctx.arc(tx, ty, coreR * 2.1, 0, Math.PI * 2);
        ctx.fillStyle = `${t.color}30`;
        ctx.fill();

        // Thin, crisp outer indicator ring (subtle shape accent for circle / star / block)
        ctx.strokeStyle = isClassic ? t.color : `${t.color}CC`;
        ctx.lineWidth = 1.4;
        if (t.shape === 'block') {
          ctx.beginPath();
          ctx.roundRect(tx - ringR * 0.92, ty - ringR * 0.92, ringR * 1.84, ringR * 1.84, 3);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
          ctx.stroke();
          if (t.shape === 'star') {
            // Crisp 4-point precision reticle ticks for bonus targets
            const tickIn = ringR - 2;
            const tickOut = ringR + 3.5;
            ctx.beginPath();
            ctx.moveTo(tx - tickOut, ty);
            ctx.lineTo(tx - tickIn, ty);
            ctx.moveTo(tx + tickIn, ty);
            ctx.lineTo(tx + tickOut, ty);
            ctx.moveTo(tx, ty - tickOut);
            ctx.lineTo(tx, ty - tickIn);
            ctx.moveTo(tx, ty + tickIn);
            ctx.lineTo(tx, ty + tickOut);
            ctx.stroke();
          }
        }

        // Pinpoint glowing center dot
        ctx.beginPath();
        ctx.arc(tx, ty, coreR, 0, Math.PI * 2);
        ctx.fillStyle = t.color;
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(1.4, coreR * 0.42), 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        // Clean compact target label beneath outer ring
        ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isClassic ? '#334155' : '#CBD5E1';
        ctx.fillText(`+${t.points}`, tx, ty + ringR + 3);
        ctx.restore();
      }

      // 7. Pinpoint Precision Player ("You") & Squad Units
      const currentActiveUnit = getActiveUnit(curMatch);
      for (const u of curMatch.units) {
        if (!u.alive) continue;
        const ux = toScreenX(u.x);
        const uy = toScreenY(u.y);
        const hitPx = Math.max(4.5, u.radius * scale);
        const coreR = Math.max(3.5, Math.min(5.8, hitPx * 0.68));
        const ringR = Math.max(coreR + 5, hitPx * 1.5);
        const isTurnUnit = currentActiveUnit?.id === u.id && curPhase !== 'VICTORY';
        const unitAccent = isClassic && u.team === 'p1' ? '#2563EB' : u.color;

        ctx.save();

        // Soft glow behind pinpoint core
        ctx.beginPath();
        ctx.arc(ux, uy, coreR * 2.3, 0, Math.PI * 2);
        ctx.fillStyle = `${unitAccent}36`;
        ctx.fill();

        // Thin, crisp outer indicator ring
        ctx.beginPath();
        ctx.arc(ux, uy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = unitAccent;
        ctx.lineWidth = isTurnUnit ? 1.6 : 1.25;
        ctx.stroke();

        // Active shooter rotating precision dashed reticle + crisp direction arrow
        if (isTurnUnit) {
          ctx.save();
          ctx.translate(ux, uy);
          ctx.rotate(now * 0.002);
          ctx.beginPath();
          ctx.arc(0, 0, ringR + 4.5 + pulse * 1.2, 0, Math.PI * 2);
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = isClassic ? 'rgba(37, 99, 235, 0.7)' : `${unitAccent}AA`;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.restore();

          // Compact firing direction chevron
          const dirX = ux + u.facing * (ringR + 10);
          ctx.fillStyle = unitAccent;
          ctx.beginPath();
          ctx.moveTo(dirX + u.facing * 5.5, uy);
          ctx.lineTo(dirX - u.facing * 2.5, uy - 3.6);
          ctx.lineTo(dirX - u.facing * 2.5, uy + 3.6);
          ctx.closePath();
          ctx.fill();
        }

        // Glowing pinpoint center dot
        ctx.beginPath();
        ctx.arc(ux, uy, coreR, 0, Math.PI * 2);
        ctx.fillStyle = unitAccent;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ux, uy, Math.max(1.5, coreR * 0.44), 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        // Crisp compact nameplate above outer ring
        ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
        const nameW = ctx.measureText(u.name).width + 10;
        const pillX = ux - nameW * 0.5;
        const pillY = uy - ringR - 20;
        ctx.fillStyle = isClassic ? 'rgba(255,255,255,0.92)' : 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = isTurnUnit ? unitAccent : isClassic ? '#334155' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = isTurnUnit ? 1.4 : 1;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, nameW, 15, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isClassic ? '#0F172A' : '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(u.name, ux, pillY + 7.5);
        ctx.restore();
      }

      // 8. Active Firing Trajectory & Projectile Animation
      const activeShot = activeShotRef.current;
      if (activeShot && activeShot.sim.points.length > 1) {
        const pts = activeShot.sim.points;
        // Advance projectile fast along the curve (~280 points/sec)
        const speedPtsPerSec = Math.max(240, pts.length * 0.85);
        activeShot.cursor = Math.min(pts.length - 1, activeShot.cursor + speedPtsPerSec * dt);
        const endIdx = Math.floor(activeShot.cursor);

        // Trigger mid-flight target/unit explosions exactly as projectile crosses them!
        for (let hi = 0; hi < activeShot.sim.hitEvents.length; hi++) {
          if (activeShot.triggeredHitIdx.has(hi)) continue;
          const ev = activeShot.sim.hitEvents[hi];
          if (endIdx >= ev.pointIndex) {
            activeShot.triggeredHitIdx.add(hi);
            const enemyHitsSoFar = Array.from(activeShot.triggeredHitIdx).filter(
              (idx) => !activeShot.sim.hitEvents[idx].isFriendlyFire
            ).length;

            spawnExplosion(ev.x, ev.y, ev.isFriendlyFire ? '#F59E0B' : '#FB7185', 26);

            if (ev.isFriendlyFire) {
              spawnBanner(ev.x, ev.y + 1.8, 'FRIENDLY FIRE!', '#F59E0B', ev.label);
              playArcadeSfx('crater');
            } else if (enemyHitsSoFar >= 2) {
              spawnBanner(
                ev.x,
                ev.y + 2.0,
                `COMBO ×${enemyHitsSoFar}!`,
                '#FACC15',
                `DIRECT HIT · +${ev.points * enemyHitsSoFar}`
              );
              playArcadeSfx('combo');
            } else {
              spawnBanner(ev.x, ev.y + 1.8, 'DIRECT HIT!', '#34D399', `+${ev.points} pts`);
              playArcadeSfx('hit');
            }
          }
        }

        // Draw glowing shot curve up to current projectile position
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(toScreenX(pts[0].x), toScreenY(pts[0].y));
        for (let i = 1; i <= endIdx; i++) {
          ctx.lineTo(toScreenX(pts[i].x), toScreenY(pts[i].y));
        }

        if (!isClassic) {
          ctx.strokeStyle = `${activeShot.color}55`;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.strokeStyle = isClassic ? '#DC2626' : activeShot.color;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Luminous projectile head
        const head = pts[endIdx];
        const hx = toScreenX(head.x);
        const hy = toScreenY(head.y);
        ctx.beginPath();
        ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = isClassic ? 'rgba(239, 68, 68, 0.35)' : `${activeShot.color}66`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(hx, hy, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();

        // Check completion
        if (activeShot.cursor >= pts.length - 1 && !activeShot.done) {
          if (activeShot.sim.obstacleImpact) {
            const imp = activeShot.sim.obstacleImpact;
            spawnExplosion(imp.x, imp.y, '#FB923C', 20);
            spawnBanner(imp.x, imp.y + 1.6, 'CRATER!', '#FB923C');
            playArcadeSfx('crater');
          }
          completeActiveShot();
        }
      }

      // 9. Update & Draw Shockwaves
      for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
        const sw = shockwavesRef.current[i];
        sw.life -= dt * 2.1;
        sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 8);
        if (sw.life <= 0) {
          shockwavesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(toScreenX(sw.x), toScreenY(sw.y), sw.radius * scale, 0, Math.PI * 2);
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, sw.life);
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      // 10. Update & Draw Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.life -= dt;
        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(toScreenX(p.x), toScreenY(p.y), p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 11. Update & Draw Bold Floating Banners ("DIRECT HIT!", "COMBO ×2!")
      for (let i = bannersRef.current.length - 1; i >= 0; i--) {
        const b = bannersRef.current[i];
        b.life -= dt;
        b.y += dt * 1.4;
        if (b.life <= 0) {
          bannersRef.current.splice(i, 1);
          continue;
        }
        const bx = Math.max(76, Math.min(width - 76, toScreenX(b.x)));
        const by = Math.max(32, Math.min(height - 32, toScreenY(b.y)));
        ctx.save();
        ctx.globalAlpha = Math.min(1, b.life * 2);
        ctx.font = '900 15px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = isClassic ? '#FFFFFF' : '#020617';
        ctx.strokeText(b.text, bx, by);
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, bx, by);

        if (b.subtext) {
          ctx.font = '700 11px ui-monospace, monospace';
          ctx.strokeText(b.subtext, bx, by + 16);
          ctx.fillStyle = isClassic ? '#0F172A' : '#F8FAFC';
          ctx.fillText(b.subtext, bx, by + 16);
        }
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [completeActiveShot, spawnBanner, spawnExplosion]);

  // ============================================================================
  // PAN & ZOOM INTERACTION HANDLERS
  // ============================================================================
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      camX: camera.centerX,
      camY: camera.centerY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || !containerRef.current) return;
    const width = containerRef.current.clientWidth || 900;
    const height = Math.max(340, Math.min(540, Math.round(width * 0.57)));
    const baseScale = Math.min(
      width / (WORLD_MAX_X - WORLD_MIN_X + 2),
      height / (WORLD_MAX_Y - WORLD_MIN_Y + 2)
    );
    const scale = baseScale * camera.zoom;
    const dxPx = e.clientX - dragRef.current.startX;
    const dyPx = e.clientY - dragRef.current.startY;
    setCamera((prev) => ({
      ...prev,
      centerX: Math.max(-22, Math.min(22, dragRef.current.camX - dxPx / scale)),
      centerY: Math.max(-14, Math.min(14, dragRef.current.camY + dyPx / scale)),
    }));
  };

  const handleCanvasPointerUp = () => {
    dragRef.current.active = false;
  };

  // Native non-passive wheel listener so scrolling over the canvas strictly zooms the grid
  // without ever scrolling the main browser page.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      setCamera((prev) => ({
        ...prev,
        zoom: Math.max(0.65, Math.min(3.2, Number((prev.zoom * factor).toFixed(3)))),
      }));
    };

    canvas.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', handleNativeWheel);
    };
  }, []);

  // ============================================================================
  // CHUNKY KEYPAD INPUT HELPERS
  // ============================================================================
  const insertToken = (token: string) => {
    playArcadeSfx('tap');
    const el = inputRef.current;
    if (el && document.activeElement === el && el.selectionStart !== null && el.selectionEnd !== null) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = expression.slice(0, start) + token + expression.slice(end);
      setExpression(next);
      window.requestAnimationFrame(() => {
        el.setSelectionRange(start + token.length, start + token.length);
      });
    } else {
      setExpression((prev) => prev + token);
    }
  };

  const handleBackspace = () => {
    playArcadeSfx('tap');
    setExpression((prev) => {
      // Smartly delete whole function name like "clamp(", "tanh(", "sin(", or "if(" in one tap
      const fnMatch = prev.match(/(clamp|tanh|sqrt|sin|cos|tan|abs|log|ln|exp|if|pi)\($/);
      if (fnMatch) return prev.slice(0, prev.length - fnMatch[0].length);
      return prev.slice(0, -1);
    });
  };

  const handleClear = () => {
    playArcadeSfx('tap');
    setExpression('');
  };

  const arenaTopRef = useRef<HTMLDivElement | null>(null);

  const handleApplyGuideFormula = (expr: string) => {
    playArcadeSfx('tap');
    setExpression(expr);
    arenaTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFireClick = () => {
    if (phase !== 'AIMING' || !parsedExpr.ok) return;
    launchShot(expression);
  };

  const canFire = phase === 'AIMING' && parsedExpr.ok;
  const remainingTargets = match.targets.filter((t) => t.alive).length;
  const p1Alive = match.units.filter((u) => u.team === 'p1' && u.alive).length;
  const rightTeam: TeamId = mode === 'vs-ai' ? 'ai' : 'p2';
  const rightAlive = match.units.filter((u) => u.team === rightTeam && u.alive).length;
  const timerPct = Math.max(0, Math.min(100, (timeLeft / TURN_DURATION_SEC) * 100));
  const launchAngleDeg = previewData?.angleDeg ?? 0;

  return (
    <div ref={arenaTopRef} className="max-w-[1480px] mx-auto w-full px-3 sm:px-5 pt-2 pb-10 space-y-3.5">
      {/* TOP BAR: Game Mode, Preview/Hard Toggle, Arena Theme Toggle, Stats */}
      <section className="rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/12 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#7DD3FC]">
              <span>Math Arena</span>
              <span aria-hidden="true">·</span>
              <span>Artileri Koordinat Kartesius 2D</span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#F4F1EA]">
              Function Wars
            </h1>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-900/90 border border-white/12 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => startNewMatch('solo')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mode === 'solo'
                  ? 'bg-[#2563EB] text-white shadow-[0_4px_14px_rgba(37,99,235,0.4)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Solo Targets</span>
            </button>
            <button
              type="button"
              onClick={() => startNewMatch('vs-ai')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mode === 'vs-ai'
                  ? 'bg-[#E11D48] text-white shadow-[0_4px_14px_rgba(225,29,72,0.4)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Vs. AI (3v3)</span>
            </button>
            <button
              type="button"
              onClick={() => startNewMatch('hotseat')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mode === 'hotseat'
                  ? 'bg-[#D97706] text-white shadow-[0_4px_14px_rgba(217,119,6,0.4)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>2P Hotseat (3v3)</span>
            </button>
          </div>

          {/* Controls: Hotseat Timer Toggle, Preview / Hard Mode, Theme Toggle, New Map */}
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'hotseat' && (
              <button
                type="button"
                onClick={() => {
                  playArcadeSfx('tap');
                  setHotseatTimerEnabled((prev) => {
                    const next = !prev;
                    if (next) setTimeLeft(TURN_DURATION_SEC);
                    return next;
                  });
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  hotseatTimerEnabled
                    ? 'bg-amber-500/18 border-amber-400/55 text-amber-200'
                    : 'bg-slate-900/85 border-white/15 text-[#94A3B8] hover:text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{hotseatTimerEnabled ? 'Timer 30s: ON' : 'Timer 30s: OFF'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLivePreview((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                livePreview
                  ? 'bg-[#38BDF8]/18 border-[#38BDF8]/60 text-[#E0F2FE]'
                  : 'bg-rose-500/18 border-rose-400/55 text-rose-200'
              }`}
            >
              {livePreview ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{livePreview ? 'Live Preview' : 'Hard Mode (No Preview)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'neon' ? 'classic' : 'neon'))}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900/85 hover:bg-slate-800 border border-white/15 text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              {theme === 'neon' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Classic Graphwar</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Dark Neon</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => startNewMatch(mode)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900/85 hover:bg-slate-800 border border-white/15 text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#34D399]" />
              <span>Acak Peta</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSecretError('');
                setSecretModalOpen(true);
              }}
              title="ƒ(x)"
              aria-label="Buka akses formula"
              className="w-7 h-7 rounded-lg bg-slate-900/60 hover:bg-slate-800/80 border border-white/10 hover:border-white/20 text-[#64748B] hover:text-[#CBD5E1] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Turn Status + Optional Hotseat 30-Second Countdown Bar + Live Tabular Scoreboard */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-2 border-t border-white/10">
          {/* Active Shooter Info */}
          <div
            className={`${
              isTimerActive ? 'md:col-span-5' : 'md:col-span-7'
            } flex flex-wrap items-center gap-x-3 gap-y-1 text-xs`}
          >
            <span className="inline-flex items-center gap-1.5 font-display font-bold text-[#F4F1EA]">
              <Crosshair
                className="w-4 h-4 shrink-0"
                style={{ color: activeUnit?.color ?? '#38BDF8' }}
              />
              {phase === 'AI_THINKING'
                ? 'AI Deep Thought sedang menghitung kurva...'
                : activeUnit
                  ? `Giliran: ${activeUnit.name}`
                  : 'Pertandingan Selesai'}
            </span>
            {activeUnit && (
              <span className="font-mono tabular-nums text-[11px] text-[#94A3B8]">
                ({activeUnit.x.toFixed(1)}, {activeUnit.y.toFixed(1)}) · Tembak{' '}
                {activeUnit.facing === 1 ? '→ Kanan' : '← Kiri'}
              </span>
            )}
          </div>

          {/* 30-Second Turn Timer Bar (2-Player Hotseat only, toggleable) */}
          {isTimerActive && (
            <div className="md:col-span-4 flex items-center gap-2.5">
              <Clock
                className={`w-4 h-4 shrink-0 ${
                  timeLeft <= 5
                    ? 'text-rose-400'
                    : timeLeft <= 10
                      ? 'text-amber-400'
                      : 'text-[#38BDF8]'
                }`}
              />
              <div className="flex-1 h-2.5 rounded-full bg-slate-900 border border-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    timeLeft <= 5
                      ? 'bg-rose-500'
                      : timeLeft <= 10
                        ? 'bg-amber-400'
                        : 'bg-[#38BDF8]'
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
              <span
                className={`font-mono tabular-nums text-xs font-bold w-11 text-right ${
                  timeLeft <= 5
                    ? 'text-rose-300'
                    : timeLeft <= 10
                      ? 'text-amber-300'
                      : 'text-[#E2E8F0]'
                }`}
              >
                {timeLeft.toFixed(1)}s
              </span>
            </div>
          )}

          {/* Unboxed Tabular Score / Squad Counter */}
          <div
            className={`${
              isTimerActive ? 'md:col-span-3' : 'md:col-span-5'
            } flex items-center justify-start md:justify-end gap-3 text-xs font-mono tabular-nums`}
          >
            {mode === 'solo' ? (
              <>
                <span className="text-[#34D399] font-bold">Skor: {scores.p1}</span>
                <span className="text-white/20">·</span>
                <span className="text-[#FDE68A]">Target: {remainingTargets}</span>
                <span className="text-white/20">·</span>
                <span className="text-[#94A3B8]">Shot: {shotsFired}</span>
              </>
            ) : (
              <>
                <span className="text-[#38BDF8] font-bold">P1: {p1Alive}/3</span>
                <span className="text-white/20">vs</span>
                <span
                  className="font-bold"
                  style={{ color: mode === 'vs-ai' ? '#FB7185' : '#F59E0B' }}
                >
                  {mode === 'vs-ai' ? 'AI' : 'P2'}: {rightAlive}/3
                </span>
                <span className="text-white/20">·</span>
                <span className="text-[#94A3B8]">Skor {scores.p1}</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* MAIN CARTESIAN ARENA CANVAS */}
      <section className="relative rounded-2xl border border-white/15 bg-slate-950/80 overflow-hidden shadow-[0_20px_50px_rgba(2,6,23,0.65)]">
        <div ref={containerRef} className="relative w-full">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            className="block w-full cursor-grab active:cursor-grabbing touch-none overscroll-contain"
          />

          {/* Clean Subtle Scale Bar Overlay (Bottom-Left) */}
          <div
            className={`pointer-events-none absolute left-3 bottom-3 inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-mono tabular-nums backdrop-blur-md border ${
              theme === 'classic'
                ? 'bg-white/90 border-slate-300 text-slate-700 shadow-sm'
                : 'bg-slate-950/85 border-white/15 text-[#CBD5E1] shadow-lg'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block w-3.5 h-3.5 rounded-[2px] border ${
                theme === 'classic'
                  ? 'border-slate-500 bg-slate-200/60'
                  : 'border-[#38BDF8]/70 bg-[#38BDF8]/15'
              }`}
            />
            <span>1 kotak = 1 satuan</span>
          </div>

          {/* Compact Pan / Zoom Controls Overlay (Bottom-Right) */}
          <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/15 p-1 shadow-lg">
            <button
              type="button"
              onClick={() =>
                setCamera((c) => ({ ...c, zoom: Math.min(3.2, Number((c.zoom * 1.2).toFixed(2))) }))
              }
              title="Zoom In"
              aria-label="Perbesar tampilan"
              className="w-8 h-8 rounded-lg hover:bg-white/10 text-[#E2E8F0] flex items-center justify-center cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setCamera((c) => ({
                  ...c,
                  zoom: Math.max(0.65, Number((c.zoom / 1.2).toFixed(2))),
                }))
              }
              title="Zoom Out"
              aria-label="Perkecil tampilan"
              className="w-8 h-8 rounded-lg hover:bg-white/10 text-[#E2E8F0] flex items-center justify-center cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCamera(DEFAULT_CAMERA)}
              title="Reset Kamera"
              aria-label="Reset kamera ke posisi awal"
              className="w-8 h-8 rounded-lg hover:bg-white/10 text-[#7DD3FC] flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Victory / Match Over Modal Overlay */}
          {phase === 'VICTORY' && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 z-20">
              <div className="max-w-md w-full rounded-2xl bg-slate-900/95 border border-[#38BDF8]/45 p-6 text-center space-y-4 shadow-[0_24px_60px_rgba(2,6,23,0.85)]">
                <div className="w-12 h-12 rounded-2xl bg-[#FACC15]/20 border border-[#FACC15]/50 flex items-center justify-center mx-auto">
                  <Trophy className="w-6 h-6 text-[#FACC15]" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-mono text-[#7DD3FC]">Pertandingan Selesai</div>
                  <h2 className="font-display text-2xl font-extrabold text-[#F4F1EA]">
                    {winnerLabel}
                  </h2>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                  <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                    <div className="text-[10px] text-[#94A3B8]">Total Skor</div>
                    <div className="text-base font-bold text-[#34D399]">{scores.p1}</div>
                  </div>
                  <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                    <div className="text-[10px] text-[#94A3B8]">Tembakan</div>
                    <div className="text-base font-bold text-[#7DD3FC]">{shotsFired}</div>
                  </div>
                  <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                    <div className="text-[10px] text-[#94A3B8]">Best Combo</div>
                    <div className="text-base font-bold text-[#FACC15]">×{bestCombo}</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startNewMatch(mode)}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-slate-950 font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_20px_rgba(16,185,129,0.4)] whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Main Lagi (Peta Baru)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CHUNKY COMMAND DECK: Equation Bar + Mobile Keypad | Angle Dial + Shot Log */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Left 8 cols: Equation Input + Quick Presets + Chunky Arcade Keypad */}
        <div className="lg:col-span-8 rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/12 p-3.5 sm:p-4 space-y-3">
          {/* Equation Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 flex items-center rounded-xl bg-slate-900 border-2 border-white/15 focus-within:border-[#38BDF8] px-3 min-h-[50px] transition-colors">
              <span className="font-mono text-base font-extrabold text-[#FACC15] mr-2 select-none whitespace-nowrap">
                f(x) =
              </span>
              <input
                ref={inputRef}
                type="text"
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canFire) {
                    e.preventDefault();
                    handleFireClick();
                  }
                }}
                disabled={phase === 'AI_THINKING' || phase === 'FIRING'}
                placeholder="mis. 2.5*sin(x/3) atau -0.02*x^2 + 0.5*x"
                aria-label="Masukkan fungsi matematika f(x)"
                className="w-full bg-transparent font-mono text-sm sm:text-base font-bold text-[#F4F1EA] placeholder:text-[#64748B] focus:outline-none"
              />
              {parsedExpr.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 ml-2" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#FB7185] shrink-0 ml-2" />
              )}
            </div>

            <button
              type="button"
              disabled={!canFire}
              onClick={handleFireClick}
              className={`min-h-[50px] px-7 rounded-xl font-display text-base font-black tracking-wide inline-flex items-center justify-center gap-2 transition-transform active:translate-y-0.5 whitespace-nowrap ${
                canFire
                  ? 'bg-[#10B981] hover:bg-[#059669] text-slate-950 cursor-pointer shadow-[0_6px_0_#047857,0_10px_24px_rgba(16,185,129,0.45)]'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Flame className="w-5 h-5 fill-current" />
              <span>FIRE!</span>
            </button>
          </div>

          {/* Compact Parser Status Badge + Prioritized 2-Row Quick-Insert Workflow */}
          <div className="space-y-2">
            {/* Compact Parser Status Badge (ACCEPTED / SYNTAX ERROR) */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {'error' in parsedExpr ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/50 font-mono text-[11px] font-bold tracking-wider text-rose-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>SYNTAX ERROR</span>
                  </span>
                  <span className="text-[#FDA4AF] text-xs font-medium">{parsedExpr.error}</span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/45 font-mono text-[11px] font-bold tracking-wider text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>ACCEPTED</span>
                </span>
              )}
            </div>

            {/* Primary Quick-Insert Bar (Top Row: 5 Core Building Blocks Only) */}
            <div
              className="flex flex-wrap items-center gap-1.5"
              aria-label="Fungsi inti cepat"
            >
              <span className="text-[11px] font-mono text-[#7DD3FC] font-semibold shrink-0 pr-0.5">
                Inti:
              </span>
              {PRIMARY_QUICK_INSERT_PILLS.map((snippet) => (
                <button
                  key={snippet}
                  type="button"
                  onClick={() => insertToken(snippet)}
                  title={`Sisipkan ${snippet} ke kotak f(x)`}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-[#0C2544] hover:bg-[#133A68] active:translate-y-0.5 border border-[#38BDF8]/50 hover:border-[#7DD3FC] text-xs font-mono font-bold text-[#F0F9FF] cursor-pointer transition-colors whitespace-nowrap"
                >
                  {snippet}
                </button>
              ))}
            </div>

            {/* Secondary Row (Fungsi Tambahan — underneath in a smaller strip) */}
            <div
              className="flex items-center gap-1.5 overflow-x-auto pt-0.5 pb-1"
              aria-label="Fungsi tambahan"
            >
              <span className="text-[10px] font-mono text-[#94A3B8] shrink-0 pr-0.5">
                Fungsi Tambahan:
              </span>
              {SECONDARY_QUICK_INSERT_PILLS.map((snippet) => (
                <button
                  key={snippet}
                  type="button"
                  onClick={() => insertToken(snippet)}
                  title={`Sisipkan ${snippet} ke kotak f(x)`}
                  className="shrink-0 px-2 py-1 rounded-md bg-slate-900/90 hover:bg-slate-800 active:translate-y-0.5 border border-white/10 hover:border-[#38BDF8]/50 text-[11px] font-mono font-medium text-[#CBD5E1] hover:text-white cursor-pointer transition-colors whitespace-nowrap"
                >
                  {snippet}
                </button>
              ))}
            </div>
          </div>

          {/* Chunky Mobile-Friendly On-Screen Math Keypad (>=44px tap targets) */}
          <div className="space-y-2 pt-1">
            {/* Row 1: Math Functions */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {FUNCTION_KEYS.map((fk) => (
                <button
                  key={fk.label}
                  type="button"
                  onClick={() => insertToken(fk.insert)}
                  className="min-h-[44px] rounded-xl bg-[#1E3A8A]/65 hover:bg-[#2563EB]/75 active:translate-y-0.5 border border-[#38BDF8]/35 text-[#E0F2FE] font-mono text-xs sm:text-sm font-bold shadow-[0_3px_0_rgba(15,23,42,0.9)] cursor-pointer transition-all"
                >
                  {fk.label}
                </button>
              ))}
            </div>

            {/* Rows 2-4: Numbers, Operators, Variable x, DEL, CLR */}
            <div className="grid grid-cols-6 gap-1.5">
              {[
                { label: '7', val: '7', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '8', val: '8', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '9', val: '9', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '/', val: '/', cls: 'bg-amber-500/20 hover:bg-amber-500/35 text-[#FDE68A] border-amber-400/40' },
                { label: '(', val: '(', cls: 'bg-indigo-500/25 hover:bg-indigo-500/40 text-[#C7D2FE] border-indigo-400/40' },
                { label: ')', val: ')', cls: 'bg-indigo-500/25 hover:bg-indigo-500/40 text-[#C7D2FE] border-indigo-400/40' },

                { label: '4', val: '4', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '5', val: '5', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '6', val: '6', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '*', val: '*', cls: 'bg-amber-500/20 hover:bg-amber-500/35 text-[#FDE68A] border-amber-400/40' },
                { label: '^', val: '^', cls: 'bg-amber-500/20 hover:bg-amber-500/35 text-[#FDE68A] border-amber-400/40' },
                { label: 'x', val: 'x', cls: 'bg-[#0284C7] hover:bg-[#0369A1] text-white border-[#38BDF8]/70 font-extrabold' },

                { label: '1', val: '1', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '2', val: '2', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '3', val: '3', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
                { label: '−', val: '-', cls: 'bg-amber-500/20 hover:bg-amber-500/35 text-[#FDE68A] border-amber-400/40' },
                { label: '+', val: '+', cls: 'bg-amber-500/20 hover:bg-amber-500/35 text-[#FDE68A] border-amber-400/40' },
                { label: '0', val: '0', cls: 'bg-slate-800 hover:bg-slate-700 text-white border-white/15' },
              ].map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => insertToken(k.val)}
                  className={`min-h-[44px] rounded-xl border font-mono text-sm sm:text-base font-bold active:translate-y-0.5 shadow-[0_3px_0_rgba(2,6,23,0.9)] cursor-pointer transition-all ${k.cls}`}
                >
                  {k.label}
                </button>
              ))}

              {/* Bottom utility row: '.', 'e', DEL, CLR */}
              <button
                type="button"
                onClick={() => insertToken('.')}
                className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-mono text-base font-bold active:translate-y-0.5 shadow-[0_3px_0_rgba(2,6,23,0.9)] cursor-pointer"
              >
                .
              </button>
              <button
                type="button"
                onClick={() => insertToken('e')}
                className="min-h-[44px] rounded-xl bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/40 text-[#C7D2FE] font-mono text-sm font-bold active:translate-y-0.5 shadow-[0_3px_0_rgba(2,6,23,0.9)] cursor-pointer"
              >
                e
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                className="col-span-2 min-h-[44px] rounded-xl bg-rose-500/22 hover:bg-rose-500/35 border border-rose-400/45 text-rose-100 font-mono text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 active:translate-y-0.5 shadow-[0_3px_0_rgba(2,6,23,0.9)] cursor-pointer"
              >
                <Delete className="w-4 h-4" />
                <span>DEL</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="col-span-2 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-[#CBD5E1] hover:text-white font-mono text-xs sm:text-sm font-bold active:translate-y-0.5 shadow-[0_3px_0_rgba(2,6,23,0.9)] cursor-pointer"
              >
                CLR
              </button>
            </div>
          </div>
        </div>

        {/* Right 4 cols: Classic Graphwar Launch-Angle Dial + Equation Battle Log */}
        <div className="lg:col-span-4 rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/12 p-3.5 sm:p-4 flex flex-col gap-3">
          {/* Launch Angle Protractor Dial (Graphwar homage) */}
          <div className="flex items-center gap-3.5 pb-3 border-b border-white/10">
            <svg viewBox="0 0 88 88" className="w-20 h-20 shrink-0">
              <circle cx="44" cy="44" r="38" fill="#0B1222" stroke="#334155" strokeWidth="2" />
              <line x1="6" y1="44" x2="82" y2="44" stroke="#475569" strokeWidth="1" />
              <line x1="44" y1="6" x2="44" y2="82" stroke="#475569" strokeWidth="1" />
              {/* Launch angle needle */}
              {(() => {
                const rad = (launchAngleDeg * Math.PI) / 180;
                const dir = activeUnit?.facing ?? 1;
                const nx = 44 + Math.cos(rad) * 32 * dir;
                const ny = 44 - Math.sin(rad) * 32;
                return (
                  <>
                    <line
                      x1="44"
                      y1="44"
                      x2={nx}
                      y2={ny}
                      stroke="#38BDF8"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle cx={nx} cy={ny} r="3.5" fill="#FACC15" />
                  </>
                );
              })()}
              <circle cx="44" cy="44" r="3.5" fill="#F8FAFC" />
            </svg>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#F4F1EA]">
                <Compass className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Sudut Tembak Awal</span>
              </div>
              <div className="font-mono tabular-nums text-lg font-extrabold text-[#7DD3FC]">
                {launchAngleDeg >= 0 ? '+' : ''}
                {launchAngleDeg.toFixed(1)}°
              </div>
              <div className="text-[11px] text-[#94A3B8] leading-snug">
                Kurva dikunci otomatis ke posisi penembak{' '}
                <span className="font-mono text-[#CBD5E1]">y = y₀ + f(dx) − f(0)</span>.
              </div>
            </div>
          </div>

          {/* Battle Equation Log */}
          <div className="flex-1 flex flex-col min-h-[160px]">
            <div className="flex items-center justify-between text-xs font-display font-bold text-[#F4F1EA] mb-2">
              <span>Riwayat Persamaan Tembakan</span>
              <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                {shotLog.length} shot
              </span>
            </div>

            <div className="flex-1 rounded-xl bg-slate-900/80 border border-white/10 p-2.5 space-y-1.5 max-h-[215px] overflow-y-auto">
              {shotLog.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-6">
                  Ketik fungsi atau ketuk keypad lalu tekan <strong className="text-[#34D399]">FIRE!</strong> untuk meluncurkan proyektil pertama.
                </p>
              ) : (
                shotLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5 text-[11px] space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-bold truncate"
                        style={{
                          color:
                            entry.team === 'p1'
                              ? '#38BDF8'
                              : entry.team === 'ai'
                                ? '#FB7185'
                                : '#F59E0B',
                        }}
                      >
                        {entry.shooterName}
                      </span>
                      <span className="font-mono tabular-nums text-[10px] text-[#94A3B8] shrink-0">
                        {entry.hits > 0
                          ? `HIT ×${entry.hits} (+${entry.points})`
                          : entry.cratered
                            ? 'CRATER'
                            : 'MISS'}
                      </span>
                    </div>
                    <div className="font-mono text-[#E2E8F0] break-all">
                      y = {entry.expression}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* KOORDINAT OBJEK (GEOGEBRA READY) BOTTOM BAR */}
      <section className="rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/12 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="space-y-1 min-w-0 pt-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <Crosshair className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <h2 className="font-display text-sm font-extrabold text-[#F4F1EA]">
                Koordinat Objek (GeoGebra Ready)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#94A3B8] tabular-nums">
              <span>{geoCoordinates.playerCount} Player</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#FDA4AF] font-semibold">
                {geoCoordinates.aliveTargetCount} Target Aktif
              </span>
              <span aria-hidden="true">·</span>
              <span>{geoCoordinates.obstacleCount} Rintangan</span>
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => triggerCopyFeedback('geo-all', geoCoordinates.executeCommand)}
                title='Salin format Hybrid Execute({"P=(...)", "A=(...)", ..., "Obs={Circle(...), Polygon(...)}"}) untuk paste sekali di kotak + Input... GeoGebra'
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  copiedKey === 'geo-all'
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-[#0C2544] hover:bg-[#133A68] border-[#38BDF8]/55 text-[#E0F2FE]'
                }`}
              >
                {copiedKey === 'geo-all' ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>Copy Semua ke Clipboard</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => triggerCopyFeedback('geo-raw', geoCoordinates.clipboardText)}
                title="Salin daftar baris mentah dipisahkan enter (P, A, B, O1, R1...)"
                className={`px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  copiedKey === 'geo-raw'
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-900/90 hover:bg-slate-800 border-white/15 text-[#CBD5E1] hover:text-white'
                }`}
              >
                {copiedKey === 'geo-raw' ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>Copy Raw Lines</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-[#94A3B8] sm:text-right leading-snug">
              Paste langsung ke kotak Input Algebra GeoGebra (bukan Spreadsheet) agar koma tidak terpisah kolom.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 font-mono text-xs tabular-nums">
          {/* Left 5 cols: Player + Targets */}
          <div className="lg:col-span-5 rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2.5">
            {geoCoordinates.playerLine && (
              <div className="space-y-1">
                <div className="text-[11px] font-sans font-semibold text-[#7DD3FC]">
                  Penembak Aktif
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5 text-[#E0F2FE]">
                  <span className="truncate">{geoCoordinates.playerLine}</span>
                  <button
                    type="button"
                    onClick={() => triggerCopyFeedback('geo-player', geoCoordinates.playerLine!)}
                    aria-label="Salin koordinat penembak"
                    className="text-[#94A3B8] hover:text-white cursor-pointer shrink-0 p-0.5"
                  >
                    {copiedKey === 'geo-player' ? (
                      <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="text-[11px] font-sans font-semibold text-[#FDA4AF]">
                Target Aktif ({geoCoordinates.aliveTargetCount})
              </div>
              {geoCoordinates.targetEntries.length === 0 ? (
                <div className="text-[11px] text-[#64748B]">Tidak ada target tersisa</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {geoCoordinates.targetEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5 text-[#F8FAFC]"
                    >
                      <span className="truncate">{entry.line}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {entry.points !== undefined && (
                          <span className="text-[10px] text-[#94A3B8]">+{entry.points}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => triggerCopyFeedback(`geo-${entry.id}`, entry.line)}
                          aria-label={`Salin ${entry.line}`}
                          className="text-[#64748B] hover:text-white cursor-pointer shrink-0 p-0.5"
                        >
                          {copiedKey === `geo-${entry.id}` ? (
                            <Check className="w-3 h-3 text-[#34D399]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 7 cols: Circular + Rectangular Obstacles */}
          <div className="lg:col-span-7 rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2.5">
            <div className="space-y-1">
              <div className="text-[11px] font-sans font-semibold text-[#CBD5E1]">
                Rintangan Lingkaran ({geoCoordinates.circleLines.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {geoCoordinates.circleLines.map((line) => (
                  <div
                    key={line}
                    className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5 text-[#CBD5E1]"
                  >
                    <span className="truncate">{line}</span>
                    <button
                      type="button"
                      onClick={() => triggerCopyFeedback(`geo-${line}`, line)}
                      aria-label={`Salin ${line}`}
                      className="text-[#64748B] hover:text-white cursor-pointer shrink-0 p-0.5"
                    >
                      {copiedKey === `geo-${line}` ? (
                        <Check className="w-3 h-3 text-[#34D399]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {geoCoordinates.rectLines.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-sans font-semibold text-[#FDE68A]">
                  Rintangan Persegi Panjang ({geoCoordinates.rectLines.length})
                </div>
                <div className="space-y-1.5">
                  {geoCoordinates.rectLines.map((line) => (
                    <div
                      key={line}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5 text-[#E2E8F0]"
                    >
                      <span className="overflow-x-auto whitespace-nowrap">{line}</span>
                      <button
                        type="button"
                        onClick={() => triggerCopyFeedback(`geo-${line}`, line)}
                        aria-label={`Salin ${line}`}
                        className="text-[#64748B] hover:text-white cursor-pointer shrink-0 p-0.5"
                      >
                        {copiedKey === `geo-${line}` ? (
                          <Check className="w-3 h-3 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* COMPACT "LATIHAN CEPAT / SMALL FORMULAS TO TRY" LESSONS CARD */}
      <section className="rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/12 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#38BDF8] shrink-0" />
            <h2 className="font-display text-sm font-extrabold text-[#F4F1EA]">
              Latihan Cepat · Small Formulas to Try
            </h2>
          </div>
          <span className="text-[11px] font-mono text-[#94A3B8]">
            Klik rumus untuk memuat langsung ke f(x) & pratinjau lintasan
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SMALL_FORMULAS_TO_TRY.map((item) => {
            const isSelected = expression.trim() === item.expr;
            return (
              <button
                key={item.expr}
                type="button"
                onClick={() => {
                  playArcadeSfx('tap');
                  setExpression(item.expr);
                }}
                className={`text-left rounded-xl p-3 border transition-colors cursor-pointer space-y-1.5 ${
                  isSelected
                    ? 'bg-[#38BDF8]/12 border-[#38BDF8]/65'
                    : 'bg-slate-900/80 hover:bg-slate-800/85 border-white/10 hover:border-[#38BDF8]/45'
                }`}
              >
                <div className="font-mono text-xs sm:text-[13px] font-bold text-[#7DD3FC] break-words">
                  f(x) = {item.expr}
                </div>
                <p className="text-[11px] leading-snug text-[#CBD5E1]">{item.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* INTERACTIVE MATH FUNCTION STRATEGY & INTUITION DECK */}
      <FunctionWarsGuideDeck onApplyFormula={handleApplyGuideFormula} />

      {/* DISCREET PASSWORD-GATED GEOGEBRA FORMULA MODAL */}
      {secretModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setSecretModalOpen(false);
            setSecretError('');
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={secretUnlocked ? 'Formula GeoGebra' : 'Masukkan kode akses'}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-2xl bg-slate-900/95 border border-white/15 p-4 shadow-[0_24px_60px_rgba(2,6,23,0.9)] space-y-3 transition-transform duration-75 ${
              secretShakeStep === 1
                ? 'translate-x-2'
                : secretShakeStep === 2
                  ? '-translate-x-2'
                  : 'translate-x-0'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
                <KeyRound className="w-3.5 h-3.5 text-[#7DD3FC]" />
                <span>{secretUnlocked ? 'GeoGebra Base Formulas' : 'Masukkan kode akses'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSecretModalOpen(false);
                  setSecretError('');
                }}
                aria-label="Tutup"
                className="w-7 h-7 rounded-lg hover:bg-white/10 text-[#94A3B8] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!secretUnlocked ? (
              <form onSubmit={handleSecretSubmit} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    autoFocus
                    value={secretInput}
                    onChange={(e) => {
                      setSecretInput(e.target.value);
                      if (secretError) setSecretError('');
                    }}
                    placeholder="Kode akses"
                    aria-label="Masukkan kode akses"
                    className="flex-1 min-h-[40px] rounded-xl bg-slate-950 border border-white/15 focus:border-[#38BDF8] px-3 font-mono text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    Buka
                  </button>
                </div>
                {secretError && (
                  <p className="text-xs font-medium text-rose-400" role="alert">
                    {secretError}
                  </p>
                )}
              </form>
            ) : (
              <div className="space-y-2">
                {SECRET_GEOGEBRA_FORMULAS.map((formula, idx) => {
                  const key = `secret-formula-${idx}`;
                  return (
                    <div
                      key={formula}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/90 border border-white/10 px-3 py-2 font-mono text-xs text-[#E0F2FE]"
                    >
                      <code className="overflow-x-auto whitespace-nowrap">{formula}</code>
                      <button
                        type="button"
                        onClick={() => triggerCopyFeedback(key, formula)}
                        aria-label={`Salin ${formula}`}
                        className="shrink-0 w-7 h-7 rounded-lg hover:bg-white/10 text-[#94A3B8] hover:text-white inline-flex items-center justify-center cursor-pointer"
                      >
                        {copiedKey === key ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    triggerCopyFeedback('secret-all', SECRET_GEOGEBRA_FORMULAS.join('\n'))
                  }
                  className={`w-full min-h-[38px] rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    copiedKey === 'secret-all'
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-[#0C2544] hover:bg-[#133A68] border-[#38BDF8]/55 text-[#E0F2FE]'
                  }`}
                >
                  {copiedKey === 'secret-all' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
