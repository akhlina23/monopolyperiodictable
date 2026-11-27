import React, { useState } from 'react';
import { ChemicalElement } from '../../types/game';
import { SubTabAtomicTheory } from './SubTabAtomicTheory';
import { SubTabNotationNuclides } from './SubTabNotationNuclides';
import { SubTabQuantumConfig } from './SubTabQuantumConfig';
import { SubTabPeriodicSystem } from './SubTabPeriodicSystem';
import { SubTabPeriodicTrends } from './SubTabPeriodicTrends';
import { Atom, BookOpen, Cpu, Grid, Hash, TrendingUp } from 'lucide-react';

export type MaterialSubTabId =
  | 'teori-atom'
  | 'notasi-nuklida'
  | 'bilangan-kuantum'
  | 'sistem-periodik'
  | 'sifat-periodik';

interface ChemistryMaterialModuleProps {
  selectedElement: ChemicalElement;
}

const MATERIAL_SUB_TABS: {
  id: MaterialSubTabId;
  order: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'teori-atom',
    order: '01',
    label: 'Teori & Model Atom',
    shortLabel: 'Teori Atom',
    icon: Atom,
  },
  {
    id: 'notasi-nuklida',
    order: '02',
    label: 'Notasi Unsur & Nuklida',
    shortLabel: 'Notasi & Nuklida',
    icon: Hash,
  },
  {
    id: 'bilangan-kuantum',
    order: '03',
    label: 'Bilangan Kuantum & Konfigurasi',
    shortLabel: 'Kuantum & Konfig',
    icon: Cpu,
  },
  {
    id: 'sistem-periodik',
    order: '04',
    label: 'Sistem Periodik Unsur (SPU)',
    shortLabel: 'SPU & Blok',
    icon: Grid,
  },
  {
    id: 'sifat-periodik',
    order: '05',
    label: 'Sifat Keperiodikan & Kestabilan',
    shortLabel: 'Tren & Oktet',
    icon: TrendingUp,
  },
];

export const ChemistryMaterialModule: React.FC<ChemistryMaterialModuleProps> = ({
  selectedElement,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<MaterialSubTabId>('teori-atom');

  return (
    <div className="flex flex-col gap-3.5 w-full min-h-0">
      {/* Module Header + Horizontal 5-Sub-Tab Navigation Bar */}
      <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#286BFF]/20 border border-[#286BFF]/40 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-[#F4F1EA] leading-tight">
                Modul Kimia Kelas X — Teori Atom & Sistem Periodik Unsur
              </h1>
              <p className="text-[11px] text-[#A6A9B7]">
                Ringkasan konsep lengkap, model atom 3D bergerak, dan simulator interaktif
              </p>
            </div>
          </div>

          <div className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-[#090B12]/80 border border-white/10 text-[#C7CAD6]">
            Unsur Aktif SPU:{' '}
            <strong className="text-[#FF8733]">
              {selectedElement.symbol} (Z={selectedElement.atomicNumber})
            </strong>
          </div>
        </div>

        {/* Horizontal 5-Sub-Tab Bar */}
        <div
          role="tablist"
          aria-label="Sub-tab Materi Kimia"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5"
        >
          {MATERIAL_SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`px-2.5 py-2 rounded-lg border text-left flex items-center gap-2 cursor-pointer transition-all duration-150 ${
                  isActive
                    ? 'bg-[#286BFF] border-[#38BDF8] text-white shadow-[0_0_16px_rgba(40,107,255,0.28)]'
                    : 'bg-[#090B12]/75 border-white/10 text-[#C7CAD6] hover:text-white hover:bg-[#171A27]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#38BDF8]'}`}
                />
                <div className="min-w-0">
                  <div
                    className={`font-mono text-[9px] font-bold leading-none ${
                      isActive ? 'text-white/80' : 'text-[#FF8733]'
                    }`}
                  >
                    BAGIAN {tab.order}
                  </div>
                  <div className="text-[11px] font-bold truncate mt-0.5 hidden sm:block">
                    {tab.label}
                  </div>
                  <div className="text-[11px] font-bold truncate mt-0.5 sm:hidden">
                    {tab.shortLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Sub-Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
        {activeSubTab === 'teori-atom' && <SubTabAtomicTheory />}
        {activeSubTab === 'notasi-nuklida' && (
          <SubTabNotationNuclides selectedElement={selectedElement} />
        )}
        {activeSubTab === 'bilangan-kuantum' && (
          <SubTabQuantumConfig selectedElement={selectedElement} />
        )}
        {activeSubTab === 'sistem-periodik' && <SubTabPeriodicSystem />}
        {activeSubTab === 'sifat-periodik' && <SubTabPeriodicTrends />}
      </div>
    </div>
  );
};
