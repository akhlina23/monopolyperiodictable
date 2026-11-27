import React, { useMemo, useState } from 'react';
import { ChemicalElement } from '../../types/game';
import { ELEMENTS_LIST } from '../../engine/gameEngine';
import {
  computeNuclideStats,
  NUCLIDE_RELATIONS,
  NUCLIDE_WORKED_EXAMPLES,
} from './chemistryMaterialData';
import { Atom, Calculator, Minus, Plus, RefreshCw } from 'lucide-react';

interface SubTabNotationNuclidesProps {
  selectedElement: ChemicalElement;
}

const getDefaultNeutrons = (el: ChemicalElement) =>
  Math.max(0, Math.round(el.massValueForPricing) - el.atomicNumber);

export const SubTabNotationNuclides: React.FC<SubTabNotationNuclidesProps> = ({
  selectedElement,
}) => {
  const [z, setZ] = useState<number>(selectedElement.atomicNumber);
  const [neutrons, setNeutrons] = useState<number>(getDefaultNeutrons(selectedElement));
  const [charge, setCharge] = useState<number>(0);

  const stats = useMemo(() => computeNuclideStats(z, neutrons, charge), [z, neutrons, charge]);

  const handleElementSelect = (newZ: number) => {
    const found = ELEMENTS_LIST.find((e) => e.atomicNumber === newZ);
    setZ(newZ);
    if (found) {
      setNeutrons(getDefaultNeutrons(found));
    }
    setCharge(0);
  };

  const applyPreset = (presetZ: number, presetA: number, presetCharge: number) => {
    setZ(presetZ);
    setNeutrons(Math.max(0, presetA - presetZ));
    setCharge(presetCharge);
  };

  const syncWithSelected = () => {
    setZ(selectedElement.atomicNumber);
    setNeutrons(getDefaultNeutrons(selectedElement));
    setCharge(0);
  };

  const isSynced =
    z === selectedElement.atomicNumber &&
    neutrons === getDefaultNeutrons(selectedElement) &&
    charge === 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Top Interactive Zone: Kalkulator Notasi & Ion */}
      <div className="rounded-xl border border-[#286BFF]/35 bg-[#10121B]/85 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm sm:text-base font-bold text-[#F4F1EA]">
              Kalkulator Interaktif Notasi Unsur & Ion
            </h2>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-semibold text-[#A6A9B7] mr-1">
              Contoh Modul:
            </span>
            {NUCLIDE_WORKED_EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => applyPreset(ex.Z, ex.A, ex.charge)}
                className="px-2 py-1 rounded-md bg-[#181C2B] hover:bg-[#286BFF] border border-white/10 text-[11px] font-mono font-bold text-[#F4F1EA] cursor-pointer transition-colors"
              >
                <sup>{ex.A}</sup>
                <sub>{ex.Z}</sub>
                {ex.symbol}
                {ex.chargeStr ? <sup>{ex.chargeStr}</sup> : null}
              </button>
            ))}

            {!isSynced && (
              <button
                type="button"
                onClick={syncWithSelected}
                className="px-2.5 py-1 rounded-md bg-[#FF8733]/15 hover:bg-[#FF8733]/30 border border-[#FF8733]/40 text-[#FF8733] text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Pakai {selectedElement.symbol} (Terpilih)</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4 items-center">
          {/* Live Notation Visual Tile (4 cols) */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center rounded-xl bg-[#090B12]/90 border border-white/10 p-5">
            <div className="flex items-center justify-center gap-1 font-mono select-none">
              <div className="flex flex-col items-end justify-between h-20 py-1 pr-1.5">
                <span className="text-xl sm:text-2xl font-extrabold text-[#F59E0B] tabular-nums leading-none">
                  {stats.massNumber}
                </span>
                <span className="text-xl sm:text-2xl font-extrabold text-[#38BDF8] tabular-nums leading-none">
                  {stats.atomicNumber}
                </span>
              </div>
              <span className="text-5xl sm:text-6xl font-black text-[#F4F1EA] tracking-tight leading-none">
                {stats.element.symbol}
              </span>
              {stats.chargeDisplay && (
                <span
                  className={`self-start text-2xl font-extrabold leading-none pt-1 pl-0.5 tabular-nums ${
                    stats.charge > 0 ? 'text-[#FB7185]' : 'text-[#10B981]'
                  }`}
                >
                  {stats.chargeDisplay}
                </span>
              )}
            </div>

            <div className="mt-3 text-center">
              <div className="text-sm font-bold text-[#F4F1EA]">
                {stats.element.nameId}{' '}
                <span className="text-[#A6A9B7] font-normal">
                  ({stats.element.nameEn})
                </span>
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-bold font-mono"
                style={{
                  borderColor:
                    stats.ionType === 'Kation'
                      ? '#FB718566'
                      : stats.ionType === 'Anion'
                      ? '#10B98166'
                      : '#38BDF866',
                  backgroundColor:
                    stats.ionType === 'Kation'
                      ? '#FB718518'
                      : stats.ionType === 'Anion'
                      ? '#10B98118'
                      : '#38BDF818',
                  color:
                    stats.ionType === 'Kation'
                      ? '#FDA4AF'
                      : stats.ionType === 'Anion'
                      ? '#6EE7B7'
                      : '#7DD3FC',
                }}
              >
                <span>
                  {stats.ionType === 'Netral'
                    ? 'ATOM NETRAL (p = e)'
                    : stats.ionType === 'Kation'
                    ? 'KATION · ION POSITIF (Melepas e⁻)'
                    : 'ANION · ION NEGATIF (Menangkap e⁻)'}
                </span>
              </div>
            </div>

            {/* Live Proton / Neutron / Electron Counters */}
            <div className="grid grid-cols-3 gap-2 w-full mt-4">
              <div className="rounded-lg bg-[#141724] border border-[#EF4444]/30 p-2 text-center">
                <div className="text-[10px] font-semibold text-[#FCA5A5]">Proton (p⁺)</div>
                <div className="font-mono text-lg font-extrabold text-[#F4F1EA] tabular-nums">
                  {stats.protons}
                </div>
                <div className="font-mono text-[9px] text-[#A6A9B7]">= Z</div>
              </div>
              <div className="rounded-lg bg-[#141724] border border-[#F59E0B]/30 p-2 text-center">
                <div className="text-[10px] font-semibold text-[#FCD34D]">Neutron (n⁰)</div>
                <div className="font-mono text-lg font-extrabold text-[#F4F1EA] tabular-nums">
                  {stats.neutrons}
                </div>
                <div className="font-mono text-[9px] text-[#A6A9B7]">= A − Z</div>
              </div>
              <div className="rounded-lg bg-[#141724] border border-[#38BDF8]/30 p-2 text-center">
                <div className="text-[10px] font-semibold text-[#7DD3FC]">Elektron (e⁻)</div>
                <div className="font-mono text-lg font-extrabold text-[#F4F1EA] tabular-nums">
                  {stats.electrons}
                </div>
                <div className="font-mono text-[9px] text-[#A6A9B7]">
                  {stats.charge === 0
                    ? '= Z'
                    : stats.charge > 0
                    ? 'Z − q'
                    : 'Z + |q|'}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Controls (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-3.5">
            {/* Element Picker */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label
                htmlFor="nuclide-element-select"
                className="text-xs font-bold text-[#C7CAD6] sm:w-44 shrink-0"
              >
                Pilih Unsur (1–118):
              </label>
              <select
                id="nuclide-element-select"
                value={z}
                onChange={(e) => handleElementSelect(Number(e.target.value))}
                className="flex-1 px-3 py-2 rounded-lg bg-[#090B12] border border-white/15 text-xs font-mono text-[#F4F1EA] focus:outline-none focus:border-[#286BFF]"
              >
                {ELEMENTS_LIST.map((el) => (
                  <option key={el.atomicNumber} value={el.atomicNumber}>
                    Z = {el.atomicNumber} · {el.symbol} — {el.nameId} ({el.nameEn})
                  </option>
                ))}
              </select>
            </div>

            {/* Z Slider */}
            <div className="rounded-lg bg-[#090B12]/70 border border-white/8 p-3">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-[#7DD3FC]">
                  Nomor Atom (Z = Jumlah Proton)
                </span>
                <span className="font-mono font-bold text-[#F4F1EA] tabular-nums">
                  Z = {stats.atomicNumber} p⁺
                </span>
              </div>
              <input
                type="range"
                aria-label="Atur nomor atom Z"
                min={1}
                max={118}
                value={z}
                onChange={(e) => handleElementSelect(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg cursor-pointer accent-[#38BDF8]"
              />
            </div>

            {/* Neutron Slider */}
            <div className="rounded-lg bg-[#090B12]/70 border border-white/8 p-3">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-[#FCD34D]">
                  Jumlah Neutron (N) → Nomor Massa A = Z + N
                </span>
                <span className="font-mono font-bold text-[#F4F1EA] tabular-nums">
                  N = {stats.neutrons} n⁰ · A = {stats.massNumber}
                </span>
              </div>
              <input
                type="range"
                aria-label="Atur jumlah neutron N"
                min={0}
                max={180}
                value={neutrons}
                onChange={(e) => setNeutrons(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg cursor-pointer accent-[#F59E0B]"
              />
            </div>

            {/* Charge Adjuster */}
            <div className="rounded-lg bg-[#090B12]/70 border border-white/8 p-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#F4F1EA]">
                  Muatan Ion (q)
                </div>
                <div className="font-mono text-[11px] text-[#A6A9B7] mt-0.5 tabular-nums">
                  Rumus Elektron: <span className="text-[#38BDF8] font-bold">{stats.formulaNote}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Kurangi muatan"
                  onClick={() => setCharge((c) => Math.max(-4, c - 1))}
                  className="p-1.5 rounded-md bg-[#1B1E2B] hover:bg-[#10B981]/30 border border-white/10 text-white cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center gap-1">
                  {[-3, -2, -1, 0, 1, 2, 3].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCharge(val)}
                      className={`w-8 py-1 rounded font-mono text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                        charge === val
                          ? 'bg-[#286BFF] text-white'
                          : 'bg-[#171A27] text-[#A6A9B7] hover:text-white'
                      }`}
                    >
                      {val > 0 ? `+${val}` : val === 0 ? '0' : `${val}`}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  aria-label="Tambah muatan"
                  onClick={() => setCharge((c) => Math.min(7, c + 1))}
                  className="p-1.5 rounded-md bg-[#1B1E2B] hover:bg-[#FB7185]/30 border border-white/10 text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Konsep Nomor Atom (Z), Nomor Massa (A) & Tabel Perbandingan Netral vs Ion */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Penjelasan Notasi A_Z X */}
        <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#10121B]/82 p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Atom className="w-4 h-4 text-[#FF8733]" />
            <h3 className="text-sm font-bold text-[#F4F1EA]">
              Notasi Penulisan Unsur (<sup>A</sup>
              <sub>Z</sub>X)
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <div className="rounded-lg bg-[#090B12]/80 border border-[#F59E0B]/30 p-2.5">
              <div className="text-lg font-black text-[#F59E0B]">A</div>
              <div className="text-[11px] font-bold text-[#F4F1EA] mt-0.5">Nomor Massa</div>
              <div className="text-[10px] text-[#A6A9B7] mt-1 font-sans">
                Jumlah proton + neutron (p + n) di inti atom.
              </div>
            </div>
            <div className="rounded-lg bg-[#090B12]/80 border border-[#38BDF8]/30 p-2.5">
              <div className="text-lg font-black text-[#38BDF8]">Z</div>
              <div className="text-[11px] font-bold text-[#F4F1EA] mt-0.5">Nomor Atom</div>
              <div className="text-[10px] text-[#A6A9B7] mt-1 font-sans">
                Identitas unsur = jumlah proton (p) dalam inti.
              </div>
            </div>
            <div className="rounded-lg bg-[#090B12]/80 border border-white/15 p-2.5">
              <div className="text-lg font-black text-[#F4F1EA]">X</div>
              <div className="text-[11px] font-bold text-[#F4F1EA] mt-0.5">Lambang Unsur</div>
              <div className="text-[10px] text-[#A6A9B7] mt-1 font-sans">
                Simbol kimia standar IUPAC (contoh: Cl, Al, Na).
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-[#090B12]/75 border border-white/8 p-3 text-xs text-[#D3D6E4] space-y-1.5">
            <div>
              • <span className="font-bold text-[#7DD3FC]">Unsur Netral:</span>{' '}
              <span className="font-mono text-white">p = Z, n = A − Z, e = Z</span>
            </div>
            <div>
              • <span className="font-bold text-[#6EE7B7]">Anion (Ion Negatif, X<sup>m−</sup>):</span>{' '}
              menangkap elektron → <span className="font-mono text-white">e = Z + muatan</span>
            </div>
            <div>
              • <span className="font-bold text-[#FDA4AF]">Kation (Ion Positif, X<sup>m+</sup>):</span>{' '}
              melepas elektron → <span className="font-mono text-white">e = Z − muatan</span>
            </div>
          </div>
        </div>

        {/* Comparison Table: Unsur Netral vs Anion & Kation */}
        <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#10121B]/82 p-4 overflow-x-auto">
          <h3 className="text-sm font-bold text-[#F4F1EA] mb-3">
            Perbandingan Atom Netral, Anion & Kation (Contoh Modul)
          </h3>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/15 text-[#A6A9B7] font-mono text-[11px]">
                <th className="py-2 pr-3">Notasi</th>
                <th className="py-2 px-2">Jenis</th>
                <th className="py-2 px-2 text-center">p⁺</th>
                <th className="py-2 px-2 text-center">n⁰</th>
                <th className="py-2 px-2 text-center">e⁻</th>
                <th className="py-2 pl-2">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {NUCLIDE_WORKED_EXAMPLES.map((ex) => (
                <tr key={ex.label} className="hover:bg-white/5 transition-colors">
                  <td className="py-2.5 pr-3 font-mono font-bold text-sm text-[#F4F1EA] whitespace-nowrap">
                    <sup>{ex.A}</sup>
                    <sub>{ex.Z}</sub>
                    {ex.symbol}
                    {ex.chargeStr && (
                      <sup className={ex.charge > 0 ? 'text-[#FB7185]' : 'text-[#10B981]'}>
                        {ex.chargeStr}
                      </sup>
                    )}
                  </td>
                  <td className="py-2.5 px-2 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                        ex.category === 'Netral'
                          ? 'bg-[#38BDF8]/15 text-[#7DD3FC]'
                          : ex.category === 'Anion'
                          ? 'bg-[#10B981]/15 text-[#6EE7B7]'
                          : 'bg-[#FB7185]/15 text-[#FDA4AF]'
                      }`}
                    >
                      {ex.category}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-bold text-[#FCA5A5] tabular-nums">
                    {ex.p}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-bold text-[#FCD34D] tabular-nums">
                    {ex.n}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-bold text-[#7DD3FC] tabular-nums">
                    {ex.e}
                  </td>
                  <td className="py-2.5 pl-2 text-[#C7CAD6] leading-snug">{ex.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Isotop, Isobar, Isoton & Isoelektron */}
      <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="text-sm sm:text-base font-bold text-[#F4F1EA]">
            Hubungan Antar Nuklida: Isotop, Isobar, Isoton & Isoelektron
          </h3>
          <span className="font-mono text-[11px] text-[#A6A9B7]">
            Ingat huruf akhir: Isoto<strong className="text-[#38BDF8]">p</strong> (proton) · Isoba
            <strong className="text-[#F59E0B]">r</strong> (A sama) · Isoto
            <strong className="text-[#10B981]">n</strong> (neutron) · Iso<strong className="text-[#A855F7]">elektron</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {NUCLIDE_RELATIONS.map((rel) => (
            <div
              key={rel.term}
              className="rounded-xl bg-[#090B12]/80 border p-3.5 flex flex-col justify-between gap-3"
              style={{ borderColor: `${rel.accent}40` }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-base font-extrabold"
                    style={{ color: rel.accent }}
                  >
                    {rel.term}
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-[#D3D6E4]">
                    {rel.mnemonic}
                  </span>
                </div>
                <p className="text-xs text-[#C7CAD6] mt-2 leading-relaxed">
                  {rel.definition}
                </p>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  {rel.pair.map((item, i) => (
                    <div
                      key={i}
                      className="rounded-lg bg-[#141724] border border-white/10 p-2 text-center"
                    >
                      <div className="font-mono text-base font-black text-[#F4F1EA]">
                        <sup>{item.A}</sup>
                        <sub>{item.Z}</sub>
                        {item.symbol}
                        {item.chargeStr && <sup>{item.chargeStr}</sup>}
                      </div>
                      <div className="font-mono text-[10px] text-[#A6A9B7] mt-0.5 tabular-nums">
                        {item.stats}
                      </div>
                    </div>
                  ))}
                </div>
                <div
                  className="text-[11px] font-medium rounded-md px-2.5 py-1.5"
                  style={{
                    backgroundColor: `${rel.accent}15`,
                    color: '#F4F1EA',
                  }}
                >
                  {rel.sharedHighlight}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
