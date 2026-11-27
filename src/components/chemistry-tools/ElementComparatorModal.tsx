import React, { useEffect, useMemo, useState } from 'react';
import { ChemicalElement } from '../../types/game';
import { ELEMENTS_BY_ID, ELEMENTS_LIST } from '../../engine/gameEngine';
import { CATEGORY_META_BY_ID } from '../../data/categories';
import { ArrowLeftRight, Scale, Search, TrendingUp, X } from 'lucide-react';
import {
  buildElementComparison,
  pickDefaultComparisonPartner,
} from './chemistryToolsData';

interface ElementComparatorModalProps {
  isOpen: boolean;
  initialElement: ChemicalElement;
  onClose: () => void;
}

const SearchableElementSelect: React.FC<{
  label: string;
  selectedZ: number;
  accentHex: string;
  onChange: (z: number) => void;
}> = ({ label, selectedZ, accentHex, onChange }) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ELEMENTS_LIST;
    return ELEMENTS_LIST.filter(
      (el) =>
        el.symbol.toLowerCase().includes(q) ||
        el.nameEn.toLowerCase().includes(q) ||
        el.nameId.toLowerCase().includes(q) ||
        String(el.atomicNumber) === q
    );
  }, [query]);

  // Keep selected element always present inside options even if filtered out
  const options = useMemo(() => {
    const hasSelected = filtered.some((el) => el.atomicNumber === selectedZ);
    if (hasSelected) return filtered;
    const current = ELEMENTS_BY_ID[selectedZ];
    return current ? [current, ...filtered] : filtered;
  }, [filtered, selectedZ]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold" style={{ color: accentHex }}>
          {label}
        </span>
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-[10px] font-mono text-[#A6A9B7] hover:text-white cursor-pointer"
          >
            Reset cari
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#A6A9B7]" />
          <input
            type="text"
            aria-label={`Cari ${label}`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari simbol / nama / Z..."
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#09090D] border border-white/10 text-xs text-[#F4F1EA] placeholder:text-[#A6A9B7]/60 focus:outline-none focus:border-[#286BFF]"
          />
        </div>
        <select
          aria-label={`Pilih ${label}`}
          value={selectedZ}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full px-2.5 py-1.5 rounded-lg bg-[#10121B] border border-white/15 text-xs font-medium text-[#F4F1EA] focus:outline-none focus:border-[#286BFF]"
        >
          {options.map((el) => (
            <option key={el.atomicNumber} value={el.atomicNumber} className="bg-[#10121B]">
              {el.atomicNumber} · {el.symbol} — {el.nameEn} ({el.nameId})
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export const ElementComparatorModal: React.FC<ElementComparatorModalProps> = ({
  isOpen,
  initialElement,
  onClose,
}) => {
  const [zA, setZA] = useState<number>(initialElement.atomicNumber);
  const [zB, setZB] = useState<number>(() => pickDefaultComparisonPartner(initialElement).atomicNumber);

  useEffect(() => {
    if (isOpen) {
      setZA(initialElement.atomicNumber);
      setZB(pickDefaultComparisonPartner(initialElement).atomicNumber);
    }
  }, [isOpen, initialElement]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const elementA = useMemo(
    () => ELEMENTS_BY_ID[zA] ?? initialElement,
    [zA, initialElement]
  );
  const elementB = useMemo(
    () => ELEMENTS_BY_ID[zB] ?? pickDefaultComparisonPartner(initialElement),
    [zB, initialElement]
  );

  const report = useMemo(
    () => buildElementComparison(elementA, elementB),
    [elementA, elementB]
  );

  if (!isOpen) return null;

  const metaA = elementA.category ? CATEGORY_META_BY_ID[elementA.category] : undefined;
  const metaB = elementB.category ? CATEGORY_META_BY_ID[elementB.category] : undefined;

  const handleSwap = () => {
    setZA(zB);
    setZB(zA);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="element-compare-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0B0D16] border border-white/15 shadow-[0_28px_80px_rgba(0,0,0,0.85)] text-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#10121B]">
          <div>
            <h2
              id="element-compare-modal-title"
              className="font-display text-lg font-bold text-[#F4F1EA] flex items-center gap-2"
            >
              <Scale className="w-5 h-5 text-[#32C48D] shrink-0" />
              Bandingkan Unsur · Element vs. Element Comparator
            </h2>
            <p className="text-xs text-[#A6A9B7] mt-0.5">
              Perbandingan kuantitatif sifat periodik, termodinamika, dan konfigurasi elektron dua unsur secara berdampingan.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSwap}
              className="px-3 py-2 rounded-lg bg-[#171925] hover:bg-[#222638] border border-white/12 text-xs font-semibold text-[#F4F1EA] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              title="Tukar posisi Unsur A dan Unsur B"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#32C48D]" />
              Tukar A ↔ B
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup perbandingan unsur"
              className="p-2 rounded-lg bg-[#171925] border border-white/10 text-[#A6A9B7] hover:text-white hover:border-white/25 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Side-by-Side Searchable Pickers */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SearchableElementSelect
              label="Element A (Kiri)"
              selectedZ={zA}
              accentHex="#FF8733"
              onChange={setZA}
            />
            <SearchableElementSelect
              label="Element B (Kanan)"
              selectedZ={zB}
              accentHex="#38BDF8"
              onChange={setZB}
            />
          </div>

          {/* Dual Element Identity Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { el: elementA, meta: metaA, accent: '#FF8733', valence: report.valenceA, config: report.configA },
              { el: elementB, meta: metaB, accent: '#38BDF8', valence: report.valenceB, config: report.configB },
            ].map(({ el, meta, accent, valence, config }, idx) => (
              <div
                key={`${idx}-${el.atomicNumber}`}
                className="rounded-xl bg-[#10121B] border border-white/10 p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-14 h-14 rounded-xl border flex flex-col items-center justify-center shrink-0"
                    style={{
                      backgroundColor: meta?.surfaceHex ?? '#171925',
                      borderColor: accent,
                    }}
                  >
                    <span className="font-mono text-[10px] text-[#CBD5E1] tabular-nums leading-none">
                      {el.atomicNumber}
                    </span>
                    <span className="font-display text-2xl font-extrabold text-[#F4F1EA] leading-tight">
                      {el.symbol}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-[#F4F1EA] truncate">
                      {el.nameEn} <span className="text-[#A6A9B7] font-normal">({el.nameId})</span>
                    </h3>
                    <p className="text-xs text-[#A6A9B7] font-mono tabular-nums mt-0.5">
                      Z = {el.atomicNumber} · A = {el.atomicMassDisplay} u
                    </p>
                    <p className="text-[11px] text-[#CBD5E1] mt-0.5 truncate">
                      Gol. {el.groupNumber ?? 'f-block'} ({el.traditionalGroup ?? '—'}) · Periode {el.period ?? '—'} · {meta?.nameEn ?? el.category}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0 border-l border-white/10 pl-3">
                  <p className="text-[10px] text-[#A6A9B7]">Elektron Valensi</p>
                  <p className="font-mono text-lg font-bold tabular-nums" style={{ color: accent }}>
                    {valence} e⁻
                  </p>
                  <p className="font-mono text-[10px] text-[#CBD5E1] max-w-[130px] truncate" title={config}>
                    {config}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Quantitative Side-by-Side Comparison Bars */}
          <div className="rounded-xl bg-[#10121B] border border-white/10 divide-y divide-white/10">
            {report.rows.map((row) => (
              <div key={row.id} className="p-3.5 sm:px-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#F4F1EA]">{row.labelId}</span>
                    <span className="text-[#A6A9B7] ml-1.5">({row.labelEn})</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                    {row.winner !== 'none' && row.winner !== 'tie' && (
                      <TrendingUp
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: row.winner === 'A' ? '#FF8733' : '#38BDF8' }}
                      />
                    )}
                    <span
                      className="font-semibold"
                      style={{
                        color:
                          row.winner === 'A'
                            ? '#FDBA74'
                            : row.winner === 'B'
                            ? '#7DD3FC'
                            : '#A6A9B7',
                      }}
                    >
                      {row.trendSummary}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  {/* Element A Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                      <span className="text-[#A6A9B7]">{elementA.symbol}</span>
                      <span
                        className={
                          row.winner === 'A' ? 'font-bold text-[#FDBA74]' : 'text-[#F4F1EA]'
                        }
                      >
                        {row.displayA}
                        {row.unit && row.displayA !== 'N/A' ? ` ${row.unit}` : ''}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#09090D] border border-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${row.barPctA}%`,
                          backgroundColor: row.winner === 'A' ? '#FF8733' : 'rgba(255, 135, 51, 0.45)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Element B Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                      <span className="text-[#A6A9B7]">{elementB.symbol}</span>
                      <span
                        className={
                          row.winner === 'B' ? 'font-bold text-[#7DD3FC]' : 'text-[#F4F1EA]'
                        }
                      >
                        {row.displayB}
                        {row.unit && row.displayB !== 'N/A' ? ` ${row.unit}` : ''}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#09090D] border border-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${row.barPctB}%`,
                          backgroundColor: row.winner === 'B' ? '#38BDF8' : 'rgba(56, 189, 248, 0.45)',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Electron Configuration & Valence Comparison Footer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#10121B] border border-white/10 p-3.5 space-y-1">
              <p className="text-[11px] font-semibold text-[#FDBA74]">
                Konfigurasi Elektron · {elementA.symbol} ({elementA.nameId})
              </p>
              <p className="font-mono text-sm font-bold text-[#F4F1EA]">{report.configA}</p>
              <p className="font-mono text-[11px] text-[#A6A9B7] tabular-nums">
                Kulit: {elementA.electronShells?.join(' · ') ?? '—'} · Valensi: {report.valenceA} e⁻
              </p>
            </div>
            <div className="rounded-xl bg-[#10121B] border border-white/10 p-3.5 space-y-1">
              <p className="text-[11px] font-semibold text-[#7DD3FC]">
                Konfigurasi Elektron · {elementB.symbol} ({elementB.nameId})
              </p>
              <p className="font-mono text-sm font-bold text-[#F4F1EA]">{report.configB}</p>
              <p className="font-mono text-[11px] text-[#A6A9B7] tabular-nums">
                Kulit: {elementB.electronShells?.join(' · ') ?? '—'} · Valensi: {report.valenceB} e⁻
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
