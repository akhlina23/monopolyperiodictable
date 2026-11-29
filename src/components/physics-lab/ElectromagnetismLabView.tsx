import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Box, Lightbulb, Magnet, Pause, Play, RotateCcw } from 'lucide-react';
import {
  EM_MODES,
  ElectromagnetismMode,
  FaradayState,
  LorentzPoint3D,
  PARTICLE_SPECIES,
  PARTICLE_SPECIES_LIST,
  ParticleSpeciesId,
  computeFaradayInduction,
  computeLorentzTelemetry,
  computeLorentzTrajectory3D,
  computeSolenoidCoreFieldMT,
} from './electromagnetismPhysics';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';

export interface ElectromagnetismLabViewProps {
  viewMode: '2d' | '3d';
  onViewModeChange: (mode: '2d' | '3d') => void;
}

interface EmSharedCanvasProps {
  mode: ElectromagnetismMode;
  magneticFieldT: number;
  electricFieldVm: number;
  speciesId: ParticleSpeciesId;
  launchSpeedKms: number;
  pitchAngleDeg: number;
  solenoidCurrentA: number;
  coilTurns: number;
  faradayStateRef: React.MutableRefObject<FaradayState>;
  autoOscillateMagnet: boolean;
  manualMagnetX: number;
  trajectory: LorentzPoint3D[];
  onFaradayTick: (state: FaradayState) => void;
  onManualMagnetDrag: (x: number) => void;
}

function drawVectorArrow2D(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  dx: number,
  dy: number,
  color: string,
  label: string
) {
  const len = Math.hypot(dx, dy);
  if (len < 6) return;
  const x2 = x1 + dx;
  const y2 = y1 + dy;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(ang - 0.42) * 9, y2 - Math.sin(ang - 0.42) * 9);
  ctx.lineTo(x2 - Math.cos(ang + 0.42) * 9, y2 - Math.sin(ang + 0.42) * 9);
  ctx.closePath();
  ctx.fill();

  ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(label, x2 + 6, y2 - 4);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2D VECTOR-FIELD & FARADAY CIRCUIT CANVAS (AUTO-FIT, RESIZE-OBSERVER, RHR ARROWS)
// ---------------------------------------------------------------------------
const Electromagnetism2DCanvas: React.FC<EmSharedCanvasProps> = ({
  mode,
  magneticFieldT,
  electricFieldVm,
  speciesId,
  solenoidCurrentA,
  coilTurns,
  faradayStateRef,
  autoOscillateMagnet,
  manualMagnetX,
  trajectory,
  onFaradayTick,
  onManualMagnetDrag,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingMagnetRef = useRef(false);
  const smoothManualXRef = useRef(manualMagnetX);
  const smoothManualVxRef = useRef(0);
  const pulsePhaseRef = useRef(0);

  const propsRef = useRef({
    mode,
    magneticFieldT,
    electricFieldVm,
    speciesId,
    solenoidCurrentA,
    coilTurns,
    autoOscillateMagnet,
    manualMagnetX,
    trajectory,
    onFaradayTick,
  });
  propsRef.current = {
    mode,
    magneticFieldT,
    electricFieldVm,
    speciesId,
    solenoidCurrentA,
    coilTurns,
    autoOscillateMagnet,
    manualMagnetX,
    trajectory,
    onFaradayTick,
  };

  // Reset pulse smoothly whenever trajectory parameters change so particle reacts immediately
  useEffect(() => {
    pulsePhaseRef.current = 0;
  }, [trajectory, mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const syncCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(320, Math.round(wrap.clientWidth));
      const cssH = Math.max(280, Math.round(wrap.clientHeight));
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(wrap);

    let rafId = 0;
    let prevTime = performance.now();
    let totalTime = 0;
    let lastEmit = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.004, (now - prevTime) / 1000));
      prevTime = now;
      totalTime += dt;
      pulsePhaseRef.current += dt;

      const {
        mode: activeMode,
        magneticFieldT: bVal,
        electricFieldVm: eVal,
        speciesId: spId,
        solenoidCurrentA: currentA,
        coilTurns: turns,
        autoOscillateMagnet: autoOsc,
        manualMagnetX: manX,
        trajectory: pts,
        onFaradayTick: emitFaraday,
      } = propsRef.current;

      // Update Faraday magnet motion & induced EMF smoothly
      if (activeMode === 'faraday') {
        let mx = manX;
        let mvx = 0;
        if (autoOsc) {
          const omega = 2.35;
          mx = Math.sin(totalTime * omega) * 3.1;
          mvx = Math.cos(totalTime * omega) * 3.1 * omega;
          smoothManualXRef.current = mx;
          smoothManualVxRef.current = mvx;
        } else {
          const prevX = smoothManualXRef.current;
          const nextX = prevX + (manX - prevX) * Math.min(1, dt * 16);
          const rawVx = (nextX - prevX) / Math.max(0.008, dt);
          smoothManualVxRef.current =
            smoothManualVxRef.current * 0.62 + rawVx * 0.38;
          smoothManualXRef.current = nextX;
          mx = nextX;
          mvx = Math.abs(smoothManualVxRef.current) < 0.02 ? 0 : smoothManualVxRef.current;
        }
        const fState = computeFaradayInduction(mx, mvx, turns, Math.abs(bVal) + 0.45);
        faradayStateRef.current = fState;
        if (now - lastEmit > 60) {
          lastEmit = now;
          emitFaraday(fState);
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(320, Math.round(canvas.width / dpr));
      const cssH = Math.max(280, Math.round(canvas.height / dpr));

      ctx.save();
      ctx.scale(dpr, dpr);

      // Dark laboratory space background
      const bg = ctx.createRadialGradient(
        cssW * 0.5,
        cssH * 0.5,
        20,
        cssW * 0.5,
        cssH * 0.5,
        cssW * 0.72
      );
      bg.addColorStop(0, '#0D1429');
      bg.addColorStop(1, '#040711');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cssW, cssH);

      if (activeMode === 'lorentz') {
        // 1. Uniform Magnetic Field Grid (⊗ into screen if B > 0, ⊙ out of screen if B < 0)
        const spacing = 54;
        if (Math.abs(bVal) > 0.04) {
          const intoScreen = bVal > 0;
          const bAlpha = Math.min(0.6, 0.18 + Math.abs(bVal) * 0.14);
          ctx.strokeStyle = `rgba(168, 85, 247, ${bAlpha.toFixed(2)})`;
          ctx.fillStyle = `rgba(192, 132, 252, ${(bAlpha + 0.14).toFixed(2)})`;
          ctx.lineWidth = 1.4;
          for (let y = 44; y < cssH - 22; y += spacing) {
            for (let x = 36; x < cssW - 22; x += spacing) {
              ctx.beginPath();
              ctx.arc(x, y, 7.5, 0, Math.PI * 2);
              ctx.stroke();
              if (intoScreen) {
                ctx.beginPath();
                ctx.moveTo(x - 4.4, y - 4.4);
                ctx.lineTo(x + 4.4, y + 4.4);
                ctx.moveTo(x + 4.4, y - 4.4);
                ctx.lineTo(x - 4.4, y + 4.4);
                ctx.stroke();
              } else {
                ctx.beginPath();
                ctx.arc(x, y, 2.5, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

        // Electric Field parallel plate arrows when |E| > 10
        if (Math.abs(eVal) > 10) {
          const dir = eVal > 0 ? -1 : 1;
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.36)';
          ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
          ctx.lineWidth = 1.5;
          for (let x = 80; x < cssW - 60; x += 110) {
            ctx.beginPath();
            ctx.moveTo(x, cssH * 0.5 - dir * 60);
            ctx.lineTo(x, cssH * 0.5 + dir * 60);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x, cssH * 0.5 + dir * 60);
            ctx.lineTo(x - 5, cssH * 0.5 + dir * 49);
            ctx.lineTo(x + 5, cssH * 0.5 + dir * 49);
            ctx.closePath();
            ctx.fill();
          }
        }

        // 2. Auto-Fit & Center the Curved Lorentz/Cyclotron Trajectory inside Viewport
        const sp = PARTICLE_SPECIES[spId];
        if (pts.length > 1) {
          let minZ = Infinity;
          let maxZ = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            if (p.z < minZ) minZ = p.z;
            if (p.z > maxZ) maxZ = p.z;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
          const spanZ = Math.max(2.2, maxZ - minZ);
          const spanY = Math.max(2.2, maxY - minY);
          const padX = 76;
          const padY = 68;
          const scale = Math.min(
            (cssW - padX * 2) / spanZ,
            (cssH - padY * 2) / spanY,
            115
          );
          const midZ = (minZ + maxZ) * 0.5;
          const midY = (minY + maxY) * 0.5;
          const toSx = (z: number) => cssW * 0.5 + (z - midZ) * scale;
          const toSy = (y: number) => cssH * 0.5 - (y - midY) * scale;

          // Subtle coordinate axes crossing injection point (0, 0)
          const injX = toSx(0);
          const injY = toSy(0);
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(0, injY);
          ctx.lineTo(cssW, injY);
          ctx.moveTo(injX, 0);
          ctx.lineTo(injX, cssH);
          ctx.stroke();
          ctx.restore();

          // Luminous trajectory curve with gradient fade
          ctx.save();
          ctx.strokeStyle = sp.colorHex;
          ctx.lineWidth = 3;
          ctx.shadowColor = sp.colorHex;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          pts.forEach((p, idx) => {
            const sx = toSx(p.z);
            const sy = toSy(p.y);
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
          ctx.restore();

          // Injection Nozzle Marker at (z=0, y=0)
          ctx.save();
          ctx.fillStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.arc(injX, injY, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText('Sumber', injX + 8, injY + 4);
          ctx.restore();

          // Secondary glowing phase pulses trailing along the curve
          const nPts = pts.length;
          for (const offset of [0.33, 0.66]) {
            const pIdx = Math.floor(((pulsePhaseRef.current * 64 + offset * nPts) % nPts));
            const tp = pts[pIdx];
            ctx.save();
            ctx.fillStyle = sp.colorHex;
            ctx.globalAlpha = 0.55;
            ctx.beginPath();
            ctx.arc(toSx(tp.z), toSy(tp.y), 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Primary animated moving particle along the trajectory
          const leadIdx = Math.floor((pulsePhaseRef.current * 64) % nPts);
          const cur = pts[leadIdx];
          const px = toSx(cur.z);
          const py = toSy(cur.y);

          // Right-Hand Rule Vector Arrows at current particle position:
          // 1) Velocity vector v (Cyan)
          const vLen = Math.hypot(cur.vz, cur.vy);
          if (vLen > 1e-4) {
            drawVectorArrow2D(
              ctx,
              px,
              py,
              (cur.vz / vLen) * 44,
              -(cur.vy / vLen) * 44,
              '#38BDF8',
              'v'
            );
          }

          // 2) Lorentz Force vector F_L (Amber-Orange, perpendicular to v when E=0)
          const fLen = Math.hypot(cur.fz, cur.fy);
          if (fLen > 1e-4) {
            drawVectorArrow2D(
              ctx,
              px,
              py,
              (cur.fz / fLen) * 44,
              -(cur.fy / fLen) * 44,
              '#F59E0B',
              'F_L'
            );
          }

          // Particle glowing orb
          ctx.save();
          ctx.fillStyle = sp.colorHex;
          ctx.shadowColor = sp.colorHex;
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(px, py, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#090F1E';
          ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(sp.symbol, px, py + 3.5);
          ctx.restore();

          // Right-Hand Rule Legend Badge (Bottom-Right)
          ctx.save();
          ctx.fillStyle = 'rgba(7, 11, 22, 0.9)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.lineWidth = 1;
          const bx = cssW - 248;
          const by = cssH - 42;
          ctx.fillRect(bx, by, 236, 30);
          ctx.strokeRect(bx, by, 236, 30);
          ctx.font = '700 10.5px ui-monospace, SFMono-Regular, monospace';
          ctx.fillStyle = '#38BDF8';
          ctx.fillText('→ v', bx + 10, by + 19);
          ctx.fillStyle = '#C084FC';
          ctx.fillText(
            Math.abs(bVal) < 0.04 ? 'B=0' : bVal > 0 ? '⊗ B (Masuk)' : '⊙ B (Keluar)',
            bx + 54,
            by + 19
          );
          ctx.fillStyle = '#F59E0B';
          ctx.fillText('→ F_L', bx + 166, by + 19);
          ctx.restore();
        }
      } else if (activeMode === 'solenoid') {
        const cx = cssW * 0.5;
        const cy = cssH * 0.5;
        const coilW = Math.min(350, cssW * 0.44);
        const coilH = 128;

        const hasCurrent = Math.abs(currentA) > 0.05;
        const dirSign = currentA >= 0 ? 1 : -1;
        const fieldAlpha = hasCurrent ? Math.min(0.95, 0.35 + Math.abs(currentA) * 0.06) : 0.15;

        ctx.save();
        for (let i = -2; i <= 2; i++) {
          const yOff = i * 22;
          ctx.strokeStyle = `rgba(56, 189, 248, ${fieldAlpha.toFixed(2)})`;
          ctx.lineWidth = i === 0 ? 2.5 : 1.6;
          if (i === 0) {
            ctx.beginPath();
            ctx.moveTo(cx - coilW * 0.92, cy);
            ctx.lineTo(cx + coilW * 0.92, cy);
            ctx.stroke();
          } else {
            const loopH = Math.abs(yOff) * 3.0 + 54;
            const sign = Math.sign(yOff);
            ctx.beginPath();
            ctx.moveTo(cx - coilW * 0.52, cy + yOff);
            ctx.lineTo(cx + coilW * 0.52, cy + yOff);
            ctx.bezierCurveTo(
              cx + coilW * 0.95,
              cy + yOff,
              cx + coilW * 0.95,
              cy + sign * loopH,
              cx,
              cy + sign * loopH
            );
            ctx.bezierCurveTo(
              cx - coilW * 0.95,
              cy + sign * loopH,
              cx - coilW * 0.95,
              cy + yOff,
              cx - coilW * 0.52,
              cy + yOff
            );
            ctx.stroke();
          }

          if (hasCurrent) {
            for (const pOff of [0, 0.5]) {
              const flowT =
                (totalTime * 0.65 * Math.max(0.35, Math.abs(currentA) * 0.22) + (i + 3) * 0.17 + pOff) %
                1;
              const ax =
                dirSign > 0
                  ? cx - coilW * 0.45 + flowT * coilW * 0.9
                  : cx + coilW * 0.45 - flowT * coilW * 0.9;
              ctx.fillStyle = '#7DD3FC';
              ctx.beginPath();
              ctx.moveTo(ax + dirSign * 6.5, cy + yOff);
              ctx.lineTo(ax - dirSign * 4.5, cy + yOff - 4);
              ctx.lineTo(ax - dirSign * 4.5, cy + yOff + 4);
              ctx.closePath();
              ctx.fill();
            }
          }
        }
        ctx.restore();

        // Copper solenoid windings
        const loops = Math.min(20, Math.max(6, Math.round(turns / 16)));
        for (let k = 0; k < loops; k++) {
          const lx = cx - coilW * 0.48 + (k / Math.max(1, loops - 1)) * coilW * 0.96;
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(lx, cy - coilH * 0.5);
          ctx.lineTo(lx, cy + coilH * 0.5);
          ctx.stroke();

          ctx.strokeStyle = '#FCD34D';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(lx - 1, cy - coilH * 0.5);
          ctx.lineTo(lx - 1, cy + coilH * 0.5);
          ctx.stroke();
        }

        // N / S polarity markers
        if (hasCurrent) {
          ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace';
          ctx.fillStyle = '#FB7185';
          ctx.fillText(dirSign > 0 ? 'UTARA (N)' : 'SELATAN (S)', cx + coilW * 0.56, cy - 12);
          ctx.fillStyle = '#60A5FA';
          ctx.fillText(dirSign > 0 ? 'SELATAN (S)' : 'UTARA (N)', cx - coilW * 0.56 - 84, cy - 12);
        }
      } else {
        // 2D Faraday Induction: Copper Coil + Sliding Bar Magnet + Glowing Bulb + Galvanometer
        const fState = faradayStateRef.current;
        const cx = cssW * 0.5;
        const cy = cssH * 0.6;
        const scale = Math.min(cssW, cssH) / 9.4;

        // Wire loop connecting coil to bulb above
        const bulbX = cx;
        const bulbY = cy - 150;
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - 72, cy - 48);
        ctx.lineTo(cx - 72, bulbY + 22);
        ctx.lineTo(bulbX - 14, bulbY + 22);
        ctx.moveTo(cx + 72, cy - 48);
        ctx.lineTo(cx + 72, bulbY + 22);
        ctx.lineTo(bulbX + 14, bulbY + 22);
        ctx.stroke();

        // Animated induced current carrier pulses along the circuit wires
        if (Math.abs(fState.emfVolts) > 0.15) {
          const iSign = Math.sign(fState.emfVolts);
          const flowPos = ((totalTime * 2.2 * iSign) % 1 + 1) % 1;
          const pyWire = cy - 48 - flowPos * (cy - 48 - (bulbY + 22));
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(cx - 72, pyWire, 4.5, 0, Math.PI * 2);
          ctx.arc(cx + 72, bulbY + 22 + (cy - 48 - pyWire), 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Glowing Incandescent Bulb proportional to |EMF|
        const glow = fState.bulbBrightness;
        if (glow > 0.02) {
          const radG = ctx.createRadialGradient(bulbX, bulbY, 4, bulbX, bulbY, 28 + glow * 82);
          radG.addColorStop(0, `rgba(254, 249, 195, ${(0.45 + glow * 0.55).toFixed(2)})`);
          radG.addColorStop(0.45, `rgba(250, 204, 21, ${(glow * 0.62).toFixed(2)})`);
          radG.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = radG;
          ctx.beginPath();
          ctx.arc(bulbX, bulbY, 28 + glow * 82, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle =
          glow > 0.08 ? `rgba(254, 240, 138, ${0.3 + glow * 0.7})` : 'rgba(148, 163, 184, 0.18)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bulbX, bulbY, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Copper Coil Back Windings
        for (let k = -4; k <= 4; k++) {
          const lx = cx + k * 18;
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(lx, cy - 52);
          ctx.lineTo(lx, cy + 52);
          ctx.stroke();
        }

        // Movable Bar Magnet (Red N / Blue S)
        const mxPx = cx + fState.magnetX * scale;
        const magW = 136;
        const magH = 38;
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(mxPx, cy - magH * 0.5, magW * 0.5, magH);
        ctx.fillStyle = '#2563EB';
        ctx.fillRect(mxPx - magW * 0.5, cy - magH * 0.5, magW * 0.5, magH);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mxPx - magW * 0.5, cy - magH * 0.5, magW, magH);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 14px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('S', mxPx - magW * 0.25, cy + 5);
        ctx.fillText('N', mxPx + magW * 0.25, cy + 5);

        // Copper Coil Front Windings
        for (let k = -4; k <= 4; k++) {
          const lx = cx + k * 18;
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(lx, cy + 16);
          ctx.lineTo(lx, cy + 52);
          ctx.stroke();
        }

        // Live Galvanometer Dial (top-right inside canvas)
        const gx = cssW - 88;
        const gy = 78;
        ctx.fillStyle = '#070B16';
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(gx, gy, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Galvanometer ticks
        for (let t = -3; t <= 3; t++) {
          const ang = -Math.PI * 0.5 + t * 0.35;
          ctx.strokeStyle = t === 0 ? '#94A3B8' : 'rgba(148,163,184,0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(gx + Math.cos(ang) * 34, gy + Math.sin(ang) * 34);
          ctx.lineTo(gx + Math.cos(ang) * 40, gy + Math.sin(ang) * 40);
          ctx.stroke();
        }

        const needleAngle = -Math.PI * 0.5 + Math.max(-1.15, Math.min(1.15, fState.emfVolts / 4.2));
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(needleAngle) * 33, gy + Math.sin(needleAngle) * 33);
        ctx.stroke();
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${fState.emfVolts >= 0 ? '+' : ''}${fState.emfVolts.toFixed(2)} V`, gx, gy + 26);
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [faradayStateRef]);

  const handleFaradayPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'faraday') return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const scale = Math.min(rect.width, rect.height) / 9.4;
    const mx = Math.max(-3.6, Math.min(3.6, (e.clientX - rect.left - rect.width * 0.5) / scale));
    onManualMagnetDrag(mx);
  };

  return (
    <div
      ref={wrapRef}
      className="relative w-full h-[430px] sm:h-[470px] rounded-xl overflow-hidden border border-white/12 bg-[#040711]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          if (mode === 'faraday') {
            draggingMagnetRef.current = true;
            handleFaradayPointer(e);
            canvasRef.current?.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          if (draggingMagnetRef.current) handleFaradayPointer(e);
        }}
        onPointerUp={(e) => {
          draggingMagnetRef.current = false;
          canvasRef.current?.releasePointerCapture(e.pointerId);
        }}
        style={{ cursor: mode === 'faraday' ? 'ew-resize' : 'default', touchAction: 'none' }}
        className="w-full h-full block"
      />
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/90 border border-white/10 text-[11px] text-[#CBD5E1]">
        {mode === 'lorentz'
          ? 'Auto-fit kurva siklotron 2D · Panah v (biru), F_L (oranye) & B (⊗/⊙ ungu) mengikuti Kaidah Tangan Kanan'
          : mode === 'solenoid'
            ? 'Garis fluks magnet B menembus inti solenoida tembaga secara seragam'
            : 'Seret magnet batang ke kiri-kanan (atau geser slider / aktifkan Osilasi Otomatis) untuk menyalakan lampu'}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3D HELICAL LORENTZ CHAMBER + COPPER SOLENOID + FARADAY BULB SCENE
// ---------------------------------------------------------------------------
const Electromagnetism3DScene: React.FC<EmSharedCanvasProps> = ({
  mode,
  magneticFieldT,
  speciesId,
  solenoidCurrentA,
  coilTurns,
  faradayStateRef,
  autoOscillateMagnet,
  manualMagnetX,
  trajectory,
  onFaradayTick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const smoothManualXRef = useRef(manualMagnetX);
  const smoothManualVxRef = useRef(0);
  const pulsePhaseRef = useRef(0);

  // Normalized 3D Lorentz points so the helical curve ALWAYS fits cleanly inside the 3D Helmholtz chamber!
  const fitted3DPoints = useMemo(() => {
    if (trajectory.length < 2) return [] as THREE.Vector3[];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of trajectory) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;
    const spanX = Math.max(0.1, maxX - minX);
    const spanR = Math.max(0.4, maxY - minY, maxZ - minZ);
    const scaleX = spanX > 8.2 ? 8.2 / spanX : 1.0;
    const scaleR = spanR > 3.1 ? 3.1 / spanR : 1.0;

    return trajectory.map(
      (p) =>
        new THREE.Vector3(
          (p.x - midX) * scaleX,
          2.05 + (p.y - midY) * scaleR,
          (p.z - midZ) * scaleR
        )
    );
  }, [trajectory]);

  const propsRef = useRef({
    mode,
    magneticFieldT,
    speciesId,
    solenoidCurrentA,
    coilTurns,
    autoOscillateMagnet,
    manualMagnetX,
    fitted3DPoints,
    onFaradayTick,
  });
  propsRef.current = {
    mode,
    magneticFieldT,
    speciesId,
    solenoidCurrentA,
    coilTurns,
    autoOscillateMagnet,
    manualMagnetX,
    fitted3DPoints,
    onFaradayTick,
  };

  useEffect(() => {
    pulsePhaseRef.current = 0;
  }, [fitted3DPoints, mode]);

  const dynGroupRef = useRef<THREE.Group | null>(null);
  const animTargetsRef = useRef<{
    particleOrb: THREE.Mesh | null;
    pulseOrbs: THREE.Mesh[];
    solenoidPulses: THREE.Mesh[];
    magnetGroup: THREE.Group | null;
    bulbFilamentMat: THREE.MeshStandardMaterial | null;
    bulbLight: THREE.PointLight | null;
  }>({
    particleOrb: null,
    pulseOrbs: [],
    solenoidPulses: [],
    magnetGroup: null,
    bulbFilamentMat: null,
    bulbLight: null,
  });

  // Build Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(280, container.clientHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040711);
    scene.fog = new THREE.FogExp2(0x040711, 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 100);
    camera.position.set(1.4, 4.7, 10.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.75, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.2;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff4e0, 1.85);
    key.position.set(-5, 9, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa855f7, 1.15);
    rim.position.set(6, 5, -6);
    scene.add(rim);

    // Grounded Dark Anodized Lab Bench Deck (y = 0)
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(14.0, 0.24, 7.8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.62, roughness: 0.42 })
    );
    deck.position.y = -0.12;
    scene.add(deck);

    const grid = new THREE.GridHelper(13.5, 16, 0x334155, 0x1e293b);
    grid.position.y = 0.01;
    scene.add(grid);

    const dynGroup = new THREE.Group();
    scene.add(dynGroup);
    dynGroupRef.current = dynGroup;

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(280, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();
    let totalTime = 0;
    let lastEmit = 0;

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.004, (now - prevTime) / 1000));
      prevTime = now;
      totalTime += dt;
      pulsePhaseRef.current += dt;

      const {
        mode: activeMode,
        magneticFieldT: bVal,
        solenoidCurrentA: currentA,
        coilTurns: turns,
        autoOscillateMagnet: autoOsc,
        manualMagnetX: manX,
        fitted3DPoints: pts3,
        onFaradayTick: emitFaraday,
      } = propsRef.current;

      const targets = animTargetsRef.current;
      if (activeMode === 'lorentz' && targets.particleOrb && pts3.length > 1) {
        const n = pts3.length;
        const idx = Math.floor((pulsePhaseRef.current * 64) % n);
        targets.particleOrb.position.copy(pts3[idx]);
        targets.pulseOrbs.forEach((orb, k) => {
          const pIdx = Math.floor(((pulsePhaseRef.current * 64 + ((k + 1) * n) / 3) % n));
          orb.position.copy(pts3[pIdx]);
        });
      } else if (activeMode === 'solenoid' && targets.solenoidPulses.length > 0) {
        const hasI = Math.abs(currentA) > 0.05;
        const dir = currentA >= 0 ? 1 : -1;
        const spd = Math.max(0.4, Math.abs(currentA) * 0.25);
        targets.solenoidPulses.forEach((pMesh, idx) => {
          pMesh.visible = hasI;
          if (!hasI) return;
          const u = ((totalTime * spd + idx / targets.solenoidPulses.length) % 1);
          pMesh.position.x = dir > 0 ? -2.8 + u * 5.6 : 2.8 - u * 5.6;
        });
      } else if (activeMode === 'faraday' && targets.magnetGroup) {
        let mx = manX;
        let mvx = 0;
        if (autoOsc) {
          const omega = 2.35;
          mx = Math.sin(totalTime * omega) * 3.1;
          mvx = Math.cos(totalTime * omega) * 3.1 * omega;
          smoothManualXRef.current = mx;
          smoothManualVxRef.current = mvx;
        } else {
          const prevX = smoothManualXRef.current;
          const nextX = prevX + (manX - prevX) * Math.min(1, dt * 16);
          const rawVx = (nextX - prevX) / Math.max(0.008, dt);
          smoothManualVxRef.current = smoothManualVxRef.current * 0.62 + rawVx * 0.38;
          smoothManualXRef.current = nextX;
          mx = nextX;
          mvx = Math.abs(smoothManualVxRef.current) < 0.02 ? 0 : smoothManualVxRef.current;
        }
        const fState = computeFaradayInduction(mx, mvx, turns, Math.abs(bVal) + 0.45);
        faradayStateRef.current = fState;
        targets.magnetGroup.position.x = fState.magnetX;

        if (targets.bulbFilamentMat) {
          targets.bulbFilamentMat.emissiveIntensity = 0.25 + fState.bulbBrightness * 4.8;
        }
        if (targets.bulbLight) {
          targets.bulbLight.intensity = fState.bulbBrightness * 6.0;
        }

        if (now - lastEmit > 65) {
          lastEmit = now;
          emitFaraday(fState);
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleSoftwareAfterDraw(renderer, () => disposed, (id) => (frameId = id), tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      disposeObject3DTree(dynGroup);
      deck.geometry.dispose();
      (deck.material as THREE.Material).dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      envRT.dispose();
      renderer.dispose();
      dynGroupRef.current = null;
    };
  }, [faradayStateRef]);

  // Rebuild 3D geometry whenever mode / field / species / fitted trajectory changes
  useEffect(() => {
    const dynGroup = dynGroupRef.current;
    if (!dynGroup) return;
    disposeObject3DTree(dynGroup);
    dynGroup.clear();
    animTargetsRef.current = {
      particleOrb: null,
      pulseOrbs: [],
      solenoidPulses: [],
      magnetGroup: null,
      bulbFilamentMat: null,
      bulbLight: null,
    };

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.9,
      roughness: 0.22,
    });
    const mountMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.78,
      roughness: 0.3,
    });

    if (mode === 'lorentz') {
      const sp = PARTICLE_SPECIES[speciesId];
      // Grounded Vacuum Chamber End Helmholtz Coils (anchored at y = 0)
      for (const xPos of [-4.6, 4.6]) {
        const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 1.4), mountMat);
        pedestal.position.set(xPos, 0.26, 0);
        dynGroup.add(pedestal);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.14, 16, 48), copperMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(xPos, 2.05, 0);
        dynGroup.add(ring);
      }

      // 3D Magnetic Field Arrows along +X / -X when |B| > 0.04
      if (Math.abs(magneticFieldT) > 0.04) {
        const bSign = magneticFieldT > 0 ? 1 : -1;
        const arrowMat = new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: Math.min(0.65, 0.24 + Math.abs(magneticFieldT) * 0.15),
        });
        for (const yOff of [-0.95, 0, 0.95]) {
          for (const zOff of [-0.95, 0.95]) {
            const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 7.8, 8), arrowMat);
            shaft.rotation.z = Math.PI / 2;
            shaft.position.set(0, 2.05 + yOff, zOff);
            dynGroup.add(shaft);

            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.3, 10), arrowMat);
            cone.rotation.z = bSign > 0 ? -Math.PI / 2 : Math.PI / 2;
            cone.position.set(bSign * 3.9, 2.05 + yOff, zOff);
            dynGroup.add(cone);
          }
        }
      }

      // Glowing 3D Helical Particle Trajectory Tube (fitted inside chamber)
      if (fitted3DPoints.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(fitted3DPoints);
        const tubeGeo = new THREE.TubeGeometry(
          curve,
          Math.min(260, fitted3DPoints.length * 2),
          0.052,
          8,
          false
        );
        const tubeMat = new THREE.MeshBasicMaterial({
          color: sp.colorHex,
          transparent: true,
          opacity: 0.92,
        });
        dynGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.19, 20, 20),
          new THREE.MeshStandardMaterial({
            color: '#ffffff',
            emissive: sp.colorHex,
            emissiveIntensity: 2.2,
          })
        );
        orb.position.copy(fitted3DPoints[0]);
        dynGroup.add(orb);
        animTargetsRef.current.particleOrb = orb;

        // 2 trailing luminous pulses along the helix
        const pulseOrbs: THREE.Mesh[] = [];
        for (let k = 0; k < 2; k++) {
          const pOrb = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 14, 14),
            new THREE.MeshBasicMaterial({
              color: sp.colorHex,
              transparent: true,
              opacity: 0.72,
              blending: THREE.AdditiveBlending,
            })
          );
          dynGroup.add(pOrb);
          pulseOrbs.push(pOrb);
        }
        animTargetsRef.current.pulseOrbs = pulseOrbs;
      }
    } else if (mode === 'solenoid') {
      const turnsVis = Math.min(18, Math.max(8, Math.round(coilTurns / 14)));
      const helixPts: THREE.Vector3[] = [];
      const totalSamples = turnsVis * 18;
      for (let i = 0; i <= totalSamples; i++) {
        const t = i / totalSamples;
        const ang = t * turnsVis * Math.PI * 2;
        const x = -2.4 + t * 4.8;
        helixPts.push(new THREE.Vector3(x, 1.65 + Math.sin(ang) * 0.95, Math.cos(ang) * 0.95));
      }
      const helixCurve = new THREE.CatmullRomCurve3(helixPts);
      dynGroup.add(
        new THREE.Mesh(new THREE.TubeGeometry(helixCurve, totalSamples, 0.068, 10, false), copperMat)
      );

      for (const sx of [-1.8, 1.8]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 1.2), mountMat);
        post.position.set(sx, 0.36, 0);
        dynGroup.add(post);
      }

      const hasI = Math.abs(solenoidCurrentA) > 0.05;
      const dirSign = solenoidCurrentA >= 0 ? 1 : -1;
      const fluxMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: hasI ? 0.75 : 0.18,
      });
      for (let a = 0; a < 6; a++) {
        const phi = (a / 6) * Math.PI * 2;
        const cPhi = Math.cos(phi);
        const sPhi = Math.sin(phi);
        const loopPts: THREE.Vector3[] = [
          new THREE.Vector3(-2.8, 1.65 + sPhi * 0.38, cPhi * 0.38),
          new THREE.Vector3(2.8, 1.65 + sPhi * 0.38, cPhi * 0.38),
          new THREE.Vector3(3.6, 1.65 + sPhi * 1.65, cPhi * 1.65),
          new THREE.Vector3(0, 1.65 + sPhi * 2.15, cPhi * 2.15),
          new THREE.Vector3(-3.6, 1.65 + sPhi * 1.65, cPhi * 1.65),
        ];
        const loopCurve = new THREE.CatmullRomCurve3(loopPts, true);
        dynGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(loopCurve, 64, 0.024, 6, true), fluxMat)
        );
      }

      const axisShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6.4, 10), fluxMat);
      axisShaft.rotation.z = Math.PI / 2;
      axisShaft.position.set(0, 1.65, 0);
      dynGroup.add(axisShaft);
      if (hasI) {
        const axisHead = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 12), fluxMat);
        axisHead.rotation.z = dirSign > 0 ? -Math.PI / 2 : Math.PI / 2;
        axisHead.position.set(dirSign * 3.3, 1.65, 0);
        dynGroup.add(axisHead);
      }

      // Animated flux pulses gliding through solenoid bore
      const pulses: THREE.Mesh[] = [];
      for (let k = 0; k < 5; k++) {
        const p = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 12, 12),
          new THREE.MeshBasicMaterial({
            color: 0x7dd3fc,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
          })
        );
        p.position.set(-2.5 + k * 1.2, 1.65, 0);
        dynGroup.add(p);
        pulses.push(p);
      }
      animTargetsRef.current.solenoidPulses = pulses;
    } else {
      const coilCenterY = 1.45;
      const turnsVis = 10;
      const helixPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 160; i++) {
        const t = i / 160;
        const ang = t * turnsVis * Math.PI * 2;
        helixPts.push(
          new THREE.Vector3(
            -1.35 + t * 2.7,
            coilCenterY + Math.sin(ang) * 0.85,
            Math.cos(ang) * 0.85
          )
        );
      }
      dynGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 160, 0.065, 10, false),
          copperMat
        )
      );

      const coilBase = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.62, 1.25), mountMat);
      coilBase.position.set(0, 0.31, 0);
      dynGroup.add(coilBase);

      const magnetGroup = new THREE.Group();
      magnetGroup.position.set(faradayStateRef.current.magnetX, coilCenterY, 0);
      const redMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.32,
        metalness: 0.25,
      });
      const blueMat = new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        roughness: 0.32,
        metalness: 0.25,
      });
      const northHalf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.44, 0.44), redMat);
      northHalf.position.x = 0.55;
      const southHalf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.44, 0.44), blueMat);
      southHalf.position.x = -0.55;
      magnetGroup.add(northHalf, southHalf);
      dynGroup.add(magnetGroup);
      animTargetsRef.current.magnetGroup = magnetGroup;

      const bulbX = 0;
      const bulbZ = -2.25;
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.55, 24), mountMat);
      socket.position.set(bulbX, 0.275, bulbZ);
      dynGroup.add(socket);

      const brassCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.32, 0.28, 20),
        copperMat
      );
      brassCollar.position.set(bulbX, 0.68, bulbZ);
      dynGroup.add(brassCollar);

      const filamentMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.4,
      });
      const filament = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.032, 10, 24, Math.PI),
        filamentMat
      );
      filament.position.set(bulbX, 1.28, bulbZ);
      dynGroup.add(filament);
      animTargetsRef.current.bulbFilamentMat = filamentMat;

      const glassBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 24, 24),
        new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          roughness: 0.08,
          clearcoat: 1.0,
        })
      );
      glassBulb.position.set(bulbX, 1.32, bulbZ);
      glassBulb.renderOrder = 3;
      dynGroup.add(glassBulb);

      const bulbLight = new THREE.PointLight(0xfde047, 0.4, 14, 1.5);
      bulbLight.position.set(bulbX, 1.45, bulbZ);
      dynGroup.add(bulbLight);
      animTargetsRef.current.bulbLight = bulbLight;

      for (const side of [-1, 1]) {
        const wireCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 1.3, 0.55, -0.4),
          new THREE.Vector3(side * 1.1, 0.22, -1.35),
          new THREE.Vector3(side * 0.35, 0.35, bulbZ),
        ]);
        dynGroup.add(
          new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 24, 0.035, 8, false), copperMat)
        );
      }
    }
  }, [mode, magneticFieldT, speciesId, solenoidCurrentA, coilTurns, fitted3DPoints, faradayStateRef]);

  return (
    <div className="relative w-full h-[430px] sm:h-[470px] rounded-xl overflow-hidden border border-white/12 bg-[#040711]">
      <div ref={mountRef} className="w-full h-full" />
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/92 border border-white/10 text-[11px] text-[#CBD5E1]">
        {mode === 'lorentz'
          ? 'Ruang vakum 3D: lintasan heliks partikel bermuatan melingkari panah medan magnet B'
          : mode === 'solenoid'
            ? 'Kumparan tembaga 3D & aliran fluks medan magnet solenoida'
            : 'Magnet batang N-S menembus kumparan tembaga 3D menyalakan lampu pijar via Hukum Faraday'}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// UNIFIED ELECTROMAGNETISM & LORENTZ LAB VIEW
// ---------------------------------------------------------------------------
export const ElectromagnetismLabView: React.FC<ElectromagnetismLabViewProps> = ({
  viewMode,
  onViewModeChange,
}) => {
  const [mode, setMode] = useState<ElectromagnetismMode>('lorentz');
  const [magneticFieldT, setMagneticFieldT] = useState<number>(1.2);
  const [electricFieldVm, setElectricFieldVm] = useState<number>(0);
  const [speciesId, setSpeciesId] = useState<ParticleSpeciesId>('proton');
  const [launchSpeedKms, setLaunchSpeedKms] = useState<number>(1100);
  const [pitchAngleDeg, setPitchAngleDeg] = useState<number>(22);
  const [solenoidCurrentA, setSolenoidCurrentA] = useState<number>(5.0);
  const [coilTurns, setCoilTurns] = useState<number>(180);
  const [autoOscillateMagnet, setAutoOscillateMagnet] = useState<boolean>(true);
  const [manualMagnetX, setManualMagnetX] = useState<number>(0);

  const faradayStateRef = useRef<FaradayState>(computeFaradayInduction(0, 0, 180, 1.65));
  const [faradayTelemetry, setFaradayTelemetry] = useState<FaradayState>(faradayStateRef.current);

  const lorentzTelemetry = useMemo(
    () =>
      computeLorentzTelemetry(
        speciesId,
        magneticFieldT,
        electricFieldVm,
        launchSpeedKms,
        pitchAngleDeg
      ),
    [speciesId, magneticFieldT, electricFieldVm, launchSpeedKms, pitchAngleDeg]
  );

  const trajectory = useMemo(
    () =>
      computeLorentzTrajectory3D(
        speciesId,
        magneticFieldT,
        electricFieldVm,
        launchSpeedKms,
        pitchAngleDeg
      ),
    [speciesId, magneticFieldT, electricFieldVm, launchSpeedKms, pitchAngleDeg]
  );

  const solenoidBMT = useMemo(
    () => computeSolenoidCoreFieldMT(coilTurns, solenoidCurrentA),
    [coilTurns, solenoidCurrentA]
  );

  const handleResetDefaults = () => {
    setMagneticFieldT(1.2);
    setElectricFieldVm(0);
    setSpeciesId('proton');
    setLaunchSpeedKms(1100);
    setPitchAngleDeg(22);
    setSolenoidCurrentA(5.0);
    setCoilTurns(180);
    setAutoOscillateMagnet(true);
    setManualMagnetX(0);
  };

  return (
    <section
      className={`rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4 ${
        viewMode === '3d' ? 'bg-slate-950/82' : 'bg-slate-950/60 backdrop-blur-md'
      }`}
    >
      {/* Header & 2D / 3D Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
            Electromagnetism &amp; Lorentz Force Lab
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {viewMode === '2d'
              ? 'Diagram medan vektor 2D (⊗/⊙), lintasan kurva siklotron auto-fit, panah Kaidah Tangan Kanan & galvanometer Faraday.'
              : 'Ruang partikel 3D WebGL dengan lintasan heliks bermuatan, kumparan tembaga solenoida, dan lampu induksi Faraday.'}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onViewModeChange('2d')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === '2d'
                ? 'bg-[#2563EB] text-white shadow-[0_4px_14px_rgba(37,99,235,0.45)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>2D Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('3d')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === '3d'
                ? 'bg-[#A855F7] text-white font-bold shadow-[0_4px_14px_rgba(168,85,247,0.45)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D Mode</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {EM_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                mode === m.id
                  ? 'bg-[#A855F7]/24 border-[#A855F7]/70 text-[#F3E8FF]'
                  : 'bg-slate-900/70 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'lorentz' &&
            PARTICLE_SPECIES_LIST.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSpeciesId(sp.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  speciesId === sp.id
                    ? 'bg-slate-800 border-white/50 text-white'
                    : 'bg-slate-900/60 border-white/10 text-[#94A3B8] hover:text-white'
                }`}
              >
                <span style={{ color: sp.colorHex }} className="font-mono mr-1">
                  {sp.symbol}
                </span>
                <span>{sp.name}</span>
              </button>
            ))}

          {mode === 'faraday' && (
            <button
              type="button"
              onClick={() => setAutoOscillateMagnet((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-[#F59E0B]/20 border border-[#F59E0B]/60 text-[#FEF3C7] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {autoOscillateMagnet ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{autoOscillateMagnet ? 'Osilasi Magnet: Aktif' : 'Osilasi Magnet: Manual'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-white/10 text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Live Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Radius Larmor (r = mv/qB)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#38BDF8]">
            {Math.abs(magneticFieldT) < 0.04
              ? '∞ (Lurus)'
              : lorentzTelemetry.larmorRadiusMm < 1
                ? `${(lorentzTelemetry.larmorRadiusMm * 1000).toFixed(1)} µm`
                : `${lorentzTelemetry.larmorRadiusMm.toFixed(2)} mm`}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Gaya Lorentz (F)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#C084FC]">
            {lorentzTelemetry.lorentzForcePN.toFixed(3)} pN
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Medan Inti Solenoida</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#7DD3FC]">
            {solenoidBMT.toFixed(2)} mT
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">GGL Induksi Faraday (ε)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#FDE68A]">
            {faradayTelemetry.emfVolts >= 0 ? '+' : ''}
            {faradayTelemetry.emfVolts.toFixed(2)} V
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Nyala Lampu / Fluks Φ_B</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#F59E0B] inline-flex items-center gap-1.5">
            <Lightbulb className="w-4 h-4" />
            <span>
              {(faradayTelemetry.bulbBrightness * 100).toFixed(0)}% ·{' '}
              {faradayTelemetry.fluxMWb.toFixed(2)} mWb
            </span>
          </div>
        </div>
      </div>

      {/* 2D or 3D Viewport */}
      {viewMode === '2d' ? (
        <Electromagnetism2DCanvas
          mode={mode}
          magneticFieldT={magneticFieldT}
          electricFieldVm={electricFieldVm}
          speciesId={speciesId}
          launchSpeedKms={launchSpeedKms}
          pitchAngleDeg={pitchAngleDeg}
          solenoidCurrentA={solenoidCurrentA}
          coilTurns={coilTurns}
          faradayStateRef={faradayStateRef}
          autoOscillateMagnet={autoOscillateMagnet}
          manualMagnetX={manualMagnetX}
          trajectory={trajectory}
          onFaradayTick={setFaradayTelemetry}
          onManualMagnetDrag={(x) => {
            setAutoOscillateMagnet(false);
            setManualMagnetX(x);
          }}
        />
      ) : (
        <Electromagnetism3DScene
          mode={mode}
          magneticFieldT={magneticFieldT}
          electricFieldVm={electricFieldVm}
          speciesId={speciesId}
          launchSpeedKms={launchSpeedKms}
          pitchAngleDeg={pitchAngleDeg}
          solenoidCurrentA={solenoidCurrentA}
          coilTurns={coilTurns}
          faradayStateRef={faradayStateRef}
          autoOscillateMagnet={autoOscillateMagnet}
          manualMagnetX={manualMagnetX}
          trajectory={trajectory}
          onFaradayTick={setFaradayTelemetry}
          onManualMagnetDrag={(x) => {
            setAutoOscillateMagnet(false);
            setManualMagnetX(x);
          }}
        />
      )}

      {/* Mode-Adaptive Parameter Controls (Smoothly crosses 0 T without locking!) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#CBD5E1]">Medan Magnet (B)</span>
            <span className="font-mono tabular-nums font-bold text-[#C084FC]">
              {magneticFieldT >= 0 ? '+' : ''}
              {magneticFieldT.toFixed(2)} T
            </span>
          </div>
          <input
            type="range"
            min={-3.0}
            max={3.0}
            step={0.1}
            value={magneticFieldT}
            onChange={(e) => setMagneticFieldT(Number(e.target.value))}
            className="w-full accent-[#A855F7] cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono text-[#94A3B8]">
            <span>−3.0 T (⊙)</span>
            <span>0 T</span>
            <span>+3.0 T (⊗)</span>
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#CBD5E1]">Medan Listrik (E)</span>
            <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
              {electricFieldVm >= 0 ? '+' : ''}
              {electricFieldVm} V/m
            </span>
          </div>
          <input
            type="range"
            min={-4000}
            max={4000}
            step={100}
            value={electricFieldVm}
            onChange={(e) => setElectricFieldVm(Number(e.target.value))}
            className="w-full accent-[#F59E0B] cursor-pointer"
          />
        </div>

        {mode === 'lorentz' ? (
          <>
            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Kecepatan Awal (v₀)</span>
                <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                  {launchSpeedKms} km/s
                </span>
              </div>
              <input
                type="range"
                min={300}
                max={2400}
                step={50}
                value={launchSpeedKms}
                onChange={(e) => setLaunchSpeedKms(Number(e.target.value))}
                className="w-full accent-[#38BDF8] cursor-pointer"
              />
            </div>

            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Sudut Pitch Heliks</span>
                <span className="font-mono tabular-nums font-bold text-[#7DD3FC]">
                  {pitchAngleDeg}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={65}
                step={1}
                value={pitchAngleDeg}
                onChange={(e) => setPitchAngleDeg(Number(e.target.value))}
                className="w-full accent-[#38BDF8] cursor-pointer"
              />
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Jumlah Lilitan (N)</span>
                <span className="font-mono tabular-nums font-bold text-[#FDE68A]">
                  {coilTurns} lilitan
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={400}
                step={10}
                value={coilTurns}
                onChange={(e) => setCoilTurns(Number(e.target.value))}
                className="w-full accent-[#F59E0B] cursor-pointer"
              />
            </div>

            {mode === 'solenoid' ? (
              <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1]">Arus Solenoida (I)</span>
                  <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
                    {solenoidCurrentA >= 0 ? '+' : ''}
                    {solenoidCurrentA.toFixed(1)} A
                  </span>
                </div>
                <input
                  type="range"
                  min={-10}
                  max={10}
                  step={0.5}
                  value={solenoidCurrentA}
                  onChange={(e) => setSolenoidCurrentA(Number(e.target.value))}
                  className="w-full accent-[#38BDF8] cursor-pointer"
                />
              </div>
            ) : (
              <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5E1]">Posisi Magnet Batang</span>
                  <span className="font-mono tabular-nums font-bold text-[#FB7185]">
                    {(autoOscillateMagnet ? faradayTelemetry.magnetX : manualMagnetX).toFixed(2)} cm
                  </span>
                </div>
                <input
                  type="range"
                  min={-3.5}
                  max={3.5}
                  step={0.05}
                  value={autoOscillateMagnet ? faradayTelemetry.magnetX : manualMagnetX}
                  onChange={(e) => {
                    setAutoOscillateMagnet(false);
                    setManualMagnetX(Number(e.target.value));
                  }}
                  className="w-full accent-[#FB7185] cursor-pointer"
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};
