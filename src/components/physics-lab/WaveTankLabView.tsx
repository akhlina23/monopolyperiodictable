import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Activity,
  AlertTriangle,
  Anchor,
  Box,
  Compass,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Ship,
  Upload,
  User,
  Waves,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_WAVE_SOLVER_CONFIG,
  StandingBoundaryEnd,
  WAVE_GRID_H,
  WAVE_GRID_W,
  WAVE_MODES,
  WaveLabMode,
  WaveSolverConfig,
  WaveTank2DSolver,
  WaveTelemetry,
  computeDopplerTelemetry,
  computeStandingWaveHudMetrics,
  computeStandingWaveOmegaRadSec,
  computeStandingWaveProfile,
} from './wavePhysics';
import {
  DEFAULT_OCEAN_PARAMS,
  MAX_WIND_KNOTS,
  MIN_WIND_KNOTS,
  OCEAN_PRESETS,
  OCEAN_WAVE_MODES,
  OceanPresetId,
  OceanSimParams,
  OceanTelemetry,
  OceanWaveMode,
  computeCoupledHsFromWindAndDepth,
  computeDepthBreakingCapHs,
  computeOceanTelemetry,
  computeWindKnotsFromTargetHs,
  getBeaufortScaleInfo,
  getWindCompassInfo,
  resolveEffectiveWindKnots,
} from './oceanWavePhysics';
import { Custom2DSilhouette, OceanRogueWave2D } from './OceanRogueWave2D';
import { Custom3DUploadedVessel, OceanRogueWave3D } from './OceanRogueWave3D';
import { loadOceanCustom3DModel } from './oceanPresets3D';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';

export type WaveLabCategory = 'ocean' | 'basic';

export interface WaveTankLabViewProps {
  viewMode: '2d' | '3d';
  onViewModeChange: (mode: '2d' | '3d') => void;
}

/* ============================================================================
 * CATEGORY A — 2D CLASSICAL WAVE & ACOUSTICS CANVAS
 * ========================================================================== */

interface BasicWave2DProps {
  mode: WaveLabMode;
  frequencyHz: number;
  machNumber: number;
  damping: number;
  running: boolean;
  resetNonce: number;
  solverConfig: WaveSolverConfig;
  showWavelengthBracket: boolean;
  probePos: { u: number; v: number };
  onProbePosChange: (pos: { u: number; v: number }) => void;
  onTelemetry: (t: WaveTelemetry, osc: number[]) => void;
}

const BasicWave2DCanvas: React.FC<BasicWave2DProps> = ({
  mode,
  frequencyHz,
  machNumber,
  damping,
  running,
  resetNonce,
  solverConfig,
  showWavelengthBracket,
  probePos,
  onProbePosChange,
  onTelemetry,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const solverRef = useRef<WaveTank2DSolver>(new WaveTank2DSolver(mode));
  const draggingProbeRef = useRef(false);

  const stateRef = useRef({
    mode,
    frequencyHz,
    machNumber,
    damping,
    running,
    solverConfig,
    showWavelengthBracket,
    probePos,
    onTelemetry,
  });
  stateRef.current = {
    mode,
    frequencyHz,
    machNumber,
    damping,
    running,
    solverConfig,
    showWavelengthBracket,
    probePos,
    onTelemetry,
  };

  useEffect(() => {
    solverRef.current.configure(solverConfig);
  }, [solverConfig]);

  useEffect(() => {
    solverRef.current.setMode(mode);
    solverRef.current.configure(solverConfig);
  }, [mode, resetNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const offscreen = document.createElement('canvas');
    offscreen.width = WAVE_GRID_W;
    offscreen.height = WAVE_GRID_H;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return;
    const imgData = offCtx.createImageData(WAVE_GRID_W, WAVE_GRID_H);

    let rafId = 0;
    let lastHud = 0;
    let simTimeSec = 0;
    let standingPhaseRad = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;
      const solver = solverRef.current;
      let probeVal = 0;

      if (s.running) {
        simTimeSec += dt;
        // Continuous phase integration strictly coupled to frequencyHz (ω ∝ f) so low Hz oscillates slowly and high Hz vibrates rapidly without phase jumps
        standingPhaseRad += dt * computeStandingWaveOmegaRadSec(s.frequencyHz);
        probeVal = solver.step(
          s.frequencyHz,
          s.machNumber,
          s.damping,
          s.probePos.u,
          s.probePos.v,
          2
        );
      }

      if (now - lastHud > 85) {
        lastHud = now;
        const tel = computeDopplerTelemetry(
          s.mode,
          s.frequencyHz,
          s.machNumber,
          solver.sourceU,
          solver.sourceV,
          s.probePos.u,
          s.probePos.v,
          probeVal
        );
        s.onTelemetry(tel, solver.getOrderedOscilloscope());
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(320, Math.floor(rect.width));
      const cssH = Math.max(320, Math.floor(rect.height));
      if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (s.mode === 'standing') {
        // Dedicated Crisp Standing Wave Harmonics & Node/Antinode Visualizer
        ctx.fillStyle = '#060B16';
        ctx.fillRect(0, 0, cssW, cssH);

        const padX = 52;
        const rightX = cssW - 44;
        const midY = cssH * 0.54;
        const spanW = rightX - padX;
        const ampPx = cssH * 0.23;

        // Subtle grid
        ctx.strokeStyle = 'rgba(148,163,184,0.12)';
        ctx.lineWidth = 1;
        for (let g = 0; g <= 8; g++) {
          const gx = padX + (g / 8) * spanW;
          ctx.beginPath();
          ctx.moveTo(gx, 62);
          ctx.lineTo(gx, cssH - 42);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.setLineDash([5, 5]);
        ctx.moveTo(padX, midY);
        ctx.lineTo(rightX, midY);
        ctx.stroke();
        ctx.setLineDash([]);

        const profile = computeStandingWaveProfile(
          s.solverConfig.standingHarmonicN,
          s.solverConfig.standingEnd,
          simTimeSec,
          120,
          { phaseRad: standingPhaseRad, frequencyHz: s.frequencyHz }
        );
        const hudMetrics = computeStandingWaveHudMetrics(s.frequencyHz);

        // Positive & Negative Standing Envelope (dashed)
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        profile.samples.forEach((pt, idx) => {
          const px = padX + pt.u * spanW;
          const py = midY - pt.envPos * ampPx;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        ctx.beginPath();
        profile.samples.forEach((pt, idx) => {
          const px = padX + pt.u * spanW;
          const py = midY - pt.envNeg * ampPx;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        // Filled luminous standing wave body
        ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
        ctx.beginPath();
        ctx.moveTo(padX, midY);
        profile.samples.forEach((pt) => {
          ctx.lineTo(padX + pt.u * spanW, midY - pt.y * ampPx);
        });
        ctx.lineTo(rightX, midY);
        ctx.closePath();
        ctx.fill();

        // Live Oscillating String / Wave Curve
        ctx.strokeStyle = '#2DD4BF';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        profile.samples.forEach((pt, idx) => {
          const px = padX + pt.u * spanW;
          const py = midY - pt.y * ampPx;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // End Boundary Clamp (Left Fixed Clamp + Right Fixed Clamp or Free Ring)
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(padX - 8, midY - 26, 8, 52);
        if (s.solverConfig.standingEnd === 'fixed') {
          ctx.fillRect(rightX, midY - 26, 8, 52);
        } else {
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(rightX + 4, midY - ampPx - 18);
          ctx.lineTo(rightX + 4, midY + ampPx + 18);
          ctx.stroke();
          const lastSample = profile.samples[profile.samples.length - 1];
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(rightX + 4, midY - lastSample.y * ampPx, 7, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Clearly Mark Simpul (Nodes) on Center Axis
        ctx.font = 'bold 10.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        profile.nodesU.forEach((u, idx) => {
          const nx = padX + u * spanW;
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.arc(nx, midY, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#FDA4AF';
          ctx.fillText(`S${idx + 1}`, nx, midY + 19);
        });

        // Clearly Mark Perut (Antinodes) at Envelope Maxima
        profile.antinodesU.forEach((u, idx) => {
          const ax = padX + u * spanW;
          const ay = midY - ampPx;
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(ax, ay, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.fillText(`P${idx + 1}`, ax, ay - 10);
        });

        // Toggleable 1-Wavelength (λ) Bracket Indicator between two matching crests/nodes
        if (s.showWavelengthBracket) {
          let uStart = 0;
          let uEnd = 1;
          let bracketText = `1λ = ${hudMetrics.wavelengthCm.toFixed(1)} cm`;
          let guideFromY = midY;

          if (profile.wavelengthRatio <= 1.001) {
            // Prefer spanning 1 full wavelength between matching positive antinodes (P1 -> P3) if both fit, else matching nodes (S1 -> S3)
            if (
              profile.antinodesU.length >= 3 &&
              profile.antinodesU[0] + profile.wavelengthRatio <= 1.001
            ) {
              uStart = profile.antinodesU[0];
              uEnd = profile.antinodesU[0] + profile.wavelengthRatio;
              guideFromY = midY + ampPx;
            } else {
              uStart = profile.nodesU[0] ?? 0;
              uEnd = Math.min(1, uStart + profile.wavelengthRatio);
              guideFromY = midY + 24;
            }
          } else {
            // Fundamental n=1 spans ½λ (fixed) or ¼λ (free) across string length L
            const fracLabel = s.solverConfig.standingEnd === 'fixed' ? '½λ' : '¼λ';
            const fracCm =
              s.solverConfig.standingEnd === 'fixed'
                ? hudMetrics.wavelengthCm * 0.5
                : hudMetrics.wavelengthCm * 0.25;
            bracketText = `${fracLabel} = ${fracCm.toFixed(1)} cm  (1λ = ${hudMetrics.wavelengthCm.toFixed(1)} cm)`;
            guideFromY = midY + 24;
          }

          const bx1 = padX + uStart * spanW;
          const bx2 = padX + uEnd * spanW;
          const bracketY = cssH - 22;

          // Subtle vertical reference guides
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(bx1, guideFromY);
          ctx.lineTo(bx1, bracketY);
          ctx.moveTo(bx2, guideFromY);
          ctx.lineTo(bx2, bracketY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Horizontal dimension line + end ticks + arrowheads
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(bx1, bracketY);
          ctx.lineTo(bx2, bracketY);
          ctx.moveTo(bx1, bracketY - 6);
          ctx.lineTo(bx1, bracketY + 6);
          ctx.moveTo(bx2, bracketY - 6);
          ctx.lineTo(bx2, bracketY + 6);
          // Arrowheads
          ctx.moveTo(bx1 + 7, bracketY - 4);
          ctx.lineTo(bx1 + 1, bracketY);
          ctx.lineTo(bx1 + 7, bracketY + 4);
          ctx.moveTo(bx2 - 7, bracketY - 4);
          ctx.lineTo(bx2 - 1, bracketY);
          ctx.lineTo(bx2 - 7, bracketY + 4);
          ctx.stroke();

          // Dark label backing centered cleanly on the bracket
          ctx.font = 'bold 11px ui-monospace, monospace';
          const textW = ctx.measureText(bracketText).width;
          const midBx = Math.max(
            padX + textW * 0.5 + 8,
            Math.min(rightX - textW * 0.5 - 8, (bx1 + bx2) * 0.5)
          );
          ctx.fillStyle = '#060B16';
          ctx.fillRect(midBx - textW * 0.5 - 8, bracketY - 10, textW + 16, 20);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
          ctx.lineWidth = 1;
          ctx.strokeRect(midBx - textW * 0.5 - 8, bracketY - 10, textW + 16, 20);
          ctx.fillStyle = '#BAE6FD';
          ctx.textAlign = 'center';
          ctx.fillText(bracketText, midBx, bracketY + 4);
        }

        // Top Canvas HUD: Live Frequency, Period & Wavelength Badge + Harmonic Legend
        const freqBadgeText = `f = ${hudMetrics.frequencyHz} Hz · T = ${hudMetrics.periodMs.toFixed(2)} ms · λ = ${hudMetrics.wavelengthCm.toFixed(1)} cm`;
        ctx.font = 'bold 11.5px ui-monospace, monospace';
        const badgeW = Math.min(cssW - 32, ctx.measureText(freqBadgeText).width + 24);
        ctx.fillStyle = 'rgba(7, 17, 32, 0.94)';
        ctx.fillRect(14, 10, badgeW, 26);
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(14, 10, badgeW, 26);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#5EEAD4';
        ctx.fillText(freqBadgeText, 26, 27);

        // Second subtle line for Harmonic Mode + Simpul/Perut counts
        ctx.font = '600 10.5px ui-monospace, monospace';
        ctx.fillStyle = '#CBD5E1';
        ctx.fillText(
          `Harmonik ke-${profile.harmonicN} · ${profile.endMode === 'fixed' ? 'Ujung Terikat (Fixed-Fixed)' : 'Ujung Bebas (Fixed-Free)'} · λ = ${profile.wavelengthRatio.toFixed(2)} L`,
          16,
          51
        );
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FDA4AF';
        ctx.fillText(`● Simpul (${profile.nodesU.length})`, cssW - 122, 27);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(`● Perut (${profile.antinodesU.length})`, cssW - 16, 27);

        ctx.restore();
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Render 2D FDTD wave field pixels
      const pixels = imgData.data;
      for (let i = 0; i < WAVE_GRID_W * WAVE_GRID_H; i++) {
        const p = i * 4;
        if (solver.wall[i]) {
          pixels[p] = 148;
          pixels[p + 1] = 163;
          pixels[p + 2] = 184;
          pixels[p + 3] = 255;
          continue;
        }
        const v = Math.max(-1.4, Math.min(1.4, solver.curr[i]));
        const norm = v / 1.4;
        if (norm >= 0) {
          pixels[p] = Math.round(10 + norm * 220);
          pixels[p + 1] = Math.round(28 + norm * 225);
          pixels[p + 2] = Math.round(52 + norm * 203);
        } else {
          const neg = -norm;
          pixels[p] = Math.round(10 + neg * 150);
          pixels[p + 1] = Math.round(26 + neg * 22);
          pixels[p + 2] = Math.round(52 + neg * 175);
        }
        pixels[p + 3] = 255;
      }
      offCtx.putImageData(imgData, 0, 0);

      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(offscreen, 0, 0, cssW, cssH);

      // Right-Edge Live Intensity Screen Graph in Double-Slit Young Mode
      if (s.mode === 'double_slit') {
        const screenProfile = solver.getScreenIntensityNormalized();
        const stripW = 74;
        const baseX = cssW - stripW - 10;

        ctx.fillStyle = 'rgba(2, 6, 23, 0.84)';
        ctx.fillRect(baseX, 10, stripW, cssH - 20);
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(baseX, 10, stripW, cssH - 20);

        // Bright/Dark Fringe Bar
        for (let y = 0; y < WAVE_GRID_H; y++) {
          const val = screenProfile[y];
          const py = 10 + (y / WAVE_GRID_H) * (cssH - 20);
          const barH = (cssH - 20) / WAVE_GRID_H + 1;
          ctx.fillStyle = `rgba(45, 212, 191, ${0.08 + val * 0.92})`;
          ctx.fillRect(baseX + 2, py, 10, barH);
        }

        // Intensity Curve I(y)
        ctx.strokeStyle = '#5EEAD4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let y = 0; y < WAVE_GRID_H; y++) {
          const val = screenProfile[y];
          const px = baseX + 16 + val * (stripW - 22);
          const py = 10 + (y / (WAVE_GRID_H - 1)) * (cssH - 20);
          if (y === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.font = 'bold 9.5px ui-monospace, monospace';
        ctx.fillStyle = '#99F6E4';
        ctx.textAlign = 'center';
        ctx.fillText('Layar I(y)', baseX + stripW * 0.5, 23);
      }

      // 2-Point source indicators
      if (s.mode === 'two_point') {
        const sx = 0.28 * cssW;
        const sepPx = (s.solverConfig.twoPointHalfSep / WAVE_GRID_H) * cssH;
        const cy = cssH * 0.5;
        [cy - sepPx, cy + sepPx].forEach((py, idx) => {
          ctx.fillStyle = idx === 0 ? '#2DD4BF' : '#F59E0B';
          ctx.beginPath();
          ctx.arc(sx, py, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        });
      }

      // Doppler source & Mach shockwave cone overlay
      if (s.mode === 'doppler') {
        const sx = solver.sourceU * cssW;
        const sy = solver.sourceV * cssH;

        if (s.machNumber > 1.01) {
          const halfAngle = Math.asin(Math.min(1, 1 / s.machNumber));
          const coneLen = cssW * 0.52;
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - Math.cos(halfAngle) * coneLen, sy - Math.sin(halfAngle) * coneLen);
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - Math.cos(halfAngle) * coneLen, sy + Math.sin(halfAngle) * coneLen);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(sx, sy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Draggable Microphone Probe
      const px = s.probePos.u * cssW;
      const py = s.probePos.v * cssH;
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = '#FEF08A';
      ctx.textAlign = 'center';
      ctx.fillText('MIC PROBE', px, py - 15);

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const updateProbeFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const u = Math.max(0.06, Math.min(0.86, (clientX - rect.left) / rect.width));
    const v = Math.max(0.08, Math.min(0.92, (clientY - rect.top) / rect.height));
    onProbePosChange({ u, v });
  };

  return (
    <div className="relative w-full h-[430px] sm:h-[470px] rounded-2xl overflow-hidden border border-white/12 bg-[#060B16]">
      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-crosshair"
        onPointerDown={(e) => {
          draggingProbeRef.current = true;
          updateProbeFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingProbeRef.current) {
            updateProbeFromPointer(e.clientX, e.clientY);
          }
        }}
        onPointerUp={() => {
          draggingProbeRef.current = false;
        }}
        onPointerLeave={() => {
          draggingProbeRef.current = false;
        }}
      />
    </div>
  );
};

/* ============================================================================
 * CATEGORY A — 3D CLASSICAL WAVE HEIGHTFIELD MESH (Three.js)
 * ========================================================================== */

interface BasicWave3DProps {
  mode: WaveLabMode;
  frequencyHz: number;
  machNumber: number;
  damping: number;
  running: boolean;
  resetNonce: number;
  solverConfig: WaveSolverConfig;
  probePos: { u: number; v: number };
  onTelemetry: (t: WaveTelemetry, osc: number[]) => void;
}

const _wTrough = new THREE.Color(0x0b1630);
const _wMid = new THREE.Color(0x0d5d73);
const _wCrest = new THREE.Color(0x2dd4bf);
const _wPeak = new THREE.Color(0xeefdfa);
const _wTmp = new THREE.Color();

const BasicWave3DScene: React.FC<BasicWave3DProps> = ({
  mode,
  frequencyHz,
  machNumber,
  damping,
  running,
  resetNonce,
  solverConfig,
  probePos,
  onTelemetry,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const solverRef = useRef<WaveTank2DSolver>(new WaveTank2DSolver(mode));

  const stateRef = useRef({
    mode,
    frequencyHz,
    machNumber,
    damping,
    running,
    solverConfig,
    probePos,
    onTelemetry,
  });
  stateRef.current = {
    mode,
    frequencyHz,
    machNumber,
    damping,
    running,
    solverConfig,
    probePos,
    onTelemetry,
  };

  useEffect(() => {
    solverRef.current.configure(solverConfig);
  }, [solverConfig]);

  useEffect(() => {
    solverRef.current.setMode(mode);
    solverRef.current.configure(solverConfig);
  }, [mode, resetNonce]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(340, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);
    scene.fog = new THREE.FogExp2(0x060b16, 0.018);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 200);
    camera.position.set(0, 18.5, 22.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 9;
    controls.maxDistance = 48;
    controls.target.set(0, 0, 0);
    controls.update();

    // Balanced cyan/amber studio rim lighting
    scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.95));
    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 2.0);
    dirLight.position.set(14, 24, 14);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0x2dd4bf, 1.2);
    rimLight.position.set(-16, 10, -14);
    scene.add(rimLight);

    const tankW = 24;
    const tankD = 16;
    const planeGeo = new THREE.PlaneGeometry(tankW, tankD, WAVE_GRID_W - 1, WAVE_GRID_H - 1);
    planeGeo.rotateX(-Math.PI / 2);
    const posAttr = planeGeo.attributes.position as THREE.BufferAttribute;
    const colArr = new Float32Array(posAttr.count * 3);
    planeGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

    const planeMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.22,
      metalness: 0.16,
      clearcoat: 0.65,
      side: THREE.DoubleSide,
    });
    const waveMesh = new THREE.Mesh(planeGeo, planeMat);
    scene.add(waveMesh);

    const grid = new THREE.GridHelper(28, 28, 0x1e3a5f, 0x111e33);
    grid.position.y = -2.6;
    scene.add(grid);

    const probePin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 3.2, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.5,
      })
    );
    scene.add(probePin);

    const handleResize = () => {
      if (!mountRef.current || disposed) return;
      const w = Math.max(320, mountRef.current.clientWidth);
      const h = Math.max(340, mountRef.current.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let lastHud = 0;
    let frameCount = 0;

    const tick = () => {
      if (disposed) return;
      const s = stateRef.current;
      const solver = solverRef.current;

      let probeVal = 0;
      if (s.running) {
        probeVal = solver.step(
          s.frequencyHz,
          s.machNumber,
          s.damping,
          s.probePos.u,
          s.probePos.v,
          2
        );
      }

      const now = performance.now();
      if (now - lastHud > 95) {
        lastHud = now;
        const tel = computeDopplerTelemetry(
          s.mode,
          s.frequencyHz,
          s.machNumber,
          solver.sourceU,
          solver.sourceV,
          s.probePos.u,
          s.probePos.v,
          probeVal
        );
        s.onTelemetry(tel, solver.getOrderedOscilloscope());
      }

      const colAttr = planeGeo.attributes.color as THREE.BufferAttribute;
      for (let y = 0; y < WAVE_GRID_H; y++) {
        for (let x = 0; x < WAVE_GRID_W; x++) {
          const idx = y * WAVE_GRID_W + x;
          if (solver.wall[idx]) {
            posAttr.setY(idx, 1.35);
            colAttr.setXYZ(idx, 0.65, 0.72, 0.82);
          } else {
            const v = Math.max(-1.6, Math.min(1.6, solver.curr[idx]));
            posAttr.setY(idx, v * 1.45);
            const t = (v + 1.4) / 2.8;
            if (t < 0.4) {
              _wTmp.lerpColors(_wTrough, _wMid, Math.max(0, t / 0.4));
            } else if (t < 0.78) {
              _wTmp.lerpColors(_wMid, _wCrest, (t - 0.4) / 0.38);
            } else {
              _wTmp.lerpColors(_wCrest, _wPeak, Math.min(1, (t - 0.78) / 0.22));
            }
            colAttr.setXYZ(idx, _wTmp.r, _wTmp.g, _wTmp.b);
          }
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      frameCount++;
      if (!isSoftwareGl || frameCount % 2 === 0) {
        planeGeo.computeVertexNormals();
      }

      probePin.position.set(
        (s.probePos.u - 0.5) * tankW,
        probeVal * 1.45 + 1.4,
        (s.probePos.v - 0.5) * tankD
      );

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleSoftwareAfterDraw(
          renderer,
          () => disposed,
          (id) => {
            frameId = id;
          },
          tick
        );
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      envTex.dispose();
      planeGeo.dispose();
      planeMat.dispose();
      probePin.geometry.dispose();
      (probePin.material as THREE.Material).dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-[430px] sm:h-[470px] rounded-2xl overflow-hidden border border-white/12 bg-[#060B16]">
      <div ref={mountRef} className="w-full h-full" />
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#060B16]/85 border border-white/12 text-[10.5px] font-mono text-[#99F6E4]">
        Heightfield Gelombang 3D · Drag Orbit · Scroll Zoom
      </div>
    </div>
  );
};

/* ============================================================================
 * UNIFIED ALL-IN-ONE WAVE & OCEAN HYDRODYNAMICS LAB (2D & 3D)
 * ========================================================================== */

export const WaveTankLabView: React.FC<WaveTankLabViewProps> = ({
  viewMode,
  onViewModeChange,
}) => {
  // Confirmed Phase 1 default: Open directly in Ocean & Rogue Wave Simulator (Category B)
  const [category, setCategory] = useState<WaveLabCategory>('ocean');
  const [running, setRunning] = useState<boolean>(true);

  // Category B — Ocean & Rogue Wave State (Default: Draupner Offshore Oil Rig + Stormy North Sea 3D)
  const [oceanParams, setOceanParams] = useState<OceanSimParams>(DEFAULT_OCEAN_PARAMS);
  const [oceanPreset, setOceanPreset] = useState<OceanPresetId>('oil_rig');
  const [oceanTelemetry, setOceanTelemetry] = useState<OceanTelemetry>(() =>
    computeOceanTelemetry(0, DEFAULT_OCEAN_PARAMS, 'oil_rig')
  );
  const [custom2D, setCustom2D] = useState<Custom2DSilhouette | null>(null);
  const [custom3D, setCustom3D] = useState<Custom3DUploadedVessel | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);

  // Category A — Classical Waves & Acoustics State
  const [basicMode, setBasicMode] = useState<WaveLabMode>('double_slit');
  const [frequencyHz, setFrequencyHz] = useState<number>(360);
  const [machNumber, setMachNumber] = useState<number>(1.35);
  const [damping, setDamping] = useState<number>(0.18);
  const [solverConfig, setSolverConfig] = useState<WaveSolverConfig>(DEFAULT_WAVE_SOLVER_CONFIG);
  const [showWavelengthBracket, setShowWavelengthBracket] = useState<boolean>(true);
  const [probePos, setProbePos] = useState<{ u: number; v: number }>({ u: 0.72, v: 0.5 });
  const [resetNonce, setResetNonce] = useState<number>(0);
  const [basicTelemetry, setBasicTelemetry] = useState<WaveTelemetry>(() =>
    computeDopplerTelemetry('double_slit', 360, 1.35, 0.18, 0.5, 0.72, 0.5, 0)
  );
  const [oscSamples, setOscSamples] = useState<number[]>(() => new Array(120).fill(0));

  const file2DInputRef = useRef<HTMLInputElement | null>(null);
  const file3DInputRef = useRef<HTMLInputElement | null>(null);

  // Cleanup custom 2D URL & 3D uploaded geometry on unmount
  useEffect(() => {
    return () => {
      if (custom2D?.url) URL.revokeObjectURL(custom2D.url);
      if (custom3D?.group) disposeObject3DTree(custom3D.group);
    };
  }, []);

  const updateOcean = useCallback((patch: Partial<OceanSimParams>) => {
    setOceanParams((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleAdvanceRogueAge = useCallback((dtSec: number) => {
    setOceanParams((prev) => {
      if (prev.roguePulseAgeSec === null) return prev;
      const nextAge = prev.roguePulseAgeSec + dtSec;
      return { ...prev, roguePulseAgeSec: nextAge > 11.5 ? null : nextAge };
    });
  }, []);

  const handleWindKnotsChange = useCallback((nextKnots: number) => {
    setOceanParams((prev) => {
      const coupled = computeCoupledHsFromWindAndDepth(
        nextKnots,
        prev.waterDepthM,
        prev.crossingAngleDeg,
        prev.mode
      );
      return {
        ...prev,
        windSpeedKnots: coupled.windSpeedKnots,
        windEnergyPct: coupled.windEnergyPct,
        significantHeightM: coupled.significantHeightM,
        depthLimited: coupled.depthLimited,
      };
    });
  }, []);

  const handleWaterDepthChange = useCallback((nextDepthM: number) => {
    setOceanParams((prev) => {
      const currentKnots = resolveEffectiveWindKnots(prev);
      const coupled = computeCoupledHsFromWindAndDepth(
        currentKnots,
        nextDepthM,
        prev.crossingAngleDeg,
        prev.mode
      );
      return {
        ...prev,
        waterDepthM: nextDepthM,
        significantHeightM: coupled.significantHeightM,
        windEnergyPct: coupled.windEnergyPct,
        depthLimited: coupled.depthLimited,
      };
    });
  }, []);

  const handleCrossingAngleChange = useCallback((nextAngleDeg: number) => {
    setOceanParams((prev) => {
      const currentKnots = resolveEffectiveWindKnots(prev);
      const coupled = computeCoupledHsFromWindAndDepth(
        currentKnots,
        prev.waterDepthM,
        nextAngleDeg,
        prev.mode
      );
      return {
        ...prev,
        crossingAngleDeg: nextAngleDeg,
        significantHeightM: coupled.significantHeightM,
        depthLimited: coupled.depthLimited,
      };
    });
  }, []);

  const handleManualHsChange = useCallback((targetHsM: number) => {
    setOceanParams((prev) => {
      const coupled = computeWindKnotsFromTargetHs(
        targetHsM,
        prev.waterDepthM,
        prev.crossingAngleDeg,
        prev.mode
      );
      return {
        ...prev,
        significantHeightM: coupled.significantHeightM,
        windSpeedKnots: coupled.windSpeedKnots,
        windEnergyPct: coupled.windEnergyPct,
        depthLimited: coupled.depthLimited,
      };
    });
  }, []);

  const handleTriggerRogueWave = useCallback(() => {
    setRunning(true);
    setOceanParams((prev) => {
      const targetDepth = Math.max(prev.waterDepthM, 35);
      const targetKnots = Math.max(resolveEffectiveWindKnots(prev), 61);
      const coupled = computeCoupledHsFromWindAndDepth(
        targetKnots,
        targetDepth,
        prev.crossingAngleDeg,
        prev.mode
      );
      return {
        ...prev,
        waterDepthM: targetDepth,
        windSpeedKnots: coupled.windSpeedKnots,
        windEnergyPct: coupled.windEnergyPct,
        significantHeightM: coupled.significantHeightM,
        depthLimited: coupled.depthLimited,
        roguePulseAgeSec: 0.01,
      };
    });
  }, []);

  const handleSelectOceanMode = useCallback((mode: OceanWaveMode) => {
    setOceanParams((prev) => {
      const nextDepth = mode === 'tsunami' ? 120 : mode === 'crossing_seas' ? 70 : prev.waterDepthM;
      const nextAngle = mode === 'crossing_seas' ? 45 : prev.crossingAngleDeg;
      const currentKnots = resolveEffectiveWindKnots(prev);
      const coupled = computeCoupledHsFromWindAndDepth(currentKnots, nextDepth, nextAngle, mode);
      return {
        ...prev,
        mode,
        waterDepthM: nextDepth,
        crossingAngleDeg: nextAngle,
        significantHeightM: coupled.significantHeightM,
        windEnergyPct: coupled.windEnergyPct,
        depthLimited: coupled.depthLimited,
        rogueHoleMode: mode === 'crossing_seas' ? prev.rogueHoleMode : false,
        roguePulseAgeSec: mode === 'tsunami' ? 0.01 : prev.roguePulseAgeSec,
      };
    });
    if (mode === 'tsunami') {
      setOceanPreset('island_lighthouse');
    }
  }, []);

  const handle2DFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setUploadError(null);
      const okTypes = ['image/png', 'image/jpeg', 'image/svg+xml'];
      if (!okTypes.includes(file.type) && !/\.(png|jpe?g|svg)$/i.test(file.name)) {
        setUploadError('Format 2D tidak didukung. Unggah gambar PNG, JPG, atau SVG.');
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        if (custom2D?.url) URL.revokeObjectURL(custom2D.url);
        setCustom2D({ url, name: file.name, img });
        setOceanPreset('custom');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setUploadError('Gagal membaca file gambar 2D.');
      };
      img.src = url;
    },
    [custom2D]
  );

  const handle3DFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setUploadError(null);
      setUploading(true);
      try {
        const loaded = await loadOceanCustom3DModel(file);
        if (custom3D?.group) {
          disposeObject3DTree(custom3D.group);
        }
        setCustom3D({
          group: loaded.group,
          humanAnchor: loaded.humanAnchor,
          label: loaded.label,
          nonce: Date.now(),
        });
        setOceanPreset('custom');
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Gagal memuat model 3D.');
      } finally {
        setUploading(false);
      }
    },
    [custom3D]
  );

  const handleBasicTelemetry = useCallback((t: WaveTelemetry, osc: number[]) => {
    setBasicTelemetry(t);
    setOscSamples(osc);
  }, []);

  const oscPolyline = oscSamples
    .map((v, i) => {
      const x = (i / Math.max(1, oscSamples.length - 1)) * 220;
      const y = 30 - Math.max(-1.4, Math.min(1.4, v)) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <section
      className={`rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4 ${
        viewMode === '3d' ? 'bg-slate-950/82' : 'bg-slate-950/65 backdrop-blur-md'
      }`}
    >
      {/* Top Unified Header: Category Switcher (Ocean vs Basic) + Crisp 2D/3D Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-mono text-[#5EEAD4]">
            <span>Wave &amp; Ocean Hydrodynamics Lab</span>
            <span aria-hidden="true">·</span>
            <span>{category === 'ocean' ? 'Hidrodinamika Laut & Rogue Wave' : 'Gelombang Fisika & Akustik'}</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4F1EA]">
            All-in-One Wave &amp; Ocean Hydrodynamics Lab
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Switcher */}
          <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setCategory('ocean')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                category === 'ocean'
                  ? 'bg-[#0D9488] text-white shadow-[0_4px_14px_rgba(13,148,136,0.45)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Waves className="w-3.5 h-3.5" />
              <span>Laut &amp; Rogue Wave</span>
            </button>
            <button
              type="button"
              onClick={() => setCategory('basic')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                category === 'basic'
                  ? 'bg-[#0284C7] text-white shadow-[0_4px_14px_rgba(2,132,199,0.45)]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Fisika Dasar &amp; Akustik</span>
            </button>
          </div>

          {/* 2D / 3D View Toggle */}
          <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onViewModeChange('2d')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                viewMode === '2d'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>2D</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('3d')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                viewMode === '3d'
                  ? 'bg-[#F59E0B] text-slate-950 font-bold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D</span>
            </button>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CATEGORY B: HIDRODINAMIKA LAUT & ROGUE WAVE SIMULATOR (2D & 3D)       */}
      {/* ===================================================================== */}
      {category === 'ocean' && (
        <div className="space-y-4">
          {/* 5 Ocean Mechanisms Selector Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {OCEAN_WAVE_MODES.map((m) => {
              const active = oceanParams.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectOceanMode(m.id)}
                  className={`text-left p-2.5 rounded-xl border cursor-pointer transition-all ${
                    active
                      ? 'bg-[#0D9488]/24 border-[#2DD4BF]/75 text-[#F4F1EA]'
                      : 'bg-slate-900/60 border-white/10 text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <div className="text-[10.5px] font-mono text-[#5EEAD4]">{m.badgeText}</div>
                  <div className="font-display text-xs font-bold mt-0.5 leading-snug">
                    {m.shortLabel}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Main 2-Zone Stage: Viewport (8 cols) + Ocean Console (4 cols) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-8 space-y-3">
              {viewMode === '3d' ? (
                <OceanRogueWave3D
                  params={oceanParams}
                  presetId={oceanPreset}
                  running={running}
                  custom3D={custom3D}
                  onTelemetry={setOceanTelemetry}
                  onAdvanceRogueAge={handleAdvanceRogueAge}
                />
              ) : (
                <OceanRogueWave2D
                  params={oceanParams}
                  presetId={oceanPreset}
                  running={running}
                  custom2D={custom2D}
                  onTelemetry={setOceanTelemetry}
                  onAdvanceRogueAge={handleAdvanceRogueAge}
                />
              )}

              {/* Live 5-Card Ocean Hydrodynamics Telemetry Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Tinggi Puncak Maks</div>
                  <div className="font-mono tabular-nums text-lg font-bold text-[#38BDF8] mt-0.5">
                    {oceanTelemetry.crestMaxM >= 0 ? '+' : ''}
                    {oceanTelemetry.crestMaxM.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-[#94A3B8]">m</span>
                  </div>
                  <div className="text-[10px] font-mono text-[#94A3B8]">
                    Lembah {oceanTelemetry.troughMinM.toFixed(1)} m
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Trough-to-Peak (H_max)</div>
                  <div className="font-mono tabular-nums text-lg font-bold text-[#F4F1EA] mt-0.5">
                    {oceanTelemetry.troughToPeakM.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-[#94A3B8]">m</span>
                  </div>
                  <div className="text-[10px] font-mono text-[#94A3B8]">
                    Cepat rambat {oceanTelemetry.phaseSpeedMs} m/s
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-3 ${
                    oceanTelemetry.isRogueWave
                      ? 'bg-red-950/45 border-[#EF4444]/70'
                      : 'bg-slate-900/75 border-white/10'
                  }`}
                >
                  <div className="text-[10.5px] text-[#94A3B8]">Indeks Abnormalitas</div>
                  <div
                    className={`font-mono tabular-nums text-lg font-bold mt-0.5 ${
                      oceanTelemetry.isRogueWave ? 'text-[#FCA5A5]' : 'text-[#2DD4BF]'
                    }`}
                  >
                    {oceanTelemetry.abnormalityIndex.toFixed(2)}×{' '}
                    <span className="text-xs font-normal text-[#94A3B8]">H_s</span>
                  </div>
                  <div
                    className={`text-[10px] font-mono font-bold flex items-center gap-1 ${
                      oceanTelemetry.isRogueWave ? 'text-[#FCA5A5]' : 'text-[#5EEAD4]'
                    }`}
                  >
                    {oceanTelemetry.isRogueWave ? (
                      <>
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>ROGUE WAVE!</span>
                      </>
                    ) : (
                      <span>Normal (&lt; 2,00)</span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Densitas Energi (E ∝ H²)</div>
                  <div className="font-mono tabular-nums text-lg font-bold text-[#F59E0B] mt-0.5">
                    {oceanTelemetry.energyDensityKjM2.toFixed(0)}{' '}
                    <span className="text-xs font-normal text-[#94A3B8]">kJ/m²</span>
                  </div>
                  <div className="text-[10px] font-mono text-[#94A3B8]">E = ⅛·ρ·g·H²</div>
                </div>

                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Gaya Hantam / Buoyancy</div>
                  <div className="font-mono tabular-nums text-lg font-bold text-[#E2E8F0] mt-0.5">
                    {oceanTelemetry.impactForceKn >= 1000
                      ? `${(oceanTelemetry.impactForceKn / 1000).toFixed(1)} MN`
                      : `${oceanTelemetry.impactForceKn.toFixed(0)} kN`}
                  </div>
                  <div className="text-[10px] font-mono text-[#94A3B8]">
                    {oceanTelemetry.vessel.isDeckSlammed ? '▲ Benturan Tinggi' : 'Stabil'}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Control Column */}
            <div className="xl:col-span-4 rounded-2xl bg-slate-900/70 border border-white/10 p-4 space-y-4">
              {/* Primary Action Row: Picu Rogue Wave! + Play/Pause */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTriggerRogueWave}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-display font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-[0_6px_20px_rgba(220,38,38,0.38)]"
                >
                  <Zap className="w-4 h-4" />
                  <span>Picu Rogue Wave!</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-xs font-semibold text-[#E2E8F0] hover:border-white/30 cursor-pointer flex items-center gap-1.5"
                >
                  {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{running ? 'Jeda' : 'Jalan'}</span>
                </button>
              </div>

              {/* Quick Toggles: Rogue Hole + 1.75 m Human Scale + 2D Particle Orbits */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => updateOcean({ rogueHoleMode: !oceanParams.rogueHoleMode })}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                    oceanParams.rogueHoleMode
                      ? 'bg-[#7C2D12]/45 border-[#FB923C]/70 text-[#FED7AA]'
                      : 'bg-slate-950/75 border-white/10 text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <span>Mode Rogue Hole (Lubang Laut)</span>
                  <span className="font-mono text-[11px]">
                    {oceanParams.rogueHoleMode ? 'AKTIF' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updateOcean({ showHumanScale: !oceanParams.showHumanScale })}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                    oceanParams.showHumanScale
                      ? 'bg-[#854D0E]/40 border-[#FACC15]/70 text-[#FEF08A]'
                      : 'bg-slate-950/75 border-white/10 text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    <span>Tampilkan Manusia 1,75 m</span>
                  </span>
                  <span className="font-mono text-[11px]">
                    {oceanParams.showHumanScale ? 'ON' : 'OFF'}
                  </span>
                </button>

                {viewMode === '2d' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateOcean({ showParticleOrbits: !oceanParams.showParticleOrbits })
                    }
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                      oceanParams.showParticleOrbits
                        ? 'bg-[#0284C7]/30 border-[#38BDF8]/70 text-[#BAE6FD]'
                        : 'bg-slate-950/75 border-white/10 text-[#CBD5E1] hover:border-white/25'
                    }`}
                  >
                    <span>Tampilkan Orbit Partikel Air</span>
                    <span className="font-mono text-[11px]">
                      {oceanParams.showParticleOrbits ? 'ON' : 'OFF'}
                    </span>
                  </button>
                )}
              </div>

              {/* Physically Coupled Ocean Hydrodynamics Controls (Wind Knots/Beaufort ↔ Depth Cap ↔ Hs) */}
              {(() => {
                const windKnots = resolveEffectiveWindKnots(oceanParams);
                const beaufort = getBeaufortScaleInfo(windKnots);
                const compass = getWindCompassInfo(oceanParams.windDirectionDeg ?? 90);
                const depthCap = computeDepthBreakingCapHs(oceanParams.waterDepthM);
                return (
                  <div className="space-y-3.5 pt-2 border-t border-white/10">
                    {/* 1. Primary Driver: Wind Speed (Knots + Beaufort Scale) */}
                    <label className="block space-y-1 text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[#CBD5E1]">Kecepatan Angin</span>
                        <span className="font-mono tabular-nums font-bold text-[#2DD4BF] text-right">
                          {windKnots} kt{' '}
                          <span className="text-[10.5px] font-normal text-[#99F6E4]">
                            · Bft {beaufort.scale} ({beaufort.labelId})
                          </span>
                        </span>
                      </div>
                      <input
                        type="range"
                        min={MIN_WIND_KNOTS}
                        max={MAX_WIND_KNOTS}
                        step={1}
                        value={windKnots}
                        onChange={(e) => handleWindKnotsChange(Number(e.target.value))}
                        className="w-full accent-[#2DD4BF] cursor-pointer"
                      />
                    </label>

                    {/* 2. Wind Direction Dial (0°–360° rotating 3D swells, wind arrows & rain streaks) */}
                    <div className="space-y-1.5 text-xs">
                      <label className="block space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#CBD5E1] flex items-center gap-1.5">
                            <Compass className="w-3.5 h-3.5 text-[#38BDF8]" />
                            <span>Arah Angin &amp; Alun</span>
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                            {compass.deg}° {compass.cardinalLabel}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          step={5}
                          value={oceanParams.windDirectionDeg ?? 90}
                          onChange={(e) =>
                            updateOcean({ windDirectionDeg: Number(e.target.value) % 360 })
                          }
                          className="w-full accent-[#38BDF8] cursor-pointer"
                        />
                      </label>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { label: 'U 0°', deg: 0 },
                          { label: 'T 90°', deg: 90 },
                          { label: 'S 180°', deg: 180 },
                          { label: 'B 270°', deg: 270 },
                        ].map((dir) => {
                          const isDirActive = (oceanParams.windDirectionDeg ?? 90) === dir.deg;
                          return (
                            <button
                              key={dir.deg}
                              type="button"
                              onClick={() => updateOcean({ windDirectionDeg: dir.deg })}
                              className={`py-1 rounded-md border font-mono text-[10px] font-semibold cursor-pointer transition-colors ${
                                isDirActive
                                  ? 'bg-[#0284C7]/35 border-[#38BDF8]/75 text-[#E0F2FE]'
                                  : 'bg-slate-950/75 border-white/10 text-[#94A3B8] hover:text-white'
                              }`}
                            >
                              {dir.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. Water Depth d (Enforces physical shallow breaking limit H_max ≈ 0.78·d) */}
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#CBD5E1]">Kedalaman Laut (d)</span>
                        <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                          {oceanParams.waterDepthM} m{' '}
                          <span className="text-[10px] font-normal text-[#94A3B8]">
                            ({oceanParams.waterDepthM < 25 ? 'Dangkal · Pecah' : 'Laut Dalam'})
                          </span>
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={200}
                        step={5}
                        value={oceanParams.waterDepthM}
                        onChange={(e) => handleWaterDepthChange(Number(e.target.value))}
                        className="w-full accent-[#F59E0B] cursor-pointer"
                      />
                    </label>

                    {/* 4. Crossing Angle θ (Modulates Crossing Seas amplification & twin arrow convergence) */}
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#CBD5E1]">Sudut Silang Badai (θ)</span>
                        <span className="font-mono tabular-nums font-bold text-[#A78BFA]">
                          {oceanParams.crossingAngleDeg}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={90}
                        step={5}
                        value={oceanParams.crossingAngleDeg}
                        onChange={(e) => handleCrossingAngleChange(Number(e.target.value))}
                        className="w-full accent-[#A78BFA] cursor-pointer"
                      />
                    </label>

                    {/* 5. Bidirectional Coupled Dependent Variable: Significant Wave Height (Hs) */}
                    <label className="block space-y-1 text-xs pt-1.5 border-t border-white/10">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[#CBD5E1]">Significant Wave Height (H_s)</span>
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            oceanParams.depthLimited ? 'text-[#FCD34D]' : 'text-[#38BDF8]'
                          }`}
                        >
                          {oceanParams.significantHeightM.toFixed(1)} m
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.8}
                        max={15}
                        step={0.1}
                        value={oceanParams.significantHeightM}
                        onChange={(e) => handleManualHsChange(Number(e.target.value))}
                        className="w-full accent-[#38BDF8] cursor-pointer"
                      />
                      <div
                        className={`font-mono tabular-nums text-[10px] leading-snug ${
                          oceanParams.depthLimited ? 'text-[#FCD34D]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {oceanParams.depthLimited
                          ? `Terikat Kedalaman · Pecah dangkal H_max ≈ 0,78·d = ${depthCap.maxIndividualBreakHeightM} m (kap Hs ${depthCap.maxHsForDepthM.toFixed(1)} m)`
                          : 'Terikat ke Angin & Kedalaman · Seret Hs untuk sinkronkan Angin (kt)'}
                      </div>
                    </label>
                  </div>
                );
              })()}

              {/* Marine Object Presets + Custom 2D/3D Model Upload */}
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold text-[#F4F1EA] flex items-center gap-1.5">
                    <Ship className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Objek Kapal &amp; Struktur Laut</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {OCEAN_PRESETS.map((p) => {
                    const active = oceanPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setOceanPreset(p.id)}
                        className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0284C7]/28 border-[#38BDF8]/75 text-white'
                            : 'bg-slate-950/75 border-white/10 text-[#CBD5E1] hover:border-white/25'
                        }`}
                      >
                        <div className="truncate">{p.shortLabel}</div>
                        <div className="text-[9.5px] font-mono text-[#94A3B8]">
                          {p.isFixedStructure ? 'Tetap Dasar Laut' : 'Apung Dinamis'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Model Upload Button (Mode-Aware: PNG/JPG/SVG in 2D, GLB/GLTF/OBJ/STL in 3D) */}
                <div className="space-y-1.5">
                  <input
                    ref={file2DInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
                    onChange={handle2DFileUpload}
                    className="hidden"
                  />
                  <input
                    ref={file3DInputRef}
                    type="file"
                    accept=".glb,.gltf,.obj,.stl"
                    onChange={handle3DFileUpload}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() =>
                      viewMode === '2d'
                        ? file2DInputRef.current?.click()
                        : file3DInputRef.current?.click()
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-dashed border-[#38BDF8]/50 hover:border-[#38BDF8] text-xs font-semibold text-[#BAE6FD] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploading
                        ? 'Memproses Model 3D...'
                        : viewMode === '2d'
                        ? 'Unggah Siluet 2D (PNG / JPG / SVG)'
                        : 'Unggah Model 3D (.GLB / .OBJ / .STL)'}
                    </span>
                  </button>

                  {oceanPreset === 'custom' && (custom2D || custom3D) && (
                    <div className="text-[10.5px] font-mono text-[#5EEAD4] truncate">
                      Aktif: {viewMode === '2d' ? custom2D?.name ?? '—' : custom3D?.label ?? '—'}
                    </div>
                  )}
                  {uploadError && (
                    <div className="text-[11px] text-[#FCA5A5] font-medium">{uploadError}</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CATEGORY A: GELOMBANG FISIKA DASAR & AKUSTIK (2D & 3D)                */}
      {/* ===================================================================== */}
      {category === 'basic' && (
        <div className="space-y-4">
          {/* 4 Classical Modes Selector */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {WAVE_MODES.map((m) => {
              const active = basicMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setBasicMode(m.id)}
                  className={`text-left p-2.5 rounded-xl border cursor-pointer transition-all ${
                    active
                      ? 'bg-[#0284C7]/24 border-[#38BDF8]/75 text-[#F4F1EA]'
                      : 'bg-slate-900/60 border-white/10 text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <div className="font-display text-xs font-bold leading-snug">{m.label}</div>
                  <div className="text-[10.5px] text-[#94A3B8] mt-0.5 line-clamp-2">
                    {m.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Viewport */}
            <div className="xl:col-span-8 space-y-3">
              {viewMode === '2d' ? (
                <BasicWave2DCanvas
                  mode={basicMode}
                  frequencyHz={frequencyHz}
                  machNumber={machNumber}
                  damping={damping}
                  running={running}
                  resetNonce={resetNonce}
                  solverConfig={solverConfig}
                  showWavelengthBracket={showWavelengthBracket}
                  probePos={probePos}
                  onProbePosChange={setProbePos}
                  onTelemetry={handleBasicTelemetry}
                />
              ) : (
                <BasicWave3DScene
                  mode={basicMode}
                  frequencyHz={frequencyHz}
                  machNumber={machNumber}
                  damping={damping}
                  running={running}
                  resetNonce={resetNonce}
                  solverConfig={solverConfig}
                  probePos={probePos}
                  onTelemetry={handleBasicTelemetry}
                />
              )}

              {/* Live Classical Wave Telemetry Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Frekuensi Sumber (f₀)</div>
                  <div className="font-mono tabular-nums text-base font-bold text-[#2DD4BF] mt-0.5">
                    {basicTelemetry.sourceFreqHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Frekuensi Teramati (f&apos;)</div>
                  <div className="font-mono tabular-nums text-base font-bold text-[#38BDF8] mt-0.5">
                    {basicTelemetry.observedFreqHz.toFixed(1)} Hz
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Panjang Gelombang (λ)</div>
                  <div className="font-mono tabular-nums text-base font-bold text-[#F4F1EA] mt-0.5">
                    {basicTelemetry.wavelengthCm.toFixed(1)} cm
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Rezim / Sudut Mach</div>
                  <div className="font-mono tabular-nums text-xs font-bold text-[#F59E0B] mt-1">
                    {basicTelemetry.machConeHalfAngleDeg !== null
                      ? `α = ${basicTelemetry.machConeHalfAngleDeg.toFixed(1)}° (M=${basicTelemetry.machNumber.toFixed(2)})`
                      : basicTelemetry.regimeLabel}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Controls + Mini Oscilloscope */}
            <div className="xl:col-span-4 rounded-2xl bg-slate-900/70 border border-white/10 p-4 space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{running ? 'Jeda Simulasi' : 'Lanjutkan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setResetNonce((n) => n + 1)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Mode-Specific Controls */}
              <div className="space-y-3">
                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">Frekuensi / λ Gelombang</span>
                    <span className="font-mono tabular-nums font-bold text-[#2DD4BF]">
                      {frequencyHz} Hz
                    </span>
                  </div>
                  <input
                    type="range"
                    min={120}
                    max={860}
                    step={10}
                    value={frequencyHz}
                    onChange={(e) => setFrequencyHz(Number(e.target.value))}
                    className="w-full accent-[#2DD4BF] cursor-pointer"
                  />
                </label>

                {basicMode === 'double_slit' && (
                  <>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#CBD5E1]">Jarak Antar Celah (d)</span>
                        <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                          {(solverConfig.slitHalfSpacing * 2)} sel
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={20}
                        step={1}
                        value={solverConfig.slitHalfSpacing}
                        onChange={(e) =>
                          setSolverConfig((prev) => ({
                            ...prev,
                            slitHalfSpacing: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#38BDF8] cursor-pointer"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#CBD5E1]">Lebar Bukaan Celah (a)</span>
                        <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                          {solverConfig.slitHalfWidth * 2 + 1} sel
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={solverConfig.slitHalfWidth}
                        onChange={(e) =>
                          setSolverConfig((prev) => ({
                            ...prev,
                            slitHalfWidth: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#F59E0B] cursor-pointer"
                      />
                    </label>
                  </>
                )}

                {basicMode === 'two_point' && (
                  <>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#CBD5E1]">Jarak Pisah 2 Sumber</span>
                        <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                          {solverConfig.twoPointHalfSep * 2} sel
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={20}
                        step={1}
                        value={solverConfig.twoPointHalfSep}
                        onChange={(e) =>
                          setSolverConfig((prev) => ({
                            ...prev,
                            twoPointHalfSep: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#38BDF8] cursor-pointer"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#CBD5E1]">Beda Fase Sumber (Δφ)</span>
                        <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                          {solverConfig.phaseOffsetDeg}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={15}
                        value={solverConfig.phaseOffsetDeg}
                        onChange={(e) =>
                          setSolverConfig((prev) => ({
                            ...prev,
                            phaseOffsetDeg: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#F59E0B] cursor-pointer"
                      />
                    </label>
                  </>
                )}

                {basicMode === 'doppler' && (
                  <label className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#CBD5E1]">Kecepatan Sumber (Mach)</span>
                      <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
                        Mach {machNumber.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.8}
                      step={0.05}
                      value={machNumber}
                      onChange={(e) => setMachNumber(Number(e.target.value))}
                      className="w-full accent-[#F59E0B] cursor-pointer"
                    />
                  </label>
                )}

                {basicMode === 'standing' && (
                  <>
                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#CBD5E1]">Mode Harmonik (n)</span>
                        <span className="font-mono tabular-nums font-bold text-[#2DD4BF]">
                          n = {solverConfig.standingHarmonicN}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={6}
                        step={1}
                        value={solverConfig.standingHarmonicN}
                        onChange={(e) =>
                          setSolverConfig((prev) => ({
                            ...prev,
                            standingHarmonicN: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#2DD4BF] cursor-pointer"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['fixed', 'free'] as StandingBoundaryEnd[]).map((endType) => (
                        <button
                          key={endType}
                          type="button"
                          onClick={() =>
                            setSolverConfig((prev) => ({ ...prev, standingEnd: endType }))
                          }
                          className={`px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                            solverConfig.standingEnd === endType
                              ? 'bg-[#0D9488]/30 border-[#2DD4BF]/70 text-white'
                              : 'bg-slate-950/75 border-white/10 text-[#94A3B8]'
                          }`}
                        >
                          {endType === 'fixed' ? 'Ujung Terikat' : 'Ujung Bebas'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowWavelengthBracket((v) => !v)}
                      className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                        showWavelengthBracket
                          ? 'bg-[#0284C7]/25 border-[#38BDF8]/65 text-[#E0F2FE]'
                          : 'bg-slate-950/75 border-white/12 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <span>Penanda Bracket 1λ di Kanvas 2D</span>
                      <span className="font-mono text-[11px]">
                        {showWavelengthBracket ? 'Aktif' : 'Tersembunyi'}
                      </span>
                    </button>
                  </>
                )}

                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">Redaman Medium (Damping)</span>
                    <span className="font-mono tabular-nums text-[#94A3B8]">
                      {(damping * 100).toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.7}
                    step={0.05}
                    value={damping}
                    onChange={(e) => setDamping(Number(e.target.value))}
                    className="w-full accent-[#64748B] cursor-pointer"
                  />
                </label>
              </div>

              {/* Live Mini Oscilloscope (Microphone Probe Signal) */}
              <div className="rounded-xl bg-slate-950/90 border border-white/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[#FEF08A] font-semibold">Osiloskop Probe Mikrofon</span>
                  <span className="text-[#94A3B8]">Seret probe kuning di 2D</span>
                </div>
                <svg viewBox="0 0 220 60" className="w-full h-14 block">
                  <line x1="0" y1="30" x2="220" y2="30" stroke="#1E293B" strokeWidth="1" />
                  <polyline
                    points={oscPolyline}
                    fill="none"
                    stroke="#2DD4BF"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
