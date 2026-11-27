import React, { useMemo, useState } from 'react';
import { ELEMENTS_LIST } from '../../engine/gameEngine';
import {
  MAIN_GROUP_RULES,
  SPU_HISTORY,
  TRANSITION_GROUP_RULES,
} from './chemistryMaterialData';
import { ScientistPortrait } from './ScientistPortrait';
import { Compass, Grid, History, Table2 } from 'lucide-react';

type BlockFilter = 'all' | 's' | 'p' | 'd' | 'f';

const BLOCK_STYLES: Record<'s' | 'p' | 'd' | 'f', { bg: string; border: string; text: string; label: string; desc: string }> = {
  s: {
    bg: 'rgba(56, 189, 248, 0.24)',
    border: '#38BDF8',
    text: '#7DD3FC',
    label: 'Blok s (Golongan IA & IIA + He)',
    desc: 'Elektron terakhir mengisi subkulit ns¹–ns². Mencakup Logam Alkali, Alkali Tanah, Hidrogen, dan Helium.',
  },
  p: {
    bg: 'rgba(16, 185, 129, 0.24)',
    border: '#10B981',
    text: '#6EE7B7',
    label: 'Blok p (Golongan IIIA – VIIIA)',
    desc: 'Elektron terakhir mengisi subkulit np¹–np⁶. Golongan utama di sisi kanan SPU (Nonlogam, Metaloid, Gas Mulia).',
  },
  d: {
    bg: 'rgba(245, 158, 11, 0.24)',
    border: '#F59E0B',
    text: '#FCD34D',
    label: 'Blok d (Golongan Transisi / IB – VIIIB)',
    desc: 'Elektron terakhir mengisi subkulit (n−1)d¹–¹⁰. Seluruhnya adalah logam transisi di bagian tengah SPU.',
  },
  f: {
    bg: 'rgba(168, 85, 247, 0.26)',
    border: '#A855F7',
    text: '#D8B4FE',
    label: 'Blok f (Transisi Dalam: Lantanida 4f & Aktinida 5f)',
    desc: 'Elektron terakhir mengisi subkulit 4f (Lantanida, Periode 6 IIIB) atau 5f (Aktinida, Periode 7 IIIB).',
  },
};

export const SubTabPeriodicSystem: React.FC = () => {
  const [activeBlock, setActiveBlock] = useState<BlockFilter>('all');

  const { gridMap, lanthanides, actinides } = useMemo(() => {
    const map: Record<string, { symbol: string; z: number; block: 's' | 'p' | 'd' | 'f' }> = {};
    const la: { symbol: string; z: number; block: 'f' }[] = [];
    const ac: { symbol: string; z: number; block: 'f' }[] = [];

    ELEMENTS_LIST.forEach((el) => {
      const blk = (el.block as 's' | 'p' | 'd' | 'f') || 's';
      if (el.atomicNumber >= 57 && el.atomicNumber <= 71) {
        la.push({ symbol: el.symbol, z: el.atomicNumber, block: 'f' });
      } else if (el.atomicNumber >= 89 && el.atomicNumber <= 103) {
        ac.push({ symbol: el.symbol, z: el.atomicNumber, block: 'f' });
      } else if (el.period && el.groupNumber) {
        map[`${el.period}-${el.groupNumber}`] = {
          symbol: el.symbol,
          z: el.atomicNumber,
          block: blk,
        };
      }
    });

    la.sort((a, b) => a.z - b.z);
    ac.sort((a, b) => a.z - b.z);
    return { gridMap: map, lanthanides: la, actinides: ac };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Sejarah Perkembangan SPU (4 Tokoh dengan Potret + Monogram Fallback) */}
      <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4">
        <div className="flex items-center gap-2 mb-3">
          <History className="w-4 h-4 text-[#FF8733]" />
          <h2 className="text-sm sm:text-base font-bold text-[#F4F1EA]">
            Sejarah Perkembangan Sistem Periodik Unsur (SPU)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SPU_HISTORY.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-[#090B12]/80 border border-white/10 p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-center gap-3">
                <ScientistPortrait scientist={item.scientist} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/8 text-[#FF8733] tabular-nums">
                      {item.era}
                    </span>
                    <h3 className="text-xs sm:text-sm font-bold text-[#F4F1EA]">
                      {item.title}
                    </h3>
                  </div>
                  <div className="text-xs text-[#C7CAD6] font-medium mt-0.5">
                    {item.scientist.name}{' '}
                    <span className="font-mono text-[10px] text-[#A6A9B7] tabular-nums">
                      ({item.scientist.years})
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#D6D9E6] leading-relaxed">{item.coreIdea}</p>

              <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                <div className="rounded-md bg-[#10B981]/10 border border-[#10B981]/25 px-2.5 py-1.5 text-[#D1FAE5]">
                  <strong className="text-[#6EE7B7]">Contoh / Bukti: </strong>
                  {item.example}
                </div>
                <div className="rounded-md bg-[#F43F5E]/10 border border-[#F43F5E]/25 px-2.5 py-1.5 text-[#FFE4E6]">
                  <strong className="text-[#FDA4AF]">Keterbatasan: </strong>
                  {item.limitation}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Peta Visual Interaktif Blok s, p, d, f + Versi Amerika vs IUPAC */}
      <div className="rounded-xl border border-[#286BFF]/35 bg-[#10121B]/85 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Grid className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm sm:text-base font-bold text-[#F4F1EA]">
              Peta Visual Blok s, p, d, f & Penomoran Golongan (Versi Amerika vs IUPAC)
            </h2>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 's', 'p', 'd', 'f'] as BlockFilter[]).map((blk) => {
              const isSelected = activeBlock === blk;
              const style = blk !== 'all' ? BLOCK_STYLES[blk] : null;
              return (
                <button
                  key={blk}
                  type="button"
                  onClick={() => setActiveBlock(blk)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#286BFF] border-[#38BDF8] text-white'
                      : 'bg-[#090B12] border-white/15 text-[#C7CAD6] hover:text-white'
                  }`}
                  style={
                    isSelected && style
                      ? { backgroundColor: style.border, color: '#09090D', borderColor: style.border }
                      : undefined
                  }
                >
                  {blk === 'all' ? 'Semua Blok' : `Blok ${blk}`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Block Description Banner */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {(['s', 'p', 'd', 'f'] as const).map((blk) => {
            const st = BLOCK_STYLES[blk];
            const isDimmed = activeBlock !== 'all' && activeBlock !== blk;
            return (
              <button
                key={blk}
                type="button"
                onClick={() => setActiveBlock(activeBlock === blk ? 'all' : blk)}
                className={`text-left rounded-lg p-2.5 border transition-all cursor-pointer ${
                  isDimmed ? 'opacity-35' : 'opacity-100'
                }`}
                style={{
                  backgroundColor: st.bg,
                  borderColor: `${st.border}66`,
                }}
              >
                <div className="font-mono text-[11px] font-extrabold" style={{ color: st.text }}>
                  {st.label}
                </div>
                <p className="text-[10px] text-[#E6E8F0] mt-1 leading-snug">{st.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Compact 18-Column Visual Block Map */}
        <div className="mt-3.5 overflow-x-auto pb-1">
          <div className="min-w-[700px]">
            {/* Group Headers: IUPAC (1-18) + US (IA-VIIIA / IB-VIIIB) */}
            <div className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1 mb-1 text-center font-mono">
              {[
                { iupac: '1', us: 'IA' },
                { iupac: '2', us: 'IIA' },
                { iupac: '3', us: 'IIIB' },
                { iupac: '4', us: 'IVB' },
                { iupac: '5', us: 'VB' },
                { iupac: '6', us: 'VIB' },
                { iupac: '7', us: 'VIIB' },
                { iupac: '8', us: 'VIIIB' },
                { iupac: '9', us: 'VIIIB' },
                { iupac: '10', us: 'VIIIB' },
                { iupac: '11', us: 'IB' },
                { iupac: '12', us: 'IIB' },
                { iupac: '13', us: 'IIIA' },
                { iupac: '14', us: 'IVA' },
                { iupac: '15', us: 'VA' },
                { iupac: '16', us: 'VIA' },
                { iupac: '17', us: 'VIIA' },
                { iupac: '18', us: 'VIIIA' },
              ].map((g) => (
                <div
                  key={g.iupac}
                  className="rounded bg-[#090B12]/80 border border-white/8 py-1 leading-tight"
                >
                  <div className="text-[9px] font-bold text-[#F4F1EA] tabular-nums">{g.iupac}</div>
                  <div className="text-[8px] text-[#FF8733]">{g.us}</div>
                </div>
              ))}
            </div>

            {/* 7 Main Periods */}
            <div className="space-y-1">
              {[1, 2, 3, 4, 5, 6, 7].map((period) => (
                <div key={period} className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1">
                  {Array.from({ length: 18 }, (_, i) => i + 1).map((group) => {
                    if (period === 6 && group === 3) {
                      const dimmed = activeBlock !== 'all' && activeBlock !== 'f';
                      return (
                        <div
                          key="la-slot"
                          className={`h-7 rounded border flex items-center justify-center font-mono text-[8px] font-bold transition-opacity ${
                            dimmed ? 'opacity-20' : 'opacity-100'
                          }`}
                          style={{
                            backgroundColor: BLOCK_STYLES.f.bg,
                            borderColor: `${BLOCK_STYLES.f.border}88`,
                            color: BLOCK_STYLES.f.text,
                          }}
                        >
                          4f
                        </div>
                      );
                    }
                    if (period === 7 && group === 3) {
                      const dimmed = activeBlock !== 'all' && activeBlock !== 'f';
                      return (
                        <div
                          key="ac-slot"
                          className={`h-7 rounded border flex items-center justify-center font-mono text-[8px] font-bold transition-opacity ${
                            dimmed ? 'opacity-20' : 'opacity-100'
                          }`}
                          style={{
                            backgroundColor: BLOCK_STYLES.f.bg,
                            borderColor: `${BLOCK_STYLES.f.border}88`,
                            color: BLOCK_STYLES.f.text,
                          }}
                        >
                          5f
                        </div>
                      );
                    }

                    const cell = gridMap[`${period}-${group}`];
                    if (!cell) return <div key={`${period}-${group}`} className="h-7" />;
                    const st = BLOCK_STYLES[cell.block];
                    const dimmed = activeBlock !== 'all' && activeBlock !== cell.block;
                    return (
                      <div
                        key={cell.z}
                        title={`${cell.symbol} (Z=${cell.z}) — Blok ${cell.block}`}
                        className={`h-7 rounded border flex flex-col items-center justify-center font-mono transition-opacity ${
                          dimmed ? 'opacity-15' : 'opacity-100'
                        }`}
                        style={{
                          backgroundColor: st.bg,
                          borderColor: `${st.border}77`,
                        }}
                      >
                        <span className="text-[10px] font-bold text-[#F4F1EA] leading-none">
                          {cell.symbol}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* f-block rows (4f Lantanida & 5f Aktinida) */}
            <div className="mt-2 space-y-1">
              {[
                { label: '4f Lantanida (P6 · IIIB)', items: lanthanides },
                { label: '5f Aktinida (P7 · IIIB)', items: actinides },
              ].map((series) => {
                const dimmed = activeBlock !== 'all' && activeBlock !== 'f';
                return (
                  <div
                    key={series.label}
                    className={`grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1 items-center transition-opacity ${
                      dimmed ? 'opacity-20' : 'opacity-100'
                    }`}
                  >
                    <div className="col-span-3 text-right pr-2 font-mono text-[9px] font-bold text-[#D8B4FE] truncate">
                      {series.label}
                    </div>
                    {series.items.map((el) => (
                      <div
                        key={el.z}
                        className="h-6 rounded border flex items-center justify-center font-mono text-[9px] font-bold text-[#F4F1EA]"
                        style={{
                          backgroundColor: BLOCK_STYLES.f.bg,
                          borderColor: `${BLOCK_STYLES.f.border}77`,
                        }}
                      >
                        {el.symbol}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Aturan Penentuan Periode & Golongan (Utama, Transisi & Transisi Dalam) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Golongan Utama (Blok s & p) */}
        <div className="xl:col-span-6 rounded-xl border border-white/10 bg-[#10121B]/82 p-4 overflow-x-auto">
          <div className="flex items-center gap-2 mb-1">
            <Table2 className="w-4 h-4 text-[#38BDF8]" />
            <h3 className="text-sm font-bold text-[#F4F1EA]">
              Golongan Utama (Golongan A — Blok s & Blok p)
            </h3>
          </div>
          <p className="text-xs text-[#A6A9B7] mb-3">
            <strong className="text-white">Periode</strong> = nomor kulit terbesar (n terbesar).{' '}
            <strong className="text-white">Golongan A</strong> = jumlah elektron pada subkulit terluar (ns + np).
          </p>

          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/15 font-mono text-[10px] text-[#A6A9B7]">
                <th className="py-1.5 pr-2">AS</th>
                <th className="py-1.5 px-2">IUPAC</th>
                <th className="py-1.5 px-2">Nama Golongan</th>
                <th className="py-1.5 px-2">Valensi</th>
                <th className="py-1.5 pl-2">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {MAIN_GROUP_RULES.map((row) => (
                <tr key={row.groupUS} className="hover:bg-white/5">
                  <td className="py-2 pr-2 font-mono font-bold text-[#FF8733]">{row.groupUS}</td>
                  <td className="py-2 px-2 font-mono text-[#F4F1EA] tabular-nums">{row.groupIUPAC}</td>
                  <td className="py-2 px-2 font-semibold text-[#F4F1EA]">{row.name}</td>
                  <td className="py-2 px-2 font-mono font-bold text-[#38BDF8] whitespace-nowrap">
                    {row.valencePattern}
                  </td>
                  <td className="py-2 pl-2 text-[11px] text-[#C7CAD6]">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-3 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 p-2.5 text-[11px] text-[#FDE68A] leading-relaxed">
            <strong>Pengecualian Penting:</strong>{' '}
            <span className="font-mono text-white">¹H (1s¹)</span> ditempatkan di atas IA tetapi
            bersifat nonlogam, sedangkan <span className="font-mono text-white">²He (1s²)</span>{' '}
            meski berakhir di blok <span className="font-mono">s²</span> berada di{' '}
            <strong>Golongan VIIIA (Gas Mulia)</strong> karena kulit K sudah penuh stabil (duplet).
          </div>
        </div>

        {/* Golongan Transisi (Blok d) & Transisi Dalam (Blok f) */}
        <div className="xl:col-span-6 flex flex-col gap-4">
          <div className="rounded-xl border border-white/10 bg-[#10121B]/82 p-4 overflow-x-auto">
            <div className="flex items-center gap-2 mb-1">
              <Compass className="w-4 h-4 text-[#F59E0B]" />
              <h3 className="text-sm font-bold text-[#F4F1EA]">
                Golongan Transisi (Golongan B — Blok d)
              </h3>
            </div>
            <p className="text-xs text-[#A6A9B7] mb-3">
              Pola konfigurasi akhir <span className="font-mono text-white">nsˣ (n−1)dᶻ</span>.
              Periode = <span className="font-mono text-white">n</span>. Golongan ditentukan oleh{' '}
              <span className="font-mono text-[#F59E0B]">x + z</span> dengan aturan khusus untuk jumlah 9, 10, 11, dan 12:
            </p>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/15 font-mono text-[10px] text-[#A6A9B7]">
                  <th className="py-1.5 pr-2 text-center">x + z</th>
                  <th className="py-1.5 px-2">Pola Akhir</th>
                  <th className="py-1.5 px-2">Versi AS</th>
                  <th className="py-1.5 pl-2 text-center">IUPAC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 font-mono tabular-nums">
                {TRANSITION_GROUP_RULES.map((row) => {
                  const isSpecial = ['9', '10', '11', '12'].includes(row.sumXZ);
                  return (
                    <tr
                      key={row.sumXZ}
                      className={isSpecial ? 'bg-[#F59E0B]/8' : 'hover:bg-white/5'}
                    >
                      <td className="py-1.5 pr-2 text-center font-bold text-[#F59E0B]">
                        {row.sumXZ}
                      </td>
                      <td className="py-1.5 px-2 text-[#D6D9E6]">{row.pattern}</td>
                      <td className="py-1.5 px-2 font-bold text-[#F4F1EA]">{row.groupUS}</td>
                      <td className="py-1.5 pl-2 text-center text-[#38BDF8] font-bold">
                        {row.groupIUPAC}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Transisi Dalam (4f Lantanida & 5f Aktinida) */}
          <div className="rounded-xl border border-[#A855F7]/35 bg-[#10121B]/82 p-4">
            <h3 className="text-sm font-bold text-[#D8B4FE] mb-2">
              Golongan Transisi Dalam (Blok f)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-[#090B12]/80 border border-[#A855F7]/30 p-3">
                <div className="font-mono font-bold text-[#D8B4FE]">Deret Lantanida (4f)</div>
                <p className="text-[#C7CAD6] mt-1 leading-relaxed">
                  Konfigurasi berakhir di subkulit <span className="font-mono text-white">4f</span>{' '}
                  (Z = 57–71). Semuanya menempati{' '}
                  <strong className="text-white">Periode 6, Golongan IIIB (IUPAC 3)</strong>.
                </p>
              </div>
              <div className="rounded-lg bg-[#090B12]/80 border border-[#A855F7]/30 p-3">
                <div className="font-mono font-bold text-[#D8B4FE]">Deret Aktinida (5f)</div>
                <p className="text-[#C7CAD6] mt-1 leading-relaxed">
                  Konfigurasi berakhir di subkulit <span className="font-mono text-white">5f</span>{' '}
                  (Z = 89–103). Semuanya menempati{' '}
                  <strong className="text-white">Periode 7, Golongan IIIB (IUPAC 3)</strong>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
