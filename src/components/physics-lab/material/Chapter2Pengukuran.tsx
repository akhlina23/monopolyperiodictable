import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Gauge,
  History,
  Ruler,
} from 'lucide-react';
import {
  CHAPTER_2_SCIENTISTS,
  analyzeSignificantFigures,
} from './physicsMaterialData';
import { PhysicsMiniQuiz, PhysicsScientistCard } from './PhysicsMaterialShared';
import { RealisticInstrumentsSimulator } from './RealisticInstrumentsSimulator';

const AP_QUICK_TESTS = [
  { label: '245', val: '245', underline: null },
  { label: '1302', val: '1302', underline: null },
  { label: '2,050', val: '2,050', underline: null },
  { label: '0,006030', val: '0,006030', underline: null },
  { label: '180', val: '180', underline: null },
  { label: '1500̲000 (4 AP)', val: '1500000', underline: 3 },
];

/* -------------------------------------------------------------------------- */
/* Chapter 2 Main Component                                                   */
/* -------------------------------------------------------------------------- */

export const Chapter2Pengukuran: React.FC = () => {
  // Interactive Significant Figures Checker state
  const [apInput, setApInput] = useState<string>('0,006030');
  const [underlinedIdx, setUnderlinedIdx] = useState<number | null>(null);

  const apAnalysis = useMemo(
    () => analyzeSignificantFigures(apInput, underlinedIdx),
    [apInput, underlinedIdx]
  );

  return (
    <div className="space-y-6">
      {/* 1. Sejarah & Tokoh Ilmuwan Alat Ukur */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-sky-300">
          <History className="w-4 h-4 shrink-0" />
          <span>Sejarah &amp; Tokoh Presisi Pengukuran</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {CHAPTER_2_SCIENTISTS.map((sci) => (
            <PhysicsScientistCard key={sci.name} scientist={sci} />
          ))}
        </div>
      </section>

      {/* 2. A, B, C — Aturan Angka Penting, Operasi Hitung & Notasi Ilmiah */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-5">
        <div>
          <div className="text-xs font-mono text-sky-300">
            Bagian A, B &amp; C · Aturan Pengolahan Data Eksperimen
          </div>
          <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
            Angka Penting (AP), Operasi Hitung &amp; Notasi Ilmiah
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 5 Rules of Significant Figures */}
          <div className="rounded-xl bg-slate-900/60 border border-white/10 p-4 space-y-3">
            <h4 className="font-display text-sm font-bold text-sky-300">
              A. 5 Aturan Menentukan Angka Penting (AP)
            </h4>
            <ol className="space-y-2.5 text-xs text-[#CBD5E1] leading-relaxed">
              <li className="rounded-lg bg-slate-950/65 border border-white/8 p-2.5">
                <strong className="text-[#F4F1EA]">1. Semua angka bukan nol adalah AP.</strong>{' '}
                Contoh: <span className="font-mono text-emerald-300 font-bold">245</span> → 3 AP.
              </li>
              <li className="rounded-lg bg-slate-950/65 border border-white/8 p-2.5">
                <strong className="text-[#F4F1EA]">2. Nol di antara angka bukan nol adalah AP.</strong>{' '}
                Contoh: <span className="font-mono text-emerald-300 font-bold">1302</span> → 4 AP.
              </li>
              <li className="rounded-lg bg-slate-950/65 border border-white/8 p-2.5">
                <strong className="text-[#F4F1EA]">
                  3. Nol di kanan angka bukan nol setelah koma desimal adalah AP.
                </strong>{' '}
                Contoh: <span className="font-mono text-emerald-300 font-bold">2,050</span> → 4 AP.
              </li>
              <li className="rounded-lg bg-slate-950/65 border border-white/8 p-2.5">
                <strong className="text-[#F4F1EA]">
                  4. Nol di sebelah kiri angka bukan nol BUKAN AP.
                </strong>{' '}
                Contoh: <span className="font-mono text-[#94A3B8]">0,00</span>
                <span className="font-mono text-emerald-300 font-bold">6030</span> → 4 AP.
              </li>
              <li className="rounded-lg bg-slate-950/65 border border-white/8 p-2.5">
                <strong className="text-[#F4F1EA]">
                  5. Nol di belakang bilangan bulat tanpa koma BUKAN AP, kecuali diberi garis bawah.
                </strong>{' '}
                Contoh: <span className="font-mono text-emerald-300 font-bold">18</span>
                <span className="font-mono text-[#94A3B8]">0</span> → 2 AP;{' '}
                <span className="font-mono text-emerald-300 font-bold">150</span>
                <span className="font-mono text-amber-300 font-bold underline decoration-2">0</span>
                <span className="font-mono text-[#94A3B8]">000</span> → 4 AP.
              </li>
            </ol>
          </div>

          {/* 4 Arithmetic Rules + Scientific Notation */}
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-900/60 border border-white/10 p-4 space-y-2.5">
              <h4 className="font-display text-sm font-bold text-amber-300">
                B. 4 Aturan Operasi Hitung Angka Penting
              </h4>
              <ul className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed">
                <li>
                  <strong className="text-[#F4F1EA]">Penjumlahan &amp; Pengurangan:</strong> Hasil
                  mengikuti jumlah <em>angka di belakang koma (desimal) paling sedikit</em> (misal{' '}
                  <span className="font-mono">12,34 + 1,2 = 13,5</span>).
                </li>
                <li>
                  <strong className="text-[#F4F1EA]">Perkalian &amp; Pembagian:</strong> Hasil
                  mengikuti <em>jumlah total AP paling sedikit</em> (misal{' '}
                  <span className="font-mono">1,25 × 2,5 = 3,1</span> → 2 AP).
                </li>
                <li>
                  <strong className="text-[#F4F1EA]">Pangkat &amp; Penarikan Akar:</strong> Hasil
                  mengikuti <em>jumlah AP bilangan asalnya</em> (misal{' '}
                  <span className="font-mono">√2,25 = 1,50</span> → 3 AP).
                </li>
                <li>
                  <strong className="text-[#F4F1EA]">Perkalian Bilangan Eksak (cacah):</strong>{' '}
                  Bilangan eksak (misal 8 kelereng) tak membatasi AP; hasil mengikuti AP hasil ukur.
                </li>
              </ul>
            </div>

            <div className="rounded-xl bg-slate-900/60 border border-white/10 p-4 space-y-2">
              <h4 className="font-display text-sm font-bold text-emerald-300">
                C. Notasi Ilmiah (Bentuk Baku)
              </h4>
              <div className="font-mono text-sm sm:text-base font-bold text-[#F4F1EA] bg-slate-950/75 border border-white/8 rounded-lg px-3.5 py-2 inline-block">
                a × 10ⁿ &nbsp; dengan &nbsp; 1 ≤ a &lt; 10
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Seluruh digit pada mantisa <span className="font-mono text-emerald-300">a</span>{' '}
                adalah Angka Penting, sedangkan <span className="font-mono">10ⁿ</span> menunjukkan
                orde besaran (bukan AP). Contoh:{' '}
                <span className="font-mono text-sky-300">0,006030 = 6,030 × 10⁻³</span> (4 AP).
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Significant Figures & Scientific Notation Checker */}
        <div className="rounded-xl bg-slate-900/70 border border-sky-400/25 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F1EA]">
              <Calculator className="w-4 h-4 text-sky-300 shrink-0" />
              <span>Widget Interaktif: Cek Angka Penting &amp; Notasi Ilmiah</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AP_QUICK_TESTS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setApInput(preset.val);
                    setUnderlinedIdx(preset.underline);
                  }}
                  className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-slate-950/80 border border-white/10 text-[#CBD5E1] hover:border-sky-400/60 hover:text-sky-200 cursor-pointer transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-5 space-y-2">
              <label className="block space-y-1.5">
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  Ketik bilangan (boleh pakai koma atau titik):
                </span>
                <input
                  type="text"
                  value={apInput}
                  onChange={(e) => {
                    setApInput(e.target.value);
                    setUnderlinedIdx(null);
                  }}
                  placeholder="Contoh: 0,006030 atau 1500000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 font-mono text-base text-[#F4F1EA] focus:outline-none focus:border-sky-400/70"
                />
              </label>

              {/* Digit-by-digit visual highlight ribbon */}
              {apAnalysis.valid && (
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3 space-y-2">
                  <div className="text-[11px] font-mono text-[#94A3B8]">
                    Sorotan Per Digit (Hijau = AP · Abu = Bukan AP):
                  </div>
                  <div className="flex flex-wrap items-center gap-1 font-mono text-lg">
                    {apAnalysis.tokens.map((tok, idx) => {
                      const isTrailingZeroClickable =
                        tok.isDigit &&
                        apAnalysis.trailingZeroDigitIndices.includes(tok.digitIndex);

                      if (isTrailingZeroClickable) {
                        return (
                          <button
                            key={idx}
                            type="button"
                            title="Klik untuk memberi / melepas garis bawah pada nol ini"
                            onClick={() =>
                              setUnderlinedIdx((prev) =>
                                prev === tok.digitIndex ? null : tok.digitIndex
                              )
                            }
                            className={`px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                              tok.isUnderlined
                                ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold underline decoration-2'
                                : tok.isSignificant
                                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 font-bold'
                                : 'bg-slate-900 border-white/10 text-slate-400 hover:border-amber-400/60'
                            }`}
                          >
                            {tok.char}
                          </button>
                        );
                      }

                      return (
                        <span
                          key={idx}
                          className={`px-1.5 py-0.5 rounded-md ${
                            !tok.isDigit
                              ? 'text-sky-300 font-bold'
                              : tok.isSignificant
                              ? 'bg-emerald-500/20 text-emerald-200 font-bold border border-emerald-400/40'
                              : 'bg-slate-900/70 text-slate-500 border border-white/6'
                          }`}
                        >
                          {tok.char}
                        </span>
                      );
                    })}
                  </div>
                  {apAnalysis.hasTrailingIntegerZeros && (
                    <div className="text-[11px] text-amber-300">
                      Tip: Klik salah satu angka <strong>0</strong> di belakang bilangan bulat di
                      atas untuk menguji aturan garis bawah (misal 1500̲000).
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="md:col-span-7 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-950/85 border border-emerald-400/30 p-3.5">
                  <div className="text-[11px] font-mono text-[#94A3B8]">
                    Total Angka Penting
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                    {apAnalysis.valid ? `${apAnalysis.apCount} AP` : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-sky-400/30 p-3.5">
                  <div className="text-[11px] font-mono text-[#94A3B8]">
                    Notasi Ilmiah (a × 10ⁿ)
                  </div>
                  <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-sky-300 tabular-nums break-all">
                    {apAnalysis.scientificNotationText}
                  </div>
                </div>
              </div>

              {apAnalysis.valid && apAnalysis.appliedRules.length > 0 && (
                <div className="rounded-xl bg-slate-950/65 border border-white/8 p-3 space-y-1">
                  <div className="text-[11px] font-mono font-semibold text-sky-300">
                    Aturan yang Berlaku:
                  </div>
                  {apAnalysis.appliedRules.map((r, i) => (
                    <div key={i} className="text-xs text-[#CBD5E1]">
                      • {r}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. D. Alat Ukur & Ketelitian (Complete Uncropped Theory + Realistic Simulator) */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-5">
        <div>
          <div className="text-xs font-mono text-sky-300">
            Bagian D · Metrologi &amp; Ketidakpastian Pengukuran Tunggal
          </div>
          <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
            D. Alat Ukur &amp; Ketelitian
          </h3>
        </div>

        {/* Exact Intro Formula Card */}
        <div className="rounded-xl bg-slate-900/65 border border-sky-400/25 p-4 space-y-2.5">
          <p className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
            Hasil pengukuran tunggal selalu dituliskan dalam format{' '}
            <span className="font-mono font-bold text-sky-300 px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/10">
              x ± Δx
            </span>
            , di mana ketidakpastian mutlaknya adalah{' '}
            <span className="font-mono font-bold text-amber-300 px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/10">
              Δx = ½ × NST
            </span>{' '}
            (Nilai Skala Terkecil).
          </p>
        </div>

        {/* Full 4-Column Uncropped Table */}
        <div className="overflow-x-auto rounded-xl border border-white/12">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-900/95 text-[#94A3B8] font-mono text-[11px] uppercase border-b border-white/10">
                <th className="py-3 px-3.5 whitespace-nowrap">Alat Ukur</th>
                <th className="py-3 px-3.5 whitespace-nowrap">NST</th>
                <th className="py-3 px-3.5 whitespace-nowrap">Ketidakpastian (Δx)</th>
                <th className="py-3 px-3.5">Cara Membaca</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              <tr className="bg-slate-950/50 hover:bg-slate-900/50 transition-colors">
                <td className="py-3 px-3.5 font-semibold text-[#F4F1EA] whitespace-nowrap align-top">
                  <span className="inline-flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    Mistar
                  </span>
                </td>
                <td className="py-3 px-3.5 font-mono tabular-nums text-sky-300 whitespace-nowrap align-top">
                  1 mm = 0,1 cm
                </td>
                <td className="py-3 px-3.5 font-mono tabular-nums text-amber-300 whitespace-nowrap align-top">
                  0,05 cm
                </td>
                <td className="py-3 px-3.5 text-[#CBD5E1] leading-relaxed align-top">
                  Baca skala tepat di ujung benda (dikurangi titik awal jika tidak mulai dari 0).
                </td>
              </tr>
              <tr className="bg-slate-950/50 hover:bg-slate-900/50 transition-colors">
                <td className="py-3 px-3.5 font-semibold text-[#F4F1EA] whitespace-nowrap align-top">
                  <span className="inline-flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    Jangka Sorong
                  </span>
                </td>
                <td className="py-3 px-3.5 font-mono tabular-nums text-sky-300 whitespace-nowrap align-top">
                  0,01 cm = 0,1 mm
                </td>
                <td className="py-3 px-3.5 font-mono tabular-nums text-amber-300 whitespace-nowrap align-top">
                  0,005 cm
                </td>
                <td className="py-3 px-3.5 text-[#CBD5E1] leading-relaxed align-top">
                  <span className="font-mono font-bold text-emerald-300">SU + (SN × 0,01 cm)</span>.{' '}
                  <strong className="font-mono text-sky-300">SU</strong> = skala utama sebelum angka
                  0 nonius; <strong className="font-mono text-amber-300">SN</strong> = garis nonius
                  yang paling lurus/berimpit dengan skala utama.
                </td>
              </tr>
              <tr className="bg-slate-950/50 hover:bg-slate-900/50 transition-colors">
                <td className="py-3 px-3.5 font-semibold text-[#F4F1EA] whitespace-nowrap align-top">
                  <span className="inline-flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    Mikrometer Sekrup
                  </span>
                </td>
                <td className="py-3 px-3.5 font-mono tabular-nums text-emerald-300 font-bold whitespace-nowrap align-top">
                  0,01 mm
                </td>
                <td className="py-3 px-3.5 font-mono tabular-nums text-emerald-300 font-bold whitespace-nowrap align-top">
                  0,005 mm
                </td>
                <td className="py-3 px-3.5 text-[#CBD5E1] leading-relaxed align-top">
                  <span className="font-mono font-bold text-emerald-300">SU + (SN × 0,01 mm)</span>.{' '}
                  <strong className="font-mono text-sky-300">SU</strong> = skala utama terakhir yang
                  terlihat (garis atas = kelipatan 1 mm, garis bawah = +0,5 mm);{' '}
                  <strong className="font-mono text-amber-300">SN</strong> = skala putar yang
                  sejajar garis horizontal.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Ketelitian / Ketidakpastian Relatif (KR) Exact Callout */}
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 flex flex-wrap items-center gap-2.5">
            <Gauge className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-[#F4F1EA]">
              Ketelitian / Ketidakpastian Relatif (KR):
            </span>
            <span className="font-mono text-sm font-bold text-amber-200 bg-slate-950/85 border border-amber-400/30 rounded-lg px-3 py-1.5 whitespace-nowrap">
              KR = (Δx / x) × 100%
            </span>
          </div>
          <div className="md:col-span-7 text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
            Semakin kecil nilai <strong className="font-mono text-amber-200">KR</strong>, semakin
            tinggi ketelitian pengukuran (
            <span className="font-mono font-bold text-emerald-300">ketelitian = 100% − KR</span>).
          </div>
        </div>

        {/* Ultra-Realistic MechSimulator-style Measuring Instruments */}
        <RealisticInstrumentsSimulator />
      </section>

      {/* 4. Chapter 2 Auto-Graded 3-Level × 10-Question Mini-Quiz */}
      <PhysicsMiniQuiz
        chapter="pengukuran"
        chapterTitle="Angka Penting, Notasi Ilmiah & Alat Ukur"
      />
    </div>
  );
};
