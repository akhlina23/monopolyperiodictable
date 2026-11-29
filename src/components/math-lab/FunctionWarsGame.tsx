import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Clock,
  Compass,
  Crosshair,
  Delete,
  Eye,
  EyeOff,
  Flame,
  Maximize2,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  Target,
  Trophy,
  Users,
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

const QUICK_FORMULA_PRESETS: Array<{ label: string; expr: string }> = [
  { label: 'sin(x/2)*3', expr: '3*sin(x/2)' },
  { label: 'Parabola', expr: '-0.025*x^2 + 0.6*x' },
  { label: 'tanh S-Curve', expr: '5*tanh(x/4)' },
  { label: 'abs V-Curve', expr: 'abs(x/2 - 5) - 5' },
  { label: 'log Curve', expr: '3*log(abs(x)+1)' },
  { label: '√x Arc', expr: '2.5*sqrt(abs(x))' },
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

// ============================================================================
// MAIN FUNCTION WARS GAME COMPONENT
// ============================================================================
export const FunctionWarsGame: React.FC = () => {
  const [mode, setMode] = useState<GameMode>('solo');
  const [theme, setTheme] = useState<ArenaTheme>('neon');
  const [livePreview, setLivePreview] = useState<boolean>(true);
  const [match, setMatch] = useState<ArenaMatchState>(() => createArenaMatch('solo'));
  const [phase, setPhase] = useState<'AIMING' | 'FIRING' | 'AI_THINKING' | 'VICTORY'>('AIMING');

  const [expression, setExpression] = useState<string>('2.5*sin(x/3)');
  const [timeLeft, setTimeLeft] = useState<number>(TURN_DURATION_SEC);
  const [camera, setCamera] = useState<CameraState>(DEFAULT_CAMERA);

  // Scoring & history
  const [scores, setScores] = useState<Record<TeamId, number>>({ p1: 0, p2: 0, ai: 0 });
  const [shotsFired, setShotsFired] = useState<number>(0);
  const [bestCombo, setBestCombo] = useState<number>(1);
  const [winnerLabel, setWinnerLabel] = useState<string>('');
  const [shotLog, setShotLog] = useState<ShotLogEntry[]>([]);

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
  const parsedExpr = useMemo(() => parseMathExpression(expression), [expression]);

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

  // 30-Second Turn Timer (active strictly during AIMING)
  useEffect(() => {
    if (phase !== 'AIMING') return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [phase]);

  // Auto-fire or auto-skip cleanly when 30s turn timer reaches 0
  useEffect(() => {
    if (phase !== 'AIMING' || timeLeft > 0) return;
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
  }, [phase, timeLeft, parsedExpr.ok, expression, launchShot, spawnBanner, advanceTurnAfterShot]);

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

    const drawStar = (
      c: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      outerR: number,
      innerR: number
    ) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    };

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

      // 6. Solo Targets (Circles, Stars, Blocks)
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.005);
      for (const t of curMatch.targets) {
        if (!t.alive) continue;
        const tx = toScreenX(t.x);
        const ty = toScreenY(t.y);
        const tr = t.radius * scale;

        ctx.save();
        // Glow halo
        ctx.beginPath();
        ctx.arc(tx, ty, tr * (1.28 + pulse * 0.12), 0, Math.PI * 2);
        ctx.fillStyle = `${t.color}28`;
        ctx.fill();

        if (t.shape === 'star') {
          drawStar(ctx, tx, ty, tr * 1.15, tr * 0.52);
          ctx.fillStyle = t.color;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        } else if (t.shape === 'block') {
          ctx.beginPath();
          ctx.roundRect(tx - tr * 0.9, ty - tr * 0.9, tr * 1.8, tr * 1.8, 5);
          ctx.fillStyle = t.color;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
          // Inner cross accent
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(tx - tr * 0.45, ty);
          ctx.lineTo(tx + tr * 0.45, ty);
          ctx.moveTo(tx, ty - tr * 0.45);
          ctx.lineTo(tx, ty + tr * 0.45);
          ctx.stroke();
        } else {
          // Bullseye circle target
          ctx.beginPath();
          ctx.arc(tx, ty, tr, 0, Math.PI * 2);
          ctx.fillStyle = t.color;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(tx, ty, tr * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
        }

        // Points tag
        ctx.font = '700 9.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isClassic ? '#0F172A' : '#E2E8F0';
        ctx.fillText(`+${t.points}`, tx, ty + tr + 4);
        ctx.restore();
      }

      // 7. Squad Units (Graphwar-style Soldiers with Visors & Active Ring)
      const currentActiveUnit = getActiveUnit(curMatch);
      for (const u of curMatch.units) {
        if (!u.alive) continue;
        const ux = toScreenX(u.x);
        const uy = toScreenY(u.y);
        const ur = u.radius * scale;
        const isTurnUnit = currentActiveUnit?.id === u.id && curPhase !== 'VICTORY';

        ctx.save();

        // Active shooter rotating dashed ring + firing arrow
        if (isTurnUnit) {
          ctx.save();
          ctx.translate(ux, uy);
          ctx.rotate(now * 0.0022);
          ctx.beginPath();
          ctx.arc(0, 0, ur + 7 + pulse * 2.5, 0, Math.PI * 2);
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = isClassic ? '#2563EB' : u.color;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();

          // Directional chevron
          const dirX = ux + u.facing * (ur + 15);
          ctx.fillStyle = isClassic ? '#2563EB' : u.color;
          ctx.beginPath();
          ctx.moveTo(dirX + u.facing * 7, uy);
          ctx.lineTo(dirX - u.facing * 3, uy - 5);
          ctx.lineTo(dirX - u.facing * 3, uy + 5);
          ctx.closePath();
          ctx.fill();
        }

        // Soldier helmet & body sphere
        ctx.beginPath();
        ctx.arc(ux, uy, ur, 0, Math.PI * 2);
        ctx.fillStyle = isClassic ? '#FACC15' : u.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = isClassic ? '#0F172A' : '#F8FAFC';
        ctx.stroke();

        // Tactical dark helmet top arc (Graphwar nod!)
        ctx.beginPath();
        ctx.arc(ux, uy, ur, Math.PI * 1.05, Math.PI * 1.95);
        ctx.fillStyle = u.team === 'p1' ? '#0F172A' : u.team === 'ai' ? '#881337' : '#78350F';
        ctx.fill();

        // Eye facing direction
        ctx.beginPath();
        ctx.arc(ux + u.facing * ur * 0.35, uy + ur * 0.1, Math.max(2, ur * 0.18), 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        // Crisp nameplate above soldier
        ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
        const nameW = ctx.measureText(u.name).width + 10;
        const pillX = ux - nameW * 0.5;
        const pillY = uy - ur - 22;
        ctx.fillStyle = isClassic ? 'rgba(255,255,255,0.94)' : 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = isTurnUnit ? u.color : isClassic ? '#334155' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = isTurnUnit ? 1.6 : 1;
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

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setCamera((prev) => ({
      ...prev,
      zoom: Math.max(0.65, Math.min(3.2, Number((prev.zoom * factor).toFixed(3)))),
    }));
  };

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
      // Smartly delete whole function name like "tanh(" or "sin(" in one tap
      const fnMatch = prev.match(/(tanh|sqrt|sin|cos|tan|abs|log|ln|exp|pi)\($/);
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

          {/* Controls: Preview / Hard Mode, Theme Toggle, New Map */}
          <div className="flex flex-wrap items-center gap-2">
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
          </div>
        </div>

        {/* Turn Status + 30-Second Countdown Bar + Live Tabular Scoreboard */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-2 border-t border-white/10">
          {/* Active Shooter Info */}
          <div className="md:col-span-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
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

          {/* 30-Second Turn Timer Bar */}
          <div className="md:col-span-4 flex items-center gap-2.5">
            <Clock
              className={`w-4 h-4 shrink-0 ${
                timeLeft <= 5 ? 'text-rose-400' : timeLeft <= 10 ? 'text-amber-400' : 'text-[#38BDF8]'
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
                timeLeft <= 5 ? 'text-rose-300' : timeLeft <= 10 ? 'text-amber-300' : 'text-[#E2E8F0]'
              }`}
            >
              {timeLeft.toFixed(1)}s
            </span>
          </div>

          {/* Unboxed Tabular Score / Squad Counter */}
          <div className="md:col-span-3 flex items-center justify-start md:justify-end gap-3 text-xs font-mono tabular-nums">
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
            onWheel={handleCanvasWheel}
            className="block w-full cursor-grab active:cursor-grabbing touch-none"
          />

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

          {/* Validation message OR Quick Curve Starters */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {'error' in parsedExpr ? (
              <div className="text-[#FDA4AF] font-medium flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{parsedExpr.error}</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono text-[#94A3B8] mr-1">Contoh cepat:</span>
                {QUICK_FORMULA_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      playArcadeSfx('tap');
                      setExpression(preset.expr);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 hover:border-[#38BDF8]/50 text-[11px] font-mono text-[#CBD5E1] hover:text-white cursor-pointer transition-colors whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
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

      {/* INTERACTIVE MATH FUNCTION STRATEGY & INTUITION DECK */}
      <FunctionWarsGuideDeck onApplyFormula={handleApplyGuideFormula} />
    </div>
  );
};
