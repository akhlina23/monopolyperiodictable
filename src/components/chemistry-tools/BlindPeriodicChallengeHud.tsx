import React, { useEffect, useRef } from 'react';
import { ChemicalElement } from '../../types/game';
import { GROUP_TRADITIONAL_LABELS } from '../../data/categories';
import { BlindChallengeScope } from './chemistryToolsData';
import {
  Brain,
  CheckCircle2,
  Eye,
  Flame,
  Lightbulb,
  RotateCcw,
  Send,
  SkipForward,
  Trophy,
  X,
} from 'lucide-react';

export interface BlindChallengeFeedback {
  type: 'correct' | 'wrong' | 'revealed';
  message: string;
}

interface BlindPeriodicChallengeHudProps {
  scope: BlindChallengeScope;
  onScopeChange: (scope: BlindChallengeScope) => void;
  targetElement: ChemicalElement | null;
  totalInScope: number;
  unlockedCount: number;
  score: number;
  streak: number;
  accuracyPercent: number;
  attempts: number;
  hintUsed: boolean;
  guessInput: string;
  onGuessInputChange: (val: string) => void;
  onSubmitGuess: () => void;
  onUseHint: () => void;
  onRevealAnswer: () => void;
  onSkipNext: () => void;
  onResetChallenge: () => void;
  onExitChallenge: () => void;
  feedback: BlindChallengeFeedback | null;
}

function formatGroupPeriodClue(el: ChemicalElement): string {
  if (el.isLanthanide) return `Deret Lantanida · Periode ${el.period}`;
  if (el.isActinide) return `Deret Aktinida · Periode ${el.period}`;
  const groupNum = el.groupNumber;
  const trad = groupNum ? GROUP_TRADITIONAL_LABELS[groupNum] : null;
  if (groupNum && trad) {
    return `Golongan ${groupNum} (${trad}) · Periode ${el.period}`;
  }
  return `Periode ${el.period}`;
}

export const BlindPeriodicChallengeHud: React.FC<BlindPeriodicChallengeHudProps> = ({
  scope,
  onScopeChange,
  targetElement,
  totalInScope,
  unlockedCount,
  score,
  streak,
  accuracyPercent,
  attempts,
  hintUsed,
  guessInput,
  onGuessInputChange,
  onSubmitGuess,
  onUseHint,
  onRevealAnswer,
  onSkipNext,
  onResetChallenge,
  onExitChallenge,
  feedback,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Focus input cleanly whenever target element switches
  useEffect(() => {
    if (targetElement) {
      inputRef.current?.focus();
    }
  }, [targetElement?.atomicNumber]);

  const isCompleted = !targetElement || unlockedCount >= totalInScope;

  const hintText = targetElement
    ? `Huruf awal simbol: "${targetElement.symbol[0]}" · Huruf awal nama: "${targetElement.nameId[0]}"`
    : '';

  return (
    <div className="bg-[#10121B]/95 border border-[#F59E0B]/35 rounded-xl p-3 space-y-2.5 shadow-lg">
      {/* Row 1: Title + Scope Selector + Live Scoreboard + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <Brain className="w-4 h-4 text-[#FBBF24] shrink-0" />
            <span className="text-xs font-bold text-[#F4F1EA]">
              Mode Tantangan Hafalan SPU
            </span>
          </div>

          {/* Scope Selector */}
          <div
            className="flex items-center bg-[#070910] p-0.5 rounded-lg border border-white/10 text-[11px] font-semibold"
            role="group"
            aria-label="Filter cakupan Tantangan SPU"
          >
            {(
              [
                { id: 'all', label: 'Semua 118 Unsur' },
                { id: 'main_group', label: 'Golongan Utama (IA–VIIIA)' },
                { id: 'period_1_4', label: 'Periode 1–4' },
              ] as { id: BlindChallengeScope; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onScopeChange(opt.id)}
                aria-pressed={scope === opt.id}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  scope === opt.id
                    ? 'bg-[#F59E0B] text-[#09090D] font-bold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Tabular Metrics + Reset / Exit */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-3 bg-[#070910] border border-white/10 rounded-lg px-3 py-1 font-mono tabular-nums">
            <span className="text-[#94A3B8]">
              Skor: <strong className="text-[#FBBF24]">{score}</strong>
            </span>
            <span className="text-[#94A3B8] flex items-center gap-1">
              <Flame className="w-3 h-3 text-[#FF8733]" />
              Streak: <strong className="text-[#FF8733]">{streak}</strong>
            </span>
            <span className="text-[#94A3B8]">
              Akurasi:{' '}
              <strong className="text-[#10B981]">
                {attempts > 0 ? `${accuracyPercent}%` : '—'}
              </strong>
            </span>
            <span className="text-[#94A3B8]">
              Terbuka:{' '}
              <strong className="text-[#38BDF8]">
                {unlockedCount}/{totalInScope}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={onResetChallenge}
            className="px-2.5 py-1.5 rounded-lg bg-[#1A1D2B] hover:bg-[#252A3D] border border-white/10 text-[11px] font-semibold text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
            title="Mulai ulang tantangan dari awal"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onExitChallenge}
            className="px-2.5 py-1.5 rounded-lg bg-[#23161B] hover:bg-[#321B22] border border-[#F43F5E]/35 text-[11px] font-semibold text-[#FDA4AF] hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {/* Row 2: Active Target Clues + Fast Guess Input OR Completion Banner */}
      {isCompleted ? (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D1E18] border border-[#10B981]/40 rounded-lg px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#FBBF24] shrink-0" />
            <div>
              <div className="text-sm font-bold text-[#F4F1EA]">
                Seluruh {totalInScope} Unsur pada Cakupan Ini Telah Terbuka!
              </div>
              <div className="text-xs font-mono text-[#A7F3D0] tabular-nums">
                Skor Akhir: {score} · Akurasi: {attempts > 0 ? `${accuracyPercent}%` : '100%'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onResetChallenge}
            className="px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#05100B] text-xs font-bold cursor-pointer transition-colors"
          >
            Main Lagi
          </button>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Chemistry Clues for Active Locked Tile */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="px-2.5 py-1.5 rounded-lg bg-[#1C160A] border border-[#F59E0B]/45 font-mono tabular-nums">
              <span className="text-[#94A3B8]">Nomor Atom: </span>
              <strong className="text-[#FBBF24] text-sm">Z = {targetElement.atomicNumber}</strong>
            </div>

            <div className="px-2.5 py-1.5 rounded-lg bg-[#090B12] border border-white/10 font-medium text-[#E2E8F0]">
              {formatGroupPeriodClue(targetElement)}
            </div>

            <div className="px-2.5 py-1.5 rounded-lg bg-[#090B12] border border-white/10 font-mono text-[#38BDF8] tabular-nums">
              <span className="text-[#94A3B8]">Konfigurasi: </span>
              {targetElement.electronConfig}
            </div>

            {hintUsed && (
              <div className="px-2.5 py-1.5 rounded-lg bg-[#17122B] border border-[#A78BFA]/45 text-[11px] font-mono text-[#DDD6FE]">
                {hintText}
              </div>
            )}
          </div>

          {/* Fast Guess Input + Hint & Reveal Buttons */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitGuess();
            }}
            className="flex flex-wrap items-center gap-1.5 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              aria-label="Tebak simbol atau nama unsur"
              value={guessInput}
              onChange={(e) => onGuessInputChange(e.target.value)}
              placeholder="Ketik simbol / nama ID / EN..."
              autoComplete="off"
              className="w-52 sm:w-60 px-3 py-1.5 rounded-lg bg-[#070910] border border-white/20 focus:border-[#FBBF24] text-xs font-medium text-[#F4F1EA] placeholder:text-[#64748B] focus:outline-none"
            />

            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#286BFF] hover:bg-[#1E56D9] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Jawab</span>
            </button>

            <button
              type="button"
              onClick={onUseHint}
              disabled={hintUsed}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                hintUsed
                  ? 'bg-[#121420] border-white/10 text-[#64748B] cursor-not-allowed'
                  : 'bg-[#1A152C] hover:bg-[#251E40] border-[#A78BFA]/40 text-[#DDD6FE] cursor-pointer'
              }`}
              title="Tampilkan huruf pertama (poin ronde ini dipotong 50%)"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>Hint (-50%)</span>
            </button>

            <button
              type="button"
              onClick={onRevealAnswer}
              className="px-2.5 py-1.5 rounded-lg bg-[#221610] hover:bg-[#311F16] border border-[#FF8733]/40 text-xs font-semibold text-[#FDBA74] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
              title="Buka jawaban unsur ini (mereset streak ke 0)"
            >
              <Eye className="w-3.5 h-3.5 text-[#FF8733]" />
              <span>Buka Jawaban</span>
            </button>

            <button
              type="button"
              onClick={onSkipNext}
              className="p-1.5 rounded-lg bg-[#161926] hover:bg-[#23283C] border border-white/10 text-[#94A3B8] hover:text-white cursor-pointer transition-colors"
              title="Acak kotak terkunci lain (atau klik kotak terkunci langsung di tabel)"
              aria-label="Acak target unsur lain"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Subtle Feedback / Instruction Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-white/5">
        {feedback ? (
          <div
            className={`flex items-center gap-1.5 font-semibold ${
              feedback.type === 'correct'
                ? 'text-[#34D399]'
                : feedback.type === 'wrong'
                ? 'text-[#FB7185]'
                : 'text-[#FDBA74]'
            }`}
          >
            {feedback.type === 'correct' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
        ) : (
          <span className="text-[#94A3B8]">
            Klik kotak terkunci mana saja di Tabel Periodik untuk memilih target, lalu ketik simbol
            atau nama unsurnya dan tekan <strong className="text-[#F4F1EA]">Enter</strong>.
          </span>
        )}
        <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
          Benar: +100 (+20×streak) · Hint: 50% poin · Buka Jawaban: reset streak
        </span>
      </div>
    </div>
  );
};
