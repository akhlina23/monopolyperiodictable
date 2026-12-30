import React, { useEffect, useRef } from 'react';
import {
  CoolingSimulationMetrics,
  CoolingSystemSpec,
  HardwareBuildPreset,
  ImmersionFluidSpec,
} from './electricData';

export interface CoolingCutawayCanvasProps {
  build: HardwareBuildPreset;
  cooling: CoolingSystemSpec;
  fluid: ImmersionFluidSpec;
  metrics: CoolingSimulationMetrics;
  workloadPct: number;
  flowEfficiencyPct: number;
  isPaused: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'air' | 'coolant' | 'steam' | 'bubble' | 'drop' | 'spark' | 'silt';
}

function heatColor(tempC: number, alpha = 1): string {
  const t = Math.max(0, Math.min(1, (tempC - 30) / 72));
  if (t < 0.35) {
    const k = t / 0.35;
    const r = Math.round(14 + k * 42);
    const g = Math.round(165 + k * 40);
    const b = Math.round(233 - k * 60);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  if (t < 0.7) {
    const k = (t - 0.35) / 0.35;
    const r = Math.round(56 + k * 195);
    const g = Math.round(205 - k * 50);
    const b = Math.round(173 - k * 145);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  const k = (t - 0.7) / 0.3;
  const r = Math.round(251 - k * 12);
  const g = Math.round(155 - k * 105);
  const b = Math.round(28 + k * 25);
  return `rgba(${r},${g},${b},${alpha})`;
}

export const CoolingCutawayCanvas: React.FC<CoolingCutawayCanvasProps> = ({
  build,
  cooling,
  fluid,
  metrics,
  workloadPct,
  flowEfficiencyPct,
  isPaused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    build,
    cooling,
    fluid,
    metrics,
    workloadPct,
    flowEfficiencyPct,
    isPaused,
  });
  stateRef.current = {
    build,
    cooling,
    fluid,
    metrics,
    workloadPct,
    flowEfficiencyPct,
    isPaused,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: Particle[] = [];
    for (let i = 0; i < 95; i++) {
      particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: 0,
        vy: 0,
        life: Math.random(),
        maxLife: 0.6 + Math.random() * 0.9,
        size: 1.5 + Math.random() * 2.5,
        kind: 'air',
      });
    }

    let rafId = 0;
    let lastTime = performance.now();
    let simTime = 0;

    const drawFan = (
      cx: number,
      cy: number,
      radius: number,
      angle: number,
      bladeCount = 7,
      tint = '#94A3B8'
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(angle);
      ctx.fillStyle = tint;
      for (let i = 0; i < bladeCount; i++) {
        ctx.save();
        ctx.rotate((i / bladeCount) * Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(radius * 0.48, 0, radius * 0.36, radius * 0.14, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawLightningBolt = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      seed: number,
      color = '#FDE047'
    ) => {
      const segs = 6;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.shadowColor = '#FACC15';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const jitter = Math.sin(seed * 17.3 + i * 9.1) * 10;
        const bx = x0 + (x1 - x0) * t + jitter;
        const by = y0 + (y1 - y0) * t + Math.cos(seed * 11.7 + i * 5.4) * 7;
        ctx.lineTo(bx, by);
      }
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
    };

    const render = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;

      const s = stateRef.current;
      const flowSpeed = 0.5 + (s.flowEfficiencyPct / 100) * 1.4;
      if (!s.isPaused) {
        simTime += dt * flowSpeed;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(260, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Clean dark lab backdrop + calibrated engineering grid
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 28; gx < w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 28; gy < h; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const chipTemp = s.metrics.chipJunctionTempC;
      const chipGlow = heatColor(chipTemp, 0.92);
      const chipGlowSoft = heatColor(chipTemp, 0.28);
      const mode = s.cooling.id;
      const fanAngle = simTime * (mode === 'air-server' ? 14 : 8.5);
      const loadFrac = s.workloadPct / 100;

      // Common stage bounds inside viewport
      const padX = Math.max(22, w * 0.055);
      const stageX = padX;
      const stageY = 46;
      const stageW = w - padX * 2;
      const stageH = h - 78;

      if (mode === 'air-pc') {
        // White Satin High-End ATX PC Cutaway matching reference intake/exhaust diagram:
        // Front/Side INTAKE (Blue, Right) + Bottom INTAKE -> GPU & CPU Tower Heatsink -> REAR EXHAUST (Left) + TOP EXHAUST (Top)
        const caseX = stageX + stageW * 0.1;
        const caseW = stageW * 0.78;
        const caseY = stageY + 24;
        const caseH = stageH - 36;

        // Satin White Outer Case Shell
        ctx.fillStyle = '#111827';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(caseX, caseY, caseW, caseH, 10);
        ctx.fill();
        ctx.stroke();

        // Motherboard PCB backplate
        const mbX = caseX + caseW * 0.14;
        const mbW = caseW * 0.62;
        const mbY = caseY + 20;
        const mbH = caseH - 42;
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.4;
        ctx.fillRect(mbX, mbY, mbW, mbH);
        ctx.strokeRect(mbX, mbY, mbW, mbH);

        // 4× Vertical RGB RAM sticks
        for (let r = 0; r < 4; r++) {
          ctx.fillStyle = '#FF1E56';
          ctx.fillRect(mbX + mbW * 0.68 + r * 6, mbY + 18, 3.5, 42);
        }

        // CPU die + copper heatpipes + tower fin stack
        const cpuX = mbX + mbW * 0.28;
        const cpuY = mbY + mbH * 0.24;
        ctx.fillStyle = chipGlowSoft;
        ctx.beginPath();
        ctx.arc(cpuX + 28, cpuY + 20, 44, 0, Math.PI * 2);
        ctx.fill();

        // Brushed aluminium heatsink fin array
        ctx.fillStyle = '#CBD5E1';
        for (let f = 0; f < 10; f++) {
          const fy = cpuY - 4 + f * 5;
          ctx.fillRect(cpuX, fy, 60, 2.4);
        }
        // Copper heatpipes
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2.6;
        for (let p = 0; p < 3; p++) {
          ctx.beginPath();
          ctx.moveTo(cpuX + 14 + p * 12, cpuY + 48);
          ctx.lineTo(cpuX + 14 + p * 12, cpuY - 4);
          ctx.stroke();
        }
        // CPU Die block
        ctx.fillStyle = chipGlow;
        ctx.fillRect(cpuX + 12, cpuY + 42, 34, 10);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 9.5px ui-monospace, monospace';
        ctx.fillText('CPU TOWER COOLER', cpuX - 6, cpuY - 10);

        // Flagship Triple-Fan GPU with RGB accent strip
        const gpuX = mbX + mbW * 0.1;
        const gpuY = mbY + mbH * 0.66;
        const gpuW = mbW * 0.72;
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#FF1E56';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(gpuX, gpuY, gpuW, 28, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText('GPU RGB + AXIAL FANS', gpuX + 10, gpuY + 17);

        // INTAKE FANS (Right Front — Blue Cold Air Coming IN)
        drawFan(caseX + caseW - 22, caseY + caseH * 0.32, 18, fanAngle, 7, '#38BDF8');
        drawFan(caseX + caseW - 22, caseY + caseH * 0.68, 18, fanAngle, 7, '#38BDF8');
        // REAR EXHAUST FAN (Left Wall — Warm Red/Orange Air Going OUT)
        drawFan(caseX + 20, caseY + caseH * 0.34, 17, -fanAngle * 1.15, 7, '#F97316');
        // TOP EXHAUST FANS (Top Roof — Warm Air Rising OUT)
        drawFan(caseX + caseW * 0.36, caseY + 14, 12, -fanAngle * 1.1, 7, '#EF4444');
        drawFan(caseX + caseW * 0.56, caseY + 14, 12, -fanAngle * 1.1, 7, '#EF4444');

        // Explicit Engineering Callout Labels for INTAKE & EXHAUST
        ctx.font = 'bold 9.5px ui-monospace, monospace';
        ctx.fillStyle = '#38BDF8';
        ctx.fillText('INTAKE', caseX + caseW + 6, caseY + caseH * 0.44);
        ctx.fillText('(DINGIN)', caseX + caseW + 6, caseY + caseH * 0.54);

        ctx.fillStyle = '#FB923C';
        ctx.fillText('REAR', caseX - 42, caseY + caseH * 0.32);
        ctx.fillText('EXHAUST', caseX - 50, caseY + caseH * 0.42);

        ctx.fillStyle = '#F87171';
        ctx.fillText('↑ TOP EXHAUST (UDARA PANAS KELUAR) ↑', caseX + caseW * 0.2, caseY - 8);

        // Curved Intake (Blue) -> Thermal Pickup -> Rear & Top Exhaust (Orange/Red) Streamlines
        const drawAirArrow = (x0: number, y0: number, x1: number, y1: number, col: string) => {
          const ang = Math.atan2(y1 - y0, x1 - x0);
          ctx.strokeStyle = col;
          ctx.fillStyle = col;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1 - Math.cos(ang - 0.5) * 7, y1 - Math.sin(ang - 0.5) * 7);
          ctx.lineTo(x1 - Math.cos(ang + 0.5) * 7, y1 - Math.sin(ang + 0.5) * 7);
          ctx.closePath();
          ctx.fill();
        };

        // External Blue Intake Entry Arrows (Right -> In)
        for (let k = 0; k < 2; k++) {
          const ay = caseY + caseH * (0.32 + k * 0.36);
          const shift = ((simTime * 28 + k * 10) % 16);
          drawAirArrow(caseX + caseW + 26 - shift, ay, caseX + caseW + 2 - shift * 0.4, ay, '#38BDF8');
        }
        // External Rear Exhaust Exit Arrows (Left -> Out)
        for (let k = 0; k < 2; k++) {
          const ay = caseY + caseH * (0.3 + k * 0.24);
          const shift = ((simTime * 28 + k * 8) % 16);
          drawAirArrow(caseX - 2 - shift * 0.3, ay, caseX - 26 - shift, ay - 6, '#F97316');
        }
        // External Top Exhaust Exit Arrows (Up -> Out)
        for (let k = 0; k < 2; k++) {
          const ax = caseX + caseW * (0.36 + k * 0.2);
          const shift = ((simTime * 24 + k * 8) % 14);
          drawAirArrow(ax, caseY - 2 - shift * 0.3, ax + (k === 0 ? -6 : 6), caseY - 20 - shift, '#EF4444');
        }

        // Animated internal streamlines: Cold Blue (Right Intake) -> Hot Orange/Red (Left Rear & Top Exhaust)
        for (let i = 0; i < 16; i++) {
          const fracY = 0.2 + (i / 15) * 0.66;
          const phase = (simTime * 0.55 + i * 0.19) % 1;
          const sx = caseX + caseW - 34 - phase * (caseW - 68);
          const riseBias = i < 6 ? Math.pow(phase, 1.8) * 44 : 0;
          const sy = caseY + fracY * caseH - riseBias + Math.sin(phase * Math.PI * 2 + i) * 6;
          const isHot = phase > 0.48;
          const grad = ctx.createLinearGradient(sx + 26, sy, sx - 10, sy);
          grad.addColorStop(0, isHot ? 'rgba(249,115,22,0)' : 'rgba(56,189,248,0)');
          grad.addColorStop(1, isHot ? heatColor(chipTemp, 0.9) : 'rgba(56,189,248,0.9)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(sx + 26, sy + (isHot ? 4 : 0));
          ctx.lineTo(sx - 10, sy - (isHot ? 5 : 0));
          ctx.stroke();
        }
      } else if (mode === 'air-server') {
        // Datacenter Hot/Cold Aisle + Multi-Blade Server Rack + Overhead CRAC Air Handler
        const coldX = stageX;
        const rackX = stageX + stageW * 0.24;
        const rackW = stageW * 0.46;
        const hotX = rackX + rackW;
        const rackY = stageY + 34;
        const rackH = stageH - 42;

        // Cold Aisle tint (left) & Hot Aisle tint (right)
        const coldGrad = ctx.createLinearGradient(coldX, 0, rackX, 0);
        coldGrad.addColorStop(0, 'rgba(14, 165, 233, 0.22)');
        coldGrad.addColorStop(1, 'rgba(14, 165, 233, 0.05)');
        ctx.fillStyle = coldGrad;
        ctx.fillRect(coldX, rackY, rackX - coldX, rackH);

        const hotGrad = ctx.createLinearGradient(hotX, 0, stageX + stageW, 0);
        hotGrad.addColorStop(0, heatColor(chipTemp, 0.26));
        hotGrad.addColorStop(1, 'rgba(239, 68, 68, 0.05)');
        ctx.fillStyle = hotGrad;
        ctx.fillRect(hotX, rackY, stageX + stageW - hotX, rackH);

        // Overhead CRAC Return Duct
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.fillRect(stageX, stageY, stageW, 24);
        ctx.strokeRect(stageX, stageY, stageW, 24);
        ctx.fillStyle = '#94A3B8';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillText('CRAC / AIR-COOLED CHILLER RETURN PLENUM (PUE ~1.55)', stageX + 12, stageY + 15);

        // Server Rack Chassis with 4 Blade Trays
        ctx.fillStyle = '#0B1220';
        ctx.strokeStyle = s.metrics.isRackDensityExceeded ? '#EF4444' : '#475569';
        ctx.lineWidth = 2;
        ctx.fillRect(rackX, rackY, rackW, rackH);
        ctx.strokeRect(rackX, rackY, rackW, rackH);

        const blades = 4;
        const bladeGap = 8;
        const bladeH = (rackH - bladeGap * (blades + 1)) / blades;
        for (let b = 0; b < blades; b++) {
          const by = rackY + bladeGap + b * (bladeH + bladeGap);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(rackX + 8, by, rackW - 16, bladeH);
          // High-RPM intake fans at front of blade
          drawFan(rackX + 26, by + bladeH * 0.5, Math.min(13, bladeH * 0.36), fanAngle * 1.4, 5, '#60A5FA');
          // Glowing CPU/GPU sockets inside blade
          for (let c = 0; c < 3; c++) {
            const cxChip = rackX + 54 + c * ((rackW - 92) / 3);
            ctx.fillStyle = chipGlow;
            ctx.fillRect(cxChip, by + bladeH * 0.25, 22, bladeH * 0.5);
          }
          // Animated high-velocity air streaks through each server blade
          for (let k = 0; k < 2; k++) {
            const t = (simTime * 0.9 + b * 0.23 + k * 0.5) % 1;
            const ax = rackX - 30 + t * (rackW + 80);
            const ay = by + bladeH * (0.35 + k * 0.3);
            ctx.strokeStyle = ax > rackX + rackW * 0.5 ? heatColor(chipTemp, 0.9) : '#38BDF8';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(ax - 18, ay);
            ctx.lineTo(ax + 10, ay);
            ctx.stroke();
          }
        }

        ctx.fillStyle = '#7DD3FC';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillText('COLD AISLE', coldX + 10, rackY + rackH - 10);
        ctx.fillStyle = '#FCA5A5';
        ctx.fillText('HOT AISLE', hotX + 12, rackY + rackH - 10);
      } else if (mode === 'water-pc') {
        // Custom Open-Loop Hardline Watercooling PC (Straight 90° Orthogonal Tubing + Top 360mm Radiator)
        // Loop Order: Top 360mm Radiator Fans -> Pump/Reservoir -> GPU Waterblock -> CPU Waterblock -> Back to Top Radiator
        const caseX = stageX + stageW * 0.08;
        const caseW = stageW * 0.84;
        const caseY = stageY + 12;
        const caseH = stageH - 18;

        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(caseX, caseY, caseW, caseH, 10);
        ctx.fill();
        ctx.stroke();

        // Top 360mm White Radiator + 3 Top Exhaust Fans blowing UP
        const radX = caseX + caseW * 0.12;
        const radY = caseY + 14;
        const radW = caseW * 0.74;
        const radH = 22;
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.5;
        ctx.fillRect(radX, radY, radW, radH);
        ctx.strokeRect(radX, radY, radW, radH);
        ctx.fillStyle = '#F87171';
        ctx.font = 'bold 9.5px ui-monospace, monospace';
        ctx.fillText('↑ TOP 360mm RADIATOR EXHAUST ↑', radX + radW * 0.2, caseY - 4);
        for (let fx = radX + 6; fx < radX + radW - 4; fx += 6) {
          ctx.strokeStyle = 'rgba(148,163,184,0.35)';
          ctx.beginPath();
          ctx.moveTo(fx, radY + 2);
          ctx.lineTo(fx, radY + radH - 2);
          ctx.stroke();
        }
        drawFan(radX + radW * 0.2, radY + radH + 13, 11, fanAngle, 7, '#F97316');
        drawFan(radX + radW * 0.5, radY + radH + 13, 11, fanAngle, 7, '#F97316');
        drawFan(radX + radW * 0.8, radY + radH + 13, 11, fanAngle, 7, '#F97316');

        // Clean Component Coordinates aligned for 100% Orthogonal Hardline Pipes
        const resX = radX + radW - 28;
        const resY = caseY + caseH * 0.42;
        const resW = 24;
        const resH = 66;
        const resCenterX = resX + resW / 2;

        const cpuW = 54;
        const cpuH = 38;
        const cpuX = caseX + caseW * 0.36;
        const cpuY = caseY + caseH * 0.44;
        const cpuCenterX = cpuX + cpuW / 2;

        const gpuW = 132;
        const gpuH = 22;
        const gpuX = cpuCenterX - gpuW * 0.35;
        const gpuY = caseY + caseH * 0.72;
        const pumpOutY = caseY + caseH - 22;
        const radLeftPortX = radX + 14;

        // Straight 90-Degree Hardline Tube Drawer with Chrome Compression Fittings
        const drawStraightHardline = (pts: [number, number][], color: string) => {
          ctx.save();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
          ctx.lineWidth = 9.5;
          ctx.lineCap = 'butt';
          ctx.lineJoin = 'miter';
          ctx.beginPath();
          pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
          ctx.stroke();

          ctx.strokeStyle = color;
          ctx.lineWidth = 4.6;
          ctx.setLineDash([10, 7]);
          ctx.lineDashOffset = -simTime * 42;
          ctx.stroke();
          ctx.setLineDash([]);

          // Chrome 90° rotary elbow fittings at every bend/port
          pts.forEach(([x, y]) => {
            ctx.fillStyle = '#E2E8F0';
            ctx.strokeStyle = '#64748B';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(x, y, 5.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
          ctx.restore();
        };

        // 1. Top Radiator (Right) -> Straight Vertical Down -> Pump/Reservoir Top
        drawStraightHardline(
          [
            [resCenterX, radY + radH],
            [resCenterX, resY],
          ],
          '#38BDF8'
        );

        // 2. Pump/Reservoir Bottom -> Straight Horizontal Left -> Straight Up -> GPU Waterblock
        drawStraightHardline(
          [
            [resCenterX, resY + resH],
            [resCenterX, pumpOutY],
            [cpuCenterX, pumpOutY],
            [cpuCenterX, gpuY + gpuH],
          ],
          '#38BDF8'
        );

        // 3. GPU Waterblock Top -> Straight Vertical Up -> CPU Waterblock Bottom
        drawStraightHardline(
          [
            [cpuCenterX, gpuY],
            [cpuCenterX, cpuY + cpuH],
          ],
          '#F59E0B'
        );

        // 4. CPU Waterblock Left -> Straight Horizontal Left -> Straight Vertical Up -> Top Radiator Left
        drawStraightHardline(
          [
            [cpuX, cpuY + cpuH / 2],
            [radLeftPortX, cpuY + cpuH / 2],
            [radLeftPortX, radY + radH],
          ],
          heatColor(chipTemp, 0.96)
        );

        // Pump / Reservoir Cylinder
        ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(resX, resY, resW, resH, 5);
        ctx.fill();
        ctx.stroke();
        // Pump base block
        ctx.fillStyle = '#334155';
        ctx.fillRect(resX - 4, resY + resH - 12, resW + 8, 16);

        // CPU Waterblock
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = chipGlow;
        ctx.lineWidth = 2;
        ctx.fillRect(cpuX, cpuY, cpuW, cpuH);
        ctx.strokeRect(cpuX, cpuY, cpuW, cpuH);
        ctx.fillStyle = chipGlow;
        ctx.fillRect(cpuX + 12, cpuY + 10, cpuW - 24, cpuH - 20);

        // GPU Full-Cover Waterblock
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = chipGlow;
        ctx.lineWidth = 2;
        ctx.fillRect(gpuX, gpuY, gpuW, gpuH);
        ctx.strokeRect(gpuX, gpuY, gpuW, gpuH);

        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 9.5px ui-monospace, monospace';
        ctx.fillText('360mm RADIATOR', radX + 8, radY + 14);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText('CPU BLOCK', cpuX - 2, cpuY - 6);
        ctx.fillText('GPU WATERBLOCK', gpuX + 18, gpuY + 14);
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText('PUMP/RES', resX - 14, resY - 8);
      } else if (mode === 'evaporative-tower') {
        // Datacenter Server Hall (left) + Evaporative Cooling Tower with Rising Steam Plume (right)
        const hallX = stageX;
        const hallW = stageW * 0.44;
        const hallY = stageY + 26;
        const hallH = stageH - 34;

        const towerX = stageX + stageW * 0.58;
        const towerW = stageW * 0.36;
        const towerY = stageY + 22;
        const towerH = stageH - 30;

        // Server Hall Box
        ctx.fillStyle = '#0D1424';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.8;
        ctx.fillRect(hallX, hallY, hallW, hallH);
        ctx.strokeRect(hallX, hallY, hallW, hallH);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillText('DATACENTER AI HALL + CHILLER', hallX + 10, hallY + 16);

        for (let r = 0; r < 3; r++) {
          const rx = hallX + 16 + r * ((hallW - 44) / 3);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(rx, hallY + 30, 34, hallH - 52);
          ctx.fillStyle = chipGlow;
          for (let sRow = 0; sRow < 5; sRow++) {
            ctx.fillRect(rx + 6, hallY + 38 + sRow * 18, 22, 10);
          }
        }

        // Cooling Tower Basin & Hyperbolic-inspired Frame
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(towerX + 18, towerY);
        ctx.lineTo(towerX + towerW - 18, towerY);
        ctx.lineTo(towerX + towerW, towerY + towerH);
        ctx.lineTo(towerX, towerY + towerH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Bottom Cold Water Basin
        ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
        ctx.fillRect(towerX + 4, towerY + towerH - 26, towerW - 8, 24);

        // Fill Media Drift Eliminator Grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
        ctx.lineWidth = 1;
        for (let gy = towerY + 48; gy < towerY + towerH - 36; gy += 10) {
          ctx.beginPath();
          ctx.moveTo(towerX + 14, gy);
          ctx.lineTo(towerX + towerW - 14, gy);
          ctx.stroke();
        }

        // Warm Return Pipe (Top) & Chilled Supply Pipe (Bottom)
        const drawPipe = (x0: number, y0: number, x1: number, y1: number, col: string, rev = false) => {
          ctx.save();
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          ctx.strokeStyle = col;
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = (rev ? 1 : -1) * simTime * 38;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        };

        drawPipe(hallX + hallW, hallY + 46, towerX + 18, towerY + 38, heatColor(chipTemp, 0.92), false);
        drawPipe(hallX + hallW, hallY + hallH - 18, towerX + 4, towerY + towerH - 14, '#38BDF8', true);

        // Falling sprayed water droplets inside tower
        for (let d = 0; d < 22; d++) {
          const t = (simTime * 0.8 + d * 0.13) % 1;
          const dx = towerX + 20 + ((d * 37) % Math.max(20, Math.floor(towerW - 40)));
          const dy = towerY + 40 + t * (towerH - 68);
          ctx.fillStyle = t < 0.4 ? 'rgba(251,146,60,0.8)' : 'rgba(56,189,248,0.85)';
          ctx.beginPath();
          ctx.arc(dx, dy, 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rising EVAPORATED STEAM PLUME (visualizing continuous freshwater loss!)
        const plumeIntensity = 0.5 + loadFrac * 0.5;
        for (let v = 0; v < 18; v++) {
          const t = (simTime * 0.45 + v * 0.17) % 1;
          const px =
            towerX +
            towerW * 0.5 +
            Math.sin(t * 5 + v) * (16 + t * 24) +
            t * 14;
          const py = towerY - t * 44;
          const rad = (7 + t * 14) * plumeIntensity;
          ctx.fillStyle = `rgba(226, 232, 240, ${(1 - t) * 0.34})`;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillText('EVAPORASI AIR TAWAR (UAP)', towerX + 8, towerY - 8);
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText('MAKE-UP WATER INLET →', towerX + 10, towerY + towerH - 10);
      } else if (mode === 'direct-to-chip') {
        // High-Density AI Rack (GB200 NVL72 style) + CDU Manifold + External Dry Cooler (Zero Water!)
        const rackX = stageX + 6;
        const rackW = stageW * 0.42;
        const rackY = stageY + 14;
        const rackH = stageH - 22;

        const cduX = rackX + rackW + stageW * 0.06;
        const cduW = stageW * 0.14;
        const dryX = cduX + cduW + stageW * 0.08;
        const dryW = stageW * 0.28;

        // AI Liquid Rack
        ctx.fillStyle = '#0D1424';
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.8;
        ctx.fillRect(rackX, rackY, rackW, rackH);
        ctx.strokeRect(rackX, rackY, rackW, rackH);
        ctx.fillStyle = '#6EE7B7';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillText('AI LIQUID RACK (120 kW/RAK)', rackX + 10, rackY + 16);

        // Cold & Hot vertical manifolds inside rack
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(rackX + 18, rackY + 26);
        ctx.lineTo(rackX + 18, rackY + rackH - 14);
        ctx.stroke();

        ctx.strokeStyle = heatColor(chipTemp, 0.92);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(rackX + rackW - 18, rackY + 26);
        ctx.lineTo(rackX + rackW - 18, rackY + rackH - 14);
        ctx.stroke();

        // 4 GPU Compute Trays with Copper Direct-to-Chip Cold Plates
        const trays = 4;
        const trayGap = 8;
        const trayH = (rackH - 36 - trayGap * (trays + 1)) / trays;
        for (let t = 0; t < trays; t++) {
          const ty = rackY + 28 + trayGap + t * (trayH + trayGap);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(rackX + 26, ty, rackW - 52, trayH);

          // Micro-channel cold plate pipes across 2 GPU dies
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([6, 4]);
          ctx.lineDashOffset = -simTime * 34;
          ctx.beginPath();
          ctx.moveTo(rackX + 18, ty + trayH * 0.5);
          ctx.lineTo(rackX + rackW - 18, ty + trayH * 0.5);
          ctx.stroke();
          ctx.setLineDash([]);

          for (let g = 0; g < 2; g++) {
            const gx = rackX + 44 + g * ((rackW - 108) * 0.55);
            ctx.fillStyle = chipGlow;
            ctx.fillRect(gx, ty + 4, 28, trayH - 8);
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = 1.3;
            ctx.strokeRect(gx - 2, ty + 2, 32, trayH - 4);
          }
        }

        // CDU (Coolant Distribution Unit)
        ctx.fillStyle = '#111827';
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.6;
        ctx.fillRect(cduX, rackY + 20, cduW, rackH - 40);
        ctx.strokeRect(cduX, rackY + 20, cduW, rackH - 40);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText('CDU', cduX + cduW * 0.3, rackY + 38);
        drawFan(cduX + cduW * 0.5, rackY + rackH * 0.55, Math.min(18, cduW * 0.34), fanAngle, 6, '#10B981');

        // External Dry Cooler (Closed-Loop, Zero Evaporation!)
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.8;
        ctx.fillRect(dryX, rackY + 12, dryW, rackH - 24);
        ctx.strokeRect(dryX, rackY + 12, dryW, rackH - 24);
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText('EXTERNAL DRY COOLER', dryX + 10, rackY + 28);
        ctx.fillStyle = '#34D399';
        ctx.fillText('CLOSED LOOP · 0 L EVAP', dryX + 10, rackY + rackH - 22);

        drawFan(dryX + dryW * 0.3, rackY + rackH * 0.5, 22, fanAngle, 7, '#38BDF8');
        drawFan(dryX + dryW * 0.72, rackY + rackH * 0.5, 22, fanAngle, 7, '#38BDF8');

        // Interconnecting Closed-Loop Pipes
        const linkPipe = (y: number, col: string, rev: boolean) => {
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = (rev ? 1 : -1) * simTime * 36;
          ctx.beginPath();
          ctx.moveTo(rackX + rackW, y);
          ctx.lineTo(cduX, y);
          ctx.moveTo(cduX + cduW, y);
          ctx.lineTo(dryX, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        };
        linkPipe(rackY + 52, heatColor(chipTemp, 0.92), false);
        linkPipe(rackY + rackH - 46, '#38BDF8', true);
      } else {
        // IMMERSION COOLING (Single-Phase OR Two-Phase Waterless) + Live Conductivity / Short-Circuit Physics!
        const isTwoPhase = mode === 'two-phase-waterless';
        const tankX = stageX + stageW * 0.08;
        const tankW = stageW * 0.62;
        const tankY = stageY + 12;
        const tankH = stageH - 18;
        const liquidTopY = isTwoPhase ? tankY + tankH * 0.34 : tankY + tankH * 0.14;

        // Hermetic / Open Immersion Tank Shell
        ctx.fillStyle = '#0A101E';
        ctx.strokeStyle = s.metrics.shortCircuitActive ? '#EF4444' : s.fluid.fluidEdgeHex;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(tankX, tankY, tankW, tankH, 8);
        ctx.fill();
        ctx.stroke();

        // Two-Phase Overhead Vapor Space & Condenser Coil
        if (isTwoPhase) {
          ctx.fillStyle = 'rgba(168, 85, 247, 0.09)';
          ctx.fillRect(tankX + 2, tankY + 2, tankW - 4, liquidTopY - tankY - 2);

          // Condenser copper/steel cooling tubes near lid
          for (let c = 0; c < 6; c++) {
            const cxPipe = tankX + 28 + c * ((tankW - 56) / 5);
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(cxPipe, tankY + 22, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#E0F2FE';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
          ctx.fillStyle = '#D8B4FE';
          ctx.font = 'bold 10px ui-monospace, monospace';
          ctx.fillText('KOIL KONDENSOR (UAP → TETES CAIRAN)', tankX + 12, tankY + 42);
        }

        // Liquid Bath Fill (color & turbidity driven by real selected fluid!)
        ctx.fillStyle = s.fluid.fluidColorRgba;
        ctx.fillRect(tankX + 2, liquidTopY, tankW - 4, tankY + tankH - liquidTopY - 2);

        // Animated Liquid Surface Meniscus Wave
        ctx.strokeStyle = s.fluid.fluidEdgeHex;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let lx = tankX + 2; lx <= tankX + tankW - 2; lx += 8) {
          const waveY =
            liquidTopY +
            Math.sin((lx - tankX) * 0.045 + simTime * 3.2) * (isTwoPhase ? 3.2 : 1.8);
          if (lx === tankX + 2) ctx.moveTo(lx, waveY);
          else ctx.lineTo(lx, waveY);
        }
        ctx.stroke();

        // Suspended silt / mineral particles when muddy or tap water is selected
        if (s.fluid.turbidity > 0.1) {
          const count = Math.round(s.fluid.turbidity * 65);
          ctx.fillStyle =
            s.fluid.id === 'muddy-water'
              ? 'rgba(180, 125, 65, 0.58)'
              : 'rgba(203, 213, 225, 0.38)';
          for (let m = 0; m < count; m++) {
            const mx =
              tankX + 10 + ((m * 47 + simTime * 12) % Math.max(20, tankW - 20));
            const my =
              liquidTopY + 12 + ((m * 31) % Math.max(20, tankY + tankH - liquidTopY - 22));
            ctx.beginPath();
            ctx.arc(mx, my, s.fluid.id === 'muddy-water' ? 2.6 : 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Submerged Vertical Server / GPU Motherboard Blades
        const blades = 3;
        const bladeW = 28;
        const bladeGap = (tankW - 44 - blades * bladeW) / (blades + 1);
        const bladeTopY = liquidTopY + 18;
        const bladeH = tankY + tankH - bladeTopY - 16;

        for (let b = 0; b < blades; b++) {
          const bx = tankX + 22 + bladeGap * (b + 1) + b * bladeW;
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = s.metrics.shortCircuitActive ? '#F87171' : '#64748B';
          ctx.lineWidth = 1.6;
          ctx.fillRect(bx, bladeTopY, bladeW, bladeH);
          ctx.strokeRect(bx, bladeTopY, bladeW, bladeH);

          // Live GPU Die & 12V VRM rails on each submerged PCB
          const dieY = bladeTopY + bladeH * 0.36;
          ctx.fillStyle = chipGlow;
          ctx.fillRect(bx + 5, dieY, bladeW - 10, 26);

          // VRM Pads
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(bx + 6, bladeTopY + 10, 6, 8);
          ctx.fillRect(bx + bladeW - 12, bladeTopY + 10, 6, 8);

          // Nucleate Boiling Vapor Bubbles (Two-Phase Safe) OR Electrolysis Bubbles (Conductive Water!)
          if (isTwoPhase && !s.metrics.shortCircuitActive) {
            for (let k = 0; k < 8; k++) {
              const t = (simTime * (0.75 + loadFrac * 0.5) + b * 0.31 + k * 0.14) % 1;
              const bubX = bx + 4 + ((k * 9) % (bladeW - 8)) + Math.sin(t * 9 + k) * 3;
              const bubY = dieY + 10 - t * (dieY - tankY - 22);
              ctx.strokeStyle = bubY < liquidTopY ? 'rgba(216,180,254,0.7)' : 'rgba(224,242,254,0.88)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(bubX, bubY, 2 + t * 2.4, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else if (!s.metrics.shortCircuitActive) {
            // Smooth natural convection plumes in single-phase dielectric tank
            for (let k = 0; k < 4; k++) {
              const t = (simTime * 0.4 + b * 0.25 + k * 0.25) % 1;
              const cy = bladeTopY + bladeH - t * (bladeH + 10);
              ctx.fillStyle = heatColor(chipTemp, (1 - t) * 0.45);
              ctx.beginPath();
              ctx.arc(bx + bladeW * 0.5 + Math.sin(t * 6 + k) * 6, cy, 4, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // SHORT-CIRCUIT PHYSICS: Electric Arcs, Sparks, Electrolysis & Smoke!
          if (s.metrics.shortCircuitActive) {
            const severity =
              s.fluid.shortCircuitRisk === 'instant'
                ? 3
                : s.fluid.shortCircuitRisk === 'fast'
                ? 2
                : 1;
            for (let arc = 0; arc < severity; arc++) {
              if (Math.sin(simTime * (12 + arc * 5) + b * 3.1) > -0.25) {
                drawLightningBolt(
                  bx + 6,
                  bladeTopY + 14 + arc * 18,
                  bx + bladeW - 4,
                  dieY + 10 + arc * 6,
                  simTime + b + arc,
                  s.fluid.shortCircuitRisk === 'instant' ? '#FEF08A' : '#38BDF8'
                );
              }
            }
            // Rising electrolysis H2/O2 fizz + billowing dark smoke plume above tank!
            for (let sm = 0; sm < 9; sm++) {
              const t = (simTime * 0.72 + b * 0.2 + sm * 0.12) % 1;
              const sx = bx + bladeW * 0.5 + Math.sin(t * 7 + sm) * (10 + t * 18);
              const sy = dieY - t * (dieY - tankY + 46);
              const isDarkSmoke =
                s.fluid.shortCircuitRisk === 'instant' || s.fluid.shortCircuitRisk === 'fast';
              ctx.fillStyle =
                sy < liquidTopY
                  ? isDarkSmoke
                    ? `rgba(71, 85, 105, ${(1 - t) * 0.62})`
                    : `rgba(203, 213, 225, ${(1 - t) * 0.52})`
                  : `rgba(254, 240, 138, ${(1 - t) * 0.78})`;
              ctx.beginPath();
              ctx.arc(sx, sy, sy < liquidTopY ? 6 + t * 15 : 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Condensed droplets dripping back from condenser in Two-Phase
        if (isTwoPhase && !s.metrics.shortCircuitActive) {
          for (let d = 0; d < 10; d++) {
            const t = (simTime * 0.9 + d * 0.23) % 1;
            const dx = tankX + 28 + d * ((tankW - 56) / 9);
            const dy = tankY + 28 + t * (liquidTopY - tankY - 28);
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(dx, dy, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Side External Heat Exchanger / Dry Cooler Loop (Right of Immersion Tank)
        const hxX = tankX + tankW + stageW * 0.06;
        const hxW = stageW * 0.18;
        ctx.fillStyle = '#111827';
        ctx.strokeStyle = isTwoPhase ? '#A855F7' : '#F59E0B';
        ctx.lineWidth = 1.6;
        ctx.fillRect(hxX, tankY + 26, hxW, tankH - 52);
        ctx.strokeRect(hxX, tankY + 26, hxW, tankH - 52);
        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 9.5px ui-monospace, monospace';
        ctx.fillText('HEAT', hxX + 10, tankY + 46);
        ctx.fillText('EXCHANGER', hxX + 10, tankY + 58);
        drawFan(hxX + hxW * 0.5, tankY + tankH * 0.6, Math.min(20, hxW * 0.34), fanAngle, 7, '#38BDF8');

        // Pipes Tank <-> Heat Exchanger
        ctx.strokeStyle = heatColor(chipTemp, 0.85);
        ctx.lineWidth = 3.5;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -simTime * 30;
        ctx.beginPath();
        ctx.moveTo(tankX + tankW, isTwoPhase ? tankY + 22 : liquidTopY + 24);
        ctx.lineTo(hxX, isTwoPhase ? tankY + 38 : liquidTopY + 24);
        ctx.stroke();

        ctx.strokeStyle = '#38BDF8';
        ctx.lineDashOffset = simTime * 30;
        ctx.beginPath();
        ctx.moveTo(hxX, tankY + tankH - 42);
        ctx.lineTo(tankX + tankW, tankY + tankH - 42);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Top Left Live Telemetry Strip inside Canvas (Clean flat hairline box, no blur)
      ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
      ctx.strokeStyle = s.metrics.shortCircuitActive
        ? 'rgba(239, 68, 68, 0.85)'
        : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(12, 10, Math.min(w - 24, 410), 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = s.metrics.shortCircuitActive
        ? '#FCA5A5'
        : s.metrics.isThermalThrottling
        ? '#FCD34D'
        : '#E2E8F0';
      const statusText = s.metrics.shortCircuitActive
        ? `✖ SHORT CIRCUIT · ${s.fluid.shortName} (${s.fluid.conductivityUsCm} µS/cm)`
        : s.metrics.isRackDensityExceeded
        ? `▲ THERMAL LIMIT · ${s.build.shortName} > ${s.cooling.maxHeatDensityKwPerRack} kW/rak`
        : `${s.cooling.shortName} · Tj ${chipTemp.toFixed(1)}°C · PUE ${s.metrics.effectivePue.toFixed(2)}`;
      ctx.fillText(statusText, 22, 28);

      // Bottom Thermal Legend Bar
      const legY = h - 22;
      const legW = 140;
      const legGrad = ctx.createLinearGradient(14, 0, 14 + legW, 0);
      legGrad.addColorStop(0, '#0EA5E9');
      legGrad.addColorStop(0.5, '#F59E0B');
      legGrad.addColorStop(1, '#EF4444');
      ctx.fillStyle = legGrad;
      ctx.fillRect(14, legY, legW, 6);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText('25°C', 14, legY - 4);
      ctx.fillText('105°C', 124, legY - 4);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(
        `Beban IT: ${s.metrics.itPowerKw.toFixed(2)} kW · Total Fasilitas: ${s.metrics.facilityPowerKw.toFixed(2)} kW`,
        w - 14,
        legY + 5
      );
      ctx.textAlign = 'left';

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[320px] sm:h-[365px] block rounded-xl border border-slate-700/70 bg-[#070B14]"
      aria-label={`Visualisasi potongan melintang ${cooling.name}`}
    />
  );
};
