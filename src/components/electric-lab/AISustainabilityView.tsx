import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  CheckCircle2,
  Cpu,
  Droplets,
  ExternalLink,
  Info,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  UserCheck,
  Zap,
} from 'lucide-react';
import datacenterHeroImg from '../../assets/images/datacenter_cooling_hero_1797410268647.jpg';
import consumerHeroImg from '../../assets/images/ai_green_prompting_hero_1797410296259.jpg';
import {
  AI_PROVIDERS,
  COOLING_SYSTEMS,
  GLOBAL_DC_ELECTRICITY_SERIES,
  PRESET_PROMPT_TASKS,
  VERIFIED_REFERENCES,
  formatEnergySmart,
  formatWaterVolumeSmart,
} from './electricData';
import { WaterUnitsVisualizer } from './WaterUnitsVisualizer';
import { ElectricityUnitsVisualizer } from './ElectricityUnitsVisualizer';
import { AIPromptMascotSprite } from './AIPromptMascotSprite';

type ScaleMultiplierId = '1' | '10' | '50' | '1000' | '1000000';

const SCALE_OPTIONS: Array<{ id: ScaleMultiplierId; label: string; count: number; caption: string }> = [
  { id: '1', label: '1×', count: 1, caption: '1 prompt tunggal' },
  { id: '10', label: '10×', count: 10, caption: '1 sesi singkat' },
  { id: '50', label: '50/hr', count: 50, caption: 'Harian aktif' },
  { id: '1000', label: '1K/bln', count: 1000, caption: 'Rutin 1 bulan' },
  { id: '1000000', label: '1 Juta', count: 1_000_000, caption: 'Skala trafik global' },
];

interface TerminalLogEntry {
  id: number;
  providerName: string;
  tierLabel: string;
  category: string;
  promptText: string;
  responseText: string;
  styleTag: string;
  energyWh: number;
  waterMl: number;
  co2Grams: number;
  scaleLabel: string;
}

export const VerifiedBibliographySection: React.FC = () => {
  return (
    <section
      aria-label="Daftar Pustaka Ilmiah Terverifikasi"
      className="rounded-xl bg-[#0B1120] border border-slate-800 p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-cyan-400 shrink-0" />
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-100">
            Daftar Pustaka &amp; Sumber Data Resmi Terverifikasi
          </h3>
        </div>
        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
          {VERIFIED_REFERENCES.length} Referensi Primer (2023–2025)
        </span>
      </div>

      <p className="text-xs text-slate-400 leading-relaxed">
        Seluruh angka PUE, WUE, konduktivitas air, kebutuhan listrik datacenter, dan estimasi dampak
        energi/air per prompt pada simulasi ini mengacu pada laporan teknis resmi, kajian siklus hidup
        (LCA), standar rekayasa, dan publikasi ilmiah peer-reviewed berikut. Perbedaan cakupan metode
        (Scope 1 langsung di lokasi vs Scope 1+2 siklus hidup penuh) dicantumkan secara transparan
        tanpa mengistimewakan penyedia AI mana pun.
      </p>

      <ol className="space-y-2.5 text-xs">
        {VERIFIED_REFERENCES.map((ref) => (
          <li
            key={ref.id}
            className="p-3 rounded-lg bg-slate-950/75 border border-slate-800/90 flex flex-col gap-1"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-slate-200 leading-snug">
                <span className="font-mono text-cyan-400 font-bold mr-2 tabular-nums">
                  [{ref.citationNumber}]
                </span>
                <span className="font-semibold">{ref.authors}</span> ({ref.year}).{' '}
                <em className="text-slate-100">{ref.title}</em>.{' '}
                <span className="text-slate-400">{ref.publisher}.</span>
              </div>
              <a
                href={ref.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-cyan-400 hover:text-cyan-300 shrink-0"
              >
                <span>Buka Sumber</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="text-[11px] text-slate-400 pl-7 leading-relaxed">
              Data terpakai: {ref.keyDataUsed}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export const AISustainabilityView: React.FC = () => {
  const [providerId, setProviderId] = useState<string>(AI_PROVIDERS[0].id);
  const [tierId, setTierId] = useState<string>(AI_PROVIDERS[0].tiers[0].id);
  const [promptTaskId, setPromptTaskId] = useState<string>(PRESET_PROMPT_TASKS[1].id);
  const [promptQuality, setPromptQuality] = useState<'effective' | 'weak'>('effective');
  const [weakRetries, setWeakRetries] = useState<number>(PRESET_PROMPT_TASKS[1].weakTypicalRetries);
  const [customPromptInput, setCustomPromptInput] = useState<string>('');
  const [includeIndirectScope2, setIncludeIndirectScope2] = useState<boolean>(true);
  const [scaleId, setScaleId] = useState<ScaleMultiplierId>('1');
  const [perspective, setPerspective] = useState<'datacenter' | 'consumer'>('datacenter');
  const [selectedDcYearIdx, setSelectedDcYearIdx] = useState<number>(
    GLOBAL_DC_ELECTRICITY_SERIES.length - 1
  );

  // Interactive Terminal Session History
  const [isSending, setIsSending] = useState<boolean>(false);
  const [logs, setLogs] = useState<TerminalLogEntry[]>([
    {
      id: 1,
      providerName: 'Gemini',
      tierLabel: 'Gemini Apps (Median / Flash)',
      category: 'RINGAN',
      promptText: PRESET_PROMPT_TASKS[0].samplePromptGood,
      responseText: PRESET_PROMPT_TASKS[0].expectedAnswerPreview,
      styleTag: '1× EFEKTIF',
      energyWh: 0.16,
      waterMl: 0.45,
      co2Grams: 0.02,
      scaleLabel: '1×',
    },
  ]);

  const logScrollRef = useRef<HTMLDivElement | null>(null);
  const sendTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sendTimerRef.current !== null) {
        window.clearTimeout(sendTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (logScrollRef.current) {
      logScrollRef.current.scrollTop = logScrollRef.current.scrollHeight;
    }
  }, [logs]);

  const activeProvider = useMemo(
    () => AI_PROVIDERS.find((p) => p.id === providerId) ?? AI_PROVIDERS[0],
    [providerId]
  );

  const activeTier = useMemo(() => {
    const found = activeProvider.tiers.find((t) => t.id === tierId);
    return found ?? activeProvider.tiers[0];
  }, [activeProvider, tierId]);

  const activeTask = useMemo(
    () => PRESET_PROMPT_TASKS.find((t) => t.id === promptTaskId) ?? PRESET_PROMPT_TASKS[0],
    [promptTaskId]
  );

  const activeScale = useMemo(
    () => SCALE_OPTIONS.find((s) => s.id === scaleId) ?? SCALE_OPTIONS[0],
    [scaleId]
  );

  const handleSelectProvider = (nextProviderId: string) => {
    const prov = AI_PROVIDERS.find((p) => p.id === nextProviderId) ?? AI_PROVIDERS[0];
    setProviderId(prov.id);
    setTierId(prov.tiers[0].id);
  };

  const handleSelectTask = (nextTaskId: string) => {
    const task = PRESET_PROMPT_TASKS.find((t) => t.id === nextTaskId) ?? PRESET_PROMPT_TASKS[0];
    setPromptTaskId(task.id);
    setWeakRetries(task.weakTypicalRetries);
    setCustomPromptInput('');
  };

  const computeRunMetrics = (
    tier: (typeof AI_PROVIDERS)[number]['tiers'][number],
    quality: 'effective' | 'weak',
    retries: number,
    scaleCount: number
  ) => {
    const isReasoningTier = tier.energyWhPerStdPrompt >= 2.5;
    const taskFactor =
      activeTask.computeMultiplier *
      (isReasoningTier ? activeTask.reasoningMultiplierBoost : 1.0);
    const iterationFactor = quality === 'effective' ? 1 : retries * 1.12;
    const totalMultiplier = taskFactor * iterationFactor * scaleCount;

    const energyWh = tier.energyWhPerStdPrompt * totalMultiplier;
    const directWaterMl = tier.directWaterMlPerStdPrompt * totalMultiplier;
    const indirectWaterMl = tier.indirectWaterMlPerStdPrompt * totalMultiplier;
    const totalWaterMl = directWaterMl + (includeIndirectScope2 ? indirectWaterMl : 0);
    const co2Grams = tier.co2GramsPerStdPrompt * totalMultiplier;

    return {
      energyWh,
      directWaterMl,
      indirectWaterMl,
      totalWaterMl,
      co2Grams,
      totalTokensEst: Math.round(activeTask.outputTokensEst * (quality === 'effective' ? 1 : retries)),
      latencySec:
        (activeTask.outputTokensEst / Math.max(15, tier.tokensPerSecTypical)) *
        (quality === 'effective' ? 1 : retries),
    };
  };

  const currentImpact = useMemo(
    () => computeRunMetrics(activeTier, promptQuality, weakRetries, activeScale.count),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTier, activeTask, promptQuality, weakRetries, activeScale.count, includeIndirectScope2]
  );

  const effectiveBaseline = useMemo(
    () => computeRunMetrics(activeTier, 'effective', 1, activeScale.count),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTier, activeTask, activeScale.count, includeIndirectScope2]
  );

  const weakBaseline = useMemo(
    () => computeRunMetrics(activeTier, 'weak', weakRetries, activeScale.count),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTier, activeTask, weakRetries, activeScale.count, includeIndirectScope2]
  );

  // Normalized 0..100 capability/efficiency bars inspired by clean telemetry HUD
  const capabilityBars = useMemo(() => {
    const energyEfficiency = Math.max(
      14,
      Math.min(98, Math.round(100 - Math.log10(1 + activeTier.energyWhPerStdPrompt * 14) * 38))
    );
    const stdWater =
      activeTier.directWaterMlPerStdPrompt +
      (includeIndirectScope2 ? activeTier.indirectWaterMlPerStdPrompt : 0);
    const waterEfficiency = Math.max(
      12,
      Math.min(98, Math.round(100 - Math.log10(1 + stdWater * 6) * 35))
    );
    const speedScore = Math.max(
      20,
      Math.min(99, Math.round((activeTier.tokensPerSecTypical / 120) * 100))
    );
    return [
      { label: 'PEMAHAMAN KONTEKS', score: activeTier.understandingScore, color: '#38BDF8' },
      { label: 'EFISIENSI ENERGI', score: energyEfficiency, color: '#10B981' },
      { label: 'HEMAT AIR PENDINGIN', score: waterEfficiency, color: '#06B6D4' },
      { label: 'KECEPATAN TOKEN', score: speedScore, color: '#F59E0B' },
    ];
  }, [activeTier, includeIndirectScope2]);

  const sessionTotals = useMemo(() => {
    return logs.reduce(
      (acc, item) => ({
        energyWh: acc.energyWh + item.energyWh,
        waterMl: acc.waterMl + item.waterMl,
        co2Grams: acc.co2Grams + item.co2Grams,
      }),
      { energyWh: 0, waterMl: 0, co2Grams: 0 }
    );
  }, [logs]);

  const activePromptPreview =
    customPromptInput.trim().length > 0
      ? customPromptInput.trim()
      : promptQuality === 'effective'
      ? activeTask.samplePromptGood
      : activeTask.samplePromptWeak;

  const handleSendPromptSimulation = () => {
    if (sendTimerRef.current !== null) {
      window.clearTimeout(sendTimerRef.current);
    }
    setIsSending(true);
    const promptSent = activePromptPreview;
    const impactSnapshot = currentImpact;
    const provName = activeProvider.productName;
    const tierName = activeTier.label;
    const cat = activeTask.category.toUpperCase();
    const respText = activeTask.expectedAnswerPreview;
    const styleTag =
      promptQuality === 'effective' ? '1× EFEKTIF' : `${weakRetries}× REVISI`;
    const scaleLbl = activeScale.label;

    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      setLogs((prev) => [
        ...prev.slice(-11),
        {
          id: Date.now(),
          providerName: provName,
          tierLabel: tierName,
          category: cat,
          promptText: promptSent,
          responseText: respText,
          styleTag,
          energyWh: impactSnapshot.energyWh,
          waterMl: impactSnapshot.totalWaterMl,
          co2Grams: impactSnapshot.co2Grams,
          scaleLabel: scaleLbl,
        },
      ]);
    }, 300);
  };

  // Cross-provider objective benchmark (7 providers on identical task)
  const providerBenchmarkRows = useMemo(() => {
    const rows = AI_PROVIDERS.map((prov) => {
      const selectedTierForProv = prov.id === activeProvider.id ? activeTier : prov.tiers[0];
      const m = computeRunMetrics(
        selectedTierForProv,
        promptQuality,
        weakRetries,
        activeScale.count
      );
      return {
        provider: prov,
        tier: selectedTierForProv,
        metrics: m,
      };
    });
    const maxWater = Math.max(0.01, ...rows.map((r) => r.metrics.totalWaterMl));
    const maxEnergy = Math.max(0.01, ...rows.map((r) => r.metrics.energyWh));
    return { rows, maxWater, maxEnergy };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeProvider.id,
    activeTier,
    activeTask,
    promptQuality,
    weakRetries,
    activeScale.count,
    includeIndirectScope2,
  ]);

  const savedEnergyByGoodPrompt = Math.max(0, weakBaseline.energyWh - effectiveBaseline.energyWh);
  const savedWaterByGoodPrompt = Math.max(0, weakBaseline.totalWaterMl - effectiveBaseline.totalWaterMl);
  const savingsPercent =
    weakBaseline.energyWh > 0 ? (savedEnergyByGoodPrompt / weakBaseline.energyWh) * 100 : 0;

  const selectedDcPoint =
    GLOBAL_DC_ELECTRICITY_SERIES[selectedDcYearIdx] ??
    GLOBAL_DC_ELECTRICITY_SERIES[GLOBAL_DC_ELECTRICITY_SERIES.length - 1];

  return (
    <div className="space-y-6">
      {/* =================================================================== */}
      {/* PART 1: TERMINAL-INSPIRED INTERACTIVE AI PROMPT SIMULATOR           */}
      {/* Left: Live AI Terminal Console · Right: Model + Water & Elec Visual */}
      {/* =================================================================== */}
      <section className="rounded-2xl bg-[#090F1D] border border-slate-800 overflow-hidden shadow-[0_18px_48px_rgba(2,6,23,0.55)]">
        {/* Top Console Chrome Bar (Inspired by crisp AI Workbench Terminal) */}
        <div className="bg-[#0F172A] border-b border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="px-2 py-0.5 rounded font-mono text-[11px] font-bold text-slate-950 shrink-0"
              style={{ backgroundColor: activeProvider.accentHex }}
            >
              {activeProvider.productName.toUpperCase()}
            </span>
            <span className="font-mono text-xs text-slate-200 truncate">
              {activeTier.label}
            </span>
            <span className="hidden md:inline font-mono text-[11px] text-slate-400">
              · {activeTier.dataBasis === 'official-disclosure' ? 'Data Resmi' : 'Estimasi Riset'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-300 font-mono text-[11px]">
              <input
                type="checkbox"
                checked={includeIndirectScope2}
                onChange={(e) => setIncludeIndirectScope2(e.target.checked)}
                className="accent-cyan-500 cursor-pointer"
              />
              <span>Siklus Penuh (Scope 1+2)</span>
            </label>
            <div className="font-mono text-[11px] text-slate-400 tabular-nums border-l border-slate-700 pl-3">
              Sesi: <strong className="text-amber-300">{formatEnergySmart(sessionTotals.energyWh)}</strong>{' '}
              · <strong className="text-cyan-300">{formatWaterVolumeSmart(sessionTotals.waterMl)}</strong>
            </div>
          </div>
        </div>

        {/* Main Asymmetric 2-Pane Split Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT PANE (6 cols): Interactive Terminal Chat & Prompt Composer */}
          <div className="lg:col-span-6 bg-[#050811] border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col justify-between min-h-[580px]">
            {/* Terminal Sub-Header */}
            <div className="px-4 py-2 bg-[#0B1120] border-b border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span className="flex items-center gap-1.5 text-slate-200">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                <span>
                  model: {activeProvider.id} · mode:{' '}
                  {promptQuality === 'effective' ? '1x-effective' : `${weakRetries}x-retry`} · skala:{' '}
                  {activeScale.label}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setLogs([])}
                className="text-slate-400 hover:text-slate-100 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Bersihkan</span>
              </button>
            </div>

            {/* Live Monospace Terminal Transcript */}
            <div
              ref={logScrollRef}
              className="flex-1 p-4 space-y-4 overflow-y-auto max-h-[380px] font-mono text-xs leading-relaxed"
            >
              {logs.length === 0 ? (
                <div className="text-slate-500 py-8 text-center">
                  &gt; Terminal siap. Pilih preset pertanyaan di bawah atau ketik prompt lalu klik{' '}
                  <span className="text-cyan-300">Kirim ke Model</span>.
                </div>
              ) : (
                logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="space-y-1.5 pb-3 border-b border-slate-800/70 last:border-b-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-100 font-bold">
                        USER_QUERY{' '}
                        <span className="text-emerald-400 font-normal">
                          {entry.promptText}
                        </span>
                      </span>
                      <span className="text-[10px] text-amber-300 shrink-0 font-bold">
                        {entry.category}
                      </span>
                    </div>
                    <div className="text-slate-300 pl-2">
                      <span className="text-cyan-400">&gt; [{entry.providerName}]</span>{' '}
                      {entry.responseText}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400 pl-2 tabular-nums">
                      <span>Gaya: {entry.styleTag}</span>
                      <span>·</span>
                      <span>Skala: {entry.scaleLabel}</span>
                      <span>·</span>
                      <span className="text-amber-300">
                        Listrik: {formatEnergySmart(entry.energyWh)}
                      </span>
                      <span>·</span>
                      <span className="text-cyan-300">
                        Air: {formatWaterVolumeSmart(entry.waterMl)}
                      </span>
                    </div>
                  </div>
                ))
              )}

              {isSending && (
                <div className="text-cyan-300">
                  &gt; Menjalankan inferensi GPU {activeProvider.productName} ({activeTier.label})...
                </div>
              )}
            </div>

            {/* Bottom Interactive Prompt Composer & Preset Strip */}
            <div className="p-4 bg-[#0B1120] border-t border-slate-800 space-y-3">
              {/* Preset Difficulty / Task Quick Picker */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>Preset Pertanyaan (Tingkat Kesulitan)</span>
                  <span className="text-cyan-300">~{activeTask.outputTokensEst} token output</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {PRESET_PROMPT_TASKS.map((task) => {
                    const selected = task.id === activeTask.id;
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => handleSelectTask(task.id)}
                        className={`px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                          selected
                            ? 'bg-cyan-500/18 border-cyan-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-[10px] font-mono text-cyan-300">{task.category}</div>
                        <div className="text-[11px] font-semibold truncate">
                          {task.title.replace(/^\d+\.\s*/, '').split('(')[0].trim()}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Effective vs Weak Prompt Style Switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setPromptQuality('effective')}
                  className={`py-1.5 px-2 rounded text-xs font-semibold cursor-pointer transition-colors ${
                    promptQuality === 'effective'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Prompt Efektif (1× Jalan)
                </button>
                <button
                  type="button"
                  onClick={() => setPromptQuality('weak')}
                  className={`py-1.5 px-2 rounded text-xs font-semibold cursor-pointer transition-colors ${
                    promptQuality === 'weak'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Kurang Jelas ({weakRetries}× Revisi)
                </button>
              </div>

              {promptQuality === 'weak' && (
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-amber-300 font-mono text-[11px] shrink-0">
                    Revisi: {weakRetries}×
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={8}
                    step={1}
                    value={weakRetries}
                    onChange={(e) => setWeakRetries(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              )}

              {/* Editable Terminal Prompt Input + Floating AI Mascot Sprite + Ask Model Button */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <div className="rounded-xl bg-[#050811] border border-slate-800/90 px-2.5 py-2 flex items-center justify-center shrink-0">
                  <AIPromptMascotSprite
                    accentHex={activeProvider.accentHex}
                    providerName={activeProvider.productName}
                    isSending={isSending}
                    promptQuality={promptQuality}
                    efficiencyScore={capabilityBars[1]?.score ?? 75}
                    weakRetries={weakRetries}
                  />
                </div>

                <div className="flex-1 w-full space-y-2">
                  <textarea
                    rows={2}
                    value={customPromptInput}
                    onChange={(e) => setCustomPromptInput(e.target.value)}
                    placeholder={activePromptPreview}
                    aria-label="Tulis atau gunakan preset prompt AI"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 focus:border-cyan-400 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-emerald-300/95">
                      Hemat{' '}
                      <strong className="font-mono">{savingsPercent.toFixed(0)}%</strong> (
                      {formatWaterVolumeSmart(savedWaterByGoodPrompt)} air) dgn 1× prompt efektif
                    </div>
                    <button
                      type="button"
                      onClick={handleSendPromptSimulation}
                      disabled={isSending}
                      className="px-4 py-2 rounded-lg bg-[#286BFF] hover:bg-[#1D57DC] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSending ? 'Memproses...' : `Ask ${activeProvider.productName}`}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANE (6 cols): Model Selector, Capability Bars, Proportional Water & Electricity Visualizers */}
          <div className="lg:col-span-6 p-4 sm:p-5 space-y-4 bg-[#0B1120]">
            {/* Model Provider Grid + Tier + Scale */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-slate-100">
                  Pilih Model AI &amp; Tingkat Penalaran
                </span>
                <div className="flex items-center gap-1">
                  {SCALE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setScaleId(opt.id)}
                      title={opt.caption}
                      className={`px-2 py-0.5 rounded font-mono text-[10px] cursor-pointer transition-colors ${
                        scaleId === opt.id
                          ? 'bg-cyan-600 text-white font-bold'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-100 border border-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 7 AI Providers Selector */}
              <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-7 gap-1.5">
                {AI_PROVIDERS.map((prov) => {
                  const selected = prov.id === activeProvider.id;
                  return (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => handleSelectProvider(prov.id)}
                      className={`px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                        selected
                          ? 'bg-slate-900 border-cyan-400 text-white'
                          : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold truncate">{prov.productName}</span>
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: prov.accentHex }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Tier Selector for Active Provider */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeProvider.tiers.map((tier) => {
                  const selected = tier.id === activeTier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setTierId(tier.id)}
                      className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                        selected
                          ? 'bg-cyan-500/12 border-cyan-400 text-white'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">{tier.label}</span>
                        <span className="font-mono text-[10px] text-amber-300 tabular-nums shrink-0">
                          {tier.energyWhPerStdPrompt} Wh
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {tier.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Colored Horizontal Telemetry Capability Bars (Inspired by reference right HUD) */}
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-cyan-400" />
                  <span>PROFIL MODEL &amp; EFISIENSI</span>
                </span>
                <span className="text-slate-400 tabular-nums">
                  CO₂e:{' '}
                  <strong className="text-emerald-300">
                    {currentImpact.co2Grams >= 1000
                      ? `${(currentImpact.co2Grams / 1000).toFixed(2)} kg`
                      : `${currentImpact.co2Grams.toFixed(2)} g`}
                  </strong>
                </span>
              </div>
              <div className="space-y-1.5">
                {capabilityBars.map((bar) => (
                  <div key={bar.label} className="grid grid-cols-12 items-center gap-2 text-[10px] font-mono">
                    <span className="col-span-5 text-slate-400 truncate">{bar.label}</span>
                    <div className="col-span-5 h-2 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${bar.score}%`, backgroundColor: bar.color }}
                      />
                    </div>
                    <span className="col-span-2 text-right font-bold text-slate-200 tabular-nums">
                      {bar.score}.0
                    </span>
                  </div>
                ))}
              </div>
              <div className="text-[10px] text-slate-400 pt-1.5 border-t border-slate-800/80 flex items-start gap-1.5">
                <Info className="w-3 h-3 text-cyan-400 shrink-0 mt-0.5" />
                <span>{activeTier.basisNote}</span>
              </div>
            </div>

            {/* PROPORTIONAL MULTI-UNIT WATER VISUALIZER (Drops / Glasses / Bottles / Gallons / Households) */}
            <WaterUnitsVisualizer
              volumeMl={currentImpact.totalWaterMl}
              title={`Visualisasi Air (${activeScale.label} · ${includeIndirectScope2 ? 'Scope 1+2' : 'Scope 1'})`}
              subtitle={`Langsung: ${formatWaterVolumeSmart(currentImpact.directWaterMl)} · Pembangkit: ${
                includeIndirectScope2 ? formatWaterVolumeSmart(currentImpact.indirectWaterMl) : '0 mL (off)'
              }`}
              compact
              idPrefix="ai-sim-w"
            />

            {/* PROPORTIONAL MULTI-UNIT ELECTRICITY VISUALIZER (LED / Phone / Fan / TV / Microwave / Household) */}
            <ElectricityUnitsVisualizer
              energyWh={currentImpact.energyWh}
              title={`Visualisasi Listrik (${activeScale.label} · Perabotan & Rumah Tangga)`}
              subtitle={`Estimasi output ~${currentImpact.totalTokensEst.toLocaleString('id-ID')} token · ${currentImpact.latencySec.toFixed(1)} dtk`}
              compact
              idPrefix="ai-sim-e"
            />
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* PART 2: RICH EDITORIAL & VISUAL SUSTAINABILITY OF AI ANALYSIS       */}
      {/* Full Imagery + Interactive Multi-Chart Infographics                 */}
      {/* =================================================================== */}
      <section className="rounded-2xl bg-[#0B1120] border border-slate-800 p-4 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono text-emerald-400">
              Analisis Visual Sustainability of AI · Datacenter vs Konsumen
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-100 mt-0.5">
              Mengapa Infrastruktur Pendingin &amp; Kebiasaan Prompting Menentukan Masa Depan Energi AI
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setPerspective('datacenter')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                perspective === 'datacenter'
                  ? 'bg-[#286BFF] text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Pandangan Datacenter</span>
            </button>
            <button
              type="button"
              onClick={() => setPerspective('consumer')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                perspective === 'consumer'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Pandangan Konsumen AI</span>
            </button>
          </div>
        </div>

        {perspective === 'datacenter' ? (
          <div className="space-y-6">
            {/* Editorial Photographic Hero Banner with Key Datacenter KPIs */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-700/80 min-h-[250px] sm:min-h-[280px] flex items-end">
              <img
                src={datacenterHeroImg}
                alt="Koridor datacenter AI berpendingin cairan closed-loop modern"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#040710]/95 via-[#070D1C]/82 to-[#070D1C]/35" />
              <div className="relative z-10 p-5 sm:p-7 w-full space-y-4">
                <div className="max-w-2xl space-y-1.5">
                  <div className="font-mono text-xs text-cyan-300">
                    SUDUT PANDANG INFRASTRUKTUR DATACENTER &amp; KORPORASI
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
                    Transisi dari Menara Evaporatif Boros Air menuju Liquid Cooling Zero-Water &amp;
                    Smart Model Routing
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    Pada skala hyperscale, efisiensi listrik (PUE), penghematan air tawar (WUE),
                    dan perutean beban AI secara langsung menentukan biaya operasional (OpEx) serta
                    keberlanjutan pasokan listrik &amp; air kawasan.
                  </p>
                </div>

                {/* Verified KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                  <div className="p-3 rounded-xl bg-slate-950/85 border border-white/12">
                    <div className="font-mono text-[10px] text-cyan-300">LISTRIK GLOBAL (IEA) [2]</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                      415 → 945 TWh
                    </div>
                    <div className="text-[11px] text-slate-400">2024 menuju proyeksi 2030</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/85 border border-white/12">
                    <div className="font-mono text-[10px] text-emerald-300">ZERO-WATER D2C [8]</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                      125 Juta L / thn
                    </div>
                    <div className="text-[11px] text-slate-400">Hemat air per datacenter Microsoft</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/85 border border-white/12">
                    <div className="font-mono text-[10px] text-amber-300">EFISIENSI SOFTWARE [1]</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                      33× Lebih Hemat
                    </div>
                    <div className="text-[11px] text-slate-400">Penurunan Wh/prompt Google 12 bln</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/85 border border-white/12">
                    <div className="font-mono text-[10px] text-rose-300">DOMINASI INFERENSI [6]</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                      85,5% GRK · 91% Air
                    </div>
                    <div className="text-[11px] text-slate-400">Berasal dari operasi harian (LCA)</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Multi-Chart Data Gallery */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* CHART 1 (7 cols): Interactive Global & US Datacenter Electricity Trajectory */}
              <div className="xl:col-span-7 rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-slate-100">
                      Grafik 1 · Lonjakan Listrik Datacenter Global &amp; AS (2018–2030*)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Klik tahun pada grafik untuk melihat catatan laporan IEA (2025) [2] &amp; LBNL
                      / U.S. DOE (2024) [3].
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono">
                    <span className="flex items-center gap-1.5 text-cyan-300">
                      <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500 inline-block" />
                      Global (TWh)
                    </span>
                    <span className="flex items-center gap-1.5 text-amber-300">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
                      AS (TWh)
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <svg
                    viewBox="0 0 680 235"
                    className="w-full min-w-[480px] h-56"
                    role="img"
                    aria-label="Grafik batang dan tren listrik datacenter global dan AS"
                  >
                    {[0, 250, 500, 750, 1000].map((val) => {
                      const y = 188 - (val / 1000) * 156;
                      return (
                        <g key={val}>
                          <line
                            x1={48}
                            y1={y}
                            x2={662}
                            y2={y}
                            stroke="#1E293B"
                            strokeDasharray="3 3"
                          />
                          <text
                            x={40}
                            y={y + 4}
                            textAnchor="end"
                            fill="#64748B"
                            fontSize="10"
                            fontFamily="ui-monospace, monospace"
                          >
                            {val}
                          </text>
                        </g>
                      );
                    })}

                    {/* Trend polyline across Global TWh */}
                    <polyline
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      points={GLOBAL_DC_ELECTRICITY_SERIES.map((pt, idx) => {
                        const x = 86 + idx * 86;
                        const y = 188 - (pt.globalTwh / 1000) * 156;
                        return `${x},${y}`;
                      }).join(' ')}
                    />

                    {GLOBAL_DC_ELECTRICITY_SERIES.map((pt, idx) => {
                      const groupX = 64 + idx * 86;
                      const globalH = (pt.globalTwh / 1000) * 156;
                      const usH = (pt.usTwh / 1000) * 156;
                      const isSel = idx === selectedDcYearIdx;
                      return (
                        <g
                          key={pt.year}
                          onClick={() => setSelectedDcYearIdx(idx)}
                          className="cursor-pointer"
                        >
                          {isSel && (
                            <rect
                              x={groupX - 6}
                              y={24}
                              width={68}
                              height={176}
                              rx={6}
                              fill="rgba(56, 189, 248, 0.08)"
                              stroke="rgba(56, 189, 248, 0.45)"
                            />
                          )}
                          <rect
                            x={groupX}
                            y={188 - globalH}
                            width={25}
                            height={globalH}
                            rx={3}
                            fill="#06B6D4"
                            fillOpacity={pt.year.includes('*') ? 0.65 : 0.92}
                          />
                          <text
                            x={groupX + 12.5}
                            y={182 - globalH}
                            textAnchor="middle"
                            fill="#7DD3FC"
                            fontSize="10"
                            fontFamily="ui-monospace, monospace"
                          >
                            {pt.globalTwh}
                          </text>

                          <rect
                            x={groupX + 29}
                            y={188 - usH}
                            width={25}
                            height={usH}
                            rx={3}
                            fill="#F59E0B"
                            fillOpacity={pt.year.includes('*') ? 0.65 : 0.92}
                          />
                          <text
                            x={groupX + 41.5}
                            y={182 - usH}
                            textAnchor="middle"
                            fill="#FCD34D"
                            fontSize="10"
                            fontFamily="ui-monospace, monospace"
                          >
                            {pt.usTwh}
                          </text>

                          <text
                            x={groupX + 27}
                            y={212}
                            textAnchor="middle"
                            fill={isSel ? '#FFFFFF' : '#CBD5E1'}
                            fontWeight={isSel ? 'bold' : 'normal'}
                            fontSize="11"
                            fontFamily="ui-monospace, monospace"
                          >
                            {pt.year}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="p-2.5 rounded-lg bg-[#0B1120] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-cyan-300 font-bold">
                    Tahun {selectedDcPoint.year}: Global {selectedDcPoint.globalTwh} TWh · AS{' '}
                    {selectedDcPoint.usTwh} TWh
                  </span>
                  <span className="text-slate-300 font-sans">{selectedDcPoint.note}</span>
                </div>
              </div>

              {/* CHART 2 (5 cols): Lifecycle Breakdown Donut Infographics (Mistral LCA & IEA Scope 1 vs 2) */}
              <div className="xl:col-span-5 rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-4">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-100">
                    Grafik 2 · Anatomi Jejak Air &amp; Karbon AI (LCA &amp; Scope)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Proporsi operasional vs pelatihan (Mistral LCA 2025 [6]) serta sumber air Scope 1
                    vs Scope 2 (IEA 2025 [2]).
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Donut 1: Operational vs Training/Hardware Water (91% vs 9%) */}
                  <div className="p-3 rounded-xl bg-[#0B1120] border border-slate-800 flex flex-col items-center text-center gap-2">
                    <svg viewBox="0 0 100 100" className="w-24 h-24" aria-hidden="true">
                      <circle cx="50" cy="50" r="36" fill="none" stroke="#1E293B" strokeWidth="12" />
                      <circle
                        cx="50"
                        cy="50"
                        r="36"
                        fill="none"
                        stroke="#06B6D4"
                        strokeWidth="12"
                        strokeDasharray={`${0.91 * 226.2} 226.2`}
                        transform="rotate(-90 50 50)"
                      />
                      <text
                        x="50"
                        y="48"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="16"
                        fontWeight="bold"
                        fontFamily="ui-monospace, monospace"
                      >
                        91%
                      </text>
                      <text
                        x="50"
                        y="61"
                        textAnchor="middle"
                        fill="#7DD3FC"
                        fontSize="8"
                        fontFamily="ui-monospace, monospace"
                      >
                        INFERENSI
                      </text>
                    </svg>
                    <div className="text-xs font-semibold text-slate-200">
                      Konsumsi Air Siklus Hidup
                    </div>
                    <div className="text-[10px] text-slate-400 leading-snug">
                      91% operasi inferensi harian vs 9% pelatihan &amp; manufaktur [6]
                    </div>
                  </div>

                  {/* Donut 2: Indirect Power Plant Water vs Direct Cooling (>60% vs <40%) */}
                  <div className="p-3 rounded-xl bg-[#0B1120] border border-slate-800 flex flex-col items-center text-center gap-2">
                    <svg viewBox="0 0 100 100" className="w-24 h-24" aria-hidden="true">
                      <circle cx="50" cy="50" r="36" fill="none" stroke="#1E293B" strokeWidth="12" />
                      <circle
                        cx="50"
                        cy="50"
                        r="36"
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="12"
                        strokeDasharray={`${0.62 * 226.2} 226.2`}
                        transform="rotate(-90 50 50)"
                      />
                      <text
                        x="50"
                        y="48"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="16"
                        fontWeight="bold"
                        fontFamily="ui-monospace, monospace"
                      >
                        &gt;60%
                      </text>
                      <text
                        x="50"
                        y="61"
                        textAnchor="middle"
                        fill="#FCD34D"
                        fontSize="8"
                        fontFamily="ui-monospace, monospace"
                      >
                        SCOPE 2
                      </text>
                    </svg>
                    <div className="text-xs font-semibold text-slate-200">
                      Air Pembangkit Listrik
                    </div>
                    <div className="text-[10px] text-slate-400 leading-snug">
                      &gt;60% jejak air datacenter berasal dari pembangkit termal [2][3]
                    </div>
                  </div>
                </div>

                {/* Cooling WUE Comparison Mini-Bars */}
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="text-[11px] font-mono text-slate-300 font-semibold">
                    Perbandingan Air Langsung (WUE) &amp; PUE per Sistem Cooling
                  </div>
                  {COOLING_SYSTEMS.filter((c) => c.id !== 'air-pc' && c.id !== 'water-pc').map(
                    (sys) => (
                      <div key={sys.id} className="space-y-1 text-[11px] font-mono tabular-nums">
                        <div className="flex items-center justify-between text-slate-300">
                          <span className="font-sans font-medium">{sys.shortName}</span>
                          <span>
                            PUE {sys.pueTypical.toFixed(2)} ·{' '}
                            <strong
                              className={
                                sys.wueDirectLPerKwh > 0.5 ? 'text-amber-300' : 'text-emerald-300'
                              }
                            >
                              {sys.wueDirectLPerKwh.toFixed(2)} L/kWh
                            </strong>
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, (sys.wueDirectLPerKwh / 2.4) * 100)}%`,
                              backgroundColor:
                                sys.wueDirectLPerKwh > 0.5 ? '#F59E0B' : '#10B981',
                            }}
                          />
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* 4 Concise Datacenter Pillars */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              <article className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 shrink-0" />
                  <span>Manajemen Program AI</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Kuantisasi, speculative decoding, dan model routing (mengarahkan pertanyaan ringan
                  ke model kecil) memangkas energi per prompt hingga 33× [1].
                </p>
              </article>
              <article className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-semibold text-blue-300 flex items-center gap-1.5">
                  <Droplets className="w-4 h-4 shrink-0" />
                  <span>Pendinginan Bebas-Air</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Menara evaporatif menghabiskan 1–9 L/kWh [7]; migrasi ke closed-loop D2C air
                  hangat (35–45°C) mendukung rak 120 kW tanpa penguapan rutin [8][9].
                </p>
              </article>
              <article className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>Bauran Energi Grid</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Karena &gt;60% jejak air &amp; karbon datang dari pembangkit termal, PPA energi
                  surya/angin/nuklir berdampak ganda menekan emisi dan Scope 2 water [2][3].
                </p>
              </article>
              <article className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span>Ekonomi CapEx vs OpEx</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Menurunkan PUE dari 1,55 ke 1,10 pada hall 10 MW menghemat ~4,5 MW listrik terus
                  menerus — jutaan dolar AS per tahun dalam OpEx perusahaan.
                </p>
              </article>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Editorial Photographic Hero Banner for Consumer Wise AI Usage */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-700/80 min-h-[240px] sm:min-h-[270px] flex items-end">
              <img
                src={consumerHeroImg}
                alt="Ilustrasi keseimbangan microchip AI, segelas air jernih, dan lampu LED rumah tangga"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#040710]/95 via-[#070D1C]/82 to-[#070D1C]/35" />
              <div className="relative z-10 p-5 sm:p-7 w-full space-y-4">
                <div className="max-w-2xl space-y-1.5">
                  <div className="font-mono text-xs text-emerald-300">
                    SUDUT PANDANG KONSUMEN AI &amp; KEBIASAAN PROMPTING BIJAK
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
                    Satu Prompt Jelas &amp; Tepat Model Menghemat Hingga 70–85% Energi dan Air
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    Satu prompt teks standar hanya setara beberapa tetes air &amp; sekian detik lampu
                    LED, namun penggunaan model reasoning berat tanpa perlu serta revisi berulang
                    dapat melipatgandakan konsumsi hingga puluhan kali lipat [5].
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="p-3 rounded-xl bg-slate-950/85 border border-white/12">
                    <div className="font-mono text-[10px] text-amber-300">PENALARAN BERAT [5]</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                      9× – 45× Energi
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Model reasoning (o3/R1) dibanding chat standar
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/85 border border-white/12">
                    <div className="font-mono text-[10px] text-emerald-300">PROMPT 1× JALAN</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                      Hemat {savingsPercent.toFixed(0)}%
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Menghindari {weakRetries}× revisi konteks berulang
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/85 border border-white/12">
                    <div className="font-mono text-[10px] text-cyan-300">SKALA KOLEKTIF</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                      Miliaran Kueri/Hr
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Kebiasaan jutaan pengguna menentukan beban grid
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Visual Before/After Infographic: 1 Year of User Habits (30 Tasks/Day) */}
            {(() => {
              const yearlyGood = computeRunMetrics(activeTier, 'effective', 1, 10950);
              const yearlyWeak = computeRunMetrics(activeTier, 'weak', weakRetries, 10950);
              const diffWater = Math.max(0, yearlyWeak.totalWaterMl - yearlyGood.totalWaterMl);
              const diffEnergy = Math.max(0, yearlyWeak.energyWh - yearlyGood.energyWh);
              return (
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-100">
                        Visualisasi Penghematan Tahunan 1 Pengguna (30 Tugas/Hari × 365 Hari)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Selisih air &amp; listrik yang dihemat dengan menulis 1× prompt jelas dibanding{' '}
                        {weakRetries}× revisi pada {activeProvider.productName} ({activeTier.label}).
                      </p>
                    </div>
                    <span className="font-mono text-xs text-emerald-300 font-bold tabular-nums">
                      Hemat {formatEnergySmart(diffEnergy)} · {formatWaterVolumeSmart(diffWater)} / thn
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <WaterUnitsVisualizer
                      volumeMl={diffWater}
                      title="Total Air yang Dihemat per Tahun (1 Pengguna)"
                      subtitle={`Efektif: ${formatWaterVolumeSmart(yearlyGood.totalWaterMl)} vs Berulang: ${formatWaterVolumeSmart(yearlyWeak.totalWaterMl)}`}
                      compact
                      idPrefix="yr-save-w"
                    />
                    <ElectricityUnitsVisualizer
                      energyWh={diffEnergy}
                      title="Total Listrik yang Dihemat per Tahun (1 Pengguna)"
                      subtitle={`Efektif: ${formatEnergySmart(yearlyGood.energyWh)} vs Berulang: ${formatEnergySmart(yearlyWeak.energyWh)}`}
                      compact
                      idPrefix="yr-save-e"
                    />
                  </div>
                </div>
              );
            })()}

            {/* 4-Step Visual Prompt Anatomy Guide */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-mono text-[11px] text-cyan-400 font-bold">01 · KONTEKS &amp; PERAN</div>
                <div className="font-semibold text-slate-100">Berikan Latar Belakang Utuh</div>
                <p className="text-slate-400 leading-relaxed">
                  Sebutkan audiens, bahasa, dan data inti di pesan pertama agar AI tidak perlu
                  menebak maksud Anda lewat 3–4 pesan susulan.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-mono text-[11px] text-emerald-400 font-bold">02 · BATAS FORMAT</div>
                <div className="font-semibold text-slate-100">Kunci Panjang &amp; Struktur</div>
                <p className="text-slate-400 leading-relaxed">
                  Minta mis. &ldquo;3 poin ringkas&rdquo; atau &ldquo;maks 150 kata&rdquo;. Setiap
                  token output yang tak dibutuhkan langsung memakan komputasi GPU.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-mono text-[11px] text-amber-400 font-bold">03 · PILIH MODEL TEPAT</div>
                <div className="font-semibold text-slate-100">Simpan Mode Reasoning</div>
                <p className="text-slate-400 leading-relaxed">
                  Gunakan kalkulator/search biasa untuk fakta sederhana, model standar untuk draft,
                  dan mode Deep Thinking hanya saat debugging atau riset rumit [5].
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-mono text-[11px] text-purple-400 font-bold">04 · UTAS BERSIH</div>
                <div className="font-semibold text-slate-100">Mulai Chat Baru per Topik</div>
                <p className="text-slate-400 leading-relaxed">
                  Percakapan super-panjang memaksa model membaca ulang seluruh riwayat token di
                  setiap klik kirim. Pisahkan topik berbeda ke sesi baru.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Cross-Provider Objective Benchmark Chart (Always Visible Below Both Perspectives) */}
        <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>
                  Grafik 3 · Perbandingan Objektif 7 Penyedia AI — {activeTask.category} (
                  {activeScale.label})
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Klik penyedia untuk memindah fokus terminal. Perhatikan perbedaan cakupan: angka
                Mistral LCA mencakup siklus hidup penuh (45 mL/400 token) [6], sedangkan Google [1]
                &amp; OpenAI [4] melaporkan air pendingin langsung di lokasi (plus Scope 2 saat
                aktif).
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-amber-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
                Energi (Wh)
              </span>
              <span className="flex items-center gap-1.5 text-cyan-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400 inline-block" />
                Air (mL/L)
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {providerBenchmarkRows.rows.map(({ provider, tier, metrics }) => {
              const selected = provider.id === activeProvider.id;
              const energyPct = Math.max(
                3,
                (metrics.energyWh / providerBenchmarkRows.maxEnergy) * 100
              );
              const waterPct = Math.max(
                3,
                (metrics.totalWaterMl / providerBenchmarkRows.maxWater) * 100
              );
              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => handleSelectProvider(provider.id)}
                  className={`w-full p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                    selected
                      ? 'bg-slate-900 border-cyan-400'
                      : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-600'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: provider.accentHex }}
                      />
                      <span className="font-bold text-slate-100">{provider.productName}</span>
                      <span className="text-[11px] text-slate-400 truncate">({tier.label})</span>
                    </div>
                    <div className="font-mono text-[11px] tabular-nums flex items-center gap-3">
                      <span className="text-amber-300">{formatEnergySmart(metrics.energyWh)}</span>
                      <span className="text-cyan-300">
                        {formatWaterVolumeSmart(metrics.totalWaterMl)}
                      </span>
                      <span className="text-[10px] text-slate-500 hidden sm:inline">
                        {tier.dataBasis === 'official-disclosure' ? 'Resmi' : 'Estimasi'}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${energyPct}%` }}
                      />
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-cyan-400 transition-all duration-300"
                        style={{ width: `${waterPct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 pt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              Seluruh data di atas terhubung langsung dengan referensi primer [1]–[10] pada Daftar
              Pustaka di bawah ini.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
