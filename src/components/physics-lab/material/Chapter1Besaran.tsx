import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  History,
  Lightbulb,
  Scale,
  Search,
} from 'lucide-react';
import {
  BASE_QUANTITIES_7,
  CHAPTER_1_SCIENTISTS,
  DERIVED_QUANTITIES_14,
  DerivedQuantityRow,
  UNIT_CONVERSION_PRESETS,
  UnitConversionPresetId,
  convertPhysicsUnit,
} from './physicsMaterialData';
import { PhysicsMiniQuiz, PhysicsScientistCard } from './PhysicsMaterialShared';

type DerivedCategoryFilter = 'Semua' | DerivedQuantityRow['category'];

const DERIVED_CATEGORIES: DerivedCategoryFilter[] = [
  'Semua',
  'Geometri',
  'Kinematika',
  'Dinamika',
  'Energi & Daya',
];

const QUICK_CONVERSION_EXAMPLES: Array<{
  label: string;
  preset: UnitConversionPresetId;
  value: string;
}> = [
  { label: '72 km/jam → m/s', preset: 'kmh-to-ms', value: '72' },
  { label: '1,2 g/cm³ → kg/m³', preset: 'gcm3-to-kgm3', value: '1.2' },
  { label: '250 cm² → m²', preset: 'cm2-to-m2', value: '250' },
  { label: '500 cm³ → m³', preset: 'cm3-to-m3', value: '500' },
  { label: '25 liter → m³', preset: 'liter-to-m3', value: '25' },
];

export const Chapter1Besaran: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<DerivedCategoryFilter>('Semua');

  const [convPreset, setConvPreset] = useState<UnitConversionPresetId>('kmh-to-ms');
  const [convInputText, setConvInputText] = useState<string>('72');

  const filteredDerived = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DERIVED_QUANTITIES_14.filter((row) => {
      if (categoryFilter !== 'Semua' && row.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.symbol.toLowerCase().includes(q) ||
        row.formula.toLowerCase().includes(q) ||
        row.siUnit.toLowerCase().includes(q) ||
        row.dimension.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, categoryFilter]);

  const parsedConvNum = useMemo(() => {
    const cleaned = convInputText.trim().replace(',', '.');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }, [convInputText]);

  const convResult = useMemo(
    () => convertPhysicsUnit(convPreset, parsedConvNum),
    [convPreset, parsedConvNum]
  );

  return (
    <div className="space-y-6">
      {/* 1. Sejarah & Tokoh Ilmuwan */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-sky-300">
          <History className="w-4 h-4 shrink-0" />
          <span>Sejarah &amp; Fondasi Metrologi</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {CHAPTER_1_SCIENTISTS.map((sci) => (
            <PhysicsScientistCard key={sci.name} scientist={sci} />
          ))}

          {/* Sejarah SI 1960 & Redefinisi 2019 */}
          <article className="rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-sm sm:text-base font-bold text-[#F4F1EA]">
                Sejarah Sistem Internasional (SI)
              </h4>
              <span className="text-xs font-mono text-amber-300 tabular-nums">
                1960 → Redefinisi 2019
              </span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Diresmikan pada Konferensi Umum Berat dan Ukuran (CGPM ke-11, 1960) di Paris,
              Sistem Internasional awalnya bertumpu pada artefak fisik seperti batang meter dan
              silinder kilogram platina-iridium (<span className="font-mono">Le Grand K</span>).
            </p>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Sejak <strong className="text-[#F4F1EA]">20 Mei 2019</strong>, seluruh 7 satuan pokok
              SI diredefinisi secara permanen berdasarkan konstanta alam fundamental yang tak pernah
              berubah di seluruh alam semesta:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-[11px] tabular-nums">
              <div className="rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5">
                <span className="text-sky-300 font-bold">c</span>{' '}
                <span className="text-[#94A3B8]">→ meter (m)</span>
              </div>
              <div className="rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5">
                <span className="text-amber-300 font-bold">h</span>{' '}
                <span className="text-[#94A3B8]">→ kilogram (kg)</span>
              </div>
              <div className="rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5">
                <span className="text-emerald-300 font-bold">e</span>{' '}
                <span className="text-[#94A3B8]">→ ampere (A)</span>
              </div>
              <div className="rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5">
                <span className="text-rose-300 font-bold">kB</span>{' '}
                <span className="text-[#94A3B8]">→ kelvin (K)</span>
              </div>
              <div className="rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5">
                <span className="text-violet-300 font-bold">NA</span>{' '}
                <span className="text-[#94A3B8]">→ mol</span>
              </div>
              <div className="rounded-lg bg-slate-950/75 border border-white/8 px-2.5 py-1.5">
                <span className="text-teal-300 font-bold">ΔνCs</span>{' '}
                <span className="text-[#94A3B8]">→ sekon (s)</span>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* 2. A. Tabel 7 Besaran Pokok */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-sky-300">Bagian A · Standar SI</div>
            <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
              Tabel 7 Besaran Pokok
            </h3>
          </div>
          <span className="text-xs font-mono text-[#94A3B8]">
            Besaran dasar yang satuannya ditetapkan lebih dulu
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-900/90 text-[#94A3B8] font-mono text-[11px] uppercase tracking-wider border-b border-white/10">
                <th className="py-3 px-3.5">No</th>
                <th className="py-3 px-3.5">Besaran Pokok</th>
                <th className="py-3 px-3.5">Satuan SI</th>
                <th className="py-3 px-3.5">Lambang</th>
                <th className="py-3 px-3.5">Dimensi</th>
                <th className="py-3 px-3.5">Alat Ukur Utama</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {BASE_QUANTITIES_7.map((row, idx) => (
                <tr
                  key={row.name}
                  className="bg-slate-950/45 hover:bg-slate-900/60 transition-colors"
                >
                  <td className="py-2.5 px-3.5 font-mono tabular-nums text-[#94A3B8]">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3.5 font-semibold text-[#F4F1EA]">
                    {row.name}
                  </td>
                  <td className="py-2.5 px-3.5 text-[#CBD5E1]">{row.siUnit}</td>
                  <td className="py-2.5 px-3.5 font-mono font-bold text-sky-300">
                    {row.unitSymbol}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono font-bold text-amber-300">
                    {row.dimension}
                  </td>
                  <td className="py-2.5 px-3.5 text-[#94A3B8]">{row.instrument}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. B. Tabel 14 Besaran Turunan + Tips Cepat */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-sky-300">
              Bagian B · Analisis Dimensi Ujian
            </div>
            <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
              Tabel 14 Besaran Turunan Esensial
            </h3>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, rumus, atau dimensi..."
              aria-label="Cari besaran turunan"
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900/80 border border-white/12 text-xs text-[#F4F1EA] placeholder:text-[#94A3B8] focus:outline-none focus:border-sky-400/70"
            />
          </div>
        </div>

        {/* Category Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {DERIVED_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                    : 'bg-slate-900/55 border-white/10 text-[#94A3B8] hover:text-white hover:border-white/25'
                }`}
              >
                {cat}
              </button>
            );
          })}
          <span className="ml-auto text-xs font-mono tabular-nums text-[#94A3B8]">
            Menampilkan {filteredDerived.length} dari {DERIVED_QUANTITIES_14.length} besaran
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-900/90 text-[#94A3B8] font-mono text-[11px] uppercase tracking-wider border-b border-white/10">
                <th className="py-3 px-3.5">Besaran Turunan</th>
                <th className="py-3 px-3.5">Lambang</th>
                <th className="py-3 px-3.5">Rumus</th>
                <th className="py-3 px-3.5">Satuan SI</th>
                <th className="py-3 px-3.5">Dimensi</th>
                <th className="py-3 px-3.5">Kelompok</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {filteredDerived.map((row) => (
                <tr
                  key={row.name}
                  className="bg-slate-950/45 hover:bg-slate-900/60 transition-colors"
                >
                  <td className="py-2.5 px-3.5 font-semibold text-[#F4F1EA]">
                    {row.name}
                    {row.sharedDimGroup === 'energy-torque' && (
                      <span className="ml-2 text-[10px] font-mono text-amber-300">
                        ★ Setara Energi/Torsi
                      </span>
                    )}
                    {row.sharedDimGroup === 'momentum-impulse' && (
                      <span className="ml-2 text-[10px] font-mono text-emerald-300">
                        ★ Setara p &amp; I
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono font-bold text-sky-300">
                    {row.symbol}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono text-[#CBD5E1]">
                    {row.formula}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono text-[#CBD5E1]">
                    {row.siUnit}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono font-bold text-amber-300">
                    {row.dimension}
                  </td>
                  <td className="py-2.5 px-3.5 text-xs text-[#94A3B8]">
                    {row.category}
                  </td>
                </tr>
              ))}
              {filteredDerived.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-6 text-center text-xs text-[#94A3B8]"
                  >
                    Tidak ada besaran turunan yang cocok dengan kata kunci tersebut.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Tips Cepat Highlight Callout */}
        <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-4 flex flex-col sm:flex-row gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Lightbulb className="w-5 h-5 text-amber-300" />
          </div>
          <div className="space-y-1.5 text-xs text-[#CBD5E1] leading-relaxed">
            <div className="font-display text-sm font-bold text-amber-200">
              Tips Cepat Analisis Dimensi
            </div>
            <p>
              <strong className="text-[#F4F1EA]">1. Konstanta angka tak berdimensi:</strong>{' '}
              Faktor murni seperti <span className="font-mono text-amber-200">½</span> pada{' '}
              <span className="font-mono">Ek = ½mv²</span> atau{' '}
              <span className="font-mono text-amber-200">2π</span> pada periode bandul diabaikan
              saat mencari dimensi.
            </p>
            <p>
              <strong className="text-[#F4F1EA]">2. Pasangan berdimensi sama (sering keluar di ujian):</strong>{' '}
              <span className="text-amber-200 font-semibold">
                Usaha (W), Energi Kinetik (Ek), Energi Potensial (Ep), dan Momen Gaya / Torsi (τ)
              </span>{' '}
              sama-sama berdimensi{' '}
              <span className="font-mono font-bold text-[#F4F1EA]">[M][L]²[T]⁻²</span>; sedangkan{' '}
              <span className="text-emerald-300 font-semibold">Momentum (p) dan Impuls (I)</span>{' '}
              sama-sama berdimensi{' '}
              <span className="font-mono font-bold text-[#F4F1EA]">[M][L][T]⁻¹</span>.
            </p>
          </div>
        </div>
      </section>

      {/* 4. C. Konversi Satuan & Kalkulator Konversi Cepat */}
      <section className="rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12 p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-sky-300">
              Bagian C · Konversi Praktis &amp; Langkah Penyelesaian
            </div>
            <h3 className="font-display text-lg font-bold text-[#F4F1EA]">
              Aturan Konversi Satuan &amp; Kalkulator Konversi Cepat
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Exact Conversion Reference List */}
          <div className="lg:col-span-5 rounded-xl bg-slate-900/60 border border-white/10 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F1EA]">
              <Scale className="w-4 h-4 text-sky-300 shrink-0" />
              <span>Faktor Konversi Wajib Hafal</span>
            </div>
            <ul className="space-y-2 font-mono text-xs tabular-nums">
              <li className="rounded-lg bg-slate-950/70 border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">1 km/jam</span>
                <span className="text-sky-300 font-bold">= 5/18 m/s</span>
              </li>
              <li className="rounded-lg bg-slate-950/70 border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">1 g/cm³</span>
                <span className="text-emerald-300 font-bold">= 1.000 kg/m³</span>
              </li>
              <li className="rounded-lg bg-slate-950/70 border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">1 cm²</span>
                <span className="text-amber-300 font-bold">= 10⁻⁴ m²</span>
              </li>
              <li className="rounded-lg bg-slate-950/70 border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">1 cm³</span>
                <span className="text-amber-300 font-bold">= 10⁻⁶ m³</span>
              </li>
              <li className="rounded-lg bg-slate-950/70 border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-[#CBD5E1]">1 liter (1 dm³)</span>
                <span className="text-violet-300 font-bold">= 10⁻³ m³</span>
              </li>
            </ul>
          </div>

          {/* Interactive Unit Converter Widget */}
          <div className="lg:col-span-7 rounded-xl bg-slate-900/60 border border-white/10 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F1EA]">
                <Calculator className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Kalkulator Konversi Cepat (Langkah Demi Langkah)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CONVERSION_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => {
                      setConvPreset(ex.preset);
                      setConvInputText(ex.value);
                    }}
                    className="px-2 py-1 rounded-md text-[11px] font-mono bg-slate-950/80 border border-white/10 text-[#CBD5E1] hover:border-sky-400/60 hover:text-sky-200 cursor-pointer transition-colors"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  Pilih Jenis Konversi
                </span>
                <select
                  value={convPreset}
                  onChange={(e) => {
                    const nextId = e.target.value as UnitConversionPresetId;
                    setConvPreset(nextId);
                    const meta = UNIT_CONVERSION_PRESETS.find((p) => p.id === nextId);
                    if (meta) setConvInputText(String(meta.defaultVal));
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950/85 border border-white/12 text-xs font-medium text-[#F4F1EA] focus:outline-none focus:border-sky-400/70"
                >
                  {UNIT_CONVERSION_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.factorLabel})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  Nilai Awal ({convResult.fromUnit})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={convInputText}
                  onChange={(e) => setConvInputText(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950/85 border border-white/12 text-sm font-mono tabular-nums text-[#F4F1EA] focus:outline-none focus:border-sky-400/70"
                />
              </label>
            </div>

            {/* Live Result Readout */}
            <div className="rounded-xl bg-slate-950/85 border border-sky-400/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 font-mono tabular-nums text-sm sm:text-base">
                <span className="text-[#CBD5E1]">
                  {parsedConvNum} {convResult.fromUnit}
                </span>
                <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-emerald-300 font-bold text-base sm:text-lg">
                  {convResult.formattedResult} {convResult.toUnit}
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#94A3B8]">
                Hasil SI Langsung
              </span>
            </div>

            {/* Step-by-step Derivation */}
            <div className="rounded-xl bg-slate-950/65 border border-white/8 p-3 space-y-1.5">
              <div className="text-[11px] font-mono text-sky-300 font-semibold">
                Langkah Perhitungan:
              </div>
              {convResult.steps.map((step, idx) => (
                <div
                  key={idx}
                  className="text-xs font-mono text-[#CBD5E1] leading-relaxed"
                >
                  {idx + 1}. {step}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Chapter 1 Auto-Graded 3-Level × 10-Question Mini-Quiz */}
      <PhysicsMiniQuiz
        chapter="besaran"
        chapterTitle="Besaran, Satuan, Dimensi & Konversi"
      />
    </div>
  );
};
