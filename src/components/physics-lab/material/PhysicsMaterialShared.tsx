import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  RefreshCw,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { fetchWikipediaPortrait } from '../PhysicsTheoryPanel';
import {
  PhysicsChapterId,
  PhysicsMaterialScientist,
} from './physicsMaterialData';
import {
  QuizDifficultyLevel,
  generatePhysicsQuiz,
} from './physicsQuizGenerator';

/* -------------------------------------------------------------------------- */
/* Wikipedia Scientist Portrait Card with Graceful Monogram Fallback          */
/* -------------------------------------------------------------------------- */

export const PhysicsScientistCard: React.FC<{
  scientist: PhysicsMaterialScientist;
}> = ({ scientist }) => {
  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let active = true;
    setImgError(false);
    fetchWikipediaPortrait(scientist.wikipediaSlug).then((url) => {
      if (active) setPortraitUrl(url);
    });
    return () => {
      active = false;
    };
  }, [scientist.wikipediaSlug]);

  const showImg = Boolean(portraitUrl) && !imgError;

  return (
    <article className="rounded-xl bg-slate-900/65 border border-white/10 p-4 flex flex-col sm:flex-row gap-3.5 items-start">
      <div
        className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl overflow-hidden shrink-0 border flex items-center justify-center bg-slate-950/80"
        style={{ borderColor: `${scientist.accentHex}55` }}
      >
        {showImg ? (
          <img
            src={portraitUrl!}
            alt={`Potret ${scientist.name}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <svg
            viewBox="0 0 64 64"
            className="w-full h-full"
            aria-label={`Monogram ${scientist.name}`}
          >
            <defs>
              <linearGradient
                id={`grad-${scientist.initials}-${scientist.wikipediaSlug}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor={scientist.accentHex} stopOpacity="0.28" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            <rect
              width="64"
              height="64"
              fill={`url(#grad-${scientist.initials}-${scientist.wikipediaSlug})`}
            />
            <text
              x="32"
              y="38"
              textAnchor="middle"
              fill="#F4F1EA"
              fontSize="20"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {scientist.initials}
            </text>
          </svg>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h4 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
            {scientist.name}
          </h4>
          <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
            {scientist.years}
          </span>
        </div>
        <div
          className="text-xs font-semibold"
          style={{ color: scientist.accentHex }}
        >
          {scientist.title}
        </div>
        <p className="text-xs text-[#CBD5E1] leading-relaxed">
          {scientist.contribution}
        </p>
      </div>
    </article>
  );
};

/* -------------------------------------------------------------------------- */
/* Freshly Generated 3-Level × 10-Question Auto-Graded Mini-Quiz              */
/* -------------------------------------------------------------------------- */

const LEVEL_META: Array<{
  level: QuizDifficultyLevel;
  label: string;
  sublabel: string;
  activeClass: string;
}> = [
  {
    level: 1,
    label: 'Level 1 · Dasar',
    sublabel: '10 Soal Konsep & Konversi',
    activeClass: 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200',
  },
  {
    level: 2,
    label: 'Level 2 · Menengah / Ujian',
    sublabel: '10 Soal Aplikasi & Hitungan',
    activeClass: 'bg-sky-500/20 border-sky-400/70 text-sky-200',
  },
  {
    level: 3,
    label: 'Level 3 · HOTS / Olimpiade',
    sublabel: '10 Soal Analisis Mendalam',
    activeClass: 'bg-amber-500/20 border-amber-400/70 text-amber-200',
  },
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export interface PhysicsMiniQuizProps {
  chapter: PhysicsChapterId;
  chapterTitle: string;
}

export const PhysicsMiniQuiz: React.FC<PhysicsMiniQuizProps> = ({
  chapter,
  chapterTitle,
}) => {
  const [level, setLevel] = useState<QuizDifficultyLevel>(1);
  const [seedNonce, setSeedNonce] = useState<number>(1);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const questions = useMemo(
    () => generatePhysicsQuiz(chapter, level, seedNonce),
    [chapter, level, seedNonce]
  );

  const handleSelectLevel = (nextLevel: QuizDifficultyLevel) => {
    setLevel(nextLevel);
    setAnswers({});
  };

  const handleRegenerate = () => {
    setSeedNonce((n) => n + 1);
    setAnswers({});
  };

  const handleResetAnswers = () => {
    setAnswers({});
  };

  const handlePickOption = (questionId: string, optionIdx: number) => {
    setAnswers((prev) => {
      if (prev[questionId] !== undefined) return prev;
      return { ...prev, [questionId]: optionIdx };
    });
  };

  const answeredCount = questions.reduce(
    (acc, q) => acc + (answers[q.id] !== undefined ? 1 : 0),
    0
  );
  const correctCount = questions.reduce(
    (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
    0
  );
  const progressPct = Math.round((answeredCount / Math.max(1, questions.length)) * 100);
  const scorePct = Math.round((correctCount / Math.max(1, questions.length)) * 100);

  return (
    <section className="rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-5">
      {/* Quiz Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/10">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-sky-300">
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span>Latihan Interaktif Auto-Graded</span>
            <span aria-hidden="true">·</span>
            <span>3 Level × 10 Soal Dinamis</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4F1EA]">
            Mini-Quiz: {chapterTitle}
          </h3>
          <p className="text-xs text-[#94A3B8]">
            Soal dibuat secara prosedural dengan angka acak setiap kali kamu menekan{' '}
            <span className="text-[#CBD5E1] font-semibold">Buat 10 Soal Baru</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetAnswers}
            disabled={answeredCount === 0}
            className="px-3 py-2 rounded-xl text-xs font-semibold border border-white/12 bg-slate-900/70 text-[#CBD5E1] hover:text-white hover:border-white/25 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ulangi Set Ini</span>
          </button>
          <button
            type="button"
            onClick={handleRegenerate}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-500/20 border border-sky-400/60 text-sky-200 hover:bg-sky-500/30 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Buat 10 Soal Baru</span>
          </button>
        </div>
      </div>

      {/* 3-Level Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {LEVEL_META.map((item) => {
          const isActive = level === item.level;
          return (
            <button
              key={item.level}
              type="button"
              onClick={() => handleSelectLevel(item.level)}
              className={`text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                isActive
                  ? item.activeClass
                  : 'bg-slate-900/55 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:bg-slate-900/80'
              }`}
            >
              <div className="text-xs sm:text-sm font-bold">{item.label}</div>
              <div className="text-[11px] opacity-80 mt-0.5">{item.sublabel}</div>
            </button>
          );
        })}
      </div>

      {/* Live Score & Progress Summary */}
      <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
          <div className="flex items-center gap-2 text-[#CBD5E1]">
            <span>Set #{seedNonce}</span>
            <span aria-hidden="true">·</span>
            <span>
              Terjawab <strong className="text-[#F4F1EA]">{answeredCount}/10</strong>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-emerald-300 font-semibold">
              Benar: {correctCount}/10
            </span>
            <span className="text-sky-300 font-bold">Skor: {scorePct}</span>
          </div>
        </div>
        <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {answeredCount === questions.length && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-[#CBD5E1] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              {scorePct >= 80
                ? 'Luar biasa! Penguasaan konsep pada level ini sangat kuat.'
                : scorePct >= 60
                ? 'Bagus! Pelajari kembali pembahasan soal yang kurang tepat lalu coba set baru.'
                : 'Terus berlatih! Baca pembahasan tiap langkah dan ulangi dengan 10 soal baru.'}
            </span>
            <button
              type="button"
              onClick={handleRegenerate}
              className="text-sky-300 hover:text-sky-200 font-semibold underline underline-offset-2 cursor-pointer"
            >
              Latihan 10 Soal Berikutnya →
            </button>
          </div>
        )}
      </div>

      {/* 10 Numbered Question Cards */}
      <div className="space-y-3.5">
        {questions.map((q, qIdx) => {
          const picked = answers[q.id];
          const hasAnswered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <div
              key={q.id}
              className="rounded-xl bg-slate-900/55 border border-white/10 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-sky-300 font-bold tabular-nums">
                    Soal {String(qIdx + 1).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-[#94A3B8]">{q.topic}</span>
                </div>

                {hasAnswered && (
                  <div
                    className={`flex items-center gap-1.5 text-xs font-semibold ${
                      isCorrect ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Benar</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>Kurang Tepat</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <p className="text-sm text-[#F4F1EA] leading-relaxed font-medium">
                {q.prompt}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, oIdx) => {
                  const isPicked = picked === oIdx;
                  const isRightOpt = oIdx === q.correctIndex;

                  let btnClass =
                    'bg-slate-950/65 border-white/10 text-[#CBD5E1] hover:border-sky-400/50 hover:bg-slate-900/80';
                  if (hasAnswered) {
                    if (isRightOpt) {
                      btnClass =
                        'bg-emerald-500/18 border-emerald-400/70 text-emerald-100';
                    } else if (isPicked && !isRightOpt) {
                      btnClass = 'bg-rose-500/18 border-rose-400/70 text-rose-100';
                    } else {
                      btnClass =
                        'bg-slate-950/40 border-white/6 text-[#94A3B8] opacity-70';
                    }
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() => handlePickOption(q.id, oIdx)}
                      className={`text-left px-3 py-2.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 transition-all ${
                        hasAnswered ? 'cursor-default' : 'cursor-pointer'
                      } ${btnClass}`}
                    >
                      <span className="font-mono font-bold text-xs mt-0.5 shrink-0 opacity-85">
                        {OPTION_LETTERS[oIdx]}.
                      </span>
                      <span className="flex-1 leading-snug font-mono">{opt}</span>
                      {hasAnswered && isRightOpt && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                      )}
                      {hasAnswered && isPicked && !isRightOpt && (
                        <XCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {hasAnswered && (
                <div className="rounded-lg bg-slate-950/80 border border-white/10 px-3.5 py-2.5 text-xs text-[#CBD5E1] leading-relaxed">
                  <span className="font-semibold text-sky-300">Pembahasan: </span>
                  <span className="font-mono">{q.explanation}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
