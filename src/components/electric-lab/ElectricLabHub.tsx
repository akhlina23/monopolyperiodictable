import React, { useEffect, useState } from 'react';
import {
  CircuitBoard,
  Droplets,
  Leaf,
  Server,
  Zap,
} from 'lucide-react';
import { CoolingSimulatorView } from './CoolingSimulatorView';
import { AISustainabilityView, VerifiedBibliographySection } from './AISustainabilityView';
import { PCServerBuilderView } from './PCServerBuilderView';
import { TinkeringLabView } from './TinkeringLabView';
import {
  ElectricFeatureId,
  ElectricSubTabId,
  HardwareBuildPreset,
} from './electricData';

export interface ElectricLabHubProps {
  initialFeature?: ElectricFeatureId;
  initialSubTab?: ElectricSubTabId;
  launchNonce?: number;
  onHeavy3DChange?: (active: boolean) => void;
}

export const ElectricLabHub: React.FC<ElectricLabHubProps> = ({
  initialFeature = 'cooling-sustainability',
  initialSubTab = 'cooling',
  launchNonce = 0,
  onHeavy3DChange,
}) => {
  const [activeFeature, setActiveFeature] = useState<ElectricFeatureId>(initialFeature);
  const [activeSubTab, setActiveSubTab] = useState<ElectricSubTabId>(initialSubTab);

  // Bridge state: custom build configured in Feature 2 -> imported into Feature 3 Cooling Simulator
  const [importedBuild, setImportedBuild] = useState<HardwareBuildPreset | null>(null);

  useEffect(() => {
    if (launchNonce > 0) {
      setActiveFeature(initialFeature);
      setActiveSubTab(initialSubTab);
    }
  }, [initialFeature, initialSubTab, launchNonce]);

  useEffect(() => {
    const isHeavy3DTab =
      activeFeature === 'tinkering' ||
      activeFeature === 'pc-builder' ||
      (activeFeature === 'cooling-sustainability' && activeSubTab === 'cooling');
    if (!isHeavy3DTab) {
      onHeavy3DChange?.(false);
    }
  }, [activeFeature, activeSubTab, onHeavy3DChange]);

  return (
    <div className="max-w-[1520px] mx-auto px-3 sm:px-5 pt-2 pb-10 space-y-5">
      {/* Top Electric Lab Workspace Header */}
      <header className="rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/12 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-mono text-amber-300 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              <span>Electric Lab · Electronics, Server Infrastructure &amp; AI Sustainability</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#F4F1EA]">
              Electric &amp; Computing Systems Lab
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Laboratorium elektronika, perancangan rakitan PC/server 3D, simulasi pendinginan
              termal PC hingga datacenter AI, serta analisis keberlanjutan listrik &amp; air AI
              berbasis data riset resmi.
            </p>
          </div>
        </div>

        {/* 3 Core Electric Features Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Feature 1: Tinkering Lab (LIVE: 2D Primary + Simple 3D + ESP32/Arduino) */}
          <button
            type="button"
            onClick={() => setActiveFeature('tinkering')}
            className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between gap-2 ${
              activeFeature === 'tinkering'
                ? 'bg-amber-500/15 border-amber-400 text-white'
                : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CircuitBoard className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="font-display text-sm font-bold">
                  1. Electronics Tinkering Lab
                </span>
              </div>
              <span className="font-mono text-[10px] text-emerald-400 shrink-0">● Aktif</span>
            </div>
            <p className="text-xs text-slate-400 leading-snug">
              Workbench 2D &amp; 3D ala Tinkercad, Wokwi &amp; BenchTwin dengan ESP32, Arduino,
              breadboard, sensor, osiloskop, &amp; editor C++.
            </p>
          </button>

          {/* Feature 2: 3D PC & Server Builder (LIVE: Sandbox + AI Tycoon + Cloud Save) */}
          <button
            type="button"
            onClick={() => setActiveFeature('pc-builder')}
            className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between gap-2 ${
              activeFeature === 'pc-builder'
                ? 'bg-sky-500/15 border-sky-400 text-white'
                : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-sky-300 shrink-0" />
                <span className="font-display text-sm font-bold">
                  2. 3D PC &amp; AI Server Builder
                </span>
              </div>
              <span className="font-mono text-[10px] text-emerald-400 shrink-0">● Aktif</span>
            </div>
            <p className="text-xs text-slate-400 leading-snug">
              Mode Sandbox &amp; AI Tycoon 3D dengan manajemen panas, dependency RAM/PSU, training AI,
              &amp; Cloud Save.
            </p>
          </button>

          {/* Feature 3: Cooling & Sustainability of AI (LIVE & COMPLETE) */}
          <button
            type="button"
            onClick={() => setActiveFeature('cooling-sustainability')}
            className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between gap-2 ${
              activeFeature === 'cooling-sustainability'
                ? 'bg-cyan-500/15 border-cyan-400 text-white'
                : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="font-display text-sm font-bold">
                  3. Cooling Lab &amp; Sustainability of AI
                </span>
              </div>
              <span className="font-mono text-[10px] text-emerald-400 shrink-0">● Aktif</span>
            </div>
            <p className="text-xs text-slate-400 leading-snug">
              Simulasi 7 arsitektur cooling PC/server/datacenter, uji cairan konduktif vs dielektrik,
              &amp; kalkulator dampak AI.
            </p>
          </button>
        </div>
      </header>

      {/* =================================================================== */}
      {/* FEATURE 1: ELECTRONICS TINKERING LAB (LIVE 2D + SIMPLE 3D + ESP32)  */}
      {/* =================================================================== */}
      {activeFeature === 'tinkering' && (
        <TinkeringLabView onHeavy3DChange={onHeavy3DChange} />
      )}

      {/* =================================================================== */}
      {/* FEATURE 2: 3D PC & AI SERVER BUILDER (LIVE SANDBOX & TYCOON)        */}
      {/* =================================================================== */}
      {activeFeature === 'pc-builder' && (
        <PCServerBuilderView
          onExportToCooling={(preset) => {
            setImportedBuild(preset);
            setActiveFeature('cooling-sustainability');
            setActiveSubTab('cooling');
          }}
          onHeavy3DChange={onHeavy3DChange}
        />
      )}

      {/* =================================================================== */}
      {/* FEATURE 3: PC & SERVER COOLING + SUSTAINABILITY OF AI (LIVE)        */}
      {/* =================================================================== */}
      {activeFeature === 'cooling-sustainability' && (
        <div className="space-y-5">
          {/* Sub-Tab Switcher inside Feature 3 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950/80 border border-white/10 p-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSubTab('cooling')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                  activeSubTab === 'cooling'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Droplets className="w-4 h-4" />
                <span>Simulasi Cooling PC, Server &amp; Datacenter</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('sustainability')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                  activeSubTab === 'sustainability'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Leaf className="w-4 h-4" />
                <span>Sustainability of AI &amp; Prompt Simulator</span>
              </button>
            </div>

            <div className="text-[11px] font-mono text-slate-400 px-2">
              {activeSubTab === 'cooling'
                ? '7 Arsitektur · Uji Cairan Immersion · Meter Air Interaktif'
                : '7 Penyedia AI · Setara Air & Listrik Harian · Datacenter vs Konsumen'}
            </div>
          </div>

          {activeSubTab === 'cooling' ? (
            <CoolingSimulatorView
              importedBuild={importedBuild}
              onJumpToBuilderPreview={() => setActiveFeature('pc-builder')}
              onHeavy3DChange={onHeavy3DChange}
            />
          ) : (
            <AISustainabilityView />
          )}

          {/* Always display Verified Bibliography at the bottom of Feature 3 */}
          <VerifiedBibliographySection />
        </div>
      )}
    </div>
  );
};
