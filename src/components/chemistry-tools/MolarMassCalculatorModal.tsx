import React, { useEffect, useMemo, useState } from 'react';
import {
  AVOGADRO_NUMBER,
  computeMolarMassAnalysis,
  convertStoichiometry,
  MOLAR_MASS_PRESETS,
  StoichiometryField,
} from './chemistryToolsData';
import { AlertCircle, Calculator, Scale, X } from 'lucide-react';

interface MolarMassCalculatorModalProps {
  isOpen: boolean;
  initialFormula?: string | null;
  onClose: () => void;
}

function formatSmartNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '0';
  if (value === 0) return '0';
  if (Math.abs(value) < 0.0001) return value.toExponential(3);
  return String(Number(value.toFixed(maxDecimals)));
}

export const MolarMassCalculatorModal: React.FC<MolarMassCalculatorModalProps> = ({
  isOpen,
  initialFormula,
  onClose,
}) => {
  const [formulaInput, setFormulaInput] = useState<string>('H2SO4');
  const [activeField, setActiveField] = useState<StoichiometryField>('moles');
  const [molesText, setMolesText] = useState<string>('1');
  const [massText, setMassText] = useState<string>('98.079');
  const [particlesText, setParticlesText] = useState<string>('6.022');

  // Sync formula when modal opens with a pre-filled compound formula (e.g. from Compounds tab)
  useEffect(() => {
    if (!isOpen) return;
    const nextFormula =
      initialFormula && initialFormula.trim().length > 0 ? initialFormula.trim() : 'H2SO4';
    setFormulaInput(nextFormula);
    setActiveField('moles');
    setMolesText('1');
  }, [isOpen, initialFormula]);

  // Escape closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const analysis = useMemo(() => computeMolarMassAnalysis(formulaInput), [formulaInput]);

  // Auto-recompute linked stoichiometry fields whenever Mr changes (preserving active field value)
  useEffect(() => {
    if (!analysis.ok) return;
    const mr = analysis.totalMolarMass;
    const sourceRaw =
      activeField === 'moles'
        ? parseFloat(molesText)
        : activeField === 'massGrams'
        ? parseFloat(massText)
        : parseFloat(particlesText);

    if (!Number.isFinite(sourceRaw) || sourceRaw < 0) return;

    const converted = convertStoichiometry(mr, activeField, sourceRaw);
    if (activeField !== 'moles') {
      setMolesText(formatSmartNumber(converted.moles, 4));
    }
    if (activeField !== 'massGrams') {
      setMassText(formatSmartNumber(converted.massGrams, 3));
    }
    if (activeField !== 'particlesCoeff23') {
      setParticlesText(formatSmartNumber(converted.particlesCoeff23, 3));
    }
  }, [analysis.ok ? analysis.totalMolarMass : 0, analysis.ok, activeField]);

  if (!isOpen) return null;

  const handleStoichChange = (field: StoichiometryField, raw: string) => {
    setActiveField(field);
    if (field === 'moles') setMolesText(raw);
    else if (field === 'massGrams') setMassText(raw);
    else setParticlesText(raw);

    if (!analysis.ok) return;
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      if (raw.trim() === '') {
        if (field !== 'moles') setMolesText('');
        if (field !== 'massGrams') setMassText('');
        if (field !== 'particlesCoeff23') setParticlesText('');
      }
      return;
    }

    const converted = convertStoichiometry(analysis.totalMolarMass, field, parsed);
    if (field !== 'moles') setMolesText(formatSmartNumber(converted.moles, 4));
    if (field !== 'massGrams') setMassText(formatSmartNumber(converted.massGrams, 3));
    if (field !== 'particlesCoeff23')
      setParticlesText(formatSmartNumber(converted.particlesCoeff23, 3));
  };

  const handleSelectPreset = (formula: string) => {
    setFormulaInput(formula);
    setActiveField('moles');
    setMolesText('1');
  };

  const liveMoles = parseFloat(molesText);
  const liveMass = parseFloat(massText);
  const liveParticlesCoeff = parseFloat(particlesText);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="molar-mass-modal-title"
    >
      <div
        className="w-full max-w-4xl bg-[#0B0D16]/98 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 bg-[#101321] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <h2
                id="molar-mass-modal-title"
                className="text-base font-bold tracking-tight text-[#F4F1EA] truncate"
              >
                Kalkulator Stoikiometri · Massa Molekul Relatif (Mr) &amp; % Komposisi
              </h2>
            </div>
            <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
              Parser rumus pintar (subskrip, tanda kurung, hidrat) · Data Ar tepat Tabel Periodik ·
              Nₐ = {(AVOGADRO_NUMBER / 1e23).toFixed(3)} × 10²³ partikel/mol
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Kalkulator Mr"
            className="p-2 rounded-lg bg-[#181C2E] hover:bg-[#252B44] border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Formula Input + Quick Presets */}
          <div className="bg-[#10121B] border border-white/10 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="molar-mass-formula-input"
                  className="block text-xs font-semibold text-[#CBD5E1] mb-1.5"
                >
                  Masukkan Rumus Kimia (contoh: H2O, H2SO4, Ca(OH)2, Al2(SO4)3, CuSO4·5H2O)
                </label>
                <div className="relative">
                  <input
                    id="molar-mass-formula-input"
                    type="text"
                    value={formulaInput}
                    onChange={(e) => setFormulaInput(e.target.value)}
                    placeholder="Contoh: Al2(SO4)3"
                    spellCheck={false}
                    className="w-full px-3.5 py-2.5 pr-9 rounded-lg bg-[#070910] border border-white/15 focus:border-[#38BDF8] font-mono text-base font-bold text-[#F4F1EA] placeholder:text-[#64748B] focus:outline-none"
                  />
                  {formulaInput && (
                    <button
                      type="button"
                      onClick={() => setFormulaInput('')}
                      aria-label="Hapus rumus kimia"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Prominent Mr Readout */}
              <div className="sm:min-w-[215px] rounded-lg bg-[#070910] border border-[#38BDF8]/30 px-3.5 py-2 text-left sm:text-right shrink-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Massa Molar (Mr)
                </div>
                <div className="font-mono text-2xl font-extrabold text-[#38BDF8] tabular-nums leading-tight mt-0.5">
                  {analysis.ok ? analysis.totalMolarMass.toFixed(3) : '—'}{' '}
                  <span className="text-xs font-semibold text-[#94A3B8]">g/mol</span>
                </div>
                {analysis.ok && (
                  <div className="font-mono text-[10px] text-[#64748B] tabular-nums">
                    {analysis.rows.length} jenis unsur · {analysis.totalAtoms} total atom
                  </div>
                )}
              </div>
            </div>

            {/* Clickable Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
              <span className="text-[11px] font-semibold text-[#94A3B8] mr-1">Contoh cepat:</span>
              {MOLAR_MASS_PRESETS.map((preset) => {
                const isActive =
                  analysis.ok && analysis.normalizedFormula === preset.formula;
                return (
                  <button
                    key={preset.formula}
                    type="button"
                    onClick={() => handleSelectPreset(preset.formula)}
                    title={preset.labelId}
                    className={`px-2.5 py-1 rounded-lg border font-mono text-xs font-bold cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#13263B] border-[#38BDF8] text-white'
                        : 'bg-[#090B12] border-white/10 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {preset.formula}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Inline Error State */}
          {'error' in analysis ? (
            <div className="rounded-xl bg-[#241217] border border-[#F43F5E]/40 p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#FB7185] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-[#FECDD3]">Rumus Kimia Belum Valid</h3>
                <p className="text-xs text-[#FDA4AF] leading-relaxed">{analysis.error}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Color-Coded Horizontal Stacked % Composition Bar */}
              <div className="bg-[#10121B] border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#F4F1EA]">
                    Komposisi Persen Massa (% w/w) · {analysis.normalizedFormula}
                  </span>
                  <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    Total 100,00%
                  </span>
                </div>

                <div
                  className="h-5 w-full rounded-lg overflow-hidden bg-[#070910] border border-white/10 flex"
                  role="img"
                  aria-label={`Diagram batang komposisi massa untuk ${analysis.normalizedFormula}`}
                >
                  {analysis.rows.map((row) => (
                    <div
                      key={`bar-${row.symbol}`}
                      style={{
                        width: `${Math.max(row.percentComposition, 1.5)}%`,
                        backgroundColor: row.colorHex,
                      }}
                      title={`${row.symbol} (${row.nameId}): ${row.percentComposition.toFixed(2)}%`}
                      className="h-full transition-all duration-300 border-r border-[#070910]/60 last:border-r-0 flex items-center justify-center overflow-hidden"
                    >
                      {row.percentComposition >= 11 && (
                        <span className="font-mono text-[10px] font-extrabold text-[#070910] px-1 truncate tabular-nums">
                          {row.symbol} {row.percentComposition.toFixed(1)}%
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5">
                  {analysis.rows.map((row) => (
                    <div key={`leg-${row.symbol}`} className="flex items-center gap-1.5 text-xs">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: row.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="font-mono font-bold text-[#F4F1EA]">{row.symbol}</span>
                      <span className="text-[#94A3B8]">{row.nameId}</span>
                      <span className="font-mono font-semibold text-[#CBD5E1] tabular-nums">
                        {row.percentComposition.toFixed(2)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step-by-Step Atomic Mass Breakdown Table */}
              <div className="bg-[#10121B] border border-white/10 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#F4F1EA]">
                    Rincian Perhitungan Massa Molar per Unsur
                  </h3>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    Σ (Jumlah Atom × Ar) = Mr
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#090B12] border-b border-white/10 text-[11px] font-semibold text-[#94A3B8]">
                        <th className="py-2 px-4">Unsur</th>
                        <th className="py-2 px-3 text-right">Jumlah Atom</th>
                        <th className="py-2 px-3 text-right">Ar (g/mol)</th>
                        <th className="py-2 px-3 text-right">Total Massa (g/mol)</th>
                        <th className="py-2 px-4 text-right">% Komposisi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs">
                      {analysis.rows.map((row) => (
                        <tr key={`row-${row.symbol}`} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: row.colorHex }}
                              />
                              <span className="font-mono font-bold text-[#F4F1EA]">
                                {row.symbol}
                              </span>
                              <span className="text-[#94A3B8]">
                                {row.nameId} (Z={row.element.atomicNumber})
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#F4F1EA] tabular-nums">
                            {row.atomCount}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#CBD5E1] tabular-nums">
                            {row.atomicMass.toFixed(3)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#38BDF8] tabular-nums">
                            {row.subtotalMass.toFixed(3)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-[#F4F1EA] tabular-nums">
                            {row.percentComposition.toFixed(2)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#090B12] border-t border-white/15 text-xs font-bold">
                        <td className="py-2.5 px-4 text-[#F4F1EA]">Total Molekul</td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#F4F1EA] tabular-nums">
                          {analysis.totalAtoms}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#64748B]">—</td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#38BDF8] tabular-nums">
                          {analysis.totalMolarMass.toFixed(3)} g/mol
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[#10B981] tabular-nums">
                          100.00%
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Bidirectional Stoichiometry Converter: Mol ↔ Massa (gram) ↔ Jumlah Partikel */}
              <div className="bg-[#10121B] border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-[#10B981] shrink-0" />
                    <h3 className="text-xs font-bold text-[#F4F1EA]">
                      Konverter Stoikiometri Otomatis · Mol ↔ Massa ↔ Jumlah Partikel
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    m = n × Mr · N = n × 6,022 × 10²³
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-[#070910] border border-white/12 rounded-lg p-3 space-y-1.5">
                    <label
                      htmlFor="stoich-moles-input"
                      className="block text-[11px] font-semibold text-[#94A3B8]"
                    >
                      Jumlah Mol (n)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="stoich-moles-input"
                        type="number"
                        min="0"
                        step="any"
                        value={molesText}
                        onChange={(e) => handleStoichChange('moles', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#111524] border border-white/15 focus:border-[#38BDF8] font-mono text-sm font-bold text-[#F4F1EA] tabular-nums focus:outline-none"
                      />
                      <span className="font-mono text-xs text-[#94A3B8] shrink-0">mol</span>
                    </div>
                  </div>

                  <div className="bg-[#070910] border border-white/12 rounded-lg p-3 space-y-1.5">
                    <label
                      htmlFor="stoich-mass-input"
                      className="block text-[11px] font-semibold text-[#94A3B8]"
                    >
                      Massa Sampel (m = n × Mr)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="stoich-mass-input"
                        type="number"
                        min="0"
                        step="any"
                        value={massText}
                        onChange={(e) => handleStoichChange('massGrams', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#111524] border border-white/15 focus:border-[#10B981] font-mono text-sm font-bold text-[#10B981] tabular-nums focus:outline-none"
                      />
                      <span className="font-mono text-xs text-[#94A3B8] shrink-0">gram</span>
                    </div>
                  </div>

                  <div className="bg-[#070910] border border-white/12 rounded-lg p-3 space-y-1.5">
                    <label
                      htmlFor="stoich-particles-input"
                      className="block text-[11px] font-semibold text-[#94A3B8]"
                    >
                      Jumlah Partikel (N = n × Nₐ)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="stoich-particles-input"
                        type="number"
                        min="0"
                        step="any"
                        value={particlesText}
                        onChange={(e) => handleStoichChange('particlesCoeff23', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#111524] border border-white/15 focus:border-[#F59E0B] font-mono text-sm font-bold text-[#FBBF24] tabular-nums focus:outline-none"
                      />
                      <span className="font-mono text-[11px] text-[#94A3B8] shrink-0 whitespace-nowrap">
                        × 10²³
                      </span>
                    </div>
                  </div>
                </div>

                {Number.isFinite(liveMoles) && Number.isFinite(liveMass) && Number.isFinite(liveParticlesCoeff) && (
                  <p className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                    Ringkasan: <strong className="text-[#F4F1EA]">{formatSmartNumber(liveMoles, 4)} mol</strong>{' '}
                    {analysis.normalizedFormula} bermassa{' '}
                    <strong className="text-[#10B981]">{formatSmartNumber(liveMass, 3)} gram</strong> dan mengandung{' '}
                    <strong className="text-[#FBBF24]">
                      {formatSmartNumber(liveParticlesCoeff, 3)} × 10²³
                    </strong>{' '}
                    molekul/satuan rumus.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
