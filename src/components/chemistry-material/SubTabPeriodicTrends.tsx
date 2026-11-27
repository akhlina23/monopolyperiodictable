import React, { useMemo, useState } from 'react';
import { ELEMENTS_LIST } from '../../engine/gameEngine';
import {
  BILOKS_GROUPS,
  NONMETAL_BOND_TABLE,
  OCTET_EXCEPTIONS,
  PERIODIC_PROPERTIES,
  TrendFamily,
} from './chemistryMaterialData';
import { PeriodicTrendVisualizations } from './PeriodicTrendVisualizations';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Link2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

export const SubTabPeriodicTrends: React.FC = () => {
  const [trendFamily, setTrendFamily] = useState<TrendFamily>('jareloba');
  const [selectedPropId, setSelectedPropId] = useState<string>('jari_jari');

  const activeProperty =
    PERIODIC_PROPERTIES.find((p) => p.id === selectedPropId) ?? PERIODIC_PROPERTIES[0];

  const mainGridMap = useMemo(() => {
    const map: Record<string, { symbol: string; z: number; group: number; period: number }> = {};
    ELEMENTS_LIST.forEach((el) => {
      if (
        el.atomicNumber >= 57 && el.atomicNumber <= 71 ||
        el.atomicNumber >= 89 && el.atomicNumber <= 103
      ) {
        return;
      }
      if (el.period && el.groupNumber) {
        map[`${el.period}-${el.groupNumber}`] = {
          symbol: el.symbol,
          z: el.atomicNumber,
          group: el.groupNumber,
          period: el.period,
        };
      }
    });
    return map;
  }, []);

  const handleFamilySwitch = (fam: TrendFamily) => {
    setTrendFamily(fam);
    if (fam === 'jareloba') {
      setSelectedPropId('jari_jari');
    } else {
      setSelectedPropId('energi_ionisasi');
    }
  };

  const excludesNobleGases =
    trendFamily === 'piano' &&
    ['afinitas_elektron', 'keelektronegatifan', 'oksidator'].includes(selectedPropId);

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Interactive Visualisasi Tren JaReLoBa vs PiANO */}
      <div className="rounded-xl border border-[#286BFF]/40 bg-[#10121B]/85 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#FF8733]" />
            <h2 className="text-sm sm:text-base font-bold text-[#F4F1EA]">
              Visualisasi Interaktif Tren Keperiodikan: JaReLoBa vs PiANO
            </h2>
          </div>

          <div className="flex items-center bg-[#090B12] p-0.5 rounded-lg border border-white/15 text-xs font-bold">
            <button
              type="button"
              onClick={() => handleFamilySwitch('jareloba')}
              className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                trendFamily === 'jareloba'
                  ? 'bg-[#F59E0B] text-[#09090D]'
                  : 'text-[#A6A9B7] hover:text-white'
              }`}
            >
              JaReLoBa (Kiri & Bawah ↑)
            </button>
            <button
              type="button"
              onClick={() => handleFamilySwitch('piano')}
              className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                trendFamily === 'piano'
                  ? 'bg-[#38BDF8] text-[#09090D]'
                  : 'text-[#A6A9B7] hover:text-white'
              }`}
            >
              PiANO (Kanan & Atas ↑)
            </button>
          </div>
        </div>

        {/* Mnemonic Breakdown Banner */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          <div
            className={`rounded-lg border p-3 transition-all ${
              trendFamily === 'jareloba'
                ? 'bg-[#F59E0B]/15 border-[#F59E0B]/60'
                : 'bg-[#090B12]/70 border-white/10 opacity-65'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-black text-[#F59E0B]">JaReLoBa</span>
              <span className="font-mono text-[10px] text-[#FDE68A] font-bold">
                Makin BESAR ke KIRI & ke BAWAH (Puncak: Fr)
              </span>
            </div>
            <div className="text-xs text-[#E6E8F0] mt-1">
              <strong className="text-[#FBBF24]">Ja</strong>ri-jari atom ·{' '}
              <strong className="text-[#FBBF24]">Re</strong>duktor ·{' '}
              <strong className="text-[#FBBF24]">Lo</strong>gam ·{' '}
              <strong className="text-[#FBBF24]">Ba</strong>sa
            </div>
          </div>

          <div
            className={`rounded-lg border p-3 transition-all ${
              trendFamily === 'piano'
                ? 'bg-[#38BDF8]/15 border-[#38BDF8]/60'
                : 'bg-[#090B12]/70 border-white/10 opacity-65'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-black text-[#38BDF8]">PiANO</span>
              <span className="font-mono text-[10px] text-[#BAE6FD] font-bold">
                Makin BESAR ke KANAN & ke ATAS (Puncak: He / F)
              </span>
            </div>
            <div className="text-xs text-[#E6E8F0] mt-1">
              <strong className="text-[#7DD3FC]">Pi</strong> (Potensial/Energi Ionisasi) ·{' '}
              <strong className="text-[#7DD3FC]">A</strong>finitas elektron ·{' '}
              keelektronegatifa<strong className="text-[#7DD3FC]">N</strong> ·{' '}
              <strong className="text-[#7DD3FC]">O</strong>ksidator & Asam
            </div>
          </div>
        </div>

        {/* Mini Periodic Table with Directional Trend Overlay */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mt-4 items-center">
          <div className="xl:col-span-8 overflow-x-auto pb-1">
            <div className="min-w-[600px] rounded-xl bg-[#090B12]/85 border border-white/10 p-3">
              {/* Top Horizontal Trend Arrow */}
              <div className="flex items-center justify-between mb-2 px-2 py-1 rounded bg-white/5 font-mono text-[11px] font-bold">
                {trendFamily === 'jareloba' ? (
                  <>
                    <span className="flex items-center gap-1 text-[#F59E0B]">
                      <ArrowLeft className="w-4 h-4" />
                      SEPERIODE: Makin ke KIRI makin BESAR (ke kanan makin kecil)
                    </span>
                    <span className="text-[10px] text-[#A6A9B7]">Kiri → Kanan (−)</span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] text-[#A6A9B7]">Kiri → Kanan (+)</span>
                    <span className="flex items-center gap-1 text-[#38BDF8]">
                      SEPERIODE: Makin ke KANAN makin BESAR
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-stretch gap-2">
                {/* Left Vertical Trend Arrow */}
                <div className="w-7 rounded bg-white/5 flex flex-col items-center justify-between py-2 shrink-0">
                  {trendFamily === 'jareloba' ? (
                    <>
                      <span className="font-mono text-[9px] text-[#A6A9B7]">−</span>
                      <span className="[writing-mode:vertical-rl] rotate-180 font-mono text-[9px] font-bold text-[#F59E0B] tracking-wider">
                        BAWAH MAKIN BESAR
                      </span>
                      <ArrowDown className="w-4 h-4 text-[#F59E0B]" />
                    </>
                  ) : (
                    <>
                      <ArrowUp className="w-4 h-4 text-[#38BDF8]" />
                      <span className="[writing-mode:vertical-rl] rotate-180 font-mono text-[9px] font-bold text-[#38BDF8] tracking-wider">
                        ATAS MAKIN BESAR
                      </span>
                      <span className="font-mono text-[9px] text-[#A6A9B7]">−</span>
                    </>
                  )}
                </div>

                {/* 18x7 Mini Grid */}
                <div className="flex-1 space-y-1">
                  {[1, 2, 3, 4, 5, 6, 7].map((period) => (
                    <div key={period} className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-0.5">
                      {Array.from({ length: 18 }, (_, i) => i + 1).map((group) => {
                        const cell = mainGridMap[`${period}-${group}`];
                        if (!cell) return <div key={`${period}-${group}`} className="h-6" />;

                        const isNobleExcluded = excludesNobleGases && group === 18;
                        const maxGroup = excludesNobleGases ? 17 : 18;

                        // Normalized 0..1 intensity
                        const score =
                          trendFamily === 'jareloba'
                            ? ((18 - group) / 17) * 0.55 + ((period - 1) / 6) * 0.45
                            : ((Math.min(group, maxGroup) - 1) / (maxGroup - 1)) * 0.55 +
                              ((7 - period) / 6) * 0.45;

                        const isPeak =
                          (trendFamily === 'jareloba' && cell.symbol === 'Fr') ||
                          (trendFamily === 'piano' &&
                            (excludesNobleGases ? cell.symbol === 'F' : cell.symbol === 'He'));

                        const bgColor = isNobleExcluded
                          ? 'rgba(255,255,255,0.04)'
                          : trendFamily === 'jareloba'
                          ? `rgba(245, 158, 11, ${(0.12 + score * 0.72).toFixed(2)})`
                          : `rgba(56, 189, 248, ${(0.12 + score * 0.72).toFixed(2)})`;

                        return (
                          <div
                            key={cell.z}
                            title={`${cell.symbol} (Z=${cell.z})${isNobleExcluded ? ' — Gas Mulia dikecualikan' : ''}`}
                            className={`h-6 rounded-sm flex items-center justify-center font-mono text-[9px] font-bold transition-all ${
                              isPeak
                                ? 'ring-2 ring-white text-white scale-105 z-10'
                                : isNobleExcluded
                                ? 'text-white/25 border border-dashed border-white/15'
                                : 'text-[#F4F1EA]'
                            }`}
                            style={{ backgroundColor: bgColor }}
                          >
                            {cell.symbol}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {excludesNobleGases && (
                <div className="mt-2 text-[10px] font-mono text-[#BAE6FD] text-right">
                  * Golongan VIIIA (Gas Mulia) diredupkan karena tidak memiliki nilai EN / AE ≈ 0 (sudah stabil).
                </div>
              )}
            </div>
          </div>

          {/* Right: Active Property Detail Card */}
          <div className="xl:col-span-4 rounded-xl bg-[#090B12]/85 border border-white/10 p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#F4F1EA]">{activeProperty.name}</span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/10 text-[#F59E0B] font-bold">
                {activeProperty.badge}
              </span>
            </div>
            <p className="text-xs text-[#D6D9E6] leading-relaxed">{activeProperty.definition}</p>
            <div className="space-y-1.5 text-xs">
              <div className="rounded-md bg-[#141724] p-2">
                <span className="font-bold text-[#7DD3FC]">Seperiode (Kiri → Kanan): </span>
                <span className="text-[#D6D9E6]">{activeProperty.acrossPeriod}</span>
              </div>
              <div className="rounded-md bg-[#141724] p-2">
                <span className="font-bold text-[#FCD34D]">Segolongan (Atas → Bawah): </span>
                <span className="text-[#D6D9E6]">{activeProperty.downGroup}</span>
              </div>
              <div className="rounded-md bg-[#10B981]/12 border border-[#10B981]/30 p-2 text-[#D1FAE5]">
                <strong className="text-[#6EE7B7]">Puncak / Ekstrem: </strong>
                {activeProperty.peakNote}
              </div>
              {activeProperty.specialRule && (
                <div className="rounded-md bg-[#F59E0B]/12 border border-[#F59E0B]/35 p-2 text-[#FDE68A] leading-snug">
                  <strong className="text-white">Aturan Khusus: </strong>
                  {activeProperty.specialRule}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clickable Grid of All 10 Periodic Properties */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mt-4">
          {PERIODIC_PROPERTIES.map((prop) => {
            const isSelected = prop.id === selectedPropId;
            return (
              <button
                key={prop.id}
                type="button"
                onClick={() => {
                  setSelectedPropId(prop.id);
                  if (prop.family === 'jareloba' || prop.family === 'piano') {
                    setTrendFamily(prop.family);
                  }
                }}
                className={`text-left p-2.5 rounded-lg border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#1A2036] border-[#38BDF8]'
                    : 'bg-[#090B12]/70 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="font-mono text-[9px] font-bold uppercase tracking-wide text-[#FF8733]">
                  {prop.badge}
                </div>
                <div className="text-xs font-bold text-[#F4F1EA] mt-0.5 leading-snug">
                  {prop.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Interactive Data Visualizations: AE Chart (Z=1-86), EI Chart (Z=1-20), EN Heatmap */}
      <PeriodicTrendVisualizations />

      {/* 3. Tabel Bilangan Oksidasi (Biloks) */}
      <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4">
        <h3 className="text-sm sm:text-base font-bold text-[#F4F1EA] mb-3">
          Bilangan Oksidasi (Biloks) Unsur Berdasarkan Golongan
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {BILOKS_GROUPS.map((grp) => (
            <div
              key={grp.category}
              className="rounded-xl bg-[#090B12]/80 border p-3.5"
              style={{ borderColor: `${grp.accent}40` }}
            >
              <div
                className="text-xs font-bold uppercase tracking-wide mb-2.5"
                style={{ color: grp.accent }}
              >
                {grp.category}
              </div>
              <div className="space-y-2">
                {grp.rows.map((r) => (
                  <div
                    key={r.group}
                    className="rounded-lg bg-[#141724] border border-white/8 p-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F4F1EA]">{r.group}</span>
                      <span
                        className="font-mono text-xs font-extrabold tabular-nums"
                        style={{ color: grp.accent }}
                      >
                        {r.values}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#A6A9B7] mt-0.5">{r.note}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Kaidah Oktet & Duplet + Tabel Elektron Valensi & Jumlah Ikatan Nonlogam */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Kaidah Oktet & Duplet + Penyimpangan */}
        <div className="xl:col-span-6 flex flex-col gap-4">
          <div className="rounded-xl border border-[#10B981]/35 bg-[#10121B]/82 p-4">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              <h3 className="text-sm font-bold text-[#F4F1EA]">
                Kestabilan Atom: Kaidah Oktet & Kaidah Duplet
              </h3>
            </div>
            <p className="text-xs text-[#D6D9E6] leading-relaxed">
              Atom-atom selain Gas Mulia (VIIIA) cenderung berikatan (melepas elektron, menangkap
              elektron, atau memakai pasangan elektron bersama) untuk mencapai konfigurasi elektron
              stabil seperti Gas Mulia terdekat:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
              <div className="rounded-lg bg-[#090B12]/80 border border-[#38BDF8]/30 p-3">
                <div className="font-mono text-xs font-extrabold text-[#38BDF8]">
                  Kaidah Duplet (2 e⁻ valensi)
                </div>
                <p className="text-[11px] text-[#C7CAD6] mt-1 leading-relaxed">
                  Menyerupai konfigurasi Helium (<span className="font-mono text-white">₂He : 2</span>).
                  Berlaku bagi unsur bernomor atom kecil seperti <span className="font-mono text-white">H, Li, Be</span>.
                </p>
              </div>
              <div className="rounded-lg bg-[#090B12]/80 border border-[#10B981]/30 p-3">
                <div className="font-mono text-xs font-extrabold text-[#10B981]">
                  Kaidah Oktet (8 e⁻ valensi)
                </div>
                <p className="text-[11px] text-[#C7CAD6] mt-1 leading-relaxed">
                  Menyerupai konfigurasi Gas Mulia (<span className="font-mono text-white">Ne, Ar, Kr, Xe, Rn</span>)
                  dengan 8 elektron pada kulit terluar (<span className="font-mono text-white">ns² np⁶</span>).
                </p>
              </div>
            </div>
          </div>

          {/* Penyimpangan Kaidah Oktet */}
          <div className="rounded-xl border border-[#F43F5E]/35 bg-[#10121B]/82 p-4">
            <div className="flex items-center gap-2 mb-2.5">
              <AlertTriangle className="w-4 h-4 text-[#FB7185]" />
              <h3 className="text-sm font-bold text-[#F4F1EA]">
                Penyimpangan & Kasus Khusus Kaidah Oktet (CO, BF₃, PCl₃, N₂O)
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {OCTET_EXCEPTIONS.map((ex) => (
                <div
                  key={ex.formula}
                  className="rounded-lg bg-[#090B12]/80 border border-white/10 p-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-sm font-black text-[#FB7185]">
                      {ex.formula}
                    </span>
                    <span className="text-[10px] text-[#A6A9B7]">{ex.name}</span>
                  </div>
                  <div className="font-mono text-[10px] font-bold text-[#F59E0B] mt-1">
                    {ex.type}
                  </div>
                  <div className="font-mono text-[10px] text-[#7DD3FC] mt-0.5">
                    {ex.centralElectrons}
                  </div>
                  <p className="text-[11px] text-[#C7CAD6] mt-1.5 leading-snug">
                    {ex.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Non-Metal Valence & Bond Count Table */}
        <div className="xl:col-span-6 rounded-xl border border-white/10 bg-[#10121B]/82 p-4 overflow-x-auto">
          <div className="flex items-center gap-2 mb-1">
            <Link2 className="w-4 h-4 text-[#38BDF8]" />
            <h3 className="text-sm font-bold text-[#F4F1EA]">
              Tabel Elektron Valensi & Jumlah Ikatan Unsur Nonlogam / Kovalen
            </h3>
          </div>
          <p className="text-xs text-[#A6A9B7] mb-3">
            Jumlah ikatan kovalen ideal umumnya sama dengan jumlah elektron yang masih dibutuhkan
            untuk mencapai kestabilan oktet (8) atau duplet (2).
          </p>

          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/15 font-mono text-[10px] text-[#A6A9B7]">
                <th className="py-2 pr-2">Unsur</th>
                <th className="py-2 px-2">Golongan</th>
                <th className="py-2 px-2 text-center">e⁻ Valensi</th>
                <th className="py-2 px-2 text-center">Butuh e⁻</th>
                <th className="py-2 pl-2">Jumlah Ikatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {NONMETAL_BOND_TABLE.map((row) => (
                <tr key={row.symbol} className="hover:bg-white/5">
                  <td className="py-2 pr-2 font-mono font-bold text-[#38BDF8] whitespace-nowrap">
                    {row.symbol}{' '}
                    <span className="font-sans font-normal text-[#A6A9B7]">({row.name})</span>
                  </td>
                  <td className="py-2 px-2 font-mono text-[#C7CAD6] whitespace-nowrap">
                    {row.group}
                  </td>
                  <td className="py-2 px-2 text-center font-mono font-bold text-[#F59E0B] tabular-nums">
                    {row.valence}
                  </td>
                  <td className="py-2 px-2 text-center font-mono font-bold text-[#10B981] tabular-nums">
                    {row.needed}
                  </td>
                  <td className="py-2 pl-2 text-[#F4F1EA] font-semibold">{row.bonds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
