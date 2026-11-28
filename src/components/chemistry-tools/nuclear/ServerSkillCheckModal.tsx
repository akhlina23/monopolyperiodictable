import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Cpu, ShieldAlert, X } from 'lucide-react';
import {
  SkillCheckArcLayout,
  SkillCheckState,
  applySkillCheckResult,
  createRandomSkillCheckLayout,
  evaluateCircularSkillCheckAngle,
} from './nuclearPhysics';
import { soundManager } from '../../../utils/sound';

interface ServerSkillCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRepaired: () => void;
  onCooldownTriggered: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  spanDeg: number
): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, startDeg + spanDeg);
  const largeArcFlag = spanDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(
    2
  )} ${end.y.toFixed(2)}`;
}

export const ServerSkillCheckModal: React.FC<ServerSkillCheckModalProps> = ({
  isOpen,
  onClose,
  onRepaired,
  onCooldownTriggered,
}) => {
  const [layout, setLayout] = useState<SkillCheckArcLayout>(() => createRandomSkillCheckLayout());
  const [angleDeg, setAngleDeg] = useState<number>(0);
  const [checkState, setCheckState] = useState<SkillCheckState>({
    hits: 0,
    fails: 0,
    maxHits: 3,
    maxFails: 3,
    status: 'active',
  });
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'yellow' | 'green' | 'gray' | 'idle';
  }>({ text: 'Tekan SPASI atau klik saat jarum di zona HIJAU / KUNING', tone: 'idle' });

  const angleRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  // Reset minigame cleanly whenever opened
  useEffect(() => {
    if (!isOpen) return;
    setLayout(createRandomSkillCheckLayout());
    angleRef.current = 0;
    setAngleDeg(0);
    setCheckState({
      hits: 0,
      fails: 0,
      maxHits: 3,
      maxFails: 3,
      status: 'active',
    });
    setFeedback({
      text: 'Kuning = 1× langsung berhasil · Hijau = 3× berhasil · Abu = gagal (maks 3)',
      tone: 'idle',
    });
  }, [isOpen]);

  // Continuous 360° needle rotation at 60 FPS
  useEffect(() => {
    if (!isOpen || checkState.status !== 'active') {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      return undefined;
    }

    lastTimeRef.current = performance.now();
    // Speed increases slightly with hits for crisp tension
    const degPerSec = 175 + checkState.hits * 28;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;
      angleRef.current = (angleRef.current + dt * degPerSec) % 360;
      setAngleDeg(angleRef.current);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [isOpen, checkState.status, checkState.hits]);

  const handleTriggerAttempt = useCallback(() => {
    if (!isOpen || checkState.status !== 'active') return;
    const zone = evaluateCircularSkillCheckAngle(angleRef.current, layout);
    const next = applySkillCheckResult(checkState, zone);
    setCheckState(next);

    if (zone === 'yellow') {
      soundManager.play('quizSuccess');
      setFeedback({ text: 'SWEET SPOT KUNING! Driver server langsung pulih!', tone: 'yellow' });
      window.setTimeout(() => onRepaired(), 450);
    } else if (zone === 'green') {
      soundManager.play('income');
      if (next.status === 'won') {
        setFeedback({ text: '3/3 HIT HIJAU! Driver server berhasil diperbaiki!', tone: 'green' });
        window.setTimeout(() => onRepaired(), 450);
      } else {
        setFeedback({
          text: `TEPAT ZONA HIJAU! (${next.hits}/${next.maxHits} hit — lanjutkan!)`,
          tone: 'green',
        });
        // Rotate target arc for the next hit
        setLayout(createRandomSkillCheckLayout());
      }
    } else {
      soundManager.play('alert');
      if (next.status === 'failed_cooldown') {
        setFeedback({
          text: '3× GAGAL! Akses perbaikan terkunci cooldown 30 detik!',
          tone: 'gray',
        });
        window.setTimeout(() => onCooldownTriggered(), 650);
      } else {
        setFeedback({
          text: `MELESET (ZONA ABU)! Sisa percobaan: ${next.maxFails - next.fails}`,
          tone: 'gray',
        });
      }
    }
  }, [isOpen, checkState, layout, onRepaired, onCooldownTriggered]);

  // Keyboard support: Space to hit, Escape to close
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleTriggerAttempt();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleTriggerAttempt, onClose]);

  if (!isOpen) return null;

  const greenPath = describeArcPath(130, 130, 96, layout.greenStartDeg, layout.greenSpanDeg);
  const yellowPath = describeArcPath(130, 130, 96, layout.yellowStartDeg, layout.yellowSpanDeg);
  const needleTip = polarToCartesian(130, 130, 112, angleDeg);
  const needleInner = polarToCartesian(130, 130, 62, angleDeg);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Fix Server Driver Circular Skill Check"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-[#10131F] border border-red-500/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#1A0F14] border-b border-red-500/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-red-400" />
            <div>
              <h3 className="text-sm font-display font-bold text-[#F4F1EA]">
                Fix Server Driver · 360° Skill-Check
              </h3>
              <p className="text-[10px] text-red-300/80">
                Sinkronkan driver kendali reaktor sebelum meltdown
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup minigame driver"
            className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-[#CBD5E1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col items-center gap-4">
          {/* Status Counters */}
          <div className="w-full grid grid-cols-2 gap-2.5">
            <div className="rounded-lg bg-[#0A0D16] border border-white/10 px-3 py-2 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                HITS
              </span>
              <span className="font-mono text-sm font-extrabold text-[#32C48D] tabular-nums">
                {checkState.hits} / {checkState.maxHits}
              </span>
            </div>
            <div className="rounded-lg bg-[#0A0D16] border border-white/10 px-3 py-2 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                ATTEMPTS LEFT
              </span>
              <span className="font-mono text-sm font-extrabold text-[#F87171] tabular-nums">
                {checkState.maxFails - checkState.fails} / {checkState.maxFails}
              </span>
            </div>
          </div>

          {/* Full 360° Circular Skill-Check Ring */}
          <div className="relative flex items-center justify-center">
            <svg viewBox="0 0 260 260" className="w-60 h-60 select-none">
              {/* Outer dark bezel */}
              <circle cx="130" cy="130" r="118" fill="#070910" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />

              {/* Gray Miss Ring (full 360°) */}
              <circle
                cx="130"
                cy="130"
                r="96"
                fill="none"
                stroke="#334155"
                strokeWidth="22"
              />

              {/* Green Safe Arc (wider — 3 hits needed) */}
              <path
                d={greenPath}
                fill="none"
                stroke="#22C55E"
                strokeWidth="22"
                strokeLinecap="butt"
              />

              {/* Yellow Sweet Spot Arc (narrow — 1 hit instant repair!) */}
              <path
                d={yellowPath}
                fill="none"
                stroke="#FACC15"
                strokeWidth="24"
                strokeLinecap="butt"
              />

              {/* Inner dark hub */}
              <circle cx="130" cy="130" r="66" fill="#0B0E18" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" />

              {/* Rotating Pointer Needle */}
              <line
                x1={needleInner.x}
                y1={needleInner.y}
                x2={needleTip.x}
                y2={needleTip.y}
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <circle cx={needleTip.x} cy={needleTip.y} r="5" fill="#FF8733" stroke="#FFFFFF" strokeWidth="1.5" />

              {/* Center readout */}
              <text x="130" y="124" textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="700">
                DRIVER SYNC
              </text>
              <text
                x="130"
                y="146"
                textAnchor="middle"
                fill="#F4F1EA"
                fontSize="20"
                fontWeight="800"
                fontFamily="monospace"
              >
                {Math.round(angleDeg)}°
              </text>
            </svg>
          </div>

          {/* Zone Legend */}
          <div className="w-full flex items-center justify-center gap-4 text-[10px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#FDE047]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FACC15]" />
              Kuning: 1× Instan
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#86EFAC]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" />
              Hijau: 3× Hit
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#475569]" />
              Abu: Gagal
            </span>
          </div>

          {/* Feedback Banner */}
          <div
            className={`w-full rounded-lg px-3 py-2 text-xs font-semibold text-center border flex items-center justify-center gap-2 ${
              feedback.tone === 'yellow'
                ? 'bg-yellow-500/15 border-yellow-400/50 text-yellow-200'
                : feedback.tone === 'green'
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : feedback.tone === 'gray'
                    ? 'bg-red-500/15 border-red-400/50 text-red-200'
                    : 'bg-[#0A0D16] border-white/10 text-[#CBD5E1]'
            }`}
          >
            {feedback.tone === 'yellow' || feedback.tone === 'green' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : feedback.tone === 'gray' ? (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#FF8733]" />
            )}
            <span>{feedback.text}</span>
          </div>

          {/* Primary Action Button */}
          <button
            type="button"
            disabled={checkState.status !== 'active'}
            onClick={handleTriggerAttempt}
            className="w-full py-2.5 rounded-lg bg-[#FF8733] hover:bg-[#FF9955] disabled:opacity-50 text-[#09090D] font-display font-extrabold text-sm cursor-pointer transition-colors"
          >
            TANGKAP ZONA (Klik atau Tekan SPASI)
          </button>
        </div>
      </div>
    </div>
  );
};
