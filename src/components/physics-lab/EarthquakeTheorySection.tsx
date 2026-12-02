import React, { useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  ExternalLink,
  Layers,
  ShieldCheck,
  Waves,
} from 'lucide-react';
import {
  SOIL_SPECS,
  SoilType,
  computeEpicenterDistanceKm,
  computeMagnitudeEnergyRatio,
  computeResponseSpectrumCurve,
} from './earthquakePhysics';

export interface EarthquakeTheorySectionProps {
  liveEarthquakeFreqHz?: number;
  liveBuildingAFreqHz?: number;
  liveBuildingBFreqHz?: number;
  liveSoil?: SoilType;
  liveMw?: number;
}

type TheoryTabId = 'waves' | 'resonance' | 'retrofit' | 'calculator';

const MMI_ROWS = [
  { mmi: 'I–III', pga: '< 0.014 g', feel: 'Tidak terasa hingga getaran halus di dalam rumah', color: '#38BDF8' },
  { mmi: 'IV–V', pga: '0.014 – 0.092 g', feel: 'Jendela bergetar, benda gantung berayun kuat', color: '#34D399' },
  { mmi: 'VI–VII', pga: '0.092 – 0.34 g', feel: 'Sulit berdiri, plester retak, bata tanpa tulangan rusak', color: '#FACC15' },
  { mmi: 'VIII–IX', pga: '0.34 – 1.24 g', feel: 'Kerusakan parah, struktur konvensional runtuh, likuifaksi', color: '#F97316' },
  { mmi: 'X–XII', pga: '> 1.24 g', feel: 'Kehancuran masif, rel melengkung, tanah terbelah', color: '#FB7185' },
];

const CREDIBLE_REFERENCES = [
  {
    source: 'USGS Earthquake Hazards Program',
    title: 'The Science of Earthquakes — Seismic Waves, Magnitude & ShakeMap MMI',
    note: 'Dokumentasi resmi United States Geological Survey tentang gelombang P/S/Permukaan, PGA, dan skala intensitas.',
    url: 'https://www.usgs.gov/programs/earthquake-hazards/science-earthquakes',
    badge: 'USGS',
  },
  {
    source: 'Anil K. Chopra (2017) · Pearson',
    title: 'Dynamics of Structures: Theory and Applications to Earthquake Engineering (5th Ed.)',
    note: 'Buku teks standar global dinamika struktur MDOF (M ü + C u̇ + K u = −M ü_g), spektrum respons, dan isolasi dasar.',
    url: 'https://www.pearson.com/en-us/subject-catalog/p/dynamics-of-structures/P200000003283',
    badge: 'TEXTBOOK',
  },
  {
    source: 'Practical Engineering (YouTube)',
    title: 'How Do Tuned Mass Dampers Work? (Taipei 101 & Skyscraper Damping)',
    note: 'Demonstrasi eksperimental mekanisme bandul 660 ton anti-fase dalam meredam resonansi gedung pencakar langit.',
    url: 'https://www.youtube.com/results?search_query=Practical+Engineering+Tuned+Mass+Damper',
    badge: 'VIDEO',
  },
  {
    source: 'Practical Engineering (YouTube)',
    title: 'What Is Soil Liquefaction? (Pore Water Pressure & Bearing Failure)',
    note: 'Demonstrasi tangki pasir jenuh air menjelaskan bagaimana gempa kuat membuat fondasi amblas & miring.',
    url: 'https://www.youtube.com/results?search_query=Practical+Engineering+Soil+Liquefaction',
    badge: 'VIDEO',
  },
  {
    source: 'BMKG Indonesia',
    title: 'Skala Intensitas Gempa Bumi (MMI & SIG-BMKG) serta Mitigasi Gempa Nusantara',
    note: 'Panduan resmi Badan Meteorologi, Klimatologi, dan Geofisika terkait skala intensitas dan peringatan dini.',
    url: 'https://www.bmkg.go.id/',
    badge: 'BMKG',
  },
];

export const EarthquakeTheorySection: React.FC<EarthquakeTheorySectionProps> = ({
  liveEarthquakeFreqHz = 1.05,
  liveBuildingAFreqHz = 1.0,
  liveBuildingBFreqHz = 0.41,
  liveSoil = 'soft-soil',
  liveMw = 7.4,
}) => {
  const [activeTab, setActiveTab] = useState<TheoryTabId>('waves');

  // Tab 2 local soil override (defaults to live simulator soil)
  const [spectrumSoilOverride, setSpectrumSoilOverride] = useState<SoilType | null>(null);
  const effectiveSpectrumSoil = spectrumSoilOverride ?? liveSoil;

  // Tab 4 Seismology Calculators state
  const [calcFloors, setCalcFloors] = useState<number>(10);
  const [calcM1, setCalcM1] = useState<number>(6.0);
  const [calcM2, setCalcM2] = useState<number>(8.0);
  const [calcSpDelay, setCalcSpDelay] = useState<number>(12.0);

  const spectrumCurve = useMemo(
    () => computeResponseSpectrumCurve(effectiveSpectrumSoil, liveMw, 0.05),
    [effectiveSpectrumSoil, liveMw]
  );

  const maxSa = useMemo(
    () => Math.max(1.2, ...spectrumCurve.map((p) => p.saG)) * 1.12,
    [spectrumCurve]
  );

  const energyCalc = useMemo(() => computeMagnitudeEnergyRatio(calcM1, calcM2), [calcM1, calcM2]);
  const epicenterKm = useMemo(() => computeEpicenterDistanceKm(calcSpDelay), [calcSpDelay]);
  const calcNaturalHz = 10 / Math.max(1, calcFloors);
  const calcPeriodSec = 0.1 * calcFloors;

  const tabs: Array<{ id: TheoryTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'waves', label: '1. Gelombang & Skala Mw/MMI', icon: Waves },
    { id: 'resonance', label: '2. Fisika Resonansi & Spektrum', icon: Activity },
    { id: 'retrofit', label: '3. Teknologi Tahan Gempa', icon: ShieldCheck },
    { id: 'calculator', label: '4. Kalkulator & Referensi', icon: Calculator },
  ];

  // SVG Response Spectrum helper coordinates
  const svgW = 540;
  const svgH = 215;
  const padL = 46;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const freqToX = (f: number) => padL + ((Math.max(0.2, Math.min(5.0, f)) - 0.2) / 4.8) * plotW;
  const saToY = (sa: number) => padT + plotH - (Math.min(maxSa, Math.max(0, sa)) / maxSa) * plotH;

  const spectrumPath = spectrumCurve
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${freqToX(pt.freqHz).toFixed(1)} ${saToY(pt.saG).toFixed(1)}`)
    .join(' ');
  const spectrumAreaPath = `${spectrumPath} L ${freqToX(5.0).toFixed(1)} ${(padT + plotH).toFixed(
    1
  )} L ${freqToX(0.2).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  return (
    <div className="space-y-4">
      {/* 4-Tab Navigation Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors border ${
                active
                  ? 'bg-[#F59E0B]/20 text-[#FDE68A] border-[#F59E0B]/60'
                  : 'bg-slate-950/65 text-[#94A3B8] border-white/10 hover:text-white hover:border-white/25'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Seismic Waves & Magnitude Scales */}
      {activeTab === 'waves' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {/* P-Wave */}
            <div className="rounded-xl bg-slate-950/80 border border-[#38BDF8]/35 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-[#38BDF8]">Gelombang P (Primer)</span>
                <span className="font-mono text-[10.5px] text-[#7DD3FC]">6–8 km/s</span>
              </div>
              <svg viewBox="0 0 200 58" className="w-full h-14 rounded-lg bg-slate-900/80">
                {[14, 24, 34, 48, 66, 86, 102, 114, 124, 134, 148, 166, 184].map((x, idx) => (
                  <line
                    key={idx}
                    x1={x}
                    y1={10}
                    x2={x}
                    y2={48}
                    stroke={idx >= 6 && idx <= 9 ? '#38BDF8' : '#475569'}
                    strokeWidth={idx >= 6 && idx <= 9 ? 2.5 : 1.4}
                  />
                ))}
                <line x1="25" y1="29" x2="170" y2="29" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="3 3" />
                <polygon points="178,29 168,24 168,34" fill="#38BDF8" />
                <text x="100" y="54" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                  Kompresi-Regangan Searah Rambat
                </text>
              </svg>
              <p className="text-[11px] text-[#CBD5E1] leading-snug">
                Tiba paling pertama (peringatan dini). Merambat di padat &amp; cair; getaran tekan-tarik longitudinal.
              </p>
            </div>

            {/* S-Wave */}
            <div className="rounded-xl bg-slate-950/80 border border-[#F59E0B]/35 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-[#F59E0B]">Gelombang S (Sekunder)</span>
                <span className="font-mono text-[10.5px] text-[#FDE68A]">3.5–4.5 km/s</span>
              </div>
              <svg viewBox="0 0 200 58" className="w-full h-14 rounded-lg bg-slate-900/80">
                <path
                  d="M 10 29 Q 30 7, 50 29 T 90 29 T 130 29 T 170 29 T 194 29"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.4"
                />
                <line x1="90" y1="14" x2="90" y2="44" stroke="#FDE68A" strokeWidth="1.6" />
                <polygon points="90,10 86,16 94,16" fill="#FDE68A" />
                <polygon points="90,48 86,42 94,42" fill="#FDE68A" />
                <text x="100" y="54" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                  Geser Transversal Tegak Lurus
                </text>
              </svg>
              <p className="text-[11px] text-[#CBD5E1] leading-snug">
                Tiba setelah jeda t_S − t_P. Hanya merambat di padatan; gaya geser horizontal utamanya merobohkan kolom.
              </p>
            </div>

            {/* Rayleigh Wave */}
            <div className="rounded-xl bg-slate-950/80 border border-[#FB7185]/35 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-[#FB7185]">Gelombang Rayleigh</span>
                <span className="font-mono text-[10.5px] text-[#FDA4AF]">~2.8–3.2 km/s</span>
              </div>
              <svg viewBox="0 0 200 58" className="w-full h-14 rounded-lg bg-slate-900/80">
                <path
                  d="M 8 28 Q 34 10, 60 28 T 112 28 T 164 28 T 196 28"
                  fill="none"
                  stroke="#FB7185"
                  strokeWidth="2.2"
                />
                <ellipse cx="60" cy="28" rx="11" ry="15" fill="none" stroke="#FDA4AF" strokeWidth="1.4" strokeDasharray="3 2" />
                <ellipse cx="138" cy="28" rx="11" ry="15" fill="none" stroke="#FDA4AF" strokeWidth="1.4" strokeDasharray="3 2" />
                <text x="100" y="54" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                  Gulungan Elips Vertikal + Horizontal
                </text>
              </svg>
              <p className="text-[11px] text-[#CBD5E1] leading-snug">
                Menggulung tanah seperti ombak laut (elliptical retrograde). Sangat destruktif pada gedung tinggi periode panjang.
              </p>
            </div>

            {/* Love Wave */}
            <div className="rounded-xl bg-slate-950/80 border border-[#A78BFA]/35 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-[#A78BFA]">Gelombang Love</span>
                <span className="font-mono text-[10.5px] text-[#DDD6FE]">~3.0–3.8 km/s</span>
              </div>
              <svg viewBox="0 0 200 58" className="w-full h-14 rounded-lg bg-slate-900/80">
                <path
                  d="M 10 20 C 40 8, 70 46, 100 28 C 130 10, 160 46, 190 24"
                  fill="none"
                  stroke="#A78BFA"
                  strokeWidth="2.4"
                />
                <path
                  d="M 10 34 C 40 22, 70 54, 100 40 C 130 22, 160 54, 190 36"
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth="1.4"
                  strokeDasharray="4 2"
                />
                <text x="100" y="54" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                  Geser Horizontal Menyamping (Ular)
                </text>
              </svg>
              <p className="text-[11px] text-[#CBD5E1] leading-snug">
                Gelombang permukaan paling cepat dengan guncangan murni menyamping yang merobek fondasi bangunan.
              </p>
            </div>
          </div>

          {/* Logarithmic Magnitude Scaling + MMI Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-2.5">
              <div className="font-display text-xs font-bold text-[#F4F1EA]">
                Skala Logaritmik Magnitudo Momen (Mw)
              </div>
              <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                Kenaikan <span className="font-mono font-bold text-[#F59E0B]">+1.0 Mw</span> berarti{' '}
                <strong className="text-[#38BDF8]">10× amplitudo seismogram</strong> dan melepaskan{' '}
                <strong className="text-[#FB7185]">≈ 31.6× energi radiasi</strong> (10¹·⁵). Selisih +2.0 Mw ={' '}
                <span className="font-mono font-bold text-[#FDE68A]">1.000× energi</span>!
              </p>
              <div className="space-y-1.5 font-mono text-[11px]">
                {[
                  { mw: 'Mw 5.0', bar: 8, energy: '1× (Referensi ~2×10¹² J)' },
                  { mw: 'Mw 6.0', bar: 24, energy: '31.6× energi Mw 5' },
                  { mw: 'Mw 7.0', bar: 52, energy: '1.000× energi Mw 5' },
                  { mw: 'Mw 8.0', bar: 78, energy: '31.600× energi Mw 5' },
                  { mw: 'Mw 9.0', bar: 100, energy: '1.000.000× energi Mw 5 (Tohoku)' },
                ].map((row) => (
                  <div key={row.mw} className="space-y-0.5">
                    <div className="flex justify-between text-[#CBD5E1]">
                      <span className="font-bold text-[#F4F1EA]">{row.mw}</span>
                      <span className="text-[#94A3B8]">{row.energy}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#F59E0B] to-[#FB7185]"
                        style={{ width: `${row.bar}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-slate-950/80 border border-white/10 p-3.5 overflow-x-auto">
              <div className="font-display text-xs font-bold text-[#F4F1EA] mb-2">
                Konversi PGA (g) ke Skala Intensitas MMI (I–XII · USGS/BMKG)
              </div>
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="border-b border-white/12 text-[#94A3B8] font-mono">
                    <th className="py-1.5 pr-3">MMI</th>
                    <th className="py-1.5 pr-3">Rentang PGA</th>
                    <th className="py-1.5">Dampak di Lapangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 text-[#CBD5E1]">
                  {MMI_ROWS.map((row) => (
                    <tr key={row.mmi}>
                      <td className="py-2 pr-3 font-mono font-bold" style={{ color: row.color }}>
                        {row.mmi}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[#F4F1EA] whitespace-nowrap">{row.pga}</td>
                      <td className="py-2">{row.feel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Resonance Physics & Interactive Response Spectrum */}
      {activeTab === 'resonance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 rounded-xl bg-slate-950/85 border border-white/10 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-xs font-bold text-[#F4F1EA]">
                Kurva Response Spectrum (Sa vs. Frekuensi) — {SOIL_SPECS[effectiveSpectrumSoil].shortLabel}
              </div>
              <div className="flex items-center gap-1">
                {(['bedrock', 'soft-soil', 'liquefaction'] as SoilType[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpectrumSoilOverride(s)}
                    className={`px-2 py-0.5 rounded text-[10.5px] font-mono cursor-pointer border transition-colors ${
                      effectiveSpectrumSoil === s
                        ? 'bg-[#F59E0B]/20 text-[#FDE68A] border-[#F59E0B]/60'
                        : 'bg-slate-900 text-[#94A3B8] border-white/10 hover:text-white'
                    }`}
                  >
                    {SOIL_SPECS[s].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto block">
              <defs>
                <linearGradient id="eqSpecFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Gridlines */}
              {[0.25, 0.5, 0.75, 1.0].map((frac) => {
                const y = padT + plotH * (1 - frac);
                return (
                  <g key={frac}>
                    <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="rgba(148,163,184,0.14)" />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      {(maxSa * frac).toFixed(1)}g
                    </text>
                  </g>
                );
              })}

              {[0.5, 1.0, 2.0, 3.0, 4.0, 5.0].map((f) => {
                const x = freqToX(f);
                return (
                  <g key={f}>
                    <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="rgba(148,163,184,0.1)" />
                    <text
                      x={x}
                      y={svgH - 12}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      {f.toFixed(1)} Hz
                    </text>
                  </g>
                );
              })}

              {/* Axes */}
              <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#64748B" strokeWidth="1.4" />
              <line
                x1={padL}
                y1={padT + plotH}
                x2={svgW - padR}
                y2={padT + plotH}
                stroke="#64748B"
                strokeWidth="1.4"
              />

              {/* Response Spectrum Area & Line */}
              <path d={spectrumAreaPath} fill="url(#eqSpecFill)" />
              <path d={spectrumPath} fill="none" stroke="#F59E0B" strokeWidth="2.5" />

              {/* Building A Natural Frequency Marker */}
              <line
                x1={freqToX(liveBuildingAFreqHz)}
                y1={padT}
                x2={freqToX(liveBuildingAFreqHz)}
                y2={padT + plotH}
                stroke="#38BDF8"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
              <text
                x={freqToX(liveBuildingAFreqHz) + 4}
                y={padT + 14}
                fill="#38BDF8"
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
              >
                fn A ({liveBuildingAFreqHz.toFixed(2)} Hz)
              </text>

              {/* Building B Natural Frequency Marker */}
              <line
                x1={freqToX(liveBuildingBFreqHz)}
                y1={padT}
                x2={freqToX(liveBuildingBFreqHz)}
                y2={padT + plotH}
                stroke="#34D399"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
              <text
                x={freqToX(liveBuildingBFreqHz) + 4}
                y={padT + 28}
                fill="#34D399"
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
              >
                fn B ({liveBuildingBFreqHz.toFixed(2)} Hz)
              </text>

              {/* Current Earthquake Excitation Frequency Marker */}
              <line
                x1={freqToX(liveEarthquakeFreqHz)}
                y1={padT}
                x2={freqToX(liveEarthquakeFreqHz)}
                y2={padT + plotH}
                stroke="#FB7185"
                strokeWidth="2.2"
              />
              <circle cx={freqToX(liveEarthquakeFreqHz)} cy={padT + plotH} r="4" fill="#FB7185" />
              <text
                x={Math.min(svgW - 86, Math.max(padL + 6, freqToX(liveEarthquakeFreqHz) + 5))}
                y={padT + plotH - 8}
                fill="#FB7185"
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
              >
                f gempa ({liveEarthquakeFreqHz.toFixed(2)} Hz)
              </text>
            </svg>
          </div>

          <div className="lg:col-span-5 space-y-2.5 text-xs text-[#CBD5E1]">
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-1.5">
              <div className="font-display font-bold text-[#F4F1EA]">
                Aturan Emas Frekuensi Alami: fn ≈ 10 / N (Hz)
              </div>
              <p className="leading-relaxed text-[11.5px]">
                Setiap gedung adalah osilator pegas-massa dengan periode alami{' '}
                <span className="font-mono text-[#38BDF8]">T₁ ≈ 0.1 × N</span> detik. Gedung pendek 2 lantai bergetar
                cepat (<span className="font-mono">~5.0 Hz</span>), sedangkan gedung 10 lantai berayun lambat (
                <span className="font-mono">~1.0 Hz</span>).
              </p>
            </div>

            <div className="rounded-xl bg-slate-950/80 border border-[#F59E0B]/35 p-3.5 space-y-1.5">
              <div className="font-display font-bold text-[#FDE68A]">
                Tragedi Resonansi Mexico City 1985 (Mw 8.0)
              </div>
              <p className="leading-relaxed text-[11.5px]">
                Meskipun episentrum berjarak 350 km, cekungan tanah lunak bekas danau kuno memperkuat gelombang
                berfrekuensi rendah (<span className="font-mono text-[#F59E0B]">0.5–1.1 Hz</span>). Bangunan rendah
                (1–3 lantai) dan sangat tinggi banyak yang selamat, sementara gedung 6–15 lantai mengalami{' '}
                <strong>resonansi hebat</strong> hingga runtuh.
              </p>
            </div>

            <div className="rounded-xl bg-slate-950/80 border border-[#34D399]/35 p-3.5 space-y-1.5">
              <div className="font-display font-bold text-[#34D399]">
                Mengapa Base Isolation Menggeser fn ke Kiri?
              </div>
              <p className="leading-relaxed text-[11.5px]">
                Bantalan karet-timbal fleksibel menurunkan frekuensi alami gedung ke{' '}
                <span className="font-mono text-[#34D399]">~0.4 Hz</span>—keluar dari puncak energi gempa tanah keras
                maupun tanah sedang!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Modern Earthquake-Resistant Technologies */}
      {activeTab === 'retrofit' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Base Isolation */}
          <div className="rounded-xl bg-slate-950/80 border border-[#38BDF8]/35 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#38BDF8]">1. Base Isolation</span>
              <span className="font-mono text-[11px] font-bold text-[#34D399]">−60% s/d −80% Gaya Geser</span>
            </div>
            <svg viewBox="0 0 220 96" className="w-full h-24 rounded-lg bg-slate-900/80">
              <rect x="20" y="76" width="180" height="14" rx="2" fill="#334155" />
              {/* Sheared elastomeric isolators */}
              <polygon points="52,76 74,76 86,54 64,54" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.8" />
              <line x1="56" y1="68" x2="78" y2="68" stroke="#F59E0B" strokeWidth="2" />
              <line x1="60" y1="61" x2="82" y2="61" stroke="#F59E0B" strokeWidth="2" />
              <polygon points="134,76 156,76 168,54 146,54" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.8" />
              <line x1="138" y1="68" x2="160" y2="68" stroke="#F59E0B" strokeWidth="2" />
              <line x1="142" y1="61" x2="164" y2="61" stroke="#F59E0B" strokeWidth="2" />
              {/* Calm upper building */}
              <rect x="58" y="14" width="116" height="40" rx="2" fill="#1E293B" stroke="#34D399" strokeWidth="2" />
              <text x="116" y="38" textAnchor="middle" fill="#34D399" fontSize="10" fontFamily="monospace">
                Struktur Stabil
              </text>
              <text x="110" y="86" textAnchor="middle" fill="#F59E0B" fontSize="8.5" fontFamily="monospace">
                ← Tanah Bergeser →
              </text>
            </svg>
            <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
              Memisahkan fondasi dari struktur atas menggunakan bantalan <strong>Lead-Rubber Bearing (LRB)</strong>.
              Bantalan menyerap pergeseran horizontal tanah dan mendisipasi energi lewat inti timbal, sehingga gedung di
              atasnya bergerak pelan seperti benda tegar.
            </p>
          </div>

          {/* Cross-Bracing & Shear Walls */}
          <div className="rounded-xl bg-slate-950/80 border border-[#F59E0B]/35 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#F59E0B]">2. Cross-Bracing (X-Brace)</span>
              <span className="font-mono text-[11px] font-bold text-[#34D399]">−35% s/d −55% Drift</span>
            </div>
            <svg viewBox="0 0 220 96" className="w-full h-24 rounded-lg bg-slate-900/80">
              <rect x="65" y="14" width="90" height="72" fill="none" stroke="#94A3B8" strokeWidth="2.5" />
              <line x1="65" y1="50" x2="155" y2="50" stroke="#94A3B8" strokeWidth="2" />
              {/* Steel X diagonals */}
              <line x1="65" y1="14" x2="155" y2="50" stroke="#38BDF8" strokeWidth="2.2" />
              <line x1="155" y1="14" x2="65" y2="50" stroke="#38BDF8" strokeWidth="2.2" />
              <line x1="65" y1="50" x2="155" y2="86" stroke="#F59E0B" strokeWidth="2.2" />
              <line x1="155" y1="50" x2="65" y2="86" stroke="#F59E0B" strokeWidth="2.2" />
              <text x="110" y="94" textAnchor="middle" fill="#CBD5E1" fontSize="8.5" fontFamily="monospace">
                Triangulasi Gaya Tarik &amp; Tekan
              </text>
            </svg>
            <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
              Batang baja diagonal membentuk rangka segitiga kaku yang menyalurkan gaya geser lateral langsung ke fondasi.
              Sangat efektif mencegah keruntuhan <em>soft-story</em> (lantai dasar ambruk) serta meningkatkan kekakuan
              struktur.
            </p>
          </div>

          {/* Tuned Mass Damper (Taipei 101) */}
          <div className="rounded-xl bg-slate-950/80 border border-[#FACC15]/40 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#FACC15]">3. Tuned Mass Damper (TMD)</span>
              <span className="font-mono text-[11px] font-bold text-[#34D399]">−35% s/d −50% Resonansi</span>
            </div>
            <svg viewBox="0 0 220 96" className="w-full h-24 rounded-lg bg-slate-900/80">
              <rect x="62" y="10" width="96" height="76" fill="none" stroke="#64748B" strokeWidth="2" />
              <line x1="100" y1="12" x2="128" y2="54" stroke="#E2E8F0" strokeWidth="1.8" />
              <line x1="120" y1="12" x2="128" y2="54" stroke="#E2E8F0" strokeWidth="1.8" />
              <line x1="64" y1="54" x2="112" y2="54" stroke="#38BDF8" strokeWidth="2.5" />
              <line x1="144" y1="54" x2="156" y2="54" stroke="#38BDF8" strokeWidth="2.5" />
              <circle cx="128" cy="54" r="15" fill="#EAB308" stroke="#FEF08A" strokeWidth="2" />
              <text x="128" y="57" textAnchor="middle" fill="#0F172A" fontSize="8.5" fontWeight="700" fontFamily="monospace">
                660t
              </text>
              <text x="110" y="94" textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="monospace">
                Ayunan Anti-Fase · Taipei 101
              </text>
            </svg>
            <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
              Terinspirasi <strong>Taipei 101</strong> (bola baja emas <strong>660 ton</strong> di lantai 87–92). Bandul
              disetel mendekati frekuensi alami gedung sehingga saat gedung bergoyang ke kanan, bandul tertinggal &amp;
              menarik ke kiri—menyerap energi kinetik lewat piston hidrolik.
            </p>
          </div>
        </div>
      )}

      {/* TAB 4: Live Seismology Calculators & Credible References */}
      {activeTab === 'calculator' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
            {/* Calc 1: Building Natural Frequency */}
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#38BDF8]">
                <Layers className="w-4 h-4" />
                <span>Frekuensi Alami Gedung (fn)</span>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-[#CBD5E1]">
                  <span>Jumlah Lantai (N)</span>
                  <strong className="text-[#38BDF8]">{calcFloors} Lantai</strong>
                </div>
                <input
                  type="range"
                  min={2}
                  max={60}
                  step={1}
                  value={calcFloors}
                  onChange={(e) => setCalcFloors(Number(e.target.value))}
                  className="w-full accent-[#38BDF8]"
                />
              </div>
              <div className="rounded-lg bg-slate-900/90 border border-white/10 p-2.5 font-mono text-xs space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">fn ≈ 10 / N</span>
                  <span className="font-bold text-[#38BDF8]">{calcNaturalHz.toFixed(2)} Hz</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Periode T₁ ≈ 0.1·N</span>
                  <span className="font-bold text-[#F4F1EA]">{calcPeriodSec.toFixed(2)} detik</span>
                </div>
              </div>
            </div>

            {/* Calc 2: Magnitude Energy Ratio */}
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F59E0B]">
                <Activity className="w-4 h-4" />
                <span>Rasio Energi Gempa (31.6^ΔM)</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-[11px] font-mono text-[#CBD5E1]">
                  <span>Mw 1: {calcM1.toFixed(1)}</span>
                  <input
                    type="range"
                    min={4.0}
                    max={9.0}
                    step={0.1}
                    value={calcM1}
                    onChange={(e) => setCalcM1(Number(e.target.value))}
                    className="w-full accent-[#F59E0B]"
                  />
                </label>
                <label className="space-y-1 text-[11px] font-mono text-[#CBD5E1]">
                  <span>Mw 2: {calcM2.toFixed(1)}</span>
                  <input
                    type="range"
                    min={4.0}
                    max={9.0}
                    step={0.1}
                    value={calcM2}
                    onChange={(e) => setCalcM2(Number(e.target.value))}
                    className="w-full accent-[#FB7185]"
                  />
                </label>
              </div>
              <div className="rounded-lg bg-slate-900/90 border border-white/10 p-2.5 font-mono text-xs space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Amplitudo (10^ΔM)</span>
                  <span className="font-bold text-[#F59E0B]">
                    {energyCalc.amplitudeRatio >= 1000
                      ? `${Math.round(energyCalc.amplitudeRatio).toLocaleString('id-ID')}×`
                      : `${energyCalc.amplitudeRatio.toFixed(2)}×`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Energi (31.6^ΔM)</span>
                  <span className="font-bold text-[#FB7185]">
                    {energyCalc.energyRatio >= 1000
                      ? `${Math.round(energyCalc.energyRatio).toLocaleString('id-ID')}×`
                      : `${energyCalc.energyRatio.toFixed(1)}×`}
                  </span>
                </div>
              </div>
            </div>

            {/* Calc 3: Epicenter Distance from S-P Delay */}
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-[#34D399]">
                <Waves className="w-4 h-4" />
                <span>Jarak Episentrum (Waktu S − P)</span>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-[#CBD5E1]">
                  <span>Selisih Δt (t_S − t_P)</span>
                  <strong className="text-[#34D399]">{calcSpDelay.toFixed(1)} detik</strong>
                </div>
                <input
                  type="range"
                  min={1}
                  max={60}
                  step={0.5}
                  value={calcSpDelay}
                  onChange={(e) => setCalcSpDelay(Number(e.target.value))}
                  className="w-full accent-[#34D399]"
                />
              </div>
              <div className="rounded-lg bg-slate-900/90 border border-white/10 p-2.5 font-mono text-xs space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">d ≈ 8.4 · Δt_S-P</span>
                  <span className="font-bold text-[#34D399]">{epicenterKm.toFixed(1)} km</span>
                </div>
                <div className="text-[10px] text-[#94A3B8]">Asumsi kerak v_P = 6.0 km/s · v_S = 3.5 km/s</div>
              </div>
            </div>
          </div>

          {/* Clickable Credible References */}
          <div className="space-y-2">
            <div className="font-display text-xs font-bold text-[#F4F1EA]">
              Referensi Ilmiah &amp; Sumber Teknik Kegempaan Kredibel
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {CREDIBLE_REFERENCES.map((ref) => (
                <a
                  key={ref.title}
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-xl bg-slate-950/80 border border-white/10 hover:border-[#F59E0B]/55 p-3 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-[10.5px] font-mono">
                      <span className="font-bold text-[#F59E0B]">{ref.badge}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-[#94A3B8] truncate">{ref.source}</span>
                    </div>
                    <div className="font-display text-xs font-bold text-[#F4F1EA] group-hover:text-[#FDE68A] transition-colors">
                      {ref.title}
                    </div>
                    <p className="text-[11px] text-[#94A3B8] leading-snug">{ref.note}</p>
                  </div>
                  <ExternalLink className="w-4 h-4 shrink-0 text-[#64748B] group-hover:text-[#F59E0B] mt-0.5" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
