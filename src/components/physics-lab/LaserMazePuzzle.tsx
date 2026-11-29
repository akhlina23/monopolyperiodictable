import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import {
  CardinalDir,
  ExitPortLabel,
  MAZE_DIFFICULTY_META,
  MazeDifficulty,
  MazeLevel,
  MazePlayMode,
  MirrorSlash,
  generateLaserMazeLevel,
  traceLaserMaze,
} from './laserMazeEngine';

// Lightweight Web Audio feedback (safe no-op if unavailable)
function playMazeTone(kind: 'rotate' | 'fire' | 'win' | 'miss') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const scheduleNote = (freq: number, start: number, dur: number, gainPeak: number, type: OscillatorType) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (kind === 'rotate') {
      scheduleNote(540, now, 0.06, 0.06, 'triangle');
    } else if (kind === 'fire') {
      scheduleNote(320, now, 0.08, 0.05, 'sine');
      scheduleNote(480, now + 0.05, 0.09, 0.05, 'sine');
    } else if (kind === 'win') {
      scheduleNote(523.25, now, 0.14, 0.08, 'triangle');
      scheduleNote(659.25, now + 0.09, 0.16, 0.08, 'triangle');
      scheduleNote(783.99, now + 0.18, 0.24, 0.09, 'triangle');
      scheduleNote(1046.5, now + 0.28, 0.34, 0.08, 'sine');
    } else {
      scheduleNote(260, now, 0.14, 0.06, 'sawtooth');
      scheduleNote(196, now + 0.12, 0.22, 0.06, 'sawtooth');
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 850);
  } catch {
    // Ignore audio context autoplay errors
  }
}

function emitterRotationDeg(dir: CardinalDir): number {
  switch (dir) {
    case 'E':
      return 0;
    case 'S':
      return 90;
    case 'W':
      return 180;
    case 'N':
      return -90;
  }
}

export const LaserMazePuzzle: React.FC = () => {
  const [playMode, setPlayMode] = useState<MazePlayMode>('arrange');
  const [difficulty, setDifficulty] = useState<MazeDifficulty>('easy');
  const [level, setLevel] = useState<MazeLevel>(() => generateLaserMazeLevel('easy', 'arrange'));
  const [initialOrientations, setInitialOrientations] = useState<Record<string, MirrorSlash>>(() =>
    Object.fromEntries(level.mirrors.map((m) => [m.id, m.orientation]))
  );

  // Scoring & win state
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [levelScored, setLevelScored] = useState<boolean>(false);

  // Guess mode state
  const [selectedPort, setSelectedPort] = useState<ExitPortLabel | null>(null);
  const [isFiring, setIsFiring] = useState<boolean>(false);
  const [revealedSegments, setRevealedSegments] = useState<number>(0);
  const [guessOutcome, setGuessOutcome] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const animTimersRef = useRef<number[]>([]);

  const clearAnimTimers = useCallback(() => {
    for (const t of animTimersRef.current) {
      window.clearTimeout(t);
    }
    animTimersRef.current = [];
  }, []);

  useEffect(() => () => clearAnimTimers(), [clearAnimTimers]);

  const startFreshLevel = useCallback(
    (nextDiff: MazeDifficulty, nextMode: MazePlayMode) => {
      clearAnimTimers();
      const next = generateLaserMazeLevel(nextDiff, nextMode);
      setDifficulty(nextDiff);
      setPlayMode(nextMode);
      setLevel(next);
      setInitialOrientations(Object.fromEntries(next.mirrors.map((m) => [m.id, m.orientation])));
      setLevelScored(false);
      setSelectedPort(null);
      setIsFiring(false);
      setRevealedSegments(0);
      setGuessOutcome('idle');
    },
    [clearAnimTimers]
  );

  const trace = useMemo(() => traceLaserMaze(level), [level]);

  // Detect Arrange Mode victory
  useEffect(() => {
    if (playMode === 'arrange' && trace.hitTarget && !levelScored) {
      setLevelScored(true);
      setStreak((prev) => {
        const next = prev + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
      playMazeTone('win');
    }
  }, [playMode, trace.hitTarget, levelScored]);

  const handleToggleMirror = (mirrorId: string) => {
    if (playMode !== 'arrange') return;
    playMazeTone('rotate');
    setLevel((prev) => ({
      ...prev,
      mirrors: prev.mirrors.map((m) =>
        m.id === mirrorId
          ? { ...m, orientation: (m.orientation === '/' ? '\\' : '/') as MirrorSlash }
          : m
      ),
    }));
  };

  const handleResetArrangeMirrors = () => {
    if (playMode !== 'arrange') return;
    playMazeTone('rotate');
    setLevel((prev) => ({
      ...prev,
      mirrors: prev.mirrors.map((m) => ({
        ...m,
        orientation: initialOrientations[m.id] ?? m.orientation,
      })),
    }));
  };

  const handleFireGuessLaser = () => {
    if (playMode !== 'guess' || !selectedPort || isFiring || guessOutcome !== 'idle') return;
    clearAnimTimers();
    setIsFiring(true);
    setRevealedSegments(0);
    playMazeTone('fire');

    const totalSegs = trace.segments.length;
    for (let i = 1; i <= totalSegs; i++) {
      const timer = window.setTimeout(() => {
        setRevealedSegments(i);
        if (i < totalSegs) {
          playMazeTone('rotate');
        }
      }, i * 145);
      animTimersRef.current.push(timer);
    }

    const finalTimer = window.setTimeout(() => {
      setIsFiring(false);
      const isCorrect = trace.hitExitPort === selectedPort;
      setGuessOutcome(isCorrect ? 'correct' : 'wrong');
      setLevelScored(true);
      if (isCorrect) {
        setStreak((prev) => {
          const next = prev + 1;
          setBestStreak((b) => Math.max(b, next));
          return next;
        });
        playMazeTone('win');
      } else {
        setStreak(0);
        playMazeTone('miss');
      }
    }, totalSegs * 145 + 160);
    animTimersRef.current.push(finalTimer);
  };

  // Board geometry in SVG coordinates
  const cellPx = 56;
  const pad = 44; // Space around grid for A/B/C/D perimeter exit badges
  const boardW = level.cols * cellPx;
  const boardH = level.rows * cellPx;
  const svgW = boardW + pad * 2;
  const svgH = boardH + pad * 2;

  const visibleBeamSegments =
    playMode === 'arrange'
      ? trace.segments
      : isFiring || guessOutcome !== 'idle'
        ? trace.segments.slice(0, revealedSegments)
        : [];

  const isArrangeSolved = playMode === 'arrange' && trace.hitTarget;

  return (
    <div className="space-y-4">
      {/* Top Game Control HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900/75 border border-white/10 p-3">
        {/* Play Mode Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => startFreshLevel(difficulty, 'arrange')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                playMode === 'arrange'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Mode Susun Cermin</span>
            </button>
            <button
              type="button"
              onClick={() => startFreshLevel(difficulty, 'guess')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                playMode === 'guess'
                  ? 'bg-[#D97706] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Mode Tebak Arah Keluar</span>
            </button>
          </div>

          {/* 3-Tier Difficulty Toggle */}
          <div className="inline-flex rounded-lg bg-slate-950/90 border border-white/12 p-1 text-[11.5px] font-semibold">
            {(['easy', 'medium', 'hard'] as MazeDifficulty[]).map((diff) => {
              const active = difficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => startFreshLevel(diff, playMode)}
                  className={`px-2.5 py-1.5 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#38BDF8]/25 text-[#E0F2FE] border border-[#38BDF8]/60'
                      : 'text-[#94A3B8] hover:text-white border border-transparent'
                  }`}
                >
                  {MAZE_DIFFICULTY_META[diff].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Streak & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-3 rounded-lg bg-slate-950/85 border border-white/10 px-3 py-1.5 text-xs font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-[#FDE68A] font-bold">
              <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
              Streak: {streak}
            </span>
            <span className="text-white/20">|</span>
            <span className="text-[#94A3B8]">Rekor: {bestStreak}</span>
            <span className="text-white/20">|</span>
            <span className="text-[#7DD3FC]">
              Pantulan:{' '}
              {playMode === 'arrange' || guessOutcome !== 'idle'
                ? trace.bounceCount
                : isFiring
                  ? Math.max(0, revealedSegments - 1)
                  : '?'}
            </span>
          </div>

          {playMode === 'arrange' && (
            <button
              type="button"
              onClick={handleResetArrangeMirrors}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-white/12 text-xs font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => startFreshLevel(difficulty, playMode)}
            className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-[0_4px_14px_rgba(37,99,235,0.4)] whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Acak Level Baru</span>
          </button>
        </div>
      </div>

      {/* Mode Instruction / Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-slate-900/60 border border-white/10 px-3.5 py-2.5 text-xs">
        {playMode === 'arrange' ? (
          isArrangeSolved ? (
            <div className="flex flex-wrap items-center justify-between gap-3 w-full">
              <div className="flex items-center gap-2 text-[#6EE7B7] font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Target Kristal Terkena! ({trace.bounceCount} pantulan cermin · Streak {streak})
                </span>
              </div>
              <button
                type="button"
                onClick={() => startFreshLevel(difficulty, playMode)}
                className="px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Lanjut Level Acak Berikutnya</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[#CBD5E1]">
              <Target className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span>
                Klik / ketuk setiap <strong className="text-white">cermin miring (/ ↔ \)</strong>{' '}
                untuk memutarnya 90° dan arahkan berkas laser tepat mengenai{' '}
                <strong className="text-[#6EE7B7]">Target Kristal</strong>.
              </span>
            </div>
          )
        ) : guessOutcome === 'idle' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2 text-[#CBD5E1]">
              <Lock className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span>
                Cermin terkunci dan berkas laser disembunyikan. Lacak pantulan secara mental, pilih
                pintu keluar <strong className="text-[#FDE68A]">A / B / C / D</strong>, lalu tekan{' '}
                <strong className="text-white">Tembakkan Laser!</strong>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {(['A', 'B', 'C', 'D'] as ExitPortLabel[]).map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  disabled={isFiring}
                  onClick={() => setSelectedPort(lbl)}
                  className={`w-9 h-9 rounded-lg font-mono text-xs font-bold border cursor-pointer transition-colors ${
                    selectedPort === lbl
                      ? 'bg-[#F59E0B] border-[#FDE68A] text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                      : 'bg-slate-950/85 border-white/15 text-[#CBD5E1] hover:border-[#F59E0B]/60 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
              <button
                type="button"
                disabled={!selectedPort || isFiring}
                onClick={handleFireGuessLaser}
                className={`ml-1 px-4 h-9 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  selectedPort && !isFiring
                    ? 'bg-[#EF4444] hover:bg-[#DC2626] text-white cursor-pointer shadow-[0_4px_14px_rgba(239,68,68,0.45)]'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{isFiring ? 'Menembak...' : 'Tembakkan Laser!'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            {guessOutcome === 'correct' ? (
              <div className="flex items-center gap-2 text-[#6EE7B7] font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Tebakan Benar! Laser keluar tepat di Port {trace.hitExitPort} setelah{' '}
                  {trace.bounceCount} pantulan. Streak: {streak}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[#FDA4AF] font-bold">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>
                  Meleset! Kamu memilih Port {selectedPort}, tetapi laser keluar di{' '}
                  <span className="text-[#FDE68A] underline">
                    Port {trace.hitExitPort ?? '?'}
                  </span>{' '}
                  ({trace.bounceCount} pantulan).
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => startFreshLevel(difficulty, playMode)}
              className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Acak Level Baru</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Optical Maze Board Stage */}
      <div className="rounded-2xl bg-[#040914] border border-white/12 p-3 sm:p-4 flex flex-col items-center">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full max-w-[780px] h-auto select-none"
          role="application"
          aria-label="Papan Labirin Laser Optik"
        >
          <defs>
            <filter id="laser-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <radialGradient id="crystal-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#10B981" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="wall-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>

          {/* Outer optical table frame */}
          <rect
            x={pad - 6}
            y={pad - 6}
            width={boardW + 12}
            height={boardH + 12}
            rx="12"
            fill="#071122"
            stroke="#1E293B"
            strokeWidth="2"
          />

          {/* Grid cells */}
          <g transform={`translate(${pad}, ${pad})`}>
            {Array.from({ length: level.rows }).map((_, r) =>
              Array.from({ length: level.cols }).map((__, c) => (
                <rect
                  key={`cell-${r}-${c}`}
                  x={c * cellPx}
                  y={r * cellPx}
                  width={cellPx}
                  height={cellPx}
                  fill={(r + c) % 2 === 0 ? '#081326' : '#0B172C'}
                  stroke="#1E293B"
                  strokeWidth="1"
                />
              ))
            )}

            {/* Obstacle Walls */}
            {level.walls.map((w) => (
              <g key={`wall-${w.row}-${w.col}`}>
                <rect
                  x={w.col * cellPx + 4}
                  y={w.row * cellPx + 4}
                  width={cellPx - 8}
                  height={cellPx - 8}
                  rx="7"
                  fill="url(#wall-grad)"
                  stroke="#475569"
                  strokeWidth="1.5"
                />
                <line
                  x1={w.col * cellPx + 12}
                  y1={w.row * cellPx + 12}
                  x2={w.col * cellPx + cellPx - 12}
                  y2={w.row * cellPx + cellPx - 12}
                  stroke="#64748B"
                  strokeWidth="1.4"
                  strokeOpacity="0.45"
                />
                <line
                  x1={w.col * cellPx + cellPx - 12}
                  y1={w.row * cellPx + 12}
                  x2={w.col * cellPx + 12}
                  y2={w.row * cellPx + cellPx - 12}
                  stroke="#64748B"
                  strokeWidth="1.4"
                  strokeOpacity="0.45"
                />
              </g>
            ))}

            {/* Laser Beam Layers */}
            {visibleBeamSegments.length > 0 && (
              <g>
                {/* Wide glow */}
                {visibleBeamSegments.map((seg, idx) => (
                  <line
                    key={`glow-${idx}`}
                    x1={seg.x1 * cellPx}
                    y1={seg.y1 * cellPx}
                    x2={seg.x2 * cellPx}
                    y2={seg.y2 * cellPx}
                    stroke={isArrangeSolved || guessOutcome === 'correct' ? '#34D399' : '#38BDF8'}
                    strokeWidth="9"
                    strokeOpacity="0.28"
                    strokeLinecap="round"
                    filter="url(#laser-glow)"
                  />
                ))}
                {/* Bright core */}
                {visibleBeamSegments.map((seg, idx) => (
                  <line
                    key={`core-${idx}`}
                    x1={seg.x1 * cellPx}
                    y1={seg.y1 * cellPx}
                    x2={seg.x2 * cellPx}
                    y2={seg.y2 * cellPx}
                    stroke={isArrangeSolved || guessOutcome === 'correct' ? '#A7F3D0' : '#E0F2FE'}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                ))}
                {/* Spark nodes at bounce vertices */}
                {visibleBeamSegments.slice(0, -1).map((seg, idx) => (
                  <circle
                    key={`spark-${idx}`}
                    cx={seg.x2 * cellPx}
                    cy={seg.y2 * cellPx}
                    r="4.2"
                    fill="#F8FAFC"
                    filter="url(#laser-glow)"
                  />
                ))}
              </g>
            )}

            {/* Laser Emitter */}
            <g
              transform={`translate(${(level.emitter.col + 0.5) * cellPx}, ${
                (level.emitter.row + 0.5) * cellPx
              }) rotate(${emitterRotationDeg(level.emitter.dir)})`}
            >
              <rect
                x="-20"
                y="-13"
                width="32"
                height="26"
                rx="6"
                fill="#1E293B"
                stroke="#38BDF8"
                strokeWidth="2"
              />
              <rect x="10" y="-6" width="10" height="12" rx="2" fill="#38BDF8" />
              <circle cx="-4" cy="0" r="5" fill="#EF4444" />
              <circle cx="-4" cy="0" r="2.2" fill="#FCA5A5" />
            </g>

            {/* Target Crystal (Arrange Mode) */}
            {level.target && (
              <g
                transform={`translate(${(level.target.col + 0.5) * cellPx}, ${
                  (level.target.row + 0.5) * cellPx
                })`}
              >
                <circle
                  cx="0"
                  cy="0"
                  r={isArrangeSolved ? 27 : 21}
                  fill="url(#crystal-glow)"
                  opacity={isArrangeSolved ? 1 : 0.65}
                />
                <polygon
                  points="0,-18 14,0 0,18 -14,0"
                  fill={isArrangeSolved ? '#34D399' : '#0EA5E9'}
                  fillOpacity="0.88"
                  stroke="#E0F2FE"
                  strokeWidth="2"
                />
                <polygon points="0,-10 7,0 0,10 -7,0" fill="#F8FAFC" fillOpacity="0.85" />

                {/* Victory radial burst rays */}
                {isArrangeSolved &&
                  Array.from({ length: 12 }).map((_, k) => {
                    const ang = (k / 12) * Math.PI * 2;
                    return (
                      <line
                        key={`burst-${k}`}
                        x1={Math.cos(ang) * 19}
                        y1={Math.sin(ang) * 19}
                        x2={Math.cos(ang) * 28}
                        y2={Math.sin(ang) * 28}
                        stroke="#FDE68A"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    );
                  })}
              </g>
            )}

            {/* Mirrors (Rotatable in Arrange Mode, Visible & Locked in Guess Mode) */}
            {level.mirrors.map((m) => {
              const cx = (m.col + 0.5) * cellPx;
              const cy = (m.row + 0.5) * cellPx;
              const isSlash = m.orientation === '/';
              const angle = isSlash ? -45 : 45;
              const interactive = playMode === 'arrange';

              return (
                <g
                  key={m.id}
                  transform={`translate(${cx}, ${cy})`}
                  onClick={() => handleToggleMirror(m.id)}
                  className={interactive ? 'cursor-pointer group' : 'cursor-default'}
                  role={interactive ? 'button' : undefined}
                  aria-label={
                    interactive
                      ? `Putar cermin baris ${m.row + 1} kolom ${m.col + 1} (orientasi ${m.orientation})`
                      : `Cermin terkunci orientasi ${m.orientation}`
                  }
                >
                  {/* Full-cell generous hit target */}
                  <rect
                    x={-cellPx / 2 + 2}
                    y={-cellPx / 2 + 2}
                    width={cellPx - 4}
                    height={cellPx - 4}
                    rx="8"
                    fill={interactive ? '#38BDF8' : '#F59E0B'}
                    fillOpacity={interactive ? '0.07' : '0.05'}
                    stroke={interactive ? '#38BDF8' : '#F59E0B'}
                    strokeOpacity={interactive ? '0.32' : '0.26'}
                    strokeWidth="1.2"
                  />

                  {/* Mirror glass + reflective bar */}
                  <g
                    style={{
                      transform: `rotate(${angle}deg)`,
                      transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    <rect
                      x="-22"
                      y="-4.5"
                      width="44"
                      height="9"
                      rx="4"
                      fill="#0F172A"
                      stroke="#94A3B8"
                      strokeWidth="1.2"
                    />
                    <line
                      x1="-20"
                      y1="0"
                      x2="20"
                      y2="0"
                      stroke={interactive ? '#7DD3FC' : '#FDE68A'}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </g>

                  {/* Pivot pin */}
                  <circle cx="0" cy="0" r="3" fill="#F8FAFC" />

                  {/* Subtle corner symbol showing mode */}
                  <text
                    x={cellPx / 2 - 9}
                    y={-cellPx / 2 + 12}
                    textAnchor="middle"
                    fill={interactive ? '#7DD3FC' : '#FDE68A'}
                    fontSize="9"
                    fontFamily="ui-monospace, monospace"
                    opacity="0.7"
                  >
                    {interactive ? '↻' : '•'}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Guess Mode Perimeter Exit Ports (A, B, C, D) */}
          {playMode === 'guess' &&
            level.exitPorts.map((port) => {
              const baseX = pad + (port.col + 0.5) * cellPx;
              const baseY = pad + (port.row + 0.5) * cellPx;
              const offset = cellPx * 0.5 + 20;
              const px =
                port.exitEdge === 'W'
                  ? baseX - offset
                  : port.exitEdge === 'E'
                    ? baseX + offset
                    : baseX;
              const py =
                port.exitEdge === 'N'
                  ? baseY - offset
                  : port.exitEdge === 'S'
                    ? baseY + offset
                    : baseY;

              const isPicked = selectedPort === port.label;
              const isTrueHit = guessOutcome !== 'idle' && trace.hitExitPort === port.label;
              const isWrongPick =
                guessOutcome === 'wrong' && isPicked && trace.hitExitPort !== port.label;

              const fill = isTrueHit
                ? '#10B981'
                : isWrongPick
                  ? '#EF4444'
                  : isPicked
                    ? '#F59E0B'
                    : '#0F172A';
              const stroke = isTrueHit
                ? '#A7F3D0'
                : isWrongPick
                  ? '#FCA5A5'
                  : isPicked
                    ? '#FEF08A'
                    : '#475569';
              const textColor = isTrueHit || isPicked || isWrongPick ? '#020617' : '#F8FAFC';

              return (
                <g
                  key={`port-${port.label}`}
                  transform={`translate(${px}, ${py})`}
                  onClick={() => {
                    if (!isFiring && guessOutcome === 'idle') {
                      setSelectedPort(port.label);
                    }
                  }}
                  className={
                    !isFiring && guessOutcome === 'idle' ? 'cursor-pointer' : 'cursor-default'
                  }
                  role="button"
                  aria-label={`Pilih pintu keluar ${port.label}`}
                >
                  <circle cx="0" cy="0" r="16" fill={fill} stroke={stroke} strokeWidth="2.2" />
                  <text
                    x="0"
                    y="4.5"
                    textAnchor="middle"
                    fill={textColor}
                    fontSize="13"
                    fontWeight="800"
                    fontFamily="ui-monospace, monospace"
                  >
                    {port.label}
                  </text>
                </g>
              );
            })}
        </svg>

        {/* Compact Physics Footnote */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-[#94A3B8]">
          <span>
            Hukum Pemantulan: <strong className="font-mono text-[#CBD5E1]">θ_datang = θ_pantul = 45°</strong> (belokan 90°)
          </span>
          <span>
            Cermin <strong className="font-mono text-[#7DD3FC]">/</strong>: Timur ↔ Utara, Barat ↔ Selatan
          </span>
          <span>
            Cermin <strong className="font-mono text-[#FDE68A]">\</strong>: Timur ↔ Selatan, Barat ↔ Utara
          </span>
        </div>
      </div>
    </div>
  );
};
