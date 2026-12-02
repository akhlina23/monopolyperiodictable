import React, { useEffect, useRef } from 'react';
import {
  OceanPresetId,
  OceanSimParams,
  OceanTelemetry,
  computeLocalDepthM,
  computeOceanTelemetry,
  getWindCompassInfo,
  resolveEffectiveWindKnots,
  sampleAiryParticleOrbits,
  sampleGerstnerOceanPoint,
} from './oceanWavePhysics';
import { OceanWindCompassHUD } from './OceanWindCompassHUD';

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

function drawRoundedRectPath(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

/**
 * 2D High-Contrast Ocean & Rogue Wave Hydrodynamics Cross-Section Canvas:
 *  - Clean Island Shoreline Collision (`Pulau & Mercusuar`): waves shoal, break & burst into translucent
 *    coastal mist spray right against the left rock cliff while the rock interior remains completely solid
 *  - Smooth multi-layer luminous wave crests & feathered breaking foam ribbons (zero chunky white circles)
 *  - Collision-free high-contrast crest/trough callout pill with automatic Oil Rig & Lighthouse avoidance
 *  - Animated directional 2D storm wind/rain streaks + Corner Wind Direction Compass HUD
 *  - Real-time bathymetry slope, Airy particle orbits, 1.75 m Human Scale, and Custom 2D upload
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

    let smoothHeave = 0;
    let smoothPitch = 0;

    // Pre-seeded deterministic 2D sky wind/rain streaks (zero per-frame allocations)
    const rainCount = 72;
    const rainSeeds = Array.from({ length: rainCount }, (_, i) => ({
      u: ((i * 37.3) % 100) / 100,
      v: ((i * 53.7) % 100) / 100,
      len: 14 + (i % 5) * 4.5,
      speed: 0.78 + (i % 4) * 0.14,
      alpha: 0.12 + (i % 3) * 0.06,
    }));

    const drawHumanFigure2D = (
      c: CanvasRenderingContext2D,
      px: number,
      feetPy: number,
      pxPerMeter: number
    ) => {
      const hPx = Math.max(8, 1.75 * pxPerMeter);
      c.save();
      c.translate(px, feetPy);

      c.fillStyle = 'rgba(250, 204, 21, 0.22)';
      c.beginPath();
      c.arc(0, -hPx * 0.5, Math.max(8, hPx * 0.72), 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = '#F97316';
      c.lineWidth = Math.max(1.8, hPx * 0.14);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-hPx * 0.12, 0);
      c.lineTo(-hPx * 0.06, -hPx * 0.48);
      c.moveTo(hPx * 0.12, 0);
      c.lineTo(hPx * 0.06, -hPx * 0.48);
      c.stroke();

      c.fillStyle = '#F97316';
      c.fillRect(-hPx * 0.16, -hPx * 0.78, hPx * 0.32, hPx * 0.34);

      c.fillStyle = '#FACC15';
      c.beginPath();
      c.arc(0, -hPx * 0.88, Math.max(2.1, hPx * 0.13), 0, Math.PI * 2);
      c.fill();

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
      c.strokeStyle = '#64748B';
      c.lineWidth = Math.max(4, 1.3 * pxPerMeter);
      c.beginPath();
      c.moveTo(cx - halfSpan * 1.15, seabedY + 6);
      c.lineTo(cx - halfSpan * 0.85, deckY);
      c.moveTo(cx + halfSpan * 1.15, seabedY + 6);
      c.lineTo(cx + halfSpan * 0.85, deckY);
      c.stroke();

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

      c.fillStyle = isSlammed ? '#7F1D1D' : '#1E293B';
      c.fillRect(cx - halfSpan * 1.25, deckY - 3, halfSpan * 2.5, 9);
      c.fillStyle = '#F59E0B';
      c.fillRect(cx - halfSpan * 1.3, deckY - 5, halfSpan * 2.6, 3.5);
      c.fillStyle = '#0F172A';
      c.fillRect(cx - halfSpan * 1.3, upperDeckY, halfSpan * 2.6, deckY - upperDeckY - 4);

      c.fillStyle = '#CBD5E1';
      c.fillRect(
        cx - halfSpan * 1.1,
        upperDeckY - 6.5 * pxPerMeter,
        8.5 * pxPerMeter,
        6.5 * pxPerMeter
      );
      c.fillStyle = '#FDE047';
      for (let wi = 0; wi < 3; wi++) {
        c.fillRect(
          cx - halfSpan * 0.95 + wi * 2.4 * pxPerMeter,
          upperDeckY - 4.5 * pxPerMeter,
          1.4 * pxPerMeter,
          1.2 * pxPerMeter
        );
      }

      const heliX = cx - halfSpan * 1.75;
      c.fillStyle = '#334155';
      c.fillRect(heliX - 3.5 * pxPerMeter, upperDeckY - 2, 7.5 * pxPerMeter, 4);
      c.fillStyle = '#FACC15';
      c.fillRect(heliX - 3.5 * pxPerMeter, upperDeckY - 3.5, 7.5 * pxPerMeter, 2);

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

      c.strokeStyle = '#F59E0B';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(cx + halfSpan * 1.05, upperDeckY);
      c.lineTo(cx + halfSpan * 1.05, upperDeckY - 4 * pxPerMeter);
      c.lineTo(cx + halfSpan * 2.15, upperDeckY - 11.5 * pxPerMeter);
      c.stroke();

      c.fillStyle = '#EF4444';
      c.beginPath();
      c.arc(derrickBaseX, derrickTopY - 3, 3.2, 0, Math.PI * 2);
      c.fill();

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

      c.fillStyle = '#991B1B';
      c.beginPath();
      c.moveTo(-L * 0.48, 0);
      c.lineTo(L * 0.44, 0);
      c.lineTo(L * 0.38, H * 0.48);
      c.lineTo(-L * 0.45, H * 0.48);
      c.closePath();
      c.fill();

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

      c.fillStyle = '#F1F5F9';
      c.fillRect(-L * 0.44, -H * 2.1, L * 0.16, H * 1.38);
      c.fillStyle = '#020617';
      c.fillRect(-L * 0.32, -H * 1.95, L * 0.04, H * 0.25);
      c.fillStyle = '#EA580C';
      c.fillRect(-L * 0.46, -H * 2.45, L * 0.055, H * 0.55);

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
      shoreImpactX: number,
      shoreWaterY: number,
      shoreWaveHeightM: number,
      mslY: number,
      seabedY: number,
      pxPerMeter: number,
      showHuman: boolean,
      timeSec: number,
      cssW: number,
      cssH: number
    ) => {
      const cliffTopY = mslY - 10.5 * pxPerMeter;
      c.save();

      // Solid opaque basalt cliff silhouette anchored cleanly to seabed (completely occludes any water behind rock)
      const rockGrad = c.createLinearGradient(0, cliffTopY, 0, cssH);
      rockGrad.addColorStop(0, '#334155');
      rockGrad.addColorStop(0.45, '#1E293B');
      rockGrad.addColorStop(1, '#0B1324');
      c.fillStyle = rockGrad;
      c.strokeStyle = '#64748B';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(shoreImpactX - 18, seabedY + 12);
      c.lineTo(shoreImpactX - 2, mslY + 6);
      c.lineTo(shoreImpactX + 9, cliffTopY + 12);
      c.lineTo(islandX - 9 * pxPerMeter, cliffTopY);
      c.lineTo(cssW + 10, cliffTopY);
      c.lineTo(cssW + 10, cssH + 10);
      c.lineTo(shoreImpactX - 18, cssH + 10);
      c.closePath();
      c.fill();
      c.stroke();

      // Subtle basalt rock strata lines on cliff face
      c.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      c.lineWidth = 1;
      for (let r = 1; r <= 3; r++) {
        const sy = cliffTopY + r * 14;
        c.beginPath();
        c.moveTo(shoreImpactX + 10, sy);
        c.lineTo(cssW - 6, sy + 4);
        c.stroke();
      }

      // Coastal grass cap on cliff top
      c.fillStyle = '#166534';
      c.fillRect(islandX - 9.5 * pxPerMeter, cliffTopY - 2.5, cssW - (islandX - 9.5 * pxPerMeter) + 10, 4.5);

      // Striped Lighthouse Tower
      const lhX = islandX + 1.5 * pxPerMeter;
      const lhH = 17.5 * pxPerMeter;
      const stripes = 6;
      for (let i = 0; i < stripes; i++) {
        const y0 = cliffTopY - ((i + 1) / stripes) * lhH;
        const wBottom = (3.4 - (i / stripes) * 1.1) * pxPerMeter;
        c.fillStyle = i % 2 === 0 ? '#DC2626' : '#F8FAFC';
        c.fillRect(lhX - wBottom * 0.5, y0, wBottom, lhH / stripes + 0.6);
      }

      // Lantern room + properly oriented outward-flaring spotlight cone (narrow apex inside lantern!)
      const lanternY = cliffTopY - lhH - 3.2 * pxPerMeter;
      const beamAlpha = 0.14 + 0.1 * Math.sin(timeSec * 2.1);
      const beamGrad = c.createLinearGradient(lhX, lanternY, lhX - 58 * pxPerMeter, lanternY + 12);
      beamGrad.addColorStop(0, `rgba(254, 240, 138, ${beamAlpha * 1.9})`);
      beamGrad.addColorStop(0.55, `rgba(254, 240, 138, ${beamAlpha * 0.55})`);
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      c.fillStyle = beamGrad;
      c.beginPath();
      c.moveTo(lhX, lanternY + 1.6 * pxPerMeter);
      c.lineTo(lhX - 58 * pxPerMeter, lanternY - 10 * pxPerMeter);
      c.lineTo(lhX - 58 * pxPerMeter, lanternY + 18 * pxPerMeter);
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

      // Smooth Animated Translucent Coastal Breaking Foam & Splash Plumes right on Left Shoreline Slope
      const splashEnergy = Math.max(0.18, Math.min(1, (shoreWaveHeightM + 2.2) / 9.5));
      const splashBaseY = Math.min(mslY + 4, Math.max(cliffTopY + 2, shoreWaterY));

      // Layered translucent spray mist cloud right at impact point
      for (let layer = 0; layer < 4; layer++) {
        const phase = (timeSec * 1.65 + layer * 0.27) % 1;
        const plumeR = (10 + phase * 22) * splashEnergy;
        const px = shoreImpactX - 4 - phase * 16 * splashEnergy + Math.sin(timeSec * 3 + layer) * 3;
        const py = splashBaseY - phase * (28 * splashEnergy);
        const alpha = (1 - phase) * 0.42 * splashEnergy;
        const mistGrad = c.createRadialGradient(px, py, 1, px, py, plumeR);
        mistGrad.addColorStop(0, `rgba(240, 249, 255, ${alpha})`);
        mistGrad.addColorStop(0.55, `rgba(186, 230, 253, ${alpha * 0.45})`);
        mistGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
        c.fillStyle = mistGrad;
        c.beginPath();
        c.arc(px, py, plumeR, 0, Math.PI * 2);
        c.fill();
      }

      // Delicate upward-curving coastal spray wisps (no big chunky dots)
      c.strokeStyle = `rgba(224, 242, 254, ${0.32 + 0.35 * splashEnergy})`;
      c.lineWidth = 1.4;
      c.lineCap = 'round';
      for (let s = 0; s < 6; s++) {
        const p = (timeSec * 1.9 + s * 0.19) % 1;
        const spread = (s - 2.5) * 4.5;
        const sx = shoreImpactX - 2 - p * (14 + s * 2.8) * splashEnergy;
        const sy = splashBaseY - Math.sin(p * Math.PI) * (24 + s * 4.2) * splashEnergy + spread * 0.4;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - 5.5, sy - 3.5 * (1 - p));
        c.stroke();
      }

      if (showHuman) {
        drawHumanFigure2D(c, islandX - 7 * pxPerMeter, cliffTopY - 2.5, pxPerMeter);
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

      // Coordinate mapping: xM in [-75..+75] -> [0..cssW], MSL at 57% height
      const worldSpanXM = 150;
      const pxPerMeterY = Math.max(3.6, Math.min(6.4, cssH / 76));
      const mslY = cssH * 0.57;

      // 1b. Subtle Animated 2D Directional Wind & Rain Streaks sweeping across sky
      const windKnots = resolveEffectiveWindKnots(p);
      const windNorm = (windKnots - 5) / 70;
      const compass = getWindCompassInfo(p.windDirectionDeg ?? 90);
      // Horizontal wind drift projected onto 2D cross-section (-1..+1), gently non-zero even at 0°/180°
      const windDirX2D =
        Math.abs(compass.dirX) > 0.12 ? compass.dirX : compass.dirZ <= 0 ? 0.25 : -0.25;
      const windSlidePxPerSec = windDirX2D * (65 + windNorm * 280);
      const rainFallPxPerSec = 95 + windNorm * 160;
      const skyBottomY = mslY + 8;

      ctx.save();
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      for (let i = 0; i < rainCount; i++) {
        const s = rainSeeds[i];
        const rx =
          (((s.u * cssW + simTime * windSlidePxPerSec * s.speed) % cssW) + cssW) % cssW;
        const ry =
          (((s.v * skyBottomY + simTime * rainFallPxPerSec * s.speed) % skyBottomY) + skyBottomY) %
          skyBottomY;
        const dx = windDirX2D * s.len * (0.45 + windNorm * 0.95);
        const dy = s.len * (0.65 + (1 - windNorm) * 0.35);
        ctx.strokeStyle = `rgba(186, 230, 253, ${s.alpha * (0.45 + windNorm * 0.85)})`;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - dx, ry - dy);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle elevation ruler lines (+25m, +15m, +5m, 0m MSL, -10m)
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

      const alpha = 1 - Math.exp(-8 * dt);
      smoothHeave += (telemetry.vessel.heaveM - smoothHeave) * alpha;
      smoothPitch += (telemetry.vessel.pitchRad - smoothPitch) * alpha;

      // Sample ocean surface (with 2D Island Shoreline Damping) & seabed
      const steps = 180;
      const surfacePts: Array<{
        xPx: number;
        yPx: number;
        xM: number;
        yM: number;
        foam: number;
        breaking: boolean;
        shoreSplash: number;
      }> = [];
      const seabedPts: Array<{ xPx: number; yPx: number }> = [];

      // Island shoreline geometry in 2D
      const islandIdx = Math.min(steps, Math.round(0.78 * steps));
      const islandX = (islandIdx / steps) * cssW;
      // Seaward cliff toe aligns with xM ≈ +25.5 m where wave smoothly damps & splashes
      const shoreCutoffXM = 26.5;
      const shoreImpactX = ((shoreCutoffXM / worldSpanXM) + 0.5) * cssW;

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const xM = (u - 0.5) * worldSpanXM;
        const xPx = u * cssW;
        const samp = sampleGerstnerOceanPoint(xM, 0, simTime, p, preset, true);
        const yPx = mslY - samp.y * pxPerMeterY;
        surfacePts.push({
          xPx,
          yPx,
          xM,
          yM: samp.y,
          foam: samp.foam,
          breaking: samp.isBreaking,
          shoreSplash: samp.shoreSplash,
        });

        const localD = computeLocalDepthM(xM, p, preset);
        const depthNorm = Math.min(1, localD / 90);
        const seabedYPx = Math.min(cssH - 8, mslY + 12 + depthNorm * (cssH - mslY - 20));
        seabedPts.push({ xPx, yPx: seabedYPx });
      }

      const centerX = cssW * 0.5;
      const centerSeabedY = seabedPts[Math.floor(steps * 0.5)].yPx;

      // Cutoff index for water crest rendering in Island mode so curve terminates smoothly at cliff rock
      const visibleWaveEndIdx =
        preset === 'island_lighthouse'
          ? Math.max(
              2,
              surfacePts.findIndex((pt) => pt.xM >= shoreCutoffXM + 1.5)
            )
          : surfacePts.length - 1;
      const safeWaveEndIdx =
        visibleWaveEndIdx > 2 ? visibleWaveEndIdx : surfacePts.length - 1;

      // 2. Draw Ocean Water Volume Gradient
      const waterGrad = ctx.createLinearGradient(0, mslY - 26 * pxPerMeterY, 0, cssH);
      waterGrad.addColorStop(0, 'rgba(34, 211, 238, 0.54)');
      waterGrad.addColorStop(0.28, 'rgba(14, 116, 144, 0.80)');
      waterGrad.addColorStop(0.58, 'rgba(12, 52, 92, 0.93)');
      waterGrad.addColorStop(1, 'rgba(4, 15, 32, 0.98)');

      ctx.beginPath();
      ctx.moveTo(0, cssH);
      for (let i = 0; i <= safeWaveEndIdx; i++) {
        ctx.lineTo(surfacePts[i].xPx, surfacePts[i].yPx);
      }
      ctx.lineTo(surfacePts[safeWaveEndIdx].xPx, cssH);
      ctx.closePath();
      ctx.fillStyle = waterGrad;
      ctx.fill();

      // 3. Draw Seabed Bathymetry Slope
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

      // 4. Optional 2D Airy Water Particle Orbits
      if (p.showParticleOrbits && (p.mode === 'swell' || p.mode === 'tsunami')) {
        const orbits = sampleAiryParticleOrbits(simTime, p, 9, 3);
        orbits.forEach((orb) => {
          const ax = orb.u * cssW;
          if (preset === 'island_lighthouse' && ax > shoreImpactX - 18) return;
          const localSeabed = seabedPts[Math.min(steps, Math.round(orb.u * steps))].yPx;
          const colHeight = Math.max(26, localSeabed - (mslY + 8));
          const ay = mslY + 12 + orb.depthFraction * colHeight * 0.88;
          const rx = Math.max(3, Math.min(22, orb.radiusXM * pxPerMeterY * 0.85));
          const ry = Math.max(1.4, Math.min(22, orb.radiusYM * pxPerMeterY * 0.85));

          ctx.strokeStyle =
            orb.circularity > 0.72
              ? 'rgba(56, 189, 248, 0.48)'
              : 'rgba(251, 191, 36, 0.56)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(ax, ay, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();

          const px = ax + (orb.dxM / Math.max(0.01, orb.radiusXM)) * rx;
          const py = ay - (orb.dyM / Math.max(0.01, orb.radiusYM)) * ry;
          ctx.fillStyle = orb.circularity > 0.72 ? '#7DD3FC' : '#FDE047';
          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });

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

      // 5. Smooth Glowing Wave Crest Line & Layered Translucent Breaking Foam (ZERO chunky circular dots!)
      // Soft subsurface crest glow halo
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = 7.0;
      ctx.strokeStyle = telemetry.isRogueWave
        ? 'rgba(56, 189, 248, 0.24)'
        : 'rgba(45, 212, 191, 0.20)';
      ctx.beginPath();
      for (let i = 0; i <= safeWaveEndIdx; i++) {
        if (i === 0) ctx.moveTo(surfacePts[i].xPx, surfacePts[i].yPx);
        else ctx.lineTo(surfacePts[i].xPx, surfacePts[i].yPx);
      }
      ctx.stroke();

      // Primary crisp luminous wave surface stroke
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = telemetry.isRogueWave ? '#38BDF8' : '#2DD4BF';
      ctx.beginPath();
      for (let i = 0; i <= safeWaveEndIdx; i++) {
        if (i === 0) ctx.moveTo(surfacePts[i].xPx, surfacePts[i].yPx);
        else ctx.lineTo(surfacePts[i].xPx, surfacePts[i].yPx);
      }
      ctx.stroke();

      // Smooth continuous breaking whitecap foam ribbon & delicate downwind mist wisps
      for (let i = 1; i < safeWaveEndIdx; i++) {
        const prev = surfacePts[i - 1];
        const pt = surfacePts[i];
        if (pt.foam <= 0.26 && !pt.breaking) continue;

        const intensity = Math.min(1, pt.foam * 1.05);
        // Smooth tapered whitecap foam segment lying cleanly on the crest skin
        ctx.strokeStyle = `rgba(240, 249, 255, ${(0.28 + intensity * 0.62).toFixed(2)})`;
        ctx.lineWidth = 1.6 + intensity * 2.8;
        ctx.beginPath();
        ctx.moveTo(prev.xPx, prev.yPx - 0.8);
        ctx.lineTo(pt.xPx, pt.yPx - 0.8);
        ctx.stroke();

        // Subtle feathered translucent mist spray strictly on actively breaking crests
        if ((pt.breaking || intensity > 0.65) && i % 3 === 0) {
          const mistR = 5.5 + intensity * 6.5;
          const mistGrad = ctx.createRadialGradient(
            pt.xPx + windDirX2D * 3,
            pt.yPx - 3.5,
            0.5,
            pt.xPx + windDirX2D * 3,
            pt.yPx - 3.5,
            mistR
          );
          mistGrad.addColorStop(0, `rgba(240, 249, 255, ${(0.26 * intensity).toFixed(2)})`);
          mistGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.fillStyle = mistGrad;
          ctx.beginPath();
          ctx.arc(pt.xPx + windDirX2D * 3, pt.yPx - 3.5, mistR, 0, Math.PI * 2);
          ctx.fill();

          // Delicate downwind spray wisp line
          ctx.strokeStyle = `rgba(224, 242, 254, ${(0.34 * intensity).toFixed(2)})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(pt.xPx, pt.yPx - 1.5);
          ctx.lineTo(
            pt.xPx + windDirX2D * (6 + intensity * 9),
            pt.yPx - 4.5 - intensity * 4.5
          );
          ctx.stroke();
        }
      }
      ctx.restore();

      // 6. Draw Active Marine Object / Structure + 1.75 m Human Scale Figure
      // Island draws cleanly ON TOP of shoreline water tail so basalt interior stays 100% solid & clean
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
        const shoreSamplePt = surfacePts[Math.max(0, safeWaveEndIdx - 4)];
        drawIslandLighthouse2D(
          ctx,
          islandX,
          shoreImpactX,
          shoreSamplePt.yPx,
          shoreSamplePt.yM,
          mslY,
          seabedPts[islandIdx].yPx,
          pxPerMeterY,
          p.showHumanScale,
          simTime,
          cssW,
          cssH
        );
      } else if (preset === 'sampan') {
        const boatY = mslY - smoothHeave * pxPerMeterY;
        drawSampan2D(ctx, centerX, boatY, smoothPitch, pxPerMeterY, p.showHumanScale);
      } else if (preset === 'cargo_ship') {
        const shipY = mslY - smoothHeave * pxPerMeterY;
        drawCargoShip2D(ctx, centerX, shipY, smoothPitch, pxPerMeterY, p.showHumanScale);
      } else if (preset === 'custom' && c2d) {
        const customY = mslY - smoothHeave * pxPerMeterY;
        drawCustom2DSilhouette(
          ctx,
          centerX,
          customY,
          smoothPitch,
          pxPerMeterY,
          c2d,
          p.showHumanScale
        );
      }

      // 7. Clean Collision-Free Peak / Rogue Hole Marker Callout (dark rounded pill + structure avoidance)
      let extremeIdx = 0;
      const searchEndIdx = preset === 'island_lighthouse' ? Math.max(4, safeWaveEndIdx - 2) : safeWaveEndIdx;
      for (let i = 1; i <= searchEndIdx; i++) {
        if (p.rogueHoleMode) {
          if (surfacePts[i].yM < surfacePts[extremeIdx].yM) extremeIdx = i;
        } else {
          if (surfacePts[i].yM > surfacePts[extremeIdx].yM) extremeIdx = i;
        }
      }
      const exPt = surfacePts[extremeIdx];
      if (Math.abs(exPt.yM) > 1.8) {
        const accentHex = telemetry.isRogueWave ? '#EF4444' : '#38BDF8';
        const textHex = telemetry.isRogueWave ? '#FCA5A5' : '#E0F2FE';

        // Crisp crest anchor dot
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.arc(exPt.xPx, exPt.yPx, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#040812';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const labelText = p.rogueHoleMode
          ? `Rogue Hole: ${exPt.yM.toFixed(1)} m`
          : `Puncak: +${exPt.yM.toFixed(1)} m`;
        ctx.font = 'bold 11px ui-monospace, monospace';
        const pillW = Math.ceil(ctx.measureText(labelText).width) + 18;
        const pillH = 22;

        // Start cleanly above crest (or below trough in Rogue Hole mode)
        let labelCenterX = Math.max(pillW * 0.5 + 48, Math.min(cssW - pillW * 0.5 - 14, exPt.xPx));
        let labelCenterY = Math.max(
          36,
          Math.min(cssH - 36, exPt.yPx + (p.rogueHoleMode ? 28 : -26))
        );

        // Avoid top-right Corner Wind Compass HUD (~215px × 76px)
        if (labelCenterX + pillW * 0.5 > cssW - 220 && labelCenterY - pillH * 0.5 < 84) {
          labelCenterX = Math.min(labelCenterX, cssW - 228 - pillW * 0.5);
        }

        // Avoid Oil Rig superstructure & derrick around centerX
        if (preset === 'oil_rig') {
          const rigHalfAvoid = 16 * pxPerMeterY + pillW * 0.5;
          const rigDeckBottom = mslY - 12 * pxPerMeterY;
          if (
            Math.abs(labelCenterX - centerX) < rigHalfAvoid &&
            labelCenterY < rigDeckBottom
          ) {
            const shiftLeft = exPt.xPx <= centerX;
            labelCenterX = shiftLeft
              ? Math.max(pillW * 0.5 + 48, centerX - rigHalfAvoid - 6)
              : Math.min(cssW - 228 - pillW * 0.5, centerX + rigHalfAvoid + 6);
          }
        }

        // Avoid Island Cliff & Lighthouse tower on the right
        if (preset === 'island_lighthouse') {
          const maxSafeX = shoreImpactX - pillW * 0.5 - 12;
          if (labelCenterX > maxSafeX) {
            labelCenterX = Math.max(pillW * 0.5 + 48, maxSafeX);
          }
        }

        // Draw crisp subtle dashed connector line from peak dot to callout pill
        ctx.save();
        ctx.strokeStyle = telemetry.isRogueWave
          ? 'rgba(248, 113, 113, 0.72)'
          : 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(exPt.xPx, exPt.yPx);
        ctx.lineTo(labelCenterX, labelCenterY + (p.rogueHoleMode ? -pillH * 0.5 : pillH * 0.5));
        ctx.stroke();
        ctx.setLineDash([]);

        // Dark high-contrast pill box
        drawRoundedRectPath(
          ctx,
          labelCenterX - pillW * 0.5,
          labelCenterY - pillH * 0.5,
          pillW,
          pillH,
          7
        );
        ctx.fillStyle = 'rgba(7, 17, 32, 0.90)';
        ctx.fill();
        ctx.strokeStyle = telemetry.isRogueWave
          ? 'rgba(239, 68, 68, 0.78)'
          : 'rgba(56, 189, 248, 0.62)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = textHex;
        ctx.fillText(labelText, labelCenterX, labelCenterY + 0.5);
        ctx.restore();
      }

      // Top-Left compact status line (clear of top-right Compass HUD)
      ctx.font = '600 10.5px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = p.depthLimited ? '#FCD34D' : 'rgba(203, 213, 225, 0.88)';
      ctx.fillText(
        `d: ${p.waterDepthM} m · Hs: ${p.significantHeightM.toFixed(1)} m${
          p.depthLimited ? ' (Batas Pecah Dangkal)' : ''
        }`,
        52,
        22
      );

      if (p.mode === 'tsunami') {
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText('LAUT DALAM (~1 m · Cepat √gd)', 52, 39);
        ctx.fillStyle = '#FDBA74';
        ctx.fillText('SHOALING PANTAI →', Math.max(245, shoreImpactX - 125), 39);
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
      {/* Matching Corner Wind Direction Compass HUD */}
      <OceanWindCompassHUD params={params} />
    </div>
  );
};
