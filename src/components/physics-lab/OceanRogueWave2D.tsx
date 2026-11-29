import React, { useEffect, useRef } from 'react';
import {
  OceanPresetId,
  OceanSimParams,
  OceanTelemetry,
  computeLocalDepthM,
  computeOceanTelemetry,
  evaluateOceanElevation,
  sampleAiryParticleOrbits,
  sampleOceanSurface,
} from './oceanWavePhysics';

export interface Custom2DSilhouette {
  url: string;
  name: string;
  img: HTMLImageElement | null;
}

export interface OceanRogueWave2DProps {
  params: OceanSimParams;
  presetId: OceanPresetId;
  running: boolean;
  custom2D: Custom2DSilhouette | null;
  onTelemetry: (telemetry: OceanTelemetry) => void;
  onAdvanceRogueAge: (dtSec: number) => void;
}

/**
 * 2D High-Contrast Ocean & Rogue Wave Hydrodynamics Cross-Section Canvas:
 *  - Real-time bathymetry / seabed slope (rising shelf in Tsunami & Island modes)
 *  - Airy water particle circular (deep) vs. squashed elliptical (shallow) orbits
 *  - Breaking wave whitecap foam & spray splashes
 *  - 4 detailed procedural 2D marine presets + Custom PNG/JPG/SVG silhouette upload
 *  - Crisp 1.75 m Human Reference Figure toggle & meter elevation scale ruler
 */
export const OceanRogueWave2D: React.FC<OceanRogueWave2DProps> = ({
  params,
  presetId,
  running,
  custom2D,
  onTelemetry,
  onAdvanceRogueAge,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    params,
    presetId,
    running,
    custom2D,
    onTelemetry,
    onAdvanceRogueAge,
  });
  stateRef.current = {
    params,
    presetId,
    running,
    custom2D,
    onTelemetry,
    onAdvanceRogueAge,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let simTime = 0;
    let lastHudUpdate = 0;

    // Smoothed vessel kinematics for fluid physical inertia
    let smoothHeave = 0;
    let smoothPitch = 0;

    const drawHumanFigure2D = (
      c: CanvasRenderingContext2D,
      px: number,
      feetPy: number,
      pxPerMeter: number
    ) => {
      const hPx = Math.max(8, 1.75 * pxPerMeter);
      c.save();
      c.translate(px, feetPy);

      // Subtle glowing halo behind human for clear visibility at 1:100 marine scale
      c.fillStyle = 'rgba(250, 204, 21, 0.22)';
      c.beginPath();
      c.arc(0, -hPx * 0.5, Math.max(8, hPx * 0.72), 0, Math.PI * 2);
      c.fill();

      // Legs
      c.strokeStyle = '#F97316';
      c.lineWidth = Math.max(1.8, hPx * 0.14);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-hPx * 0.12, 0);
      c.lineTo(-hPx * 0.06, -hPx * 0.48);
      c.moveTo(hPx * 0.12, 0);
      c.lineTo(hPx * 0.06, -hPx * 0.48);
      c.stroke();

      // Torso (high-vis orange)
      c.fillStyle = '#F97316';
      c.fillRect(-hPx * 0.16, -hPx * 0.78, hPx * 0.32, hPx * 0.34);

      // Yellow safety hard hat + head
      c.fillStyle = '#FACC15';
      c.beginPath();
      c.arc(0, -hPx * 0.88, Math.max(2.1, hPx * 0.13), 0, Math.PI * 2);
      c.fill();

      // Scale callout tag right above helmet
      c.font = 'bold 10px ui-monospace, monospace';
      c.fillStyle = '#FEF08A';
      c.textAlign = 'center';
      c.fillText('1,75 m', 0, -hPx - 7);
      c.restore();
    };

    const drawOilRig2D = (
      c: CanvasRenderingContext2D,
      cx: number,
      mslY: number,
      seabedY: number,
      pxPerMeter: number,
      isSlammed: boolean,
      showHuman: boolean
    ) => {
      const deckY = mslY - 17.5 * pxPerMeter;
      const upperDeckY = mslY - 21.0 * pxPerMeter;
      const halfSpan = 10.5 * pxPerMeter;

      c.save();
      // Steel Jacket Legs anchored cleanly to seabed
      c.strokeStyle = '#64748B';
      c.lineWidth = Math.max(4, 1.3 * pxPerMeter);
      c.beginPath();
      c.moveTo(cx - halfSpan * 1.15, seabedY + 6);
      c.lineTo(cx - halfSpan * 0.85, deckY);
      c.moveTo(cx + halfSpan * 1.15, seabedY + 6);
      c.lineTo(cx + halfSpan * 0.85, deckY);
      c.stroke();

      // Steel X-bracing trusses
      c.strokeStyle = '#475569';
      c.lineWidth = Math.max(1.8, 0.45 * pxPerMeter);
      const braceLevels = [deckY + 8, mslY - 4 * pxPerMeter, mslY + 8 * pxPerMeter, seabedY - 12];
      for (let i = 0; i < braceLevels.length - 1; i++) {
        const y1 = Math.min(seabedY, braceLevels[i]);
        const y2 = Math.min(seabedY, braceLevels[i + 1]);
        if (y2 <= y1 + 4) continue;
        c.beginPath();
        c.moveTo(cx - halfSpan * 0.92, y1);
        c.lineTo(cx + halfSpan * 0.96, y2);
        c.moveTo(cx + halfSpan * 0.92, y1);
        c.lineTo(cx - halfSpan * 0.96, y2);
        c.moveTo(cx - halfSpan * 0.95, y1);
        c.lineTo(cx + halfSpan * 0.95, y1);
        c.stroke();
      }

      // Cellar Deck & Main Production Deck
      c.fillStyle = isSlammed ? '#7F1D1D' : '#1E293B';
      c.fillRect(cx - halfSpan * 1.25, deckY - 3, halfSpan * 2.5, 9);
      c.fillStyle = '#F59E0B';
      c.fillRect(cx - halfSpan * 1.3, deckY - 5, halfSpan * 2.6, 3.5);
      c.fillStyle = '#0F172A';
      c.fillRect(cx - halfSpan * 1.3, upperDeckY, halfSpan * 2.6, deckY - upperDeckY - 4);

      // Living Quarters Module (left)
      c.fillStyle = '#CBD5E1';
      c.fillRect(cx - halfSpan * 1.1, upperDeckY - 6.5 * pxPerMeter, 8.5 * pxPerMeter, 6.5 * pxPerMeter);
      // Warm windows
      c.fillStyle = '#FDE047';
      for (let wi = 0; wi < 3; wi++) {
        c.fillRect(
          cx - halfSpan * 0.95 + wi * 2.4 * pxPerMeter,
          upperDeckY - 4.5 * pxPerMeter,
          1.4 * pxPerMeter,
          1.2 * pxPerMeter
        );
      }

      // Cantilevered Helipad (left overhang)
      const heliX = cx - halfSpan * 1.75;
      c.fillStyle = '#334155';
      c.fillRect(heliX - 3.5 * pxPerMeter, upperDeckY - 2, 7.5 * pxPerMeter, 4);
      c.fillStyle = '#FACC15';
      c.fillRect(heliX - 3.5 * pxPerMeter, upperDeckY - 3.5, 7.5 * pxPerMeter, 2);

      // Tall Red Drilling Derrick Tower (right)
      const derrickBaseX = cx + 2.5 * pxPerMeter;
      const derrickTopY = upperDeckY - 19 * pxPerMeter;
      c.strokeStyle = '#DC2626';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(derrickBaseX - 2.6 * pxPerMeter, upperDeckY);
      c.lineTo(derrickBaseX - 0.9 * pxPerMeter, derrickTopY);
      c.lineTo(derrickBaseX + 0.9 * pxPerMeter, derrickTopY);
      c.lineTo(derrickBaseX + 2.6 * pxPerMeter, upperDeckY);
      c.stroke();

      // Crane boom
      c.strokeStyle = '#F59E0B';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(cx + halfSpan * 1.05, upperDeckY);
      c.lineTo(cx + halfSpan * 1.05, upperDeckY - 4 * pxPerMeter);
      c.lineTo(cx + halfSpan * 2.15, upperDeckY - 11.5 * pxPerMeter);
      c.stroke();

      // Aviation beacon light
      c.fillStyle = '#EF4444';
      c.beginPath();
      c.arc(derrickBaseX, derrickTopY - 3, 3.2, 0, Math.PI * 2);
      c.fill();

      // Label elevation +17.5 m deck clearance
      c.font = '600 10px ui-monospace, monospace';
      c.fillStyle = isSlammed ? '#FCA5A5' : '#94A3B8';
      c.textAlign = 'left';
      c.fillText(
        isSlammed ? 'DEK TERHANTAM! (+17,5 m)' : 'Dek Draupner (+17,5 m)',
        cx + halfSpan * 1.4,
        deckY + 3
      );

      if (showHuman) {
        drawHumanFigure2D(c, heliX, upperDeckY - 3.5, pxPerMeter);
      }
      c.restore();
    };

    const drawSampan2D = (
      c: CanvasRenderingContext2D,
      cx: number,
      waterY: number,
      pitchRad: number,
      pxPerMeter: number,
      showHuman: boolean
    ) => {
      c.save();
      c.translate(cx, waterY);
      c.rotate(-pitchRad);

      const L = Math.max(36, 8.5 * pxPerMeter);
      const H = Math.max(11, 2.2 * pxPerMeter);

      // Curved wooden hull
      c.fillStyle = '#854D0E';
      c.strokeStyle = '#38BDF8';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-L * 0.5, -H * 0.45);
      c.quadraticCurveTo(-L * 0.35, H * 0.45, 0, H * 0.45);
      c.quadraticCurveTo(L * 0.38, H * 0.45, L * 0.56, -H * 0.65);
      c.lineTo(L * 0.42, -H * 0.32);
      c.lineTo(-L * 0.42, -H * 0.32);
      c.closePath();
      c.fill();
      c.stroke();

      // Small canopy roof
      c.strokeStyle = '#D97706';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-L * 0.32, -H * 0.3);
      c.lineTo(-L * 0.32, -H * 1.15);
      c.moveTo(-L * 0.05, -H * 0.3);
      c.lineTo(-L * 0.05, -H * 1.15);
      c.stroke();
      c.fillStyle = '#E2E8F0';
      c.fillRect(-L * 0.37, -H * 1.25, L * 0.37, 3.5);

      // Bow lantern glow
      c.fillStyle = '#FEF08A';
      c.beginPath();
      c.arc(L * 0.48, -H * 0.95, 3, 0, Math.PI * 2);
      c.fill();

      if (showHuman) {
        drawHumanFigure2D(c, L * 0.14, -H * 0.32, pxPerMeter);
      }
      c.restore();
    };

    const drawCargoShip2D = (
      c: CanvasRenderingContext2D,
      cx: number,
      waterY: number,
      pitchRad: number,
      pxPerMeter: number,
      showHuman: boolean
    ) => {
      c.save();
      c.translate(cx, waterY);
      c.rotate(-pitchRad);

      const L = 46 * pxPerMeter;
      const H = 6.2 * pxPerMeter;

      // Red lower hull
      c.fillStyle = '#991B1B';
      c.beginPath();
      c.moveTo(-L * 0.48, 0);
      c.lineTo(L * 0.44, 0);
      c.lineTo(L * 0.38, H * 0.48);
      c.lineTo(-L * 0.45, H * 0.48);
      c.closePath();
      c.fill();

      // Dark navy upper hull & flared bow
      c.fillStyle = '#0F172A';
      c.strokeStyle = '#475569';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-L * 0.49, -H * 0.72);
      c.lineTo(L * 0.52, -H * 0.78);
      c.lineTo(L * 0.44, 0);
      c.lineTo(-L * 0.48, 0);
      c.closePath();
      c.fill();
      c.stroke();

      // Aft White Bridge Superstructure
      c.fillStyle = '#F1F5F9';
      c.fillRect(-L * 0.44, -H * 2.1, L * 0.16, H * 1.38);
      c.fillStyle = '#020617';
      c.fillRect(-L * 0.32, -H * 1.95, L * 0.04, H * 0.25);
      // Orange funnel
      c.fillStyle = '#EA580C';
      c.fillRect(-L * 0.46, -H * 2.45, L * 0.055, H * 0.55);

      // Cargo Container Stacks
      const colors = ['#0284C7', '#D97706', '#059669', '#DC2626', '#64748B'];
      const bayW = L * 0.12;
      const contH = H * 0.34;
      for (let b = 0; b < 4; b++) {
        const bx = -L * 0.22 + b * (bayW + 2.5);
        const tiers = b === 3 ? 2 : 3;
        for (let t = 0; t < tiers; t++) {
          c.fillStyle = colors[(b * 3 + t) % colors.length];
          c.fillRect(bx, -H * 0.72 - (t + 1) * (contH + 1), bayW, contH);
        }
      }

      if (showHuman) {
        drawHumanFigure2D(c, L * 0.4, -H * 0.76, pxPerMeter);
      }
      c.restore();
    };

    const drawIslandLighthouse2D = (
      c: CanvasRenderingContext2D,
      islandX: number,
      mslY: number,
      seabedY: number,
      pxPerMeter: number,
      isSlammed: boolean,
      showHuman: boolean,
      timeSec: number
    ) => {
      const cliffTopY = mslY - 10.5 * pxPerMeter;
      c.save();

      // Basalt cliff silhouette rising cleanly from seabed
      c.fillStyle = '#1E293B';
      c.strokeStyle = '#475569';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(islandX - 24 * pxPerMeter, seabedY + 8);
      c.lineTo(islandX - 15 * pxPerMeter, mslY + 2);
      c.lineTo(islandX - 11 * pxPerMeter, cliffTopY + 4);
      c.lineTo(islandX - 6 * pxPerMeter, cliffTopY);
      c.lineTo(islandX + 18 * pxPerMeter, cliffTopY);
      c.lineTo(islandX + 26 * pxPerMeter, seabedY + 8);
      c.closePath();
      c.fill();
      c.stroke();

      // Green turf top
      c.fillStyle = '#166534';
      c.fillRect(islandX - 10 * pxPerMeter, cliffTopY - 2, 26 * pxPerMeter, 4);

      // Striped Lighthouse Tower
      const lhX = islandX + 1 * pxPerMeter;
      const lhH = 17.5 * pxPerMeter;
      const stripes = 6;
      for (let i = 0; i < stripes; i++) {
        const y0 = cliffTopY - ((i + 1) / stripes) * lhH;
        const wBottom = (3.4 - (i / stripes) * 1.1) * pxPerMeter;
        c.fillStyle = i % 2 === 0 ? '#DC2626' : '#F8FAFC';
        c.fillRect(lhX - wBottom * 0.5, y0, wBottom, lhH / stripes + 0.6);
      }

      // Lantern room + pulsing light beam
      const lanternY = cliffTopY - lhH - 3.2 * pxPerMeter;
      const beamAlpha = 0.14 + 0.12 * Math.sin(timeSec * 2.2);
      const beamGrad = c.createLinearGradient(lhX, lanternY, lhX - 48 * pxPerMeter, lanternY + 12);
      beamGrad.addColorStop(0, `rgba(254, 240, 138, ${beamAlpha * 1.8})`);
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      c.fillStyle = beamGrad;
      c.beginPath();
      c.moveTo(lhX, lanternY + 2);
      c.lineTo(lhX - 54 * pxPerMeter, lanternY - 12 * pxPerMeter);
      c.lineTo(lhX - 54 * pxPerMeter, lanternY + 16 * pxPerMeter);
      c.closePath();
      c.fill();

      c.fillStyle = '#FEF08A';
      c.fillRect(lhX - 1.3 * pxPerMeter, lanternY, 2.6 * pxPerMeter, 3.2 * pxPerMeter);
      c.fillStyle = '#991B1B';
      c.beginPath();
      c.moveTo(lhX - 1.9 * pxPerMeter, lanternY);
      c.lineTo(lhX, lanternY - 2.6 * pxPerMeter);
      c.lineTo(lhX + 1.9 * pxPerMeter, lanternY);
      c.closePath();
      c.fill();

      // Cliff wave splash spray when shoaling waves crash
      if (isSlammed) {
        c.fillStyle = 'rgba(240, 249, 255, 0.82)';
        for (let s = 0; s < 12; s++) {
          const sx = islandX - 12 * pxPerMeter - (s * 4.5 + ((timeSec * 42 + s * 17) % 24));
          const sy = cliffTopY + 18 - Math.abs(Math.sin(timeSec * 6 + s)) * 28;
          c.beginPath();
          c.arc(sx, sy, 2.4 + (s % 3), 0, Math.PI * 2);
          c.fill();
        }
      }

      if (showHuman) {
        drawHumanFigure2D(c, islandX - 7 * pxPerMeter, cliffTopY - 2, pxPerMeter);
      }
      c.restore();
    };

    const drawCustom2DSilhouette = (
      c: CanvasRenderingContext2D,
      cx: number,
      waterY: number,
      pitchRad: number,
      pxPerMeter: number,
      sil: Custom2DSilhouette,
      showHuman: boolean
    ) => {
      c.save();
      c.translate(cx, waterY);
      c.rotate(-pitchRad);

      const targetW = 18 * pxPerMeter;
      if (sil.img && sil.img.complete && sil.img.naturalWidth > 0) {
        const aspect = sil.img.naturalHeight / sil.img.naturalWidth;
        const targetH = Math.min(22 * pxPerMeter, targetW * aspect);
        c.drawImage(sil.img, -targetW * 0.5, -targetH * 0.78, targetW, targetH);
        if (showHuman) {
          drawHumanFigure2D(c, 0, -targetH * 0.78, pxPerMeter);
        }
      } else {
        c.fillStyle = '#38BDF8';
        c.fillRect(-targetW * 0.4, -18, targetW * 0.8, 22);
      }
      c.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const {
        params: p,
        presetId: preset,
        running: isRun,
        custom2D: c2d,
        onTelemetry: emitHud,
        onAdvanceRogueAge: tickAge,
      } = stateRef.current;

      if (isRun) {
        simTime += dt;
        if (p.roguePulseAgeSec !== null) {
          tickAge(dt);
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(320, Math.floor(rect.width));
      const cssH = Math.max(300, Math.floor(rect.height));
      if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Stormy North Sea Midnight Sky Backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, cssH);
      skyGrad.addColorStop(0, '#040812');
      skyGrad.addColorStop(0.45, '#0B172A');
      skyGrad.addColorStop(0.62, '#13243B');
      skyGrad.addColorStop(1, '#050C18');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, cssW, cssH);

      // Coordinate mapping: xM in [-75..+75] -> [0..cssW], MSL around 58% height
      const worldSpanXM = 150;
      const pxPerMeterX = cssW / worldSpanXM;
      const pxPerMeterY = Math.max(3.6, Math.min(6.4, cssH / 76));
      const mslY = cssH * 0.56;

      // Subtle elevation ruler lines (+20m, +10m, 0m MSL, -10m)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.font = '500 10px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.textAlign = 'left';
      [25, 15, 5, 0, -10].forEach((elevM) => {
        const yPx = mslY - elevM * pxPerMeterY;
        if (yPx < 18 || yPx > cssH - 22) return;
        ctx.beginPath();
        ctx.setLineDash(elevM === 0 ? [5, 5] : [2, 6]);
        ctx.moveTo(42, yPx);
        ctx.lineTo(cssW - 12, yPx);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(`${elevM >= 0 ? '+' : ''}${elevM}m`, 8, yPx + 3.5);
      });

      // Compute telemetry & vessel kinematics
      const telemetry = computeOceanTelemetry(simTime, p, preset);
      if (now - lastHudUpdate > 95) {
        lastHudUpdate = now;
        emitHud(telemetry);
      }

      // Smooth floating vessel heave/pitch
      const alpha = 1 - Math.exp(-8 * dt);
      smoothHeave += (telemetry.vessel.heaveM - smoothHeave) * alpha;
      smoothPitch += (telemetry.vessel.pitchRad - smoothPitch) * alpha;

      // Sample ocean surface & seabed across horizontal pixels
      const steps = 160;
      const surfacePts: Array<{ xPx: number; yPx: number; yM: number; foam: number; breaking: boolean }> = [];
      const seabedPts: Array<{ xPx: number; yPx: number }> = [];

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const xM = (u - 0.5) * worldSpanXM;
        const xPx = u * cssW;
        const samp = sampleOceanSurface(xM, 0, simTime, p, preset);
        const yPx = mslY - samp.y * pxPerMeterY;
        surfacePts.push({ xPx, yPx, yM: samp.y, foam: samp.foam, breaking: samp.isBreaking });

        const localD = computeLocalDepthM(xM, p, preset);
        // Map depth [2..200 m] onto visible lower canvas band [mslY + 12 .. cssH - 12]
        const depthNorm = Math.min(1, localD / 90);
        const seabedYPx = Math.min(cssH - 8, mslY + 12 + depthNorm * (cssH - mslY - 20));
        seabedPts.push({ xPx, yPx: seabedYPx });
      }

      // 2. Draw fixed underwater structures behind water fill (Oil Rig legs / Island cliff)
      const centerX = cssW * 0.5;
      const centerSeabedY = seabedPts[Math.floor(steps * 0.5)].yPx;

      // 3. Draw Ocean Water Volume Gradient
      const waterGrad = ctx.createLinearGradient(0, mslY - 26 * pxPerMeterY, 0, cssH);
      waterGrad.addColorStop(0, 'rgba(34, 211, 238, 0.52)');
      waterGrad.addColorStop(0.28, 'rgba(14, 116, 144, 0.78)');
      waterGrad.addColorStop(0.58, 'rgba(12, 52, 92, 0.92)');
      waterGrad.addColorStop(1, 'rgba(4, 15, 32, 0.98)');

      ctx.beginPath();
      ctx.moveTo(0, cssH);
      for (let i = 0; i < surfacePts.length; i++) {
        ctx.lineTo(surfacePts[i].xPx, surfacePts[i].yPx);
      }
      ctx.lineTo(cssW, cssH);
      ctx.closePath();
      ctx.fillStyle = waterGrad;
      ctx.fill();

      // 4. Draw Seabed Bathymetry Slope (especially vivid in Tsunami & Island modes)
      ctx.beginPath();
      ctx.moveTo(0, cssH);
      for (let i = 0; i < seabedPts.length; i++) {
        ctx.lineTo(seabedPts[i].xPx, seabedPts[i].yPx);
      }
      ctx.lineTo(cssW, cssH);
      ctx.closePath();
      const bedGrad = ctx.createLinearGradient(0, mslY, 0, cssH);
      bedGrad.addColorStop(0, '#334155');
      bedGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = bedGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < seabedPts.length; i++) {
        if (i === 0) ctx.moveTo(seabedPts[i].xPx, seabedPts[i].yPx);
        else ctx.lineTo(seabedPts[i].xPx, seabedPts[i].yPx);
      }
      ctx.stroke();

      // 5. Optional 2D Airy Water Particle Orbits (Circular in Deep Water vs Elliptical in Shallow Water)
      if (p.showParticleOrbits && (p.mode === 'swell' || p.mode === 'tsunami')) {
        const orbits = sampleAiryParticleOrbits(simTime, p, 9, 3);
        orbits.forEach((orb) => {
          const ax = orb.u * cssW;
          const localSeabed = seabedPts[Math.min(steps, Math.round(orb.u * steps))].yPx;
          const colHeight = Math.max(26, localSeabed - (mslY + 8));
          const ay = mslY + 12 + orb.depthFraction * colHeight * 0.88;
          const rx = Math.max(3, Math.min(22, orb.radiusXM * pxPerMeterY * 0.85));
          const ry = Math.max(1.4, Math.min(22, orb.radiusYM * pxPerMeterY * 0.85));

          // Orbit ellipse outline
          ctx.strokeStyle =
            orb.circularity > 0.72
              ? 'rgba(56, 189, 248, 0.48)'
              : 'rgba(251, 191, 36, 0.56)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(ax, ay, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Instantaneous orbiting water parcel dot
          const px = ax + (orb.dxM / Math.max(0.01, orb.radiusXM)) * rx;
          const py = ay - (orb.dyM / Math.max(0.01, orb.radiusYM)) * ry;
          ctx.fillStyle = orb.circularity > 0.72 ? '#7DD3FC' : '#FDE047';
          ctx.beginPath();
          ctx.arc(px, py, 2.6, 0, Math.PI * 2);
          ctx.fill();
        });

        // Clear Airy orbit regime annotation
        ctx.font = '600 10.5px ui-monospace, monospace';
        ctx.fillStyle = p.waterDepthM >= 35 ? '#7DD3FC' : '#FDE047';
        ctx.textAlign = 'left';
        ctx.fillText(
          p.waterDepthM >= 35
            ? 'Orbit Partikel Airy: Melingkar (Laut Dalam d ≥ λ/2)'
            : 'Orbit Partikel Airy: Elips Pipih (Laut Dangkal — Gesekan Dasar)',
          54,
          cssH - 14
        );
      }

      // 6. Draw Active Marine Object / Structure + 1.75 m Human Scale Figure
      if (preset === 'oil_rig') {
        drawOilRig2D(
          ctx,
          centerX,
          mslY,
          centerSeabedY,
          pxPerMeterY,
          telemetry.vessel.isDeckSlammed,
          p.showHumanScale
        );
      } else if (preset === 'island_lighthouse') {
        const islandIdx = Math.min(steps, Math.round(0.78 * steps));
        const islandX = islandIdx / steps * cssW;
        drawIslandLighthouse2D(
          ctx,
          islandX,
          mslY,
          seabedPts[islandIdx].yPx,
          pxPerMeterY,
          telemetry.vessel.isDeckSlammed,
          p.showHumanScale,
          simTime
        );
      } else if (preset === 'sampan') {
        const boatY = mslY - smoothHeave * pxPerMeterY;
        drawSampan2D(ctx, centerX, boatY, smoothPitch, pxPerMeterY, p.showHumanScale);
      } else if (preset === 'cargo_ship') {
        const shipY = mslY - smoothHeave * pxPerMeterY;
        drawCargoShip2D(ctx, centerX, shipY, smoothPitch, pxPerMeterY, p.showHumanScale);
      } else if (preset === 'custom' && c2d) {
        const customY = mslY - smoothHeave * pxPerMeterY;
        drawCustom2DSilhouette(ctx, centerX, customY, smoothPitch, pxPerMeterY, c2d, p.showHumanScale);
      }

      // 7. Crisp Glowing Wave Crest Line & Breaking Whitecap Foam on top
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = telemetry.isRogueWave ? '#38BDF8' : '#2DD4BF';
      ctx.beginPath();
      for (let i = 0; i < surfacePts.length; i++) {
        if (i === 0) ctx.moveTo(surfacePts[i].xPx, surfacePts[i].yPx);
        else ctx.lineTo(surfacePts[i].xPx, surfacePts[i].yPx);
      }
      ctx.stroke();

      // Whitecap foam crests where wave steepness / breaking is high
      for (let i = 1; i < surfacePts.length - 1; i++) {
        const pt = surfacePts[i];
        if (pt.foam > 0.32 || pt.breaking) {
          ctx.fillStyle = `rgba(240, 249, 255, ${Math.min(0.95, 0.35 + pt.foam * 0.65)})`;
          ctx.beginPath();
          ctx.arc(pt.xPx, pt.yPx - 1.2, 1.8 + pt.foam * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Peak / Rogue Hole Marker Callout on highest crest (or deepest trough in Rogue Hole mode)
      let extremeIdx = 0;
      for (let i = 1; i < surfacePts.length; i++) {
        if (p.rogueHoleMode) {
          if (surfacePts[i].yM < surfacePts[extremeIdx].yM) extremeIdx = i;
        } else {
          if (surfacePts[i].yM > surfacePts[extremeIdx].yM) extremeIdx = i;
        }
      }
      const exPt = surfacePts[extremeIdx];
      if (Math.abs(exPt.yM) > 3.5) {
        ctx.fillStyle = telemetry.isRogueWave ? '#EF4444' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(exPt.xPx, exPt.yPx, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const labelText = p.rogueHoleMode
          ? `Rogue Hole: ${exPt.yM.toFixed(1)} m`
          : `Puncak: +${exPt.yM.toFixed(1)} m`;
        const clampedX = Math.max(76, Math.min(cssW - 76, exPt.xPx));
        const clampedY = Math.max(24, Math.min(cssH - 30, exPt.yPx + (p.rogueHoleMode ? 22 : -14)));
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = telemetry.isRogueWave ? '#FCA5A5' : '#BAE6FD';
        ctx.fillText(labelText, clampedX, clampedY);
      }

      // Context hint badge (top-right inside canvas)
      ctx.font = '600 10.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
      ctx.fillText(
        `Kedalaman: ${p.waterDepthM} m · Hs: ${p.significantHeightM.toFixed(1)} m · θ: ${p.crossingAngleDeg}°`,
        cssW - 14,
        22
      );

      // Tsunami coastal shoaling zone label
      if (p.mode === 'tsunami') {
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText('LAUT DALAM (~1 m · Cepat √gd)', 54, 42);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FDBA74';
        ctx.fillText('SHOALING PANTAI (20–30 m · Melambat)', cssW - 14, 42);
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative w-full h-[430px] sm:h-[470px] rounded-2xl overflow-hidden border border-white/12 bg-[#040812]">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};
