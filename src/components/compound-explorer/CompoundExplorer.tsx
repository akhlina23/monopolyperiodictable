import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ChemicalElement } from '../../types/game';
import {
  ChemicalCompound,
  COMPOUND_CATEGORIES,
  CompoundCategory,
  COMPOUNDS_DATABASE,
} from '../../data/compounds';
import { getCompoundStructure3D } from '../../data/compoundStructures';
import { ELEMENTS_BY_ID } from '../../engine/gameEngine';
import { Calculator, FlaskConical, Search, X } from 'lucide-react';

const LazyCompoundViewer3D = lazy(() =>
  import('./CompoundViewer3D').then((m) => ({ default: m.CompoundViewer3D }))
);

interface CompoundExplorerProps {
  selectedElement: ChemicalElement;
  onSelectElement: (el: ChemicalElement) => void;
  initialCompoundId?: string | null;
  onCalculateMolarMass?: (formula: string) => void;
}

type StructureFilter = 'all' | 'covalent' | 'lattice';

const SUBSCRIPT_TO_ASCII: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

function normalizeFormulaForSearch(text: string): string {
  return text.replace(/[₀-₉]/g, (ch) => SUBSCRIPT_TO_ASCII[ch] ?? ch).toLowerCase();
}

const CATEGORY_LABEL_ID: Record<CompoundCategory, string> = {
  household: 'Rumah Tangga',
  acid_base: 'Asam & Basa',
  gas: 'Gas',
  industrial: 'Industri & Mineral',
  organic: 'Organik & Biokimia',
  pigment_indicator: 'Pigmen & Indikator',
};

const STATE_LABEL_ID: Record<ChemicalCompound['physicalState'], string> = {
  liquid: 'Cair',
  solid: 'Padat',
  gas: 'Gas',
};

export const CompoundExplorer: React.FC<CompoundExplorerProps> = ({
  selectedElement,
  onSelectElement,
  initialCompoundId = null,
  onCalculateMolarMass,
}) => {
  const [query, setQuery] = useState('');
  const [filterBySelected, setFilterBySelected] = useState(false);
  const [structureFilter, setStructureFilter] = useState<StructureFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CompoundCategory>('all');
  const [selectedCompoundId, setSelectedCompoundId] = useState<string>(
    initialCompoundId || 'c8h10n4o2'
  );

  // When jumped to from Bond Builder with a specific compound ID, ensure filters are cleared and focus it
  useEffect(() => {
    if (initialCompoundId && COMPOUNDS_DATABASE.some((c) => c.id === initialCompoundId)) {
      setQuery('');
      setFilterBySelected(false);
      setStructureFilter('all');
      setCategoryFilter('all');
      setSelectedCompoundId(initialCompoundId);
    }
  }, [initialCompoundId]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CompoundCategory, number> = {
      household: 0,
      acid_base: 0,
      gas: 0,
      industrial: 0,
      organic: 0,
      pigment_indicator: 0,
    };
    COMPOUNDS_DATABASE.forEach((c) => {
      counts[c.category] += 1;
    });
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = normalizeFormulaForSearch(query).trim();
    return COMPOUNDS_DATABASE.filter((c) => {
      const matchesCategory = categoryFilter === 'all' || c.category === categoryFilter;
      const matchesElement =
        !filterBySelected || c.elements.includes(selectedElement.atomicNumber);
      const matchesQuery =
        !q ||
        normalizeFormulaForSearch(c.formula).includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.nameId.toLowerCase().includes(q) ||
        c.compoundType.toLowerCase().includes(q) ||
        CATEGORY_LABEL_ID[c.category].toLowerCase().includes(q);
      const struct = getCompoundStructure3D(c.id);
      const matchesStructure =
        structureFilter === 'all' ||
        (structureFilter === 'covalent' && struct?.representation === 'covalent') ||
        (structureFilter === 'lattice' &&
          (struct?.representation === 'ionic_lattice' ||
            struct?.representation === 'covalent_network'));
      return matchesCategory && matchesElement && matchesQuery && matchesStructure;
    });
  }, [query, filterBySelected, structureFilter, categoryFilter, selectedElement.atomicNumber]);

  // Keep activeCompound synchronized with visible filtered compounds
  const activeCompound: ChemicalCompound | null = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((c) => c.id === selectedCompoundId) || filtered[0];
  }, [filtered, selectedCompoundId]);

  useEffect(() => {
    if (activeCompound && activeCompound.id !== selectedCompoundId) {
      setSelectedCompoundId(activeCompound.id);
    }
  }, [activeCompound, selectedCompoundId]);

  const handleSelectAtomElement = (atomicNumber: number) => {
    const el = ELEMENTS_BY_ID[atomicNumber];
    if (el) onSelectElement(el);
  };

  return (
    <div className="bg-[#10121B]/82 border border-white/10 rounded-xl p-4 flex flex-col gap-3.5 h-full">
      {/* Header & Search/Structure Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-white/10">
        <div>
          <h3 className="font-display text-base font-bold text-[#F4F1EA] flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-[#FF8733]" />
            3D Molecular &amp; Real-World Compounds Explorer
            <span className="text-[11px] font-mono font-semibold text-[#93C5FD] tabular-nums">
              ({COMPOUNDS_DATABASE.length} Senyawa)
            </span>
          </h3>
          <p className="text-xs text-[#A6A9B7]">
            Inspect 3D molecular geometry or switch to Packaging &amp; Lab Sample view to test real-world chemical behavior.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#09090D] border border-white/10 rounded-lg p-0.5 text-[11px] font-semibold">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'covalent', label: 'Covalent' },
                { id: 'lattice', label: 'Crystal / Network' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStructureFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  structureFilter === opt.id
                    ? 'bg-[#286BFF] text-white'
                    : 'text-[#A6A9B7] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFilterBySelected((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
              filterBySelected
                ? 'bg-[#7029FF] border-[#7029FF] text-white'
                : 'bg-[#20222D] border-white/10 text-[#A6A9B7] hover:text-white'
            }`}
          >
            Contains {selectedElement.symbol}
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#A6A9B7]" />
            <input
              type="text"
              aria-label="Search compounds"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari K2Cr2O7, I2, Fenolftalein, NaCl..."
              className="w-56 sm:w-64 pl-8 pr-7 py-1.5 rounded-lg bg-[#09090D] border border-white/10 text-xs text-[#F4F1EA] placeholder:text-[#A6A9B7]/60 focus:outline-none focus:border-[#286BFF]"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear compound search"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#A6A9B7] hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors tabular-nums ${
            categoryFilter === 'all'
              ? 'bg-[#FF8733] border-[#FF8733] text-[#09090D]'
              : 'bg-[#171925] border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
          }`}
        >
          Semua ({COMPOUNDS_DATABASE.length})
        </button>
        {COMPOUND_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors tabular-nums ${
              categoryFilter === cat.id
                ? 'bg-[#286BFF] border-[#286BFF] text-white'
                : 'bg-[#171925] border-white/10 text-[#A6A9B7] hover:border-white/25 hover:text-white'
            }`}
          >
            {cat.labelId} ({categoryCounts[cat.id]})
          </button>
        ))}
      </div>

      {filtered.length === 0 || !activeCompound ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-[#20222D]/50 rounded-xl border border-white/10">
          <p className="text-sm font-semibold text-[#F4F1EA]">
            Tidak ada senyawa yang cocok dengan filter saat ini.
          </p>
          <p className="text-xs text-[#A6A9B7] mt-1">
            Coba reset kategori, filter unsur &quot;{selectedElement.symbol}&quot;, atau cari rumus seperti C2H5OH, H2SO4, NaCl, atau C9H8O4.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategoryFilter('all');
              setStructureFilter('all');
              setFilterBySelected(false);
            }}
            className="mt-3 px-3 py-1.5 rounded-lg bg-[#286BFF] hover:bg-[#1D57DC] text-white text-xs font-semibold cursor-pointer"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 min-h-0">
          {/* Single Active Lazy-Loaded 3D Compound Viewer (Only 1 WebGL context mounted) */}
          <Suspense
            fallback={
              <div className="h-[420px] rounded-xl bg-[#09090D] border border-white/15 flex items-center justify-center text-xs text-[#A6A9B7]">
                Loading 3D workspace for {activeCompound.formula}...
              </div>
            }
          >
            <LazyCompoundViewer3D
              compound={activeCompound}
              onSelectElement={handleSelectAtomElement}
            />
          </Suspense>

          {/* Selectable 50-Compound Library Grid */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#A6A9B7] tabular-nums">
                Katalog Senyawa Terverifikasi ({filtered.length} / {COMPOUNDS_DATABASE.length})
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[11px] text-[#A6A9B7]">
                  Aktif:{' '}
                  <strong className="font-mono text-[#FF8733]">{activeCompound.formula}</strong>{' '}
                  ({activeCompound.nameId})
                </span>
                {onCalculateMolarMass && (
                  <button
                    type="button"
                    onClick={() => onCalculateMolarMass(activeCompound.formula)}
                    className="px-2.5 py-1 rounded-lg bg-[#102032] hover:bg-[#17304B] border border-[#38BDF8]/45 hover:border-[#38BDF8] text-[11px] font-bold text-[#BAE6FD] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                    title={`Hitung Massa Molekul Relatif (Mr) & % Komposisi untuk ${activeCompound.formula}`}
                  >
                    <Calculator className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                    <span>Hitung Mr ({activeCompound.formula})</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filtered.map((compound) => {
                const isSelected = activeCompound.id === compound.id;
                const struct = getCompoundStructure3D(compound.id);

                return (
                  <div
                    key={compound.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedCompoundId(compound.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedCompoundId(compound.id);
                      }
                    }}
                    className={`rounded-xl p-3 flex flex-col justify-between gap-2 border cursor-pointer transition-all text-left ${
                      isSelected
                        ? 'bg-[#232635] border-[#FF8733] ring-1 ring-[#FF8733]/50 shadow-lg'
                        : 'bg-[#1A1C27] border-white/10 hover:border-[#286BFF]/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-[3px] border border-white/25 shrink-0"
                              style={{ backgroundColor: compound.packaging.sampleColor }}
                              title={`Warna sampel: ${compound.packaging.sampleColor}`}
                            />
                            <span className="font-mono text-base font-extrabold text-[#FF8733] truncate">
                              {compound.formula}
                            </span>
                          </div>
                          <div className="font-display text-xs font-bold text-[#F4F1EA] truncate">
                            {compound.nameId}{' '}
                            <span className="text-[11px] font-normal text-[#A6A9B7]">
                              ({compound.nameEn})
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-[#93C5FD] tabular-nums shrink-0 pt-0.5">
                          {compound.molarMassGmol} g/mol
                        </span>
                      </div>

                      <div className="mt-1 text-[10px] font-mono text-[#94A3B8] truncate">
                        {CATEGORY_LABEL_ID[compound.category]} · {STATE_LABEL_ID[compound.physicalState]} ·{' '}
                        {struct?.representation === 'ionic_lattice'
                          ? 'Ionic Lattice'
                          : struct?.representation === 'covalent_network'
                          ? 'Network'
                          : 'Molecular'}
                      </div>

                      <p className="text-[11px] text-[#A6A9B7] mt-1.5 leading-snug line-clamp-2">
                        {compound.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap gap-1">
                        {compound.elements.map((z) => {
                          const el = ELEMENTS_BY_ID[z];
                          if (!el) return null;
                          return (
                            <button
                              key={z}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectElement(el);
                              }}
                              className="px-1.5 py-0.5 rounded bg-[#09090D] hover:bg-[#286BFF] border border-white/15 text-[10px] font-mono font-bold text-[#F4F1EA] cursor-pointer transition-colors"
                              title={`Inspect ${el.nameEn} in Periodic Table`}
                            >
                              {el.symbol}
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-[10px] font-mono text-[#A6A9B7] tabular-nums">
                        {isSelected ? 'Aktif' : `${struct ? struct.atoms.length : 0} atom`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
