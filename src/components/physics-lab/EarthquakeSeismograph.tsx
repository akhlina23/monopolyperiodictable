import React, { useEffect, useRef } from 'react';
import { Activity } from 'lucide-react';
import { SeismographSample, WavePhase, getWavePhaseLabel } from './earthquakePhysics';

export interface EarthquakeSeismographProps {
  samplesRef: React.MutableRefObject<SeismographSample[]>;
  compareMode: boolean;
  livePgaG: number;
  peakPgaG: number;
  roofACm: number;
  roofBCm: number;
  phase: WavePhase;
}

export const EarthquakeSeismograph: React.FC<EarthquakeSeismographProps> = ({
  samplesRef,
  compareMode,
  livePgaG,
  peakPgaG,
  roofACm,
  roofBCm,
  phase,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const compareRef = useRef(compareMode);
  compareRef.current = compareMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(150, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep dark seismograph drum paper backdrop
      ctx.fillStyle = '#050A16';
      ctx.fillRect(0, 0, width, height);

      const isCompare = compareRef.current;
      const channels = isCompare ? 3 : 2;
      const padLeft = 10;
      const padRight = 10;
      const padTop = 8;
      const padBottom = 8;
      const plotW = width - padLeft - padRight;
      const plotH = height - padTop - padBottom;
      const rowH = plotH / channels;

      // Subtle vertical time-gridlines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
      ctx.lineWidth = 1;
      const gridCols = 12;
      for (let c = 0; c <= gridCols; c++) {
        const x = padLeft + (c / gridCols) * plotW;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, height - padBottom);
        ctx.stroke();
      }

      const samples = samplesRef.current;
      const maxPoints = 240;

      // Draw phase background tint bands along top strip
      if (samples.length > 1) {
        const count = samples.length;
        for (let i = 1; i < count; i++) {
          const s = samples[i];
          if (s.phase === 'idle') continue;
          const x0 = padLeft + ((i - 1) / (maxPoints - 1)) * plotW;
          const x1 = padLeft + (i / (maxPoints - 1)) * plotW;
          if (s.phase === 'p-wave') ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
          else if (s.phase === 's-wave') ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
          else if (s.phase === 'surface') ctx.fillStyle = 'rgba(251, 113, 133, 0.09)';
          else if (s.phase === 'resonance') ctx.fillStyle = 'rgba(167, 139, 250, 0.09)';
          else ctx.fillStyle = 'rgba(148, 163, 184, 0.04)';
          ctx.fillRect(x0, padTop, Math.max(1.5, x1 - x0), plotH);
        }
      }

      // Compute dynamic auto-scale for roof displacement (minimum +/- 45 cm)
      let maxRoofAbs = 45;
      let maxGroundAbs = 0.65;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        maxGroundAbs = Math.max(maxGroundAbs, Math.abs(s.groundG) * 1.15);
        maxRoofAbs = Math.max(maxRoofAbs, Math.abs(s.roofACm) * 1.15);
        if (isCompare) {
          maxRoofAbs = Math.max(maxRoofAbs, Math.abs(s.roofBCm) * 1.15);
        }
      }

      const drawChannel = (
        rowIndex: number,
        label: string,
        unitText: string,
        strokeHex: string,
        getValue: (s: SeismographSample) => number,
        maxAbs: number
      ) => {
        const yTop = padTop + rowIndex * rowH;
        const yMid = yTop + rowH * 0.54;
        const ampPx = rowH * 0.38;

        // Row divider
        if (rowIndex > 0) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(padLeft, yTop);
          ctx.lineTo(width - padRight, yTop);
          ctx.stroke();
        }

        // Zero baseline
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(padLeft, yMid);
        ctx.lineTo(width - padRight, yMid);
        ctx.stroke();
        ctx.setLineDash([]);

        // Label
        ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = strokeHex;
        ctx.fillText(label, padLeft + 4, yTop + 13);

        ctx.fillStyle = '#94A3B8';
        ctx.textAlign = 'right';
        ctx.fillText(`±${unitText}`, width - padRight - 4, yTop + 13);
        ctx.textAlign = 'left';

        if (samples.length < 2) return;

        // Trace line
        ctx.strokeStyle = strokeHex;
        ctx.lineWidth = 1.85;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const offset = Math.max(0, maxPoints - samples.length);
        for (let i = 0; i < samples.length; i++) {
          const x = padLeft + ((offset + i) / (maxPoints - 1)) * plotW;
          const norm = Math.max(-1, Math.min(1, getValue(samples[i]) / maxAbs));
          const y = yMid - norm * ampPx;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Live tip stylus dot (static solid point, no pulse)
        const lastVal = getValue(samples[samples.length - 1]);
        const lastX = padLeft + plotW;
        const lastY = yMid - Math.max(-1, Math.min(1, lastVal / maxAbs)) * ampPx;
        ctx.fillStyle = strokeHex;
        ctx.beginPath();
        ctx.arc(lastX - 1.5, lastY, 2.8, 0, Math.PI * 2);
        ctx.fill();
      };

      drawChannel(
        0,
        'CH1 · PERCEPATAN TANAH (PGA)',
        `${maxGroundAbs.toFixed(2)} g`,
        '#F59E0B',
        (s) => s.groundG,
        maxGroundAbs
      );

      drawChannel(
        1,
        isCompare ? 'CH2 · ATAP GEDUNG A (STANDAR)' : 'CH2 · SIMPANGAN ATAP GEDUNG',
        `${Math.round(maxRoofAbs)} cm`,
        '#38BDF8',
        (s) => s.roofACm,
        maxRoofAbs
      );

      if (isCompare) {
        drawChannel(
          2,
          'CH3 · ATAP GEDUNG B (PEREDAM)',
          `${Math.round(maxRoofAbs)} cm`,
          '#34D399',
          (s) => s.roofBCm,
          maxRoofAbs
        );
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [samplesRef]);

  const phaseMeta = getWavePhaseLabel(phase);

  return (
    <div className="rounded-xl bg-slate-950/85 border border-white/12 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#F59E0B]" />
          <span className="font-display text-xs font-bold text-[#F4F1EA]">
            Seismograf Real-Time ({compareMode ? '3-Kanal Sinkron' : '2-Kanal'})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#CBD5E1]">
          <span style={{ color: phaseMeta.colorHex }} className="font-semibold">
            {phaseMeta.label}
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            PGA: <strong className="text-[#F59E0B]">{livePgaG.toFixed(2)}g</strong> (Puncak{' '}
            {peakPgaG.toFixed(2)}g)
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            Atap A: <strong className="text-[#38BDF8]">{Math.abs(roofACm).toFixed(1)} cm</strong>
          </span>
          {compareMode && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                Atap B: <strong className="text-[#34D399]">{Math.abs(roofBCm).toFixed(1)} cm</strong>
              </span>
            </>
          )}
        </div>
      </div>

      <div className="relative rounded-lg overflow-hidden border border-white/10">
        <canvas
          ref={canvasRef}
          className="w-full h-[165px] sm:h-[185px] block"
          aria-label="Real-time seismic acceleration and roof drift seismograph"
        />
      </div>
    </div>
  );
};
