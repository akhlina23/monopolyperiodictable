import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  ExternalLink,
  Radio,
  Waves,
} from 'lucide-react';
import {
  computeRayleighExceedance,
  computeRayleighWavePdf,
  computeWaveCalculator,
} from './oceanWavePhysics';

export interface WaveReferenceItem {
  id: string;
  title: string;
  authors: string;
  year: string;
  venue: string;
  summary: string;
  url: string;
  kind: 'video' | 'paper' | 'report';
}

export const WAVE_SCIENTIFIC_REFERENCES: WaveReferenceItem[] = [
  {
    id: 'veritasium-rogue-wave',
    title: 'Scientists Said This Wave Was Impossible',
    authors: 'Veritasium (Derek Muller)',
    year: '2026',
    venue: 'YouTube Science Documentary',
    summary:
      'Mengupas sejarah pelaut Jules Dumont d’Urville (1829), sensor laser Draupner 1995 (25,6 m), survei radar satelit ESA MaxWave, eksperimen tangki gelombang Crossing Seas, hingga fisika Soliton & Benjamin–Feir.',
    url: 'https://www.youtube.com/watch?v=WbM7GP7QoEM',
    kind: 'video',
  },
  {
    id: 'haver-2004-draupner',
    title: 'A Possible Freak Wave Event Measured at the Draupner Jacket January 1 1995',
    authors: 'Sverre Haver (Statoil)',
    year: '2004',
    venue: 'Rogue Waves Workshop, IFREMER Brest',
    summary:
      'Rekaman instrumen laser resmi pertama di dunia atas Rogue Wave setinggi 25,6 m (puncak +18,5 m di tengah Hs = 11,9 m) yang menghantam anjungan gas Draupner di Laut Utara.',
    url: 'https://www.ifremer.fr/web-com/stw2004/rw/fullpapers/walk_on_haver.pdf',
    kind: 'paper',
  },
  {
    id: 'mcallister-2019-jfm',
    title: 'Laboratory recreation of the Draupner wave and the role of breaking in crossing seas',
    authors: 'M. L. McAllister, S. Draycott, T. A. A. Adcock, P. H. Taylor & T. S. van den Bremer',
    year: '2019',
    venue: 'Journal of Fluid Mechanics, Vol. 860, pp. 767–786',
    summary:
      'Eksperimen tangki melingkar Universitas Oxford & Edinburgh yang membuktikan dua gelombang bersilangan sudut besar (±45°–120°) menekan batas pecah gelombang sehingga membentuk dinding Draupner raksasa.',
    url: 'https://doi.org/10.1017/jfm.2018.886',
    kind: 'paper',
  },
  {
    id: 'esa-maxwave-2000',
    title: 'Rogue Waves — Forecast and Impact on Marine Structures (MaxWave Project)',
    authors: 'European Space Agency (ESA) & DLR',
    year: '2000–2004',
    venue: 'ESA ERS-1 / ERS-2 SAR Satellite Survey',
    summary:
      'Pemindaian radar satelit global selama 3 minggu mengidentifikasi lebih dari 10 Rogue Wave individu setinggi >25 meter di seluruh samudra, mematahkan mitos bahwa fenomena ini hanya terjadi sekali dalam 10.000 tahun.',
    url: 'https://www.esa.int/Applications/Observing_the_Earth/Ship-sinking_monster_waves_revealed_by_ESA_satellites',
    kind: 'report',
  },
  {
    id: 'russell-1844-soliton',
    title: 'Report on Waves (Discovery of the Solitary Wave / Soliton, 1834)',
    authors: 'John Scott Russell',
    year: '1844',
    venue: 'British Association for the Advancement of Science',
    summary:
      'Observasi bersejarah di Kanal Union Skotlandia ketika kapal tongkang berhenti mendadak dan memicu satu gundukan gelombang soliter (Soliton) yang merambat berkilo-kilometer tanpa kehilangan bentuk.',
    url: 'https://archive.org/details/reportonwaves00russrich',
    kind: 'paper',
  },
];

const TSUNAMI_VS_ROGUE_ROWS = [
  {
    aspect: 'Penyebab Utama',
    tsunami: 'Gempa tektonik dasar laut, longsor bawah laut, atau letusan gunung berapi.',
    rogue: 'Interferensi superposisi, Fokus Dispersif, ketidakstabilan Benjamin–Feir, dan Crossing Seas (±45°).',
  },
  {
    aspect: 'Panjang Gelombang (λ)',
    tsunami: 'Sangat panjang: 100 – 500 km (seluruh kolom air ikut bergerak).',
    rogue: 'Relatif pendek: 50 – 300 meter (gelombang permukaan laut dalam).',
  },
  {
    aspect: 'Tinggi di Laut Dalam',
    tsunami: 'Hanya ~0,5 – 1,5 meter; nyaris tak terasa oleh kapal di tengah samudra.',
    rogue: 'Sangat masif: 20 – 35+ meter (H_max ≥ 2·H_s) muncul mendadak di tengah lautan.',
  },
  {
    aspect: 'Perilaku di Pantai',
    tsunami: 'Melambat drastis (c = √gd) & memadat via Hukum Green menjadi dinding 20–30 m.',
    rogue: 'Umumnya terjadi di laut dalam/lepas pantai; pecah saat memasuki perairan dangkal.',
  },
  {
    aspect: 'Durasi & Peringatan',
    tsunami: 'Dapat dideteksi pelampung DART & seismograf menit–jam sebelum tiba di darat.',
    rogue: 'Muncul dalam hitungan detik ("dinding air dari antah berantah") lalu lenyap < 1 menit.',
  },
];

/**
 * Comprehensive Wave & Ocean Hydrodynamics Educational Deck:
 *  - Historical Milestones (Draupner 1995, ESA MaxWave 2000, Soliton 1834, Dumont d'Urville 1829 vs Arago)
 *  - Tsunami vs. Rogue Wave Comparison Matrix
 *  - Interactive Rayleigh Wave Height Distribution SVG (Goldilocks Zone vs. Rogue Wave Tail H > 2 Hs + E ∝ H²)
 *  - Interactive Step-by-Step Wave & Hydrodynamics Calculator (v = λf, Doppler f', Mach Cone, Energy & Hmax/Hs)
 *  - 5 Clickable Scientific & Documentary References
 */
export const WaveTheorySection: React.FC = () => {
  // Interactive Rayleigh Distribution Controls
  const [rayleighHs, setRayleighHs] = useState<number>(11.9);
  const [probeHeightM, setProbeHeightM] = useState<number>(25.6);

  // Interactive Wave Calculator Controls
  const [calcLambda, setCalcLambda] = useState<number>(60);
  const [calcFreq, setCalcFreq] = useState<number>(0.18);
  const [calcMediumV, setCalcMediumV] = useState<number>(343);
  const [calcSourceV, setCalcSourceV] = useState<number>(420);
  const [calcObsV, setCalcObsV] = useState<number>(0);
  const [calcApproaching, setCalcApproaching] = useState<boolean>(true);
  const [calcHmax, setCalcHmax] = useState<number>(25.6);
  const [calcHs, setCalcHs] = useState<number>(11.9);

  const rayleighPlot = useMemo(() => {
    const maxH = Math.max(36, rayleighHs * 2.95);
    const leftX = 56;
    const rightX = 684;
    const baseY = 178;
    const topY = 24;
    const spanW = rightX - leftX;
    const spanH = baseY - topY;

    // Peak PDF occurs at H = Hs / 2
    const peakPdf = Math.max(0.001, computeRayleighWavePdf(rayleighHs * 0.5, rayleighHs));
    const rogueThresholdH = rayleighHs * 2.0;

    const normalPts: string[] = [];
    const roguePts: string[] = [];
    const linePts: string[] = [];

    const samples = 110;
    for (let i = 0; i <= samples; i++) {
      const h = (i / samples) * maxH;
      const pdf = computeRayleighWavePdf(h, rayleighHs);
      const x = leftX + (h / maxH) * spanW;
      const y = baseY - (pdf / peakPdf) * spanH * 0.92;
      const ptStr = `${x.toFixed(1)},${y.toFixed(1)}`;
      linePts.push(ptStr);
      if (h <= rogueThresholdH) {
        normalPts.push(ptStr);
      } else {
        roguePts.push(ptStr);
      }
    }

    const threshX = leftX + Math.min(1, rogueThresholdH / maxH) * spanW;
    const threshY =
      baseY -
      (computeRayleighWavePdf(rogueThresholdH, rayleighHs) / peakPdf) * spanH * 0.92;

    const normalFill = `${leftX},${baseY} ${normalPts.join(' ')} ${threshX.toFixed(1)},${threshY.toFixed(1)} ${threshX.toFixed(1)},${baseY}`;
    const rogueFill = `${threshX.toFixed(1)},${baseY} ${threshX.toFixed(1)},${threshY.toFixed(1)} ${roguePts.join(' ')} ${rightX},${baseY}`;

    const clampedProbe = Math.min(maxH, Math.max(0.5, probeHeightM));
    const probeX = leftX + (clampedProbe / maxH) * spanW;
    const probeY =
      baseY - (computeRayleighWavePdf(clampedProbe, rayleighHs) / peakPdf) * spanH * 0.92;

    const exceedancePct = computeRayleighExceedance(clampedProbe, rayleighHs) * 100;
    const energyRatioVsHs = Math.pow(clampedProbe / Math.max(0.5, rayleighHs), 2);
    const ratioH = clampedProbe / Math.max(0.5, rayleighHs);

    const ticksH = [0, Math.round(maxH * 0.25), Math.round(maxH * 0.5), Math.round(maxH * 0.75), Math.round(maxH)];

    return {
      maxH,
      leftX,
      rightX,
      baseY,
      topY,
      linePolyline: linePts.join(' '),
      normalFill,
      rogueFill,
      threshX,
      rogueThresholdH,
      probeX,
      probeY,
      exceedancePct,
      energyRatioVsHs,
      ratioH,
      ticksH,
    };
  }, [rayleighHs, probeHeightM]);

  const calcResult = useMemo(
    () =>
      computeWaveCalculator({
        wavelengthM: calcLambda,
        frequencyHz: calcFreq,
        mediumSpeedMs: calcMediumV,
        sourceSpeedMs: calcSourceV,
        observerSpeedMs: calcObsV,
        approaching: calcApproaching,
        waveHeightMaxM: calcHmax,
        significantHeightM: calcHs,
      }),
    [
      calcLambda,
      calcFreq,
      calcMediumV,
      calcSourceV,
      calcObsV,
      calcApproaching,
      calcHmax,
      calcHs,
    ]
  );

  return (
    <div className="space-y-5 pt-1">
      {/* 1. Bukti Sejarah & Sensor Modern: Dumont d'Urville (1829), Soliton (1834), Draupner (1995), ESA MaxWave (2000) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-1.5">
          <div className="text-[11px] font-mono text-[#38BDF8]">1829 · Ekspedisi Astrolabe</div>
          <div className="font-display text-xs font-bold text-[#F4F1EA]">
            Jules Dumont d&apos;Urville vs. François Arago
          </div>
          <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
            Penjelajah Prancis d&apos;Urville melaporkan gelombang &ldquo;monster&rdquo; setinggi ~33 m,
            namun dicemooh fisikawan François Arago karena teori gelombang linear saat itu menyatakan
            ombak laut tak mungkin melampaui 9–15 m.
          </p>
        </div>

        <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-1.5">
          <div className="text-[11px] font-mono text-[#2DD4BF]">1834 · Kanal Union Skotlandia</div>
          <div className="font-display text-xs font-bold text-[#F4F1EA]">
            John Scott Russell &amp; Penemuan Soliton
          </div>
          <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
            Saat kapal tongkang mendadak berhenti, Russell mengejar dengan kuda satu puncak gelombang
            tunggal (<em>Wave of Translation</em>) yang melaju berkilo-kilometer tanpa pecah — cikal
            bakal teori Soliton &amp; modulasi non-linear.
          </p>
        </div>

        <div className="rounded-xl bg-slate-950/80 border border-[#EF4444]/35 p-3.5 space-y-1.5">
          <div className="text-[11px] font-mono text-[#FCA5A5]">1 Januari 1995 · Laut Utara</div>
          <div className="font-display text-xs font-bold text-[#F4F1EA]">
            Sensor Laser Draupner (25,6 m)
          </div>
          <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
            Sensor laser di anjungan gas Draupner Norwegia merekam bukti instrumen pertama Rogue Wave
            setinggi <strong className="text-white">25,6 m</strong> (puncak +18,5 m) di tengah laut
            bertinggi signifikan H_s = 11,9 m — rasio H_max/H_s = 2,15!
          </p>
        </div>

        <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5 space-y-1.5">
          <div className="text-[11px] font-mono text-[#F59E0B]">2000–2004 · Radar Satelit ERS</div>
          <div className="font-display text-xs font-bold text-[#F4F1EA]">
            Proyek ESA MaxWave
          </div>
          <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
            Hanya dalam 3 minggu pemindaian radar satelit global, ESA menemukan lebih dari{' '}
            <strong className="text-white">10 Rogue Wave &gt; 25 meter</strong>, membuktikan gelombang
            ekstrem jauh lebih sering dari prediksi statistik linear klasik.
          </p>
        </div>
      </div>

      {/* 2. Grafik Distribusi Tinggi Gelombang Rayleigh (SVG Interaktif — Zero Clipping) */}
      <div className="rounded-xl bg-slate-950/85 border border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
              Grafik Distribusi Tinggi Gelombang Rayleigh &amp; Pertumbuhan Energi Kuadratik (E ∝ H²)
            </h4>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Bandingkan zona gelombang normal (&ldquo;Goldilocks Zone&rdquo;) dengan ekor ekstrem{' '}
              <span className="font-mono text-[#FCA5A5]">Rogue Wave (H ≥ 2·H_s)</span> serta lonjakan
              energi tumbukan yang naik secara kuadratik terhadap tinggi ombak.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
            <span className="text-[#38BDF8]">■ Zona Normal (H &lt; 2·H_s)</span>
            <span className="text-[#EF4444]">■ Ekor Rogue Wave (H ≥ 2·H_s)</span>
          </div>
        </div>

        <svg viewBox="0 0 740 226" className="w-full h-auto block">
          {/* Horizontal faint gridlines */}
          {[0.25, 0.5, 0.75, 1.0].map((frac) => {
            const y = rayleighPlot.baseY - frac * (rayleighPlot.baseY - rayleighPlot.topY) * 0.92;
            return (
              <line
                key={frac}
                x1={rayleighPlot.leftX}
                y1={y}
                x2={rayleighPlot.rightX}
                y2={y}
                stroke="#1E293B"
                strokeWidth="1"
              />
            );
          })}

          {/* Shaded Goldilocks Normal Region */}
          <polygon points={rayleighPlot.normalFill} fill="#38BDF8" fillOpacity="0.20" />
          {/* Shaded Rogue Wave Tail Region */}
          <polygon points={rayleighPlot.rogueFill} fill="#EF4444" fillOpacity="0.34" />

          {/* Rayleigh Curve */}
          <polyline
            points={rayleighPlot.linePolyline}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Rogue Threshold Vertical Dashed Line at H = 2 * Hs */}
          <line
            x1={rayleighPlot.threshX}
            y1={rayleighPlot.topY}
            x2={rayleighPlot.threshX}
            y2={rayleighPlot.baseY}
            stroke="#EF4444"
            strokeWidth="1.8"
            strokeDasharray="5 4"
          />
          <text
            x={Math.min(rayleighPlot.rightX - 10, rayleighPlot.threshX + 8)}
            y={rayleighPlot.topY + 14}
            fill="#FCA5A5"
            fontSize="11"
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
          >
            Batas Rogue = 2·H_s ({rayleighPlot.rogueThresholdH.toFixed(1)} m)
          </text>

          {/* Goldilocks Peak Annotation */}
          <text
            x={rayleighPlot.leftX + ((rayleighHs * 0.5) / rayleighPlot.maxH) * (rayleighPlot.rightX - rayleighPlot.leftX)}
            y={rayleighPlot.topY + 12}
            textAnchor="middle"
            fill="#BAE6FD"
            fontSize="10.5"
            fontWeight="600"
          >
            Goldilocks Zone (Mayoritas Ombak)
          </text>

          {/* Interactive Probe Height Vertical Line & Marker */}
          <line
            x1={rayleighPlot.probeX}
            y1={rayleighPlot.probeY}
            x2={rayleighPlot.probeX}
            y2={rayleighPlot.baseY}
            stroke="#FACC15"
            strokeWidth="1.8"
          />
          <circle
            cx={rayleighPlot.probeX}
            cy={rayleighPlot.probeY}
            r="5.5"
            fill="#FACC15"
            stroke="#020617"
            strokeWidth="2"
          />
          <text
            x={Math.max(120, Math.min(rayleighPlot.rightX - 80, rayleighPlot.probeX))}
            y={Math.max(rayleighPlot.topY + 30, rayleighPlot.probeY - 10)}
            textAnchor="middle"
            fill="#FEF08A"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
          >
            Uji H = {probeHeightM.toFixed(1)} m ({rayleighPlot.ratioH.toFixed(2)}×H_s)
          </text>

          {/* Axes */}
          <line
            x1={rayleighPlot.leftX}
            y1={rayleighPlot.baseY}
            x2={rayleighPlot.rightX}
            y2={rayleighPlot.baseY}
            stroke="#64748B"
            strokeWidth="1.5"
          />
          <line
            x1={rayleighPlot.leftX}
            y1={rayleighPlot.topY}
            x2={rayleighPlot.leftX}
            y2={rayleighPlot.baseY}
            stroke="#64748B"
            strokeWidth="1.5"
          />

          {/* X-Axis Ticks */}
          {rayleighPlot.ticksH.map((val) => {
            const x =
              rayleighPlot.leftX +
              (val / rayleighPlot.maxH) * (rayleighPlot.rightX - rayleighPlot.leftX);
            return (
              <text
                key={val}
                x={x}
                y={rayleighPlot.baseY + 18}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10.5"
                fontFamily="ui-monospace, monospace"
              >
                {val} m
              </text>
            );
          })}

          <text
            x="370"
            y="218"
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="10.5"
            fontWeight="600"
          >
            Tinggi Gelombang Individu H (meter) — Distribusi Rayleigh p(H) = (4H/H_s²)·exp(−2(H/H_s)²)
          </text>
          <text
            x="20"
            y="104"
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="10.5"
            fontWeight="600"
            transform="rotate(-90 20 104)"
          >
            Kerapatan Probabilitas p(H)
          </text>
        </svg>

        {/* Interactive Sliders + Live Quadratic Energy Readout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-center">
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#CBD5E1]">Tinggi Signifikan Laut (H_s)</span>
              <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                {rayleighHs.toFixed(1)} m
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={15}
              step={0.1}
              value={rayleighHs}
              onChange={(e) => setRayleighHs(Number(e.target.value))}
              className="w-full accent-[#38BDF8] cursor-pointer"
            />
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#CBD5E1]">Uji Tinggi Ombak (H)</span>
              <span className="font-mono tabular-nums font-bold text-[#FACC15]">
                {probeHeightM.toFixed(1)} m
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={36}
              step={0.2}
              value={probeHeightM}
              onChange={(e) => setProbeHeightM(Number(e.target.value))}
              className="w-full accent-[#FACC15] cursor-pointer"
            />
          </label>

          <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <div className="text-[10.5px] text-[#94A3B8]">Peluang Rayleigh P(H &gt; H₀)</div>
              <div className="font-mono tabular-nums font-bold text-[#F4F1EA]">
                {rayleighPlot.exceedancePct < 0.01
                  ? `${rayleighPlot.exceedancePct.toExponential(2)}%`
                  : `${rayleighPlot.exceedancePct.toFixed(3)}%`}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10.5px] text-[#94A3B8]">Energi Relatif (H / H_s)²</div>
              <div
                className={`font-mono tabular-nums font-bold ${
                  rayleighPlot.ratioH >= 2.0 ? 'text-[#FCA5A5]' : 'text-[#2DD4BF]'
                }`}
              >
                {rayleighPlot.energyRatioVsHs.toFixed(2)}× energi H_s
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Tabel Perbandingan Tsunami vs. Rogue Wave */}
      <div className="rounded-xl bg-slate-950/85 border border-white/10 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Waves className="w-4 h-4 text-[#2DD4BF]" />
          <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
            Perbandingan Fisika: Tsunami vs. Rogue Wave (Gelombang Monster)
          </h4>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/12 text-[#94A3B8]">
                <th className="py-2 pr-3 font-semibold w-[18%]">Aspek Fisika</th>
                <th className="py-2 px-3 font-semibold text-[#7DD3FC] w-[41%]">
                  Tsunami (Gelombang Panjang Dasar Laut)
                </th>
                <th className="py-2 pl-3 font-semibold text-[#FCA5A5] w-[41%]">
                  Rogue Wave (Gelombang Permukaan Ekstrem)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {TSUNAMI_VS_ROGUE_ROWS.map((row) => (
                <tr key={row.aspect} className="align-top">
                  <td className="py-2.5 pr-3 font-semibold text-[#F4F1EA]">{row.aspect}</td>
                  <td className="py-2.5 px-3 text-[#CBD5E1] leading-relaxed">{row.tsunami}</td>
                  <td className="py-2.5 pl-3 text-[#CBD5E1] leading-relaxed">{row.rogue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Kalkulator Gelombang & Hidrodinamika Interaktif (Langkah Substitusi) */}
      <div className="rounded-xl bg-slate-950/85 border border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#2DD4BF]" />
            <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
              Kalkulator Gelombang, Efek Doppler, Kerucut Mach &amp; Energi Rogue Wave
            </h4>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setCalcApproaching(true)}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                calcApproaching
                  ? 'bg-[#0D9488]/30 border-[#2DD4BF]/70 text-[#99F6E4] font-semibold'
                  : 'bg-slate-900 border-white/10 text-[#94A3B8]'
              }`}
            >
              Sumber Mendekat (+f&apos;)
            </button>
            <button
              type="button"
              onClick={() => setCalcApproaching(false)}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                !calcApproaching
                  ? 'bg-[#0284C7]/30 border-[#38BDF8]/70 text-[#BAE6FD] font-semibold'
                  : 'bg-slate-900 border-white/10 text-[#94A3B8]'
              }`}
            >
              Sumber Menjauh (−f&apos;)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <label className="rounded-lg bg-slate-900/80 border border-white/10 p-2.5 space-y-1">
            <span className="text-[10.5px] text-[#94A3B8] block">Panjang Gel. λ (m)</span>
            <input
              type="number"
              min={0.1}
              step={1}
              value={calcLambda}
              onChange={(e) => setCalcLambda(Math.max(0.1, Number(e.target.value) || 0.1))}
              className="w-full bg-slate-950 border border-white/15 rounded px-2 py-1 font-mono tabular-nums text-white text-xs"
            />
          </label>
          <label className="rounded-lg bg-slate-900/80 border border-white/10 p-2.5 space-y-1">
            <span className="text-[10.5px] text-[#94A3B8] block">Frekuensi f (Hz)</span>
            <input
              type="number"
              min={0.05}
              step={0.05}
              value={calcFreq}
              onChange={(e) => setCalcFreq(Math.max(0.05, Number(e.target.value) || 0.05))}
              className="w-full bg-slate-950 border border-white/15 rounded px-2 py-1 font-mono tabular-nums text-white text-xs"
            />
          </label>
          <label className="rounded-lg bg-slate-900/80 border border-white/10 p-2.5 space-y-1">
            <span className="text-[10.5px] text-[#94A3B8] block">Cepat Rambat v (m/s)</span>
            <input
              type="number"
              min={1}
              step={10}
              value={calcMediumV}
              onChange={(e) => setCalcMediumV(Math.max(1, Number(e.target.value) || 343))}
              className="w-full bg-slate-950 border border-white/15 rounded px-2 py-1 font-mono tabular-nums text-white text-xs"
            />
          </label>
          <label className="rounded-lg bg-slate-900/80 border border-white/10 p-2.5 space-y-1">
            <span className="text-[10.5px] text-[#94A3B8] block">Laju Sumber v_s (m/s)</span>
            <input
              type="number"
              min={0}
              step={10}
              value={calcSourceV}
              onChange={(e) => setCalcSourceV(Math.max(0, Number(e.target.value) || 0))}
              className="w-full bg-slate-950 border border-white/15 rounded px-2 py-1 font-mono tabular-nums text-white text-xs"
            />
          </label>
          <label className="rounded-lg bg-slate-900/80 border border-white/10 p-2.5 space-y-1">
            <span className="text-[10.5px] text-[#94A3B8] block">Tinggi Maks H_max (m)</span>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={calcHmax}
              onChange={(e) => setCalcHmax(Math.max(0.5, Number(e.target.value) || 1))}
              className="w-full bg-slate-950 border border-white/15 rounded px-2 py-1 font-mono tabular-nums text-white text-xs"
            />
          </label>
          <label className="rounded-lg bg-slate-900/80 border border-white/10 p-2.5 space-y-1">
            <span className="text-[10.5px] text-[#94A3B8] block">Tinggi Signifikan H_s (m)</span>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={calcHs}
              onChange={(e) => setCalcHs(Math.max(0.5, Number(e.target.value) || 1))}
              className="w-full bg-slate-950 border border-white/15 rounded px-2 py-1 font-mono tabular-nums text-white text-xs"
            />
          </label>
        </div>

        {/* Step-by-Step Output Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#94A3B8] font-semibold">1. Cepat Rambat Gelombang</span>
              <span className="font-mono tabular-nums font-bold text-[#2DD4BF]">
                {calcResult.waveSpeedMs.toFixed(2)} m/s
              </span>
            </div>
            <div className="font-mono text-[11px] text-[#CBD5E1]">{calcResult.steps.waveSpeed}</div>
          </div>

          <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#94A3B8] font-semibold">2. Pergeseran Frekuensi Doppler</span>
              <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                {calcResult.dopplerObservedHz.toFixed(2)} Hz
              </span>
            </div>
            <div className="font-mono text-[11px] text-[#CBD5E1]">{calcResult.steps.doppler}</div>
          </div>

          <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#94A3B8] font-semibold">3. Sudut Kerucut Mach (Sonic Boom)</span>
              <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                {calcResult.machConeAngleDeg !== null
                  ? `α = ${calcResult.machConeAngleDeg}° (Mach ${calcResult.machNumber})`
                  : `Subsonik (Mach ${calcResult.machNumber})`}
              </span>
            </div>
            <div className="font-mono text-[11px] text-[#CBD5E1]">{calcResult.steps.machCone}</div>
          </div>

          <div
            className={`rounded-xl border p-3 space-y-1 ${
              calcResult.isRogueWave
                ? 'bg-red-950/35 border-[#EF4444]/50'
                : 'bg-slate-900/75 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#94A3B8] font-semibold flex items-center gap-1.5">
                <span>4. Energi &amp; Indeks Rogue Wave</span>
                {calcResult.isRogueWave && (
                  <span className="text-[#FCA5A5] font-mono font-bold inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> ROGUE WAVE!
                  </span>
                )}
              </span>
              <span className="font-mono tabular-nums font-bold text-[#F4F1EA]">
                {calcResult.energyDensityKjM2} kJ/m² · {calcResult.abnormalityIndex}×
              </span>
            </div>
            <div className="font-mono text-[11px] text-[#CBD5E1]">{calcResult.steps.energyRogue}</div>
          </div>
        </div>
      </div>

      {/* 5. Clickable Scientific & Documentary Citations */}
      <div className="rounded-xl bg-slate-950/85 border border-white/10 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#2DD4BF]" />
            <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
              Referensi Ilmiah &amp; Dokumenter Hidrodinamika Gelombang
            </h4>
          </div>
          <span className="text-[11px] font-mono text-[#94A3B8]">
            {WAVE_SCIENTIFIC_REFERENCES.length} Sumber Terverifikasi
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {WAVE_SCIENTIFIC_REFERENCES.map((ref) => (
            <a
              key={ref.id}
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-xl bg-slate-900/75 border border-white/10 hover:border-[#2DD4BF]/55 p-3.5 transition-colors flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-xs font-bold text-[#F4F1EA] group-hover:text-[#5EEAD4] transition-colors leading-snug">
                    {ref.title}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#94A3B8] group-hover:text-[#2DD4BF] mt-0.5" />
                </div>
                <div className="text-[11px] font-mono text-[#7DD3FC]">
                  {ref.authors} ({ref.year}) · {ref.venue}
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed">{ref.summary}</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};
