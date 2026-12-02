import React, { useEffect, useState } from 'react';
import { BookOpen, Compass, Ruler, Scale } from 'lucide-react';
import { PhysicsChapterId } from './physicsMaterialData';
import { Chapter1Besaran } from './Chapter1Besaran';
import { Chapter2Pengukuran } from './Chapter2Pengukuran';
import { Chapter3Vektor } from './Chapter3Vektor';

interface PhysicsChapterMeta {
  id: PhysicsChapterId;
  code: string;
  title: string;
  subtitle: string;
  accentHex: string;
  activeClass: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

const PHYSICS_CHAPTERS: PhysicsChapterMeta[] = [
  {
    id: 'besaran',
    code: 'BAB 01',
    title: 'Besaran, Satuan, Dimensi & Konversi',
    subtitle: '7 Pokok · 14 Turunan · Kalkulator Konversi · Quiz',
    accentHex: '#38BDF8',
    activeClass:
      'bg-[#0284C7]/24 border-[#38BDF8]/75 shadow-[0_8px_24px_rgba(56,189,248,0.22)]',
    icon: Scale,
  },
  {
    id: 'pengukuran',
    code: 'BAB 02',
    title: 'Angka Penting, Notasi Ilmiah & Alat Ukur',
    subtitle: 'Cek AP · Jangka Sorong & Mikrometer SVG · Quiz',
    accentHex: '#F59E0B',
    activeClass:
      'bg-[#B45309]/24 border-[#F59E0B]/75 shadow-[0_8px_24px_rgba(245,158,11,0.22)]',
    icon: Ruler,
  },
  {
    id: 'vektor',
    code: 'BAB 03',
    title: 'Vektor & Trigonometri Sudut Istimewa',
    subtitle: 'Grafik 2D · 3-Vektor Analitis · Kalkulator Trig · Quiz',
    accentHex: '#34D399',
    activeClass:
      'bg-[#059669]/24 border-[#34D399]/75 shadow-[0_8px_24px_rgba(52,211,153,0.22)]',
    icon: Compass,
  },
];

export interface PhysicsMaterialModuleProps {
  initialChapter?: PhysicsChapterId;
  chapterNonce?: number;
}

export const PhysicsMaterialModule: React.FC<PhysicsMaterialModuleProps> = ({
  initialChapter = 'besaran',
  chapterNonce = 0,
}) => {
  const [activeChapter, setActiveChapter] = useState<PhysicsChapterId>(initialChapter);

  useEffect(() => {
    if (chapterNonce > 0) {
      setActiveChapter(initialChapter);
    }
  }, [initialChapter, chapterNonce]);

  return (
    <div className="space-y-5">
      {/* Chapter Switcher Deck (Matching Chemistry Lab Materi Polish) */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-sky-300">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Materi Fisika Interaktif</span>
              <span aria-hidden="true">·</span>
              <span>3 Bab Fundamental · Simulator &amp; Mini-Quiz 3 Level</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4F1EA]">
              Ensiklopedia &amp; Laboratorium Konsep Fisika Dasar
            </h2>
          </div>

          <div className="text-xs font-mono text-[#94A3B8] tabular-nums">
            90+ Pola Soal Dinamis · 0°–360° Vektor &amp; Alat Ukur SVG
          </div>
        </div>

        {/* 3-Chapter Horizontal Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PHYSICS_CHAPTERS.map((chap) => {
            const Icon = chap.icon;
            const isSelected = activeChapter === chap.id;
            return (
              <button
                key={chap.id}
                type="button"
                onClick={() => setActiveChapter(chap.id)}
                className={`text-left p-3.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? chap.activeClass
                    : 'bg-slate-900/55 border-white/10 hover:border-white/25 hover:bg-slate-900/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-mono font-bold tracking-wider"
                    style={{ color: chap.accentHex }}
                  >
                    {chap.code}
                  </span>
                  <Icon className="w-4 h-4 shrink-0" style={{ color: chap.accentHex }} />
                </div>
                <div className="mt-1.5 font-display text-sm font-bold text-[#F4F1EA] leading-snug">
                  {chap.title}
                </div>
                <div className="mt-1 text-[11px] text-[#94A3B8]">{chap.subtitle}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Chapter Content */}
      {activeChapter === 'besaran' && <Chapter1Besaran />}
      {activeChapter === 'pengukuran' && <Chapter2Pengukuran />}
      {activeChapter === 'vektor' && <Chapter3Vektor />}
    </div>
  );
};
