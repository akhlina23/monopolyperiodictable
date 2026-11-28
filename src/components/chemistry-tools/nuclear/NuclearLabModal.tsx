import React, { useEffect, useState } from 'react';
import { Atom, Radiation, X, Zap } from 'lucide-react';
import { NuclearFusionTab } from './NuclearFusionTab';
import { NuclearPowerPlantTab } from './NuclearPowerPlantTab';

interface NuclearLabModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSubTab?: 'fusion' | 'pltn';
}

type NuclearSubTab = 'fusion' | 'pltn';

export const NuclearLabModal: React.FC<NuclearLabModalProps> = ({
  isOpen,
  onClose,
  initialSubTab = 'fusion',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<NuclearSubTab>(initialSubTab);
  const [hasNestedModalOpen, setHasNestedModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setActiveSubTab(initialSubTab);
    }
  }, [isOpen, initialSubTab]);

  // Close Nuclear Lab on Escape only when no child repair minigame is open
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hasNestedModalOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, hasNestedModalOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Nuclear Lab"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[92vh] max-h-[820px] rounded-xl bg-[#10121B] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header + Sub-Tab Switcher */}
        <div className="px-4 py-3 border-b border-white/10 bg-[#0C0E16] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/40 flex items-center justify-center shrink-0">
              <Radiation className="w-4 h-4 text-[#4ADE80]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-display font-bold text-[#F4F1EA] truncate">
                Nuclear Lab
              </h2>
              <p className="text-[11px] text-[#94A3B8] truncate">
                Simulasi Fusi Nuklir (2D/3D) &amp; Simulator Ruang Kendali PLTN
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* 2 Sub-Tabs */}
            <div className="inline-flex rounded-lg bg-[#07080F] border border-white/10 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveSubTab('fusion')}
                className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeSubTab === 'fusion'
                    ? 'bg-[#286BFF] text-white'
                    : 'text-[#A6A9B7] hover:text-white'
                }`}
              >
                <Atom className="w-3.5 h-3.5" />
                <span>1. Simulasi Fusi Nuklir</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('pltn')}
                className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeSubTab === 'pltn'
                    ? 'bg-[#FF8733] text-[#09090D]'
                    : 'text-[#A6A9B7] hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>2. PLTN Simulator</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Nuclear Lab"
              className="p-1.5 rounded-lg bg-[#1A1D2B] hover:bg-[#272B3F] text-[#A6A9B7] hover:text-white border border-white/10 cursor-pointer transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Tab Body */}
        {activeSubTab === 'fusion' ? (
          <NuclearFusionTab />
        ) : (
          <NuclearPowerPlantTab onNestedModalOpenChange={setHasNestedModalOpen} />
        )}
      </div>
    </div>
  );
};
